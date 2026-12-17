'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

/**
 * Page affichée quand une page plante. Aucun détail technique n'est montré à l'utilisateur :
 * l'erreur part dans les journaux du serveur (Vercel), avec seulement son identifiant (digest).
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[page] erreur :', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Une erreur est survenue</h1>
      <p className="text-muted-foreground">
        La page n&apos;a pas pu s&apos;afficher. Réessayez ; si le problème continue, contactez-nous en indiquant
        l&apos;heure et la page concernée.
      </p>
      {error.digest && <p className="text-xs text-muted-foreground">Référence : {error.digest}</p>}
      <div className="flex justify-center gap-2">
        <Button onClick={reset}>Réessayer</Button>
        <Button variant="outline" asChild><Link href="/">Accueil</Link></Button>
      </div>
    </div>
  );
}
