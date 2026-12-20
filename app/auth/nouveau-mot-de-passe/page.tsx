'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function NewPasswordPage() {
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ kind: 'idle' });

  useEffect(() => {
    // Le jeton est retiré de la barre d'adresse dès sa lecture (historique, captures d'écran).
    const t = new URLSearchParams(window.location.search).get('token');
    setToken(t);
    if (t) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setState({ kind: 'error', message: 'Les deux mots de passe ne sont pas identiques.' }); return; }
    setState({ kind: 'busy' });
    const res = await fetch('/api/public/password-reset/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) }).catch(() => null);
    const payload = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) { setState({ kind: 'error', message: payload.error ?? 'Changement impossible.' }); return; }
    setState({ kind: 'done' });
  }

  return (
    <div className="container mx-auto max-w-md p-6">
      <Card>
        <CardHeader><CardTitle>Nouveau mot de passe</CardTitle></CardHeader>
        <CardContent>
          {state.kind === 'done' ? (
            <div className="space-y-2"><p>Mot de passe modifié.</p><Link className="text-sm underline" href="/auth/login">Se connecter</Link></div>
          ) : token === null ? (
            <p className="text-sm text-muted-foreground">Lien incomplet. <Link className="underline" href="/auth/mot-de-passe-oublie">Refaire une demande</Link></p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div><Label htmlFor="pw">Nouveau mot de passe (12 caractères minimum)</Label><Input id="pw" type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              <div><Label htmlFor="pw2">Confirmation</Label><Input id="pw2" type="password" required minLength={12} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
              {state.kind === 'error' && <p className="text-sm text-destructive">{state.message}</p>}
              <Button type="submit" className="w-full" disabled={state.kind === 'busy'}>Enregistrer</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
