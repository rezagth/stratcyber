import { suggestAnswers, type StoredAnswer } from '@/lib/security-answers/suggest';

/**
 * Pré-remplissage d'un questionnaire entier (questionnaire d'un client donneur d'ordre ou d'un assureur).
 *
 * Entrée : le texte collé ou le contenu d'un CSV (une question par ligne, la question en première colonne).
 * Sortie : pour chaque question, la meilleure réponse DÉJÀ DONNÉE par l'entreprise, ou rien.
 * Aucune réponse nouvelle n'est inventée et rien n'est enregistré : chaque proposition reste à valider.
 */
export const MAX_BULK_QUESTIONS = 300;
export const MAX_BULK_TEXT = 200_000;
const MIN_LEN = 5;
const MAX_LEN = 1000;
const HEADER_RE = /^(n°|no|num(é|e)ro|id|#)?\s*[;,]?\s*(question|questions|intitul(é|e)|exigence|requirement)s?\s*$/i;

/** Première cellule d'une ligne CSV (séparateur virgule ou point-virgule, guillemets doublés gérés). */
function firstCell(line: string): string {
  const trimmed = line.trim();
  if (!trimmed.startsWith('"')) return trimmed.split(/[;,\t](?=(?:[^"]*"[^"]*")*[^"]*$)/)[0]?.trim() ?? '';
  let out = '';
  for (let i = 1; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '"' && trimmed[i + 1] === '"') { out += '"'; i += 1; continue; }
    if (ch === '"') break;
    out += ch;
  }
  return out.trim();
}

export function parseQuestionList(text: string, { csv = false } = {}): { questions: string[]; skipped: number } | { error: string } {
  if (typeof text !== 'string' || !text.trim()) return { error: 'Questionnaire vide.' };
  if (text.length > MAX_BULK_TEXT) return { error: 'Questionnaire trop volumineux (200 000 caractères maximum).' };
  const seen = new Set<string>();
  const questions: string[] = [];
  let skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const value = (csv ? firstCell(raw) : raw.trim()).replace(/^\s*(\d+[.)]|[-•*])\s+/, '').trim();
    if (!value) continue;
    if (HEADER_RE.test(value)) continue;
    if (value.length < MIN_LEN || value.length > MAX_LEN) { skipped += 1; continue; }
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push(value);
  }
  if (questions.length === 0) return { error: 'Aucune question exploitable trouvée.' };
  if (questions.length > MAX_BULK_QUESTIONS) return { error: `Trop de questions (${MAX_BULK_QUESTIONS} au maximum par envoi).` };
  return { questions, skipped };
}

export type BulkProposal = {
  question: string;
  /** Brouillon IA générique pour une question sans réponse existante : toujours à adapter et à vérifier. */
  aiDraft?: string | null;
  proposal: null | {
    answerId: string; sourceQuestion: string; answer: string | null; isNotApplicable: boolean;
    notApplicableReason: string | null; status: string; score: number;
  };
};

export function bulkSuggest(questions: string[], stored: StoredAnswer[]): { proposals: BulkProposal[]; covered: number } {
  const proposals = questions.map((question) => {
    const [best] = suggestAnswers(question, stored, 1);
    return {
      question,
      proposal: best
        ? {
            answerId: best.answer.id, sourceQuestion: best.answer.question, answer: best.answer.answer,
            isNotApplicable: best.answer.isNotApplicable, notApplicableReason: best.answer.notApplicableReason,
            status: best.answer.status, score: Math.round(best.score * 100) / 100,
          }
        : null,
    };
  });
  return { proposals, covered: proposals.filter((p) => p.proposal).length };
}

const cell = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV pré-rempli : chaque ligne porte la mention « à valider », jamais une réponse présentée comme définitive. */
export function toPrefillCsv(proposals: BulkProposal[]): string {
  const lines = ['Question,Réponse proposée,Non applicable,Motif (N/A),Question d\'origine dans la bibliothèque,Statut de la réponse d\'origine,État'];
  for (const p of proposals) {
    const a = p.proposal;
    lines.push([
      p.question,
      a && !a.isNotApplicable ? (a.answer ?? '') : (!a && p.aiDraft ? p.aiDraft : ''),
      a ? (a.isNotApplicable ? 'Oui' : 'Non') : '',
      a?.notApplicableReason ?? '',
      a?.sourceQuestion ?? '',
      a?.status ?? '',
      a ? 'Proposition à valider' : p.aiDraft ? 'Brouillon IA à adapter et vérifier' : 'Sans réponse : à rédiger',
    ].map(cell).join(','));
  }
  return `\uFEFF${lines.join('\n')}\n`;
}

export const MAX_AI_DRAFTS = 20;
const AI_SYSTEM = [
  'Tu aides une PME française à répondre à un questionnaire de sécurité envoyé par un client ou un assureur.',
  'Rédige un brouillon de réponse court (3 phrases au plus), en français, factuel et prudent.',
  'Tu ne connais pas l\'entreprise : n\'invente aucun fait. Mets entre crochets ce que l\'entreprise doit compléter,',
  'par exemple [outil utilisé] ou [fréquence]. Ne réponds jamais « oui » à sa place : propose la formulation à adapter.',
].join(' ');

/**
 * Ajoute un brouillon IA aux questions sans réponse existante (au plus 20 par envoi).
 * Seule la question est envoyée au modèle : aucune donnée de l'entreprise. Sans IA configurée, ne fait rien.
 */
export async function addAiDrafts(
  proposals: BulkProposal[],
  generate: (prompt: { system: string; user: string; maxTokens?: number }) => Promise<string | null>
): Promise<number> {
  const targets = proposals.filter((p) => !p.proposal).slice(0, MAX_AI_DRAFTS);
  let count = 0;
  for (let i = 0; i < targets.length; i += 5) {
    const batch = targets.slice(i, i + 5);
    const drafts = await Promise.all(batch.map((p) => generate({ system: AI_SYSTEM, user: `Question : ${p.question}`, maxTokens: 300 }).catch(() => null)));
    batch.forEach((p, j) => {
      const text = drafts[j]?.trim().slice(0, 1500) || null;
      p.aiDraft = text;
      if (text) count += 1;
    });
  }
  return count;
}
