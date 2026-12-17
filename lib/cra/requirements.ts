export const CRA_REQUIREMENTS = [
  { code: 'CRA-SCOPE', article: 'Articles 2–3', group: 'Périmètre', title: 'Périmètre et rôle économique', description: 'Documenter le rôle de l’organisation, la destination du produit, sa mise à disposition sur le marché de l’Union et les éventuelles exclusions.' },
  { code: 'CRA-PRODUCT', article: 'Annexe VII', group: 'Dossier technique', title: 'Description et identification du produit', description: 'Décrire le produit, son usage prévu, ses versions pertinentes, ses fonctionnalités et les éléments qui permettent de l’identifier.' },
  { code: 'CRA-RISK', article: 'Article 13(2)', group: 'Conception sécurisée', title: 'Évaluation des risques cyber du produit', description: 'Évaluer les risques cyber et en tenir compte pendant la planification, la conception, le développement, la production, la livraison et la maintenance.' },
  { code: 'CRA-SECURE', article: 'Annexe I, partie I', group: 'Conception sécurisée', title: 'Exigences essentielles de cybersécurité', description: 'Relier les exigences applicables aux mesures de sécurité du produit, notamment sécurité par défaut, contrôle d’accès, protection des données et mises à jour.' },
  { code: 'CRA-SUPPLY', article: 'Article 13(5)', group: 'Chaîne logicielle', title: 'Diligence sur les composants tiers', description: 'Identifier les composants intégrés et documenter les vérifications faites pour que ces composants ne compromettent pas la cybersécurité du produit.' },
  { code: 'CRA-SBOM', article: 'Annexe I, partie II', group: 'Chaîne logicielle', title: 'Inventaire des composants logiciels', description: 'Préparer un SBOM exploitable couvrant au minimum les dépendances de premier niveau, selon les exigences applicables.' },
  { code: 'CRA-VULN', article: 'Annexe I, partie II', group: 'Vulnérabilités', title: 'Processus de traitement des vulnérabilités', description: 'Décrire la réception des signalements, le triage, la correction, la publication des correctifs et la coordination de divulgation.' },
  { code: 'CRA-UPDATES', article: 'Annexe I, partie II', group: 'Vulnérabilités', title: 'Correctifs de sécurité', description: 'Documenter la disponibilité et la diffusion des correctifs, y compris les mécanismes de distribution automatique lorsqu’ils sont appropriés.' },
  { code: 'CRA-SUPPORT', article: 'Article 13(8)', group: 'Cycle de vie', title: 'Période de support annoncée', description: 'Définir et justifier la période de support du produit et rendre sa date de fin clairement disponible. Ne pas appliquer une durée forfaitaire sans analyse du produit.' },
  { code: 'CRA-REPORT', article: 'Article 14', group: 'Vulnérabilités', title: 'Signalement des vulnérabilités et incidents', description: 'Préparer le processus de signalement des vulnérabilités activement exploitées et incidents graves, avec responsables et délais réglementaires.' },
  { code: 'CRA-TEST', article: 'Annexe VII', group: 'Dossier technique', title: 'Résultats des vérifications et essais', description: 'Réunir les résultats pertinents de tests, analyses, évaluations et justifications des mesures appliquées au produit.' },
  { code: 'CRA-TECHDOC', article: 'Article 31, Annexe VII', group: 'Dossier technique', title: 'Documentation technique', description: 'Assembler la documentation requise avant la mise sur le marché et la maintenir à jour pendant la période applicable.' },
  { code: 'CRA-ASSESS', article: 'Article 32, Annexe VIII', group: 'Conformité', title: 'Procédure d’évaluation de conformité', description: 'Déterminer et documenter la procédure applicable en fonction du produit, de sa catégorie et des normes ou spécifications utilisées.' },
  { code: 'CRA-DECL', article: 'Articles 13 et 28', group: 'Conformité', title: 'Déclaration UE et marquage CE', description: 'Préparer les éléments de déclaration UE de conformité et de marquage CE lorsque les conditions applicables sont remplies.' },
  { code: 'CRA-USER', article: 'Annexe II', group: 'Information utilisateur', title: 'Instructions et informations de sécurité', description: 'Fournir aux utilisateurs les informations nécessaires à l’installation, l’utilisation sécurisée, la réception des mises à jour et la période de support.' },
] as const;

export const CRA_REQUIREMENT_STATUSES = ['À évaluer', 'En cours', 'À corriger', 'Documenté', 'Non applicable'] as const;

export function parseDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function boundedText(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > max) return undefined;
  return value.trim() || null;
}
