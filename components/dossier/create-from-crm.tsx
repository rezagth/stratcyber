'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Client du CRM encore inconnu ici : on écrit son nom et le dossier s'ouvre. */
export function CreateFromCrm({ crmId, suffix }: { crmId: string; suffix: string }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError('');
      const r = await fetch('/api/organizations/crm-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ crmId, name }) }).catch(() => null);
      const d = await r?.json().catch(() => null);
      if (r?.ok && d?.id) return router.push(`/dashboard/organizations/${d.id}${suffix}`);
      setError(d?.error ?? 'Création impossible, réessayez.'); setBusy(false);
    }}>
      <Label htmlFor="crm-name">Nom de l’entreprise</Label>
      <Input id="crm-name" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <Button type="submit" disabled={busy}>Créer son dossier</Button>
    </form>
  );
}
