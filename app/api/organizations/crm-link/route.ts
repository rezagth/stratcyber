import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { CRM_ID } from '@/lib/integrations/crm-lookup';

/** Crée le dossier d'un client du CRM (ou relie le dossier du même nom) quand la synchronisation ne l'a pas fait. Administrateur uniquement. */
export const POST = withApiAuth(
  async (request, { user }) => {
    const body = await request.json().catch(() => null);
    const crmId = typeof body?.crmId === 'string' ? body.crmId : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!CRM_ID.test(crmId)) return jsonError('Identifiant CRM invalide', 400);
    if (!name || name.length > 200) return jsonError('Écrivez le nom du client.', 400);

    const known = await prisma.organization.findFirst({ where: { crmId }, select: { id: true } });
    if (known) return NextResponse.json({ id: known.id });

    // Un dossier du même nom, jamais relié : on le relie plutôt que d'en créer un second.
    const same = await prisma.organization.findMany({ where: { crmId: null, name: { equals: name, mode: 'insensitive' } }, select: { id: true }, take: 2 });
    const id = same.length === 1
      ? (await prisma.organization.update({ where: { id: same[0].id }, data: { crmId }, select: { id: true } })).id
      : (await prisma.organization.create({ data: { name, crmId }, select: { id: true } })).id;
    await logActivity(user, { action: same.length === 1 ? 'organization.crm-link' : 'organization.create', targetType: 'organization', targetId: id, organizationId: id });
    return NextResponse.json({ id }, { status: same.length === 1 ? 200 : 201 });
  },
  { roles: ['admin'] }
);
