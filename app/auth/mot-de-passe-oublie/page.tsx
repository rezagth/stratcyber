'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await fetch('/api/public/password-reset/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }).catch(() => null);
    setBusy(false);
    const payload = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) { setError(payload.error ?? 'Demande impossible. Réessayez.'); return; }
    setMessage(payload.message);
  }

  return (
    <div className="container mx-auto max-w-md p-6">
      <Card>
        <CardHeader>
          <CardTitle>Mot de passe oublié</CardTitle>
          <CardDescription>Indiquez votre adresse : nous vous envoyons un lien valable une heure.</CardDescription>
        </CardHeader>
        <CardContent>
          {message ? (
            <div className="space-y-2"><p>{message}</p><Link className="text-sm underline" href="/auth/login">Retour à la connexion</Link></div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div><Label htmlFor="email">E-mail</Label><Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>Recevoir le lien</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
