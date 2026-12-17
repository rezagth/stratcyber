// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { DELETE } from '@/app/api/organizations/[id]/users/[userId]/route';
import { GET as EXPORT } from '@/app/api/organizations/[id]/export/route';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const clientX = { id: 'cx', email: 'dsi@x.fr', name: 'DSI X', role: 'client', organizationId: 'org-x' };

beforeEach(() => {
  resetDb();
  vi.mocked(getServerSession).mockReset();
  tables.organization.push({ id: 'org-x', name: 'Client X' }, { id: 'org-y', name: 'Client Y' });
  tables.user.push(
    { ...clientX, password: 'hash-x', mfaSecret: 'secret-x', mfaRecoveryCodes: '["a"]', createdAt: new Date() },
    { id: 'cx2', email: 'compta@x.fr', role: 'client', organizationId: 'org-x', password: 'hash-x2' },
    { id: 'cy', email: 'dsi@y.fr', role: 'client', organizationId: 'org-y', password: 'hash-y' },
    { id: 'user-admin', email: 'admin@exemple.fr', role: 'admin', organizationId: null },
  );
});

describe('DELETE /api/organizations/[id]/users/[userId]', () => {
  const call = (org: string, userId: string) =>
    DELETE(req(`/api/organizations/${org}/users/${userId}`, { method: 'DELETE' }) as never, ctx({ id: org, userId }) as never);

  it('refuse un compte client', async () => {
    loginAs(clientX);
    expect((await call('org-x', 'cx2')).status).toBe(403);
    expect(tables.user).toHaveLength(4);
  });

  it('efface le compte et son historique, rien d\'autre', async () => {
    loginAs(admin);
    tables.session.push({ id: 's1', userId: 'cx' }, { id: 's2', userId: 'cx2' });
    tables.readingSession.push({ id: 'r1', userId: 'cx' });
    tables.roadmapQuarter.push({ id: 'q1', userId: 'cx' });
    const res = await call('org-x', 'cx');
    expect(res.status).toBe(200);
    expect(tables.user.map((u) => u.id).sort()).toEqual(['cx2', 'cy', 'user-admin']);
    expect(tables.session.map((s) => s.id)).toEqual(['s2']);
    expect(tables.readingSession).toHaveLength(0);
    expect(tables.roadmapQuarter).toHaveLength(0);
    expect(tables.activityLog.some((l) => l.action === 'user.delete' && l.targetId === 'cx')).toBe(true);
  });

  it('404 sans rien effacer si le compte appartient à un autre client ou n\'est pas un compte client', async () => {
    loginAs(admin);
    expect((await call('org-x', 'cy')).status).toBe(404);
    expect((await call('org-x', 'user-admin')).status).toBe(404);
    expect((await call('org-x', 'inconnu')).status).toBe(404);
    expect(tables.user).toHaveLength(4);
  });
});

describe('GET /api/organizations/[id]/export', () => {
  const call = (org: string) => EXPORT(req(`/api/organizations/${org}/export`) as never, ctx({ id: org }) as never);

  it('refuse un compte client, même pour sa propre organisation', async () => {
    loginAs(clientX);
    expect((await call('org-x')).status).toBe(403);
  });

  it('404 si le client n\'existe pas', async () => {
    loginAs(admin);
    expect((await call('nope')).status).toBe(404);
  });

  it('exporte les données du seul client demandé, sans aucun secret', async () => {
    loginAs(admin);
    tables.audit.push({ id: 'a1', organizationId: 'org-x' }, { id: 'a2', organizationId: 'org-y' });
    tables.auditResponse.push({ id: 'r1', auditId: 'a1', answer: 'oui' }, { id: 'r2', auditId: 'a2' });
    tables.risk.push({ id: 'k1', organizationId: 'org-x', title: 'Rançongiciel' }, { id: 'k2', organizationId: 'org-y', title: 'Autre' });
    tables.contact.push({ id: 'ct1', organizationId: 'org-x', name: 'Mme X' });
    const res = await call('org-x');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="export-client-org-x-/);
    const text = await res.text();
    const data = JSON.parse(text);
    expect(data.organization.name).toBe('Client X');
    expect(data.users.map((u: { id: string }) => u.id).sort()).toEqual(['cx', 'cx2']);
    expect(data.audits).toHaveLength(1);
    expect(data.audits[0].responses.map((r: { id: string }) => r.id)).toEqual(['r1']);
    expect(data.risks.map((r: { id: string }) => r.id)).toEqual(['k1']);
    expect(data.contacts).toHaveLength(1);
    for (const secret of ['hash-x', 'secret-x', 'mfaRecoveryCodes', 'Client Y', 'dsi@y.fr']) {
      expect(text).not.toContain(secret);
    }
  });
});
