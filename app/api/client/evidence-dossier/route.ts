import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { organizationAllows } from '@/lib/billing/plans';
import { buildEvidenceDossier, renderEvidenceDossierHtml } from '@/lib/organizations/evidence-dossier';

/** Le client télécharge SON dossier de preuves (HTML à imprimer en PDF) pour un client ou un assureur. */
export const GET = withApiAuth(
  async (_request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const organization = await prisma.organization.findFirst({ where: { id: user.organizationId }, select: { id: true, plan: true, trialEndsAt: true } });
    if (!organization) return jsonError('Client non trouvé', 404);
    if (!organizationAllows(organization, 'evidence_dossier')) return jsonError('Le dossier de preuves est inclus dans les offres payantes', 403);
    const dossier = await buildEvidenceDossier(organization.id);
    if (!dossier) return jsonError('Client non trouvé', 404);
    await logActivity(user, { action: 'client.evidence_dossier.export', targetType: 'organization', targetId: organization.id, organizationId: organization.id });
    return new NextResponse(renderEvidenceDossierHtml(dossier), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="dossier-securite-${dossier.generatedAt.toISOString().slice(0, 10)}.html"`,
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  },
  { roles: ['client'] }
);
