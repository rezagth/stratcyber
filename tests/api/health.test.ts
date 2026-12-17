// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

const queryRaw = vi.fn();
vi.mock('@/lib/db', () => ({ prisma: { $queryRaw: (...args: unknown[]) => queryRaw(...args) } }));

import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  it('répond ok quand la base répond', async () => {
    queryRaw.mockResolvedValueOnce([{ ok: 1 }]);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('répond 503 sans aucun détail technique quand la base est inaccessible', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    queryRaw.mockRejectedValueOnce(new Error('connect ECONNREFUSED 10.0.0.1:5432 password=secret'));
    const res = await GET();
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ status: 'erreur' });
    expect(text).not.toMatch(/ECONNREFUSED|secret|5432/);
    spy.mockRestore();
  });
});
