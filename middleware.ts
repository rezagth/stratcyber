import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

// Routes /api accessibles sans session : NextAuth (login, session, csrf…) et l'inscription.
// /api/cron/ n'a pas de session : la route vérifie elle-même CRON_SECRET et reste fermée sans lui.
// /api/integrations/ : la route vérifie elle-même la signature HMAC du CRM et reste fermée sans secret.
// /api/health : route de santé pour la surveillance, ne renvoie que « ok » ou « erreur ».
// /api/public/ : test NIS2 du diagnostic gratuit (sans base), inscription en libre-service et confirmation
// d'adresse (fermées sans SELF_SIGNUP_ENABLED=true, limitées par adresse IP).
const PUBLIC_API_PREFIXES = ['/api/auth/', '/api/cron/', '/api/integrations/', '/api/public/'];
const PUBLIC_API_PATHS = ['/api/health'];

/**
 * Premier filet : exige une session valide sur les pages protégées et sur toute /api non publique.
 * Il ne vérifie PAS la propriété des ressources : cela reste le rôle de chaque route
 * (voir lib/auth/api-auth.ts et le filtre `userId` de chaque requête Prisma).
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Mode maintenance (PRA, scénarios S1, S3 et S5) : MAINTENANCE_MODE=true puis redéploiement.
  // Tout est fermé sauf la route de santé, pour qu'aucune écriture n'ait lieu pendant une restauration.
  if (process.env.MAINTENANCE_MODE === 'true' && pathname !== '/api/health') {
    const message = 'StratCyber est en maintenance. Merci de réessayer un peu plus tard.';
    return pathname.startsWith('/api/')
      ? NextResponse.json({ error: message, code: 'MAINTENANCE' }, { status: 503, headers: { 'Retry-After': '3600' } })
      : new NextResponse(message, { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '3600' } });
  }

  if (PUBLIC_API_PATHS.includes(pathname) || PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (token) {
    // Compte client : confiné à l'espace client (pages /client et API /api/client uniquement).
    if (token.role === 'client') {
      const allowed =
        pathname === '/client' ||
        pathname.startsWith('/client/') ||
        pathname.startsWith('/api/client/') ||
        // Sécurité de son propre compte (double authentification) : ouverte à tous les rôles.
        pathname === '/account' ||
        pathname.startsWith('/account/') ||
        pathname.startsWith('/api/account/');
      if (!allowed) {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json({ error: 'Accès interdit' }, { status: 403 });
        }
        return NextResponse.redirect(new URL('/client', request.url));
      }
      return NextResponse.next();
    }
    // Compte partenaire (expert-comptable, infogérant) : confiné à l'espace partenaire et à la sécurité
    // de son propre compte. La double authentification y est obligatoire, comme pour l'administrateur :
    // un partenaire voit les données de plusieurs clients.
    if (token.role === 'partner') {
      const accountArea =
        pathname === '/account' ||
        pathname.startsWith('/account/') ||
        pathname.startsWith('/api/account/');
      const partnerArea =
        pathname === '/partner' ||
        pathname.startsWith('/partner/') ||
        pathname.startsWith('/api/partner/');
      const mfaMissing = token.mfaEnabled !== true && process.env.PARTNER_MFA_REQUIRED !== 'false';
      if (accountArea || (partnerArea && !mfaMissing)) return NextResponse.next();
      if (pathname.startsWith('/api/')) {
        return mfaMissing && partnerArea
          ? NextResponse.json({ error: 'Double authentification requise', code: 'MFA_REQUIRED' }, { status: 403 })
          : NextResponse.json({ error: 'Accès interdit' }, { status: 403 });
      }
      return NextResponse.redirect(new URL(mfaMissing ? '/account/security?mfa=required' : '/partner', request.url));
    }
    // Administrateur sans double authentification : il ne peut atteindre que la page et l'API d'activation
    // de la MFA. Le jeton est relu en base à chaque requête tant qu'elle n'est pas activée (lib/auth/options.ts).
    // ADMIN_MFA_REQUIRED=false permet de lever l'obligation en urgence (compte admin verrouillé, par exemple).
    if (token.role === 'admin' && token.mfaEnabled !== true && process.env.ADMIN_MFA_REQUIRED !== 'false') {
      const mfaSetup =
        pathname === '/account' ||
        pathname.startsWith('/account/') ||
        pathname.startsWith('/api/account/');
      if (!mfaSetup) {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json({ error: 'Double authentification requise', code: 'MFA_REQUIRED' }, { status: 403 });
        }
        return NextResponse.redirect(new URL('/account/security?mfa=required', request.url));
      }
      return NextResponse.next();
    }
    // Tant que les incidents, vulnérabilités et alertes ne sont pas rattachés à une organisation,
    // les données du tableau de bord ne doivent être lues que par l'administrateur.
    if (pathname.startsWith('/api/dashboard/') && token.role !== 'admin') {
      return NextResponse.json({ error: 'Accès interdit' }, { status: 403 });
    }
    return NextResponse.next();
  }

  // API : réponse JSON 401 (une redirection HTML vers /auth/login n'aurait aucun sens pour un client fetch)
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  // Pages : redirection vers la connexion, comme l'ancien withAuth
  const loginUrl = new URL('/auth/login', request.url);
  loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/strategie/:path*',
    '/audit/:path*',
    '/client/:path*',
    '/partner/:path*',
    '/account/:path*',
    '/api/:path*',
  ],
};
