import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { compareLatestAudits } from '@/lib/audit/compare';

export const GET = withApiAuth<{ id: string }>(
  async (_request, { params }) => {
    const { id } = await params;
    if (!(await prisma.organization.findFirst({ where: { id }, select: { id: true } }))) return jsonError('Client non trouvé', 404);
    return NextResponse.json(await compareLatestAudits(id));
  },
  { roles: ['admin'] }
);
