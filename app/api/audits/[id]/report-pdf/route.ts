import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { buildAuditReportData } from '@/lib/audit-report/data';
import { renderAuditReportPdf } from '@/lib/audit-report/render';
import { buildSummary } from '@/lib/audit-report/synthesis';
import { logActivity } from '@/lib/activity-log';

/**
 * Rapport PDF d'un audit. Le périmètre est calculé côté serveur à partir de la session :
 * propriétaire pour admin/user, audits partagés de son organisation pour un client.
 * Audit absent ou hors périmètre : même 404.
 * Par défaut : rapport client, court. `?version=technique` : annexe détaillée, jamais pour un client.
 */
export const GET = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id } = await params;

    const data = await buildAuditReportData(user, id);
    if (!data) return jsonError('Audit non trouvé', 404);

    const technical = user.role !== 'client' && new URL(request.url).searchParams.get('version') === 'technique';
    const needsSummary = technical || !data.brief;

    // Synthèse exécutive (annexe seulement) : IA si configurée, sinon texte construit à partir des chiffres de l'audit.
    const summary = needsSummary ? await buildSummary({
      score: data.audit.score,
      maturity: data.audit.maturity,
      categoryScores: data.categoryScores,
      actions: data.actionItems.map((a) => ({ title: a.title, priority: a.priority, dueDate: a.dueDate })),
    }) : { paragraphs: [] };
    const pdf = await renderAuditReportPdf(data, summary.paragraphs, technical ? 'technique' : 'client');
    await logActivity(user, {
      action: 'audit.report-pdf',
      targetType: 'audit',
      targetId: data.audit.id,
      organizationId: user.organizationId ?? null,
    });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${technical ? 'annexe-technique' : 'rapport-audit'}-${data.audit.id}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  },
  { roles: ['admin', 'user', 'client'] }
);
