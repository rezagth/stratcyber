import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';

const organizationIdOf = (body: unknown) =>
  body && typeof body === 'object' && typeof (body as { organizationId?: unknown }).organizationId === 'string'
    ? ((body as { organizationId: string }).organizationId)
    : '';

/** Rattache un client existant à un partenaire (le partenaire voit alors ses indicateurs). */
export const POST = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id: partnerId } = await params;
    const organizationId = organizationIdOf(await request.json().catch(() => null));
    if (!organizationId) return jsonError('organizationId requis', 400);
    const [partner, organization] = await Promise.all([
      prisma.partner.findUnique({ where: { id: partnerId }, select: { id: true } }),
      prisma.organization.findFirst({ where: { id: organizationId }, select: { id: true, partnerId: true } }),
    ]);
    if (!partner) return jsonError('Partenaire non trouvé', 404);
    if (!organization) return jsonError('Client non trouvé', 404);
    if (organization.partnerId && organization.partnerId !== partnerId) {
      return jsonError('Ce client est déjà suivi par un autre partenaire : détachez-le d\'abord', 409);
    }
    await prisma.organization.update({ where: { id: organizationId }, data: { partnerId } });
    await logActivity(user, { action: 'partner.organization.attach', targetType: 'organization', targetId: organizationId, organizationId, metadata: { partnerId } });
    return NextResponse.json({ organizationId, partnerId });
  },
  { roles: ['admin'] }
);

/** Détache un client de ce partenaire : il redevient un client direct d'InfraCyb. */
export const DELETE = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id: partnerId } = await params;
    const organizationId = request.nextUrl.searchParams.get('organizationId') ?? '';
    if (!organizationId) return jsonError('organizationId requis', 400);
    const organization = await prisma.organization.findFirst({ where: { id: organizationId, partnerId }, select: { id: true } });
    if (!organization) return jsonError('Client non trouvé chez ce partenaire', 404);
    await prisma.organization.update({ where: { id: organizationId }, data: { partnerId: null } });
    await logActivity(user, { action: 'partner.organization.detach', targetType: 'organization', targetId: organizationId, organizationId, metadata: { partnerId } });
    return NextResponse.json({ organizationId, partnerId: null });
  },
  { roles: ['admin'] }
);
