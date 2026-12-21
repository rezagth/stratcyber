import { prisma } from '@/lib/db';

export type ClientBranding = { name: string; logoUrl: string | null; primaryColor: string | null };

/**
 * Marque du partenaire qui suit une organisation (marque blanche), ou null pour un client direct
 * ou un partenaire suspendu. Les valeurs ont été validées à l'enregistrement (logo https, couleur #RRGGBB).
 */
export async function brandingForOrganization(organizationId: string): Promise<ClientBranding | null> {
  const org = await prisma.organization.findFirst({ where: { id: organizationId }, select: { partnerId: true } });
  if (!org?.partnerId) return null;
  const partner = await prisma.partner.findFirst({
    where: { id: org.partnerId },
    select: { name: true, brandName: true, logoUrl: true, primaryColor: true, status: true },
  });
  if (!partner || partner.status !== 'Actif') return null;
  const logoUrl = partner.logoUrl && /^https:\/\/[^\s"'<>]+$/.test(partner.logoUrl) ? partner.logoUrl : null;
  const primaryColor = partner.primaryColor && /^#[0-9A-Fa-f]{6}$/.test(partner.primaryColor) ? partner.primaryColor : null;
  return { name: partner.brandName || partner.name, logoUrl, primaryColor };
}
