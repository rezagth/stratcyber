import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { organizationAllows } from '@/lib/billing/plans';
import { handleBulkSuggest } from '@/lib/security-answers/bulk-route';

/**
 * Pré-remplissage en libre-service : le client colle le questionnaire reçu et récupère les réponses qu'il a
 * déjà données. Inclus dans les offres Pro et RSSI externalisé. L'organisation vient de la session.
 */
export const POST = withApiAuth(
  async (request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const organization = await prisma.organization.findFirst({ where: { id: user.organizationId }, select: { id: true, plan: true, trialEndsAt: true } });
    if (!organization) return jsonError('Client non trouvé', 404);
    if (!organizationAllows(organization, 'questionnaire_assist')) {
      return jsonError('Le pré-remplissage des questionnaires est inclus dans les offres Pro et RSSI externalisé', 403);
    }
    return handleBulkSuggest(organization.id, await request.json().catch(() => null));
  },
  { roles: ['client'] }
);
