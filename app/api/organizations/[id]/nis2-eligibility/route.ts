import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { assessNis2, parseNis2Input } from '@/lib/compliance/nis2-eligibility';

/**
 * Calcule l'éligibilité NIS2 d'un client et l'enregistre dans son test d'applicabilité (module A).
 * Administrateur uniquement ; le résultat reste indicatif (voir lib/compliance/nis2-eligibility.ts).
 */
export const POST = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id } = await params;
    const organization = await prisma.organization.findFirst({ where: { id }, select: { id: true } });
    if (!organization) return jsonError('Client non trouvé', 404);
    const parsed = parseNis2Input(await request.json().catch(() => null));
    if ('error' in parsed) return jsonError(parsed.error, 400);
    const result = assessNis2(parsed.input);
    await prisma.organization.update({
      where: { id },
      data: {
        nis2Applicability: result.applicability,
        nis2Note: `${result.category}. ${result.reasons.join(' ')}`.slice(0, 2000),
        applicabilityAssessedAt: new Date(),
        ...(parsed.input.employees != null ? { headcount: parsed.input.employees } : {}),
        ...(parsed.input.annualTurnoverEur != null ? { annualRevenue: parsed.input.annualTurnoverEur } : {}),
      },
    });
    await logActivity(user, { action: 'organization.nis2.assess', targetType: 'organization', targetId: id, organizationId: id, metadata: { category: result.category } });
    return NextResponse.json(result);
  },
  { roles: ['admin'] }
);
