import { NextRequest, NextResponse } from 'next/server';
import { assessNis2, NIS2_SECTORS, parseNis2Input } from '@/lib/compliance/nis2-eligibility';

/**
 * Test d'éligibilité NIS2 public (diagnostic gratuit sur infracyb.fr) : calcul pur, sans compte,
 * sans base de données et sans aucune donnée conservée. Ouvert par le middleware (préfixe /api/public/).
 */
const MAX_BODY_BYTES = 4_000;

// Le formulaire du site vitrine (autre domaine) appelle cette route : seules ces origines sont autorisées.
const ALLOWED_ORIGINS = (process.env.PUBLIC_API_ALLOWED_ORIGINS ?? 'https://infracyb.fr,https://www.infracyb.fr')
  .split(',').map((o) => o.trim()).filter(Boolean);

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin');
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) return {};
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function GET(request: NextRequest) {
  return NextResponse.json(
    { sectors: NIS2_SECTORS.map(({ code, label, annex }) => ({ code, label, annex })) },
    { headers: corsHeaders(request) }
  );
}

export async function POST(request: NextRequest) {
  const headers = { ...corsHeaders(request), 'Cache-Control': 'no-store' };
  const raw = await request.text().catch(() => '');
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: 'Requête trop volumineuse' }, { status: 413, headers });
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'JSON invalide' }, { status: 400, headers });
  }
  const parsed = parseNis2Input(body);
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers });
  return NextResponse.json(assessNis2(parsed.input), { headers });
}
