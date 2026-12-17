import { prisma } from '@/lib/db';
import { RETENTION } from '@/lib/legal/identity';

/**
 * Applique les durées de conservation annoncées dans la politique de confidentialité.
 * Appelée chaque jour par la tâche planifiée. Ne renvoie que des compteurs.
 */
export async function purgeExpiredData(now = new Date()) {
  const logLimit = new Date(now);
  logLimit.setMonth(logLimit.getMonth() - RETENTION.activityLogMonths);
  const attemptLimit = new Date(now.getTime() - RETENTION.loginAttemptHours * 60 * 60 * 1000);

  const [logs, attempts] = await prisma.$transaction([
    prisma.activityLog.deleteMany({ where: { createdAt: { lt: logLimit } } }),
    // Un blocage encore en cours est conservé, même si la fenêtre a commencé il y a longtemps.
    prisma.loginAttempt.deleteMany({
      where: {
        windowStart: { lt: attemptLimit },
        OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      },
    }),
  ]);
  return { activityLogsDeleted: logs.count, loginAttemptsDeleted: attempts.count };
}
