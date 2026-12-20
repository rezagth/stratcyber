/**
 * Test d'éligibilité NIS2 (directive (UE) 2022/2555), indicatif.
 *
 * Règles appliquées : secteurs des annexes I (haute criticité) et II (autres secteurs critiques),
 * seuils de taille de la recommandation 2003/361/CE (moyenne entreprise : 50 salariés ou plus, ou
 * chiffre d'affaires ET bilan annuels supérieurs à 10 M€ ; grande : 250 salariés ou plus, ou chiffre
 * d'affaires supérieur à 50 M€ ET bilan supérieur à 43 M€), et quelques entités visées quelle que soit
 * leur taille (article 2, paragraphe 2).
 *
 * Limites : la désignation au cas par cas par l'autorité nationale, les liens de groupe et la loi
 * française de transposition ne sont pas modélisés. Le résultat est toujours à confirmer avec un juriste.
 */
export type Nis2Annex = 'I' | 'II';
export type Nis2Sector = { code: string; label: string; annex: Nis2Annex; anySize?: 'essential' | 'medium_essential' };

export const NIS2_SECTORS: readonly Nis2Sector[] = [
  { code: 'energie', label: 'Énergie (électricité, gaz, pétrole, hydrogène, réseaux de chaleur)', annex: 'I' },
  { code: 'transports', label: 'Transports (aérien, ferroviaire, maritime et fluvial, routier)', annex: 'I' },
  { code: 'banque', label: 'Secteur bancaire', annex: 'I' },
  { code: 'infrastructures-marches-financiers', label: 'Infrastructures des marchés financiers', annex: 'I' },
  { code: 'sante', label: 'Santé (établissements de soins, laboratoires, fabrication de produits pharmaceutiques)', annex: 'I' },
  { code: 'eau-potable', label: 'Eau potable', annex: 'I' },
  { code: 'eaux-usees', label: 'Eaux usées', annex: 'I' },
  { code: 'infrastructure-numerique', label: 'Infrastructure numérique (cloud, centres de données, réseaux de diffusion de contenu, points d\'échange internet)', annex: 'I' },
  { code: 'communications-electroniques', label: 'Réseaux ou services de communications électroniques publics', annex: 'I', anySize: 'medium_essential' },
  { code: 'services-confiance', label: 'Prestataire de services de confiance', annex: 'I', anySize: 'essential' },
  { code: 'dns-tld', label: 'Fournisseur de services DNS ou registre de noms de domaine de premier niveau', annex: 'I', anySize: 'essential' },
  { code: 'services-tic-geres', label: 'Gestion des services TIC entre entreprises (infogérance, services de sécurité gérés)', annex: 'I' },
  { code: 'administration-publique', label: 'Administration publique', annex: 'I' },
  { code: 'espace', label: 'Espace', annex: 'I' },
  { code: 'postal', label: 'Services postaux et d\'expédition', annex: 'II' },
  { code: 'dechets', label: 'Gestion des déchets', annex: 'II' },
  { code: 'chimie', label: 'Fabrication, production et distribution de produits chimiques', annex: 'II' },
  { code: 'alimentaire', label: 'Production, transformation et distribution des denrées alimentaires', annex: 'II' },
  { code: 'fabrication', label: 'Fabrication (dispositifs médicaux, électronique, équipements électriques, machines, véhicules)', annex: 'II' },
  { code: 'fournisseurs-numeriques', label: 'Fournisseurs numériques (places de marché, moteurs de recherche, réseaux sociaux)', annex: 'II' },
  { code: 'recherche', label: 'Organismes de recherche', annex: 'II' },
  { code: 'autre', label: 'Autre secteur (non listé par NIS2)', annex: 'II' },
];

export type Nis2Input = {
  sectorCode: string;
  employees?: number | null;
  annualTurnoverEur?: number | null;
  balanceSheetEur?: number | null;
  /** L'entreprise fait partie d'un groupe : la taille s'apprécie alors au niveau du groupe. */
  partOfGroup?: boolean;
};

export type Nis2Size = 'petite' | 'moyenne' | 'grande' | 'inconnue';
export type Nis2Result = {
  category: 'Entité essentielle' | 'Entité importante' | 'Non concernée directement' | 'Incertain';
  applicability: 'Oui' | 'Non' | 'Incertain';
  size: Nis2Size;
  reasons: string[];
};

const known = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Taille selon la recommandation 2003/361/CE ; « inconnue » si les données ne permettent pas de trancher. */
export function enterpriseSize(input: Pick<Nis2Input, 'employees' | 'annualTurnoverEur' | 'balanceSheetEur'>): Nis2Size {
  const { employees, annualTurnoverEur: turnover, balanceSheetEur: balance } = input;
  if (known(employees) && employees >= 250) return 'grande';
  if (known(turnover) && known(balance) && turnover > 50_000_000 && balance > 43_000_000) return 'grande';
  if (known(employees) && employees >= 50) return 'moyenne';
  if (known(turnover) && known(balance) && turnover > 10_000_000 && balance > 10_000_000) return 'moyenne';
  // Moins de 50 salariés : petite seulement si l'un des deux plafonds financiers est respecté (connu).
  if (known(employees) && ((known(turnover) && turnover <= 10_000_000) || (known(balance) && balance <= 10_000_000))) return 'petite';
  return 'inconnue';
}

export function assessNis2(input: Nis2Input): Nis2Result {
  const sector = NIS2_SECTORS.find((s) => s.code === input.sectorCode);
  const size = enterpriseSize(input);
  const reasons: string[] = [];
  const result = (category: Nis2Result['category'], applicability: Nis2Result['applicability']): Nis2Result => {
    reasons.push('Résultat indicatif : à confirmer avec un juriste et selon la loi française de transposition.');
    return { category, applicability, size, reasons };
  };

  if (!sector) {
    reasons.push('Secteur non renseigné ou inconnu.');
    return result('Incertain', 'Incertain');
  }
  if (sector.code === 'autre') {
    reasons.push('Le secteur déclaré ne figure pas dans les annexes I et II de NIS2.');
    reasons.push('L\'entreprise peut toutefois être concernée indirectement : ses clients soumis à NIS2 doivent sécuriser leur chaîne d\'approvisionnement.');
    return result('Non concernée directement', 'Non');
  }
  reasons.push(`Secteur : ${sector.label} (annexe ${sector.annex}).`);

  if (sector.anySize === 'essential') {
    reasons.push('Cette activité est visée quelle que soit la taille de l\'entreprise (article 2, paragraphe 2).');
    return result('Entité essentielle', 'Oui');
  }
  if (sector.anySize === 'medium_essential') {
    if (size === 'grande' || size === 'moyenne') {
      reasons.push('Fournisseur de communications électroniques publiques de taille moyenne ou plus : entité essentielle.');
      return result('Entité essentielle', 'Oui');
    }
    reasons.push('Fournisseur de communications électroniques publiques : visé quelle que soit sa taille.');
    return result('Entité importante', 'Oui');
  }

  if (size === 'inconnue') {
    reasons.push('Effectif ou données financières insuffisants pour déterminer la taille de l\'entreprise.');
    return result('Incertain', 'Incertain');
  }
  reasons.push(`Taille estimée : ${size} entreprise.`);
  if (size === 'petite') {
    if (input.partOfGroup) {
      reasons.push('L\'entreprise appartient à un groupe : la taille doit être appréciée au niveau du groupe.');
      return result('Incertain', 'Incertain');
    }
    reasons.push('Les petites entreprises sont en principe hors du champ, sauf désignation par l\'autorité nationale.');
    return result('Non concernée directement', 'Non');
  }
  if (sector.annex === 'I' && size === 'grande') return result('Entité essentielle', 'Oui');
  return result('Entité importante', 'Oui');
}

/** Valide une entrée venant d'une requête. Renvoie un message d'erreur ou l'entrée normalisée. */
export function parseNis2Input(body: unknown): { error: string } | { input: Nis2Input } {
  if (!body || typeof body !== 'object') return { error: 'Corps de requête invalide.' };
  const b = body as Record<string, unknown>;
  if (typeof b.sectorCode !== 'string' || !NIS2_SECTORS.some((s) => s.code === b.sectorCode)) {
    return { error: 'Secteur invalide.' };
  }
  const num = (v: unknown, max: number) => (v === undefined || v === null ? null : typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined);
  const employees = num(b.employees, 10_000_000);
  const annualTurnoverEur = num(b.annualTurnoverEur, 1e13);
  const balanceSheetEur = num(b.balanceSheetEur, 1e13);
  if (employees === undefined || (employees !== null && !Number.isInteger(employees))) return { error: 'Effectif invalide.' };
  if (annualTurnoverEur === undefined) return { error: 'Chiffre d\'affaires invalide.' };
  if (balanceSheetEur === undefined) return { error: 'Total du bilan invalide.' };
  if (b.partOfGroup !== undefined && typeof b.partOfGroup !== 'boolean') return { error: 'Champ « groupe » invalide.' };
  return { input: { sectorCode: b.sectorCode, employees, annualTurnoverEur, balanceSheetEur, partOfGroup: b.partOfGroup === true } };
}
