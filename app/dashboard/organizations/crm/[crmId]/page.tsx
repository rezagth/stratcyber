import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth/api-auth';
import { lookupCrmOrganization } from '@/lib/integrations/crm-lookup';
import { CreateFromCrm } from '@/components/dossier/create-from-crm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

/**
 * Lien « Ouvrir dans StratCyber » du CRM : le CRM ne connaît que son propre identifiant client,
 * cette page retrouve l'organisation correspondante et ouvre son dossier.
 */
export default async function CrmOrganizationPage({ params, searchParams }: { params: Promise<{ crmId: string }>; searchParams: Promise<{ page?: string }> }) {
  const { crmId } = await params;
  // Seules pages ouvrables directement depuis le CRM (jamais une adresse libre).
  const suffix = (await searchParams).page === 'visite' ? '/visite' : '';
  const user = await getSessionUser();
  const r = await lookupCrmOrganization(user, crmId, (id) =>
    prisma.organization.findFirst({ where: { crmId: id }, select: { id: true } })
  );

  if (r.kind === 'redirect') redirect(`/dashboard/organizations/${r.organizationId}${suffix}`);
  if (r.kind === 'login') redirect(`/auth/login?callbackUrl=${encodeURIComponent(`/dashboard/organizations/crm/${crmId}${suffix ? '?page=visite' : ''}`)}`);

  const message =
    r.kind === 'forbidden'
      ? "Les dossiers clients ne s'ouvrent qu'avec le compte administrateur."
      : r.kind === 'invalid'
        ? 'Lien incomplet ou mal formé : rouvre-le depuis la fiche entreprise du CRM.'
        : "Ce client n'a pas encore de dossier ici. Écrivez son nom : le dossier se crée et reste relié au CRM.";

  return (
    <div className="mx-auto max-w-xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>{r.kind === 'not-found' ? 'Créer le dossier de ce client' : 'Dossier client introuvable'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>{message}</p>
          {r.kind === 'not-found' && <CreateFromCrm crmId={crmId} suffix={suffix} />}
          <Link href="/dashboard/organizations" className="underline">
            Voir la liste des clients
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
