import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { readTrustPageSettings, updateTrustPage } from '@/lib/trust/public-view';

/** Réglages de la page de confiance d'un client, côté administrateur InfraCyb. */
export const GET = withApiAuth<{ id: string }>(
  async (_request, { params }) => {
    const { id } = await params;
    const settings = await readTrustPageSettings(id);
    return settings ? NextResponse.json(settings) : jsonError('Client non trouvé', 404);
  },
  { roles: ['admin'] }
);

export const PATCH = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id } = await params;
    const result = await updateTrustPage(id, await request.json().catch(() => null));
    if ('error' in result) return jsonError(result.error as string, result.status as number);
    await logActivity(user, { action: 'organization.trust_page.update', targetType: 'organization', targetId: id, organizationId: id, metadata: { published: result.trustPage.trustPagePublished } });
    return NextResponse.json(result.trustPage);
  },
  { roles: ['admin'] }
);
