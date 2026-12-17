import { describe, expect, it } from 'vitest';
import { latestReviewPerSystem, overdueAccessReviews } from '@/lib/access-reviews/overdue';
import { parseAccessReviewFields } from '@/lib/api/access-review-fields';

const d = (value: string) => new Date(value);
const NOW = d('2026-12-17T12:00:00Z');

describe('échéances des revues d’accès', () => {
  it('ne garde que la revue la plus récente de chaque système (casse et espaces ignorés)', () => {
    const rows = [
      { id: 'old', systemName: 'Microsoft 365', reviewDate: d('2026-01-10'), nextReviewDate: d('2026-07-10') },
      { id: 'new', systemName: ' microsoft 365 ', reviewDate: d('2026-08-01'), nextReviewDate: d('2027-02-01') },
      { id: 'other', systemName: 'VPN', reviewDate: d('2026-03-01'), nextReviewDate: null },
    ];
    expect(latestReviewPerSystem(rows).map((r) => r.id).sort()).toEqual(['new', 'other']);
  });

  it('n’alerte pas sur une ancienne revue déjà renouvelée', () => {
    const rows = [
      { systemName: 'Entra ID', reviewDate: d('2026-01-10'), nextReviewDate: d('2026-07-10') },
      { systemName: 'Entra ID', reviewDate: d('2026-08-01'), nextReviewDate: d('2027-02-01') },
    ];
    expect(overdueAccessReviews(rows, NOW)).toHaveLength(0);
  });

  it('alerte quand la dernière revue d’un système a dépassé sa prochaine échéance', () => {
    const rows = [
      { systemName: 'Entra ID', reviewDate: d('2026-01-10'), nextReviewDate: d('2026-07-10') },
      { systemName: 'ERP', reviewDate: d('2026-10-01'), nextReviewDate: d('2027-04-01') },
      { systemName: 'VPN', reviewDate: d('2026-02-01'), nextReviewDate: null },
    ];
    expect(overdueAccessReviews(rows, NOW).map((r) => r.systemName)).toEqual(['Entra ID']);
  });
});

describe('validation des champs d’une revue d’accès', () => {
  it('exige un système et une date de revue à la création, statut par défaut « À traiter »', () => {
    expect(parseAccessReviewFields({ reviewDate: '2026-12-01' }, { isCreate: true })).toHaveProperty('error');
    expect(parseAccessReviewFields({ systemName: 'ERP' }, { isCreate: true })).toHaveProperty('error');
    const ok = parseAccessReviewFields({ systemName: ' ERP ', reviewDate: '2026-12-01' }, { isCreate: true });
    expect(ok).toHaveProperty('data');
    expect((ok as { data: Record<string, unknown> }).data).toMatchObject({ systemName: 'ERP', status: 'À traiter' });
  });

  it('refuse une couverture MFA hors 0–100, un nombre négatif ou décimal, un statut inconnu', () => {
    const base = { systemName: 'ERP', reviewDate: '2026-12-01' };
    expect(parseAccessReviewFields({ ...base, mfaCoveragePercent: 101 }, { isCreate: true })).toHaveProperty('error');
    expect(parseAccessReviewFields({ ...base, privilegedAccounts: -1 }, { isCreate: true })).toHaveProperty('error');
    expect(parseAccessReviewFields({ ...base, inactiveAccounts: 2.5 }, { isCreate: true })).toHaveProperty('error');
    expect(parseAccessReviewFields({ ...base, status: 'Validé' }, { isCreate: true })).toHaveProperty('error');
    expect(parseAccessReviewFields({ ...base, mfaCoveragePercent: 100, privilegedAccounts: 0 }, { isCreate: true })).toHaveProperty('data');
  });

  it('accepte de remettre un volume à null et ignore les champs inconnus en mise à jour', () => {
    const res = parseAccessReviewFields({ inactiveAccounts: null, organizationId: 'autre-client' }, { isCreate: false });
    expect(res).toEqual({ data: { inactiveAccounts: null } });
  });
});
