'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ImprovedAuditForm from '@/components/audit/ImprovedAuditForm';
import { Card, CardContent } from '@/components/ui/card';

type Subscription = { features: string[]; trialActive: boolean; trialEndsAt: string | null };

/** Audit de cybersécurité fait par le client lui-même ; son plan d'action est créé à l'enregistrement. */
export default function ClientSelfAuditPage() {
  const [subscription, setSubscription] = useState<Subscription | null | 'error'>(null);

  useEffect(() => {
    fetch('/api/client/subscription')
      .then((r) => (r.ok ? r.json() : 'error'))
      .then(setSubscription)
      .catch(() => setSubscription('error'));
  }, []);

  if (subscription === null) return <p className="p-6 text-muted-foreground">Chargement…</p>;
  const allowed = subscription !== 'error' && subscription.features.includes('self_audit');

  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-bold">Évaluer ma cybersécurité</h1>
        <p className="text-muted-foreground">
          Une vingtaine de minutes. À la fin, vous obtenez votre score et un plan d&apos;action priorisé dans votre espace.
        </p>
        {subscription !== 'error' && subscription.trialActive && subscription.trialEndsAt && (
          <p className="text-sm text-muted-foreground">
            Essai gratuit jusqu&apos;au {new Date(subscription.trialEndsAt).toLocaleDateString('fr-FR')}.
          </p>
        )}
      </header>
      {allowed ? (
        <ImprovedAuditForm selfService />
      ) : (
        <Card>
          <CardContent className="space-y-2 pt-6">
            <p>L&apos;audit en libre-service est inclus dans les offres Essentiel, Pro et RSSI externalisé.</p>
            <p className="text-sm text-muted-foreground">
              Pour activer une offre, écrivez à <Link className="underline" href="mailto:contact@infracyb.fr">contact@infracyb.fr</Link>.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
