'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Subscription = {
  plan: string; label: string; trialActive: boolean; trialEndsAt: string | null;
  billing: { onlinePaymentAvailable: boolean; hasOnlineSubscription: boolean; managedByPartner: boolean };
};

const OFFERS = [
  { plan: 'essentiel', name: 'Essentiel', price: '99 € HT / mois', points: ['Audit en libre-service', 'Plan d’action suivi et relances', 'Politiques et registre des preuves', 'Dossier de sécurité à remettre'] },
  { plan: 'pro', name: 'Pro', price: '249 € HT / mois', points: ['Tout Essentiel', 'Pré-remplissage des questionnaires clients', 'Page de confiance publique', 'Scan externe'] },
];

/** Offre actuelle du client et souscription en ligne (Stripe). Le changement d'offre n'est appliqué qu'au retour signé de Stripe. */
export default function SubscriptionPage() {
  const [sub, setSub] = useState<Subscription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('paiement');
    if (p === 'ok') setNotice('Paiement reçu : votre offre sera active dans quelques instants (actualisez la page).');
    if (p === 'annule') setNotice('Paiement annulé : aucune somme n’a été prélevée.');
    fetch('/api/client/subscription').then((r) => (r.ok ? r.json() : null)).then(setSub).catch(() => setError('Chargement impossible.'));
  }, []);

  async function go(url: string, body?: unknown) {
    setError(null);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || typeof payload.url !== 'string') { setError(payload.error ?? 'Opération impossible.'); return; }
    window.location.assign(payload.url);
  }

  return (
    <div className="container mx-auto max-w-4xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Mon abonnement</h1>
      {notice && <p role="status" className="rounded-md border p-3 text-sm">{notice}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {sub && (
        <Card>
          <CardHeader>
            <CardTitle>Offre actuelle : {sub.label}</CardTitle>
            {sub.trialActive && sub.trialEndsAt && (
              <CardDescription>Essai gratuit jusqu’au {new Date(sub.trialEndsAt).toLocaleDateString('fr-FR')}.</CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {sub.billing.managedByPartner && <p className="text-sm">Votre abonnement est géré par votre conseiller (expert-comptable ou prestataire).</p>}
            {sub.billing.hasOnlineSubscription && (
              <Button variant="outline" onClick={() => go('/api/client/billing/portal')}>Factures, carte bancaire et résiliation</Button>
            )}
          </CardContent>
        </Card>
      )}
      {sub && sub.billing.onlinePaymentAvailable && !sub.billing.hasOnlineSubscription && (
        <div className="grid gap-4 sm:grid-cols-2">
          {OFFERS.map((o) => (
            <Card key={o.plan}>
              <CardHeader><CardTitle>{o.name}</CardTitle><CardDescription>{o.price}, sans engagement</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                <ul className="list-disc space-y-1 pl-5 text-sm">{o.points.map((p) => <li key={p}>{p}</li>)}</ul>
                <Button onClick={() => go('/api/client/billing/checkout', { plan: o.plan })}>Choisir {o.name}</Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {sub && !sub.billing.onlinePaymentAvailable && !sub.billing.managedByPartner && !sub.billing.hasOnlineSubscription && (
        <p className="text-sm text-muted-foreground">Pour souscrire, écrivez à <a className="underline" href="mailto:contact@infracyb.fr">contact@infracyb.fr</a>.</p>
      )}
    </div>
  );
}
