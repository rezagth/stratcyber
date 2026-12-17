import { getProviderIdentity } from '@/lib/contract/provider';

/** Texte affiché à la place d'une information légale absente : jamais de valeur inventée. */
export const MISSING = 'à compléter';

/**
 * Identité de l'éditeur pour les mentions légales et la politique de confidentialité.
 * Mêmes variables que le générateur de contrat (INFRACYB_*), lues à chaque requête.
 */
export function getLegalIdentity(env: NodeJS.ProcessEnv = process.env) {
  const id = getProviderIdentity(env);
  return {
    legalName: id.legalName ?? MISSING,
    representative: id.representative ?? MISSING,
    siret: id.siret ?? MISSING,
    address: id.address ?? MISSING,
    email: id.email,
    /** Vrai si une des informations obligatoires manque (affiché en avertissement à l'admin seulement). */
    incomplete: !id.legalName || !id.siret || !id.address || !id.email || !id.representative,
  };
}

/** Durées de conservation appliquées par le code (voir lib/retention.ts). */
export const RETENTION = {
  activityLogMonths: 12,
  loginAttemptHours: 24,
} as const;
