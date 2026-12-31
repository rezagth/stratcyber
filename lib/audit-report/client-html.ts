import type { AuditReportData } from '@/lib/audit-report/data';
import { getProviderIdentity } from '@/lib/contract/provider';
import { INTER, NEWSREADER } from '@/lib/audit-report/fonts';
import type { AuditBrief, BriefTopic, TopicStatus } from '@/lib/audit-report/topics';
import { PRIORITIES } from '@/lib/audit-report/topics';

/**
 * Rapport remis au client : court, dans les mots d'un dirigeant. Le détail (réponses, références, preuves)
 * reste dans l'annexe technique (html.ts). Toutes les valeurs sont échappées.
 */
function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const longDate = (d: Date | string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const STATUS: Record<TopicStatus, { label: string; className: string }> = {
  traiter: { label: 'À traiter', className: 'st-t' },
  ameliorer: { label: 'À améliorer', className: 'st-a' },
  verifier: { label: 'À vérifier', className: 'st-v' },
  enplace: { label: 'En place', className: 'st-e' },
};

/** Mêmes seuils que la maturité calculée par lib/audit/scoring.ts. */
export function levelFor(score: number | null): { title: string; text: string } {
  if (score === null) return { title: 'Votre niveau reste à établir.', text: 'Trop peu de réponses pour donner une note.' };
  if (score < 40) return { title: 'Votre entreprise est mal protégée.', text: 'Une attaque courante pourrait vous coûter cher. Les premières protections sont connues et rapides à mettre en place.' };
  if (score < 70) return { title: 'Votre entreprise est en partie protégée.', text: 'Les bases existent, mais il reste des portes ouvertes à fermer.' };
  return { title: 'Votre entreprise est bien protégée.', text: 'Il reste quelques points à renforcer, et à garder ce niveau dans le temps.' };
}

const LOGO = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L22 20.5H2z M12 9.2L16.4 17H7.6z" fill="#0b0f10" fill-rule="evenodd"/></svg>';

const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;

function priorityCard(t: BriefTopic, index: number): string {
  return `
  <article class="prio">
    <div class="num">${index + 1}</div>
    <div>
      <h3>${esc(t.nom)}</h3>
      <p class="risk">${esc(t.risque)}</p>
      <div class="two">
        <div><h4>Ce qu'on a constaté</h4>${list(t.constats.slice(0, 3))}</div>
        <div><h4>Ce qu'il faut faire</h4>${list(t.gestes.slice(0, 3))}</div>
      </div>
      <p class="who"><b>Qui :</b> ${esc(t.qui)} <span></span> <b>Temps estimé :</b> ${esc(lowerFirst(t.effort))}</p>
    </div>
  </article>`;
}

export function buildClientReportHtml(data: AuditReportData, brief: AuditBrief): string {
  const { audit, organizationName, scan } = data;
  const level = levelFor(brief.score);
  const score = brief.score === null ? null : Math.max(0, Math.min(100, Math.round(brief.score)));
  const todo = brief.topics.filter((t) => t.constats.length > 0);
  const priorities = todo.slice(0, PRIORITIES);
  const strengths = brief.topics.filter((t) => t.status === 'enplace');
  const unknown = brief.topics.filter((t) => t.inconnus > 0);
  const by = (h: BriefTopic['horizon']) => todo.filter((t) => t.horizon === h);
  const horizons = [
    { title: 'Ce mois-ci', hint: 'Les gestes qui évitent le pire.', topics: by('mois') },
    { title: 'Dans les 3 mois', hint: 'On consolide.', topics: by('trimestre') },
    { title: 'Ensuite', hint: "On installe de bonnes habitudes.", topics: by('ensuite') },
  ].filter((h) => h.topics.length > 0);

  const prov = getProviderIdentity();
  const legalLine = [prov.legalName, prov.siret ? `SIRET ${prov.siret}` : null, prov.address, prov.email].filter(Boolean).join(', ');

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>Rapport de sécurité informatique</title>
<style>
  @font-face { font-family: Inter; src: url(data:font/woff2;base64,${INTER}) format('woff2'); font-weight: 100 900; }
  @font-face { font-family: Newsreader; src: url(data:font/woff2;base64,${NEWSREADER}) format('woff2'); font-weight: 200 800; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font: 400 11.5pt/1.5 Inter, Arial, sans-serif; color: #0b0f10; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { break-after: page; }
  .page:last-child { break-after: auto; }
  h1, h2 { font-family: Newsreader, Georgia, serif; font-weight: 500; letter-spacing: -.02em; text-wrap: balance; }
  h1 { font-size: 38pt; line-height: 1.04; }
  h2 { font-size: 25pt; line-height: 1.1; margin-bottom: 4mm; break-after: avoid; }
  h3 { font-size: 15pt; line-height: 1.25; font-weight: 650; letter-spacing: -.015em; break-after: avoid; }
  h4 { font-size: 10pt; font-weight: 650; margin-bottom: 1mm; }
  ul { list-style: none; }
  li { padding-left: 4.5mm; position: relative; margin-bottom: 1.2mm; break-inside: avoid; }
  li::before { content: ''; position: absolute; left: 0; top: 2.35mm; width: 1.6mm; height: 1.6mm; border-radius: 50%; background: #0b0f10; }
  .soft { color: #4d585d; }
  .brand { display: flex; align-items: center; gap: 2.5mm; font-weight: 650; font-size: 13pt; letter-spacing: -.02em; }
  .top { display: flex; justify-content: space-between; align-items: center; padding-bottom: 5mm; border-bottom: .3mm solid #0b0f10; margin-bottom: 16mm; font-size: 10pt; }
  .lead { font-size: 14pt; line-height: 1.45; margin-top: 5mm; max-width: 150mm; }
  .gauge { margin: 13mm 0 14mm; }
  .gauge .n { font: 500 46pt/1 Newsreader, Georgia, serif; letter-spacing: -.03em; }
  .gauge .n small { font: 400 12pt/1 Inter, sans-serif; letter-spacing: 0; color: #4d585d; margin-left: 2mm; }
  .track { position: relative; height: 5mm; border-radius: 3mm; margin-top: 5mm; background: linear-gradient(90deg, #f0a077 0 40%, #f3d58a 40% 70%, #8fd9ae 70% 100%); }
  .track i { position: absolute; top: -1.8mm; width: 1.4mm; height: 8.6mm; margin-left: -.7mm; border-radius: 1mm; background: #0b0f10; box-shadow: 0 0 0 .7mm #fff; }
  .scale { position: relative; height: 5mm; margin-top: 2.5mm; font-size: 9.5pt; color: #4d585d; }
  .scale span { position: absolute; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; }
  .cols h3 { margin-bottom: 3mm; padding-top: 3mm; border-top: 1mm solid; }
  .bad h3 { border-color: #e2703a; } .good h3 { border-color: #1fa866; }
  .prio { display: grid; grid-template-columns: 13mm 1fr; padding: 5mm 0 5mm; border-top: .3mm solid #0b0f10; break-inside: avoid; }
  .num { font: 500 27pt/1 Newsreader, Georgia, serif; }
  .risk { margin: 1.2mm 0 3.5mm; color: #a33f0d; font-weight: 500; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; font-size: 10.5pt; line-height: 1.42; }
  .two li::before { top: 1.95mm; }
  .who { margin-top: 2.5mm; font-size: 10pt; color: #4d585d; } .who b { color: #0b0f10; font-weight: 600; } .who span { display: inline-block; width: 5mm; }
  .steps { margin-top: 4mm; font-size: 10.5pt; }
  .step { display: grid; grid-template-columns: 46mm 1fr; gap: 6mm; padding: 3.5mm 0; border-top: .3mm solid #0b0f10; break-inside: avoid; }
  .step p { font-size: 10pt; }
  .step ul { display: grid; grid-template-columns: 1fr 1fr; column-gap: 8mm; }
  .tb { columns: 2; column-gap: 10mm; font-size: 10.5pt; line-height: 1.3; }
  .tb div { display: flex; justify-content: space-between; align-items: center; gap: 3mm; min-height: 11mm; border-top: .2mm solid #ccd4d7; break-inside: avoid; }
  .keep { break-inside: avoid; }
  .st { display: inline-block; font-size: 9.5pt; font-weight: 600; padding: .7mm 3mm; border-radius: 4mm; white-space: nowrap; }
  .st-t { background: #fbdccb; color: #7c2d06; } .st-a { background: #fbeecb; color: #6a4a00; } .st-v { background: #e3e9ec; color: #33424a; } .st-e { background: #cdeedb; color: #0b5230; }
  .block { margin-top: 9mm; break-inside: avoid; }
  .block h3 { margin-bottom: 2.5mm; }
  .fine { font-size: 9.5pt; line-height: 1.45; color: #3d484d; } .fine li::before { top: 1.75mm; background: #7b868b; }
</style></head><body>

<section class="page">
  <div class="top"><span class="brand">${LOGO}InfraCyb</span><span>Confidentiel</span></div>
  <p class="soft">${organizationName ? `${esc(organizationName)}, ` : ''}${esc(longDate(audit.createdAt))}</p>
  <h1 style="margin-top:3mm">${esc(level.title)}</h1>
  <p class="lead">${esc(level.text)}</p>
  ${score === null ? '' : `<div class="gauge">
    <div class="n">${score}<small>sur 100</small></div>
    <div class="track"><i style="left:${score}%"></i></div>
    <div class="scale"><span style="left:0">Mal protégée</span><span style="left:40%">En partie protégée</span><span style="left:70%">Bien protégée</span></div>
  </div>`}
  <div class="cols">
    <div class="bad"><h3>À régler en premier</h3>${priorities.length > 0 ? list(priorities.map((t) => t.nom)) : '<p>Aucun point urgent.</p>'}</div>
    <div class="good"><h3>Déjà en place</h3>${strengths.length > 0 ? list(strengths.slice(0, 5).map((t) => t.fort)) : '<p>Aucun sujet n’est encore entièrement en place. C’est fréquent, et c’est ce que ce plan va changer.</p>'}</div>
  </div>
</section>

${priorities.length > 0 ? `<section class="page">
  <h2>${priorities.length > 1 ? `Vos ${priorities.length} priorités` : 'Votre priorité'}</h2>
  ${priorities.map(priorityCard).join('')}
` : '<section class="page">'}

  ${horizons.length > 0 ? `<div class="keep"><h2 style="margin-top:5mm">Par quoi commencer</h2>
  <p>Vous n'avez pas à tout faire d'un coup. Voici l'ordre conseillé.</p>
  <div class="steps">${horizons.map((h) => `<div class="step"><div><h3>${esc(h.title)}</h3><p class="soft">${esc(h.hint)}</p></div>${list(h.topics.map((t) => t.nom))}</div>`).join('')}</div></div>` : ''}
  ${scan.findings.length > 0 ? `<div class="block"><h3>Ce que nous avons vérifié nous-mêmes</h3>
    <p class="soft" style="margin-bottom:2mm">Contrôle extérieur, sans intrusion, sur les adresses que vous avez autorisées.</p>
    ${list(scan.findings.slice(0, 6).map((f) => `${f.title} (${f.host})`))}</div>` : ''}
  <div class="block">
    <h3>La suite</h3>
    <p>Lisez les ${priorities.length > 1 ? `${priorities.length} priorités` : 'points à régler'} avec votre prestataire informatique, puis fixez une date pour chacune. Nous pouvons vous aider à les mettre en place et vérifier le résultat avec vous.${prov.email ? ` Une question ? Écrivez à ${esc(prov.email)}.` : ''}</p>
  </div>
</section>

<section class="page">
  <h2>Tous les sujets</h2>
  <div class="tb">${brief.topics.map((t) => `<div><span>${esc(t.nom)}</span><span class="st ${STATUS[t.status].className}">${STATUS[t.status].label}</span></div>`).join('')}</div>
  ${unknown.length > 0 ? `<p class="soft" style="margin-top:4mm;font-size:10.5pt">Vous n'aviez pas toutes les réponses sur : ${esc(unknown.map((t) => lowerFirst(t.nom)).join(', '))}. Ces points comptent comme des manques dans la note tant qu'ils ne sont pas vérifiés.</p>` : ''}
  <div class="block">
    <h3>Ce qu'il faut savoir sur ce rapport</h3>
    <ul class="fine">
      <li>Il repose sur vos réponses, à la date de l'audit.${scan.checks > 0 ? ' Seul le contrôle extérieur a été vérifié par nos soins.' : " Nous ne les avons pas vérifiées sur vos machines."} La note sert à choisir par quoi commencer.</li>
      <li>Ce n'est ni un test d'intrusion, ni un avis juridique, ni une attestation de conformité (RGPD, NIS 2 ou autre). Il ne garantit pas l'absence de faille ou d'incident.</li>
      <li>InfraCyb n'est pas un prestataire qualifié par l'ANSSI. Si une loi vous impose un audit qualifié, celui-ci ne le remplace pas.</li>
      <li>Il décrit vos points faibles : gardez-le en lieu sûr et ne le transmettez qu'aux personnes concernées.</li>
      <li>Le détail des réponses, les textes officiels utilisés et le plan complet sont dans l'annexe technique, sur demande.</li>
    </ul>
    ${legalLine ? `<p class="fine" style="margin-top:4mm">${esc(legalLine)}</p>` : ''}
  </div>
</section>
</body></html>`;
}
