import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { handleBulkSuggest } from '@/lib/security-answers/bulk-route';

/** Pré-remplissage d'un questionnaire entier pour un client (administrateur InfraCyb). */
export const POST = withApiAuth<{ id: string }>(
  async (request, { params }) => {
    const { id } = await params;
    const organization = await prisma.organization.findFirst({ where: { id }, select: { id: true } });
    if (!organization) return jsonError('Client non trouvé', 404);
    return handleBulkSuggest(id, await request.json().catch(() => null));
  },
  { roles: ['admin'] }
);
