import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { ASSET_SELECT, parseAssetFields } from '@/lib/api/resilience-fields';

export const GET = withApiAuth<{ id: string }>(async (_request, { params }) => {
  const { id: organizationId } = await params;
  const rows = await prisma.organizationAsset.findMany({ where: { organizationId }, orderBy: [{ status: 'asc' }, { criticality: 'desc' }, { name: 'asc' }], select: ASSET_SELECT });
  return NextResponse.json(rows);
}, { roles: ['admin'] });

export const POST = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id: organizationId } = await params;
  const organization = await prisma.organization.findFirst({ where: { id: organizationId }, select: { id: true } });
  if (!organization) return jsonError('Client non trouvé.', 404);
  const parsed = parseAssetFields(await request.json().catch(() => null), { isCreate: true });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  const asset = await prisma.organizationAsset.create({ data: { ...parsed.data, organizationId } as Prisma.OrganizationAssetUncheckedCreateInput, select: ASSET_SELECT });
  await logActivity(user, { action: 'asset.create', targetType: 'organization-asset', targetId: asset.id, organizationId });
  return NextResponse.json(asset, { status: 201 });
}, { roles: ['admin'] });
