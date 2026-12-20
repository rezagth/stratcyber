import { describe, expect, it } from 'vitest';
import { assessNis2, enterpriseSize, parseNis2Input } from '@/lib/compliance/nis2-eligibility';

describe('taille d\'entreprise (recommandation 2003/361/CE)', () => {
  it('classe par effectif', () => {
    expect(enterpriseSize({ employees: 300 })).toBe('grande');
    expect(enterpriseSize({ employees: 80 })).toBe('moyenne');
  });
  it('une petite entreprise par effectif peut être moyenne par ses chiffres financiers', () => {
    expect(enterpriseSize({ employees: 20, annualTurnoverEur: 15e6, balanceSheetEur: 12e6 })).toBe('moyenne');
    expect(enterpriseSize({ employees: 20, annualTurnoverEur: 15e6, balanceSheetEur: 5e6 })).toBe('petite');
  });
  it('reste « inconnue » sans données suffisantes', () => {
    expect(enterpriseSize({ employees: 20 })).toBe('inconnue');
    expect(enterpriseSize({})).toBe('inconnue');
  });
});

describe('éligibilité NIS2', () => {
  it('annexe I et grande entreprise : entité essentielle', () => {
    expect(assessNis2({ sectorCode: 'energie', employees: 400 }).category).toBe('Entité essentielle');
  });
  it('annexe I et moyenne entreprise : entité importante', () => {
    const r = assessNis2({ sectorCode: 'services-tic-geres', employees: 60 });
    expect(r.category).toBe('Entité importante');
    expect(r.applicability).toBe('Oui');
  });
  it('annexe II et grande entreprise : entité importante', () => {
    expect(assessNis2({ sectorCode: 'alimentaire', employees: 1000 }).category).toBe('Entité importante');
  });
  it('petite entreprise d\'un secteur listé : non concernée directement', () => {
    const r = assessNis2({ sectorCode: 'sante', employees: 12, annualTurnoverEur: 2e6 });
    expect(r.category).toBe('Non concernée directement');
    expect(r.applicability).toBe('Non');
  });
  it('petite entreprise membre d\'un groupe : incertain', () => {
    expect(assessNis2({ sectorCode: 'sante', employees: 12, annualTurnoverEur: 2e6, partOfGroup: true }).applicability).toBe('Incertain');
  });
  it('services de confiance et DNS : visés quelle que soit la taille', () => {
    expect(assessNis2({ sectorCode: 'services-confiance', employees: 3 }).category).toBe('Entité essentielle');
    expect(assessNis2({ sectorCode: 'dns-tld' }).category).toBe('Entité essentielle');
  });
  it('communications électroniques : essentielle dès la taille moyenne, importante en dessous', () => {
    expect(assessNis2({ sectorCode: 'communications-electroniques', employees: 60 }).category).toBe('Entité essentielle');
    expect(assessNis2({ sectorCode: 'communications-electroniques', employees: 5, annualTurnoverEur: 1e6 }).category).toBe('Entité importante');
  });
  it('secteur hors annexes : non concernée directement, avec la mention de la chaîne d\'approvisionnement', () => {
    const r = assessNis2({ sectorCode: 'autre', employees: 500 });
    expect(r.category).toBe('Non concernée directement');
    expect(r.reasons.join(' ')).toContain('chaîne d\'approvisionnement');
  });
  it('rappelle toujours que le résultat est indicatif', () => {
    expect(assessNis2({ sectorCode: 'energie', employees: 400 }).reasons.at(-1)).toContain('indicatif');
  });
});

describe('validation de l\'entrée', () => {
  it('refuse un secteur inconnu et des nombres invalides', () => {
    expect(parseNis2Input({ sectorCode: 'pirates' })).toEqual({ error: 'Secteur invalide.' });
    expect(parseNis2Input({ sectorCode: 'energie', employees: 12.5 })).toEqual({ error: 'Effectif invalide.' });
    expect(parseNis2Input({ sectorCode: 'energie', annualTurnoverEur: -1 })).toEqual({ error: 'Chiffre d\'affaires invalide.' });
    expect(parseNis2Input(null)).toEqual({ error: 'Corps de requête invalide.' });
  });
  it('accepte une entrée minimale', () => {
    expect(parseNis2Input({ sectorCode: 'energie' })).toEqual({ input: { sectorCode: 'energie', employees: null, annualTurnoverEur: null, balanceSheetEur: null, partOfGroup: false } });
  });
});
