import { prisma } from '@/lib/db';
import { brandingForOrganization } from '@/lib/partners/branding';

/**
 * Dossier de preuves de sécurité d'une entreprise, à remettre à un client donneur d'ordre ou à un assureur.
 *
 * Contenu : mesures (contrôles) avec leur statut et leurs preuves, politiques validées, avancement du plan
 * d'action, réponses de questionnaire validées et dernier audit partagé. Exclu volontairement : notes
 * internes d'InfraCyb, journal des décisions, risques, incidents et vulnérabilités, comptes utilisateurs.
 */
export type EvidenceDossier = {
  organizationName: string;
  generatedAt: Date;
  /** Partenaire qui accompagne l'entreprise (marque blanche), affiché en tête du dossier. */
  partnerName: string | null;
  lastAudit: { date: Date; score: number | null; maturity: string | null } | null;
  actions: { total: number; done: number; inProgress: number };
  controls: {
    title: string; status: string; frameworks: string[]; owner: string | null;
    evidences: { label: string; source: string | null; evidenceDate: Date; expiresAt: Date | null; link: string | null; expired: boolean }[];
  }[];
  policies: { title: string; version: number; validatedAt: Date | null; validatedByName: string | null }[];
  answers: { question: string; answer: string; category: string | null }[];
};

const frameworksOf = (raw: unknown): string[] => {
  if (typeof raw !== 'string') return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export async function buildEvidenceDossier(organizationId: string, now = new Date()): Promise<EvidenceDossier | null> {
  const organization = await prisma.organization.findFirst({ where: { id: organizationId }, select: { id: true, name: true } });
  if (!organization) return null;
  const byOrg = { organizationId };
  const [audits, actions, controls, evidences, policies, answers] = await Promise.all([
    prisma.audit.findMany({ where: { ...byOrg, sharedWithClient: true }, select: { createdAt: true, score: true, maturity: true } }),
    prisma.actionPlanItem.findMany({ where: byOrg, select: { status: true } }),
    prisma.control.findMany({ where: byOrg, orderBy: { title: 'asc' }, select: { id: true, title: true, status: true, frameworks: true, owner: true } }),
    prisma.evidence.findMany({ where: byOrg, select: { controlId: true, label: true, source: true, evidenceDate: true, expiresAt: true, link: true } }),
    prisma.clientPolicyDocument.findMany({ where: { ...byOrg, status: 'Validé' }, orderBy: { title: 'asc' }, select: { title: true, version: true, validatedAt: true, validatedByName: true } }),
    prisma.securityAnswer.findMany({ where: { ...byOrg, status: 'Validé' }, select: { question: true, answer: true, isNotApplicable: true, notApplicableReason: true, category: true } }),
  ]);
  const branding = await brandingForOrganization(organization.id);
  const latest = [...audits].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  return {
    organizationName: organization.name,
    generatedAt: now,
    partnerName: branding?.name ?? null,
    lastAudit: latest ? { date: new Date(latest.createdAt), score: latest.score ?? null, maturity: latest.maturity ?? null } : null,
    actions: {
      total: actions.length,
      done: actions.filter((a) => a.status === 'Terminé').length,
      inProgress: actions.filter((a) => a.status === 'En cours').length,
    },
    controls: controls
      .filter((c) => c.status !== 'Non applicable')
      .map((c) => ({
        title: c.title,
        status: c.status,
        frameworks: frameworksOf(c.frameworks),
        owner: c.owner ?? null,
        evidences: evidences
          .filter((e) => e.controlId === c.id)
          .map((e) => ({
            label: e.label, source: e.source ?? null, evidenceDate: new Date(e.evidenceDate),
            expiresAt: e.expiresAt ? new Date(e.expiresAt) : null, link: e.link ?? null,
            expired: !!e.expiresAt && new Date(e.expiresAt).getTime() < now.getTime(),
          })),
      })),
    policies: policies.map((p) => ({ title: p.title, version: p.version ?? 1, validatedAt: p.validatedAt ?? null, validatedByName: p.validatedByName ?? null })),
    answers: answers.map((a) => ({
      question: a.question,
      answer: a.isNotApplicable ? `Non applicable${a.notApplicableReason ? ` : ${a.notApplicableReason}` : ''}` : (a.answer ?? ''),
      category: a.category ?? null,
    })),
  };
}

function esc(value: unknown): string {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const d = (v: Date | null) => (v ? new Date(v).toLocaleDateString('fr-FR') : '—');
/** N'affiche un lien cliquable que pour une adresse http(s) : jamais de javascript: ni de data:. */
const linkCell = (link: string | null) =>
  !link ? '—' : /^https?:\/\//i.test(link) ? `<a href="${esc(link)}">${esc(link)}</a>` : esc(link);

/** Document HTML autonome, prêt à imprimer en PDF depuis le navigateur. */
export function renderEvidenceDossierHtml(dossier: EvidenceDossier): string {
  const compliant = dossier.controls.filter((c) => c.status === 'Conforme').length;
  const assessed = dossier.controls.filter((c) => c.status !== 'Non évalué').length;
  const controlRows = dossier.controls.map((c) => `
      <tr><td><strong>${esc(c.title)}</strong>${c.frameworks.length ? `<br><span class="muted">${esc(c.frameworks.join(', '))}</span>` : ''}</td>
      <td>${esc(c.status)}</td><td>${esc(c.owner ?? '—')}</td>
      <td>${c.evidences.length === 0 ? '<span class="muted">Aucune preuve</span>' : `<ul>${c.evidences.map((e) => `<li>${esc(e.label)} — ${d(e.evidenceDate)}${e.expiresAt ? `, valable jusqu'au ${d(e.expiresAt)}` : ''}${e.expired ? ' <strong>(expirée)</strong>' : ''}${e.source ? `<br><span class="muted">${esc(e.source)}</span>` : ''}${e.link ? `<br>${linkCell(e.link)}` : ''}</li>`).join('')}</ul>`}</td></tr>`).join('');

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Dossier de sécurité — ${esc(dossier.organizationName)}</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #1f2937; max-width: 960px; margin: 32px auto; padding: 0 24px; font-size: 14px; line-height: 1.5; }
  h1 { font-size: 24px; margin-bottom: 4px; } h2 { font-size: 18px; margin-top: 32px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; } th, td { text-align: left; vertical-align: top; padding: 6px 8px; border-bottom: 1px solid #e5e7eb; }
  th { background: #f9fafb; } ul { margin: 0; padding-left: 18px; } .muted { color: #6b7280; font-size: 12px; }
  .kpis { display: flex; gap: 24px; flex-wrap: wrap; } .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; }
  @media print { body { margin: 0; } a { color: inherit; } }
</style></head><body>
<h1>Dossier de sécurité de l'information</h1>
<p><strong>${esc(dossier.organizationName)}</strong> — établi le ${d(dossier.generatedAt)}${dossier.partnerName ? ` — accompagné par ${esc(dossier.partnerName)}` : ''}</p>
<div class="kpis">
  <div class="kpi">Mesures conformes<br><strong>${compliant} / ${assessed}</strong></div>
  <div class="kpi">Plan d'action<br><strong>${dossier.actions.done} / ${dossier.actions.total} actions terminées</strong></div>
  <div class="kpi">Dernier audit<br><strong>${dossier.lastAudit ? `${d(dossier.lastAudit.date)}${dossier.lastAudit.score != null ? ` — ${Math.round(dossier.lastAudit.score)} / 100` : ''}` : '—'}</strong></div>
  <div class="kpi">Politiques validées<br><strong>${dossier.policies.length}</strong></div>
</div>
<h2>Mesures de sécurité et preuves</h2>
${dossier.controls.length === 0 ? '<p class="muted">Aucune mesure évaluée.</p>' : `<table><thead><tr><th>Mesure</th><th>Statut</th><th>Responsable</th><th>Preuves</th></tr></thead><tbody>${controlRows}</tbody></table>`}
<h2>Politiques validées par la direction</h2>
${dossier.policies.length === 0 ? '<p class="muted">Aucune politique validée.</p>' : `<table><thead><tr><th>Politique</th><th>Version</th><th>Validée le</th><th>Par</th></tr></thead><tbody>${dossier.policies.map((p) => `<tr><td>${esc(p.title)}</td><td>${esc(p.version)}</td><td>${d(p.validatedAt)}</td><td>${esc(p.validatedByName ?? '—')}</td></tr>`).join('')}</tbody></table>`}
<h2>Réponses validées aux questionnaires de sécurité</h2>
${dossier.answers.length === 0 ? '<p class="muted">Aucune réponse validée.</p>' : `<table><thead><tr><th>Question</th><th>Réponse</th></tr></thead><tbody>${dossier.answers.map((a) => `<tr><td>${esc(a.question)}</td><td>${esc(a.answer)}</td></tr>`).join('')}</tbody></table>`}
<p class="muted" style="margin-top:32px">Document établi à partir des informations déclarées et des preuves enregistrées dans StratCyber (InfraCyb). Il ne constitue ni une certification ni un avis juridique.</p>
</body></html>`;
}
