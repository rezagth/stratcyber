import { pickDefined } from '@/lib/api/whitelist';
import { toNullableDate, toNullableEnum, toNullableNumber, toNullableString } from '@/lib/api/validators';

export const ASSET_TYPES = ['Application', 'Infrastructure', 'Cloud', 'Poste', 'Réseau', 'Données', 'Service externalisé', 'Autre'] as const;
export const CRITICALITIES = ['Faible', 'Moyenne', 'Haute', 'Critique'] as const;
export const ASSET_STATUSES = ['Actif', 'Inactif', 'En projet'] as const;
export const SERVICE_STATUSES = ['Actif', 'Inactif'] as const;

const ASSET_FIELDS = ['name', 'assetType', 'environment', 'criticality', 'owner', 'provider', 'dataClassification', 'internetExposed', 'status', 'lastReviewedAt', 'notes'] as const;
const SERVICE_FIELDS = ['name', 'owner', 'criticality', 'rtoHours', 'rpoHours', 'dependencies', 'recoveryProcedure', 'lastExerciseAt', 'nextExerciseAt', 'exerciseResult', 'status'] as const;

function parseHours(value: unknown): number | null | undefined {
  const parsed = toNullableNumber(value, { min: 0 });
  return parsed === null || (typeof parsed === 'number' && Number.isInteger(parsed) && parsed <= 8760) ? parsed : undefined;
}

export function parseAssetFields(body: unknown, { isCreate }: { isCreate: boolean }) {
  const fields = pickDefined<Record<(typeof ASSET_FIELDS)[number], unknown>>(body, [...ASSET_FIELDS]);
  const data: Record<string, unknown> = {};
  if (fields.name !== undefined || isCreate) {
    const name = typeof fields.name === 'string' ? fields.name.trim() : '';
    if (!name || name.length > 200) return { error: 'Le nom de l’actif est requis (200 caractères maximum).' };
    data.name = name;
  }
  for (const [field, max] of [['environment', 120], ['owner', 160], ['provider', 200], ['dataClassification', 120], ['notes', 3000]] as const) {
    if (fields[field] === undefined) continue;
    const value = toNullableString(fields[field], max);
    if (value === undefined) return { error: `Champ invalide : ${field}` };
    data[field] = value;
  }
  if (fields.assetType !== undefined) {
    const value = toNullableEnum(fields.assetType, ASSET_TYPES);
    if (value == null) return { error: 'Type d’actif invalide.' };
    data.assetType = value;
  } else if (isCreate) data.assetType = 'Application';
  if (fields.criticality !== undefined) {
    const value = toNullableEnum(fields.criticality, CRITICALITIES);
    if (value == null) return { error: 'Criticité invalide.' };
    data.criticality = value;
  } else if (isCreate) data.criticality = 'Moyenne';
  if (fields.status !== undefined) {
    const value = toNullableEnum(fields.status, ASSET_STATUSES);
    if (value == null) return { error: 'Statut d’actif invalide.' };
    data.status = value;
  } else if (isCreate) data.status = 'Actif';
  if (fields.internetExposed !== undefined) {
    if (typeof fields.internetExposed !== 'boolean') return { error: 'Exposition Internet invalide.' };
    data.internetExposed = fields.internetExposed;
  } else if (isCreate) data.internetExposed = false;
  if (fields.lastReviewedAt !== undefined) {
    const value = toNullableDate(fields.lastReviewedAt);
    if (value === undefined) return { error: 'Date de revue invalide.' };
    data.lastReviewedAt = value;
  }
  return { data };
}

export function parseCriticalServiceFields(body: unknown, { isCreate }: { isCreate: boolean }) {
  const fields = pickDefined<Record<(typeof SERVICE_FIELDS)[number], unknown>>(body, [...SERVICE_FIELDS]);
  const data: Record<string, unknown> = {};
  if (fields.name !== undefined || isCreate) {
    const name = typeof fields.name === 'string' ? fields.name.trim() : '';
    if (!name || name.length > 200) return { error: 'Le nom du service métier est requis (200 caractères maximum).' };
    data.name = name;
  }
  for (const [field, max] of [['owner', 160], ['dependencies', 2000], ['recoveryProcedure', 4000], ['exerciseResult', 1000]] as const) {
    if (fields[field] === undefined) continue;
    const value = toNullableString(fields[field], max);
    if (value === undefined) return { error: `Champ invalide : ${field}` };
    data[field] = value;
  }
  if (fields.criticality !== undefined) {
    const value = toNullableEnum(fields.criticality, CRITICALITIES);
    if (value == null) return { error: 'Criticité invalide.' };
    data.criticality = value;
  } else if (isCreate) data.criticality = 'Moyenne';
  for (const field of ['rtoHours', 'rpoHours'] as const) {
    if (fields[field] === undefined) continue;
    const value = parseHours(fields[field]);
    if (value === undefined) return { error: `${field === 'rtoHours' ? 'RTO' : 'RPO'} invalide (0 à 8 760 heures, nombre entier).` };
    data[field] = value;
  }
  for (const field of ['lastExerciseAt', 'nextExerciseAt'] as const) {
    if (fields[field] === undefined) continue;
    const value = toNullableDate(fields[field]);
    if (value === undefined) return { error: `Date invalide : ${field}` };
    data[field] = value;
  }
  if (fields.status !== undefined) {
    const value = toNullableEnum(fields.status, SERVICE_STATUSES);
    if (value == null) return { error: 'Statut invalide.' };
    data.status = value;
  } else if (isCreate) data.status = 'Actif';
  return { data };
}

export const ASSET_SELECT = { id: true, organizationId: true, name: true, assetType: true, environment: true, criticality: true, owner: true, provider: true, dataClassification: true, internetExposed: true, status: true, lastReviewedAt: true, notes: true, createdAt: true, updatedAt: true } as const;
export const CRITICAL_SERVICE_SELECT = { id: true, organizationId: true, name: true, owner: true, criticality: true, rtoHours: true, rpoHours: true, dependencies: true, recoveryProcedure: true, lastExerciseAt: true, nextExerciseAt: true, exerciseResult: true, status: true, createdAt: true, updatedAt: true } as const;
