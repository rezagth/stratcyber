'use client';

/**
 * Dernier filet : remplace toute la page si la mise en page elle-même plante.
 * Volontairement sans dépendance (pas de composants de l'application, qui peuvent être la cause).
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
        <h1>StratCyber est momentanément indisponible</h1>
        <p>Réessayez dans quelques instants.</p>
        {error.digest && <p style={{ fontSize: 12, color: '#666' }}>Référence : {error.digest}</p>}
        <button onClick={reset} style={{ marginTop: 16, padding: '8px 16px' }}>Réessayer</button>
      </body>
    </html>
  );
}
