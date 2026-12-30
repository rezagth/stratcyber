'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Summary = {
  latestScore: number | null; latestAuditAt: string | null;
  actions: { total: number; done: number; open: number; overdue: number };
  controls: { total: number; compliant: number }; validatedPolicies: number;
};
type Client = { id: string; name: string; sector: string | null; headcount: number | null; plan: string; summary: Summary | null };
type Me = { name: string; brandName: string; primaryColor: string | null; billing: { activeClients: number; estimatedMonthlyEurHt: number; minimumClients: number; pricePerClientEurHt: number } };

const PLAN_LABEL: Record<string, string> = { aucun: 'Aucune offre', essentiel: 'Essentiel', pro: 'Pro', rssi: 'RSSI externalisé' };

async function send(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error ?? 'Opération impossible.');
  return payload;
}

/** Espace partenaire : ses clients, leurs indicateurs, la création d'un client et l'invitation de ses utilisateurs. */
export default function PartnerHomePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: '', sector: '', headcount: '', plan: 'essentiel' });
  const [invite, setInvite] = useState<{ organizationId: string; email: string; name: string; password: string } | null>(null);

  const load = useCallback(async () => {
    setFeedback(null);
    const [meRes, listRes] = await Promise.all([fetch('/api/partner/me'), fetch('/api/partner/organizations')]);
    if (!meRes.ok || !listRes.ok) { setFeedback('Accès impossible : compte partenaire inactif ou double authentification à activer.'); return; }
    setMe(await meRes.json());
    setClients(await listRes.json());
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function createClient() {
    try {
      await send('/api/partner/organizations', {
        name: draft.name, sector: draft.sector || undefined, plan: draft.plan,
        headcount: draft.headcount ? Number(draft.headcount) : undefined,
      });
      setDraft({ name: '', sector: '', headcount: '', plan: 'essentiel' });
      await load();
    } catch (e) { setFeedback(e instanceof Error ? e.message : 'Erreur.'); }
  }

  async function inviteUser() {
    if (!invite) return;
    try {
      await send(`/api/partner/organizations/${invite.organizationId}/users`, { email: invite.email, name: invite.name, password: invite.password });
      setFeedback(`Compte créé pour ${invite.email}. Transmettez le mot de passe provisoire par un autre canal que l'e-mail.`);
      setInvite(null);
    } catch (e) { setFeedback(e instanceof Error ? e.message : 'Erreur.'); }
  }

  return (
    <div className="container mx-auto max-w-5xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold" style={me?.primaryColor ? { color: me.primaryColor } : undefined}>{me?.brandName ?? 'Espace partenaire'}</h1>
        <p className="text-muted-foreground">Vos clients suivis avec StratCyber et leurs indicateurs de sécurité.</p>
      </header>

      {feedback && <p className="rounded-md border p-3 text-sm">{feedback}</p>}

      {me && (
        <Card>
          <CardHeader>
            <CardTitle>Abonnement partenaire</CardTitle>
            <CardDescription>
              {me.billing.pricePerClientEurHt} € HT par client actif et par mois, {me.billing.minimumClients} clients minimum.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p>{me.billing.activeClients} client(s) actif(s) · estimation : <strong>{me.billing.estimatedMonthlyEurHt} € HT par mois</strong></p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Mes clients</CardTitle></CardHeader>
        <CardContent>
          {clients.length === 0 ? (
            <p className="text-muted-foreground">Aucun client pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">Client</th><th>Offre</th><th>Dernier audit</th><th>Actions en retard</th><th>Contrôles conformes</th><th>Politiques validées</th><th />
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id} className="border-b">
                      <td className="py-2 font-medium">{c.name}</td>
                      <td><Badge variant="outline">{PLAN_LABEL[c.plan] ?? c.plan}</Badge></td>
                      <td>{c.summary?.latestScore != null ? `${Math.round(c.summary.latestScore)} / 100` : '—'}</td>
                      <td>{c.summary ? (c.summary.actions.overdue > 0 ? <Badge variant="destructive">{c.summary.actions.overdue}</Badge> : '0') : '—'}</td>
                      <td>{c.summary && c.summary.controls.total ? `${c.summary.controls.compliant} / ${c.summary.controls.total}` : '—'}</td>
                      <td>{c.summary?.validatedPolicies ?? 0}</td>
                      <td>
                        <Button size="sm" variant="ghost" onClick={() => setInvite({ organizationId: c.id, email: '', name: '', password: '' })}>
                          <UserPlus className="mr-1 h-4 w-4" />Inviter
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {invite && (
        <Card>
          <CardHeader>
            <CardTitle>Inviter un utilisateur chez {clients.find((c) => c.id === invite.organizationId)?.name}</CardTitle>
            <CardDescription>Le compte donne accès à l&apos;espace client de cette entreprise seulement.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div><Label>E-mail</Label><Input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></div>
            <div><Label>Nom</Label><Input value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></div>
            <div><Label>Mot de passe provisoire (12 caractères minimum)</Label><Input type="password" value={invite.password} onChange={(e) => setInvite({ ...invite, password: e.target.value })} /></div>
            <div className="flex gap-2 sm:col-span-3">
              <Button onClick={inviteUser} disabled={!invite.email || invite.password.length < 12}>Créer le compte</Button>
              <Button variant="ghost" onClick={() => setInvite(null)}>Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Ajouter un client</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2"><Label>Raison sociale</Label><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
          <div><Label>Secteur</Label><Input value={draft.sector} onChange={(e) => setDraft({ ...draft, sector: e.target.value })} /></div>
          <div><Label>Effectif</Label><Input type="number" min={0} value={draft.headcount} onChange={(e) => setDraft({ ...draft, headcount: e.target.value })} /></div>
          <div>
            <Label>Offre</Label>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={draft.plan} onChange={(e) => setDraft({ ...draft, plan: e.target.value })}>
              <option value="essentiel">Essentiel</option>
              <option value="pro">Pro</option>
            </select>
          </div>
          <div className="flex items-end sm:col-span-3">
            <Button onClick={createClient} disabled={!draft.name.trim()}><Plus className="mr-1 h-4 w-4" />Ajouter</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
