import { describe, expect, it } from 'vitest';
import { NOTE_MAX, VISIT_GRID, VISIT_NOTE_PREFIX, visitNotes, visitSteps, type VisitAnswers } from '@/lib/audit/visit-grid';

describe('visite guidée', () => {
  it('identifiants uniques, la visite courte est une partie de la complète', () => {
    const all = VISIT_GRID.flatMap((g) => g.checks.map((c) => c.id));
    expect(new Set(all).size).toBe(all.length);
    expect(visitSteps(false)).toHaveLength(all.length);
    const short = visitSteps(true);
    expect(short.length).toBeGreaterThan(8);
    expect(short.length).toBeLessThanOrEqual(14);
  });

  it('range le plus grave en premier et ignore ce qui n’a pas été vérifié', () => {
    const steps = visitSteps(true);
    const [text] = visitNotes(steps, { [steps[0].id]: { result: 'prouve' }, [steps[1].id]: { result: 'absent', note: 'Aucune copie' }, [steps[2].id]: { result: 'absent', urgent: true } }, '31/12/2026');
    expect(text.startsWith(VISIT_NOTE_PREFIX)).toBe(true);
    expect(text.indexOf('DANGER')).toBeLessThan(text.indexOf('\nABSENT'));
    expect(text.indexOf('\nABSENT')).toBeLessThan(text.indexOf('VU, avec preuve'));
    expect(text).toContain('Aucune copie');
    expect(text).not.toContain(steps[3].check);
    expect(visitNotes(steps, {}, 'x')).toEqual([]);
  });

  it('chaque note tient sous la limite du serveur, sans rien perdre', () => {
    const steps = visitSteps(false);
    const answers: VisitAnswers = Object.fromEntries(steps.map((s, i) => [s.id, { result: 'declare' as const, note: `n${i}-`.padEnd(600, 'x') }]));
    const notes = visitNotes(steps, answers, '31/12/2026');
    expect(notes.length).toBeGreaterThan(1);
    for (const n of notes) expect(n.length).toBeLessThanOrEqual(NOTE_MAX);
    steps.forEach((_, i) => expect(notes.join('\n')).toContain(`n${i}-`));
  });
});
