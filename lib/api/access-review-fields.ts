import { pickDefined } from '@/lib/api/whitelist';
import { toNullableDate, toNullableEnum, toNullableNumber, toNullableString } from '@/lib/api/validators';

export const ACCESS_REVIEW_STATUSES = ['À traiter', 'En cours', 'Terminé'] as const;
type Fields = { systemName: string; identityProvider: string|null; owner: string|null; reviewDate: string; nextReviewDate: string|null; reviewedAccounts: number|null; privilegedAccounts: number|null; inactiveAccounts: number|null; mfaCoveragePercent: number|null; status: string; findings: string|null };
const KEYS: (keyof Fields)[] = ['systemName', 'identityProvider', 'owner', 'reviewDate', 'nextReviewDate', 'reviewedAccounts', 'privilegedAccounts', 'inactiveAccounts', 'mfaCoveragePercent', 'status', 'findings'];

function parseCount(value: unknown, { percent = false } = {}): number|null|undefined {
  if (value === null) return null;
  const parsed = toNullableNumber(value, { min: 0 });
  const max = percent ? 100 : 10000000;
  return typeof parsed === 'number' && Number.isInteger(parsed) && parsed <= max ? parsed : undefined;
}

export function parseAccessReviewFields(body: unknown, { isCreate }: { isCreate: boolean }) {
  const picked = pickDefined<Fields>(body, KEYS);
  const data: Record<string, unknown> = {};
  if (picked.systemName !== undefined || isCreate) {
    const name = typeof picked.systemName === 'string' ? picked.systemName.trim() : '';
    if (!name || name.length > 200) return { error: 'Le système à revoir est requis (200 caractères maximum).' };
    data.systemName = name;
  }
  for (const [field, max] of [['identityProvider', 200], ['owner', 160], ['findings', 4000]] as const) {
    if (picked[field] === undefined) continue;
    const value = toNullableString(picked[field], max);
    if (value === undefined) return { error: `Champ invalide : ${field}` };
    data[field] = value;
  }
  if (picked.reviewDate !== undefined || isCreate) {
    const value = toNullableDate(picked.reviewDate);
    if (!value) return { error: 'Date de revue requise et valide.' };
    data.reviewDate = value;
  }
  if (picked.nextReviewDate !== undefined) {
    const value = toNullableDate(picked.nextReviewDate);
    if (value === undefined) return { error: 'Prochaine revue invalide.' };
    data.nextReviewDate = value;
  }
  for (const field of ['reviewedAccounts', 'privilegedAccounts', 'inactiveAccounts', 'mfaCoveragePercent'] as const) {
    if (picked[field] === undefined) continue;
    const value = parseCount(picked[field], { percent: field === 'mfaCoveragePercent' });
    if (value === undefined) return { error: `${field === 'mfaCoveragePercent' ? 'Couverture MFA' : 'Nombre de comptes'} invalide.` };
    data[field] = value;
  }
  if (picked.status !== undefined) {
    const value = toNullableEnum(picked.status, ACCESS_REVIEW_STATUSES);
    if (value == null) return { error: 'Statut de revue invalide.' };
    data.status = value;
  } else if (isCreate) data.status = ACCESS_REVIEW_STATUSES[0];
  return { data };
}

export const ACCESS_REVIEW_SELECT = { id: true, organizationId: true, systemName: true, identityProvider: true, owner: true, reviewDate: true, nextReviewDate: true, reviewedAccounts: true, privilegedAccounts: true, inactiveAccounts: true, mfaCoveragePercent: true, status: true, findings: true, createdAt: true, updatedAt: true } as const;
