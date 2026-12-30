'use client';

import { useEffect, useRef, useState } from 'react';
import s from './landing.module.css';

/** Aperçu de l'espace client, avec des données fictives. Le menu se manipule comme dans l'application. */
const VUES = ['Accueil', 'Plan d’action', 'Questionnaires'] as const;
const FIXES = ['Contrôles', 'Mes preuves', 'Politiques', 'Fournisseurs', 'Formation'];
const PROGRES = [['RGPD', 78], ['NIS 2', 61], ['ISO 27001', 44]] as const;
const ACTIONS = [
  ['Double authentification sur les messageries', 'Critique', '30 jours', true],
  ['Test de restauration des sauvegardes', 'Élevé', '60 jours', true],
  ['Revue des comptes inactifs', 'Élevé', '60 jours', false],
  ['Clauses de sécurité des prestataires', 'Moyen', '90 jours', false],
  ['Procédure en cas de rançongiciel', 'Moyen', '90 jours', false],
] as const;
const REPONSES = [
  ['Chiffrez-vous les ordinateurs portables ?', 'Oui, sur tous les postes'],
  ['Avez-vous une politique de mots de passe ?', 'Oui, validée en mars'],
  ['Qui prévient-on en cas d’incident ?', 'Le référent sécurité'],
  ['Testez-vous vos sauvegardes ?', 'À compléter'],
] as const;

export function Apercu() {
  const [vue, setVue] = useState<(typeof VUES)[number]>('Accueil');
  const cadre = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState(72);

  // Le cadre se redresse en descendant
  useEffect(() => {
    const c = cadre.current;
    if (!c || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let image = 0;
    const pose = () => {
      image = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.55)));
      c.style.setProperty('--p', p.toFixed(3));
    };
    const demande = () => { if (!image) image = requestAnimationFrame(pose); };
    pose();
    window.addEventListener('scroll', demande, { passive: true });
    return () => { cancelAnimationFrame(image); window.removeEventListener('scroll', demande); };
  }, []);

  // Le score monte à l'ouverture
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let image = 0;
    const t0 = performance.now();
    const monte = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0 - 500) / 1700));
      setScore(Math.round(41 + 31 * (1 - Math.pow(1 - p, 3))));
      if (p < 1) image = requestAnimationFrame(monte);
    };
    image = requestAnimationFrame(monte);
    return () => cancelAnimationFrame(image);
  }, []);

  return (
    <div className={s.scene3d}>
      <div className={s.cadre} ref={cadre}>
        <div className={s.ecran} role="group" aria-label="Aperçu de l’espace client, données fictives">
          <aside>
            <p className={s.ecranMarque}>Atelier Nova</p>
            {VUES.map((v) => <button type="button" key={v} aria-pressed={v === vue} onClick={() => setVue(v)}>{v}</button>)}
            <div aria-hidden="true">{FIXES.map((f) => <span key={f}>{f}</span>)}</div>
          </aside>
          <div className={s.ecranCorps}>
            <div className={s.ecranTete}><h2>{vue}</h2><small>Données fictives</small></div>
            <div key={vue} className={s.entre}>
              {vue === 'Accueil' && (
                <div className={s.tableau}>
                  <div className={s.bloc}>
                    <p>Score de sécurité</p>
                    <div className={s.anneau}>
                      <svg viewBox="0 0 120 120" aria-hidden="true">
                        <circle cx="60" cy="60" r="50" /><circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${score} 100`} />
                      </svg>
                      <strong>{score}</strong>
                    </div>
                  </div>
                  <div className={s.bloc}>
                    <p>Évolution sur six mois</p>
                    <svg className={s.courbe} viewBox="0 0 420 150" preserveAspectRatio="none" aria-hidden="true">
                      <defs><linearGradient id="sc-aire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7086ff" stopOpacity=".45" /><stop offset="1" stopColor="#7086ff" stopOpacity="0" /></linearGradient></defs>
                      <path d="M0 126C50 122 62 112 95 112S150 92 180 88S235 74 262 66S330 44 352 34S400 22 420 18V150H0Z" fill="url(#sc-aire)" />
                      <path className={s.trace} d="M0 126C50 122 62 112 95 112S150 92 180 88S235 74 262 66S330 44 352 34S400 22 420 18" />
                    </svg>
                    <div className={s.mois}><span>Juillet</span><span>Décembre</span></div>
                  </div>
                  <div className={s.bloc}>
                    <p>Avancement par texte</p>
                    {PROGRES.map(([n, v], i) => (
                      <div key={n} className={s.progres}><span>{n}</span><i><b style={{ width: `${v}%`, animationDelay: `${0.5 + i * 0.15}s` }} /></i><em>{v} %</em></div>
                    ))}
                  </div>
                  <div className={s.bloc}>
                    <p>À faire en premier</p>
                    {ACTIONS.slice(1, 4).map(([n, g]) => <div key={n} className={s.tache}><span>{n}</span><em data-g={g}>{g}</em></div>)}
                  </div>
                </div>
              )}
              {vue === 'Plan d’action' && (
                <ul className={s.liste}>
                  {ACTIONS.map(([n, g, d, f], i) => <li key={n} style={{ animationDelay: `${i * 70}ms` }}><i data-fait={f} /><span>{n}</span><em data-g={g}>{g}</em><small>{d}</small></li>)}
                </ul>
              )}
              {vue === 'Questionnaires' && (
                <ul className={s.liste}>
                  {REPONSES.map(([q, r], i) => <li key={q} style={{ animationDelay: `${i * 70}ms` }}><i data-fait={r !== 'À compléter'} /><span>{q}</span><small>{r}</small></li>)}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
