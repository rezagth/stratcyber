import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getLegalIdentity, MISSING, RETENTION } from '@/lib/legal/identity';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Politique de confidentialité' };

/**
 * Décrit le fonctionnement RÉEL de l'application : toute évolution du code qui change les données
 * collectées, les sous-traitants ou les durées doit être reportée ici.
 */
export default function PrivacyPage() {
  const id = getLegalIdentity();
  const contact = id.email ?? MISSING;

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Politique de confidentialité</h1>

      <Card>
        <CardHeader><CardTitle>Qui traite vos données</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p>
            <strong>{id.legalName}</strong> (SIRET {id.siret}, {id.address}) est responsable du traitement des comptes
            d&apos;accès à StratCyber.
          </p>
          <p>
            Pour les données de votre entreprise que nous traitons dans le cadre d&apos;une mission (audit, suivi de la
            sécurité), {id.legalName} agit comme sous-traitant pour votre compte, dans les conditions de l&apos;annexe
            « sous-traitance des données » (article 28 du RGPD) jointe au contrat de mission.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Données traitées et finalités</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>Compte</strong> : nom, adresse e-mail, mot de passe (stocké chiffré de façon irréversible), réglages de double authentification (chiffrés). Finalité : vous donner accès à votre espace. Base légale : exécution du contrat.</li>
            <li><strong>Dossier de sécurité de votre entreprise</strong> : réponses aux audits, risques, incidents, preuves, politiques, fournisseurs, contacts, budget, formations. Finalité : réaliser la mission. Base légale : exécution du contrat.</li>
            <li><strong>Journal d&apos;activité</strong> : identifiant et rôle de l&apos;auteur, action réalisée, date. Finalité : sécurité et traçabilité. Base légale : intérêt légitime.</li>
            <li><strong>Tentatives de connexion</strong> : adresse e-mail saisie et adresse IP, en cas d&apos;échec. Finalité : bloquer les attaques par essais de mots de passe. Base légale : intérêt légitime.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Durées de conservation</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5">
            <li>Comptes et dossier de l&apos;entreprise : pendant le contrat, puis effacés sur demande ou à la fin de la relation (suppression complète du client et de ses comptes).</li>
            <li>Journal d&apos;activité : {RETENTION.activityLogMonths} mois, puis effacement automatique.</li>
            <li>Tentatives de connexion : {RETENTION.loginAttemptHours} heures après la dernière tentative, puis effacement automatique.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Sous-traitants</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p>L&apos;application et la base de données sont hébergées en France, sur un serveur que nous exploitons nous-mêmes.</p>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>Cloudflare, Inc.</strong> : acheminement et protection des connexions entre votre navigateur et notre serveur.</li>
            <li><strong>Resend</strong> : envoi des e-mails (relances, documents), lorsque l&apos;envoi d&apos;e-mails est activé.</li>
            <li><strong>Anthropic</strong> : aide à la rédaction par intelligence artificielle, lorsqu&apos;elle est activée ; seuls les textes soumis à l&apos;outil lui sont transmis.</li>
          </ul>
          <p>
            Certains de ces prestataires sont établis hors de l&apos;Union européenne. Les transferts sont encadrés par
            les clauses contractuelles types de la Commission européenne prévues dans leurs accords de traitement des
            données.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cookies</CardTitle></CardHeader>
        <CardContent>
          <p>
            StratCyber n&apos;utilise ni cookie publicitaire ni outil de mesure d&apos;audience. Seuls les cookies techniques de
            connexion (session et protection des formulaires) sont déposés, ainsi que la mémorisation locale de
            l&apos;affichage du menu ; ils sont indispensables et n&apos;exigent pas votre consentement.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Vos droits</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p>
            Vous pouvez demander l&apos;accès à vos données, leur rectification, leur effacement, leur export ou vous
            opposer à un traitement en écrivant à{' '}
            {id.email ? <a className="underline" href={`mailto:${id.email}`}>{id.email}</a> : contact}. Nous répondons
            dans un délai d&apos;un mois.
          </p>
          <p>
            Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).
          </p>
          <p><Link className="underline" href="/legal">Mentions légales</Link></p>
        </CardContent>
      </Card>
    </div>
  );
}
