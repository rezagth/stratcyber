import type { AuthedUser } from '@/lib/auth/api-auth';

/** Même format que celui accepté par /api/integrations/crm. */
export const CRM_ID = /^[\w-]{1,64}$/;

export type CrmLookup =
  | { kind: 'redirect'; organizationId: string }
  | { kind: 'login' }
  | { kind: 'forbidden' }
  | { kind: 'invalid' }
  | { kind: 'not-found' };

/**
 * Passage depuis le CRM InfraCyb : retrouve l'organisation StratCyber à partir de l'identifiant CRM.
 * Réservé à l'administrateur (les dossiers clients ne s'ouvrent qu'à lui).
 * `findByCrmId` est injecté pour rester testable sans base.
 */
export async function lookupCrmOrganization(
  user: AuthedUser | null,
  crmId: string,
  findByCrmId: (crmId: string) => Promise<{ id: string } | null>
): Promise<CrmLookup> {
  if (!user) return { kind: 'login' };
  if (user.role !== 'admin') return { kind: 'forbidden' };
  if (!CRM_ID.test(crmId)) return { kind: 'invalid' };
  const org = await findByCrmId(crmId);
  return org ? { kind: 'redirect', organizationId: org.id } : { kind: 'not-found' };
}
