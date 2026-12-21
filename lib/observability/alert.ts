/**
 * Alerte sur erreur serveur (PRA, analyse « produit pro » écart 6) : envoie un message court vers un
 * webhook (Slack, Discord, Mattermost, ntfy…) défini par ERROR_ALERT_WEBHOOK_URL (https obligatoire).
 *
 * Confidentialité : ni corps de requête, ni en-têtes, ni paramètres d'adresse ; les adresses e-mail
 * et les longues suites de chiffres sont masquées dans le message. Au plus une alerte par route et par
 * quart d'heure, pour ne pas inonder le canal.
 */
const THROTTLE_MS = 15 * 60 * 1000;
const lastSent = new Map<string, number>();

export function redact(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]')
    .replace(/\d{6,}/g, '[nombre]')
    .slice(0, 300);
}

export async function sendErrorAlert(
  input: { message: string; path: string; method?: string; digest?: string },
  opts: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch; now?: number } = {}
): Promise<boolean> {
  const env = opts.env ?? process.env;
  const url = env.ERROR_ALERT_WEBHOOK_URL;
  if (!url || !/^https:\/\//.test(url)) return false;
  const path = input.path.split('?')[0].slice(0, 200);
  const now = opts.now ?? Date.now();
  const key = `${input.method ?? ''} ${path}`;
  const last = lastSent.get(key);
  if (last !== undefined && now - last < THROTTLE_MS) return false;
  lastSent.set(key, now);
  const text = `⚠️ StratCyber — erreur serveur sur ${input.method ?? ''} ${path} : ${redact(input.message)}${input.digest ? ` (réf. ${input.digest})` : ''}`;
  try {
    const res = await (opts.fetchImpl ?? fetch)(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // « text » pour Slack et Mattermost, « content » pour Discord.
      body: JSON.stringify({ text, content: text }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Réservé aux tests. */
export function _resetAlertThrottle() {
  lastSent.clear();
}
