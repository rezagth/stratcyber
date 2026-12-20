import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';

export const MIN_PASSWORD_LENGTH = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AccountInput = { email: unknown; password: unknown; name: unknown };
type Target = { role: 'client'; organizationId: string } | { role: 'partner'; partnerId: string };

/**
 * Crée un compte rattaché soit à une organisation (client), soit à un partenaire.
 * L'appelant a déjà vérifié qu'il a le droit de créer un compte pour cette cible.
 * Renvoie `{ error, status }` si l'entrée est invalide ; aucun mot de passe n'est journalisé.
 */
export async function createScopedAccount(input: AccountInput, target: Target) {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 120) : null;
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: 'Email invalide', status: 400 } as const;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Mot de passe trop court (${MIN_PASSWORD_LENGTH} caractères minimum)`, status: 400 } as const;
  }
  if (await prisma.user.findUnique({ where: { email } })) return { error: 'Cet email est déjà utilisé', status: 400 } as const;

  const user = await prisma.user.create({
    data: {
      email,
      password: await bcrypt.hash(password, 12),
      name,
      role: target.role,
      organizationId: target.role === 'client' ? target.organizationId : null,
      partnerId: target.role === 'partner' ? target.partnerId : null,
    },
    select: { id: true, email: true, name: true, role: true, organizationId: true, partnerId: true, createdAt: true },
  });
  return { user } as const;
}
