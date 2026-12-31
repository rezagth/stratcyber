import { prisma } from '@/lib/db';
import { clientAuditWhere } from '@/lib/auth/access';
import type { AuthedUser } from '@/lib/auth/api-auth';
import { isActionable, severityRank } from '@/lib/scan/severity';
import { buildBrief } from '@/lib/audit-report/topics';

export type AuditReportScanFinding = {
  host: string;
  severity: string;
  title: string;
  detail: string;
  runAt: Date;
};

export type AuditReportPlanItem = {
  title: string;
  description: string | null;
  priority: string | null;
  owner: string | null;
  estimatedDuration: string | null;
};

const PRIORITY_RANK = (p: string | null) => { const i = ['Critique', 'Haute', 'Moyenne', 'Faible'].indexOf(p ?? ''); return i === -1 ? 9 : i; };

function parsePlan(raw: string | null): AuditReportPlanItem[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value
      .filter((item) => item && typeof item.title === 'string')
      .map((item) => ({
        title: item.title,
        description: typeof item.description === 'string' ? item.description : null,
        priority: typeof item.priority === 'string' ? item.priority : null,
        owner: typeof item.owner === 'string' ? item.owner : null,
        estimatedDuration: typeof item.estimatedDuration === 'string' ? item.estimatedDuration : null,
      }));
  } catch {
    return [];
  }
}

/**
 * Données du rapport PDF d'un audit. Le périmètre vient de la session, jamais de l'URL :
 * - admin / user : leurs propres audits (userId) ; rapport complet (domaines, conformité, réponses) ;
 * - client : les audits de SON organisation explicitement partagés ; rapport limité aux champs
 *   que l'espace client expose déjà (score, maturité, recommandations, plan d'action), sans les réponses ;
 * - `brief` : les sujets du rapport client, calculés ici à partir des réponses d'un audit déjà partagé.
 * Renvoie null si l'audit est absent OU hors périmètre (même réponse : pas d'énumération).
 */
export async function buildAuditReportData(user: AuthedUser, auditId: string) {
  const isClient = user.role === 'client';
  let where;
  if (isClient) {
    const scope = clientAuditWhere(user);
    if (!scope) return null;
    where = { id: auditId, ...scope };
  } else {
    where = { id: auditId, userId: user.id };
  }

  const audit = await prisma.audit.findFirst({
    where,
    include: isClient ? { responses: true } : { responses: true, complianceScores: true },
  });
  if (!audit) return null;

  // Plan d'action réel du client (priorisé, daté) : disponible quand l'audit est rattaché à un client
  // et que le demandeur n'est pas le client lui-même (il garde le rapport limité d'origine).
  const actionItems = !isClient && audit.organizationId
    ? await prisma.actionPlanItem.findMany({
        where: { organizationId: audit.organizationId, auditId: audit.id },
        select: { title: true, description: true, priority: true, responsible: true, dueDate: true, createdAt: true },
      })
    : [];

  // Nom du client audité (affiché en page de garde du rapport).
  const organization = audit.organizationId
    ? await prisma.organization.findFirst({ where: { id: audit.organizationId }, select: { name: true } })
    : null;

  // Constats VÉRIFIÉS par le contrôle externe non intrusif (campagnes de scan autorisées par écrit).
  // Le rapport complet reçoit tout constat non écarté ; le rapport du client seulement les constats
  // « Retenus », c'est-à-dire ceux que son espace client expose déjà comme vulnérabilités.
  let scanFindings: AuditReportScanFinding[] = [];
  let scanChecks = 0;
  if (audit.organizationId) {
    const campaigns = await prisma.scanCampaign.findMany({
      where: { organizationId: audit.organizationId, status: { not: 'Annulée' } },
      select: { id: true },
    });
    if (campaigns.length > 0) {
      const rows = await prisma.scanFinding.findMany({
        where: {
          campaignId: { in: campaigns.map((c) => c.id) },
          status: isClient ? 'Retenu' : { not: 'Écarté' },
        },
        select: { targetHost: true, severity: true, title: true, detail: true, runAt: true },
      });
      scanChecks = rows.length;
      scanFindings = rows
        .filter((r) => isActionable(r.severity))
        .map((r) => ({ host: r.targetHost, severity: r.severity, title: r.title, detail: r.detail, runAt: r.runAt }))
        .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || a.host.localeCompare(b.host));
    }
  }

  const allResponses = 'responses' in audit && Array.isArray(audit.responses) ? audit.responses : [];
  const brief = buildBrief({ score: audit.score ?? null, responses: allResponses });
  const responses = isClient ? [] : allResponses; // le client ne reçoit pas le détail brut
  const compliance = 'complianceScores' in audit && Array.isArray(audit.complianceScores) ? audit.complianceScores : [];

  const byCategory = new Map<string, number[]>();
  for (const r of responses) {
    byCategory.set(r.category, [...(byCategory.get(r.category) ?? []), r.score ?? 0]);
  }
  const categoryScores = [...byCategory.entries()].map(([category, scores]) => ({
    category,
    // Score de réponse sur 5 → pourcentage
    percent: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length / 5) * 100),
  }));

  return {
    brief,
    organizationName: organization?.name ?? null,
    detail: isClient ? ('summary' as const) : ('full' as const),
    audit: {
      id: audit.id,
      createdAt: audit.createdAt,
      score: audit.score ?? null,
      maturity: audit.maturity ?? null,
    },
    recommendations: (audit.recommendations ?? '')
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean),
    plan: parsePlan(audit.actionPlan ?? null),
    actionItems: [...actionItems].sort(
      (a, b) => PRIORITY_RANK(a.priority) - PRIORITY_RANK(b.priority) || (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity)
    ) as Array<Omit<(typeof actionItems)[number], 'createdAt'> & { createdAt?: Date }>,
    categoryScores,
    scan: {
      findings: scanFindings,
      checks: scanChecks,
      hosts: [...new Set(scanFindings.map((f) => f.host))].sort(),
      lastRunAt: scanFindings.reduce<Date | null>((latest, f) => (!latest || f.runAt > latest ? f.runAt : latest), null),
    },
    compliance: compliance.map((c) => ({ regulation: c.regulation, score: c.score, status: c.status })),
    responses: responses.map((r) => ({
      question: r.question,
      answer: r.answer,
      category: r.category,
      score: r.score ?? null,
    })),
  };
}

export type AuditReportData = NonNullable<Awaited<ReturnType<typeof buildAuditReportData>>>;
