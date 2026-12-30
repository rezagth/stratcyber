import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { clearFailures, emailKey, isLocked, recordFailure } from '@/lib/auth/login-guard';
import { hashToken } from '@/lib/auth/signup';
import { sendEmailOnce } from '@/lib/email/send';
import { MIN_PASSWORD_LENGTH } from '@/lib/partners/accounts';

/**
 * Mot de passe oublié.
 * - La demande répond toujours la même chose, que le compte existe ou non (pas d'énumération).
 * - Jeton à usage unique, valable une heure ; seule son empreinte est stockée.
 * - Au plus 5 demandes par adresse IP et 3 par adresse e-mail par quart d'heure.
 * - Changer le mot de passe ne désactive pas la double authentification : elle reste demandée à la connexion.
 */
export const RESET_TTL_MS = 60 * 60 * 1000;
const resetIpKey = (ip: string) => `reset-ip:${ip}`;
const resetEmailKey = (email: string) => `reset-email:${email}`;

function appUrl(): string {
  return (process.env.NEXTAUTH_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export async function requestPasswordReset(rawEmail: unknown, ip: string, now = new Date()): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!email || email.length > 254) return { ok: false, status: 400, error: 'Adresse e-mail invalide.' };
  if (await isLocked([resetIpKey(ip), resetEmailKey(email)], now)) {
    return { ok: false, status: 429, error: 'Trop de demandes. Réessayez dans 15 minutes.' };
  }
  await recordFailure(resetIpKey(ip), 5, now);
  await recordFailure(resetEmailKey(email), 3, now);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { ok: true };

  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: new Date(now.getTime() + RESET_TTL_MS) },
  });
  const link = `${appUrl()}/auth/nouveau-mot-de-passe?token=${encodeURIComponent(token)}`;
  await sendEmailOnce({
    key: `password-reset:${user.id}:${tokenHash.slice(0, 16)}`,
    kind: 'password.reset',
    organizationId: user.organizationId ?? null,
    to: user.email,
    subject: 'Réinitialisation de votre mot de passe InfraCyb',
    text: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable une heure, utilisable une seule fois) :\n\n${link}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe actuel reste valable.\n\nInfraCyb`,
  }, now);
  return { ok: true };
}

export async function confirmPasswordReset(token: unknown, password: unknown, now = new Date()): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, status: 400, error: `Mot de passe trop court (${MIN_PASSWORD_LENGTH} caractères minimum).` };
  }
  if (password.length > 200) return { ok: false, status: 400, error: 'Mot de passe trop long.' };
  const invalid = { ok: false, status: 400, error: 'Lien invalide ou expiré : refaites une demande.' } as const;
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) return invalid;
  const user = await prisma.user.findFirst({
    where: { passwordResetTokenHash: hashToken(token) },
    select: { id: true, email: true, passwordResetExpiresAt: true },
  });
  if (!user || !user.passwordResetExpiresAt || new Date(user.passwordResetExpiresAt).getTime() < now.getTime()) return invalid;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await bcrypt.hash(password, 12),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      // Recevoir le lien prouve la maîtrise de l'adresse : une inscription non confirmée l'est désormais.
      emailVerificationRequired: false,
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
    },
  });
  await clearFailures(emailKey(user.email));
  return { ok: true };
}
