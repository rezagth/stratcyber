import { NextRequest, NextResponse } from 'next/server';
import { verifyEmailToken } from '@/lib/auth/signup';

/** Lien reçu par e-mail : confirme l'adresse puis renvoie vers la connexion avec le résultat. */
export async function GET(request: NextRequest) {
  const ok = await verifyEmailToken(request.nextUrl.searchParams.get('token')).catch(() => false);
  const target = new URL('/auth/login', request.url);
  target.searchParams.set(ok ? 'verified' : 'verification', ok ? '1' : 'invalid');
  return NextResponse.redirect(target, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
