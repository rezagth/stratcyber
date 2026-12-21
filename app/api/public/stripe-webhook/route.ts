import { NextRequest, NextResponse } from 'next/server';
import { handleStripeEvent, stripeConfig, verifyStripeSignature } from '@/lib/billing/stripe';

/** Webhook Stripe : seule source de vérité pour l'offre payée. Refuse tout événement non signé. */
export async function POST(request: NextRequest) {
  const config = stripeConfig();
  if (!config.enabled || !config.webhookSecret) return NextResponse.json({ error: 'Non configuré' }, { status: 503 });
  const payload = await request.text();
  if (payload.length > 512_000) return NextResponse.json({ error: 'Trop volumineux' }, { status: 413 });
  if (!verifyStripeSignature(payload, request.headers.get('stripe-signature'), config.webhookSecret)) {
    return NextResponse.json({ error: 'Signature invalide' }, { status: 400 });
  }
  try {
    const result = await handleStripeEvent(JSON.parse(payload));
    return NextResponse.json({ received: true, result });
  } catch (error) {
    console.error('[billing] webhook :', error instanceof Error ? error.message : 'erreur');
    // 500 : Stripe renverra l'événement plus tard.
    return NextResponse.json({ error: 'Erreur de traitement' }, { status: 500 });
  }
}
