import { describe, expect, it } from 'vitest';
import { isPlan, partnerMonthlyAmount, planAllows, toPlan } from '@/lib/billing/plans';

describe('offres et droits (lib/billing/plans)', () => {
  it('une valeur inconnue ne donne jamais accès à une fonction', () => {
    expect(toPlan('premium')).toBe('aucun');
    expect(toPlan(undefined)).toBe('aucun');
    expect(planAllows('premium', 'trust_page')).toBe(false);
    expect(planAllows(null, 'policies')).toBe(false);
  });

  it('Essentiel ouvre le suivi mais pas la page de confiance ni les questionnaires', () => {
    expect(planAllows('essentiel', 'action_plan_tracking')).toBe(true);
    expect(planAllows('essentiel', 'trust_page')).toBe(false);
    expect(planAllows('essentiel', 'questionnaire_assist')).toBe(false);
  });

  it('Pro ouvre la page de confiance, RSSI ouvre en plus le service RSSI', () => {
    expect(planAllows('pro', 'trust_page')).toBe(true);
    expect(planAllows('pro', 'ciso_service')).toBe(false);
    expect(planAllows('rssi', 'ciso_service')).toBe(true);
  });

  it('reconnaît les offres valides seulement', () => {
    expect(['aucun', 'essentiel', 'pro', 'rssi'].every(isPlan)).toBe(true);
    expect(isPlan('PRO')).toBe(false);
  });

  it('facture au partenaire au moins 5 clients à 49 €', () => {
    expect(partnerMonthlyAmount(0)).toBe(245);
    expect(partnerMonthlyAmount(5)).toBe(245);
    expect(partnerMonthlyAmount(12)).toBe(588);
    expect(partnerMonthlyAmount(-3)).toBe(245);
  });
});
