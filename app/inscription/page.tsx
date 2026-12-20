'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Inscription en libre-service : création de l'espace de l'entreprise et essai gratuit de 14 jours. */
export default function SignupPage() {
  const [form, setForm] = useState({ companyName: '', name: '', email: '', password: '', website: '' });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error' | 'closed'; message?: string }>({ kind: 'idle' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: 'busy' });
    const res = await fetch('/api/public/signup', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, acceptTerms }),
    }).catch(() => null);
    if (!res) return setState({ kind: 'error', message: 'Connexion impossible. Réessayez.' });
    const payload = await res.json().catch(() => ({}));
    if (res.status === 404) return setState({ kind: 'closed' });
    if (!res.ok) return setState({ kind: 'error', message: payload.error ?? 'Inscription impossible.' });
    setState({ kind: 'done', message: payload.message });
  }

  if (state.kind === 'closed') {
    return (
      <div className="container mx-auto max-w-md p-6">
        <Card><CardContent className="space-y-2 pt-6">
          <p>Les inscriptions en ligne ne sont pas encore ouvertes.</p>
          <p className="text-sm text-muted-foreground">Écrivez à <a className="underline" href="mailto:contact@infracyb.fr">contact@infracyb.fr</a> pour ouvrir votre espace.</p>
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-md p-6">
      <Card>
        <CardHeader>
          <CardTitle>Créer l&apos;espace sécurité de votre entreprise</CardTitle>
          <CardDescription>Essai gratuit de 14 jours, sans carte bancaire : audit en ligne, plan d&apos;action et dossier de preuves.</CardDescription>
        </CardHeader>
        <CardContent>
          {state.kind === 'done' ? (
            <div className="space-y-2">
              <p>{state.message}</p>
              <p className="text-sm text-muted-foreground">Ouvrez le lien reçu (valable 48 heures), puis connectez-vous.</p>
              <Link className="text-sm underline" href="/auth/login">Aller à la connexion</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div><Label htmlFor="companyName">Raison sociale</Label><Input id="companyName" required maxLength={200} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} /></div>
              <div><Label htmlFor="name">Votre nom</Label><Input id="name" required maxLength={120} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label htmlFor="email">E-mail professionnel</Label><Input id="email" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label htmlFor="password">Mot de passe (12 caractères minimum)</Label><Input id="password" type="password" required minLength={12} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              {/* Champ piège : invisible pour une personne, souvent rempli par les robots. */}
              <div aria-hidden="true" className="absolute -left-[10000px] h-0 w-0 overflow-hidden">
                <label htmlFor="website">Site web</label>
                <input id="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                <span>J&apos;accepte les <Link className="underline" href="/conditions" target="_blank">conditions d&apos;utilisation</Link> et la <Link className="underline" href="/confidentialite" target="_blank">politique de confidentialité</Link>.</span>
              </label>
              {state.kind === 'error' && <p className="text-sm text-destructive">{state.message}</p>}
              <Button type="submit" className="w-full" disabled={state.kind === 'busy' || !acceptTerms}>Créer mon espace</Button>
              <p className="text-center text-sm text-muted-foreground">Déjà inscrit ? <Link className="underline" href="/auth/login">Se connecter</Link></p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
