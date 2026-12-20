import { randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { organizationAllows } from '@/lib/billing/plans';

/**
 * Page de confiance publique d'un client (/confiance/<slug>).
 *
 * Ce qui est publié est volontairement limité à des AGRÉGATS et à des TITRES : taux de contrôles
 * conformes, référentiels couverts, titres des politiques validées, date du dernier audit partagé.
 * Jamais le score détaillé, les constats, les preuves, les risques ou les incidents.
 * La page n'existe que si le client l'a publiée ET si son offre l'inclut (Pro ou RSSI).
 */
export type PublicTrustView = {
  organizationName: string;
  intro: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  controls: { assessed: number; compliant: number; compliantPercent: number | null };
  frameworks: string[];
  validatedPolicies: { title: string; type: string; validatedAt: Date | null }[];
  lastAuditAt: Date | null;
};

export const TRUST_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;

function parseFrameworks(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((f): f is string => typeof f === 'string') : [];
  } catch {
    return [];
  }
}

/** Identifiant public : nom simplifié + suffixe aléatoire, pour qu'il ne soit pas devinable d'un client à l'autre. */
export function newTrustSlug(organizationName: string, random = randomBytes(4).toString('hex')): string {
  const base = organizationName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return `${base || 'client'}-${random}`;
}

export async function getPublicTrustView(slug: string): Promise<PublicTrustView | null> {
  if (typeof slug !== 'string' || !TRUST_SLUG_RE.test(slug)) return null;
  const organization = await prisma.organization.findFirst({
    where: { trustPageSlug: slug, trustPagePublished: true },
    select: { id: true, name: true, plan: true, trialEndsAt: true, trustPageIntro: true, trustPagePublishedAt: true, updatedAt: true },
  });
  if (!organization || !organizationAllows(organization, 'trust_page')) return null;

  const [controls, policies, audits] = await Promise.all([
    prisma.control.findMany({ where: { organizationId: organization.id }, select: { status: true, frameworks: true } }),
    prisma.clientPolicyDocument.findMany({
      where: { organizationId: organization.id, status: 'Validé' },
      orderBy: { title: 'asc' },
      select: { title: true, type: true, validatedAt: true },
    }),
    prisma.audit.findMany({ where: { organizationId: organization.id, sharedWithClient: true }, select: { createdAt: true } }),
  ]);

  const assessed = controls.filter((c) => c.status !== 'Non applicable' && c.status !== 'Non évalué');
  const compliant = assessed.filter((c) => c.status === 'Conforme').length;
  const frameworks = Array.from(new Set(controls.flatMap((c) => parseFrameworks(c.frameworks)))).sort();
  const lastAuditAt = audits.map((a) => new Date(a.createdAt)).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  return {
    organizationName: organization.name,
    intro: organization.trustPageIntro ?? null,
    publishedAt: organization.trustPagePublishedAt ?? null,
    updatedAt: organization.updatedAt,
    controls: {
      assessed: assessed.length,
      compliant,
      compliantPercent: assessed.length ? Math.round((compliant / assessed.length) * 100) : null,
    },
    frameworks,
    validatedPolicies: policies.map((p) => ({ title: p.title, type: p.type, validatedAt: p.validatedAt ?? null })),
    lastAuditAt,
  };
}

/** Publie, dépublie ou modifie le texte d'introduction de la page d'une organisation. */
export async function updateTrustPage(organizationId: string, body: unknown) {
  const organization = await prisma.organization.findFirst({
    where: { id: organizationId },
    select: { id: true, name: true, plan: true, trialEndsAt: true, trustPagePublished: true, trustPageSlug: true, trustPagePublishedAt: true },
  });
  if (!organization) return { error: 'Client non trouvé', status: 404 } as const;
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const data: Record<string, unknown> = {};

  if (b.intro !== undefined) {
    if (b.intro !== null && typeof b.intro !== 'string') return { error: 'Texte d\'introduction invalide', status: 400 } as const;
    const intro = typeof b.intro === 'string' ? b.intro.trim().slice(0, 1500) : '';
    data.trustPageIntro = intro || null;
  }
  if (b.published !== undefined) {
    if (typeof b.published !== 'boolean') return { error: 'Valeur « publiée » invalide', status: 400 } as const;
    if (b.published && !organizationAllows(organization, 'trust_page')) {
      return { error: 'La page de confiance est incluse dans les offres Pro et RSSI externalisé', status: 403 } as const;
    }
    data.trustPagePublished = b.published;
    if (b.published && !organization.trustPageSlug) data.trustPageSlug = newTrustSlug(organization.name);
    if (b.published && !organization.trustPagePublished) data.trustPagePublishedAt = new Date();
  }
  if (Object.keys(data).length === 0) return { error: 'Aucun champ à modifier', status: 400 } as const;

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data,
    select: { trustPagePublished: true, trustPageSlug: true, trustPageIntro: true, trustPagePublishedAt: true, plan: true, trialEndsAt: true },
  });
  return { trustPage: { ...updated, available: organizationAllows(updated, 'trust_page') } } as const;
}

export async function readTrustPageSettings(organizationId: string) {
  const organization = await prisma.organization.findFirst({
    where: { id: organizationId },
    select: { trustPagePublished: true, trustPageSlug: true, trustPageIntro: true, trustPagePublishedAt: true, plan: true, trialEndsAt: true },
  });
  if (!organization) return null;
  return { ...organization, available: organizationAllows(organization, 'trust_page') };
}
