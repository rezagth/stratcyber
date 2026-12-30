// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { GET as CLIENT_GET, PATCH as CLIENT_PATCH } from '@/app/api/client/trust-page/route';
import { PATCH as ADMIN_PATCH } from '@/app/api/organizations/[id]/trust-page/route';
import { getPublicTrustView, newTrustSlug } from '@/lib/trust/public-view';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const clientOf = (organizationId: string) => ({ id: `c-${organizationId}`, email: `${organizationId}@client.fr`, name: 'Direction', role: 'client', organizationId });
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const patch = (body: unknown) => ({ method: 'PATCH', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  resetDb();
  vi.mocked(getServerSession).mockReset();
  tables.organization.push(
    { id: 'org-pro', name: 'Société Pro', plan: 'pro', trustPagePublished: false, trustPageSlug: null, updatedAt: new Date('2026-12-01') },
    { id: 'org-ess', name: 'Société Essentiel', plan: 'essentiel', trustPagePublished: false, trustPageSlug: null, updatedAt: new Date('2026-12-01') },
  );
  tables.control.push(
    { id: 'c1', organizationId: 'org-pro', status: 'Conforme', frameworks: '["NIS2","RGPD"]' },
    { id: 'c2', organizationId: 'org-pro', status: 'Non conforme', frameworks: '["NIS2"]' },
    { id: 'c3', organizationId: 'org-pro', status: 'Non applicable', frameworks: '["ISO27001"]' },
  );
  tables.clientPolicyDocument.push(
    { id: 'p1', organizationId: 'org-pro', status: 'Validé', title: 'Charte informatique', type: 'charte', content: 'CONTENU SECRET', validatedAt: new Date('2026-11-02') },
    { id: 'p2', organizationId: 'org-pro', status: 'Brouillon', title: 'Plan de continuité', type: 'pca', content: 'brouillon' },
  );
  tables.audit.push(
    { id: 'a1', organizationId: 'org-pro', sharedWithClient: true, score: 42, createdAt: new Date('2026-10-10') },
    { id: 'a2', organizationId: 'org-pro', sharedWithClient: false, score: 90, createdAt: new Date('2026-12-10') },
  );
});

describe('page de confiance', () => {
  it('fabrique un identifiant public lisible et non devinable', () => {
    expect(newTrustSlug('Société Générale d\'Électricité', 'ab12cd34')).toBe('societe-generale-d-electricite-ab12cd34');
    expect(newTrustSlug('!!!', 'ab12cd34')).toBe('client-ab12cd34');
  });

  it('n\'existe pas tant qu\'elle n\'est pas publiée', async () => {
    tables.organization[0].trustPageSlug = 'societe-pro-12345678';
    expect(await getPublicTrustView('societe-pro-12345678')).toBeNull();
  });

  it('refuse la publication avec l\'offre Essentiel', async () => {
    loginAs(clientOf('org-ess'));
    const res = await CLIENT_PATCH(req('/api/client/trust-page', patch({ published: true })), ctx({}));
    expect(res.status).toBe(403);
    expect(tables.organization.find((o) => o.id === 'org-ess')?.trustPagePublished).toBe(false);
  });

  it('publie la page du client connecté et n\'expose que des agrégats et des titres', async () => {
    loginAs(clientOf('org-pro'));
    const res = await CLIENT_PATCH(req('/api/client/trust-page', patch({ published: true, intro: 'Notre engagement' })), ctx({}));
    expect(res.status).toBe(200);
    const settings = await res.json();
    expect(settings.trustPageSlug).toMatch(/^societe-pro-[0-9a-f]{8}$/);

    const view = await getPublicTrustView(settings.trustPageSlug);
    expect(view).not.toBeNull();
    expect(view!.controls).toEqual({ assessed: 2, compliant: 1, compliantPercent: 50 });
    expect(view!.frameworks).toEqual(['ISO27001', 'NIS2', 'RGPD']);
    expect(view!.validatedPolicies.map((p) => p.title)).toEqual(['Charte informatique']);
    // Le dernier audit PARTAGÉ seulement, et jamais de score.
    expect(view!.lastAuditAt?.toISOString()).toBe('2026-10-10T00:00:00.000Z');
    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain('CONTENU SECRET');
    expect(serialized).not.toContain('score');
    expect(serialized).not.toContain('org-pro');
  });

  it('disparaît si l\'offre ne l\'inclut plus, même publiée', async () => {
    Object.assign(tables.organization[0], { trustPagePublished: true, trustPageSlug: 'societe-pro-12345678', plan: 'essentiel' });
    expect(await getPublicTrustView('societe-pro-12345678')).toBeNull();
  });

  it('ignore un identifiant mal formé', async () => {
    expect(await getPublicTrustView('../../etc')).toBeNull();
    expect(await getPublicTrustView('')).toBeNull();
  });

  it('un client règle sa propre page, jamais celle d\'un autre', async () => {
    loginAs(clientOf('org-ess'));
    const res = await CLIENT_GET(req('/api/client/trust-page'), ctx({}));
    expect(await res.json()).toMatchObject({ available: false, trustPagePublished: false });
    expect((await ADMIN_PATCH(req('/api/organizations/org-pro/trust-page', patch({ published: true })), ctx({ id: 'org-pro' }))).status).toBe(403);
  });

  it('l\'administrateur publie et dépublie, la date de première publication est conservée', async () => {
    loginAs(admin);
    await ADMIN_PATCH(req('/api/organizations/org-pro/trust-page', patch({ published: true })), ctx({ id: 'org-pro' }));
    const first = tables.organization[0].trustPagePublishedAt;
    const off = await ADMIN_PATCH(req('/api/organizations/org-pro/trust-page', patch({ published: false })), ctx({ id: 'org-pro' }));
    expect((await off.json()).trustPagePublished).toBe(false);
    expect(tables.organization[0].trustPagePublishedAt).toBe(first);
    expect((await ADMIN_PATCH(req('/api/organizations/org-pro/trust-page', patch({ published: 'oui' })), ctx({ id: 'org-pro' }))).status).toBe(400);
  });
});
