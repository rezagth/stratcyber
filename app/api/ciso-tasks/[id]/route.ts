import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { parseCisoTaskFields } from '@/lib/api/ciso-task-fields';

export const PATCH = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.cisoServiceTask.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Tâche RSSI non trouvée.', 404);
  const parsed = parseCisoTaskFields(await request.json().catch(() => null), { isCreate: false });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  if (Object.keys(parsed.data).length === 0) return jsonError('Aucun champ à mettre à jour.', 400);
  if (parsed.data.status === 'Terminé') parsed.data.completedAt = new Date();
  else if (parsed.data.status) parsed.data.completedAt = null;
  const task = await prisma.cisoServiceTask.update({ where: { id }, data: parsed.data, include: { organization: { select: { id: true, name: true } } } });
  await logActivity(user, { action: 'ciso-task.update', targetType: 'ciso-service-task', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json(task);
}, { roles: ['admin'] });

export const DELETE = withApiAuth<{ id: string }>(async (_request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.cisoServiceTask.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Tâche RSSI non trouvée.', 404);
  await prisma.cisoServiceTask.delete({ where: { id } });
  await logActivity(user, { action: 'ciso-task.delete', targetType: 'ciso-service-task', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json({ id });
}, { roles: ['admin'] });
