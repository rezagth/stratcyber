import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { activePartnerOf } from '@/lib/partners/access';
import { partnerMonthlyAmount, PARTNER_MINIMUM_CLIENTS, PARTNER_PRICE_PER_CLIENT_EUR_HT } from '@/lib/billing/plans';

/** Fiche du partenaire connecté et estimation de sa facture mensuelle (prix de gros, indicatif). */
export const GET = withApiAuth(
  async (_request, { user }) => {
    const partner = await activePartnerOf(user);
    if (!partner) return jsonError('Accès interdit', 403);
    const activeClients = await prisma.organization.count({ where: { partnerId: partner.id, plan: { not: 'aucun' } } });
    return NextResponse.json({
      id: partner.id,
      name: partner.name,
      brandName: partner.brandName ?? partner.name,
      logoUrl: partner.logoUrl,
      primaryColor: partner.primaryColor,
      billing: {
        activeClients,
        pricePerClientEurHt: PARTNER_PRICE_PER_CLIENT_EUR_HT,
        minimumClients: PARTNER_MINIMUM_CLIENTS,
        estimatedMonthlyEurHt: partnerMonthlyAmount(activeClients),
      },
    });
  },
  { roles: ['partner'] }
);
