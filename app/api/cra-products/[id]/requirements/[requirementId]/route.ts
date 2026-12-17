import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { CRA_REQUIREMENT_STATUSES, boundedText, parseDate } from '@/lib/cra/requirements';

export const PATCH = withApiAuth<{ id: string; requirementId: string }>(async (request, { params, user }) => {
  const { id: productId, requirementId } = await params;
  const requirement = await prisma.cRAProductRequirement.findFirst({ where: { id: requirementId, productId }, select: { id: true, productId: true, status: true, evidenceLabel: true, evidenceSource: true, evidenceUrl: true, evidenceDate: true, product: { select: { organizationId: true } } } });
  if (!requirement) return jsonError('Exigence non trouvée pour ce produit.', 404);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return jsonError('Corps de requête invalide', 400);
  const data: Record<string, unknown> = {};
  if ('status' in body) {
    if (typeof body.status !== 'string' || !CRA_REQUIREMENT_STATUSES.includes(body.status as typeof CRA_REQUIREMENT_STATUSES[number])) return jsonError('Statut invalide.', 400);
    data.status = body.status;
  }
  const allowed: Record<string, number> = { owner:160, notes:4000, evidenceLabel:240, evidenceSource:500, evidenceUrl:1000 };
  for (const [field, max] of Object.entries(allowed)) if (field in body) {
    const value = boundedText(body[field], max);
    if (value === undefined) return jsonError(`Champ invalide : ${field}`, 400);
    data[field] = value;
  }
  if ('dueDate' in body) {
    const value = parseDate(body.dueDate);
    if (value === undefined) return jsonError('Date d’échéance invalide.', 400);
    data.dueDate = value;
  }
  if ('evidenceDate' in body) {
    const value = parseDate(body.evidenceDate);
    if (value === undefined) return jsonError('Date de preuve invalide.', 400);
    data.evidenceDate = value;
  }
  if (!Object.keys(data).length) return jsonError('Aucun champ à mettre à jour.', 400);
  if ((data.status ?? requirement.status) === 'Documenté') {
    const hasLabel = data.evidenceLabel !== undefined ? Boolean(data.evidenceLabel) : Boolean(requirement.evidenceLabel);
    const hasDate = data.evidenceDate !== undefined ? Boolean(data.evidenceDate) : Boolean(requirement.evidenceDate);
    const hasReference = [data.evidenceSource ?? requirement.evidenceSource, data.evidenceUrl ?? requirement.evidenceUrl].some(Boolean);
    if (!hasLabel || !hasDate || !hasReference) return jsonError('Pour marquer ce point « Documenté », indique un nom de preuve, sa date et une source ou un lien.', 400);
  }
  const updated = await prisma.cRAProductRequirement.update({ where: { id: requirementId }, data: data as Prisma.CRAProductRequirementUncheckedUpdateInput });
  await logActivity(user, { action: 'cra_requirement.update', targetType: 'cra_requirement', targetId: requirementId, organizationId: requirement.product.organizationId, metadata: { productId, fields: Object.keys(data).join(',') } });
  return NextResponse.json(updated);
}, { roles: ['admin'] });
