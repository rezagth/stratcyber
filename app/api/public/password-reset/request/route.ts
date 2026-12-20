import { NextRequest, NextResponse } from 'next/server';
import { clientIp } from '@/lib/auth/login-guard';
import { requestPasswordReset } from '@/lib/auth/password-reset';

/** Demande de réinitialisation : même réponse que le compte existe ou non. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const ip = clientIp(Object.fromEntries(request.headers.entries()));
  try {
    const result = await requestPasswordReset(body && typeof body === 'object' ? (body as { email?: unknown }).email : undefined, ip);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true, message: 'Si un compte existe pour cette adresse, un lien de réinitialisation vient de lui être envoyé.' });
  } catch (error) {
    console.error('[password-reset] erreur :', error instanceof Error ? error.message : 'inconnue');
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 });
  }
}
