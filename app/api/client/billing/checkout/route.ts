import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { createCheckoutSession, isPaidPlan, stripeConfig } from '@/lib/billing/stripe';

/** Le client choisit Essentiel ou Pro et part vers la page de paiement Stripe. */
export const POST = withApiAuth(
  async (request, { user }) => {
    if (!stripeConfig().enabled) return jsonError('Le paiement en ligne n\'est pas encore ouvert', 503);
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const body = await request.json().catch(() => null);
    const plan = body && typeof body === 'object' ? (body as { plan?: unknown }).plan : undefined;
    if (!isPaidPlan(plan)) return jsonError('Offre invalide (essentiel ou pro)', 400);
    const org = await prisma.organization.findFirst({
      where: { id: user.organizationId },
      select: { id: true, plan: true, partnerId: true, stripeCustomerId: true, stripeSubscriptionId: true },
    });
    if (!org) return jsonError('Client non trouvé', 404);
    if (org.partnerId) return jsonError('Votre abonnement est géré par votre partenaire', 409);
    if (org.plan === 'rssi') return jsonError('Votre offre RSSI externalisé est facturée sur contrat', 409);
    if (org.stripeSubscriptionId) return jsonError('Un abonnement existe déjà : gérez-le depuis le portail', 409);
    try {
      const url = await createCheckoutSession(org, plan, user.email ?? '');
      return NextResponse.json({ url });
    } catch (error) {
      console.error('[billing] checkout :', error instanceof Error ? error.message : 'erreur');
      return jsonError('Paiement indisponible pour le moment', 502);
    }
  },
  { roles: ['client'] }
);
