import { createHash, randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { isLocked, recordFailure } from '@/lib/auth/login-guard';
import { sendEmailOnce } from '@/lib/email/send';
import { TRIAL_DAYS } from '@/lib/billing/plans';
import { MIN_PASSWORD_LENGTH } from '@/lib/partners/accounts';

/**
 * Inscription en libre-service (PRD V2, FR2-02) : une entreprise crée son espace, avec un essai gratuit
 * de l'offre Essentiel. Fermée par défaut : il faut SELF_SIGNUP_ENABLED=true.
 *
 * - Le compte ne peut pas se connecter avant d'avoir confirmé son adresse (lien valable 48 h).
 * - Une adresse déjà utilisée reçoit la même réponse qu'une nouvelle : pas d'énumération des comptes.
 * - Au plus 5 inscriptions par adresse IP et par quart d'heure ; champ piège contre les robots.
 */
export const VERIFICATION_TTL_MS = 48 * 60 * 60 * 1000;
const MAX_SIGNUPS_PER_IP = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isSelfSignupEnabled = () => process.env.SELF_SIGNUP_ENABLED === 'true';
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const signupKey = (ip: string) => `signup-ip:${ip}`;

export type SignupInput = { companyName?: unknown; name?: unknown; email?: unknown; password?: unknown; acceptTerms?: unknown; website?: unknown };
export type SignupResult = { ok: true } | { ok: false; status: number; error: string };

function appUrl(): string {
  return (process.env.NEXTAUTH_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export async function selfSignup(input: SignupInput, ip: string, now = new Date()): Promise<SignupResult> {
  if (!isSelfSignupEnabled()) return { ok: false, status: 404, error: 'Inscription fermée' };
  const companyName = typeof input.companyName === 'string' ? input.companyName.trim() : '';
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!companyName || companyName.length > 200) return { ok: false, status: 400, error: 'Raison sociale requise (200 caractères maximum).' };
  if (!name) return { ok: false, status: 400, error: 'Votre nom est requis.' };
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false, status: 400, error: 'Adresse e-mail invalide.' };
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, status: 400, error: `Mot de passe trop court (${MIN_PASSWORD_LENGTH} caractères minimum).` };
  if (input.acceptTerms !== true) return { ok: false, status: 400, error: 'Vous devez accepter les conditions d\'utilisation.' };

  if (await isLocked([signupKey(ip)], now)) return { ok: false, status: 429, error: 'Trop d\'inscriptions depuis cette adresse. Réessayez plus tard.' };
  await recordFailure(signupKey(ip), MAX_SIGNUPS_PER_IP, now);

  // Robot (champ caché rempli) ou adresse déjà connue : même réponse qu'un succès, rien n'est créé.
  if (typeof input.website === 'string' && input.website.trim() !== '') return { ok: true };
  if (await prisma.user.findUnique({ where: { email } })) return { ok: true };

  const token = randomBytes(32).toString('base64url');
  const organization = await prisma.organization.create({
    data: { name: companyName, plan: 'aucun', trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000) },
    select: { id: true },
  });
  const user = await prisma.user.create({
    data: {
      email,
      name,
      password: await bcrypt.hash(password, 12),
      role: 'client',
      organizationId: organization.id,
      emailVerificationRequired: true,
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpiresAt: new Date(now.getTime() + VERIFICATION_TTL_MS),
    },
    select: { id: true },
  });

  const link = `${appUrl()}/api/public/verify-email?token=${encodeURIComponent(token)}`;
  await sendEmailOnce({
    key: `signup-verify:${user.id}`,
    kind: 'signup.verify',
    organizationId: organization.id,
    to: email,
    subject: 'Confirmez votre adresse pour accéder à votre espace InfraCyb',
    text: `Bonjour ${name},\n\nPour activer votre espace de sécurité et démarrer votre essai gratuit de ${TRIAL_DAYS} jours, confirmez votre adresse en ouvrant ce lien (valable 48 heures) :\n\n${link}\n\nSi vous n'êtes pas à l'origine de cette inscription, ignorez ce message.\n\nInfraCyb`,
  }, now);
  return { ok: true };
}

/** Confirme l'adresse liée au jeton. Renvoie false si le jeton est inconnu, déjà utilisé ou expiré. */
export async function verifyEmailToken(token: unknown, now = new Date()): Promise<boolean> {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) return false;
  const user = await prisma.user.findFirst({
    where: { emailVerificationTokenHash: hashToken(token), emailVerificationRequired: true },
    select: { id: true, emailVerificationExpiresAt: true },
  });
  if (!user || !user.emailVerificationExpiresAt || new Date(user.emailVerificationExpiresAt).getTime() < now.getTime()) return false;
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerificationRequired: false, emailVerificationTokenHash: null, emailVerificationExpiresAt: null },
  });
  return true;
}
