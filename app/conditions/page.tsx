import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getLegalIdentity, MISSING } from '@/lib/legal/identity';
import { PLAN_DETAILS, TRIAL_DAYS } from '@/lib/billing/plans';

export const dynamic = 'force-dynamic';
export const metadata = { title: "Conditions générales d'utilisation" };

/**
 * Conditions générales d'utilisation de la plateforme en libre-service.
 * À FAIRE RELIRE PAR UN JURISTE avant d'ouvrir l'inscription (SELF_SIGNUP_ENABLED=true) : voir
 * docs/v2-conformite-libre-service.md. Les missions de RSSI externalisé restent régies par le contrat de mission.
 */
export default function TermsPage() {
  const id = getLegalIdentity();
  const contact = id.email ?? MISSING;
  const essentiel = PLAN_DETAILS.essentiel.monthlyPriceEurHt;
  const pro = PLAN_DETAILS.pro.monthlyPriceEurHt;

  const sections: { title: string; body: React.ReactNode }[] = [
    { title: '1. Objet', body: <p>Ces conditions encadrent l&apos;utilisation de StratCyber, plateforme en ligne éditée par <strong>{id.legalName}</strong> (SIRET {id.siret}, {id.address}), qui aide une entreprise à évaluer et suivre sa sécurité informatique : audit, plan d&apos;action, politiques, preuves, questionnaires et page de confiance. Les missions de RSSI externalisé font l&apos;objet d&apos;un contrat de mission distinct, qui prime sur les présentes pour ce qui les concerne.</p> },
    { title: '2. Compte et accès', body: <ul className="list-disc space-y-1 pl-5"><li>Le compte est créé au nom d&apos;une entreprise par une personne habilitée à l&apos;engager. Les informations fournies doivent être exactes.</li><li>L&apos;utilisateur garde ses identifiants confidentiels et prévient sans délai {contact} en cas de soupçon d&apos;usage frauduleux. La double authentification est recommandée.</li><li>Chaque compte est personnel ; l&apos;entreprise est responsable des comptes qu&apos;elle ouvre pour ses collaborateurs.</li></ul> },
    { title: '3. Essai et offres', body: <ul className="list-disc space-y-1 pl-5"><li>L&apos;inscription ouvre un essai gratuit de {TRIAL_DAYS} jours, sans engagement. À son terme, les fonctions payantes sont suspendues ; les données restent consultables.</li><li>Offres indicatives : Essentiel {essentiel} € HT par mois, Pro {pro} € HT par mois. Le prix applicable est celui indiqué au moment de la souscription.</li><li>L&apos;abonnement est mensuel, sans engagement de durée, résiliable à tout moment avec effet à la fin du mois en cours.</li></ul> },
    { title: '4. Nature du service', body: <ul className="list-disc space-y-1 pl-5"><li>Les scores, recommandations, tests d&apos;éligibilité réglementaire et propositions de réponses sont établis à partir des informations déclarées par l&apos;utilisateur. Ils sont indicatifs et ne constituent ni une certification, ni un audit technique, ni un avis juridique.</li><li>L&apos;utilisateur reste seul responsable des réponses qu&apos;il transmet à des tiers (clients, assureurs, autorités) et de leur exactitude.</li><li>Le service est une obligation de moyens.</li></ul> },
    { title: '5. Données', body: <ul className="list-disc space-y-1 pl-5"><li>L&apos;entreprise reste propriétaire des données qu&apos;elle saisit. Elle peut les exporter et demander leur suppression à {contact}.</li><li>Pour ces données, l&apos;éditeur agit comme sous-traitant au sens de l&apos;article 28 du RGPD ; les conditions sont détaillées dans la <Link className="underline" href="/confidentialite">politique de confidentialité</Link>.</li><li>L&apos;utilisateur s&apos;engage à ne pas y déposer de données de santé de patients, ni de données personnelles de ses propres clients qui ne seraient pas nécessaires au service.</li><li>Une page de confiance n&apos;est publiée que sur action explicite de l&apos;entreprise, qui peut la retirer à tout moment.</li></ul> },
    { title: '6. Usage acceptable', body: <p>Il est interdit d&apos;utiliser la plateforme pour tester la sécurité de systèmes sans l&apos;autorisation de leur propriétaire, de tenter d&apos;accéder aux données d&apos;un autre client, de contourner les limitations techniques ou de revendre l&apos;accès sans accord écrit (sauf partenaire agréé). Un manquement peut entraîner la suspension du compte.</p> },
    { title: '7. Disponibilité et sécurité', body: <p>L&apos;éditeur met en œuvre des mesures de sécurité adaptées (chiffrement, cloisonnement entre clients, sauvegardes) et s&apos;efforce d&apos;assurer la disponibilité du service, sans garantie d&apos;absence d&apos;interruption. Les opérations de maintenance sont si possible annoncées à l&apos;avance.</p> },
    { title: '8. Responsabilité', body: <p>La responsabilité de l&apos;éditeur, toutes causes confondues, est limitée aux sommes payées par l&apos;entreprise au titre des douze derniers mois. Elle ne peut être engagée pour un dommage indirect ni pour un incident de sécurité survenu chez l&apos;entreprise, sauf faute prouvée de l&apos;éditeur.</p> },
    { title: '9. Résiliation', body: <p>L&apos;entreprise peut fermer son compte à tout moment en écrivant à {contact}. Ses données sont exportables pendant 30 jours, puis supprimées, sauf obligation légale de conservation.</p> },
    { title: '10. Droit applicable', body: <p>Ces conditions sont soumises au droit français. En cas de litige entre professionnels, et à défaut d&apos;accord amiable, les tribunaux du ressort du siège de l&apos;éditeur sont compétents.</p> },
  ];

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Conditions générales d&apos;utilisation</h1>
      {sections.map((s) => (
        <Card key={s.title}>
          <CardHeader><CardTitle>{s.title}</CardTitle></CardHeader>
          <CardContent className="space-y-2">{s.body}</CardContent>
        </Card>
      ))}
    </div>
  );
}
