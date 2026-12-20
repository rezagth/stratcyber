// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { resetDb, tables } from '../helpers/fake-prisma';
import { POST as REQUEST } from '@/app/api/public/password-reset/request/route';
import { POST as CONFIRM } from '@/app/api/public/password-reset/confirm/route';
import { authenticate } from '@/lib/auth/authenticate';
import { setEmailProviderForTests } from '@/lib/email/get-provider';
import type { EmailMessage, EmailProvider } from '@/lib/email/provider';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});

const sent: EmailMessage[] = [];
const provider: EmailProvider = { name: 'test', simulated: true, send: async (m) => { sent.push(m); return {}; } };
const post = (path: string, body: unknown, ip = '203.0.113.20') =>
  new NextRequest(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-forwarded-for': ip } });
const tokenFromMail = () => decodeURIComponent(sent.at(-1)!.text.match(/token=(\S+)/)![1]);

beforeEach(async () => {
  resetDb();
  sent.length = 0;
  setEmailProviderForTests(provider);
  tables.user.push({ id: 'u1', email: 'dsi@client.fr', role: 'client', organizationId: 'org-x', password: await bcrypt.hash('ancien-mot-de-passe', 4), mfaEnabled: false });
});
afterEach(() => setEmailProviderForTests(null));

describe('mot de passe oublié', () => {
  it('répond pareil pour une adresse inconnue, sans envoyer d\'e-mail', async () => {
    const known = await (await REQUEST(post('/api/public/password-reset/request', { email: 'dsi@client.fr' }))).json();
    const unknown = await (await REQUEST(post('/api/public/password-reset/request', { email: 'personne@client.fr' }))).json();
    expect(unknown).toEqual(known);
    expect(sent).toHaveLength(1);
  });

  it('change le mot de passe avec le lien, une seule fois, et ne stocke que l\'empreinte du jeton', async () => {
    await REQUEST(post('/api/public/password-reset/request', { email: 'DSI@client.fr' }));
    const token = tokenFromMail();
    expect(tables.user[0].passwordResetTokenHash).not.toBe(token);
    expect((await CONFIRM(post('/api/public/password-reset/confirm', { token, password: 'nouveau-mot-de-passe' }))).status).toBe(200);
    await expect(authenticate({ email: 'dsi@client.fr', password: 'nouveau-mot-de-passe' }, '1.1.1.1')).resolves.toMatchObject({ id: 'u1' });
    expect((await CONFIRM(post('/api/public/password-reset/confirm', { token, password: 'encore-un-autre-mdp' }))).status).toBe(400);
  });

  it('refuse un lien expiré et un mot de passe trop court', async () => {
    await REQUEST(post('/api/public/password-reset/request', { email: 'dsi@client.fr' }));
    const token = tokenFromMail();
    expect((await CONFIRM(post('/api/public/password-reset/confirm', { token, password: 'court' }))).status).toBe(400);
    tables.user[0].passwordResetExpiresAt = new Date(Date.now() - 1000);
    expect((await CONFIRM(post('/api/public/password-reset/confirm', { token, password: 'nouveau-mot-de-passe' }))).status).toBe(400);
    await expect(authenticate({ email: 'dsi@client.fr', password: 'ancien-mot-de-passe' }, '1.1.1.1')).resolves.toMatchObject({ id: 'u1' });
  });

  it('limite les demandes répétées pour une même adresse', async () => {
    for (let i = 0; i < 3; i += 1) await REQUEST(post('/api/public/password-reset/request', { email: 'dsi@client.fr' }, `10.0.0.${i}`));
    expect((await REQUEST(post('/api/public/password-reset/request', { email: 'dsi@client.fr' }, '10.0.0.9'))).status).toBe(429);
  });
});
