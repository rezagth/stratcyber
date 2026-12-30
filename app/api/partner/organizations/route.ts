import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { activePartnerOf } from '@/lib/partners/access';
import { summarizeOrganizations } from '@/lib/partners/summary';
import { toNullableNumber, toNullableString } from '@/lib/api/validators';

const PARTNER_PLANS = ['essentiel', 'pro'] as const;

/** Clients du partenaire connecté, avec leurs indicateurs agrégés (aucun contenu détaillé). */
export const GET = withApiAuth(
  async (_request, { user }) => {
    const partner = await activePartnerOf(user);
    if (!partner) return jsonError('Accès interdit', 403);
    const organizations = await prisma.organization.findMany({
      where: { partnerId: partner.id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, sector: true, headcount: true, plan: true, createdAt: true },
    });
    const summaries = await summarizeOrganizations(organizations.map((o) => o.id));
    return NextResponse.json(organizations.map((o) => ({ ...o, summary: summaries.find((s) => s.organizationId === o.id) ?? null })));
  },
  { roles: ['partner'] }
);

/** Création d'un client par le partenaire : il est rattaché d'office à CE partenaire. */
export const POST = withApiAuth(
  async (request, { user }) => {
    const partner = await activePartnerOf(user);
    if (!partner) return jsonError('Accès interdit', 403);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 200) return jsonError('Nom du client requis (200 caractères maximum)', 400);
    const sector = body?.sector === undefined ? null : toNullableString(body.sector, 120);
    if (sector === undefined) return jsonError('Secteur invalide', 400);
    const headcount = body?.headcount === undefined ? null : toNullableNumber(body.headcount, { min: 0 });
    if (headcount === undefined || (headcount !== null && !Number.isInteger(headcount))) return jsonError('Effectif invalide', 400);
    const plan = body?.plan === undefined ? 'essentiel' : body.plan;
    if (!(PARTNER_PLANS as readonly unknown[]).includes(plan)) return jsonError('Offre invalide (essentiel ou pro)', 400);

    // partnerId vient TOUJOURS de la session, jamais du corps de la requête.
    const organization = await prisma.organization.create({
      data: { name, sector, headcount, plan: plan as string, partnerId: partner.id },
      select: { id: true, name: true, sector: true, headcount: true, plan: true, createdAt: true },
    });
    await logActivity(user, { action: 'partner.organization.create', targetType: 'organization', targetId: organization.id, organizationId: organization.id, metadata: { partnerId: partner.id } });
    return NextResponse.json(organization, { status: 201 });
  },
  { roles: ['partner'] }
);
