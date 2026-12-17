import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { boundedText, parseDate } from '@/lib/cra/requirements';

const productSelect = { id: true, organizationId: true, name: true, version: true, productRole: true, description: true, intendedPurpose: true, marketStatus: true, applicability: true, applicabilityRationale: true, productClass: true, conformityRoute: true, supportEndDate: true, sbomReference: true, technicalFileReference: true, declarationReference: true, createdAt: true, updatedAt: true } as const;

export const PATCH = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id } = await params;
  const current = await prisma.cRAProduct.findUnique({ where: { id }, select: { id: true, organizationId: true } });
  if (!current) return jsonError('Produit non trouvé', 404);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return jsonError('Corps de requête invalide', 400);
  const allowed: Record<string, string[]> = {
    productRole: ['Fabricant','Importateur','Distributeur','Autre'], marketStatus: ['Préparation','Commercialisé','Retiré'],
    applicability: ['À déterminer','Dans le périmètre','Hors périmètre'], productClass: ['À déterminer','Standard','Important I','Important II','Critique','Hors périmètre'],
  };
  for (const [field, values] of Object.entries(allowed)) if (field in body && !values.includes(String(body[field]))) return jsonError(`Valeur invalide : ${field}.`, 400);
  const textFields = ['name','version','productRole','description','intendedPurpose','marketStatus','applicability','applicabilityRationale','productClass','conformityRoute','sbomReference','technicalFileReference','declarationReference'] as const;
  const limits: Record<(typeof textFields)[number], number> = { name:160, version:80, productRole:40, description:4000, intendedPurpose:3000, marketStatus:40, applicability:40, applicabilityRationale:4000, productClass:40, conformityRoute:100, sbomReference:1000, technicalFileReference:1000, declarationReference:1000 };
  const data: Record<string, unknown> = {};
  for (const field of textFields) if (field in body) {
    const value = boundedText(body[field], limits[field]);
    if (value === undefined || (field === 'name' && (!value || value.length < 2))) return jsonError(`Champ invalide : ${field}`, 400);
    data[field] = value;
  }
  if ('supportEndDate' in body) {
    const date = parseDate(body.supportEndDate);
    if (date === undefined) return jsonError('Date de fin de support invalide.', 400);
    data.supportEndDate = date;
  }
  if (!Object.keys(data).length) return jsonError('Aucun champ à mettre à jour.', 400);
  const product = await prisma.cRAProduct.update({ where: { id }, data: data as Prisma.CRAProductUncheckedUpdateInput, select: productSelect });
  await logActivity(user, { action: 'cra_product.update', targetType: 'cra_product', targetId: id, organizationId: current.organizationId, metadata: { fields: Object.keys(data).join(',') } });
  return NextResponse.json(product);
}, { roles: ['admin'] });

export const DELETE = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id } = await params;
  const product = await prisma.cRAProduct.findUnique({ where: { id }, select: { id: true, name: true, organizationId: true } });
  if (!product) return jsonError('Produit non trouvé', 404);
  const body = await request.json().catch(() => null) as { confirmName?: unknown } | null;
  if (body?.confirmName !== product.name) return jsonError('Confirmation requise : renvoyez le nom exact du produit.', 400);
  await prisma.cRAProduct.delete({ where: { id } });
  await logActivity(user, { action: 'cra_product.delete', targetType: 'cra_product', targetId: id, organizationId: product.organizationId });
  return NextResponse.json({ deleted: true });
}, { roles: ['admin'] });
