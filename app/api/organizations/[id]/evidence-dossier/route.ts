import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { buildEvidenceDossier, renderEvidenceDossierHtml } from '@/lib/organizations/evidence-dossier';

/** Dossier de preuves d'un client, côté administrateur InfraCyb. */
export const GET = withApiAuth<{ id: string }>(
  async (_request, { params, user }) => {
    const { id } = await params;
    const dossier = await buildEvidenceDossier(id);
    if (!dossier) return jsonError('Client non trouvé', 404);
    await logActivity(user, { action: 'organization.evidence_dossier.export', targetType: 'organization', targetId: id, organizationId: id });
    return new NextResponse(renderEvidenceDossierHtml(dossier), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="dossier-securite-${id}-${dossier.generatedAt.toISOString().slice(0, 10)}.html"`,
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  },
  { roles: ['admin'] }
);
