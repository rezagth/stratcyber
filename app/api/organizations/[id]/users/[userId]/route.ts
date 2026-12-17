import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { eraseClientUser } from '@/lib/organizations/erase';

/**
 * Efface définitivement un compte client (droit à l'effacement, départ d'un salarié du client).
 * Administrateur uniquement. Le compte doit appartenir à CETTE organisation : sinon 404, rien n'est effacé.
 */
export const DELETE = withApiAuth<{ id: string; userId: string }>(
  async (_request, { params, user }) => {
    const { id: organizationId, userId } = await params;
    const erased = await eraseClientUser(organizationId, userId);
    if (!erased) return jsonError('Compte non trouvé', 404);
    await logActivity(user, {
      action: 'user.delete',
      targetType: 'user',
      targetId: userId,
      organizationId,
    });
    return NextResponse.json({ deleted: true });
  },
  { roles: ['admin'] }
);
