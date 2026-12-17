'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { latestReviewPerSystem } from '@/lib/access-reviews/overdue';

type Review = {
  id: string; systemName: string; identityProvider: string|null; owner: string|null;
  reviewDate: string; nextReviewDate: string|null;
  reviewedAccounts: number|null; privilegedAccounts: number|null; inactiveAccounts: number|null; mfaCoveragePercent: number|null;
  status: string; findings: string|null;
};
const STATUSES = ['À traiter', 'En cours', 'Terminé'];
const today = () => new Date().toISOString().slice(0, 10);
const inputDate = (value: string|null) => value ? new Date(value).toISOString().slice(0, 10) : '';
const toIso = (value: string) => value ? new Date(`${value}T12:00:00`).toISOString() : null;
const toCount = (value: string) => value === '' ? null : Number(value);
const emptyDraft = () => ({ systemName: '', identityProvider: '', owner: '', reviewDate: today(), nextReviewDate: '', reviewedAccounts: '', privilegedAccounts: '', inactiveAccounts: '', mfaCoveragePercent: '', status: 'À traiter', findings: '' });

export function AccessReviewsTab({ organizationId }: { organizationId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string|null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [edits, setEdits] = useState<Record<string, Partial<Review>>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/organizations/${organizationId}/access-reviews`);
      if (!response.ok) throw new Error('Impossible de charger les revues d’accès. Vérifie que la migration de base est appliquée.');
      setReviews(await response.json());
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Erreur de chargement.'); }
    finally { setLoading(false); }
  }, [organizationId]);
  useEffect(() => { void load(); }, [load]);

  async function send(url: string, method: 'POST'|'PATCH'|'DELETE', data?: Record<string, unknown>) {
    setSaving(true); setFeedback(null);
    try {
      const response = await fetch(url, { method, headers: data ? { 'Content-Type': 'application/json' } : undefined, body: data ? JSON.stringify(data) : undefined });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? 'La modification a échoué.');
      await load();
      return true;
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Erreur.'); return false; }
    finally { setSaving(false); }
  }

  async function create() {
    if (!draft.systemName.trim()) return;
    const data = {
      systemName: draft.systemName, identityProvider: draft.identityProvider || null, owner: draft.owner || null,
      reviewDate: toIso(draft.reviewDate), nextReviewDate: toIso(draft.nextReviewDate),
      reviewedAccounts: toCount(draft.reviewedAccounts), privilegedAccounts: toCount(draft.privilegedAccounts),
      inactiveAccounts: toCount(draft.inactiveAccounts), mfaCoveragePercent: toCount(draft.mfaCoveragePercent),
      status: draft.status, findings: draft.findings || null,
    };
    if (await send(`/api/organizations/${organizationId}/access-reviews`, 'POST', data)) setDraft(emptyDraft());
  }

  const edit = (id: string, patch: Partial<Review>) => setEdits((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  const current = new Set(latestReviewPerSystem(reviews.map((r) => ({ ...r, reviewDate: new Date(r.reviewDate), nextReviewDate: r.nextReviewDate ? new Date(r.nextReviewDate) : null }))).map((r) => r.id));
  const isOverdue = (review: Review) => current.has(review.id) && review.nextReviewDate !== null && new Date(review.nextReviewDate).getTime() < Date.now();

  return <div className="space-y-5">
    <div><h2 className="text-xl font-semibold">Revue des identités et des accès</h2><p className="text-sm text-muted-foreground">Revues périodiques des comptes et accès privilégiés des systèmes du client (messagerie, annuaire, cloud, applications métier). Les volumes sont saisis après la revue : aucune connexion automatique à l’annuaire du client.</p></div>
    {feedback && <p role="status" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">{feedback}</p>}
    {loading && <p className="text-sm text-muted-foreground">Chargement…</p>}

    <Card><CardHeader><CardTitle className="text-base">Revues enregistrées ({reviews.length})</CardTitle><CardDescription>Une ligne par revue réalisée. Pour renouveler une revue, ajoute-en une nouvelle pour le même système : seule la plus récente déclenche une alerte d’échéance.</CardDescription></CardHeader><CardContent className="space-y-4">
      {reviews.map((review) => { const d = { ...review, ...edits[review.id] }; const dirty = Object.keys(edits[review.id] ?? {}).length > 0; return <div key={review.id} className="rounded-lg border p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><KeyRound className="h-4 w-4 text-primary"/><p className="font-medium">{review.systemName}</p><Badge variant={review.status === 'Terminé' ? 'secondary' : 'outline'}>{review.status}</Badge>{isOverdue(review) && <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3"/>Revue à renouveler</Badge>}{(review.privilegedAccounts ?? 0) > 0 && (review.mfaCoveragePercent ?? 100) < 100 && <Badge variant="destructive">MFA incomplète</Badge>}</div><Button size="icon" variant="ghost" aria-label={`Supprimer la revue ${review.systemName}`} disabled={saving} onClick={() => void send(`/api/access-reviews/${review.id}`, 'DELETE')}><Trash2 className="h-4 w-4 text-destructive"/></Button></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Responsable" value={d.owner ?? ''} onChange={(v) => edit(review.id, { owner: v })}/>
          <Field label="Annuaire / fournisseur d’identité" value={d.identityProvider ?? ''} onChange={(v) => edit(review.id, { identityProvider: v })}/>
          <Field label="Date de la revue" type="date" value={inputDate(d.reviewDate)} onChange={(v) => v && edit(review.id, { reviewDate: toIso(v) as string })}/>
          <Field label="Prochaine revue" type="date" value={inputDate(d.nextReviewDate)} onChange={(v) => edit(review.id, { nextReviewDate: toIso(v) })}/>
          <Field label="Comptes revus" type="number" value={d.reviewedAccounts == null ? '' : String(d.reviewedAccounts)} onChange={(v) => edit(review.id, { reviewedAccounts: toCount(v) })}/>
          <Field label="Comptes privilégiés" type="number" value={d.privilegedAccounts == null ? '' : String(d.privilegedAccounts)} onChange={(v) => edit(review.id, { privilegedAccounts: toCount(v) })}/>
          <Field label="Comptes inactifs" type="number" value={d.inactiveAccounts == null ? '' : String(d.inactiveAccounts)} onChange={(v) => edit(review.id, { inactiveAccounts: toCount(v) })}/>
          <Field label="Couverture MFA (%)" type="number" max={100} value={d.mfaCoveragePercent == null ? '' : String(d.mfaCoveragePercent)} onChange={(v) => edit(review.id, { mfaCoveragePercent: toCount(v) })}/>
          <div><Label>Statut</Label><Select value={d.status} onValueChange={(v) => edit(review.id, { status: v })}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{STATUSES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
          <div className="sm:col-span-2 lg:col-span-3"><Label htmlFor={`findings-${review.id}`}>Constats et remédiations</Label><Textarea id={`findings-${review.id}`} rows={2} maxLength={4000} value={d.findings ?? ''} onChange={(e) => edit(review.id, { findings: e.target.value })}/></div>
        </div>
        <div className="mt-3 flex justify-end"><Button size="sm" disabled={saving || !dirty} onClick={async () => { if (await send(`/api/access-reviews/${review.id}`, 'PATCH', edits[review.id] as Record<string, unknown>)) setEdits((c) => { const next = { ...c }; delete next[review.id]; return next; }); }}>Enregistrer les changements</Button></div>
      </div>; })}
      {reviews.length === 0 && !loading && <p className="text-sm text-muted-foreground">Aucune revue enregistrée. Commence par les systèmes qui portent des comptes à privilèges.</p>}

      <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Label htmlFor="review-system">Système revu *</Label><Input id="review-system" value={draft.systemName} maxLength={200} onChange={(e) => setDraft((d) => ({ ...d, systemName: e.target.value }))} placeholder="Ex. Microsoft 365 / Entra ID"/></div>
        <Field label="Annuaire / fournisseur d’identité" value={draft.identityProvider} onChange={(v) => setDraft((d) => ({ ...d, identityProvider: v }))}/>
        <Field label="Responsable" value={draft.owner} onChange={(v) => setDraft((d) => ({ ...d, owner: v }))}/>
        <Field label="Date de la revue *" type="date" value={draft.reviewDate} onChange={(v) => setDraft((d) => ({ ...d, reviewDate: v }))}/>
        <Field label="Prochaine revue" type="date" value={draft.nextReviewDate} onChange={(v) => setDraft((d) => ({ ...d, nextReviewDate: v }))}/>
        <Field label="Comptes revus" type="number" value={draft.reviewedAccounts} onChange={(v) => setDraft((d) => ({ ...d, reviewedAccounts: v }))}/>
        <Field label="Comptes privilégiés" type="number" value={draft.privilegedAccounts} onChange={(v) => setDraft((d) => ({ ...d, privilegedAccounts: v }))}/>
        <Field label="Comptes inactifs" type="number" value={draft.inactiveAccounts} onChange={(v) => setDraft((d) => ({ ...d, inactiveAccounts: v }))}/>
        <Field label="Couverture MFA (%)" type="number" max={100} value={draft.mfaCoveragePercent} onChange={(v) => setDraft((d) => ({ ...d, mfaCoveragePercent: v }))}/>
        <div><Label>Statut</Label><Select value={draft.status} onValueChange={(v) => setDraft((d) => ({ ...d, status: v }))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{STATUSES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
        <div className="sm:col-span-2 lg:col-span-4"><Label htmlFor="review-findings">Constats et remédiations</Label><Textarea id="review-findings" rows={2} maxLength={4000} value={draft.findings} onChange={(e) => setDraft((d) => ({ ...d, findings: e.target.value }))}/></div>
        <div className="sm:col-span-2 lg:col-span-4"><Button onClick={create} disabled={saving || !draft.systemName.trim() || !draft.reviewDate}><Plus className="mr-2 h-4 w-4"/>Enregistrer la revue</Button></div>
      </div>
    </CardContent></Card>
    <p className="text-xs text-muted-foreground">Registre déclaratif tenu par le RSSI : il ne remplace ni l’inventaire IAM du client, ni la validation de la direction, et ne prouve pas à lui seul l’application des correctifs de comptes.</p>
  </div>;
}

function Field({ label, value, onChange, type = 'text', max }: { label: string; value: string; onChange: (value: string) => void; type?: string; max?: number }) {
  return <div><Label>{label}</Label><Input type={type} min={type === 'number' ? 0 : undefined} max={type === 'number' ? (max ?? 10000000) : undefined} step={type === 'number' ? 1 : undefined} value={value} onChange={(e) => onChange(e.target.value)}/></div>;
}
