import { NextRequest, NextResponse } from 'next/server';
import { clientIp } from '@/lib/auth/login-guard';
import { selfSignup } from '@/lib/auth/signup';

const MAX_BODY_BYTES = 4_000;

/** Inscription en libre-service (fermée tant que SELF_SIGNUP_ENABLED n'est pas à true). */
export async function POST(request: NextRequest) {
  const raw = await request.text().catch(() => '');
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: 'Requête trop volumineuse' }, { status: 413 });
  let body: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') body = parsed;
  } catch {
    return NextResponse.json({ error: 'JSON invalide' }, { status: 400 });
  }
  const ip = clientIp(Object.fromEntries(request.headers.entries()));
  try {
    const result = await selfSignup(body, ip);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true, message: 'Si l\'adresse est valide, un lien de confirmation vient de vous être envoyé.' });
  } catch (error) {
    console.error('[signup] erreur :', error instanceof Error ? error.message : 'inconnue');
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 });
  }
}
