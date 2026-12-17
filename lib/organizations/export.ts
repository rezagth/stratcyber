import { prisma } from '@/lib/db';

/**
 * Export RGPD (droit d'accès et à la portabilité) : toutes les données d'un client, en JSON.
 * Les secrets ne sortent jamais : ni mot de passe, ni secret ou codes de double authentification.
 * Renvoie null si le client n'existe pas.
 */
export async function exportOrganization(organizationId: string) {
  const organization = await prisma.organization.findFirst({ where: { id: organizationId } });
  if (!organization) return null;

  const byOrg = { where: { organizationId } };
  const [
    users, audits, actionPlanItems, actionReminders, contacts, decisions, internalNotes,
    controls, evidences, risks, incidents, incidentLog, incidentChecklist, vulnerabilities,
    scanCampaigns, policyDocuments, securityAnswers, governanceMeetings, leadershipTrainings,
    suppliers, supplierEvidences, budgetEnvelopes, budgetExpenses, emails,
  ] = await Promise.all([
    prisma.user.findMany({
      where: { organizationId },
      select: { id: true, email: true, name: true, role: true, mfaEnabled: true, createdAt: true },
    }),
    prisma.audit.findMany(byOrg),
    prisma.actionPlanItem.findMany(byOrg),
    prisma.actionReminder.findMany(byOrg),
    prisma.contact.findMany(byOrg),
    prisma.decisionLogEntry.findMany(byOrg),
    prisma.internalNote.findMany(byOrg),
    prisma.control.findMany(byOrg),
    prisma.evidence.findMany(byOrg),
    prisma.risk.findMany(byOrg),
    prisma.incidentCase.findMany(byOrg),
    prisma.incidentLogEntry.findMany(byOrg),
    prisma.incidentChecklistItem.findMany(byOrg),
    prisma.clientVulnerability.findMany(byOrg),
    prisma.scanCampaign.findMany(byOrg),
    prisma.clientPolicyDocument.findMany(byOrg),
    prisma.securityAnswer.findMany(byOrg),
    prisma.governanceMeeting.findMany(byOrg),
    prisma.leadershipTraining.findMany(byOrg),
    prisma.supplier.findMany(byOrg),
    prisma.supplierEvidence.findMany(byOrg),
    prisma.budgetEnvelope.findMany(byOrg),
    prisma.budgetExpense.findMany(byOrg),
    prisma.emailLog.findMany({
      where: { organizationId },
      select: { kind: true, recipient: true, subject: true, status: true, simulated: true, createdAt: true, sentAt: true },
    }),
  ]);

  const auditIds = audits.map((a) => a.id);
  const campaignIds = scanCampaigns.map((c) => c.id);
  const [auditResponses, scanTargets, scanFindings] = await Promise.all([
    auditIds.length ? prisma.auditResponse.findMany({ where: { auditId: { in: auditIds } } }) : [],
    campaignIds.length ? prisma.scanTarget.findMany({ where: { campaignId: { in: campaignIds } } }) : [],
    campaignIds.length ? prisma.scanFinding.findMany({ where: { campaignId: { in: campaignIds } } }) : [],
  ]);

  return {
    exportedAt: new Date().toISOString(),
    organization,
    users,
    audits: audits.map((a) => ({ ...a, responses: auditResponses.filter((r) => r.auditId === a.id) })),
    actionPlanItems, actionReminders, contacts, decisions, internalNotes,
    controls, evidences, risks, incidents, incidentLog, incidentChecklist, vulnerabilities,
    scanCampaigns, scanTargets, scanFindings,
    policyDocuments, securityAnswers, governanceMeetings, leadershipTrainings,
    suppliers, supplierEvidences, budgetEnvelopes, budgetExpenses,
    emails,
  };
}
