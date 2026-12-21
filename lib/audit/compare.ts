import { prisma } from '@/lib/db';

/**
 * Évolution entre les deux derniers audits PARTAGÉS d'une organisation : score global et score moyen
 * par domaine (catégorie des réponses). Sert à montrer la progression au dirigeant.
 */
export type AuditComparison = {
  previous: { date: Date; score: number | null };
  current: { date: Date; score: number | null };
  delta: number | null;
  categories: { category: string; previous: number | null; current: number | null; delta: number | null }[];
};

const avg = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null);
const diff = (a: number | null, b: number | null) => (a === null || b === null ? null : Math.round((b - a) * 10) / 10);

export async function compareLatestAudits(organizationId: string): Promise<AuditComparison | null> {
  const audits = await prisma.audit.findMany({
    where: { organizationId, sharedWithClient: true },
    select: { id: true, createdAt: true, score: true },
  });
  const [current, previous] = [...audits].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  if (!current || !previous) return null;
  const responses = await prisma.auditResponse.findMany({
    where: { auditId: { in: [current.id, previous.id] } },
    select: { auditId: true, category: true, score: true },
  });
  const byCategory = (auditId: string) => {
    const map = new Map<string, number[]>();
    for (const r of responses) {
      if (r.auditId !== auditId || typeof r.score !== 'number') continue;
      map.set(r.category, [...(map.get(r.category) ?? []), r.score]);
    }
    return map;
  };
  const prev = byCategory(previous.id);
  const curr = byCategory(current.id);
  const categories = Array.from(new Set([...prev.keys(), ...curr.keys()])).sort().map((category) => {
    const p = avg(prev.get(category) ?? []);
    const c = avg(curr.get(category) ?? []);
    return { category, previous: p, current: c, delta: diff(p, c) };
  });
  return {
    previous: { date: new Date(previous.createdAt), score: previous.score ?? null },
    current: { date: new Date(current.createdAt), score: current.score ?? null },
    delta: diff(previous.score ?? null, current.score ?? null),
    categories,
  };
}
