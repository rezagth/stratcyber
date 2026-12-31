import { beforeEach, describe, expect, it } from 'vitest';
import { generateQuestionsForProfile, computeAuditResult } from '@/lib/audit/engine';
import { UNKNOWN, clearDraft, draftKey, exampleAnswers, groupByCategory, isTestClient, optionsFor, readDraft, scoreFor, toAuditAnswers, writeDraft } from '@/lib/audit/questionnaire';
import type { CompanyProfile } from '@/types/audit';

const profile: CompanyProfile = { sector: 'Autre', size: 'PME', isOIV: false, isOSE: false, isFinancial: false, hasPersonalData: true, hasCriticalInfra: false, applicableRegulations: ['RGPD'] };
const questions = generateQuestionsForProfile(profile);

describe('questionnaire une question par écran', () => {
  it('propose des réponses à chaque question, et la meilleure donne 5', () => {
    for (const q of questions) {
      const options = optionsFor(q);
      expect(options.length).toBeGreaterThan(1);
      expect(scoreFor(q, options[options.length - 1].value)).toBe(5);
    }
  });
  it('« Je ne sais pas » est enregistré vide et compté comme non répondu', () => {
    const all = Object.fromEntries(questions.map((q) => [q.id, optionsFor(q).at(-1)!.value]));
    const saved = toAuditAnswers(questions, { ...all, t2: UNKNOWN });
    expect(saved.find((a) => a.questionId === 't2')).toEqual({ questionId: 't2', answer: '', score: 0 });
    const full = computeAuditResult(toAuditAnswers(questions, all));
    const result = computeAuditResult(saved);
    expect(result.unansweredByCategory!.Technique).toBe(full.unansweredByCategory!.Technique + 1);
    expect(result.globalScore).toBeLessThanOrEqual(full.globalScore);
  });
  it('regroupe par domaine sans perdre de question', () => {
    const grouped = groupByCategory(questions);
    expect(new Set(grouped.map((q) => q.id))).toEqual(new Set(questions.map((q) => q.id)));
    const runs = grouped.filter((q, i) => i === 0 || grouped[i - 1].category !== q.category).length;
    expect(runs).toBe(new Set(grouped.map((q) => q.category)).size);
  });
  it('réponses fictives : complètes, et réservées à un client de test', () => {
    expect(Object.keys(exampleAnswers(questions))).toHaveLength(questions.length);
    expect(isTestClient('Cabinet Test')).toBe(true);
    expect(isTestClient('Testud et associés')).toBe(false);
    expect(isTestClient(undefined)).toBe(false);
  });
  describe('brouillon', () => {
    beforeEach(() => window.localStorage.clear());
    it('se relit, reste propre à chaque client et expire après 30 jours', () => {
      const now = Date.now();
      writeDraft('a', { profile, answers: { t2: 'oui' }, savedAt: now });
      expect(readDraft('a', now)?.answers).toEqual({ t2: 'oui' });
      expect(readDraft('b', now)).toBeNull();
      expect(readDraft('a', now + 31 * 86400000)).toBeNull();
      expect(window.localStorage.getItem(draftKey('a'))).toBeNull();
    });
    it('s’efface', () => {
      writeDraft('a', { profile, answers: { t2: 'oui' }, savedAt: Date.now() });
      clearDraft('a');
      expect(readDraft('a')).toBeNull();
    });
  });
});
