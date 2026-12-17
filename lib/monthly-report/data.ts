import { prisma } from '@/lib/db';
import { latestReviewPerSystem, overdueAccessReviews } from '@/lib/access-reviews/overdue';
import { buildGovernanceDashboard } from '@/lib/governance/dashboard';
import { buildBudgetDashboard } from '@/lib/budget/dashboard';
import { buildTrainingDashboard } from '@/lib/training/dashboard';

const MONTH_LABELS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

/**
 * Rapport mensuel d'un client (module K) : synthèse du mois agrégeant les modules
 * existants (gouvernance, budget, formation, vulnérabilités, politiques, questionnaires,
 * fournisseurs) plus les événements survenus dans le mois (incidents détectés, actions
 * terminées). Purement une lecture agrégée, recalculée à la demande.
 */
export async function buildMonthlyReportData(organizationId: string, month: number, year: number) {
  const organization = await prisma.organization.findFirst({
    where: { id: organizationId },
    select: { id: true, name: true, sector: true, size: true, missionScope: true, serviceStatus: true, serviceCadenceDays: true, serviceLead: true },
  });
  if (!organization) return null;

  const periodStart = new Date(year, month - 1, 1);
  const periodEnd = new Date(year, month, 1); // exclusif

  const [
    governance, budget, training,
    vulnerabilities, policies, securityAnswers, suppliers,
    incidentsInPeriod, actionsCompletedInPeriod,
    assets, criticalServices, accessReviews,
  ] = await Promise.all([
    buildGovernanceDashboard(organizationId),
    buildBudgetDashboard(organizationId, year),
    buildTrainingDashboard(organizationId),
    prisma.clientVulnerability.findMany({ where: { organizationId }, select: { status: true, severity: true } }),
    prisma.clientPolicyDocument.findMany({ where: { organizationId }, select: { status: true } }),
    prisma.securityAnswer.findMany({ where: { organizationId }, select: { status: true } }),
    prisma.supplier.findMany({ where: { organizationId }, select: { status: true, hasSecurityClause: true, lastReviewDate: true } }),
    prisma.incidentCase.findMany({
      where: { organizationId, detectedAt: { gte: periodStart, lt: periodEnd } },
      select: { title: true, severity: true, status: true, detectedAt: true },
      orderBy: { detectedAt: 'asc' },
    }),
    prisma.actionPlanItem.findMany({
      where: { organizationId, status: 'Terminé', proofDate: { gte: periodStart, lt: periodEnd } },
      select: { title: true, category: true, proofDate: true },
      orderBy: { proofDate: 'asc' },
    }),
    prisma.organizationAsset.findMany({ where: { organizationId, status: 'Actif' }, select: { name: true, assetType: true, criticality: true, internetExposed: true } }),
    prisma.criticalBusinessService.findMany({ where: { organizationId, status: 'Actif' }, select: { name: true, criticality: true, rtoHours: true, rpoHours: true, lastExerciseAt: true, nextExerciseAt: true } }),
    prisma.accessReview.findMany({ where: { organizationId }, orderBy: { reviewDate: 'desc' }, select: { systemName: true, reviewDate: true, nextReviewDate: true, privilegedAccounts: true, inactiveAccounts: true, mfaCoveragePercent: true, status: true } }),
  ]);

  const reviewLate = (lastReviewDate: Date | null) => {
    if (!lastReviewDate) return true;
    return (Date.now() - new Date(lastReviewDate).getTime()) / (1000 * 60 * 60 * 24) > 365;
  };

  return {
    organization,
    period: { month, year, label: `${MONTH_LABELS[month - 1]} ${year}` },
    governance,
    budget,
    training,
    vulnerabilities: {
      total: vulnerabilities.length,
      open: vulnerabilities.filter((v) => v.status === 'Ouverte').length,
      critical: vulnerabilities.filter((v) => v.severity === 'Critique' && v.status !== 'Corrigée').length,
    },
    policies: {
      total: policies.length,
      validated: policies.filter((p) => p.status === 'Validé').length,
    },
    securityAnswers: {
      total: securityAnswers.length,
      validated: securityAnswers.filter((a) => a.status === 'Validé').length,
    },
    suppliers: {
      total: suppliers.length,
      withSecurityClause: suppliers.filter((s) => s.hasSecurityClause).length,
      reviewLate: suppliers.filter((s) => s.status === 'Actif' && reviewLate(s.lastReviewDate)).length,
    },
    incidentsInPeriod,
    actionsCompletedInPeriod,
    resilience: {
      assets: { total: assets.length, internetExposed: assets.filter((a) => a.internetExposed).length, critical: assets.filter((a) => a.criticality === 'Critique').length },
      criticalServices: criticalServices.map((s) => ({ ...s, exerciseOverdue: Boolean(s.nextExerciseAt && s.nextExerciseAt.getTime() < Date.now()) })),
    },
    accessReviews: (() => {
      const overdue = new Set(overdueAccessReviews(accessReviews).map((r) => r.systemName));
      const current = latestReviewPerSystem(accessReviews);
      return {
        total: current.length,
        open: current.filter((r) => r.status !== 'Terminé').length,
        overdue: overdue.size,
        items: current.map((r) => ({ ...r, reviewOverdue: overdue.has(r.systemName) })),
      };
    })(),
  };
}

export type MonthlyReportData = NonNullable<Awaited<ReturnType<typeof buildMonthlyReportData>>>;
