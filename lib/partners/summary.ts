import { prisma } from '@/lib/db';

export type OrganizationSummary = {
  organizationId: string;
  latestScore: number | null;
  latestAuditAt: Date | null;
  actions: { total: number; done: number; open: number; overdue: number };
  controls: { total: number; compliant: number };
  validatedPolicies: number;
};

/**
 * Indicateurs agrégés par organisation pour le tableau de bord partenaire : chiffres seulement,
 * jamais le contenu des audits, des preuves ou des politiques. `organizationIds` doit déjà être
 * filtré sur les organisations du partenaire par l'appelant.
 */
export async function summarizeOrganizations(organizationIds: string[], now = new Date()): Promise<OrganizationSummary[]> {
  if (organizationIds.length === 0) return [];
  const where = { organizationId: { in: organizationIds } };
  const [audits, actions, controls, policies] = await Promise.all([
    prisma.audit.findMany({ where: { ...where, sharedWithClient: true }, select: { organizationId: true, score: true, createdAt: true } }),
    prisma.actionPlanItem.findMany({ where, select: { organizationId: true, status: true, dueDate: true } }),
    prisma.control.findMany({ where, select: { organizationId: true, status: true } }),
    prisma.clientPolicyDocument.findMany({ where: { ...where, status: 'Validé' }, select: { organizationId: true } }),
  ]);

  return organizationIds.map((organizationId) => {
    const own = audits
      .filter((a) => a.organizationId === organizationId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const latest = own[0];
    const acts = actions.filter((a) => a.organizationId === organizationId);
    const done = acts.filter((a) => a.status === 'Terminé').length;
    const overdue = acts.filter((a) => a.status !== 'Terminé' && a.dueDate && new Date(a.dueDate) < now).length;
    const ctrls = controls.filter((c) => c.organizationId === organizationId && c.status !== 'Non applicable');
    return {
      organizationId,
      latestScore: latest?.score ?? null,
      latestAuditAt: latest?.createdAt ?? null,
      actions: { total: acts.length, done, open: acts.length - done, overdue },
      controls: { total: ctrls.length, compliant: ctrls.filter((c) => c.status === 'Conforme').length },
      validatedPolicies: policies.filter((p) => p.organizationId === organizationId).length,
    };
  });
}
