import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { brandingForOrganization } from '@/lib/partners/branding';

/** Marque du partenaire du client connecté (null pour un client direct d'InfraCyb). */
export const GET = withApiAuth(
  async (_request, { user }) => {
    if (!user.organizationId) return jsonError('Accès interdit', 403);
    return NextResponse.json(await brandingForOrganization(user.organizationId));
  },
  { roles: ['client'] }
);
