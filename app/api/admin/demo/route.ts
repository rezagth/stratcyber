import { NextResponse } from 'next/server';
import { jsonError, withApiAuth } from '@/lib/auth/api-auth';
import { logActivity } from '@/lib/activity-log';
import { createDemoOrganization } from '@/lib/demo/seed';

/** Crée le client de démonstration (fictif) et, si demandé, un compte client pour la démo. */
export const POST = withApiAuth(
  async (request, { user }) => {
    const body = ((await request.json().catch(() => null)) ?? {}) as { clientEmail?: unknown; clientPassword?: unknown };
    const clientEmail = typeof body.clientEmail === 'string' && body.clientEmail.trim() ? body.clientEmail : undefined;
    const clientPassword = typeof body.clientPassword === 'string' ? body.clientPassword : undefined;
    if (clientEmail && (!clientPassword || clientPassword.length < 12)) return jsonError('Mot de passe du compte de démonstration : 12 caractères minimum', 400);
    const result = await createDemoOrganization(user.id, { clientEmail, clientPassword });
    if (result.created) await logActivity(user, { action: 'demo.create', targetType: 'organization', targetId: result.organizationId, organizationId: result.organizationId });
    return NextResponse.json(result, { status: result.created ? 201 : 200 });
  },
  { roles: ['admin'] }
);
