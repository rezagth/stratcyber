import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { parsePartnerFields, PARTNER_SELECT } from '@/lib/partners/fields';

export const GET = withApiAuth<{ id: string }>(
  async (_request, { params }) => {
    const { id } = await params;
    const partner = await prisma.partner.findUnique({ where: { id }, select: PARTNER_SELECT });
    if (!partner) return jsonError('Partenaire non trouvé', 404);
    const [organizations, users] = await Promise.all([
      prisma.organization.findMany({ where: { partnerId: id }, orderBy: { name: 'asc' }, select: { id: true, name: true, plan: true } }),
      prisma.user.findMany({ where: { partnerId: id, role: 'partner' }, select: { id: true, email: true, name: true, mfaEnabled: true, createdAt: true } }),
    ]);
    return NextResponse.json({ ...partner, organizations, users });
  },
  { roles: ['admin'] }
);

/** Modification d'un partenaire, y compris sa suspension (ses comptes perdent alors l'accès à l'espace partenaire). */
export const PATCH = withApiAuth<{ id: string }>(
  async (request, { params, user }) => {
    const { id } = await params;
    const existing = await prisma.partner.findUnique({ where: { id }, select: { id: true, slug: true } });
    if (!existing) return jsonError('Partenaire non trouvé', 404);
    const parsed = parsePartnerFields(await request.json().catch(() => null), { isCreate: false });
    if ('error' in parsed) return jsonError(parsed.error as string, 400);
    if (Object.keys(parsed.data).length === 0) return jsonError('Aucun champ à modifier', 400);
    if (parsed.data.slug && parsed.data.slug !== existing.slug && (await prisma.partner.findUnique({ where: { slug: parsed.data.slug as string } }))) {
      return jsonError('Cet identifiant est déjà utilisé', 400);
    }
    const partner = await prisma.partner.update({ where: { id }, data: parsed.data as never, select: PARTNER_SELECT });
    await logActivity(user, { action: 'partner.update', targetType: 'partner', targetId: id, metadata: { fields: Object.keys(parsed.data).join(',') } });
    return NextResponse.json(partner);
  },
  { roles: ['admin'] }
);
