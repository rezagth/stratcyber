// @vitest-environment node
import { createHmac } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { NextRequest } from 'next/server';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { handleStripeEvent, planForPrice, verifyStripeSignature } from '@/lib/billing/stripe';
import { POST as WEBHOOK } from '@/app/api/public/stripe-webhook/route';
import { POST as CHECKOUT } from '@/app/api/client/billing/checkout/route';
import { runTrialEmailJob } from '@/lib/trial/emails';
import { addAiDrafts, bulkSuggest, toPrefillCsv } from '@/lib/security-answers/bulk';
import { compareLatestAudits } from '@/lib/audit/compare';
import { GET as BRANDING } from '@/app/api/client/branding/route';
import { _resetAlertThrottle, redact, sendErrorAlert } from '@/lib/observability/alert';
import { createDemoOrganization, DEMO_ORGANIZATION_NAME } from '@/lib/demo/seed';
import { POST as DEMO } from '@/app/api/admin/demo/route';
import { getPublicTrustView } from '@/lib/trust/public-view';
import { setEmailProviderForTests } from '@/lib/email/get-provider';
import type { EmailMessage, EmailProvider } from '@/lib/email/provider';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const STRIPE_ENV = { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_PRICE_ESSENTIEL: 'price_ess', STRIPE_PRICE_PRO: 'price_pro' } as unknown as NodeJS.ProcessEnv;
const clientOf = (organizationId: string) => ({ id: `c-${organizationId}`, email: `${organizationId}@client.fr`, name: 'Direction', role: 'client', organizationId });
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const sign = (payload: string, t = Math.floor(Date.now() / 1000), secret = 'whsec_test') =>
  `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;
const webhook = (event: unknown, signature?: string) => {
  const payload = JSON.stringify(event);
  return WEBHOOK(new NextRequest('http://localhost/api/public/stripe-webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': signature ?? sign(payload) } }));
};
const sent: EmailMessage[] = [];
const provider: EmailProvider = { name: 'test', simulated: true, send: async (m) => { sent.push(m); return {}; } };
const DAY = 864e5;

beforeEach(() => {
  resetDb();
  sent.length = 0;
  setEmailProviderForTests(provider);
  vi.mocked(getServerSession).mockReset();
  tables.organization.push(
    { id: 'org-1', name: 'Client 1', plan: 'aucun' },
    { id: 'org-rssi', name: 'RSSI', plan: 'rssi', stripeSubscriptionId: 'sub_rssi' },
    { id: 'org-partner', name: 'Client partenaire', plan: 'essentiel', partnerId: 'p1' },
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  setEmailProviderForTests(null);
});

describe('paiement Stripe', () => {
  it('vérifie la signature : bonne, falsifiée, trop ancienne, absente', () => {
    const payload = '{"id":"evt_1"}';
    expect(verifyStripeSignature(payload, sign(payload), 'whsec_test')).toBe(true);
    expect(verifyStripeSignature(payload, sign(payload, undefined, 'autre'), 'whsec_test')).toBe(false);
    expect(verifyStripeSignature(payload, sign(payload, Math.floor(Date.now() / 1000) - 3600), 'whsec_test')).toBe(false);
    expect(verifyStripeSignature(payload, null, 'whsec_test')).toBe(false);
    expect(verifyStripeSignature('{"id":"evt_2"}', sign(payload), 'whsec_test')).toBe(false);
  });

  it('reconnaît seulement nos prix', () => {
    expect(planForPrice('price_pro', STRIPE_ENV)).toBe('pro');
    expect(planForPrice('price_inconnu', STRIPE_ENV)).toBeNull();
  });

  it('le webhook refuse tout sans configuration ou sans signature valide', async () => {
    expect((await webhook({ id: 'evt_1', type: 'x', data: { object: {} } })).status).toBe(503);
    for (const [k, v] of Object.entries(STRIPE_ENV)) vi.stubEnv(k, String(v));
    expect((await webhook({ id: 'evt_1', type: 'x', data: { object: {} } }, 't=1,v1=faux')).status).toBe(400);
  });

  it('active l\'offre après un paiement confirmé, une seule fois', async () => {
    for (const [k, v] of Object.entries(STRIPE_ENV)) vi.stubEnv(k, String(v));
    const event = { id: 'evt_ok', type: 'checkout.session.completed', data: { object: { mode: 'subscription', client_reference_id: 'org-1', customer: 'cus_1', subscription: 'sub_1', metadata: { plan: 'pro', organizationId: 'org-1' } } } };
    const res = await webhook(event);
    expect((await res.json()).result).toBe('applied');
    expect(tables.organization[0]).toMatchObject({ plan: 'pro', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' });
    tables.organization[0].plan = 'essentiel';
    expect((await (await webhook(event)).json()).result).toBe('duplicate');
    expect(tables.organization[0].plan).toBe('essentiel');
  });

  it('repasse à « aucun » quand l\'abonnement est résilié, sans jamais toucher à l\'offre RSSI', async () => {
    tables.organization[0].stripeSubscriptionId = 'sub_1';
    tables.organization[0].plan = 'pro';
    expect(await handleStripeEvent({ id: 'evt_del', type: 'customer.subscription.deleted', data: { object: { id: 'sub_1', status: 'canceled' } } }, STRIPE_ENV)).toBe('applied');
    expect(tables.organization[0]).toMatchObject({ plan: 'aucun', stripeSubscriptionId: null });
    await handleStripeEvent({ id: 'evt_rssi', type: 'customer.subscription.deleted', data: { object: { id: 'sub_rssi', status: 'canceled' } } }, STRIPE_ENV);
    expect(tables.organization[1].plan).toBe('rssi');
  });

  it('change d\'offre quand le prix de l\'abonnement change', async () => {
    tables.organization[0].stripeSubscriptionId = 'sub_1';
    await handleStripeEvent({ id: 'evt_up', type: 'customer.subscription.updated', data: { object: { id: 'sub_1', status: 'active', items: { data: [{ price: { id: 'price_ess' } }] } } } }, STRIPE_ENV);
    expect(tables.organization[0].plan).toBe('essentiel');
  });

  it('paiement : fermé sans configuration, refusé aux clients d\'un partenaire, page Stripe sinon', async () => {
    loginAs(clientOf('org-1'));
    const body = { method: 'POST', body: JSON.stringify({ plan: 'pro' }), headers: { 'content-type': 'application/json' } };
    expect((await CHECKOUT(req('/api/client/billing/checkout', body), ctx({}))).status).toBe(503);
    for (const [k, v] of Object.entries(STRIPE_ENV)) vi.stubEnv(k, String(v));
    loginAs(clientOf('org-partner'));
    expect((await CHECKOUT(req('/api/client/billing/checkout', body), ctx({}))).status).toBe(409);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ url: 'https://checkout.stripe.com/c/pay/cs_test' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    loginAs(clientOf('org-1'));
    const res = await CHECKOUT(req('/api/client/billing/checkout', body), ctx({}));
    expect(await res.json()).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test' });
    const sentBody = new URLSearchParams(String((fetchMock.mock.calls[0] as unknown[])[1] && ((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).body));
    expect(sentBody.get('client_reference_id')).toBe('org-1');
    expect(sentBody.get('line_items[0][price]')).toBe('price_pro');
    expect(tables.organization[0].plan).toBe('aucun');
    vi.unstubAllGlobals();
  });
});

describe('e-mails de l\'essai', () => {
  it('bienvenue, rappel à J-3 et fin d\'essai, une seule fois chacun, jamais aux comptes non confirmés', async () => {
    const now = new Date('2027-01-10T08:00:00Z');
    tables.organization.push({ id: 'org-trial', name: 'Essai', plan: 'aucun', trialEndsAt: new Date(now.getTime() + 2 * DAY) });
    tables.user.push(
      { id: 'u-ok', email: 'ok@essai.fr', role: 'client', organizationId: 'org-trial', emailVerificationRequired: false },
      { id: 'u-pending', email: 'pending@essai.fr', role: 'client', organizationId: 'org-trial', emailVerificationRequired: true },
    );
    const first = await runTrialEmailJob(now);
    expect(first).toMatchObject({ welcome: 1, reminder: 1, ended: 0 });
    expect(sent.every((m) => m.to === 'ok@essai.fr')).toBe(true);
    expect((await runTrialEmailJob(now))).toMatchObject({ welcome: 0, reminder: 0 });
    const later = await runTrialEmailJob(new Date(now.getTime() + 3 * DAY));
    expect(later.ended).toBe(1);
  });
});

describe('brouillons IA', () => {
  it('ne complète que les questions sans réponse, n\'envoie que la question et marque le CSV', async () => {
    const { proposals } = bulkSuggest(['Avez-vous une PSSI ?', 'Chiffrez-vous les portables ?'], [
      { id: 's1', question: 'Avez-vous une PSSI ?', answer: 'Oui', isNotApplicable: false, notApplicableReason: null, status: 'Validé', answeredAt: new Date() },
    ]);
    const prompts: string[] = [];
    const count = await addAiDrafts(proposals, async (p) => { prompts.push(p.user); return 'Oui, [outil de chiffrement] est activé sur [périmètre].'; });
    expect(count).toBe(1);
    expect(prompts).toEqual(['Question : Chiffrez-vous les portables ?']);
    expect(toPrefillCsv(proposals)).toContain('Brouillon IA à adapter et vérifier');
  });
});

describe('progression entre deux audits', () => {
  it('compare les deux derniers audits partagés, par domaine', async () => {
    tables.audit.push(
      { id: 'a1', organizationId: 'org-1', sharedWithClient: true, score: 40, createdAt: new Date('2026-06-01') },
      { id: 'a2', organizationId: 'org-1', sharedWithClient: true, score: 62, createdAt: new Date('2026-12-01') },
      { id: 'a3', organizationId: 'org-1', sharedWithClient: false, score: 99, createdAt: new Date('2026-12-15') },
    );
    tables.auditResponse.push(
      { id: 'r1', auditId: 'a1', category: 'Technique', score: 30 },
      { id: 'r2', auditId: 'a2', category: 'Technique', score: 70 },
      { id: 'r3', auditId: 'a3', category: 'Technique', score: 100 },
    );
    const c = await compareLatestAudits('org-1');
    expect(c).toMatchObject({ delta: 22, categories: [{ category: 'Technique', previous: 30, current: 70, delta: 40 }] });
    expect(await compareLatestAudits('org-rssi')).toBeNull();
  });
});

describe('marque blanche', () => {
  it('le client d\'un partenaire actif voit sa marque, un client direct ou d\'un partenaire suspendu non', async () => {
    tables.partner.push({ id: 'p1', name: 'Cabinet A', brandName: 'Cabinet A Conseil', logoUrl: 'https://cabinet-a.fr/logo.png', primaryColor: '#123456', status: 'Actif' });
    loginAs(clientOf('org-partner'));
    expect(await (await BRANDING(req('/api/client/branding'), ctx({}))).json()).toEqual({ name: 'Cabinet A Conseil', logoUrl: 'https://cabinet-a.fr/logo.png', primaryColor: '#123456' });
    loginAs(clientOf('org-1'));
    expect(await (await BRANDING(req('/api/client/branding'), ctx({}))).json()).toBeNull();
    tables.partner[0].status = 'Suspendu';
    loginAs(clientOf('org-partner'));
    expect(await (await BRANDING(req('/api/client/branding'), ctx({}))).json()).toBeNull();
  });
});

describe('alertes d\'erreurs', () => {
  beforeEach(() => _resetAlertThrottle());
  it('masque les e-mails et les longs nombres, exige https et limite la fréquence', async () => {
    expect(redact('échec pour jean@client.fr carte 4970101234567890')).toBe('échec pour [e-mail] carte [nombre]');
    const fetchImpl = vi.fn(async () => new Response('ok'));
    expect(await sendErrorAlert({ message: 'x', path: '/api/a' }, { env: { ERROR_ALERT_WEBHOOK_URL: 'http://non-chiffre' } as unknown as NodeJS.ProcessEnv, fetchImpl })).toBe(false);
    const env = { ERROR_ALERT_WEBHOOK_URL: 'https://hooks.example/abc' } as unknown as NodeJS.ProcessEnv;
    expect(await sendErrorAlert({ message: 'boom', path: '/api/a?token=secret', method: 'GET' }, { env, fetchImpl, now: 1 })).toBe(true);
    expect(String(((fetchImpl.mock.calls[0] as unknown[])[1] as RequestInit).body)).not.toContain('token=secret');
    expect(await sendErrorAlert({ message: 'boom', path: '/api/a', method: 'GET' }, { env, fetchImpl, now: 2 })).toBe(false);
  });
});

describe('client de démonstration', () => {
  it('crée une entreprise fictive complète une seule fois, avec un compte de démo', async () => {
    const first = await createDemoOrganization('admin-1', { clientEmail: 'Demo@InfraCyb.fr', clientPassword: 'demonstration-2027' });
    expect(first.created).toBe(true);
    const org = tables.organization.find((o) => o.name === DEMO_ORGANIZATION_NAME)!;
    expect(org.plan).toBe('pro');
    expect(tables.audit.filter((a) => a.organizationId === org.id)).toHaveLength(2);
    expect(tables.actionPlanItem.filter((a) => a.organizationId === org.id).length).toBe(6);
    expect(tables.user.find((u) => u.email === 'demo@infracyb.fr')).toMatchObject({ role: 'client', organizationId: org.id });
    expect(await getPublicTrustView(org.trustPageSlug)).not.toBeNull();
    expect(await compareLatestAudits(org.id)).toMatchObject({ delta: 22 });
    const again = await createDemoOrganization('admin-1');
    expect(again).toEqual({ created: false, organizationId: org.id });
    expect(tables.audit).toHaveLength(2);
  });

  it('réservé à l\'administrateur', async () => {
    loginAs(clientOf('org-1'));
    expect((await DEMO(req('/api/admin/demo', { method: 'POST', body: '{}' }), ctx({}))).status).toBe(403);
    loginAs(admin);
    expect((await DEMO(req('/api/admin/demo', { method: 'POST', body: JSON.stringify({ clientEmail: 'x@y.fr', clientPassword: 'court' }) }), ctx({}))).status).toBe(400);
  });
});
