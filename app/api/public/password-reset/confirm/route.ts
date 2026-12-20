import { NextRequest, NextResponse } from 'next/server';
import { confirmPasswordReset } from '@/lib/auth/password-reset';

/** Choix du nouveau mot de passe à partir du jeton reçu par e-mail. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { token?: unknown; password?: unknown } | null;
  try {
    const result = await confirmPasswordReset(body?.token, body?.password);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[password-reset] erreur :', error instanceof Error ? error.message : 'inconnue');
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 });
  }
}
