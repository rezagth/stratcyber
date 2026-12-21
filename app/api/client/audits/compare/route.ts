import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { compareLatestAudits } from '@/lib/audit/compare';

/** Progression entre les deux derniers audits partagés du client connecté (null s'il n'y en a pas deux). */
export const GET = withApiAuth(
  async (_request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    return NextResponse.json(await compareLatestAudits(user.organizationId));
  },
  { roles: ['client'] }
);
