/**
 * Offres StratCyber (PRD V2, 20/12/2026) et fonctions qu'elles ouvrent.
 *
 * La décision d'accès se prend TOUJOURS côté serveur à partir de `Organization.plan`, jamais à partir
 * d'une valeur envoyée par le navigateur. Les modules existants (audit, plan d'action, contrôles...)
 * ne dépendent pas encore de l'offre : seules les fonctions V2 listées ici sont filtrées.
 * Les prix sont indicatifs (grille à valider, tâche Notion « Valider la grille »).
 */
export const PLANS = ['aucun', 'essentiel', 'pro', 'rssi'] as const;
export type Plan = (typeof PLANS)[number];

export const FEATURES = [
  'self_audit',
  'evidence_dossier',
  'action_plan_tracking',
  'policies',
  'evidence_register',
  'questionnaire_assist',
  'trust_page',
  'external_scan',
  'ciso_service',
] as const;
export type Feature = (typeof FEATURES)[number];

export const PLAN_DETAILS: Record<Plan, { label: string; monthlyPriceEurHt: number | null; features: readonly Feature[] }> = {
  aucun: { label: 'Aucune offre', monthlyPriceEurHt: null, features: [] },
  essentiel: {
    label: 'Essentiel',
    monthlyPriceEurHt: 99,
    features: ['self_audit', 'evidence_dossier', 'action_plan_tracking', 'policies', 'evidence_register'],
  },
  pro: {
    label: 'Pro',
    monthlyPriceEurHt: 249,
    features: ['self_audit', 'evidence_dossier', 'action_plan_tracking', 'policies', 'evidence_register', 'questionnaire_assist', 'trust_page', 'external_scan'],
  },
  rssi: {
    label: 'RSSI externalisé',
    monthlyPriceEurHt: 690, // « à partir de », grille du CRM
    features: ['self_audit', 'evidence_dossier', 'action_plan_tracking', 'policies', 'evidence_register', 'questionnaire_assist', 'trust_page', 'external_scan', 'ciso_service'],
  },
};

/** Prix de gros mensuel facturé au partenaire par client final actif, et minimum facturé. */
export const PARTNER_PRICE_PER_CLIENT_EUR_HT = 49;
export const PARTNER_MINIMUM_CLIENTS = 5;

export function isPlan(value: unknown): value is Plan {
  return typeof value === 'string' && (PLANS as readonly string[]).includes(value);
}

/** Normalise une valeur lue en base : toute valeur inconnue vaut « aucun » (jamais un accès par défaut). */
export function toPlan(value: unknown): Plan {
  return isPlan(value) ? value : 'aucun';
}

export function planAllows(plan: unknown, feature: Feature): boolean {
  return PLAN_DETAILS[toPlan(plan)].features.includes(feature);
}

/** Montant mensuel HT facturé à un partenaire pour `activeClients` clients finaux actifs. */
export function partnerMonthlyAmount(activeClients: number): number {
  const billable = Math.max(Math.max(0, Math.floor(activeClients)), PARTNER_MINIMUM_CLIENTS);
  return billable * PARTNER_PRICE_PER_CLIENT_EUR_HT;
}

/** Durée de l'essai gratuit ouvert à l'inscription en libre-service. */
export const TRIAL_DAYS = 14;

/**
 * Offre réellement applicable : pendant l'essai, une organisation sans offre bénéficie de l'offre Essentiel.
 * À utiliser à la place de `plan` partout où un droit est vérifié.
 */
export function effectivePlan(org: { plan?: unknown; trialEndsAt?: Date | string | null }, now = new Date()): Plan {
  const plan = toPlan(org.plan);
  if (plan !== 'aucun' || !org.trialEndsAt) return plan;
  return new Date(org.trialEndsAt).getTime() > now.getTime() ? 'essentiel' : 'aucun';
}

export function organizationAllows(org: { plan?: unknown; trialEndsAt?: Date | string | null }, feature: Feature, now = new Date()): boolean {
  return PLAN_DETAILS[effectivePlan(org, now)].features.includes(feature);
}
