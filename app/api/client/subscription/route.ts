import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { effectivePlan, PLAN_DETAILS, toPlan } from '@/lib/billing/plans';
import { stripeConfig } from '@/lib/billing/stripe';

/** Offre du client connecté, essai compris, et fonctions qu'elle ouvre. L'organisation vient de la session. */
export const GET = withApiAuth(
  async (_request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    const organization = await prisma.organization.findFirst({
      where: { id: user.organizationId },
      select: { plan: true, trialEndsAt: true, partnerId: true, stripeCustomerId: true },
    });
    if (!organization) return jsonError('Client non trouvé', 404);
    const plan = effectivePlan(organization);
    const trialActive = toPlan(organization.plan) === 'aucun' && plan !== 'aucun';
    return NextResponse.json({
      plan,
      label: PLAN_DETAILS[plan].label,
      features: PLAN_DETAILS[plan].features,
      trialActive,
      trialEndsAt: trialActive ? organization.trialEndsAt : null,
      billing: {
        onlinePaymentAvailable: stripeConfig().enabled && !organization.partnerId && toPlan(organization.plan) !== 'rssi',
        hasOnlineSubscription: Boolean(organization.stripeCustomerId),
        managedByPartner: Boolean(organization.partnerId),
      },
    });
  },
  { roles: ['client'] }
);
