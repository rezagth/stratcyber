'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CISO_TASK_CATEGORIES, CISO_TASK_PRIORITIES, CISO_TASK_STATUSES } from '@/lib/api/ciso-task-fields';

type Client = { id: string; name: string };
type Task = { id: string; organizationId: string; organization: Client; title: string; description: string|null; category: string; priority: string; status: string; owner: string|null; dueDate: string|null; createdAt: string };
const priorityRank: Record<string, number> = { Critique: 0, Haute: 1, Normale: 2, Basse: 3 };
const priorityTone: Record<string, 'destructive'|'warning'|'secondary'|'outline'> = { Critique: 'destructive', Haute: 'warning', Normale: 'secondary', Basse: 'outline' };

export default function MissionsPage() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [showDone, setShowDone] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string|null>(null);
  const [draft, setDraft] = useState({ organizationId: '', title: '', description: '', category: 'Mission RSSI', priority: 'Normale', owner: '', dueDate: '' });

  const load = useCallback(async () => {
    setLoading(true); setFeedback(null);
    try {
      const [clientResponse, taskResponse] = await Promise.all([fetch('/api/organizations'), fetch(`/api/ciso-tasks?includeDone=${showDone}`)]);
      if (clientResponse.status === 401 || taskResponse.status === 401) { router.push('/auth/login?callbackUrl=%2Fdashboard%2Fmissions'); return; }
      if (!clientResponse.ok || !taskResponse.ok) throw new Error('Chargement impossible. Vérifie que les migrations StratCyber sont appliquées.');
      const clientData = await clientResponse.json() as Client[];
      const taskData = await taskResponse.json() as Task[];
      setClients(clientData);
      setTasks(taskData);
      setDraft((d) => ({ ...d, organizationId: d.organizationId || clientData[0]?.id || '' }));
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Erreur de chargement.'); }
    finally { setLoading(false); }
  }, [router, showDone]);
  useEffect(() => { void load(); }, [load]);

  const orderedTasks = useMemo(() => [...tasks].filter((task) => showDone || !['Terminé', 'Annulé'].includes(task.status)).sort((a, b) => {
    const aLate = a.status !== 'Terminé' && a.dueDate && new Date(a.dueDate).getTime() < Date.now() ? 1 : 0;
    const bLate = b.status !== 'Terminé' && b.dueDate && new Date(b.dueDate).getTime() < Date.now() ? 1 : 0;
    return Number(bLate) - Number(aLate) || priorityRank[a.priority] - priorityRank[b.priority] || (a.dueDate ? new Date(a.dueDate).getTime() : Infinity) - (b.dueDate ? new Date(b.dueDate).getTime() : Infinity);
  }), [tasks, showDone]);
  const overdueCount = tasks.filter((task) => !['Terminé', 'Annulé'].includes(task.status) && task.dueDate && new Date(task.dueDate).getTime() < Date.now()).length;

  async function createTask() {
    if (!draft.organizationId || !draft.title.trim()) return;
    setSaving(true); setFeedback(null);
    try {
      const response = await fetch('/api/ciso-tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...draft, dueDate: draft.dueDate || null }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? 'Création impossible.');
      setDraft((d) => ({ ...d, title: '', description: '', owner: '', dueDate: '', priority: 'Normale' }));
      setShowForm(false); await load();
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Erreur.'); }
    finally { setSaving(false); }
  }

  async function updateTask(id: string, data: Record<string, unknown>) {
    setSaving(true); setFeedback(null);
    try {
      const response = await fetch(`/api/ciso-tasks/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? 'Mise à jour impossible.');
      await load();
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Erreur.'); }
    finally { setSaving(false); }
  }

  async function deleteTask(id: string) {
    setSaving(true);
    try {
      const response = await fetch(`/api/ciso-tasks/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Suppression impossible.');
      await load();
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Erreur.'); }
    finally { setSaving(false); }
  }

  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-muted-foreground">Travail interne multi-clients</p><h1 className="text-3xl font-semibold tracking-tight">Missions RSSI</h1><p className="mt-1 text-sm text-muted-foreground">Prépare tes livrables et relances; distingue ces tâches du plan de remédiation du client.</p></div><Button onClick={() => setShowForm((value) => !value)}><Plus className="mr-2 h-4 w-4"/>Nouvelle tâche</Button></div>
    {feedback && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">{feedback}</p>}
    <div className="grid gap-3 sm:grid-cols-3"><Metric icon={<Clock3 className="h-4 w-4"/>} label="À traiter" value={String(tasks.filter((task) => !['Terminé','Annulé'].includes(task.status)).length)}/><Metric icon={<AlertTriangle className="h-4 w-4"/>} label="En retard" value={String(overdueCount)}/><Metric icon={<CheckCircle2 className="h-4 w-4"/>} label="Clients suivis" value={String(new Set(tasks.filter((task) => !['Terminé','Annulé'].includes(task.status)).map((task) => task.organizationId)).size)}/></div>
    {showForm && <Card><CardHeader><CardTitle className="text-lg">Ajouter une tâche RSSI</CardTitle><CardDescription>Exemples : préparer un comité, faire une revue d’accès, rédiger une synthèse ou relancer un responsable.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><div><Label>Client</Label><Select value={draft.organizationId} onValueChange={(organizationId) => setDraft((d) => ({ ...d, organizationId }))}><SelectTrigger><SelectValue placeholder="Choisir un client"/></SelectTrigger><SelectContent>{clients.map((client) => <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>)}</SelectContent></Select></div><div><Label>Catégorie</Label><Select value={draft.category} onValueChange={(category) => setDraft((d) => ({ ...d, category }))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{CISO_TASK_CATEGORIES.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent></Select></div><div className="sm:col-span-2"><Label htmlFor="task-title">Tâche *</Label><Input id="task-title" maxLength={240} value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} placeholder="Ex. Préparer le comité sécurité du trimestre"/></div><div className="sm:col-span-2"><Label htmlFor="task-description">Contexte / résultat attendu</Label><Textarea id="task-description" rows={3} maxLength={4000} value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}/></div><div><Label>Priorité</Label><Select value={draft.priority} onValueChange={(priority) => setDraft((d) => ({ ...d, priority }))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{CISO_TASK_PRIORITIES.map((priority) => <SelectItem key={priority} value={priority}>{priority}</SelectItem>)}</SelectContent></Select></div><div><Label htmlFor="task-owner">Responsable</Label><Input id="task-owner" maxLength={160} value={draft.owner} onChange={(e) => setDraft((d) => ({ ...d, owner: e.target.value }))} placeholder="Toi ou contact client"/></div><div><Label htmlFor="task-due">Échéance</Label><Input id="task-due" type="date" value={draft.dueDate} onChange={(e) => setDraft((d) => ({ ...d, dueDate: e.target.value }))}/></div><div className="flex items-end gap-2"><Button disabled={saving || !draft.title.trim() || !draft.organizationId} onClick={createTask}>Enregistrer la tâche</Button><Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button></div></CardContent></Card>}
    <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><div><CardTitle className="text-lg">File de travail</CardTitle><CardDescription>Triée par retard, priorité et échéance.</CardDescription></div><Button size="sm" variant="outline" onClick={() => setShowDone((value) => !value)}>{showDone ? 'Masquer les tâches terminées' : 'Afficher les tâches terminées'}</Button></div></CardHeader><CardContent className="space-y-3">{loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : orderedTasks.length === 0 ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Aucune tâche dans cette vue. Ajoute une tâche pour préparer ou suivre une mission.</p> : orderedTasks.map((task) => { const late = !['Terminé','Annulé'].includes(task.status) && task.dueDate && new Date(task.dueDate).getTime() < Date.now(); return <div key={task.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-52 flex-1"><div className="mb-1 flex flex-wrap items-center gap-2"><Badge variant="outline">{task.organization.name}</Badge><Badge variant="secondary">{task.category}</Badge><Badge variant={priorityTone[task.priority] ?? 'outline'}>{task.priority}</Badge>{late && <Badge variant="destructive">En retard</Badge>}</div><p className="font-medium">{task.title}</p>{task.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>}<p className="mt-2 text-xs text-muted-foreground">{task.owner ? `Responsable : ${task.owner} · ` : ''}{task.dueDate ? `Échéance : ${new Date(task.dueDate).toLocaleDateString('fr-FR')}` : 'Sans échéance'}</p></div><div className="flex flex-wrap items-center gap-2"><Select value={task.status} onValueChange={(status) => void updateTask(task.id, { status })}><SelectTrigger className="w-36"><SelectValue/></SelectTrigger><SelectContent>{CISO_TASK_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select><Button asChild size="sm" variant="outline"><Link href={`/dashboard/organizations/${task.organizationId}`}>Dossier<ArrowRight className="ml-1 h-3.5 w-3.5"/></Link></Button><Button size="icon" variant="ghost" aria-label="Supprimer la tâche" disabled={saving} onClick={() => void deleteTask(task.id)}><Trash2 className="h-4 w-4 text-destructive"/></Button></div></div></div>; })}</CardContent></Card>
  </div>;
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <Card><CardContent className="flex items-center gap-3 p-4"><span className="rounded-md bg-primary/10 p-2 text-primary">{icon}</span><div><p className="text-2xl font-semibold">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div></CardContent></Card>;
}
