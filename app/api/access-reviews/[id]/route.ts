import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { ACCESS_REVIEW_SELECT, parseAccessReviewFields } from '@/lib/api/access-review-fields';

export const PATCH = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.accessReview.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Revue d’accès non trouvée.', 404);
  const parsed = parseAccessReviewFields(await request.json().catch(() => null), { isCreate: false });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  if (Object.keys(parsed.data).length === 0) return jsonError('Aucun champ à mettre à jour.', 400);
  const review = await prisma.accessReview.update({ where: { id }, data: parsed.data, select: ACCESS_REVIEW_SELECT });
  await logActivity(user, { action: 'access-review.update', targetType: 'access-review', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json(review);
}, { roles: ['admin'] });

export const DELETE = withApiAuth<{ id: string }>(async (_request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.accessReview.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Revue d’accès non trouvée.', 404);
  await prisma.accessReview.delete({ where: { id } });
  await logActivity(user, { action: 'access-review.delete', targetType: 'access-review', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json({ id });
}, { roles: ['admin'] });
