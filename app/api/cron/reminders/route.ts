import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { runReminderJob } from '@/lib/reminders/job';
import { purgeExpiredData } from '@/lib/retention';
import { runTrialEmailJob } from '@/lib/trial/emails';

function authorized(request: NextRequest): boolean | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null; // non configuré : la route reste fermée
  const header = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Tâche planifiée (Vercel Cron envoie « Authorization: Bearer <CRON_SECRET> »).
 * Fermée tant que CRON_SECRET n'est pas défini. Ne renvoie que des compteurs, jamais d'adresse ni de contenu.
 */
export async function GET(request: NextRequest) {
  const ok = authorized(request);
  if (ok === null) return NextResponse.json({ error: 'Tâche planifiée non configurée' }, { status: 503 });
  if (!ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    const reminders = await runReminderJob();
    // La purge ne doit pas faire échouer les relances : son échec est seulement signalé.
    let retention: Awaited<ReturnType<typeof purgeExpiredData>> | { error: string };
    try {
      retention = await purgeExpiredData();
    } catch (error) {
      console.error('[cron:retention]', error instanceof Error ? error.message : 'erreur');
      retention = { error: 'Échec de la purge' };
    }
    // Les e-mails de l'essai ne doivent pas non plus faire échouer les relances.
    let trial: Awaited<ReturnType<typeof runTrialEmailJob>> | { error: string };
    try {
      trial = await runTrialEmailJob();
    } catch (error) {
      console.error('[cron:trial]', error instanceof Error ? error.message : 'erreur');
      trial = { error: 'Échec des e-mails d\'essai' };
    }
    return NextResponse.json({ ...reminders, retention, trial });
  } catch (error) {
    console.error('[cron:reminders]', error instanceof Error ? error.message : 'erreur');
    return NextResponse.json({ error: "Échec de la tâche de relances" }, { status: 500 });
  }
}
