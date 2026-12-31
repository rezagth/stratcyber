/**
 * Rapport client : les 51 réponses sont ramenées à une quinzaine de sujets, dans les mots d'un dirigeant.
 * Pour chaque question : ce qu'on constate quand la réponse est « non » ou « un peu », et le geste à faire.
 * L'ordre des sujets est l'ordre d'importance : il départage deux sujets au même niveau.
 */
type TopicQuestion = { id: string; constat: string; geste: string };
export type Topic = {
  id: string;
  nom: string;
  /** Ce qui est en place quand tout va bien. */
  fort: string;
  /** Ce qui peut arriver, concrètement. */
  risque: string;
  qui: string;
  effort: string;
  questions: TopicQuestion[];
};

const INFO = 'Votre prestataire informatique';
const DIR = 'La direction';

export const TOPICS: Topic[] = [
  {
    id: 'mfa', nom: 'Double vérification à la connexion',
    fort: 'Vos comptes demandent une double vérification à la connexion.',
    risque: "Un mot de passe volé suffit pour entrer dans votre messagerie ou vos fichiers, de n'importe où.",
    qui: INFO, effort: 'Une journée environ',
    questions: [
      { id: 'h2', constat: "La double vérification n'est pas activée partout.", geste: 'Activer un code sur téléphone, en commençant par la messagerie et les comptes administrateurs.' },
      { id: 't4', constat: 'Le travail à distance est accessible avec un simple mot de passe.', geste: 'Exiger ce code pour tout accès à distance.' },
    ],
  },
  {
    id: 'sauvegardes', nom: 'Sauvegardes',
    fort: 'Vos données sont sauvegardées, et la restauration a été testée.',
    risque: "Si un virus bloque vos fichiers ou si un disque tombe en panne, vous pouvez tout perdre et ne pas pouvoir reprendre le travail.",
    qui: INFO, effort: 'Quelques jours',
    questions: [
      { id: 't3', constat: "Les sauvegardes ne sont pas assez régulières, ou aucune copie n'est gardée débranchée.", geste: 'Garder une copie récente, débranchée du réseau.' },
      { id: 'h7', constat: "Personne n'a vérifié depuis un an qu'une sauvegarde peut vraiment être restaurée.", geste: 'Restaurer une sauvegarde pour de vrai, puis refaire le test chaque année.' },
    ],
  },
  {
    id: 'virements', nom: 'Faux virements et faux RIB',
    fort: 'Tout nouveau RIB est vérifié par téléphone avant de payer.',
    risque: "Un escroc se fait passer pour un fournisseur et vous envoie son propre RIB. Une fois le virement parti, l'argent est très difficile à récupérer.",
    qui: DIR, effort: 'Une heure',
    questions: [
      { id: 'h14', constat: "Un nouveau RIB reçu par message n'est pas toujours vérifié par téléphone.", geste: 'Appeler le fournisseur sur son numéro habituel avant tout changement de RIB. Jamais sur le numéro du message.' },
    ],
  },
  {
    id: 'motsdepasse', nom: 'Mots de passe',
    fort: 'Les mots de passe sont solides et différents pour chaque service.',
    risque: "Quand un site se fait pirater, les voleurs essaient les mêmes mots de passe partout, y compris chez vous.",
    qui: INFO, effort: 'Une journée environ',
    questions: [
      { id: 'h1', constat: "Des mots de passe sont trop simples, ou utilisés à plusieurs endroits.", geste: 'Installer un gestionnaire de mots de passe pour toute l’équipe.' },
      { id: 'n6', constat: "Certains équipements gardent peut-être leur mot de passe d'usine.", geste: 'Changer les mots de passe d’usine (box, imprimantes, caméras, logiciels).' },
    ],
  },
  {
    id: 'postes', nom: 'Antivirus et mises à jour',
    fort: 'Les ordinateurs sont à jour et protégés par un antivirus.',
    risque: 'Les virus passent par des failles déjà connues, que les mises à jour corrigent.',
    qui: INFO, effort: 'Une journée environ',
    questions: [
      { id: 't2', constat: "Tous les appareils n'ont pas d'antivirus.", geste: 'Installer un antivirus sur tous les appareils.' },
      { id: 't1', constat: 'Les mises à jour ne sont pas faites partout, ou trop tard.', geste: 'Rendre les mises à jour automatiques.' },
      { id: 'n1', constat: 'Des logiciels peuvent venir de sites non officiels.', geste: "N'installer que des logiciels venant du site officiel de l'éditeur." },
    ],
  },
  {
    id: 'reaction', nom: "Que faire en cas d'attaque",
    fort: "L'équipe sait qui appeler et quoi faire en cas d'attaque.",
    risque: 'Le jour de l’attaque, chacun improvise. Les premières heures sont perdues et les dégâts s’étendent.',
    qui: DIR, effort: 'Une demi-journée',
    questions: [
      { id: 'h12', constat: "Les salariés n'ont pas de consigne claire.", geste: "Afficher une fiche d'une page : débrancher du réseau, ne pas éteindre, qui appeler." },
      { id: 'gc1', constat: "Aucune liste imprimée des personnes à appeler n'est prête.", geste: 'Imprimer la liste des numéros utiles : informaticien, assureur, banque, direction.' },
      { id: 'n5', constat: "L'équipe ne s'est pas assez entraînée.", geste: 'Faire un exercice simple une fois par an.' },
      { id: 'h13', constat: "Rien n'est prévu pour tirer les leçons d'un incident.", geste: 'Après chaque incident, noter ce qui a manqué et le corriger.' },
    ],
  },
  {
    id: 'acces', nom: 'Arrivées et départs',
    fort: 'Les accès sont coupés dès qu’une personne quitte l’entreprise.',
    risque: 'Un ancien salarié ou un ancien prestataire peut encore ouvrir vos fichiers et votre messagerie.',
    qui: `${DIR}, avec votre prestataire informatique`, effort: 'Une demi-journée',
    questions: [
      { id: 'h8', constat: 'Les accès ne sont pas toujours coupés le jour du départ.', geste: 'Suivre une petite liste à chaque départ : messagerie, logiciels, badge, téléphone.' },
      { id: 'o3', constat: 'La liste de qui a accès à quoi n’est pas revue chaque année.', geste: 'Passer en revue tous les comptes une fois par an et supprimer les inutiles.' },
    ],
  },
  {
    id: 'equipe', nom: "Réflexes de l'équipe",
    fort: "L'équipe est formée à repérer les messages piégés.",
    risque: 'Un seul clic sur un message piégé peut ouvrir la porte à une attaque.',
    qui: DIR, effort: 'Une heure par personne et par an',
    questions: [
      { id: 'o1', constat: "Les salariés n'ont pas été sensibilisés.", geste: "Réunir l'équipe une heure pour montrer les pièges les plus courants." },
      { id: 'n2', constat: 'Un message inquiétant ou urgent n’est pas toujours vérifié.', geste: 'Poser une règle : message urgent ou bizarre, on appelle avant d’agir.' },
      { id: 's2', constat: 'Les nouveaux arrivants ne reçoivent pas de consignes de sécurité.', geste: 'Donner ces consignes à chaque arrivée.' },
      { id: 's1', constat: "L'équipe n'a jamais été testée avec un faux message piégé.", geste: 'Envoyer un faux message piégé pour s’entraîner.' },
      { id: 'h9', constat: "Les règles d'usage de l'informatique ne sont pas imposées par écrit.", geste: "Faire signer une charte informatique d'une ou deux pages." },
    ],
  },
  {
    id: 'messagerie', nom: 'Protection de la messagerie',
    fort: 'Votre messagerie est protégée contre les messages frauduleux.',
    risque: 'Un escroc peut envoyer des messages en se faisant passer pour votre entreprise.',
    qui: INFO, effort: 'Une demi-journée',
    questions: [
      { id: 'h4', constat: "Les protections contre l'usurpation de votre adresse sont absentes ou incomplètes.", geste: "Régler les protections du nom de domaine (SPF, DKIM, DMARC) et le filtre anti-spam." },
    ],
  },
  {
    id: 'appareils', nom: 'Ordinateurs et téléphones',
    fort: 'Les appareils portables sont protégés en cas de perte ou de vol.',
    risque: 'Un ordinateur ou un téléphone volé donne accès aux dossiers de vos clients.',
    qui: INFO, effort: 'Quelques jours',
    questions: [
      { id: 'h5', constat: 'Les ordinateurs portables ne sont pas tous chiffrés.', geste: 'Chiffrer les portables et verrouiller les téléphones par un code.' },
      { id: 'n9', constat: 'Des salariés peuvent installer ce qu’ils veulent sur leur poste.', geste: "Retirer les droits d'administrateur du travail quotidien." },
      { id: 'n3', constat: 'Usages personnels et professionnels sont mélangés.', geste: 'Séparer les comptes et les appareils personnels et professionnels.' },
      { id: 'n4', constat: 'Des Wi-Fi publics peuvent servir en déplacement.', geste: "Utiliser le partage de connexion du téléphone plutôt qu'un Wi-Fi public." },
    ],
  },
  {
    id: 'reseau', nom: 'Réseau et administration',
    fort: 'Votre réseau est filtré et séparé d’Internet.',
    risque: 'Un pirate qui entre par un seul appareil peut atteindre tous les autres.',
    qui: INFO, effort: 'Quelques jours',
    questions: [
      { id: 'h6', constat: 'Les échanges avec Internet ne sont pas assez filtrés.', geste: 'Installer et régler un pare-feu.' },
      { id: 'n8', constat: 'Les systèmes internes ne sont pas assez isolés de l’extérieur.', geste: 'Isoler ce qui n’a pas besoin d’être visible depuis Internet.' },
      { id: 'h3', constat: "Les comptes d'administration ne sont pas assez séparés des comptes de tous les jours.", geste: "Créer des comptes réservés à l'administration et supprimer les anciens." },
    ],
  },
  {
    id: 'continuite', nom: 'Continuer à travailler en cas de panne',
    fort: 'Un plan permet de continuer à travailler en cas de panne.',
    risque: 'Sans informatique pendant plusieurs jours, vous ne savez pas comment servir vos clients.',
    qui: DIR, effort: 'Quelques jours',
    questions: [
      { id: 'o2', constat: "Aucun plan écrit et testé n'est prêt.", geste: 'Écrire sur deux pages : ce qui doit repartir en premier, dans quel ordre, avec qui.' },
    ],
  },
  {
    id: 'fuite', nom: 'Fuite de données personnelles',
    fort: 'Vous savez quoi faire en cas de fuite de données personnelles.',
    risque: 'Une fuite qui présente un risque pour les personnes doit être signalée à la CNIL sous 72 heures. Sans préparation, ce délai est très court.',
    qui: DIR, effort: 'Une demi-journée',
    questions: [
      { id: 'rgpd4', constat: "Aucune procédure n'est prête en cas de fuite.", geste: 'Préparer une fiche : qui décide, comment prévenir la CNIL et les personnes concernées.' },
    ],
  },
  {
    id: 'rgpd', nom: 'Données personnelles (RGPD)',
    fort: 'Vos obligations sur les données personnelles sont suivies.',
    risque: "En cas de contrôle ou de plainte d'un client, vous ne pouvez pas montrer que vous respectez la loi.",
    qui: DIR, effort: 'Plusieurs semaines, par étapes',
    questions: [
      { id: 'rgpd2', constat: 'La liste des fichiers de données personnelles est incomplète.', geste: 'Compléter le registre : quels fichiers, pour quoi faire, qui y accède.' },
      { id: 'rgpd1', constat: "Personne n'est chargé du sujet.", geste: 'Désigner une personne responsable du RGPD.' },
      { id: 'rgpd6', constat: 'Clients et salariés sont mal informés de leurs droits.', geste: "Mettre à jour les mentions d'information." },
      { id: 'rgpd10', constat: 'La durée de conservation des données n’est pas fixée partout.', geste: 'Fixer une durée pour chaque fichier et supprimer ce qui est trop ancien.' },
      { id: 'rgpd5', constat: 'La raison légale de garder ces données n’est pas toujours notée.', geste: 'Noter la raison légale de chaque fichier dans le registre.' },
      { id: 'rgpd3', constat: "Les fichiers les plus sensibles n'ont pas été étudiés de près.", geste: 'Vérifier si un de vos fichiers exige une étude des risques (AIPD).' },
      { id: 'rgpd8', constat: 'Les données personnelles sont prises en compte trop tard dans les projets.', geste: 'Se poser la question des données dès le début de chaque projet informatique.' },
    ],
  },
  {
    id: 'prestataires', nom: 'Prestataires et logiciels',
    fort: 'La sécurité est vérifiée et écrite dans les contrats de vos prestataires.',
    risque: 'Si un prestataire se fait pirater, vos données partent avec les siennes, et rien n’est prévu au contrat.',
    qui: DIR, effort: 'Plusieurs semaines, par étapes',
    questions: [
      { id: 'sc1', constat: 'La sécurité des prestataires n’est pas toujours vérifiée avant de signer.', geste: 'Poser cinq questions de sécurité avant de confier des données.' },
      { id: 'h11', constat: 'Les contrats ne parlent pas assez de sécurité.', geste: 'Ajouter une clause de sécurité aux contrats informatiques.' },
      { id: 'rgpd9', constat: 'Les contrats sur les données personnelles ne sont pas signés partout.', geste: 'Faire signer un contrat de sous-traitance des données (article 28 du RGPD).' },
      { id: 'rgpd7', constat: 'Des données peuvent partir hors d’Europe sans cadre vérifié.', geste: 'Lister les outils hébergés hors d’Europe et vérifier leurs garanties.' },
    ],
  },
  {
    id: 'pilotage', nom: 'Organisation de la sécurité',
    fort: 'La sécurité est suivie : un responsable, des priorités, un inventaire.',
    risque: 'Sans responsable ni liste du matériel, les bonnes décisions sont repoussées et les trous ne se voient pas.',
    qui: DIR, effort: 'Plusieurs semaines, par étapes',
    questions: [
      { id: 'g2', constat: "Personne n'est officiellement chargé de la sécurité.", geste: 'Nommer un responsable, en interne ou à l’extérieur.' },
      { id: 'h10', constat: "Il n'y a pas de liste à jour du matériel et des logiciels.", geste: 'Faire la liste du matériel, des logiciels et des services en ligne.' },
      { id: 'g3', constat: "Les activités à protéger en premier ne sont pas définies.", geste: "Choisir les trois activités qui ne doivent jamais s'arrêter." },
      { id: 'g1', constat: 'La direction n’a pas fixé d’objectifs écrits.', geste: 'Écrire trois objectifs de sécurité pour l’année.' },
      { id: 'grc2', constat: 'Les risques ne sont pas listés.', geste: 'Lister les principaux risques et les revoir une fois par an.' },
      { id: 'n10', constat: 'Les risques sur les données personnelles n’ont pas été étudiés.', geste: 'Faire une première analyse simple des risques.' },
      { id: 'n7', constat: 'Les alertes de sécurité publiques ne sont pas suivies.', geste: 'Désigner qui lit les alertes officielles.' },
      { id: 'n11', constat: "Vous n'avez pas vérifié si la directive européenne NIS 2 vous concerne.", geste: "Faire le test en ligne de l'ANSSI (quelques minutes)." },
    ],
  },
  {
    id: 'produits', nom: 'Sécurité des produits que vous vendez',
    fort: 'Les failles de vos produits numériques sont suivies et corrigées.',
    risque: 'Une faille connue dans votre produit touche tous vos clients, et la loi européenne impose de la signaler.',
    qui: DIR, effort: 'Plusieurs semaines, par étapes',
    questions: [
      { id: 'cra_3', constat: 'Le suivi des failles de vos produits est incomplet.', geste: 'Organiser le suivi et le signalement des failles pendant toute la vie du produit.' },
    ],
  },
];

export type TopicStatus = 'traiter' | 'ameliorer' | 'enplace' | 'verifier';
export type BriefTopic = Pick<Topic, 'id' | 'nom' | 'fort' | 'risque' | 'qui' | 'effort'> & {
  status: TopicStatus;
  constats: string[];
  gestes: string[];
  /** Points auxquels le client n'a pas su répondre. */
  inconnus: number;
  /** Quand s'y mettre : 5 sujets le premier mois, 5 dans le trimestre, le reste après. */
  horizon: 'mois' | 'trimestre' | 'ensuite';
};
export type AuditBrief = { score: number | null; topics: BriefTopic[] };

type Response = { question: string; answer: string; score: number | null };

const STATUS_RANK: Record<TopicStatus, number> = { traiter: 0, ameliorer: 1, verifier: 2, enplace: 3 };
export const PRIORITIES = 5;

/** Ramène les réponses à des sujets classés. Renvoie null si aucune question connue (ancien questionnaire). */
export function buildBrief(input: { score: number | null; responses: Response[] }): AuditBrief | null {
  const byId = new Map(input.responses.map((r) => [r.question, r]));
  const topics: BriefTopic[] = [];
  for (const topic of TOPICS) {
    const asked = topic.questions.filter((q) => byId.has(q.id));
    if (asked.length === 0) continue;
    const known = asked.filter((q) => byId.get(q.id)!.answer.trim() !== '');
    const scoreOf = (id: string) => byId.get(id)!.score ?? 0;
    const weak = known.filter((q) => scoreOf(q.id) < 4);
    const average = known.length ? known.reduce((sum, q) => sum + scoreOf(q.id), 0) / known.length : 0;
    const status: TopicStatus = known.length === 0 ? 'verifier'
      : weak.length > 0 ? (average < 2.5 ? 'traiter' : 'ameliorer')
      : known.length < asked.length ? 'verifier' : 'enplace';
    topics.push({
      id: topic.id, nom: topic.nom, fort: topic.fort, risque: topic.risque, qui: topic.qui, effort: topic.effort,
      status,
      constats: weak.map((q) => q.constat),
      gestes: weak.map((q) => q.geste),
      inconnus: asked.length - known.length,
      horizon: 'ensuite',
    });
  }
  if (topics.length === 0) return null;
  topics.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]); // tri stable : l'ordre d'importance est gardé
  topics.filter((t) => t.constats.length > 0).forEach((t, i) => {
    t.horizon = i < PRIORITIES ? 'mois' : i < PRIORITIES * 2 ? 'trimestre' : 'ensuite';
  });
  return { score: input.score, topics };
}
