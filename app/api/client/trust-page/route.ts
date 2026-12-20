import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { readTrustPageSettings, updateTrustPage } from '@/lib/trust/public-view';

/** Le client publie ou retire SA page de confiance. L'organisation vient toujours de la session. */
export const GET = withApiAuth(
  async (_request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const settings = await readTrustPageSettings(user.organizationId);
    return settings ? NextResponse.json(settings) : jsonError('Client non trouvé', 404);
  },
  { roles: ['client'] }
);

export const PATCH = withApiAuth(
  async (request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const result = await updateTrustPage(user.organizationId, await request.json().catch(() => null));
    if ('error' in result) return jsonError(result.error as string, result.status as number);
    await logActivity(user, { action: 'client.trust_page.update', targetType: 'organization', targetId: user.organizationId, organizationId: user.organizationId, metadata: { published: result.trustPage.trustPagePublished } });
    return NextResponse.json(result.trustPage);
  },
  { roles: ['client'] }
);
