import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { activePartnerOf, findPartnerOrganization } from '@/lib/partners/access';
import { createScopedAccount } from '@/lib/partners/accounts';

/** Comptes de l'espace client d'un client du partenaire. */
export const GET = withApiAuth<{ id: string }>(
  async (_request, { params, user }) => {
    if (!(await activePartnerOf(user))) return jsonError('Accès interdit', 403);
    const { id } = await params;
    const organization = await findPartnerOrganization(user, id);
    if (!organization) return jsonError('Client non trouvé', 404);
    const users = await prisma.user.findMany({
      where: { organizationId: organization.id, role: 'client' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    return NextResponse.json(users);
  },
  { roles: ['partner'] }
);

/** Le partenaire invite un utilisateur dans l'espace client de SON client (compte 'client' en lecture et suivi). */
export const POST = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    if (!(await activePartnerOf(user))) return jsonError('Accès interdit', 403);
    const { id } = await params;
    const organization = await findPartnerOrganization(user, id);
    if (!organization) return jsonError('Client non trouvé', 404);
    const result = await createScopedAccount((await request.json().catch(() => null)) ?? {}, { role: 'client', organizationId: organization.id });
    if ('error' in result) return jsonError(result.error as string, result.status as number);
    await logActivity(user, { action: 'partner.client_user.create', targetType: 'user', targetId: result.user.id, organizationId: organization.id });
    return NextResponse.json({ user: result.user }, { status: 201 });
  },
  { roles: ['partner'] }
);
