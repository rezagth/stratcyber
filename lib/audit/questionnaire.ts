import type { AuditQuestion, CompanyProfile } from '@/types/audit';

/**
 * Logique du questionnaire « une question par écran » : réponses proposées, score, brouillon.
 * Les valeurs enregistrées ne changent pas (« 1 » à « 5 », « oui » / « non », ou l'option choisie).
 */

/** Réponse « Je ne sais pas » : enregistrée vide, donc comptée comme non répondue par le calcul du score. */
export const UNKNOWN = '?';

export type AnswerMap = Record<string, string>;
export type AnswerOption = { value: string; label: string };

const SCALE_OPTIONS: AnswerOption[] = [
  { value: '1', label: 'Non' },
  { value: '2', label: 'Un peu' },
  { value: '4', label: 'En grande partie' },
  { value: '5', label: 'Oui' },
];
const BOOLEAN_OPTIONS: AnswerOption[] = [
  { value: 'non', label: 'Non' },
  { value: 'oui', label: 'Oui' },
];

export function optionsFor(question: AuditQuestion): AnswerOption[] {
  if (question.type === 'boolean') return BOOLEAN_OPTIONS;
  if (question.type === 'scale') return SCALE_OPTIONS;
  return (question.options ?? []).map((o) => ({ value: o, label: o }));
}

export function answerLabel(question: AuditQuestion, value: string | undefined): string {
  if (!value) return 'Sans réponse';
  if (value === UNKNOWN) return 'Je ne sais pas';
  return optionsFor(question).find((o) => o.value === value)?.label ?? value;
}

export function scoreFor(question: AuditQuestion, value: string | undefined): number {
  if (!value || value === UNKNOWN) return 0;
  if (question.type === 'boolean') return value === 'oui' ? 5 : 0;
  if (question.type === 'scale') {
    const n = parseInt(value, 10);
    return Number.isNaN(n) ? 0 : n;
  }
  const index = question.options?.indexOf(value) ?? -1;
  return index >= 0 ? ((index + 1) / (question.options?.length ?? 1)) * 5 : 0;
}

export function toAuditAnswers(questions: AuditQuestion[], answers: AnswerMap) {
  return questions.map((q) => {
    const value = answers[q.id];
    return { questionId: q.id, answer: !value || value === UNKNOWN ? '' : value, score: scoreFor(q, value) };
  });
}

/** Regroupe les questions par domaine, dans l'ordre d'apparition des domaines. */
export function groupByCategory(questions: AuditQuestion[]): AuditQuestion[] {
  const categories = [...new Set(questions.map((q) => q.category))];
  return categories.flatMap((c) => questions.filter((q) => q.category === c));
}

// --- Brouillon : gardé dans ce navigateur, effacé à l'enregistrement ou au bout de 30 jours. ---

export type AuditDraft = { profile: CompanyProfile; answers: AnswerMap; savedAt: number };
const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const draftKey = (organizationId: string) => `stratcyber.audit.${organizationId || 'personnel'}`;

export function readDraft(organizationId: string, now = Date.now()): AuditDraft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(organizationId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as AuditDraft;
    if (!draft?.profile || !draft.answers || !(now - draft.savedAt < DRAFT_TTL_MS)) {
      window.localStorage.removeItem(draftKey(organizationId));
      return null;
    }
    return Object.keys(draft.answers).length > 0 ? draft : null;
  } catch {
    return null;
  }
}

export function writeDraft(organizationId: string, draft: AuditDraft): void {
  try {
    window.localStorage.setItem(draftKey(organizationId), JSON.stringify(draft));
  } catch {
    // Stockage indisponible (navigation privée) : l'audit continue, sans brouillon.
  }
}

export function clearDraft(organizationId: string): void {
  try {
    window.localStorage.removeItem(draftKey(organizationId));
  } catch {
    // Rien à effacer.
  }
}

// --- Audit d'essai : réponses fictives, proposées seulement pour un client dont le nom contient « test ». ---

export const isTestClient = (name: string | undefined) => /\btest\b/i.test(name ?? '');

/** Petit cabinet peu protégé : ce qui est en place, partiel ou inconnu ; tout le reste est à « non ». */
export function exampleAnswers(questions: AuditQuestion[]): AnswerMap {
  const good = new Set(['t1', 't2', 'h6', 'n1', 'rgpd1']);
  const partial = new Set(['t3', 'h1', 'h4', 'h8', 'h10', 'n3', 'n6', 'n9', 'rgpd2', 'rgpd5', 'rgpd6', 'rgpd10']);
  const unknown = new Set(['h5', 'n8', 'rgpd7']);
  return Object.fromEntries(
    questions.map((q) => {
      const options = optionsFor(q);
      if (unknown.has(q.id)) return [q.id, UNKNOWN];
      if (good.has(q.id)) return [q.id, options[options.length - 1].value];
      if (partial.has(q.id) && options.length > 2) return [q.id, options[1].value];
      return [q.id, options[0].value];
    })
  );
}
