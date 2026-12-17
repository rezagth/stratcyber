import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { ACCESS_REVIEW_SELECT, parseAccessReviewFields } from '@/lib/api/access-review-fields';

export const GET = withApiAuth<{ id: string }>(async (_request, { params }) => {
  const { id: organizationId } = await params;
  const reviews = await prisma.accessReview.findMany({ where: { organizationId }, orderBy: [{ nextReviewDate: { sort: 'asc', nulls: 'last' } }, { reviewDate: 'desc' }], select: ACCESS_REVIEW_SELECT });
  return NextResponse.json(reviews);
}, { roles: ['admin'] });

export const POST = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id: organizationId } = await params;
  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organization) return jsonError('Client non trouvé.', 404);
  const parsed = parseAccessReviewFields(await request.json().catch(() => null), { isCreate: true });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  const review = await prisma.accessReview.create({ data: { ...parsed.data, organizationId } as Prisma.AccessReviewUncheckedCreateInput, select: ACCESS_REVIEW_SELECT });
  await logActivity(user, { action: 'access-review.create', targetType: 'access-review', targetId: review.id, organizationId });
  return NextResponse.json(review, { status: 201 });
}, { roles: ['admin'] });
