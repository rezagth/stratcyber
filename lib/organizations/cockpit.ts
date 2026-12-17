import { prisma } from '@/lib/db';
import { overdueAccessReviews } from '@/lib/access-reviews/overdue';

const EXPIRY_HORIZON_DAYS = 30;

const countByOrg = (rows: { organizationId: string | null }[]): Map<string, number> => {
  const map = new Map<string, number>();
  for (const r of rows) {
    if (!r.organizationId) continue;
    map.set(r.organizationId, (map.get(r.organizationId) ?? 0) + 1);
  }
  return map;
};

/**
 * Cockpit admin (module L) : liste des clients enrichie du dernier score d'audit
 * partagé, du nombre d'actions en retard et du nombre de preuves (coffre de preuves,
 * fournisseurs) expirées ou qui expirent sous 30 jours. Purement une lecture agrégée,
 * recalculée à la demande — ne duplique aucune donnée des modules existants.
 *
 * Le score d'audit n'apparaît que pour un client dont un audit a été explicitement
 * partagé par l'admin (Audit.organizationId défini) : un audit encore personnel à un
 * compte `user` n'est jamais rattaché automatiquement à un client.
 */
export async function buildClientsCockpit() {
  const now = new Date();
  const soon = new Date(now.getTime() + EXPIRY_HORIZON_DAYS * 24 * 60 * 60 * 1000);

  const [organizations, audits, overdueActions, expiringEvidence, expiringSupplierEvidence, assets, continuityServices, accessReviews] = await Promise.all([
    prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, sector: true, size: true, createdAt: true, commercialStatus: true, commercialOverdueDays: true, serviceStatus: true, serviceCadenceDays: true, serviceLead: true },
    }),
    prisma.audit.findMany({
      where: { organizationId: { not: null }, sharedWithClient: true },
      orderBy: { createdAt: 'desc' },
      select: { organizationId: true, score: true, maturity: true },
    }),
    prisma.actionPlanItem.findMany({
      where: { status: { not: 'Terminé' }, dueDate: { lt: now } },
      select: { organizationId: true },
    }),
    prisma.evidence.findMany({ where: { expiresAt: { lt: soon } }, select: { organizationId: true } }),
    prisma.supplierEvidence.findMany({ where: { expiresAt: { lt: soon } }, select: { organizationId: true } }),
    prisma.organizationAsset.groupBy({ by: ['organizationId', 'criticality'], where: { status: 'Actif' }, _count: { _all: true } }),
    prisma.criticalBusinessService.groupBy({ by: ['organizationId'], where: { status: 'Actif', nextExerciseAt: { lt: now } }, _count: { _all: true } }),
    prisma.accessReview.findMany({ select: { organizationId: true, systemName: true, reviewDate: true, nextReviewDate: true } }),
  ]);

  const meetings = organizations.length ? await prisma.governanceMeeting.findMany({
    where: { organizationId: { in: organizations.map((o) => o.id) } },
    orderBy: { meetingDate: 'asc' },
    select: { organizationId: true, type: true, title: true, meetingDate: true, status: true },
  }) : [];

  const latestAuditByOrg = new Map<string, { score: number | null; maturity: string | null }>();
  for (const a of audits) {
    if (a.organizationId && !latestAuditByOrg.has(a.organizationId)) {
      latestAuditByOrg.set(a.organizationId, { score: a.score, maturity: a.maturity });
    }
  }
  const overdueByOrg = countByOrg(overdueActions);
  const evidenceByOrg = countByOrg(expiringEvidence);
  const supplierEvidenceByOrg = countByOrg(expiringSupplierEvidence);
  const assetsByOrg = new Map<string, number>();
  const criticalAssetsByOrg = new Map<string, number>();
  for (const group of assets) {
    assetsByOrg.set(group.organizationId, (assetsByOrg.get(group.organizationId) ?? 0) + group._count._all);
    if (group.criticality === 'Critique') criticalAssetsByOrg.set(group.organizationId, group._count._all);
  }
  const overdueAccessReviewsByOrg = new Map<string, number>();
  const reviewsByOrg = new Map<string, typeof accessReviews>();
  for (const review of accessReviews) reviewsByOrg.set(review.organizationId, [...(reviewsByOrg.get(review.organizationId) ?? []), review]);
  for (const [organizationId, rows] of reviewsByOrg) overdueAccessReviewsByOrg.set(organizationId, overdueAccessReviews(rows, now).length);
  const overdueExercisesByOrg = new Map(continuityServices.map((group) => [group.organizationId, group._count._all]));
  const meetingsByOrg = new Map<string, typeof meetings>();
  for (const meeting of meetings) {
    if (!meeting.organizationId) continue;
    const rows = meetingsByOrg.get(meeting.organizationId) ?? [];
    rows.push(meeting);
    meetingsByOrg.set(meeting.organizationId, rows);
  }

  return organizations.map((org) => {
    const serviceMeetings = (meetingsByOrg.get(org.id) ?? []).filter((m) => m.type !== 'Revue annuelle');
    const upcoming = serviceMeetings.find((m) => m.meetingDate.getTime() >= now.getTime() && m.status !== 'Validé') ?? null;
    const completedServiceMeetings = serviceMeetings.filter((m) => m.meetingDate.getTime() < now.getTime() && m.status === 'Validé');
    const lastValidated = completedServiceMeetings[completedServiceMeetings.length - 1] ?? null;
    const dueAt = lastValidated ? new Date(lastValidated.meetingDate.getTime() + org.serviceCadenceDays * 86400000) : null;
    let serviceReviewState = org.serviceStatus;
    if (org.serviceStatus === 'Actif') {
      if (!lastValidated) serviceReviewState = upcoming ? 'Planifié' : 'À programmer';
      else if (dueAt && dueAt.getTime() < now.getTime()) serviceReviewState = 'En retard';
      else if (upcoming) serviceReviewState = 'Planifié';
      else if (dueAt && dueAt.getTime() <= soon.getTime()) serviceReviewState = 'À préparer';
      else serviceReviewState = 'À jour';
    }
    return {
      ...org,
      score: latestAuditByOrg.get(org.id)?.score ?? null,
      maturity: latestAuditByOrg.get(org.id)?.maturity ?? null,
      overdueActions: overdueByOrg.get(org.id) ?? 0,
      expiringEvidence: (evidenceByOrg.get(org.id) ?? 0) + (supplierEvidenceByOrg.get(org.id) ?? 0),
      activeAssets: assetsByOrg.get(org.id) ?? 0,
      criticalAssets: criticalAssetsByOrg.get(org.id) ?? 0,
      overdueContinuityExercises: overdueExercisesByOrg.get(org.id) ?? 0,
      overdueAccessReviews: overdueAccessReviewsByOrg.get(org.id) ?? 0,
      serviceReviewState,
      lastServiceReviewAt: lastValidated?.meetingDate ?? null,
      nextServiceReviewAt: upcoming?.meetingDate ?? dueAt,
      nextServiceMeetingTitle: upcoming?.title ?? null,
    };
  });
}
