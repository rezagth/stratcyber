// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { NextRequest } from 'next/server';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { saveAudit } from '@/app/strategie/actions';
import { GET as SUBSCRIPTION } from '@/app/api/client/subscription/route';
import { GET as CLIENT_DOSSIER } from '@/app/api/client/evidence-dossier/route';
import { GET as ADMIN_DOSSIER } from '@/app/api/organizations/[id]/evidence-dossier/route';
import { POST as SIGNUP } from '@/app/api/public/signup/route';
import { GET as VERIFY } from '@/app/api/public/verify-email/route';
import { effectivePlan, organizationAllows } from '@/lib/billing/plans';
import { authenticate } from '@/lib/auth/authenticate';
import { setEmailProviderForTests } from '@/lib/email/get-provider';
import type { EmailMessage, EmailProvider } from '@/lib/email/provider';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('../../lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const clientOf = (organizationId: string) => ({ id: `c-${organizationId}`, email: `${organizationId}@client.fr`, name: 'Direction', role: 'client', organizationId });
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const sent: EmailMessage[] = [];
const provider: EmailProvider = { name: 'test', simulated: true, send: async (m) => { sent.push(m); return {}; } };
const future = new Date(Date.now() + 5 * 864e5);
const past = new Date(Date.now() - 864e5);
const auditData = () => ({
  profile: { sector: 'Numérique', size: 'PME' } as never,
  answers: [{ questionId: 'g1', answer: 'Non', score: 0 }, { questionId: 't1', answer: 'Non', score: 0 }],
  result: {} as never,
  actionPlan: [],
});
const signup = (body: unknown, ip = '203.0.113.7') =>
  SIGNUP(new NextRequest('http://localhost/api/public/signup', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-forwarded-for': ip } }));
const validSignup = { companyName: 'Cabinet Martin', name: 'Claire Martin', email: 'Claire@Cabinet-Martin.fr', password: 'un-mot-de-passe-long', acceptTerms: true };

beforeEach(() => {
  resetDb();
  sent.length = 0;
  setEmailProviderForTests(provider);
  vi.mocked(getServerSession).mockReset();
  tables.organization.push(
    { id: 'org-ess', name: 'Essentiel SA', plan: 'essentiel' },
    { id: 'org-none', name: 'Sans offre', plan: 'aucun' },
    { id: 'org-trial', name: 'Essai SAS', plan: 'aucun', trialEndsAt: future },
    { id: 'org-expired', name: 'Expiré SARL', plan: 'aucun', trialEndsAt: past },
  );
});
afterEach(() => {
  setEmailProviderForTests(null);
  vi.unstubAllEnvs();
});

describe('offre effective et essai', () => {
  it('l\'essai donne l\'offre Essentiel jusqu\'à sa fin, jamais au-delà', () => {
    expect(effectivePlan({ plan: 'aucun', trialEndsAt: future })).toBe('essentiel');
    expect(effectivePlan({ plan: 'aucun', trialEndsAt: past })).toBe('aucun');
    expect(effectivePlan({ plan: 'pro', trialEndsAt: past })).toBe('pro');
    expect(organizationAllows({ plan: 'aucun', trialEndsAt: future }, 'trust_page')).toBe(false);
  });

  it('le client lit son offre et son essai', async () => {
    loginAs(clientOf('org-trial'));
    const body = await (await SUBSCRIPTION(req('/api/client/subscription'), ctx({}))).json();
    expect(body).toMatchObject({ plan: 'essentiel', trialActive: true });
    expect(body.features).toContain('self_audit');
  });
});

describe('audit en libre-service', () => {
  it('le client audite SA propre organisation, l\'audit lui est partagé et le plan d\'action est créé', async () => {
    loginAs(clientOf('org-ess'));
    const res = await saveAudit(auditData(), 'org-none');
    expect(res.success).toBe(true);
    expect(tables.audit).toHaveLength(1);
    expect(tables.audit[0]).toMatchObject({ organizationId: 'org-ess', sharedWithClient: true });
    expect(tables.actionPlanItem.length).toBeGreaterThan(0);
    expect(tables.actionPlanItem.every((a) => a.organizationId === 'org-ess')).toBe(true);
  });

  it('un nouvel audit ne recrée pas les actions déjà présentes', async () => {
    loginAs(clientOf('org-ess'));
    await saveAudit(auditData());
    const count = tables.actionPlanItem.length;
    await saveAudit(auditData());
    expect(tables.actionPlanItem.length).toBe(count);
  });

  it('fonctionne pendant l\'essai, est refusé sans offre ou après l\'essai', async () => {
    loginAs(clientOf('org-trial'));
    expect((await saveAudit(auditData())).success).toBe(true);
    for (const org of ['org-none', 'org-expired']) {
      loginAs(clientOf(org));
      const res = await saveAudit(auditData());
      expect(res.success).toBe(false);
    }
    expect(tables.audit.filter((a) => a.organizationId !== 'org-trial')).toHaveLength(0);
  });

  it('l\'audit de l\'administrateur n\'est pas partagé d\'office', async () => {
    loginAs(admin);
    await saveAudit(auditData(), 'org-ess');
    expect(tables.audit[0].sharedWithClient).toBe(false);
  });
});

describe('dossier de preuves', () => {
  beforeEach(() => {
    tables.control.push(
      { id: 'ctl-1', organizationId: 'org-ess', title: 'MFA des comptes', status: 'Conforme', frameworks: '["NIS2"]', owner: 'DSI' },
      { id: 'ctl-x', organizationId: 'org-none', title: 'CONTROLE AUTRE CLIENT', status: 'Conforme', frameworks: '[]' },
    );
    tables.evidence.push(
      { id: 'ev-1', controlId: 'ctl-1', organizationId: 'org-ess', label: '<script>alert(1)</script>', evidenceDate: new Date('2026-11-01'), expiresAt: past, link: 'javascript:alert(1)' },
    );
    tables.internalNote.push({ id: 'n1', organizationId: 'org-ess', content: 'NOTE INTERNE CONFIDENTIELLE' });
  });

  it('ne contient que les données du client, échappées, sans note interne ni lien dangereux', async () => {
    loginAs(clientOf('org-ess'));
    const res = await CLIENT_DOSSIER(req('/api/client/evidence-dossier'), ctx({}));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
    const html = await res.text();
    expect(html).toContain('MFA des comptes');
    expect(html).toContain('(expirée)');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('CONTROLE AUTRE CLIENT');
    expect(html).not.toContain('NOTE INTERNE');
  });

  it('est refusé sans offre, et la route administrateur est fermée au client', async () => {
    loginAs(clientOf('org-none'));
    expect((await CLIENT_DOSSIER(req('/api/client/evidence-dossier'), ctx({}))).status).toBe(403);
    loginAs(clientOf('org-ess'));
    expect((await ADMIN_DOSSIER(req('/api/organizations/org-none/evidence-dossier'), ctx({ id: 'org-none' }))).status).toBe(403);
    loginAs(admin);
    expect((await ADMIN_DOSSIER(req('/api/organizations/org-ess/evidence-dossier'), ctx({ id: 'org-ess' }))).status).toBe(200);
  });
});

describe('inscription en libre-service', () => {
  it('est fermée par défaut', async () => {
    expect((await signup(validSignup)).status).toBe(404);
    expect(tables.user).toHaveLength(0);
  });

  it('crée l\'entreprise en essai et un compte qui ne peut pas se connecter avant confirmation', async () => {
    vi.stubEnv('SELF_SIGNUP_ENABLED', 'true');
    const res = await signup(validSignup);
    expect(res.status).toBe(200);
    const user = tables.user.find((u) => u.email === 'claire@cabinet-martin.fr')!;
    expect(user).toMatchObject({ role: 'client', emailVerificationRequired: true });
    expect(user.emailVerificationTokenHash).toMatch(/^[0-9a-f]{64}$/);
    const org = tables.organization.find((o) => o.id === user.organizationId)!;
    expect(org).toMatchObject({ name: 'Cabinet Martin', plan: 'aucun' });
    expect(new Date(org.trialEndsAt).getTime()).toBeGreaterThan(Date.now());

    await expect(authenticate({ email: 'claire@cabinet-martin.fr', password: 'un-mot-de-passe-long' }, '1.1.1.1')).rejects.toThrow('non confirmée');

    const link = sent[0].text.match(/https?:\/\/\S+verify-email\?token=(\S+)/);
    expect(link).not.toBeNull();
    const token = decodeURIComponent(link![1]);
    expect(user.emailVerificationTokenHash).not.toBe(token);
    const verified = await VERIFY(new NextRequest(`http://localhost/api/public/verify-email?token=${encodeURIComponent(token)}`));
    expect(verified.headers.get('location')).toContain('verified=1');
    expect(user.emailVerificationRequired).toBe(false);
    expect(user.emailVerificationTokenHash).toBeNull();
    await expect(authenticate({ email: 'claire@cabinet-martin.fr', password: 'un-mot-de-passe-long' }, '1.1.1.1')).resolves.toMatchObject({ role: 'client' });

    const reused = await VERIFY(new NextRequest(`http://localhost/api/public/verify-email?token=${encodeURIComponent(token)}`));
    expect(reused.headers.get('location')).toContain('verification=invalid');
  });

  it('refuse un lien expiré', async () => {
    vi.stubEnv('SELF_SIGNUP_ENABLED', 'true');
    await signup(validSignup);
    const user = tables.user[0];
    user.emailVerificationExpiresAt = past;
    const token = decodeURIComponent(sent[0].text.match(/token=(\S+)/)![1]);
    const res = await VERIFY(new NextRequest(`http://localhost/api/public/verify-email?token=${encodeURIComponent(token)}`));
    expect(res.headers.get('location')).toContain('verification=invalid');
    expect(user.emailVerificationRequired).toBe(true);
  });

  it('une adresse déjà utilisée reçoit la même réponse, sans création ni e-mail', async () => {
    vi.stubEnv('SELF_SIGNUP_ENABLED', 'true');
    tables.user.push({ id: 'existing', email: 'claire@cabinet-martin.fr', role: 'client', password: 'x' });
    const res = await signup(validSignup);
    expect(res.status).toBe(200);
    expect(tables.user).toHaveLength(1);
    expect(tables.organization).toHaveLength(4);
    expect(sent).toHaveLength(0);
  });

  it('ignore les robots (champ piège) et limite les inscriptions par adresse IP', async () => {
    vi.stubEnv('SELF_SIGNUP_ENABLED', 'true');
    expect((await signup({ ...validSignup, website: 'http://spam.example' })).status).toBe(200);
    expect(tables.user).toHaveLength(0);
    for (let i = 0; i < 5; i += 1) await signup({ ...validSignup, email: `x${i}@exemple.fr` }, '198.51.100.9');
    expect((await signup({ ...validSignup, email: 'x9@exemple.fr' }, '198.51.100.9')).status).toBe(429);
  });

  it('valide les champs et exige l\'acceptation des conditions', async () => {
    vi.stubEnv('SELF_SIGNUP_ENABLED', 'true');
    expect((await signup({ ...validSignup, acceptTerms: false })).status).toBe(400);
    expect((await signup({ ...validSignup, password: 'court' })).status).toBe(400);
    expect((await signup({ ...validSignup, email: 'pas-un-email' })).status).toBe(400);
  });
});
