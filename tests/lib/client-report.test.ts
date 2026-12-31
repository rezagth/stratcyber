import { describe, expect, it } from 'vitest';
import { TOPICS, buildBrief } from '@/lib/audit-report/topics';
import { buildClientReportHtml, levelFor } from '@/lib/audit-report/client-html';
import type { AuditReportData } from '@/lib/audit-report/data';
import { generateQuestionsForProfile } from '@/lib/audit/engine';
import { exampleAnswers, optionsFor, toAuditAnswers } from '@/lib/audit/questionnaire';
import type { CompanyProfile } from '@/types/audit';

const profile: CompanyProfile = { sector: 'Autre', size: 'PME', isOIV: false, isOSE: false, isFinancial: false, hasPersonalData: true, hasCriticalInfra: false, isProductManufacturer: true, applicableRegulations: ['RGPD'] };
const questions = generateQuestionsForProfile(profile);
const responses = (map: Record<string, string>) => toAuditAnswers(questions, map).map((a) => ({ question: a.questionId, answer: a.answer, score: a.score }));
const best = Object.fromEntries(questions.map((q) => [q.id, optionsFor(q).at(-1)!.value]));
const data = (over: Partial<AuditReportData> = {}) => ({
  organizationName: 'Cabinet <b>Test</b>', detail: 'full', audit: { id: 'a', createdAt: new Date('2026-12-31T15:00:00Z'), score: 28, maturity: 'Faible' },
  scan: { findings: [], checks: 0, hosts: [], lastRunAt: null }, recommendations: [], plan: [], actionItems: [], categoryScores: [], compliance: [], responses: [], ...over,
}) as unknown as AuditReportData;

describe('sujets du rapport client', () => {
  it('chaque question posée est rattachée à un seul sujet (sauf la démarche de certification, qui n’est pas un manque)', () => {
    const ids = TOPICS.flatMap((t) => t.questions.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(questions.map((q) => q.id).filter((id) => !ids.includes(id))).toEqual(['grc1']);
  });
  it('un sujet en place n’est jamais conseillé, un sujet faible jamais félicité', () => {
    const brief = buildBrief({ score: 28, responses: responses(exampleAnswers(questions)) })!;
    const postes = brief.topics.find((t) => t.id === 'postes')!;
    expect(postes.status).toBe('enplace');
    expect(postes.gestes).toEqual([]);
    expect(brief.topics.slice(0, 5).map((t) => t.id)).toEqual(['mfa', 'sauvegardes', 'virements', 'motsdepasse', 'reaction']);
    expect(brief.topics.filter((t) => t.horizon === 'mois')).toHaveLength(5);
  });
  it('« je ne sais pas » donne « à vérifier », pas « en place »', () => {
    const brief = buildBrief({ score: 90, responses: responses({ ...best, h14: '?' }) })!;
    expect(brief.topics.find((t) => t.id === 'virements')).toMatchObject({ status: 'verifier', inconnus: 1, constats: [] });
  });
  it('ancien questionnaire sans question connue : pas de rapport simplifié', () => {
    expect(buildBrief({ score: 50, responses: [{ question: 'iso_1', answer: 'non', score: 0 }] })).toBeNull();
  });
});

describe('rapport client', () => {
  const html = buildClientReportHtml(data(), buildBrief({ score: 28, responses: responses(exampleAnswers(questions)) })!);
  const text = html.replace(/<style>[^]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');
  it('échappe les données et garde les mentions indispensables', () => {
    expect(html).not.toContain('Cabinet <b>Test</b>');
    expect(text).toMatch(/qualifié par l'ANSSI|qualifié par l&#39;ANSSI/);
    expect(text).toContain('ni une attestation de conformité');
    expect(text).toContain("Nous ne les avons pas vérifiées");
    expect(text).toContain('Confidentiel');
  });
  it('reste court et sans jargon', () => {
    expect(text.split(/\s+/).length).toBeLessThan(1000);
    expect(text).not.toMatch(/\bMFA\b|\bGRC\b|\bEDR\b|\bDSI\b|\bRSSI\b|habilitation|StratCyber/);
  });
  it('tout va bien : aucune priorité inventée', () => {
    const good = buildClientReportHtml(data(), buildBrief({ score: 100, responses: responses(best) })!);
    expect(good).toContain('Aucun point urgent');
    expect(good).not.toMatch(/priorités|Par quoi commencer/);
    expect(good.match(/<section/g)?.length).toBe(good.match(/<\/section>/g)?.length);
  });
  it('mêmes seuils que la maturité', () => {
    expect([39, 40, 69, 70].map((s) => levelFor(s).title)).toEqual([levelFor(0).title, levelFor(50).title, levelFor(50).title, levelFor(100).title]);
  });
});
