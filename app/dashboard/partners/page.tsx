'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Partner = { id: string; name: string; slug: string; kind: string; status: string; clientCount: number };
type Org = { id: string; name: string; plan?: string; partnerId?: string | null };

const KINDS = ['Expert-comptable', 'Infogérant', 'Courtier', 'Autre'];
const PLANS = [['aucun', 'Aucune offre'], ['essentiel', 'Essentiel'], ['pro', 'Pro'], ['rssi', 'RSSI externalisé']] as const;

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error ?? 'Opération impossible.');
  return payload;
}

/** Administration des partenaires revendeurs et des offres des clients (InfraCyb). */
export default function PartnersAdminPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: '', slug: '', kind: KINDS[0], contactEmail: '' });
  const [account, setAccount] = useState({ partnerId: '', email: '', name: '', password: '' });
  const [attach, setAttach] = useState({ partnerId: '', organizationId: '' });
  const [demo, setDemo] = useState({ clientEmail: '', clientPassword: '' });

  const load = useCallback(async () => {
    try {
      const [p, o] = await Promise.all([call('/api/admin/partners', 'GET'), call('/api/organizations', 'GET')]);
      setPartners(p);
      setOrgs(Array.isArray(o) ? o : []);
    } catch (e) { setFeedback(e instanceof Error ? e.message : 'Chargement impossible. Vérifiez que la migration du 20/12 est appliquée.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setFeedback(null);
    try { await fn(); setFeedback(ok); await load(); } catch (e) { setFeedback(e instanceof Error ? e.message : 'Erreur.'); }
  };

  return (
    <div className="container mx-auto max-w-5xl space-y-6 p-6">
      <header>
        <h1 className="text-3xl font-bold">Partenaires</h1>
        <p className="text-muted-foreground">Experts-comptables, infogérants et courtiers qui revendent StratCyber à leurs clients.</p>
      </header>
      {feedback && <p className="rounded-md border p-3 text-sm">{feedback}</p>}

      <Card>
        <CardHeader><CardTitle>Partenaires</CardTitle></CardHeader>
        <CardContent>
          {partners.length === 0 ? <p className="text-muted-foreground">Aucun partenaire.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left"><th className="py-2">Nom</th><th>Type</th><th>Clients</th><th>Statut</th><th /></tr></thead>
              <tbody>
                {partners.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="py-2 font-medium">{p.name} <span className="text-muted-foreground">({p.slug})</span></td>
                    <td>{p.kind}</td>
                    <td>{p.clientCount}</td>
                    <td><Badge variant={p.status === 'Actif' ? 'secondary' : 'destructive'}>{p.status}</Badge></td>
                    <td>
                      <Button size="sm" variant="ghost" onClick={() => run(() => call(`/api/admin/partners/${p.id}`, 'PATCH', { status: p.status === 'Actif' ? 'Suspendu' : 'Actif' }), 'Statut modifié.')}>
                        {p.status === 'Actif' ? 'Suspendre' : 'Réactiver'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Nouveau partenaire</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div><Label>Nom</Label><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
          <div><Label>Identifiant (ex. cabinet-durand)</Label><Input value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} /></div>
          <div>
            <Label>Type</Label>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
              {KINDS.map((k) => <option key={k}>{k}</option>)}
            </select>
          </div>
          <div><Label>E-mail de contact</Label><Input type="email" value={draft.contactEmail} onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })} /></div>
          <div className="sm:col-span-4">
            <Button disabled={!draft.name || !draft.slug} onClick={() => run(() => call('/api/admin/partners', 'POST', { ...draft, contactEmail: draft.contactEmail || null }), 'Partenaire créé.')}>Créer</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Compte d&apos;accès partenaire</CardTitle>
          <CardDescription>La double authentification lui sera demandée à la première connexion.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div>
            <Label>Partenaire</Label>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={account.partnerId} onChange={(e) => setAccount({ ...account, partnerId: e.target.value })}>
              <option value="">Choisir…</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div><Label>E-mail</Label><Input type="email" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} /></div>
          <div><Label>Nom</Label><Input value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} /></div>
          <div><Label>Mot de passe provisoire</Label><Input type="password" value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} /></div>
          <div className="sm:col-span-4">
            <Button disabled={!account.partnerId || !account.email || account.password.length < 12}
              onClick={() => run(() => call(`/api/admin/partners/${account.partnerId}/users`, 'POST', account), 'Compte partenaire créé.')}>Créer le compte</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Rattacher un client et fixer son offre</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <select className="h-9 rounded-md border bg-background px-2 text-sm" value={attach.organizationId} onChange={(e) => setAttach({ ...attach, organizationId: e.target.value })}>
              <option value="">Client…</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <select className="h-9 rounded-md border bg-background px-2 text-sm" value={attach.partnerId} onChange={(e) => setAttach({ ...attach, partnerId: e.target.value })}>
              <option value="">Partenaire…</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Button disabled={!attach.organizationId || !attach.partnerId}
              onClick={() => run(() => call(`/api/admin/partners/${attach.partnerId}/organizations`, 'POST', { organizationId: attach.organizationId }), 'Client rattaché.')}>Rattacher</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">Offre du client sélectionné :</span>
            {PLANS.map(([value, label]) => (
              <Button key={value} size="sm" variant="outline" disabled={!attach.organizationId}
                onClick={() => run(() => call(`/api/organizations/${attach.organizationId}/plan`, 'PATCH', { plan: value }), `Offre « ${label} » enregistrée.`)}>{label}</Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Client de démonstration</CardTitle>
          <CardDescription>Entreprise fictive complète (deux audits, plan d&apos;action, preuves, politiques, page de confiance) pour vos rendez-vous.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div><Label>E-mail du compte de démo (facultatif)</Label><Input type="email" value={demo.clientEmail} onChange={(e) => setDemo({ ...demo, clientEmail: e.target.value })} /></div>
          <div><Label>Mot de passe (12 caractères minimum)</Label><Input type="password" value={demo.clientPassword} onChange={(e) => setDemo({ ...demo, clientPassword: e.target.value })} /></div>
          <div className="flex items-end">
            <Button onClick={() => run(() => call('/api/admin/demo', 'POST', demo), 'Client de démonstration prêt (s’il existait déjà, rien n’a été modifié).')}>Créer la démo</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
