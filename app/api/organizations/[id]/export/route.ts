import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { exportOrganization } from '@/lib/organizations/export';

/** Export RGPD de toutes les données d'un client, en fichier JSON. Administrateur uniquement. */
export const GET = withApiAuth<{ id: string }>(
  async (_request, { params, user }) => {
    const { id } = await params;
    const data = await exportOrganization(id);
    if (!data) return jsonError('Client non trouvé', 404);
    await logActivity(user, { action: 'organization.export', targetType: 'organization', targetId: id, organizationId: id });
    const date = data.exportedAt.slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="export-client-${id}-${date}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  },
  { roles: ['admin'] }
);
