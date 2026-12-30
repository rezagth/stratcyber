// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, OPTIONS, POST } from '@/app/api/public/nis2-eligibility/route';

const post = (body: string, origin?: string) =>
  new NextRequest('http://localhost/api/public/nis2-eligibility', {
    method: 'POST', body, headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
  });

describe('test NIS2 public', () => {
  it('liste les secteurs', async () => {
    const res = await GET(new NextRequest('http://localhost/api/public/nis2-eligibility'));
    const { sectors } = await res.json();
    expect(sectors.length).toBeGreaterThan(15);
  });

  it('calcule un résultat sans rien conserver', async () => {
    const res = await POST(post(JSON.stringify({ sectorCode: 'transports', employees: 120 })));
    expect(res.status).toBe(200);
    expect((await res.json()).category).toBe('Entité importante');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('refuse un JSON invalide, une entrée invalide et un corps trop gros', async () => {
    expect((await POST(post('{pas du json'))).status).toBe(400);
    expect((await POST(post(JSON.stringify({ sectorCode: 'inconnu' })))).status).toBe(400);
    expect((await POST(post('x'.repeat(5000)))).status).toBe(413);
  });

  it('n\'autorise que le site InfraCyb en appel depuis un autre domaine', async () => {
    const ok = await POST(post(JSON.stringify({ sectorCode: 'energie' }), 'https://infracyb.fr'));
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://infracyb.fr');
    const ko = await POST(post(JSON.stringify({ sectorCode: 'energie' }), 'https://pirate.example'));
    expect(ko.headers.get('access-control-allow-origin')).toBeNull();
    const pre = await OPTIONS(new NextRequest('http://localhost/api/public/nis2-eligibility', { method: 'OPTIONS', headers: { origin: 'https://www.infracyb.fr' } }));
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe('https://www.infracyb.fr');
  });
});
