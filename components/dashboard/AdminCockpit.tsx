'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardX, FileWarning, Plus, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/dashboard/DashboardOverview';
import { NewClientForm } from '@/components/dossier/new-client-form';
import { cn } from '@/lib/utils';

type Org = {
  id: string; name: string; sector: string | null; size: string | null;
  score: number | null; maturity: string | null; overdueActions: number; expiringEvidence: number;
  commercialStatus?: string | null; commercialOverdueDays?: number | null;
  serviceStatus: string; serviceCadenceDays: number; serviceLead: string | null;
  serviceReviewState: string; lastServiceReviewAt: string | null; nextServiceReviewAt: string | null; nextServiceMeetingTitle: string | null;
  activeAssets: number; criticalAssets: number; overdueContinuityExercises: number; overdueAccessReviews?: number;
};

const tone = (v: number) => (v < 40 ? 'var(--destructive)' : v < 70 ? 'var(--warning)' : 'var(--success)');
const cadenceLabel = (days: number) => days === 7 ? 'hebdomadaire' : days === 14 ? 'toutes les 2 semaines' : days === 30 ? 'mensuelle' : 'trimestrielle';

/** Accueil de l'admin : la santé de son portefeuille de clients, pas un score personnel. */
export function AdminCockpit() {
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetch('/api/organizations')
      .then(async (r) => { if (!r.ok) throw new Error('Chargement impossible.'); setOrgs(await r.json()); })
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
  if (!orgs) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  const scored = orgs.filter((o) => o.score !== null);
  const avg = scored.length ? Math.round(scored.reduce((s, o) => s + (o.score ?? 0), 0) / scored.length) : null;
  const overdue = orgs.reduce((s, o) => s + o.overdueActions, 0);
  const expiring = orgs.reduce((s, o) => s + o.expiringEvidence, 0);
  const noDiag = orgs.filter((o) => o.score === null).length;
  const activeServices = orgs.filter((o) => o.serviceStatus === 'Actif');
  const reviewsToPrepare = activeServices.filter((o) => ['En retard', 'À programmer', 'À préparer'].includes(o.serviceReviewState));
  const unpaid = (o: Org) => (o.commercialStatus === 'en_retard' ? 1 : 0);
  const needsServiceReview = (o: Org) => o.serviceStatus === 'Actif' && ['En retard', 'À programmer', 'À préparer'].includes(o.serviceReviewState);
  const needsContinuityExercise = (o: Org) => o.overdueContinuityExercises > 0;
  const needsAccessReview = (o: Org) => (o.overdueAccessReviews ?? 0) > 0;
  const urgent = orgs.filter((o) => o.overdueActions > 0 || o.expiringEvidence > 0 || unpaid(o) || needsServiceReview(o) || needsContinuityExercise(o) || needsAccessReview(o))
    .sort((a, b) => Number(needsServiceReview(b)) - Number(needsServiceReview(a)) || Number(needsContinuityExercise(b)) - Number(needsContinuityExercise(a)) || unpaid(b) - unpaid(a) || b.overdueActions + b.expiringEvidence - (a.overdueActions + a.expiringEvidence));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Vos clients</h1>
          <p className="mt-1 text-sm text-muted-foreground">Cadence des points RSSI, décisions et actions de chaque mission client.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link href="/dashboard/missions">File de travail</Link></Button>
          <Button variant="outline" asChild><Link href="/strategie">Nouvel audit</Link></Button>
          <Button onClick={() => setAdding((v) => !v)}><Plus className="h-4 w-4" />Nouveau client</Button>
        </div>
      </div>

      {adding && <div className="rounded-2xl border bg-card p-4 shadow-sm"><NewClientForm /></div>}

      {orgs.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-3 text-base font-semibold">Aucun client pour le moment</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Créez votre premier client : un guide pas à pas vous accompagne ensuite, du cadrage de la mission jusqu&apos;à l&apos;accès du client.</p>
          <Button className="mt-4" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Créer mon premier client</Button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl bg-gradient-to-br from-[oklch(0.3_0.1_266)] to-[oklch(0.22_0.07_270)] p-5 text-white shadow-md">
              <p className="flex items-center gap-2 text-sm text-white/70"><Users className="h-4 w-4" />Clients suivis</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight">{orgs.length}</p>
              <p className="mt-2 text-xs text-white/70">{avg !== null ? `Score moyen ${avg}/100` : 'Aucun diagnostic partagé'} · {activeServices.length} mission{activeServices.length !== 1 ? 's' : ''} RSSI active{activeServices.length !== 1 ? 's' : ''}</p>
            </div>
            <div className={cn('rounded-2xl border bg-gradient-to-br to-card p-5', overdue ? 'from-destructive/15' : 'from-success/15')}>
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><AlertTriangle className="h-4 w-4" />Actions en retard</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight" style={overdue ? { color: 'var(--destructive)' } : undefined}>{overdue}</p>
              <p className="mt-2 text-xs text-muted-foreground">tous les plans d&apos;action</p>
            </div>
            <div className={cn('rounded-2xl border bg-gradient-to-br to-card p-5', expiring ? 'from-warning/25' : 'from-success/15')}>
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><FileWarning className="h-4 w-4" />Preuves qui expirent</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight">{expiring}</p>
              <p className="mt-2 text-xs text-muted-foreground">sous 30 jours ou déjà expirées</p>
            </div>
            <div className="rounded-2xl border bg-gradient-to-br from-accent to-card p-5">
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><ClipboardX className="h-4 w-4" />Points RSSI à préparer</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight" style={reviewsToPrepare.length ? { color: 'var(--warning)' } : undefined}>{reviewsToPrepare.length}</p>
              <p className="mt-2 text-xs text-muted-foreground">{noDiag} client{noDiag !== 1 ? 's' : ''} sans diagnostic partagé</p>
            </div>
          </div>

          <Panel title="Priorités de mission" subtitle="Points RSSI, actions, preuves et paiements à traiter" icon={AlertTriangle}>
            {urgent.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" />Rien d&apos;urgent : aucune action en retard, aucune preuve qui expire.</p>
            ) : (
              <ul className="divide-y">
                {urgent.slice(0, 6).map((o) => (
                  <li key={o.id}>
                    <Link href={`/dashboard/organizations/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm hover:text-primary">
                      <span className="font-medium">{o.name}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {o.commercialStatus === 'en_retard' && <Badge variant="destructive">Paiement en retard{o.commercialOverdueDays ? ` (${o.commercialOverdueDays} j)` : ''}</Badge>}
                        {o.serviceStatus === 'Actif' && o.serviceReviewState === 'En retard' && <Badge variant="destructive">Point RSSI en retard</Badge>}
                        {o.serviceStatus === 'Actif' && o.serviceReviewState === 'À programmer' && <Badge variant="warning">Point RSSI à planifier</Badge>}
                        {o.serviceStatus === 'Actif' && o.serviceReviewState === 'À préparer' && <Badge variant="warning">Point RSSI à préparer</Badge>}
                        {o.overdueContinuityExercises > 0 && <Badge variant="destructive">{o.overdueContinuityExercises} exercice{o.overdueContinuityExercises > 1 ? 's' : ''} PCA/PRA en retard</Badge>}
                        {(o.overdueAccessReviews ?? 0) > 0 && <Badge variant="warning">{o.overdueAccessReviews} revue{(o.overdueAccessReviews ?? 0) > 1 ? 's' : ''} d’accès à renouveler</Badge>}
                        {o.serviceStatus === 'Actif' && o.nextServiceReviewAt && <span className="text-xs text-muted-foreground">{new Date(o.nextServiceReviewAt).toLocaleDateString('fr-FR')}</span>}
                        {o.overdueActions > 0 && <Badge variant="destructive">{o.overdueActions} action{o.overdueActions > 1 ? 's' : ''} en retard</Badge>}
                        {o.expiringEvidence > 0 && <Badge variant="warning">{o.expiringEvidence} preuve{o.expiringEvidence > 1 ? 's' : ''} à renouveler</Badge>}
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Portefeuille RSSI externalisé" subtitle="État de mission, cadence de suivi et diagnostic partagé" icon={ShieldCheck}
            action={<Button asChild variant="ghost" size="sm"><Link href="/dashboard/organizations">Gérer<ArrowRight className="h-3.5 w-3.5" /></Link></Button>}>
            <ul className="divide-y">
              {orgs.map((o) => (
                <li key={o.id}>
                  <Link href={`/dashboard/organizations/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 hover:text-primary sm:grid-cols-[1.4fr_1fr_auto]">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{o.name}</span>
                      <span className="block text-xs text-muted-foreground">{o.sector ?? '—'} · {o.size ?? '—'}</span>
                      <span className="block truncate text-xs text-muted-foreground">Mission {o.serviceStatus.toLowerCase()} · point {cadenceLabel(o.serviceCadenceDays)} · {o.activeAssets} actifs suivis{ o.criticalAssets ? `, dont ${o.criticalAssets} critique${o.criticalAssets > 1 ? 's' : ''}` : ''}{o.serviceLead ? ` · ${o.serviceLead}` : ''}</span>
                    </span>
                    <span className="hidden sm:block">
                      {o.score !== null ? (
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${o.score}%`, background: tone(o.score) }} /></span>
                          <span className="w-16 text-right text-xs tabular-nums"><strong>{Math.round(o.score)}</strong>/100</span>
                        </span>
                      ) : <span className="text-xs text-muted-foreground">Pas de diagnostic partagé</span>}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {o.overdueActions > 0 && <Badge variant="destructive">{o.overdueActions}</Badge>}
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}
