import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { CRA_REQUIREMENTS, boundedText, parseDate } from '@/lib/cra/requirements';

const select = { id: true, organizationId: true, name: true, version: true, productRole: true, description: true, intendedPurpose: true, marketStatus: true, applicability: true, applicabilityRationale: true, productClass: true, conformityRoute: true, supportEndDate: true, sbomReference: true, technicalFileReference: true, declarationReference: true, createdAt: true, updatedAt: true } as const;

export const GET = withApiAuth<{ id: string }>(async (_request, { params }) => {
  const { id: organizationId } = await params;
  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organization) return jsonError('Client non trouvé', 404);
  const products = await prisma.cRAProduct.findMany({ where: { organizationId }, orderBy: { updatedAt: 'desc' }, select: { ...select, requirements: { orderBy: { code: 'asc' } } } });
  return NextResponse.json(products);
}, { roles: ['admin'] });

export const POST = withApiAuth<{ id: string }>(async (request, { params, user }) => {
  const { id: organizationId } = await params;
  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organization) return jsonError('Client non trouvé', 404);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return jsonError('Corps de requête invalide', 400);
  const name = boundedText(body.name, 160);
  if (!name || name.length < 2) return jsonError('Le nom du produit doit contenir au moins 2 caractères.', 400);
  const allowed: Record<string, string[]> = {
    productRole: ['Fabricant','Importateur','Distributeur','Autre'], marketStatus: ['Préparation','Commercialisé','Retiré'],
    applicability: ['À déterminer','Dans le périmètre','Hors périmètre'], productClass: ['À déterminer','Standard','Important I','Important II','Critique','Hors périmètre'],
  };
  for (const [field, values] of Object.entries(allowed)) if (body[field] !== undefined && !values.includes(String(body[field]))) return jsonError(`Valeur invalide : ${field}.`, 400);
  const fields = {
    version: boundedText(body.version, 80), productRole: boundedText(body.productRole, 40), description: boundedText(body.description, 4000),
    intendedPurpose: boundedText(body.intendedPurpose, 3000), marketStatus: boundedText(body.marketStatus, 40), applicability: boundedText(body.applicability, 40),
    applicabilityRationale: boundedText(body.applicabilityRationale, 4000), productClass: boundedText(body.productClass, 40), conformityRoute: boundedText(body.conformityRoute, 100),
    supportEndDate: parseDate(body.supportEndDate), sbomReference: boundedText(body.sbomReference, 1000), technicalFileReference: boundedText(body.technicalFileReference, 1000), declarationReference: boundedText(body.declarationReference, 1000),
  };
  if (Object.entries(fields).some(([field, value]) => field in body && value === undefined)) return jsonError('Un ou plusieurs champs sont invalides.', 400);
  const optionalFields = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.cRAProduct.create({ data: { organizationId, name, ...optionalFields } as Prisma.CRAProductUncheckedCreateInput, select });
    await tx.cRAProductRequirement.createMany({ data: CRA_REQUIREMENTS.map((req) => ({ productId: created.id, ...req })) });
    return tx.cRAProduct.findUnique({ where: { id: created.id }, include: { requirements: { orderBy: { code: 'asc' } } } });
  });
  if (!product) return jsonError('Création du dossier produit impossible.', 500);
  await logActivity(user, { action: 'cra_product.create', targetType: 'cra_product', targetId: product.id, organizationId });
  return NextResponse.json(product, { status: 201 });
}, { roles: ['admin'] });
