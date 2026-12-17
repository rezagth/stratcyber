'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Building2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Asset = { id: string; name: string; assetType: string; environment: string|null; criticality: string; owner: string|null; provider: string|null; dataClassification: string|null; internetExposed: boolean; status: string; lastReviewedAt: string|null; notes: string|null };
type CriticalService = { id: string; name: string; owner: string|null; criticality: string; rtoHours: number|null; rpoHours: number|null; dependencies: string|null; recoveryProcedure: string|null; lastExerciseAt: string|null; nextExerciseAt: string|null; exerciseResult: string|null; status: string };
const CRITICALITIES = ['Faible', 'Moyenne', 'Haute', 'Critique'];
const ASSET_TYPES = ['Application', 'Infrastructure', 'Cloud', 'Poste', 'Réseau', 'Données', 'Service externalisé', 'Autre'];
const inputDate = (value: string|null) => value ? new Date(value).toISOString().slice(0, 10) : '';
const overdue = (value: string|null) => value ? new Date(value).getTime() < Date.now() : false;

export function ResilienceTab({ organizationId }: { organizationId: string }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [services, setServices] = useState<CriticalService[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string|null>(null);
  const [assetDraft, setAssetDraft] = useState({ name: '', assetType: 'Application', criticality: 'Moyenne', owner: '', provider: '', environment: '', dataClassification: '', internetExposed: false });
  const [serviceDraft, setServiceDraft] = useState({ name: '', owner: '', criticality: 'Moyenne', rtoHours: '', rpoHours: '', dependencies: '', recoveryProcedure: '' });
  const [serviceEdits, setServiceEdits] = useState<Record<string, Partial<CriticalService>>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [assetResponse, serviceResponse] = await Promise.all([
        fetch(`/api/organizations/${organizationId}/assets`),
        fetch(`/api/organizations/${organizationId}/critical-services`),
      ]);
      if (!assetResponse.ok || !serviceResponse.ok) throw new Error('Impossible de charger la cartographie et le plan de continuité. Vérifie que la migration de base est appliquée.');
      setAssets(await assetResponse.json());
      setServices(await serviceResponse.json());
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

  async function createAsset() {
    if (!assetDraft.name.trim()) return;
    if (await send(`/api/organizations/${organizationId}/assets`, 'POST', assetDraft)) setAssetDraft({ name: '', assetType: 'Application', criticality: 'Moyenne', owner: '', provider: '', environment: '', dataClassification: '', internetExposed: false });
  }
  async function createService() {
    if (!serviceDraft.name.trim()) return;
    const data = { ...serviceDraft, rtoHours: serviceDraft.rtoHours ? Number(serviceDraft.rtoHours) : null, rpoHours: serviceDraft.rpoHours ? Number(serviceDraft.rpoHours) : null };
    if (await send(`/api/organizations/${organizationId}/critical-services`, 'POST', data)) setServiceDraft({ name: '', owner: '', criticality: 'Moyenne', rtoHours: '', rpoHours: '', dependencies: '', recoveryProcedure: '' });
  }

  return <div className="space-y-5">
    <div><h2 className="text-xl font-semibold">Cartographie et résilience</h2><p className="text-sm text-muted-foreground">Inventaire déclaré des actifs, services métier critiques, objectifs de reprise et exercices. À confirmer avec le client.</p></div>
    {feedback && <p role="status" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">{feedback}</p>}
    {loading && <p className="text-sm text-muted-foreground">Chargement…</p>}

    <Card><CardHeader><CardTitle className="text-base">Actifs du système d’information ({assets.length})</CardTitle><CardDescription>Applications, infrastructure, données, postes et prestataires critiques.</CardDescription></CardHeader><CardContent className="space-y-4">
      {assets.length > 0 && <div className="space-y-2">{assets.map((asset) => <div key={asset.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-48 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{asset.name}</p><Badge variant={asset.criticality === 'Critique' || asset.criticality === 'Haute' ? 'destructive' : 'outline'}>{asset.criticality}</Badge><Badge variant="secondary">{asset.assetType}</Badge>{asset.internetExposed && <Badge variant="warning">Exposé à Internet</Badge>}</div><p className="mt-1 text-xs text-muted-foreground">{[asset.environment, asset.owner && `Responsable : ${asset.owner}`, asset.provider && `Prestataire : ${asset.provider}`, asset.dataClassification && `Données : ${asset.dataClassification}`].filter(Boolean).join(' · ') || 'Informations complémentaires à renseigner'}</p><p className="mt-1 text-xs text-muted-foreground">Dernière revue : {asset.lastReviewedAt ? new Date(asset.lastReviewedAt).toLocaleDateString('fr-FR') : 'jamais'}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" disabled={saving} onClick={() => void send(`/api/organization-assets/${asset.id}`, 'PATCH', { lastReviewedAt: new Date().toISOString(), status: asset.status === 'En projet' ? 'En projet' : 'Actif' })}><RotateCcw className="mr-1 h-3.5 w-3.5"/>Marquer revu</Button><Button size="icon" variant="ghost" aria-label={`Supprimer ${asset.name}`} disabled={saving} onClick={() => void send(`/api/organization-assets/${asset.id}`, 'DELETE')}><Trash2 className="h-4 w-4 text-destructive"/></Button></div></div></div>)}</div>}
      <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4"><div><Label htmlFor="asset-name">Nom de l’actif *</Label><Input id="asset-name" value={assetDraft.name} maxLength={200} onChange={(e) => setAssetDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Ex. Microsoft 365"/></div><div><Label>Type</Label><Select value={assetDraft.assetType} onValueChange={(v) => setAssetDraft((d) => ({ ...d, assetType: v }))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{ASSET_TYPES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div><div><Label>Criticité</Label><Select value={assetDraft.criticality} onValueChange={(v) => setAssetDraft((d) => ({ ...d, criticality: v }))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{CRITICALITIES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div><div><Label htmlFor="asset-owner">Responsable</Label><Input id="asset-owner" value={assetDraft.owner} maxLength={160} onChange={(e) => setAssetDraft((d) => ({ ...d, owner: e.target.value }))}/></div><div><Label htmlFor="asset-provider">Hébergeur / prestataire</Label><Input id="asset-provider" value={assetDraft.provider} maxLength={200} onChange={(e) => setAssetDraft((d) => ({ ...d, provider: e.target.value }))}/></div><div><Label htmlFor="asset-environment">Environnement</Label><Input id="asset-environment" value={assetDraft.environment} maxLength={120} onChange={(e) => setAssetDraft((d) => ({ ...d, environment: e.target.value }))} placeholder="Production, SaaS…"/></div><div><Label htmlFor="asset-classification">Classification des données</Label><Input id="asset-classification" value={assetDraft.dataClassification} maxLength={120} onChange={(e) => setAssetDraft((d) => ({ ...d, dataClassification: e.target.value }))}/></div><label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={assetDraft.internetExposed} onChange={(e) => setAssetDraft((d) => ({ ...d, internetExposed: e.target.checked }))} className="h-4 w-4"/>Accessible depuis Internet</label><div className="sm:col-span-2 lg:col-span-4"><Button onClick={createAsset} disabled={saving || !assetDraft.name.trim()}><Plus className="mr-2 h-4 w-4"/>Ajouter un actif</Button></div></div>
      {assets.length === 0 && !loading && <p className="text-sm text-muted-foreground">Aucun actif cartographié. Ajoute les services et systèmes critiques avec le client.</p>}
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="text-base">Services métier et continuité ({services.length})</CardTitle><CardDescription>Documenter l’impact d’une interruption, les objectifs RTO/RPO et les exercices de reprise. Les objectifs sont décidés par le client.</CardDescription></CardHeader><CardContent className="space-y-4">
      {services.map((service) => { const draft = { ...service, ...serviceEdits[service.id] }; return <div key={service.id} className="rounded-lg border p-3"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary"/><p className="font-medium">{service.name}</p><Badge variant={service.criticality === 'Critique' || service.criticality === 'Haute' ? 'destructive' : 'outline'}>{service.criticality}</Badge>{overdue(service.nextExerciseAt) && <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3"/>Exercice à prévoir</Badge>}</div><Button size="icon" variant="ghost" aria-label={`Supprimer ${service.name}`} disabled={saving} onClick={() => void send(`/api/critical-business-services/${service.id}`, 'DELETE')}><Trash2 className="h-4 w-4 text-destructive"/></Button></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="Responsable" value={draft.owner ?? ''} onChange={(v) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], owner: v } }))}/><Field label="RTO (heures)" type="number" value={draft.rtoHours == null ? '' : String(draft.rtoHours)} onChange={(v) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], rtoHours: v === '' ? null : Number(v) } }))}/><Field label="RPO (heures)" type="number" value={draft.rpoHours == null ? '' : String(draft.rpoHours)} onChange={(v) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], rpoHours: v === '' ? null : Number(v) } }))}/><Field label="Dernier exercice" type="date" value={inputDate(draft.lastExerciseAt ?? null)} onChange={(v) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], lastExerciseAt: v ? new Date(`${v}T12:00:00`).toISOString() : null } }))}/><Field label="Prochain exercice" type="date" value={inputDate(draft.nextExerciseAt ?? null)} onChange={(v) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], nextExerciseAt: v ? new Date(`${v}T12:00:00`).toISOString() : null } }))}/><div className="sm:col-span-2"><Label htmlFor={`dependencies-${service.id}`}>Dépendances</Label><Textarea id={`dependencies-${service.id}`} rows={2} value={draft.dependencies ?? ''} onChange={(e) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], dependencies: e.target.value } }))}/></div><div className="sm:col-span-2"><Label htmlFor={`procedure-${service.id}`}>Procédure de reprise / référence</Label><Textarea id={`procedure-${service.id}`} rows={2} value={draft.recoveryProcedure ?? ''} onChange={(e) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], recoveryProcedure: e.target.value } }))}/></div><div className="sm:col-span-2"><Label htmlFor={`result-${service.id}`}>Résultat du dernier exercice</Label><Textarea id={`result-${service.id}`} rows={2} value={draft.exerciseResult ?? ''} onChange={(e) => setServiceEdits((d) => ({ ...d, [service.id]: { ...d[service.id], exerciseResult: e.target.value } }))}/></div></div><div className="mt-3 flex justify-end"><Button size="sm" disabled={saving || !serviceEdits[service.id] || Object.keys(serviceEdits[service.id] ?? {}).length === 0} onClick={async () => { const edits = serviceEdits[service.id]; if (await send(`/api/critical-business-services/${service.id}`, 'PATCH', edits as Record<string, unknown>)) setServiceEdits((d) => { const next = { ...d }; delete next[service.id]; return next; }); }}>Enregistrer les changements</Button></div></div>; })}
      <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2"><div><Label htmlFor="service-name">Service métier critique *</Label><Input id="service-name" value={serviceDraft.name} maxLength={200} onChange={(e) => setServiceDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Ex. Facturation et paiement"/></div><div><Label htmlFor="service-owner">Responsable métier</Label><Input id="service-owner" value={serviceDraft.owner} maxLength={160} onChange={(e) => setServiceDraft((d) => ({ ...d, owner: e.target.value }))}/></div><div><Label>Criticité</Label><Select value={serviceDraft.criticality} onValueChange={(v) => setServiceDraft((d) => ({ ...d, criticality: v }))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{CRITICALITIES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div><div className="grid grid-cols-2 gap-3"><div><Label htmlFor="service-rto">RTO (heures)</Label><Input id="service-rto" type="number" min={0} max={8760} step={1} value={serviceDraft.rtoHours} onChange={(e) => setServiceDraft((d) => ({ ...d, rtoHours: e.target.value }))}/></div><div><Label htmlFor="service-rpo">RPO (heures)</Label><Input id="service-rpo" type="number" min={0} max={8760} step={1} value={serviceDraft.rpoHours} onChange={(e) => setServiceDraft((d) => ({ ...d, rpoHours: e.target.value }))}/></div></div><div><Label htmlFor="service-dependencies">Dépendances clés</Label><Textarea id="service-dependencies" rows={2} value={serviceDraft.dependencies} onChange={(e) => setServiceDraft((d) => ({ ...d, dependencies: e.target.value }))}/></div><div><Label htmlFor="service-recovery">Procédure / référence de reprise</Label><Textarea id="service-recovery" rows={2} value={serviceDraft.recoveryProcedure} onChange={(e) => setServiceDraft((d) => ({ ...d, recoveryProcedure: e.target.value }))}/></div><div className="sm:col-span-2"><Button onClick={createService} disabled={saving || !serviceDraft.name.trim()}><Plus className="mr-2 h-4 w-4"/>Ajouter un service critique</Button></div></div>
      {services.length === 0 && !loading && <p className="text-sm text-muted-foreground">Aucun service métier critique défini. Réalise une analyse d’impact avec le client.</p>}
    </CardContent></Card>
    <p className="text-xs text-muted-foreground">Cette cartographie est saisie et validée humainement. Elle ne découvre pas automatiquement les actifs et ne certifie pas la capacité de reprise.</p>
  </div>;
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <div><Label>{label}</Label><Input type={type} min={type === 'number' ? 0 : undefined} max={type === 'number' ? 8760 : undefined} step={type === 'number' ? 1 : undefined} value={value} onChange={(e) => onChange(e.target.value)}/></div>;
}
