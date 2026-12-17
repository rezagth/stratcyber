import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { parseCisoTaskFields } from '@/lib/api/ciso-task-fields';

export const GET = withApiAuth(async (request) => {
  const includeDone = new URL(request.url).searchParams.get('includeDone') === 'true';
  const tasks = await prisma.cisoServiceTask.findMany({
    where: includeDone ? {} : { status: { notIn: ['Terminé', 'Annulé'] } },
    orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
    include: { organization: { select: { id: true, name: true } } },
  });
  return NextResponse.json(tasks);
}, { roles: ['admin'] });

export const POST = withApiAuth(async (request, { user }) => {
  const body = await request.json().catch(() => null);
  const organizationId = body && typeof body === 'object' && 'organizationId' in body && typeof body.organizationId === 'string' ? body.organizationId : '';
  if (!organizationId) return jsonError('Client requis.', 400);
  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organization) return jsonError('Client non trouvé.', 404);
  const parsed = parseCisoTaskFields(body, { isCreate: true });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  const task = await prisma.cisoServiceTask.create({ data: { ...parsed.data, organizationId } as Prisma.CisoServiceTaskUncheckedCreateInput, include: { organization: { select: { id: true, name: true } } } });
  await logActivity(user, { action: 'ciso-task.create', targetType: 'ciso-service-task', targetId: task.id, organizationId });
  return NextResponse.json(task, { status: 201 });
}, { roles: ['admin'] });
