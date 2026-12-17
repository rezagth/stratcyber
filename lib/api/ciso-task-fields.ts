import { pickDefined } from '@/lib/api/whitelist';
import { toNullableDate, toNullableEnum, toNullableString } from '@/lib/api/validators';

export const CISO_TASK_CATEGORIES = ['Mission RSSI', 'Gouvernance', 'Risque', 'Conformité', 'Incident', 'Vulnérabilité', 'Fournisseur', 'Continuité', 'Identité', 'Livrable', 'Autre'] as const;
export const CISO_TASK_PRIORITIES = ['Basse', 'Normale', 'Haute', 'Critique'] as const;
export const CISO_TASK_STATUSES = ['À faire', 'En cours', 'En attente', 'Terminé', 'Annulé'] as const;

type Fields = { title: string; description: string|null; category: string; priority: string; status: string; owner: string|null; dueDate: string|null };
const FIELDS: (keyof Fields)[] = ['title', 'description', 'category', 'priority', 'status', 'owner', 'dueDate'];

export function parseCisoTaskFields(body: unknown, { isCreate }: { isCreate: boolean }) {
  const picked = pickDefined<Fields>(body, FIELDS);
  const data: Record<string, unknown> = {};
  if (picked.title !== undefined || isCreate) {
    const title = typeof picked.title === 'string' ? picked.title.trim() : '';
    if (!title || title.length > 240) return { error: 'Le titre est requis (240 caractères maximum).' };
    data.title = title;
  }
  if (picked.description !== undefined) {
    const value = toNullableString(picked.description, 4000);
    if (value === undefined) return { error: 'Description invalide.' };
    data.description = value;
  }
  for (const [field, values] of [['category', CISO_TASK_CATEGORIES], ['priority', CISO_TASK_PRIORITIES], ['status', CISO_TASK_STATUSES]] as const) {
    if (picked[field] !== undefined) {
      const value = toNullableEnum(picked[field], values);
      if (value == null) return { error: `Valeur invalide pour ${field}.` };
      data[field] = value;
    } else if (isCreate) data[field] = field === 'category' ? CISO_TASK_CATEGORIES[0] : field === 'priority' ? CISO_TASK_PRIORITIES[1] : CISO_TASK_STATUSES[0];
  }
  if (picked.owner !== undefined) {
    const value = toNullableString(picked.owner, 160);
    if (value === undefined) return { error: 'Responsable invalide.' };
    data.owner = value;
  }
  if (picked.dueDate !== undefined) {
    const value = toNullableDate(picked.dueDate);
    if (value === undefined) return { error: 'Échéance invalide.' };
    data.dueDate = value;
  }
  return { data };
}
