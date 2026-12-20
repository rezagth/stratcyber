import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { isPlan, PLAN_DETAILS } from '@/lib/billing/plans';

/**
 * Offre souscrite par un client. Fixée par l'administrateur tant que le paiement en ligne n'existe pas ;
 * plus tard, le webhook du fournisseur de paiement l'écrira à sa place.
 */
export const PATCH = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const plan = body && typeof body === 'object' ? (body as { plan?: unknown }).plan : undefined;
    if (!isPlan(plan)) return jsonError(`Offre invalide (valeurs possibles : ${Object.keys(PLAN_DETAILS).join(', ')})`, 400);
    const organization = await prisma.organization.findFirst({ where: { id }, select: { id: true, plan: true } });
    if (!organization) return jsonError('Client non trouvé', 404);
    await prisma.organization.update({ where: { id }, data: { plan } });
    await logActivity(user, { action: 'organization.plan.update', targetType: 'organization', targetId: id, organizationId: id, metadata: { from: organization.plan ?? 'aucun', to: plan } });
    return NextResponse.json({ id, plan, label: PLAN_DETAILS[plan].label });
  },
  { roles: ['admin'] }
);
