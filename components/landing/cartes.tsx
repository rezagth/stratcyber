import s from './landing.module.css';

/** Cartes du produit : chacune joue une petite scène de ce que fait vraiment l'application. */
export function Cartes() {
  return (
    <section id="produit" className={s.section}>
      <div className={s.centre} data-reveal>
        <h2 className={s.titre}>Tout le travail de sécurité au même endroit</h2>
        <p className={s.chapo}>Moins de fichiers Excel et de mails perdus. Chaque écran sert à avancer.</p>
      </div>
      <div className={s.cartes}>
        <article className={s.carte} data-halo data-reveal>
          <div className={s.scene} data-scene aria-hidden="true">
            <div className={s.cascade}>
              {['Vos sauvegardes sont-elles hors ligne ?', 'Qui a accès à la comptabilité ?', 'Les postes sont-ils à jour ?', 'Un salarié est parti ce mois-ci ?'].map((q) => <span key={q}>{q}</span>)}
            </div>
          </div>
          <h3>Un audit qui s’adapte</h3>
          <p>Les questions changent selon votre taille, votre activité et vos réponses.</p>
        </article>
        <article className={s.carte} data-halo data-reveal>
          <div className={s.scene} data-scene aria-hidden="true">
            <div className={s.frise}>
              <div className={s.friseTete}><span>30 jours</span><span>60 jours</span><span>90 jours</span></div>
              <b>Double authentification</b><b>Sauvegardes</b><b>Revue des accès</b><b>Prestataires</b><i />
            </div>
          </div>
          <h3>Un plan daté, action par action</h3>
          <p>Une échéance et un responsable pour chaque sujet, du plus urgent au moins urgent.</p>
        </article>
        <article className={s.carte} data-halo data-reveal>
          <div className={s.scene} data-scene aria-hidden="true">
            <div className={s.tableur}>{['Chiffrement', 'Sauvegardes', 'Accès', 'Incidents', 'Prestataires'].map((q) => <div key={q}><span>{q}</span><i /></div>)}</div>
          </div>
          <h3>Questionnaires clients préremplis</h3>
          <p>Importez le fichier Excel, les réponses connues se placent seules.</p>
        </article>
        <article className={s.carte} data-halo data-reveal>
          <div className={s.scene} data-scene aria-hidden="true">
            <div className={s.dossier}><span>Export des comptes.pdf</span><span>Test de restauration.pdf</span><span>Politique signée.pdf</span><div>Dossier de preuves</div></div>
          </div>
          <h3>Les preuves au bon endroit</h3>
          <p>Chaque justificatif est rangé avec l’action qu’il prouve.</p>
        </article>
        <article className={s.carte} data-halo data-reveal>
          <div className={s.scene} data-scene aria-hidden="true">
            <div className={s.confiance}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"><path d="M20 13c0 5-3.5 7.5-7.7 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path pathLength="1" d="m9 12 2 2 4-4" /></svg>
              <i /><i /><i />
            </div>
          </div>
          <h3>Une page de confiance</h3>
          <p>Un lien à envoyer à vos clients pour montrer où vous en êtes.</p>
        </article>
      </div>
    </section>
  );
}
