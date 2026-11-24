import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth/api-auth';
import { lookupCrmOrganization } from '@/lib/integrations/crm-lookup';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

/**
 * Lien « Ouvrir dans StratCyber » du CRM : le CRM ne connaît que son propre identifiant client,
 * cette page retrouve l'organisation correspondante et ouvre son dossier.
 */
export default async function CrmOrganizationPage({ params }: { params: Promise<{ crmId: string }> }) {
  const { crmId } = await params;
  const user = await getSessionUser();
  const r = await lookupCrmOrganization(user, crmId, (id) =>
    prisma.organization.findFirst({ where: { crmId: id }, select: { id: true } })
  );

  if (r.kind === 'redirect') redirect(`/dashboard/organizations/${r.organizationId}`);
  if (r.kind === 'login') redirect(`/auth/login?callbackUrl=${encodeURIComponent(`/dashboard/organizations/crm/${crmId}`)}`);

  const message =
    r.kind === 'forbidden'
      ? "Les dossiers clients ne s'ouvrent qu'avec le compte administrateur."
      : r.kind === 'invalid'
        ? 'Lien incomplet ou mal formé : rouvre-le depuis la fiche entreprise du CRM.'
        : "Ce client n'a pas encore été envoyé à StratCyber. Dans le CRM, lance la synchronisation (Intégrations, StratCyber), puis rouvre le lien.";

  return (
    <div className="mx-auto max-w-xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>Dossier client introuvable</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>{message}</p>
          <Link href="/dashboard/organizations" className="underline">
            Voir la liste des clients
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
