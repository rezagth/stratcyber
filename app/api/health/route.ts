import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Toujours exécutée à la demande : un résultat mis en cache masquerait une panne.
export const dynamic = 'force-dynamic';

/**
 * Route de santé, publique, pour un service de surveillance (UptimeRobot, Better Stack…).
 * Ne renvoie que « ok » ou « erreur » : ni version, ni message technique, ni donnée.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[health] base inaccessible :', error instanceof Error ? error.message : 'erreur');
    return NextResponse.json({ status: 'erreur' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
