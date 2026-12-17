import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { ASSET_SELECT, parseAssetFields } from '@/lib/api/resilience-fields';

export const PATCH = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.organizationAsset.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Actif non trouvé.', 404);
  const parsed = parseAssetFields(await request.json().catch(() => null), { isCreate: false });
  if ('error' in parsed) return jsonError(parsed.error ?? 'Données invalides.', 400);
  if (Object.keys(parsed.data).length === 0) return jsonError('Aucun champ à mettre à jour.', 400);
  const asset = await prisma.organizationAsset.update({ where: { id }, data: parsed.data, select: ASSET_SELECT });
  await logActivity(user, { action: 'asset.update', targetType: 'organization-asset', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json(asset);
}, { roles: ['admin'] });

export const DELETE = withApiAuth<{ id: string }>(async (_request, { params, user }) => {
  const { id } = await params;
  const existing = await prisma.organizationAsset.findUnique({ where: { id }, select: { organizationId: true } });
  if (!existing) return jsonError('Actif non trouvé.', 404);
  await prisma.organizationAsset.delete({ where: { id } });
  await logActivity(user, { action: 'asset.delete', targetType: 'organization-asset', targetId: id, organizationId: existing.organizationId });
  return NextResponse.json({ id });
}, { roles: ['admin'] });
