import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { createPortalSession, stripeConfig } from '@/lib/billing/stripe';

/** Portail Stripe du client : factures, carte bancaire, résiliation. */
export const POST = withApiAuth(
  async (_request, { user }) => {
    if (!stripeConfig().enabled) return jsonError('Le paiement en ligne n\'est pas encore ouvert', 503);
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const org = await prisma.organization.findFirst({ where: { id: user.organizationId }, select: { stripeCustomerId: true } });
    if (!org?.stripeCustomerId) return jsonError('Aucun abonnement en ligne', 404);
    try {
      return NextResponse.json({ url: await createPortalSession(org.stripeCustomerId) });
    } catch (error) {
      console.error('[billing] portail :', error instanceof Error ? error.message : 'erreur');
      return jsonError('Portail indisponible pour le moment', 502);
    }
  },
  { roles: ['client'] }
);
