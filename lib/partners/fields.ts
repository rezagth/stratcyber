import { pickDefined } from '@/lib/api/whitelist';
import { toNullableEnum, toNullableString } from '@/lib/api/validators';

export const PARTNER_KINDS = ['Expert-comptable', 'Infogérant', 'Courtier', 'Autre'] as const;
export const PARTNER_STATUSES = ['Actif', 'Suspendu'] as const;

type Fields = { name: string; slug: string; kind: string; status: string; brandName: string | null; logoUrl: string | null; primaryColor: string | null; contactEmail: string | null };
const KEYS: (keyof Fields)[] = ['name', 'slug', 'kind', 'status', 'brandName', 'logoUrl', 'primaryColor', 'contactEmail'];

/** Valide les champs d'un partenaire (création ou modification par l'administrateur InfraCyb). */
export function parsePartnerFields(body: unknown, { isCreate }: { isCreate: boolean }) {
  const picked = pickDefined<Fields>(body, KEYS);
  const data: Record<string, unknown> = {};
  if (picked.name !== undefined || isCreate) {
    const name = typeof picked.name === 'string' ? picked.name.trim() : '';
    if (!name || name.length > 160) return { error: 'Nom du partenaire requis (160 caractères maximum).' };
    data.name = name;
  }
  if (picked.slug !== undefined || isCreate) {
    const slug = typeof picked.slug === 'string' ? picked.slug.trim().toLowerCase() : '';
    if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(slug)) {
      return { error: 'Identifiant invalide : lettres minuscules, chiffres et tirets, 40 caractères maximum.' };
    }
    data.slug = slug;
  }
  if (picked.kind !== undefined) {
    const v = toNullableEnum(picked.kind, PARTNER_KINDS);
    if (!v) return { error: 'Type de partenaire invalide.' };
    data.kind = v;
  } else if (isCreate) data.kind = PARTNER_KINDS[0];
  if (picked.status !== undefined) {
    const v = toNullableEnum(picked.status, PARTNER_STATUSES);
    if (!v) return { error: 'Statut invalide.' };
    data.status = v;
  } else if (isCreate) data.status = PARTNER_STATUSES[0];
  if (picked.brandName !== undefined) {
    const v = toNullableString(picked.brandName, 120);
    if (v === undefined) return { error: 'Nom de marque invalide.' };
    data.brandName = v;
  }
  if (picked.logoUrl !== undefined) {
    const v = toNullableString(picked.logoUrl, 500);
    if (v === undefined || (v !== null && !/^https:\/\/[^\s"'<>]+$/.test(v))) return { error: 'Le logo doit être une adresse https.' };
    data.logoUrl = v;
  }
  if (picked.primaryColor !== undefined) {
    const v = toNullableString(picked.primaryColor, 7);
    if (v === undefined || (v !== null && !/^#[0-9A-Fa-f]{6}$/.test(v))) return { error: 'Couleur invalide (format #RRGGBB).' };
    data.primaryColor = v;
  }
  if (picked.contactEmail !== undefined) {
    const v = toNullableString(picked.contactEmail, 254);
    if (v === undefined || (v !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))) return { error: 'Email de contact invalide.' };
    data.contactEmail = v === null ? null : v.toLowerCase();
  }
  return { data };
}

export const PARTNER_SELECT = {
  id: true, name: true, slug: true, kind: true, status: true, brandName: true, logoUrl: true,
  primaryColor: true, contactEmail: true, createdAt: true, updatedAt: true,
} as const;
