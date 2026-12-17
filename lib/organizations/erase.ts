import { prisma } from '@/lib/db';

/**
 * Effacement RGPD (droit à l'effacement, fin de contrat).
 *
 * La base ne supprime pas tout en cascade : les tables liées à un utilisateur n'ont pas de
 * `onDelete: Cascade`, les audits ne sont que détachés (SetNull) et le journal des e-mails ne porte
 * qu'un `organizationId` sans relation. Ces fonctions listent donc explicitement chaque table et
 * s'exécutent en UNE transaction : tout est effacé, ou rien.
 *
 * Le journal d'activité est conservé (sécurité, traçabilité) : il ne contient que des identifiants
 * techniques et il est purgé après 12 mois (lib/retention.ts).
 */

/** Opérations qui effacent des comptes et tout ce qui leur est rattaché (à placer dans une transaction). */
function userEraseOps(userIds: string[]) {
  const byUser = { where: { userId: { in: userIds } } };
  return [
    prisma.session.deleteMany(byUser),
    prisma.chatHistory.deleteMany(byUser),
    prisma.courseEnrollment.deleteMany(byUser),
    prisma.learningProgress.deleteMany(byUser),
    prisma.quizAttempt.deleteMany(byUser),
    prisma.certification.deleteMany(byUser),
    prisma.readingSession.deleteMany(byUser),
    prisma.ebookQuizAttempt.deleteMany(byUser),
    prisma.actionStatus.deleteMany(byUser),
    prisma.roadmapQuarter.deleteMany(byUser),
    // Audits créés par ces comptes eux-mêmes (rare pour un compte client) : réponses et rapport d'abord.
    prisma.auditResponse.deleteMany({ where: { audit: { userId: { in: userIds } } } }),
    prisma.report.deleteMany({ where: { audit: { userId: { in: userIds } } } }),
    prisma.audit.deleteMany(byUser),
    prisma.user.deleteMany({ where: { id: { in: userIds } } }),
  ];
}

/**
 * Efface un compte client d'une organisation. Renvoie false si le compte n'existe pas, n'est pas un
 * compte client ou n'appartient pas à cette organisation (rien n'est effacé).
 */
export async function eraseClientUser(organizationId: string, userId: string): Promise<boolean> {
  const target = await prisma.user.findFirst({
    where: { id: userId, organizationId, role: 'client' },
    select: { id: true },
  });
  if (!target) return false;
  await prisma.$transaction(userEraseOps([target.id]));
  return true;
}

/**
 * Efface un client : ses comptes client, ses audits, son journal d'e-mails, puis l'organisation
 * (les autres tables du dossier — plan d'action, risques, incidents, contrôles, politiques… —
 * sont supprimées en cascade par la base).
 */
export async function eraseOrganization(organizationId: string): Promise<{ usersErased: number }> {
  const users = await prisma.user.findMany({
    where: { organizationId, role: 'client' },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);
  await prisma.$transaction([
    ...(userIds.length ? userEraseOps(userIds) : []),
    prisma.auditResponse.deleteMany({ where: { audit: { organizationId } } }),
    prisma.report.deleteMany({ where: { audit: { organizationId } } }),
    prisma.audit.deleteMany({ where: { organizationId } }),
    prisma.emailLog.deleteMany({ where: { organizationId } }),
    prisma.organization.delete({ where: { id: organizationId } }),
  ]);
  return { usersErased: userIds.length };
}
