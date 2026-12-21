'use client';

import { useEffect, useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';

type Comparison = {
  previous: { date: string; score: number | null };
  current: { date: string; score: number | null };
  delta: number | null;
  categories: { category: string; previous: number | null; current: number | null; delta: number | null }[];
};

const fmt = (d: string) => new Date(d).toLocaleDateString('fr-FR');
const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;

/** Évolution entre les deux derniers audits partagés ; rien tant qu'il n'y en a pas deux. */
export function AuditProgress() {
  const [data, setData] = useState<Comparison | null>(null);
  useEffect(() => {
    fetch('/api/client/audits/compare').then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => setData(null));
  }, []);
  if (!data) return null;
  const up = (data.delta ?? 0) >= 0;
  const moved = data.categories.filter((c) => c.delta !== null && c.delta !== 0).sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0)).slice(0, 5);
  return (
    <section className="rounded-lg border p-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        {up ? <TrendingUp className="h-5 w-5" aria-hidden /> : <TrendingDown className="h-5 w-5" aria-hidden />}
        Votre progression
      </h2>
      <p className="mt-1 text-sm">
        Score {data.previous.score != null ? Math.round(data.previous.score) : '—'} le {fmt(data.previous.date)} →{' '}
        <strong>{data.current.score != null ? Math.round(data.current.score) : '—'}</strong> le {fmt(data.current.date)}
        {data.delta != null && <> ({signed(Math.round(data.delta))} points)</>}
      </p>
      {moved.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {moved.map((c) => (
            <li key={c.category}>{c.category} : {signed(c.delta as number)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
