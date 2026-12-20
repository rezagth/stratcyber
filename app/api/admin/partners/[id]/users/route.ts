import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { createScopedAccount } from '@/lib/partners/accounts';

/**
 * Création d'un compte partenaire par l'administrateur InfraCyb. La double authentification sera
 * exigée à la première connexion (middleware), comme pour l'administrateur.
 */
export const POST = withApiAuth<{ id: string }>(
  async (request, { params, user: actor }) => {
    const { id: partnerId } = await params;
    const partner = await prisma.partner.findUnique({ where: { id: partnerId }, select: { id: true } });
    if (!partner) return jsonError('Partenaire non trouvé', 404);
    const result = await createScopedAccount((await request.json().catch(() => null)) ?? {}, { role: 'partner', partnerId });
    if ('error' in result) return jsonError(result.error as string, result.status as number);
    await logActivity(actor, { action: 'partner.user.create', targetType: 'user', targetId: result.user.id, metadata: { partnerId } });
    return NextResponse.json({ user: result.user }, { status: 201 });
  },
  { roles: ['admin'] }
);
