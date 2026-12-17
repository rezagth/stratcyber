// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb, tables } from '../helpers/fake-prisma';

vi.mock('@/lib/db', async () => {
  const { fakePrisma } = await import('../helpers/fake-prisma');
  return { prisma: fakePrisma };
});

import { purgeExpiredData } from '@/lib/retention';

const now = new Date('2026-12-07T06:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

beforeEach(() => resetDb());

describe('purgeExpiredData', () => {
  it('efface le journal d\'activité de plus de 12 mois et garde le reste', async () => {
    tables.activityLog.push(
      { id: 'old', action: 'x', createdAt: daysAgo(400) },
      { id: 'recent', action: 'x', createdAt: daysAgo(300) },
    );
    const res = await purgeExpiredData(now);
    expect(res.activityLogsDeleted).toBe(1);
    expect(tables.activityLog.map((l) => l.id)).toEqual(['recent']);
  });

  it('efface les tentatives de connexion de plus de 24 h, sauf un blocage encore en cours', async () => {
    tables.loginAttempt.push(
      { key: 'email:old', windowStart: daysAgo(2), lockedUntil: null },
      { key: 'ip:old-expired-lock', windowStart: daysAgo(2), lockedUntil: daysAgo(1) },
      { key: 'ip:still-locked', windowStart: daysAgo(2), lockedUntil: new Date(now.getTime() + 60_000) },
      { key: 'email:recent', windowStart: new Date(now.getTime() - 3_600_000), lockedUntil: null },
    );
    const res = await purgeExpiredData(now);
    expect(res.loginAttemptsDeleted).toBe(2);
    expect(tables.loginAttempt.map((a) => a.key).sort()).toEqual(['email:recent', 'ip:still-locked']);
  });
});
