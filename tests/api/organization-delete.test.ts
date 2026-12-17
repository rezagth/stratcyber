// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { DELETE } from '@/app/api/organizations/[id]/route';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const del = (body?: unknown) => ({ method: 'DELETE', body: body === undefined ? undefined : JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));

beforeEach(() => {
  resetDb();
  vi.mocked(getServerSession).mockReset();
  tables.organization.push({ id: 'org-x', name: 'Client X' }, { id: 'org-y', name: 'Client Y' });
});

describe('DELETE /api/organizations/[id]', () => {
  it('refuse un client (rôle non admin)', async () => {
    loginAs({ id: 'c1', email: 'c@exemple.fr', name: 'C', role: 'client', organizationId: 'org-x' });
    const res = await DELETE(req('/api/organizations/org-x', del({ confirmName: 'Client X' })) as never, ctx({ id: 'org-x' }) as never);
    expect(res.status).toBe(403);
    expect(tables.organization).toHaveLength(2);
  });

  it('refuse sans confirmation du nom exact', async () => {
    loginAs(admin);
    for (const body of [undefined, {}, { confirmName: 'client x' }, { confirmName: 'Client Y' }]) {
      const res = await DELETE(req('/api/organizations/org-x', del(body)) as never, ctx({ id: 'org-x' }) as never);
      expect(res.status).toBe(400);
    }
    expect(tables.organization).toHaveLength(2);
  });

  it('404 si le client n\'existe pas', async () => {
    loginAs(admin);
    const res = await DELETE(req('/api/organizations/nope', del({ confirmName: 'x' })) as never, ctx({ id: 'nope' }) as never);
    expect(res.status).toBe(404);
  });

  it('supprime uniquement le client demandé, avec ses audits', async () => {
    loginAs(admin);
    tables.audit.push({ id: 'a1', organizationId: 'org-x' }, { id: 'a2', organizationId: 'org-y' });
    tables.auditResponse.push({ id: 'r1', auditId: 'a1' }, { id: 'r2', auditId: 'a2' });
    tables.report.push({ id: 'p1', auditId: 'a1' }, { id: 'p2', auditId: 'a2' });
    const res = await DELETE(req('/api/organizations/org-x', del({ confirmName: 'Client X' })) as never, ctx({ id: 'org-x' }) as never);
    expect(res.status).toBe(200);
    expect(tables.organization.map((o) => o.id)).toEqual(['org-y']);
    expect(tables.audit.map((a) => a.id)).toEqual(['a2']);
    expect(tables.auditResponse.map((a) => a.id)).toEqual(['r2']);
    expect(tables.report.map((a) => a.id)).toEqual(['p2']);
  });

  it('efface aussi les comptes client, leur historique et le journal d\'e-mails du client, sans toucher aux autres', async () => {
    loginAs(admin);
    tables.user.push(
      { id: 'cx', email: 'dsi@x.fr', role: 'client', organizationId: 'org-x' },
      { id: 'cy', email: 'dsi@y.fr', role: 'client', organizationId: 'org-y' },
      { id: 'user-admin', email: 'admin@exemple.fr', role: 'admin', organizationId: null },
    );
    tables.session.push({ id: 's1', userId: 'cx' }, { id: 's2', userId: 'cy' });
    tables.ebookQuizAttempt.push({ id: 'q1', userId: 'cx' }, { id: 'q2', userId: 'cy' });
    tables.actionStatus.push({ id: 'st1', userId: 'cx' }, { id: 'st2', userId: 'cy' });
    tables.emailLog.push({ id: 'e1', key: 'k1', organizationId: 'org-x' }, { id: 'e2', key: 'k2', organizationId: 'org-y' });
    const res = await DELETE(req('/api/organizations/org-x', del({ confirmName: 'Client X' })) as never, ctx({ id: 'org-x' }) as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true, usersErased: 1 });
    expect(tables.user.map((u) => u.id).sort()).toEqual(['cy', 'user-admin']);
    expect(tables.session.map((r) => r.id)).toEqual(['s2']);
    expect(tables.ebookQuizAttempt.map((r) => r.id)).toEqual(['q2']);
    expect(tables.actionStatus.map((r) => r.id)).toEqual(['st2']);
    expect(tables.emailLog.map((r) => r.id)).toEqual(['e2']);
    // Le journal garde la trace de la suppression, sans le nom du client effacé.
    const log = tables.activityLog.find((l) => l.action === 'organization.delete');
    expect(log).toBeTruthy();
    expect(JSON.stringify(log)).not.toContain('Client X');
  });
});
