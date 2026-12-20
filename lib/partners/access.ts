import type { AuthedUser } from '@/lib/auth/api-auth';
import { prisma } from '@/lib/db';

/**
 * Cloisonnement des comptes partenaires (expert-comptable, infogérant…).
 *
 * Un compte 'partner' ne voit QUE les organisations dont `partnerId` est le sien. Comme pour
 * `organizationScopeWhere`, on ne renvoie jamais un filtre contenant `undefined` (Prisma l'ignorerait
 * et ouvrirait toutes les organisations) : sans partnerId, la réponse est `null` = accès refusé.
 */
export function partnerOrganizationWhere(user: AuthedUser): { partnerId: string } | null {
  if (user.role !== 'partner' || !user.partnerId) return null;
  return { partnerId: user.partnerId };
}

/**
 * Organisation `organizationId` si et seulement si elle appartient au partenaire du compte.
 * Renvoie `null` dans tous les autres cas (autre partenaire, client direct, compte non partenaire),
 * pour que la route réponde 404 sans révéler l'existence de la ressource.
 */
export async function findPartnerOrganization(user: AuthedUser, organizationId: string) {
  const where = partnerOrganizationWhere(user);
  if (!where || !organizationId) return null;
  return prisma.organization.findFirst({
    where: { id: organizationId, partnerId: where.partnerId },
    select: { id: true, name: true, sector: true, headcount: true, plan: true, partnerId: true, createdAt: true },
  });
}

/**
 * Partenaire actif du compte, ou `null` (compte non partenaire, partenaire suspendu ou supprimé).
 * Le rattachement est relu en base à chaque requête : un compte retiré d'un partenaire (ou passé à un
 * autre rôle) perd l'accès immédiatement, sans attendre l'expiration de sa session (24 h).
 */
export async function activePartnerOf(user: AuthedUser) {
  const where = partnerOrganizationWhere(user);
  if (!where) return null;
  const [account, partner] = await Promise.all([
    prisma.user.findFirst({ where: { id: user.id, role: 'partner', partnerId: where.partnerId }, select: { id: true } }),
    prisma.partner.findFirst({ where: { id: where.partnerId } }),
  ]);
  return account && partner && partner.status === 'Actif' ? partner : null;
}
