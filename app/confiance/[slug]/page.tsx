import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getPublicTrustView } from '@/lib/trust/public-view';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

const fmt = (d: Date | null) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await getPublicTrustView((await params).slug);
  // Page partagée par lien : pas d'indexation par les moteurs de recherche.
  return { title: view ? `Sécurité — ${view.organizationName}` : 'Page introuvable', robots: { index: false, follow: false } };
}

/**
 * Page de confiance publique : ce qu'une entreprise choisit de montrer de sa sécurité à ses clients,
 * prospects et assureurs. Uniquement des agrégats et des titres (voir lib/trust/public-view.ts).
 */
export default async function TrustPage({ params }: Props) {
  const view = await getPublicTrustView((await params).slug);
  if (!view) notFound();

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">Page de confiance</p>
        <h1 className="text-3xl font-bold">Sécurité de l&apos;information — {view.organizationName}</h1>
        {view.intro && <p className="whitespace-pre-line text-muted-foreground">{view.intro}</p>}
        <p className="text-sm text-muted-foreground">Mise à jour le {fmt(view.updatedAt)}</p>
      </header>

      <Card>
        <CardHeader><CardTitle>Mesures de sécurité</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {view.controls.compliantPercent === null ? (
            <p>L&apos;évaluation des mesures de sécurité est en cours.</p>
          ) : (
            <p>
              <strong>{view.controls.compliantPercent} %</strong> des mesures évaluées sont conformes
              ({view.controls.compliant} sur {view.controls.assessed}).
            </p>
          )}
          {view.frameworks.length > 0 && (
            <p>Référentiels suivis : {view.frameworks.join(', ')}.</p>
          )}
          {view.lastAuditAt && <p>Dernier audit de sécurité : {fmt(view.lastAuditAt)}.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Politiques en vigueur</CardTitle></CardHeader>
        <CardContent>
          {view.validatedPolicies.length === 0 ? (
            <p>Aucune politique publiée pour le moment.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5">
              {view.validatedPolicies.map((p) => (
                <li key={`${p.type}-${p.title}`}>
                  {p.title}
                  {p.validatedAt && <span className="text-muted-foreground"> — validée le {fmt(p.validatedAt)}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted-foreground">
            Les documents eux-mêmes sont communiqués sur demande, sous engagement de confidentialité.
          </p>
        </CardContent>
      </Card>

      <footer className="text-sm text-muted-foreground">
        Informations publiées par {view.organizationName} et tenues à jour avec StratCyber (InfraCyb).
        Elles ne constituent ni une certification ni un avis juridique.
      </footer>
    </div>
  );
}
