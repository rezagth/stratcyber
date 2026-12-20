import { prisma } from '@/lib/db';
import { buildActionPlanFromAudit } from '@/lib/audit/action-plan-generator';

/**
 * Crée dans le plan d'action exécutable les actions issues d'un audit rattaché à un client.
 * Idempotent : une action déjà présente (même titre et même catégorie) n'est jamais recréée,
 * pour ne pas écraser l'avancement déjà saisi.
 */
export async function generateActionPlanForAudit(audit: {
  id: string;
  organizationId: string;
  createdAt: Date;
  responses: { question: string; answer: string; score: number }[];
}) {
  const candidates = buildActionPlanFromAudit(audit);
  if (candidates.length === 0) return { created: 0, skipped: 0, total: 0 };
  const existing = await prisma.actionPlanItem.findMany({
    where: { organizationId: audit.organizationId },
    select: { title: true, category: true },
  });
  const existingKeys = new Set(existing.map((e) => `${e.category}::${e.title}`));
  const toCreate = candidates.filter((c) => !existingKeys.has(`${c.category}::${c.title}`));
  if (toCreate.length > 0) await prisma.actionPlanItem.createMany({ data: toCreate });
  return { created: toCreate.length, skipped: candidates.length - toCreate.length, total: candidates.length };
}
