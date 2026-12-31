/**
 * Grille de la visite d'audit : ce qu'on demande, ce qu'on vérifie, la preuve à voir. Même contenu que « Grille d'audit » du CRM.
 * Le brouillon reste sur l'appareil ; le résultat est rangé dans les notes internes du client, jamais visibles par lui.
 * Fichier pur, testé.
 */
export type VisitCheck = { id: string; ask: string; check: string; proof: string; /** Gardé pour la visite courte de 2 h. */ short?: boolean };
export type VisitDomain = { key: string; domain: string; who: string; checks: VisitCheck[] };

export const RESULTS = [
  { value: 'prouve', label: 'Vu', hint: 'J’ai vu la preuve' },
  { value: 'declare', label: 'Dit, pas vu', hint: 'On me l’a dit, sans preuve' },
  { value: 'absent', label: 'Absent', hint: 'Ça n’existe pas' },
  { value: 'sans_objet', label: 'Sans objet', hint: 'Ne concerne pas ce client' },
] as const;
export type ResultValue = (typeof RESULTS)[number]['value'];
export type VisitAnswer = { result?: ResultValue; note?: string; urgent?: boolean };
export type VisitAnswers = Record<string, VisitAnswer>;

export const VISIT_NOTE_PREFIX = 'Visite d’audit du';
/** Limite d'une note interne côté serveur : 4 000 caractères. */
export const NOTE_MAX = 3900;

export const VISIT_GRID: VisitDomain[] = [
  { key: 'activite', domain: 'Activité et priorités', who: 'Dirigeant, 30 min', checks: [
    { id: 'activite.1', ask: 'Quelles données ou quels outils vous empêcheraient de travailler s’ils disparaissaient demain ?', check: 'Les 3 à 5 outils et données essentiels', proof: 'Liste validée par le dirigeant', short: true },
    { id: 'activite.2', ask: 'Combien de temps pouvez-vous tenir sans eux ?', check: 'Durée d’arrêt acceptable pour chacun', proof: 'Durées notées', short: true },
    { id: 'activite.3', ask: 'Un client ou un assureur vous a-t-il demandé des preuves ?', check: 'Questionnaires reçus, clauses de contrat, police d’assurance', proof: 'Copie du questionnaire ou de la clause', short: true },
    { id: 'activite.4', ask: 'Avez-vous déjà eu un incident ?', check: 'Ce qui s’est passé, ce qui a changé depuis', proof: 'Date et mesures prises' },
  ] },
  { key: 'comptes', domain: 'Comptes et accès', who: 'Informaticien ou prestataire, 1 h', checks: [
    { id: 'comptes.1', ask: 'Montrez-moi la liste des comptes de la messagerie.', check: 'Comptes d’anciens salariés, comptes partagés, comptes sans usage', proof: 'Export daté de la liste' },
    { id: 'comptes.2', ask: 'La double authentification est-elle active pour tout le monde ?', check: 'Réglage réel, exceptions comprises', proof: 'Capture du réglage et liste des exceptions', short: true },
    { id: 'comptes.3', ask: 'Qui est administrateur ?', check: 'Nombre d’administrateurs, compte séparé du compte de tous les jours', proof: 'Liste des administrateurs', short: true },
    { id: 'comptes.4', ask: 'Que faites-vous quand un salarié part ?', check: 'Un départ récent : comptes fermés, matériel rendu', proof: 'Comparaison entre la liste des départs et celle des comptes', short: true },
    { id: 'comptes.5', ask: 'Où sont rangés les mots de passe ?', check: 'Gestionnaire, fichier partagé, papier', proof: 'Constat sur place, sans relever aucun mot de passe' },
  ] },
  { key: 'messagerie', domain: 'Messagerie et paiements', who: 'Informaticien, puis comptabilité, 45 min', checks: [
    { id: 'messagerie.1', ask: 'Qui envoie des mails en votre nom ?', check: 'SPF, DKIM et DMARC du domaine', proof: 'Relevé public daté' },
    { id: 'messagerie.2', ask: 'Y a-t-il des transferts automatiques vers l’extérieur ?', check: 'Règles de transfert et de suppression', proof: 'Export ou capture' },
    { id: 'messagerie.3', ask: 'Un fournisseur vous annonce un nouveau RIB : que faites-vous ?', check: 'Rappel à un numéro déjà connu, double validation', proof: 'Procédure écrite, ou réponse de la personne qui paie', short: true },
  ] },
  { key: 'postes', domain: 'Postes et mises à jour', who: '3 à 5 postes au hasard, 45 min', checks: [
    { id: 'postes.1', ask: 'Puis-je regarder ce poste avec vous ?', check: 'Mises à jour, antivirus actif, disque chiffré, verrouillage automatique', proof: 'Relevé par poste (nom du poste, état, date)', short: true },
    { id: 'postes.2', ask: 'Les utilisateurs sont-ils administrateurs de leur poste ?', check: 'Droits du compte utilisé au quotidien', proof: 'Relevé par poste' },
    { id: 'postes.3', ask: 'Avez-vous une liste du matériel ?', check: 'Ordinateurs, serveurs, téléphones, systèmes qui ne sont plus mis à jour', proof: 'Inventaire' },
  ] },
  { key: 'sauvegardes', domain: 'Sauvegardes', who: 'Informaticien, 30 min', checks: [
    { id: 'sauvegardes.1', ask: 'Qu’est-ce qui est sauvegardé, et qu’est-ce qui ne l’est pas ?', check: 'Les données essentielles du premier entretien sont toutes couvertes, messagerie et cloud compris', proof: 'Rapport de la dernière sauvegarde', short: true },
    { id: 'sauvegardes.2', ask: 'Quand avez-vous restauré quelque chose pour la dernière fois ?', check: 'Date et résultat ; sinon, demander un essai sur un dossier', proof: 'Date du test et durée', short: true },
    { id: 'sauvegardes.3', ask: 'Une copie est-elle hors d’atteinte du réseau ?', check: 'Copie hors ligne ou non modifiable, compte d’accès séparé', proof: 'Schéma ou capture', short: true },
  ] },
  { key: 'reseau', domain: 'Réseau et accès à distance', who: 'Informaticien, visite des locaux, 45 min', checks: [
    { id: 'reseau.1', ask: 'Comment se connecte-t-on depuis l’extérieur ?', check: 'VPN, bureau à distance exposé, double authentification', proof: 'Liste des accès, règles du pare-feu' },
    { id: 'reseau.2', ask: 'Les invités ont-ils leur propre Wi-Fi ?', check: 'Séparation du réseau de travail', proof: 'Constat sur place' },
    { id: 'reseau.3', ask: 'Quels prestataires ont un accès ?', check: 'Accès nominatifs, limités, retirés à la fin', proof: 'Liste des prestataires et de leurs accès' },
    { id: 'reseau.4', ask: 'Où est le serveur ou la baie ?', check: 'Local fermé, matériel à l’abri', proof: 'Constat ; photo seulement avec accord' },
  ] },
  { key: 'equipe', domain: 'Équipe, règles et données', who: '2 ou 3 salariés, puis dirigeant, 45 min', checks: [
    { id: 'equipe.1', ask: 'Vous recevez un mail bizarre : que faites-vous ?', check: 'Réflexe de l’équipe, personne à prévenir', proof: 'Réponses notées sans nom' },
    { id: 'equipe.2', ask: 'Y a-t-il des règles écrites ?', check: 'Charte informatique, règles d’usage de l’IA et des outils personnels', proof: 'Document et date' },
    { id: 'equipe.3', ask: 'Où sont les données personnelles ?', check: 'Registre RGPD, durées de conservation, contrats de sous-traitance', proof: 'Registre' },
    { id: 'equipe.4', ask: 'Qui appelez-vous en premier en cas d’incident ?', check: 'Page de crise avec noms et numéros', proof: 'Document, connu d’au moins deux personnes', short: true },
  ] },
];

export type VisitStep = VisitCheck & { domain: string; who: string };
export const visitSteps = (short: boolean): VisitStep[] =>
  VISIT_GRID.flatMap((g) => g.checks.filter((c) => !short || c.short).map((c) => ({ ...c, domain: g.domain, who: g.who })));

const line = (s: VisitStep, a: VisitAnswer) => `- ${s.check}${a.note?.trim() ? `\n  ${a.note.trim()}` : ''}`;

/** Texte rangé dans les notes internes, coupé en plusieurs notes si besoin. Le plus grave d'abord. */
export function visitNotes(steps: VisitStep[], answers: VisitAnswers, date: string): string[] {
  const pick = (f: (a: VisitAnswer) => boolean) => steps.filter((s) => answers[s.id]?.result && f(answers[s.id]));
  const blocks: { title: string; rows: VisitStep[] }[] = [
    { title: 'DANGER IMMÉDIAT, à dire au dirigeant le jour même', rows: pick((a) => !!a.urgent) },
    { title: 'ABSENT', rows: pick((a) => a.result === 'absent' && !a.urgent) },
    { title: 'DIT, PAS VU : preuve à demander', rows: pick((a) => a.result === 'declare' && !a.urgent) },
    { title: 'VU, avec preuve', rows: pick((a) => a.result === 'prouve' && !a.urgent) },
    { title: 'SANS OBJET', rows: pick((a) => a.result === 'sans_objet' && !a.urgent) },
  ];
  const lines = blocks.filter((b) => b.rows.length).flatMap((b) => ['', b.title, ...b.rows.map((s) => line(s, answers[s.id]))]);
  const parts: string[] = [];
  let current = '';
  // Une remarque très longue ne doit jamais dépasser la limite à elle seule.
  for (const l of lines.map((x) => x.slice(0, NOTE_MAX - 200))) {
    if (current && current.length + l.length + 1 > NOTE_MAX - 80) { parts.push(current); current = ''; }
    current += (current ? '\n' : '') + l;
  }
  if (current.trim()) parts.push(current);
  return parts.map((p, i) => `${VISIT_NOTE_PREFIX} ${date}${parts.length > 1 ? ` (${i + 1} sur ${parts.length})` : ''}\n${p.trim()}`);
}
