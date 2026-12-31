'use client';

import { use as usePromise, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { RESULTS, visitNotes, visitSteps, type VisitAnswer, type VisitAnswers } from '@/lib/audit/visit-grid';

type Draft = { short: boolean; answers: VisitAnswers; index: number };

/** Visite d'audit guidée : une vérification par écran, à utiliser sur place, au téléphone ou sur l'ordinateur. */
export default function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const key = `infracyb-visite:${id}`;
  const [name, setName] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [signed, setSigned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const sent = useRef(0); // notes déjà enregistrées : un nouvel essai ne les envoie pas deux fois
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    fetch(`/api/organizations/${id}`).then((r) => (r.ok ? r.json() : null)).then((o) => setName(o?.name ?? '')).catch(() => {});
    try {
      const d = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (d && typeof d.index === 'number' && d.answers && typeof d.answers === 'object') setDraft(d);
    } catch { /* pas de brouillon lisible */ }
  }, [id, key]);
  useEffect(() => {
    if (!draft || saved) return;
    try { localStorage.setItem(key, JSON.stringify(draft)); } catch { /* stockage indisponible */ }
  }, [draft, key, saved]);
  useEffect(() => { window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true }); }, [draft?.index, saved]);

  const back = <Link href={`/dashboard/organizations/${id}`} className="text-sm text-muted-foreground hover:underline">← {name || 'Dossier du client'}</Link>;
  const shell = (children: React.ReactNode) => <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">{back}{children}</div>;
  const title = 'text-2xl font-semibold leading-snug tracking-tight text-balance outline-none md:text-3xl md:leading-snug';

  if (saved) {
    return shell(
      <>
        <h1 ref={heading} tabIndex={-1} className={title}>C’est rangé dans les notes internes</h1>
        <p className="text-muted-foreground">Le client ne les voit jamais. Remplissez maintenant le questionnaire pendant que tout est frais : c’est lui qui donne la note et les priorités du rapport.</p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href={`/strategie?client=${id}`}>Remplir le questionnaire</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href={`/dashboard/organizations/${id}`}>Retour au dossier</Link></Button>
        </div>
      </>,
    );
  }

  if (!draft) {
    const begin = (short: boolean) => setDraft({ short, answers: {}, index: 0 });
    return shell(
      <>
        <h1 ref={heading} tabIndex={-1} className={title}>Visite d’audit</h1>
        <p className="text-muted-foreground">Une vérification par écran : la question à poser, ce qu’il faut regarder, la preuve à voir. Vous pouvez vous arrêter et reprendre sur cet appareil.</p>
        <label className="flex min-h-14 items-center gap-3 rounded-xl border-2 border-border bg-card px-4 text-sm font-medium">
          <input type="checkbox" checked={signed} onChange={(e) => setSigned(e.target.checked)} className="size-5" />
          La lettre de mission et l’autorisation d’accès sont signées
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {[{ short: true, t: 'Visite courte', d: 'Audit pilote, 2 heures' }, { short: false, t: 'Journée complète', d: 'Audit Flash ou Complet' }].map((o) => (
            <button key={o.t} type="button" disabled={!signed} onClick={() => begin(o.short)} className="flex min-h-24 flex-col justify-center gap-1 rounded-xl border-2 border-border bg-card px-5 text-left transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50">
              <span className="text-lg font-medium">{o.t}</span>
              <span className="text-sm text-muted-foreground">{o.d}, {visitSteps(o.short).length} vérifications</span>
            </button>
          ))}
        </div>
        {!signed && <p className="text-sm text-muted-foreground">Sans ces deux signatures, aucun accès aux systèmes du client.</p>}
      </>,
    );
  }

  const steps = visitSteps(draft.short);
  const total = steps.length;
  const index = Math.min(Math.max(0, draft.index), total);
  const go = (n: number) => setDraft({ ...draft, index: Math.min(total, Math.max(0, n)) });
  const done = steps.filter((s) => draft.answers[s.id]?.result).length;
  const bar = (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="font-medium">{index < total ? steps[index].domain : 'Fin de la visite'}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{index < total ? `${index + 1} sur ${total}` : `${done} sur ${total}`}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Avancement de la visite" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </div>
  );

  if (index === total) {
    const group = (label: string, f: (a: VisitAnswer) => boolean) => ({ label, rows: steps.filter((s) => f(draft.answers[s.id] ?? {})) });
    const groups = [
      group('Danger immédiat : prévenez le dirigeant aujourd’hui', (a) => !!a.urgent),
      group('Absent', (a) => a.result === 'absent' && !a.urgent),
      group('Dit, pas vu : demandez la preuve avant de partir', (a) => a.result === 'declare' && !a.urgent),
      group('Pas encore vérifié', (a) => !a.result && !a.urgent),
      group('Vu', (a) => a.result === 'prouve' && !a.urgent),
    ].filter((g) => g.rows.length);
    const save = async () => {
      setSaving(true); setError('');
      const notes = visitNotes(steps, draft.answers, new Date().toLocaleDateString('fr-FR'));
      try {
        while (sent.current < notes.length) {
          const r = await fetch(`/api/organizations/${id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: notes[sent.current] }) });
          if (!r.ok) throw new Error();
          sent.current += 1;
        }
        try { localStorage.removeItem(key); } catch { /* sans effet */ }
        setSaved(true);
      } catch {
        setError('Enregistrement impossible. Vos réponses sont gardées sur cet appareil : vérifiez la connexion et réessayez.');
      } finally { setSaving(false); }
    };
    return shell(
      <>
        {bar}
        <h1 ref={heading} tabIndex={-1} className={title}>Avant de partir : 15 minutes avec le dirigeant</h1>
        <p className="text-muted-foreground">Dites-lui ce qui rassure, puis ce qui inquiète, et fixez la date de présentation du rapport.</p>
        {groups.map((g) => (
          <section key={g.label} className="border-t border-border pt-4">
            <h2 className="font-medium">{g.label} ({g.rows.length})</h2>
            <ul className="mt-2 space-y-1">
              {g.rows.map((s) => (
                <li key={s.id}><button type="button" onClick={() => go(steps.findIndex((x) => x.id === s.id))} className="w-full py-1.5 text-left text-sm hover:underline">{s.check}{draft.answers[s.id]?.note && <span className="block text-muted-foreground">{draft.answers[s.id].note}</span>}</button></li>
              ))}
            </ul>
          </section>
        ))}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="button" size="lg" className="h-14 w-full text-base" disabled={saving || done === 0} onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer la visite'}</Button>
      </>,
    );
  }

  const s = steps[index];
  const a = draft.answers[s.id] ?? {};
  const set = (v: VisitAnswer) => setDraft({ ...draft, answers: { ...draft.answers, [s.id]: { ...a, ...v } } });
  return shell(
    <>
      {bar}
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Avec : {s.who}</p>
        <h1 ref={heading} tabIndex={-1} aria-live="polite" className={title}>« {s.ask} »</h1>
      </div>
      <dl className="space-y-3 rounded-xl bg-muted/60 p-4 text-sm">
        <div><dt className="text-muted-foreground">À vérifier vous-même</dt><dd className="font-medium">{s.check}</dd></div>
        <div><dt className="text-muted-foreground">Preuve à voir</dt><dd className="font-medium">{s.proof}</dd></div>
      </dl>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Résultat">
        {RESULTS.map((r) => {
          const on = a.result === r.value;
          return (
            <button key={r.value} type="button" aria-pressed={on} onClick={() => set({ result: r.value })} className={`flex min-h-20 items-center justify-between gap-2 rounded-xl border-2 px-4 text-left transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary/40'}`}>
              <span><span className="block text-lg font-medium">{r.label}</span><span className={`block text-xs ${on ? 'opacity-80' : 'text-muted-foreground'}`}>{r.hint}</span></span>
              {on && <Check className="h-5 w-5 shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>
      <Textarea rows={3} maxLength={600} value={a.note ?? ''} onChange={(e) => set({ note: e.target.value })} aria-label="Remarque" placeholder="Ce que j’ai vu : date, nombre, exception. Jamais de mot de passe." />
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={!!a.urgent} onChange={(e) => set({ urgent: e.target.checked, ...(e.target.checked && !a.result ? { result: 'absent' as const } : {}) })} className="size-5" />
        <TriangleAlert className="h-4 w-4 text-destructive" aria-hidden />Danger immédiat (compte piraté, sauvegarde perdue)
      </label>
      <div className="sticky bottom-0 flex items-center justify-between gap-3 bg-background py-3">
        <Button type="button" variant="ghost" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft className="mr-2 h-4 w-4" />Précédente</Button>
        <Button type="button" size="lg" variant={a.result ? 'default' : 'outline'} onClick={() => go(index + 1)}>{a.result ? 'Suivante' : 'Passer, à voir plus tard'}</Button>
      </div>
    </>,
  );
}
