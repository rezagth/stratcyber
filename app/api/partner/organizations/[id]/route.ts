import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { activePartnerOf, findPartnerOrganization } from '@/lib/partners/access';
import { summarizeOrganizations } from '@/lib/partners/summary';

/** Indicateurs d'un client du partenaire. 404 pour un client d'un autre partenaire ou un client direct. */
export const GET = withApiAuth<{ id: string }>(
  async (_request, { params, user }) => {
    if (!(await activePartnerOf(user))) return jsonError('Accès interdit', 403);
    const { id } = await params;
    const organization = await findPartnerOrganization(user, id);
    if (!organization) return jsonError('Client non trouvé', 404);
    const [summary] = await summarizeOrganizations([organization.id]);
    return NextResponse.json({ ...organization, summary });
  },
  { roles: ['partner'] }
);
