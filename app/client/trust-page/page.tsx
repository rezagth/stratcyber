'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Settings = { trustPagePublished: boolean; trustPageSlug: string | null; trustPageIntro: string | null; available: boolean };

/** Le client publie une page qui montre ses mesures de sécurité à ses clients, prospects et assureurs. */
export default function ClientTrustPageSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [intro, setIntro] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/client/trust-page')
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Settings | null) => { setSettings(s); setIntro(s?.trustPageIntro ?? ''); })
      .catch(() => setFeedback('Chargement impossible.'));
  }, []);

  async function save(body: Record<string, unknown>) {
    setFeedback(null);
    const res = await fetch('/api/client/trust-page', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) { setFeedback(payload.error ?? 'Enregistrement impossible.'); return; }
    setSettings(payload);
    setFeedback('Enregistré.');
  }

  const url = settings?.trustPageSlug ? `/confiance/${settings.trustPageSlug}` : null;

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Page de confiance</h1>
      <Card>
        <CardHeader>
          <CardTitle>Montrer votre sécurité à vos clients</CardTitle>
          <CardDescription>
            La page publie seulement des chiffres globaux (part des mesures conformes, référentiels suivis), les titres de vos
            politiques validées et la date de votre dernier audit. Jamais vos constats, vos preuves ni vos risques.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {settings && !settings.available && (
            <p className="rounded-md border p-3 text-sm">La page de confiance est incluse dans les offres Pro et RSSI externalisé.</p>
          )}
          <div className="space-y-2">
            <Label htmlFor="intro">Texte d&apos;introduction (facultatif)</Label>
            <Textarea id="intro" rows={4} maxLength={1500} value={intro} onChange={(e) => setIntro(e.target.value)} />
            <Button variant="outline" onClick={() => save({ intro })}>Enregistrer le texte</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {settings?.trustPagePublished ? (
              <Button variant="destructive" onClick={() => save({ published: false })}>Retirer la page</Button>
            ) : (
              <Button onClick={() => save({ published: true })} disabled={!settings?.available}>Publier la page</Button>
            )}
            {settings?.trustPagePublished && url && <Link className="text-sm underline" href={url} target="_blank">Voir la page publique</Link>}
          </div>
          {feedback && <p className="text-sm">{feedback}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
