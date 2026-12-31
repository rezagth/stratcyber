import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getLegalIdentity, MISSING } from '@/lib/legal/identity';

// Lu à chaque requête : les informations viennent des variables d'environnement INFRACYB_*.
export const dynamic = 'force-dynamic';

export const metadata = { title: 'Mentions légales' };

export default function LegalPage() {
  const id = getLegalIdentity();
  const email = id.email ?? MISSING;

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Mentions légales</h1>

      <Card>
        <CardHeader><CardTitle>Éditeur de la plateforme StratCyber</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          <p><strong>Raison sociale :</strong> {id.legalName}</p>
          <p><strong>SIRET :</strong> {id.siret}</p>
          <p><strong>Adresse :</strong> {id.address}</p>
          <p><strong>Directeur de la publication :</strong> {id.representative}</p>
          <p id="contact"><strong>Contact :</strong> {id.email ? <a className="underline" href={`mailto:${id.email}`}>{id.email}</a> : email}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Hébergement</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p><strong>Application et base de données :</strong> serveur exploité directement par {id.legalName}, situé en France (coordonnées ci-dessus).</p>
          <p><strong>Acheminement et protection des connexions :</strong> Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis (cloudflare.com).</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Propriété intellectuelle</CardTitle></CardHeader>
        <CardContent>
          <p>
            La plateforme StratCyber, ses contenus et ses outils appartiennent à {id.legalName}. Toute reproduction ou
            réutilisation, totale ou partielle, sans autorisation écrite préalable est interdite.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Données personnelles</CardTitle></CardHeader>
        <CardContent>
          <p>
            Le traitement des données personnelles est décrit dans la{' '}
            <Link className="underline" href="/confidentialite">politique de confidentialité</Link>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
