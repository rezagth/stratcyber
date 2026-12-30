// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { parseQuestionList, toPrefillCsv } from '@/lib/security-answers/bulk';
import { POST as ADMIN_BULK } from '@/app/api/organizations/[id]/security-answers/bulk-suggest/route';
import { POST as CLIENT_BULK } from '@/app/api/client/security-answers/bulk-suggest/route';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const clientOf = (organizationId: string) => ({ id: `c-${organizationId}`, email: `${organizationId}@client.fr`, name: 'Direction', role: 'client', organizationId });
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const QUESTIONNAIRE = 'Question\n1. Utilisez-vous l\'authentification multifacteur pour les accès distants ?\n2) Les sauvegardes sont-elles testées régulièrement ?\n- Disposez-vous d\'un SOC 24/7 ?\n1. Utilisez-vous l\'authentification multifacteur pour les accès distants ?\nok';

beforeEach(() => {
  resetDb();
  vi.mocked(getServerSession).mockReset();
  tables.organization.push({ id: 'org-pro', name: 'Pro', plan: 'pro' }, { id: 'org-ess', name: 'Ess', plan: 'essentiel' }, { id: 'org-other', name: 'Autre', plan: 'pro' });
  tables.securityAnswer.push(
    { id: 's1', organizationId: 'org-pro', question: 'Authentification multifacteur sur les accès distants', answer: 'Oui, MFA obligatoire via le VPN', isNotApplicable: false, notApplicableReason: null, status: 'Validé', answeredAt: new Date('2026-11-01') },
    { id: 's2', organizationId: 'org-pro', question: 'Sauvegardes testées régulièrement', answer: 'Test de restauration trimestriel', isNotApplicable: false, notApplicableReason: null, status: 'Validé', answeredAt: new Date('2026-11-01') },
    { id: 's3', organizationId: 'org-other', question: 'Disposez-vous d\'un SOC 24/7 ?', answer: 'SECRET AUTRE CLIENT', isNotApplicable: false, notApplicableReason: null, status: 'Validé', answeredAt: new Date('2026-11-01') },
  );
});

describe('lecture d\'un questionnaire', () => {
  it('retire l\'en-tête, la numérotation, les doublons et les lignes trop courtes', () => {
    const r = parseQuestionList(QUESTIONNAIRE);
    expect('questions' in r && r.questions).toEqual([
      'Utilisez-vous l\'authentification multifacteur pour les accès distants ?',
      'Les sauvegardes sont-elles testées régulièrement ?',
      'Disposez-vous d\'un SOC 24/7 ?',
    ]);
    expect('skipped' in r && r.skipped).toBe(1);
  });
  it('prend la première colonne d\'un CSV, guillemets compris', () => {
    const r = parseQuestionList('"Question";"Réponse"\n"Chiffrez-vous les ""données"" sensibles ?";"";\nAvez-vous une PSSI ?,,', { csv: true });
    expect('questions' in r && r.questions).toEqual(['Chiffrez-vous les "données" sensibles ?', 'Avez-vous une PSSI ?']);
  });
  it('refuse un questionnaire vide', () => {
    expect(parseQuestionList('  \n ')).toEqual({ error: 'Questionnaire vide.' });
  });
  it('marque chaque ligne du CSV pré-rempli comme à valider ou à rédiger', () => {
    const csv = toPrefillCsv([{ question: 'Q1 ?', proposal: null }]);
    expect(csv).toContain('Sans réponse : à rédiger');
  });
});

describe('pré-remplissage', () => {
  it('propose uniquement les réponses de l\'entreprise concernée', async () => {
    loginAs(admin);
    const res = await ADMIN_BULK(req('/api/organizations/org-pro/security-answers/bulk-suggest', post({ text: QUESTIONNAIRE })), ctx({ id: 'org-pro' }));
    const body = await res.json();
    expect(body).toMatchObject({ total: 3, covered: 2 });
    expect(body.proposals[0].proposal.answer).toBe('Oui, MFA obligatoire via le VPN');
    expect(body.proposals[2].proposal).toBeNull();
    expect(JSON.stringify(body)).not.toContain('SECRET AUTRE CLIENT');
  });

  it('exporte un CSV pré-rempli', async () => {
    loginAs(admin);
    const res = await ADMIN_BULK(req('/api/organizations/org-pro/security-answers/bulk-suggest', post({ text: QUESTIONNAIRE, format: 'csv' })), ctx({ id: 'org-pro' }));
    expect(res.headers.get('content-type')).toContain('text/csv');
    expect(await res.text()).toContain('Proposition à valider');
  });

  it('client : inclus dans Pro, refusé dans Essentiel, toujours sur sa propre bibliothèque', async () => {
    loginAs(clientOf('org-ess'));
    expect((await CLIENT_BULK(req('/api/client/security-answers/bulk-suggest', post({ text: QUESTIONNAIRE })), ctx({}))).status).toBe(403);
    loginAs(clientOf('org-pro'));
    const ok = await CLIENT_BULK(req('/api/client/security-answers/bulk-suggest', post({ text: QUESTIONNAIRE, organizationId: 'org-other' })), ctx({}));
    expect(ok.status).toBe(200);
    expect(JSON.stringify(await ok.json())).not.toContain('SECRET AUTRE CLIENT');
  });

  it('un client n\'utilise pas la route administrateur', async () => {
    loginAs(clientOf('org-pro'));
    expect((await ADMIN_BULK(req('/api/organizations/org-other/security-answers/bulk-suggest', post({ text: QUESTIONNAIRE })), ctx({ id: 'org-other' }))).status).toBe(403);
  });
});
