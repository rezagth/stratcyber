import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { parsePartnerFields, PARTNER_SELECT } from '@/lib/partners/fields';

/** Partenaires revendeurs et nombre de clients suivis : administrateur InfraCyb uniquement. */
export const GET = withApiAuth(
  async () => {
    const [partners, orgs] = await Promise.all([
      prisma.partner.findMany({ orderBy: { name: 'asc' }, select: PARTNER_SELECT }),
      prisma.organization.findMany({ where: { partnerId: { not: null } }, select: { partnerId: true } }),
    ]);
    return NextResponse.json(
      partners.map((p) => ({ ...p, clientCount: orgs.filter((o) => o.partnerId === p.id).length }))
    );
  },
  { roles: ['admin'] }
);

export const POST = withApiAuth(
  async (request, { user }) => {
    const parsed = parsePartnerFields(await request.json().catch(() => null), { isCreate: true });
    if ('error' in parsed) return jsonError(parsed.error as string, 400);
    if (await prisma.partner.findUnique({ where: { slug: parsed.data.slug as string } })) {
      return jsonError('Cet identifiant est déjà utilisé', 400);
    }
    const partner = await prisma.partner.create({ data: parsed.data as never, select: PARTNER_SELECT });
    await logActivity(user, { action: 'partner.create', targetType: 'partner', targetId: partner.id });
    return NextResponse.json(partner, { status: 201 });
  },
  { roles: ['admin'] }
);
