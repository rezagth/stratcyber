// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSession } from 'next-auth';
import { resetDb, tables } from '../helpers/fake-prisma';
import { admin, ctx, req, sessionFor } from '../helpers/api-test-utils';
import { GET as ADMIN_LIST, POST as ADMIN_CREATE } from '@/app/api/admin/partners/route';
import { PATCH as ADMIN_PATCH } from '@/app/api/admin/partners/[id]/route';
import { POST as ADMIN_CREATE_PARTNER_USER } from '@/app/api/admin/partners/[id]/users/route';
import { POST as ADMIN_ATTACH, DELETE as ADMIN_DETACH } from '@/app/api/admin/partners/[id]/organizations/route';
import { GET as PARTNER_LIST, POST as PARTNER_CREATE_ORG } from '@/app/api/partner/organizations/route';
import { GET as PARTNER_GET_ORG } from '@/app/api/partner/organizations/[id]/route';
import { GET as PARTNER_LIST_USERS, POST as PARTNER_CREATE_USER } from '@/app/api/partner/organizations/[id]/users/route';
import { GET as PARTNER_ME } from '@/app/api/partner/me/route';
import { GET as ADMIN_ANSWERS } from '@/app/api/organizations/[id]/security-answers/route';
import { PATCH as SET_PLAN } from '@/app/api/organizations/[id]/plan/route';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth/options', () => ({ authOptions: {} }));

const partnerUser = (partnerId: string | null, id = `pu-${partnerId}`) => ({ id, email: `${id}@cabinet.fr`, name: 'Cabinet', role: 'partner', partnerId });
const partnerA = partnerUser('partner-a');
const partnerB = partnerUser('partner-b');
const clientX = { id: 'client-x', email: 'x@client.fr', name: 'X', role: 'client', organizationId: 'org-a1' };
const loginAs = (u: unknown) => vi.mocked(getServerSession).mockResolvedValue(sessionFor(u as never));
const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  resetDb();
  vi.mocked(getServerSession).mockReset();
  tables.partner.push(
    { id: 'partner-a', name: 'Cabinet A', slug: 'cabinet-a', status: 'Actif' },
    { id: 'partner-b', name: 'Infogérant B', slug: 'infogerant-b', status: 'Actif' },
    { id: 'partner-s', name: 'Suspendu', slug: 'suspendu', status: 'Suspendu' },
  );
  tables.user.push(
    { id: 'pu-partner-a', email: 'pu-partner-a@cabinet.fr', role: 'partner', partnerId: 'partner-a' },
    { id: 'pu-partner-b', email: 'pu-partner-b@cabinet.fr', role: 'partner', partnerId: 'partner-b' },
    { id: 'pu-partner-s', email: 'pu-partner-s@cabinet.fr', role: 'partner', partnerId: 'partner-s' },
  );
  tables.organization.push(
    { id: 'org-a1', name: 'Client A1', partnerId: 'partner-a', plan: 'essentiel' },
    { id: 'org-a2', name: 'Client A2', partnerId: 'partner-a', plan: 'aucun' },
    { id: 'org-b1', name: 'Client B1', partnerId: 'partner-b', plan: 'pro' },
    { id: 'org-direct', name: 'Client direct', partnerId: null, plan: 'rssi' },
  );
  tables.actionPlanItem.push(
    { id: 'act-1', organizationId: 'org-a1', status: 'Terminé', dueDate: null },
    { id: 'act-2', organizationId: 'org-a1', status: 'En cours', dueDate: new Date('2020-01-01') },
    { id: 'act-3', organizationId: 'org-b1', status: 'En cours', dueDate: null },
  );
});

describe('administration des partenaires', () => {
  it('refuse la création à un partenaire ou un client', async () => {
    for (const u of [partnerA, clientX]) {
      loginAs(u);
      const res = await ADMIN_CREATE(req('/api/admin/partners', json('POST', { name: 'X', slug: 'x-y' })), ctx({}));
      expect(res.status).toBe(403);
    }
  });

  it('crée un partenaire, refuse un identifiant invalide ou déjà pris', async () => {
    loginAs(admin);
    const bad = await ADMIN_CREATE(req('/api/admin/partners', json('POST', { name: 'Cabinet C', slug: 'Cabinet C!' })), ctx({}));
    expect(bad.status).toBe(400);
    const dup = await ADMIN_CREATE(req('/api/admin/partners', json('POST', { name: 'Autre', slug: 'cabinet-a' })), ctx({}));
    expect(dup.status).toBe(400);
    const ok = await ADMIN_CREATE(req('/api/admin/partners', json('POST', { name: 'Cabinet C', slug: 'cabinet-c', kind: 'Infogérant', primaryColor: '#1A2B3C' })), ctx({}));
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ slug: 'cabinet-c', kind: 'Infogérant', status: 'Actif' });
  });

  it('refuse un logo qui n\'est pas en https et une couleur mal formée', async () => {
    loginAs(admin);
    const logo = await ADMIN_PATCH(req('/api/admin/partners/partner-a', json('PATCH', { logoUrl: 'javascript:alert(1)' })), ctx({ id: 'partner-a' }));
    expect(logo.status).toBe(400);
    const color = await ADMIN_PATCH(req('/api/admin/partners/partner-a', json('PATCH', { primaryColor: 'red' })), ctx({ id: 'partner-a' }));
    expect(color.status).toBe(400);
  });

  it('liste les partenaires avec leur nombre de clients', async () => {
    loginAs(admin);
    const list = await (await ADMIN_LIST(req('/api/admin/partners'), ctx({}))).json();
    expect(list.find((p: { id: string }) => p.id === 'partner-a').clientCount).toBe(2);
  });

  it('crée un compte partenaire rattaché au partenaire, sans organisation', async () => {
    loginAs(admin);
    const res = await ADMIN_CREATE_PARTNER_USER(req('/api/admin/partners/partner-a/users', json('POST', { email: 'Compta@Cabinet.fr', password: 'un-mot-de-passe-long', name: 'Compta' })), ctx({ id: 'partner-a' }));
    expect(res.status).toBe(201);
    const { user } = await res.json();
    expect(user).toMatchObject({ email: 'compta@cabinet.fr', role: 'partner', partnerId: 'partner-a', organizationId: null });
    expect(user.password).toBeUndefined();
  });

  it('ne rattache pas un client déjà suivi par un autre partenaire', async () => {
    loginAs(admin);
    const res = await ADMIN_ATTACH(req('/api/admin/partners/partner-a/organizations', json('POST', { organizationId: 'org-b1' })), ctx({ id: 'partner-a' }));
    expect(res.status).toBe(409);
    expect(tables.organization.find((o) => o.id === 'org-b1')?.partnerId).toBe('partner-b');
  });

  it('rattache puis détache un client direct', async () => {
    loginAs(admin);
    expect((await ADMIN_ATTACH(req('/api/admin/partners/partner-a/organizations', json('POST', { organizationId: 'org-direct' })), ctx({ id: 'partner-a' }))).status).toBe(200);
    expect(tables.organization.find((o) => o.id === 'org-direct')?.partnerId).toBe('partner-a');
    const del = await ADMIN_DETACH(req('/api/admin/partners/partner-a/organizations?organizationId=org-direct', { method: 'DELETE' }), ctx({ id: 'partner-a' }));
    expect(del.status).toBe(200);
    expect(tables.organization.find((o) => o.id === 'org-direct')?.partnerId).toBeNull();
  });

  it('fixe l\'offre d\'un client (administrateur seulement)', async () => {
    loginAs(partnerA);
    expect((await SET_PLAN(req('/api/organizations/org-a1/plan', json('PATCH', { plan: 'pro' })), ctx({ id: 'org-a1' }))).status).toBe(403);
    loginAs(admin);
    expect((await SET_PLAN(req('/api/organizations/org-a1/plan', json('PATCH', { plan: 'illimitée' })), ctx({ id: 'org-a1' }))).status).toBe(400);
    expect((await SET_PLAN(req('/api/organizations/org-a1/plan', json('PATCH', { plan: 'pro' })), ctx({ id: 'org-a1' }))).status).toBe(200);
    expect(tables.organization.find((o) => o.id === 'org-a1')?.plan).toBe('pro');
  });
});

describe('cloisonnement de l\'espace partenaire', () => {
  it('un partenaire ne liste que SES clients, avec des indicateurs agrégés', async () => {
    loginAs(partnerA);
    const list = await (await PARTNER_LIST(req('/api/partner/organizations'), ctx({}))).json();
    expect(list.map((o: { id: string }) => o.id).sort()).toEqual(['org-a1', 'org-a2']);
    const a1 = list.find((o: { id: string }) => o.id === 'org-a1');
    expect(a1.summary.actions).toEqual({ total: 2, done: 1, open: 1, overdue: 1 });
  });

  it('404 sur le client d\'un autre partenaire ou un client direct', async () => {
    loginAs(partnerA);
    for (const id of ['org-b1', 'org-direct', 'inexistant']) {
      expect((await PARTNER_GET_ORG(req(`/api/partner/organizations/${id}`), ctx({ id }))).status).toBe(404);
      expect((await PARTNER_LIST_USERS(req(`/api/partner/organizations/${id}/users`), ctx({ id }))).status).toBe(404);
    }
    expect((await PARTNER_GET_ORG(req('/api/partner/organizations/org-a1'), ctx({ id: 'org-a1' }))).status).toBe(200);
  });

  it('un client créé par le partenaire lui est rattaché d\'office, quel que soit le corps envoyé', async () => {
    loginAs(partnerA);
    const res = await PARTNER_CREATE_ORG(req('/api/partner/organizations', json('POST', { name: 'Nouveau client', partnerId: 'partner-b', plan: 'pro' })), ctx({}));
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(tables.organization.find((o) => o.id === created.id)?.partnerId).toBe('partner-a');
  });

  it('un partenaire ne peut pas offrir l\'offre RSSI ni créer un client sans nom', async () => {
    loginAs(partnerA);
    expect((await PARTNER_CREATE_ORG(req('/api/partner/organizations', json('POST', { name: 'X', plan: 'rssi' })), ctx({}))).status).toBe(400);
    expect((await PARTNER_CREATE_ORG(req('/api/partner/organizations', json('POST', { name: '  ' })), ctx({}))).status).toBe(400);
  });

  it('un partenaire invite un utilisateur chez SON client seulement', async () => {
    loginAs(partnerA);
    const body = { email: 'dirigeant@client-a1.fr', password: 'un-mot-de-passe-long' };
    const other = await PARTNER_CREATE_USER(req('/api/partner/organizations/org-b1/users', json('POST', body)), ctx({ id: 'org-b1' }));
    expect(other.status).toBe(404);
    const own = await PARTNER_CREATE_USER(req('/api/partner/organizations/org-a1/users', json('POST', body)), ctx({ id: 'org-a1' }));
    expect(own.status).toBe(201);
    expect((await own.json()).user).toMatchObject({ role: 'client', organizationId: 'org-a1', partnerId: null });
  });

  it('un partenaire suspendu ou un compte sans partenaire perd l\'accès', async () => {
    for (const u of [partnerUser('partner-s'), partnerUser(null, 'pu-orphan')]) {
      loginAs(u);
      expect((await PARTNER_LIST(req('/api/partner/organizations'), ctx({}))).status).toBe(403);
      expect((await PARTNER_ME(req('/api/partner/me'), ctx({}))).status).toBe(403);
    }
  });

  it('un compte retiré du partenaire perd l\'accès tout de suite, même avec une session encore valide', async () => {
    tables.user.find((u) => u.id === 'pu-partner-a')!.partnerId = null;
    loginAs(partnerA);
    expect((await PARTNER_LIST(req('/api/partner/organizations'), ctx({}))).status).toBe(403);
  });

  it('un client ou un administrateur n\'utilise pas les routes partenaire', async () => {
    for (const u of [clientX, admin]) {
      loginAs(u);
      expect((await PARTNER_LIST(req('/api/partner/organizations'), ctx({}))).status).toBe(403);
    }
  });

  it('un partenaire n\'atteint pas les routes d\'administration existantes', async () => {
    loginAs(partnerA);
    expect((await ADMIN_ANSWERS(req('/api/organizations/org-a1/security-answers'), ctx({ id: 'org-a1' }))).status).toBe(403);
    expect((await ADMIN_LIST(req('/api/admin/partners'), ctx({}))).status).toBe(403);
  });

  it('estime la facture mensuelle du partenaire (minimum 5 clients)', async () => {
    loginAs(partnerB);
    const me = await (await PARTNER_ME(req('/api/partner/me'), ctx({}))).json();
    expect(me.billing).toMatchObject({ activeClients: 1, estimatedMonthlyEurHt: 245 });
  });
});
