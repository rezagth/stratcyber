// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { GET as LIST_REVIEWS, POST as CREATE_REVIEW } from '@/app/api/organizations/[id]/access-reviews/route';
import { PATCH as UPDATE_REVIEW, DELETE as DELETE_REVIEW } from '@/app/api/access-reviews/[id]/route';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const clientX = { id: 'client-x', email: 'client-x@exemple.fr', name: 'Client', role: 'client', organizationId: 'org-x' };
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  resetDb();
  vi.mocked(getServerSession).mockReset();
  tables.organization.push({ id: 'org-x', name: 'Client X' }, { id: 'org-y', name: 'Client Y' });
});

describe('revues des identités et des accès', () => {
  it('crée une revue pour un client et la liste sans mélanger les clients', async () => {
    loginAs(admin);
    const res = await CREATE_REVIEW(req('/api/organizations/org-x/access-reviews', json('POST', {
      systemName: 'Microsoft 365', reviewDate: '2026-12-01', nextReviewDate: '2027-06-01',
      privilegedAccounts: 4, inactiveAccounts: 3, mfaCoveragePercent: 75,
    })), ctx({ id: 'org-x' }));
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created).toMatchObject({ organizationId: 'org-x', systemName: 'Microsoft 365', status: 'À traiter', mfaCoveragePercent: 75 });

    await CREATE_REVIEW(req('/api/organizations/org-y/access-reviews', json('POST', { systemName: 'ERP', reviewDate: '2026-12-02' })), ctx({ id: 'org-y' }));
    const list = await (await LIST_REVIEWS(req('/api/organizations/org-x/access-reviews'), ctx({ id: 'org-x' }))).json();
    expect(list.map((r: { systemName: string }) => r.systemName)).toEqual(['Microsoft 365']);
  });

  it('refuse les données invalides et un client inexistant', async () => {
    loginAs(admin);
    const noSystem = await CREATE_REVIEW(req('/api/organizations/org-x/access-reviews', json('POST', { systemName: '', reviewDate: '2026-12-01' })), ctx({ id: 'org-x' }));
    expect(noSystem.status).toBe(400);
    const badMfa = await CREATE_REVIEW(req('/api/organizations/org-x/access-reviews', json('POST', { systemName: 'ERP', reviewDate: '2026-12-01', mfaCoveragePercent: 140 })), ctx({ id: 'org-x' }));
    expect(badMfa.status).toBe(400);
    const unknownOrg = await CREATE_REVIEW(req('/api/organizations/org-z/access-reviews', json('POST', { systemName: 'ERP', reviewDate: '2026-12-01' })), ctx({ id: 'org-z' }));
    expect(unknownOrg.status).toBe(404);
  });

  it('met à jour puis supprime une revue ; 404 si elle n’existe pas', async () => {
    loginAs(admin);
    const created = await (await CREATE_REVIEW(req('/api/organizations/org-x/access-reviews', json('POST', { systemName: 'VPN', reviewDate: '2026-12-01' })), ctx({ id: 'org-x' }))).json();
    const updated = await UPDATE_REVIEW(req(`/api/access-reviews/${created.id}`, json('PATCH', { status: 'Terminé', findings: '2 comptes désactivés' })), ctx({ id: created.id }));
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({ status: 'Terminé', findings: '2 comptes désactivés' });
    const empty = await UPDATE_REVIEW(req(`/api/access-reviews/${created.id}`, json('PATCH', {})), ctx({ id: created.id }));
    expect(empty.status).toBe(400);
    expect((await DELETE_REVIEW(req(`/api/access-reviews/${created.id}`, { method: 'DELETE' }), ctx({ id: created.id }))).status).toBe(200);
    expect((await DELETE_REVIEW(req(`/api/access-reviews/${created.id}`, { method: 'DELETE' }), ctx({ id: created.id }))).status).toBe(404);
  });

  it('est réservé au rôle admin : un client ou un visiteur anonyme est refusé', async () => {
    loginAs(clientX);
    const asClient = await LIST_REVIEWS(req('/api/organizations/org-x/access-reviews'), ctx({ id: 'org-x' }));
    expect(asClient.status).toBe(403);
    vi.mocked(getServerSession).mockResolvedValue(null);
    const anonymous = await CREATE_REVIEW(req('/api/organizations/org-x/access-reviews', json('POST', { systemName: 'ERP', reviewDate: '2026-12-01' })), ctx({ id: 'org-x' }));
    expect(anonymous.status).toBe(401);
  });
});
