import { createHmac, timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/db';
import type { Plan } from '@/lib/billing/plans';

/**
 * Paiement des abonnements Essentiel et Pro par Stripe, sans SDK (API REST + fetch).
 *
 * Variables d'environnement (inactif si l'une manque) :
 *   STRIPE_SECRET_KEY        clé secrète (sk_test_... pour les essais, sk_live_... en production)
 *   STRIPE_WEBHOOK_SECRET    secret de signature du point de terminaison webhook (whsec_...)
 *   STRIPE_PRICE_ESSENTIEL   identifiant du prix mensuel Essentiel (price_...)
 *   STRIPE_PRICE_PRO         identifiant du prix mensuel Pro (price_...)
 *
 * L'offre d'une organisation n'est JAMAIS modifiée au retour du navigateur : seul un webhook signé
 * par Stripe l'écrit. Aucune donnée de carte ne transite par StratCyber.
 */
export type PaidPlan = Extract<Plan, 'essentiel' | 'pro'>;
const SELF_SERVE_PLANS: PaidPlan[] = ['essentiel', 'pro'];
const API = 'https://api.stripe.com/v1';
export const SIGNATURE_TOLERANCE_S = 300;

export function stripeConfig(env: NodeJS.ProcessEnv = process.env) {
  const secretKey = env.STRIPE_SECRET_KEY;
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  const prices: Record<PaidPlan, string | undefined> = { essentiel: env.STRIPE_PRICE_ESSENTIEL, pro: env.STRIPE_PRICE_PRO };
  const enabled = Boolean(secretKey && webhookSecret && prices.essentiel && prices.pro);
  return { enabled, secretKey, webhookSecret, prices };
}

export function isPaidPlan(value: unknown): value is PaidPlan {
  return typeof value === 'string' && (SELF_SERVE_PLANS as string[]).includes(value);
}

/** Offre correspondant à un identifiant de prix Stripe, ou null si le prix n'est pas l'un des nôtres. */
export function planForPrice(priceId: unknown, env: NodeJS.ProcessEnv = process.env): PaidPlan | null {
  const { prices } = stripeConfig(env);
  if (typeof priceId !== 'string') return null;
  return (SELF_SERVE_PLANS.find((p) => prices[p] === priceId) ?? null) as PaidPlan | null;
}

async function stripePost(path: string, params: Record<string, string>, opts: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {}) {
  const { secretKey } = stripeConfig(opts.env);
  const res = await (opts.fetchImpl ?? fetch)(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${path} : ${res.status} ${body?.error?.type ?? ''}`.trim());
  return body as Record<string, unknown>;
}

const appUrl = (env: NodeJS.ProcessEnv) => (env.NEXTAUTH_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

/** Page de paiement Stripe pour l'offre choisie. L'organisation est liée par client_reference_id et metadata. */
export async function createCheckoutSession(
  org: { id: string; stripeCustomerId?: string | null },
  plan: PaidPlan,
  customerEmail: string,
  opts: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {}
): Promise<string> {
  const env = opts.env ?? process.env;
  const { prices } = stripeConfig(env);
  const params: Record<string, string> = {
    mode: 'subscription',
    'line_items[0][price]': prices[plan] as string,
    'line_items[0][quantity]': '1',
    client_reference_id: org.id,
    'metadata[organizationId]': org.id,
    'metadata[plan]': plan,
    'subscription_data[metadata][organizationId]': org.id,
    'subscription_data[metadata][plan]': plan,
    success_url: `${appUrl(env)}/client/abonnement?paiement=ok`,
    cancel_url: `${appUrl(env)}/client/abonnement?paiement=annule`,
    allow_promotion_codes: 'true',
    'tax_id_collection[enabled]': 'true',
    billing_address_collection: 'required',
    locale: 'fr',
  };
  if (org.stripeCustomerId) params.customer = org.stripeCustomerId;
  else params.customer_email = customerEmail;
  const session = await stripePost('/checkout/sessions', params, { env, fetchImpl: opts.fetchImpl });
  if (typeof session.url !== 'string') throw new Error('Stripe : session sans adresse');
  return session.url;
}

/** Portail client Stripe (factures, moyen de paiement, résiliation). */
export async function createPortalSession(stripeCustomerId: string, opts: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {}): Promise<string> {
  const env = opts.env ?? process.env;
  const session = await stripePost('/billing_portal/sessions', { customer: stripeCustomerId, return_url: `${appUrl(env)}/client/abonnement` }, { env, fetchImpl: opts.fetchImpl });
  if (typeof session.url !== 'string') throw new Error('Stripe : portail sans adresse');
  return session.url;
}

/**
 * Vérifie l'en-tête Stripe-Signature (t=...,v1=...) : HMAC-SHA256 de « t.corps » avec le secret du webhook,
 * comparaison en temps constant, horodatage à moins de 5 minutes (anti-rejeu).
 */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowS = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !secret) return false;
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || signatures.length === 0 || Math.abs(nowS - t) > SIGNATURE_TOLERANCE_S) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex'));
  return signatures.some((sig) => {
    const given = Buffer.from(sig ?? '');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };

/** Applique un événement Stripe signé. Idempotent : un même événement n'est appliqué qu'une fois. */
export async function handleStripeEvent(event: StripeEvent, env: NodeJS.ProcessEnv = process.env): Promise<'applied' | 'duplicate' | 'ignored'> {
  if (!event?.id || !event.type) return 'ignored';
  if (await prisma.billingEvent.findUnique({ where: { id: event.id } })) return 'duplicate';
  const obj = event.data?.object ?? {};
  let applied = false;

  if (event.type === 'checkout.session.completed') {
    const meta = (obj.metadata ?? {}) as Record<string, unknown>;
    const organizationId = typeof obj.client_reference_id === 'string' ? obj.client_reference_id : meta.organizationId;
    const plan = meta.plan;
    if (typeof organizationId === 'string' && isPaidPlan(plan) && obj.mode === 'subscription') {
      const org = await prisma.organization.findFirst({ where: { id: organizationId }, select: { id: true } });
      if (org) {
        await prisma.organization.update({
          where: { id: org.id },
          data: {
            plan,
            stripeCustomerId: typeof obj.customer === 'string' ? obj.customer : null,
            stripeSubscriptionId: typeof obj.subscription === 'string' ? obj.subscription : null,
          },
        });
        applied = true;
      }
    }
  } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const subscriptionId = typeof obj.id === 'string' ? obj.id : null;
    const org = subscriptionId
      ? await prisma.organization.findFirst({ where: { stripeSubscriptionId: subscriptionId }, select: { id: true, plan: true } })
      : null;
    if (org) {
      const status = obj.status;
      const items = (obj.items as { data?: { price?: { id?: string } }[] } | undefined)?.data ?? [];
      const pricePlan = planForPrice(items[0]?.price?.id, env);
      const active = event.type === 'customer.subscription.updated' && (status === 'active' || status === 'trialing' || status === 'past_due');
      // L'offre RSSI externalisé est fixée à la main : Stripe ne la remplace jamais.
      if (org.plan !== 'rssi') {
        const next: Plan = active && pricePlan ? pricePlan : 'aucun';
        await prisma.organization.update({
          where: { id: org.id },
          data: { plan: next, ...(event.type === 'customer.subscription.deleted' ? { stripeSubscriptionId: null } : {}) },
        });
      }
      applied = true;
    }
  }

  await prisma.billingEvent.create({ data: { id: event.id, type: event.type } });
  return applied ? 'applied' : 'ignored';
}

