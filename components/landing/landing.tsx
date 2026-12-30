'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Apercu } from './apercu';
import { Cartes } from './cartes';
import { Terrain } from './terrain';
import s from './landing.module.css';

const AUTODIAGNOSTIC = 'https://www.infracyb.fr/autodiagnostic';

// ─── Essai de l'accueil : trois vraies questions, rien n'est envoyé ni gardé ────────────────
const QUESTIONS = [
  { texte: 'La double authentification est‑elle active sur vos messageries ?', action: 'Activer la double authentification sur les messageries et les accès à distance.' },
  { texte: 'Avez-vous testé la restauration d’une sauvegarde cette année ?', action: 'Restaurer une sauvegarde pour de vrai et noter le résultat.' },
  { texte: 'Fermez-vous les comptes le jour où un salarié part ?', action: 'Lister les comptes actifs et fermer ceux des personnes parties.' },
];
const REPONSES = [{ nom: 'Oui', v: 1 }, { nom: 'En partie', v: 0.5 }, { nom: 'Non', v: 0 }];

function Essai({ notes, repond, recommence }: { notes: number[]; repond: (v: number) => void; recommence: () => void }) {
  const fini = notes.length === QUESTIONS.length;
  const score = notes.length ? Math.round((notes.reduce((a, b) => a + b, 0) / notes.length) * 100) : null;
  const pire = fini ? notes.indexOf(Math.min(...notes)) : -1;
  return (
    <section className={s.essai} aria-label="Essai en trois questions">
      <div className={s.essaiTete}>
        <p>{fini ? 'Votre résultat' : `Question ${notes.length + 1} sur ${QUESTIONS.length}`}</p>
        <p className={s.score} data-ton={score == null ? undefined : score >= 70 ? 'bon' : score >= 40 ? 'moyen' : 'bas'}>
          <strong>{score ?? '–'}</strong> / 100
        </p>
      </div>
      <div className={s.jauge}><span style={{ transform: `scaleX(${(score ?? 0) / 100})` }} /></div>
      <div className={s.essaiCorps} aria-live="polite">
        {fini ? (
          <div key="fin" className={s.entre}>
            <h2>{notes[pire] === 1 ? 'Ces trois bases sont en place.' : 'À traiter en premier'}</h2>
            <p>{notes[pire] === 1 ? 'L’autodiagnostic complet vérifie dix points, avec un résultat détaillé.' : QUESTIONS[pire].action}</p>
            <div className={s.reponses}>
              <a className={s.reponseForte} href={AUTODIAGNOSTIC}>Faire l’autodiagnostic complet</a>
              <button type="button" onClick={recommence}>Recommencer</button>
            </div>
          </div>
        ) : (
          <div key={notes.length} className={s.entre}>
            <h2>{QUESTIONS[notes.length].texte}</h2>
            <div className={s.reponses}>
              {REPONSES.map((r) => <button type="button" key={r.nom} onClick={() => repond(r.v)}>{r.nom}</button>)}
            </div>
          </div>
        )}
      </div>
      <p className={s.essaiNote}>Un aperçu sur trois points. Vos réponses restent dans votre navigateur.</p>
    </section>
  );
}

// ─── Parcours : les mêmes lignes, de la question à la preuve ────────────────────────────────
const ETAPES = [
  { titre: 'Vous répondez', texte: 'Un questionnaire adapté à votre taille et à votre activité, en français courant. Vous pouvez le remplir seul ou avec votre RSSI.' },
  { titre: 'Les risques sont classés', texte: 'Chaque écart est noté selon sa gravité. Vous savez ce qui peut vous arrêter demain, et ce qui peut attendre.' },
  { titre: 'Le plan est daté', texte: 'Les actions sont réparties sur 30, 60 et 90 jours, avec une personne responsable pour chacune.' },
  { titre: 'Les preuves s’accumulent', texte: 'Chaque action terminée garde son justificatif. Quand un client ou un assureur demande, le dossier est prêt.' },
];
type Ton = 'bas' | 'moyen' | 'bon' | 'neutre';
type Etat = { rang: number; note: string; ton: Ton };
const LIGNES: { nom: string; etats: Etat[] }[] = [
  { nom: 'Contrats des prestataires', etats: [{ rang: 0, note: 'En partie', ton: 'neutre' }, { rang: 2, note: 'Moyen', ton: 'neutre' }, { rang: 2, note: '90 jours · Direction', ton: 'neutre' }, { rang: 2, note: 'En cours', ton: 'moyen' }] },
  { nom: 'Antivirus sur les postes', etats: [{ rang: 1, note: 'Oui', ton: 'neutre' }, { rang: 3, note: 'Conforme', ton: 'bon' }, { rang: 3, note: 'À revoir dans un an', ton: 'neutre' }, { rang: 3, note: 'Relevé des postes.pdf', ton: 'bon' }] },
  { nom: 'Double authentification', etats: [{ rang: 2, note: 'Non', ton: 'neutre' }, { rang: 0, note: 'Critique', ton: 'bas' }, { rang: 0, note: '30 jours · Informatique', ton: 'neutre' }, { rang: 0, note: 'Export des comptes.pdf', ton: 'bon' }] },
  { nom: 'Test de restauration', etats: [{ rang: 3, note: 'Non', ton: 'neutre' }, { rang: 1, note: 'Élevé', ton: 'moyen' }, { rang: 1, note: '60 jours · Informatique', ton: 'neutre' }, { rang: 1, note: 'Compte rendu.pdf', ton: 'bon' }] },
];
const TITRES = ['Questionnaire', 'Écarts classés', 'Plan d’action', 'Dossier de preuves'];

function Parcours() {
  const [etape, setEtape] = useState(0);
  const blocs = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const vue = new IntersectionObserver(
      (E) => { for (const e of E) if (e.isIntersecting) setEtape(Number((e.target as HTMLElement).dataset.i)); },
      // Sur mobile, la fiche occupe le haut de l'écran : l'étape lue est plus bas
      { rootMargin: window.innerWidth > 900 ? '-50% 0px -45% 0px' : '-66% 0px -30% 0px' },
    );
    for (const b of blocs.current) if (b) vue.observe(b);
    return () => vue.disconnect();
  }, []);
  return (
    <section id="fonctionnement" className={s.section}>
      <h2 className={s.titre} data-reveal>De la première question au dossier de preuves</h2>
      <div className={s.parcours}>
        <div className={s.fiche} aria-hidden="true">
          <div className={s.ficheTete}><span key={etape} className={s.entre}>{TITRES[etape]}</span><small>Exemple fictif</small></div>
          <ul className={s.lignes}>
            {LIGNES.map((l) => {
              const e = l.etats[etape];
              return (
                <li key={l.nom} style={{ transform: `translateY(${e.rang * 100}%)` }}>
                  <span>{l.nom}</span>
                  <b key={e.note} data-ton={e.ton} className={s.entre}>{e.note}</b>
                </li>
              );
            })}
          </ul>
        </div>
        <ol className={s.etapes}>
          {ETAPES.map((e, i) => (
            <li key={e.titre} data-i={i} data-actif={i === etape} ref={(n) => { blocs.current[i] = n; }}>
              <h3>{e.titre}</h3>
              <p>{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ─── Référentiels : des strates à soulever ──────────────────────────────────────────────────
const REFERENTIELS = [
  { nom: 'RGPD', url: '/compliance/rgpd', qui: 'Toute organisation qui traite des données personnelles.', quoi: 'Registre, droits des personnes, sous-traitants, et notification des violations à la CNIL sous 72 heures.' },
  { nom: 'NIS 2', url: '/compliance/nis2', qui: 'Les entités moyennes et grandes de nombreux secteurs, et leurs fournisseurs par contrat.', quoi: 'Gouvernance, gestion des risques, continuité, sécurité des fournisseurs et déclaration des incidents.' },
  { nom: 'DORA', url: '/compliance/dora', qui: 'Le secteur financier et ses prestataires informatiques.', quoi: 'Résilience numérique, registre des prestataires, tests et déclaration des incidents majeurs.' },
  { nom: 'CRA', url: '/compliance/cra', qui: 'Les fabricants de logiciels et de produits connectés vendus dans l’Union européenne.', quoi: 'Sécurité dès la conception, suivi des vulnérabilités et mises à jour pendant la durée de vie du produit.' },
  { nom: 'ISO 27001', url: '/compliance/iso27001', qui: 'Les entreprises qui veulent rassurer leurs clients avec une norme reconnue.', quoi: 'StratCyber aide à préparer le dossier. La certification est délivrée par un organisme indépendant.' },
];

function Referentiels() {
  const [choix, setChoix] = useState(1);
  const r = REFERENTIELS[choix];
  return (
    <section id="referentiels" className={s.section}>
      <h2 className={s.titre} data-reveal>Un seul travail pour plusieurs règlements</h2>
      <p className={s.chapo}>Les textes se recoupent. Une action faite une fois compte partout où elle est demandée.</p>
      <div className={s.strates}>
        <div className={s.pile} aria-hidden="true">
          {REFERENTIELS.map((x, i) => (
            <button type="button" tabIndex={-1} key={x.nom} data-actif={i === choix} onClick={() => setChoix(i)}
              style={{ ['--z' as string]: `${i * 46 + (i > choix ? 46 : i === choix ? 16 : 0)}px` }}>
              <span>{x.nom}</span>
            </button>
          ))}
        </div>
        <div>
          <div className={s.onglets}>
            {REFERENTIELS.map((x, i) => <button type="button" key={x.nom} aria-pressed={i === choix} onClick={() => setChoix(i)}>{x.nom}</button>)}
          </div>
          <div key={r.nom} className={`${s.detail} ${s.entre}`} aria-live="polite">
            <h3>Qui est concerné</h3><p>{r.qui}</p>
            <h3>Ce qui est suivi</h3><p>{r.quoi}</p>
            <Link href={r.url}>Lire le guide {r.nom}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  ['Est-ce que StratCyber remplace un RSSI ?', 'Non. L’outil organise le travail et garde les preuves. Vous pouvez l’utiliser seul, ou avec un RSSI externalisé d’InfraCyb qui pilote le plan avec vous.'],
  ['Un audit StratCyber vaut-il une certification ?', 'Non. Il mesure votre niveau et prépare votre dossier. Seul un organisme de certification peut délivrer un certificat ISO 27001.'],
  ['Faites-vous des tests d’intrusion ?', 'Non. L’audit porte sur votre organisation, vos réglages et vos pratiques. Si un test d’intrusion est utile dans votre cas, le plan d’action le dit.'],
  ['Faut-il s’y connaître en informatique ?', 'Non. Les questions sont écrites en français courant. Si vous ne savez pas répondre à un point, il est noté à vérifier.'],
];

const TEXTES = ['RGPD', 'NIS 2', 'DORA', 'Cyber Resilience Act', 'ISO 27001', 'EBIOS RM', 'Guide d’hygiène de l’ANSSI'];

/** Fait apparaître les blocs en descendant, et ne joue les petites scènes que lorsqu'elles sont à l'écran. */
function useScenes() {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const p = page.current;
    if (!p) return;
    const vue = new IntersectionObserver((E) => {
      for (const e of E) {
        const n = e.target as HTMLElement;
        if (n.dataset.scene !== undefined) n.dataset.scene = e.isIntersecting ? 'joue' : 'pause';
        else if (e.isIntersecting) { n.dataset.reveal = 'vu'; vue.unobserve(n); }
      }
    }, { threshold: 0.18 });
    p.querySelectorAll<HTMLElement>('[data-scene]').forEach((n) => vue.observe(n));
    // Seuls les blocs encore sous l'écran sont cachés : sans JavaScript, toute la page reste lisible
    p.querySelectorAll<HTMLElement>('[data-reveal]').forEach((n) => {
      if (n.getBoundingClientRect().top > window.innerHeight) { n.dataset.reveal = 'attend'; vue.observe(n); }
    });
    // Halo qui suit la souris sur les cartes
    const halo = (e: PointerEvent) => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-halo]');
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty('--x', `${e.clientX - r.left}px`);
      c.style.setProperty('--y', `${e.clientY - r.top}px`);
    };
    p.addEventListener('pointermove', halo);
    return () => { vue.disconnect(); p.removeEventListener('pointermove', halo); };
  }, []);
  return page;
}

export function Landing() {
  const page = useScenes();
  const [notes, setNotes] = useState<number[]>([]);
  const ordre = notes.length ? 0.12 + 0.86 * (notes.reduce((a, b) => a + b, 0) / notes.length) : 0.38;
  return (
    <div className={s.page} ref={page}>
      <header className={s.tete}>
        <Link href="/" className={s.marque}><Logo />StratCyber</Link>
        <nav aria-label="Navigation principale">
          <a href="#produit">Produit</a>
          <a href="#fonctionnement">Fonctionnement</a>
          <a href="#referentiels">Référentiels</a>
          <a href="#questions">Questions</a>
        </nav>
        <Link href="/auth/login" className={s.connexion}>Se connecter</Link>
      </header>
      <main>
        <section className={s.heros}>
          <div className={s.faisceaux} aria-hidden="true"><i /><i /></div>
          <Terrain ordre={0.2} className={s.terrainHaut} />
          <div className={s.accroche}>
            <h1>Mesurez votre sécurité, puis corrigez dans le bon ordre.</h1>
            <p>StratCyber audite votre PME, classe les risques et suit le plan d’action jusqu’aux preuves demandées par vos clients.</p>
            <div className={s.actions}>
              <a href={AUTODIAGNOSTIC} className={s.fort}>Faire l’autodiagnostic gratuit</a>
              <a href="#essai" className={s.doux}>Essayer en 3 questions</a>
            </div>
          </div>
          <Apercu />
        </section>

        <section className={s.bandeau} aria-label="Textes et référentiels couverts">
          <p>Les textes suivis dans l’application</p>
          <div className={s.defile}>
            {[0, 1].map((k) => <ul key={k} aria-hidden={k === 1}>{TEXTES.map((t) => <li key={t}>{t}</li>)}</ul>)}
          </div>
        </section>

        <Cartes />
        <Parcours />

        <section id="essai" className={s.zoneEssai}>
          <Terrain ordre={ordre} className={s.terrain} />
          <div className={s.essaiGrille}>
            <div data-reveal>
              <h2 className={s.titre}>Trois réponses, et le terrain change</h2>
              <p className={s.chapo}>Répondez honnêtement. Plus vos bases sont solides, plus les lignes se calment.</p>
            </div>
            <Essai notes={notes} repond={(v) => setNotes((n) => [...n, v])} recommence={() => setNotes([])} />
          </div>
        </section>

        <Referentiels />

        <section id="questions" className={`${s.section} ${s.questions}`}>
          <h2 className={s.titre} data-reveal>Questions fréquentes</h2>
          <div data-reveal>{FAQ.map(([q, r]) => <details key={q} name="faq"><summary>{q}</summary><p>{r}</p></details>)}</div>
        </section>

        <section className={s.section}>
          <div className={s.fin} data-reveal>
            <h2>Dix questions pour savoir où vous en êtes.</h2>
            <p>Gratuit, sans créer de compte.</p>
            <a href={AUTODIAGNOSTIC} className={s.fort}>Faire l’autodiagnostic gratuit</a>
          </div>
        </section>
      </main>
      <footer className={s.pied}>
        <p>StratCyber est édité par <a href="https://www.infracyb.fr">InfraCyb</a>.</p>
        <nav aria-label="Informations légales">
          <Link href="/legal">Mentions légales</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <a href="mailto:contact@infracyb.fr">contact@infracyb.fr</a>
        </nav>
      </footer>
    </div>
  );
}

/** Même signe que dans l'application : un bouclier sur fond indigo. */
function Logo() {
  return (
    <span className={s.logo} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.7 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /></svg>
    </span>
  );
}
