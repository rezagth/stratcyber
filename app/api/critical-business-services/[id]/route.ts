import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { CRITICAL_SERVICE_SELECT, parseCriticalServiceFields } from '@/lib/api/resilience-fields';

export const PATCH = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.criticalBusinessService.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Service métier non trouvé.', 404);
  const parsed = parseCriticalServiceFields(await request.json().catch(() => null), { isCreate: false });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  if (Object.keys(parsed.data).length === 0) return jsonError('Aucun champ à mettre à jour.', 400);
  const service = await prisma.criticalBusinessService.update({ where: { id }, data: parsed.data, select: CRITICAL_SERVICE_SELECT });
  await logActivity(user, { action: 'continuity-service.update', targetType: 'critical-business-service', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json(service);
}, { roles: ['admin'] });

export const DELETE = withApiAuth<{ id: string }>(async (_request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.criticalBusinessService.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Service métier non trouvé.', 404);
  await prisma.criticalBusinessService.delete({ where: { id } });
  await logActivity(user, { action: 'continuity-service.delete', targetType: 'critical-business-service', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json({ id });
}, { roles: ['admin'] });
