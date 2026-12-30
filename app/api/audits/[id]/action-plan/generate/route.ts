import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { generateActionPlanForAudit } from '@/lib/audit/generate-plan';

/**
 * Génère le plan d'action exécutable (module D) à partir des réponses d'un audit.
 * Réservé à l'administrateur. L'audit doit être rattaché à un client (organizationId) :
 * le plan d'action exécutable est un objet du cockpit client.
 * Idempotent : une action déjà générée (même titre + catégorie) pour ce client n'est
 * jamais recréée, pour ne pas écraser l'avancement déjà saisi par le client.
 */
export const POST = withApiAuth<{ id: string }>(
  async (_request, { params, user }) => {
    const { id } = await params;

    const audit = await prisma.audit.findFirst({
      where: { id },
      select: { id: true, organizationId: true, createdAt: true, responses: { select: { question: true, answer: true, score: true } } },
    });
    if (!audit) return jsonError('Audit non trouvé', 404);
    if (!audit.organizationId) {
      return jsonError("Cet audit n'est rattaché à aucun client : associez-le d'abord à un client (partage) avant de générer un plan d'action.", 400);
    }

    const { created, skipped, total } = await generateActionPlanForAudit({ ...audit, organizationId: audit.organizationId, responses: audit.responses.map((r) => ({ ...r, score: r.score ?? 0 })) });

    await logActivity(user, {
      action: 'action-plan.generate',
      targetType: 'audit',
      targetId: audit.id,
      organizationId: audit.organizationId,
      metadata: { created, skipped },
    });

    return NextResponse.json({ created, skipped, total });
  },
  { roles: ['admin'] }
);
