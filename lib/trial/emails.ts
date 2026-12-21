import { prisma } from '@/lib/db';
import { sendEmailOnce } from '@/lib/email/send';
import { TRIAL_DAYS } from '@/lib/billing/plans';

/**
 * E-mails de l'essai gratuit (inscription en libre-service), envoyés par la tâche planifiée quotidienne.
 * Chaque e-mail part au plus une fois par organisation et par destinataire (clé d'idempotence).
 *  - bienvenue : dès que l'adresse est confirmée ;
 *  - rappel : 3 jours avant la fin de l'essai ;
 *  - fin d'essai : dans les 7 jours qui suivent la fin, si aucune offre n'a été prise.
 */
const DAY = 24 * 60 * 60 * 1000;
export type TrialEmailResult = { welcome: number; reminder: number; ended: number; failed: number };

function appUrl(): string {
  return (process.env.NEXTAUTH_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export async function runTrialEmailJob(now = new Date()): Promise<TrialEmailResult> {
  const result: TrialEmailResult = { welcome: 0, reminder: 0, ended: 0, failed: 0 };
  const orgs = await prisma.organization.findMany({
    where: { plan: 'aucun', trialEndsAt: { not: null } },
    select: { id: true, name: true, trialEndsAt: true },
  });
  for (const org of orgs) {
    const end = new Date(org.trialEndsAt as Date).getTime();
    const users = await prisma.user.findMany({
      where: { organizationId: org.id, role: 'client', emailVerificationRequired: false },
      select: { id: true, email: true, name: true },
    });
    for (const user of users) {
      const hello = user.name ? `Bonjour ${user.name},` : 'Bonjour,';
      const jobs: { kind: keyof TrialEmailResult; key: string; subject: string; text: string }[] = [];
      if (end > now.getTime()) {
        jobs.push({
          kind: 'welcome',
          key: `trial-welcome:${org.id}:${user.id}`,
          subject: 'Bienvenue dans votre espace sécurité InfraCyb',
          text: `${hello}\n\nVotre espace est prêt et votre essai de ${TRIAL_DAYS} jours a commencé.\n\nPremière étape conseillée : faire votre audit (une vingtaine de minutes). Votre plan d'action sera créé automatiquement à la fin.\n${appUrl()}/client/audit/new\n\nUne question ? Répondez simplement à cet e-mail.\n\nInfraCyb`,
        });
      }
      if (end > now.getTime() && end - now.getTime() <= 3 * DAY) {
        jobs.push({
          kind: 'reminder',
          key: `trial-j3:${org.id}:${user.id}`,
          subject: 'Votre essai InfraCyb se termine dans 3 jours',
          text: `${hello}\n\nVotre essai gratuit se termine le ${new Date(end).toLocaleDateString('fr-FR')}. Pour garder votre plan d'action, vos preuves et votre dossier de sécurité, choisissez une offre :\n${appUrl()}/client/abonnement\n\nVos données restent consultables même sans offre.\n\nInfraCyb`,
        });
      }
      if (end <= now.getTime() && now.getTime() - end <= 7 * DAY) {
        jobs.push({
          kind: 'ended',
          key: `trial-ended:${org.id}:${user.id}`,
          subject: 'Votre essai InfraCyb est terminé',
          text: `${hello}\n\nVotre essai gratuit est terminé. Vos données sont conservées et restent consultables ; les fonctions de suivi reprennent dès que vous choisissez une offre :\n${appUrl()}/client/abonnement\n\nInfraCyb`,
        });
      }
      for (const job of jobs) {
        try {
          const { status } = await sendEmailOnce({ key: job.key, kind: `trial.${job.kind}`, organizationId: org.id, to: user.email, subject: job.subject, text: job.text }, now);
          if (status === 'sent') result[job.kind] += 1;
          else if (status === 'failed') result.failed += 1;
        } catch {
          result.failed += 1;
        }
      }
    }
  }
  return result;
}
