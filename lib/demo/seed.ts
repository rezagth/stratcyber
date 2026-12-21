import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { newTrustSlug } from '@/lib/trust/public-view';

/**
 * Client de démonstration, entièrement fictif, pour montrer StratCyber en rendez-vous en 15 minutes :
 * deux audits (progression visible), plan d'action en cours, mesures et preuves, politiques validées,
 * réponses de questionnaire et page de confiance publiée. Ne crée rien s'il existe déjà.
 */
export const DEMO_ORGANIZATION_NAME = 'Démo — Transports Lemaire (entreprise fictive)';
const DAY = 24 * 60 * 60 * 1000;

export async function createDemoOrganization(
  adminUserId: string,
  options: { clientEmail?: string; clientPassword?: string } = {},
  now = new Date()
) {
  const existing = await prisma.organization.findFirst({ where: { name: DEMO_ORGANIZATION_NAME }, select: { id: true } });
  if (existing) return { created: false as const, organizationId: existing.id };

  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const ahead = (days: number) => new Date(now.getTime() + days * DAY);

  const org = await prisma.organization.create({
    data: {
      name: DEMO_ORGANIZATION_NAME, sector: 'Transport et logistique', headcount: 85, plan: 'pro',
      trustPagePublished: true, trustPageSlug: newTrustSlug('transports-lemaire-demo'), trustPagePublishedAt: ago(20),
      trustPageIntro: 'Transports Lemaire protège les données de ses clients et la continuité de ses livraisons. Voici les mesures en place.',
    },
    select: { id: true },
  });
  const organizationId = org.id;

  const audits = [
    { days: 120, score: 41, answers: [['Gouvernance', 30], ['Technique', 45], ['RGPD', 50], ['Continuité', 35]] },
    { days: 10, score: 63, answers: [['Gouvernance', 60], ['Technique', 70], ['RGPD', 60], ['Continuité', 55]] },
  ] as const;
  for (const a of audits) {
    const audit = await prisma.audit.create({
      data: { userId: adminUserId, organizationId, sharedWithClient: true, score: a.score, maturity: a.score >= 60 ? 'Intermédiaire' : 'Initial', createdAt: ago(a.days) },
      select: { id: true },
    });
    await prisma.auditResponse.createMany({
      data: a.answers.map(([category, score]) => ({ auditId: audit.id, question: `demo-${category}`, category, answer: 'Réponse de démonstration', score })),
    });
  }

  await prisma.actionPlanItem.createMany({
    data: [
      { title: 'Activer la double authentification sur la messagerie', category: 'Technique', priority: 'Critique', status: 'Terminé', dueDate: ago(60) },
      { title: 'Tester la restauration des sauvegardes hors ligne', category: 'Continuité', priority: 'Haute', status: 'Terminé', dueDate: ago(30) },
      { title: 'Former les équipes à l’hameçonnage', category: 'Gouvernance', priority: 'Haute', status: 'En cours', dueDate: ahead(15) },
      { title: 'Rédiger le plan de réponse à incident', category: 'Gouvernance', priority: 'Haute', status: 'En cours', dueDate: ahead(30) },
      { title: 'Supprimer les comptes administrateurs partagés', category: 'Technique', priority: 'Critique', status: 'Non commencé', dueDate: ago(5) },
      { title: 'Mettre à jour le registre des traitements', category: 'RGPD', priority: 'Moyenne', status: 'Non commencé', dueDate: ahead(45) },
    ].map((item) => ({ ...item, organizationId })),
  });

  const controls = [
    { title: 'Double authentification des comptes', status: 'Conforme', frameworks: '["NIS2","ISO27001"]', owner: 'Responsable informatique' },
    { title: 'Sauvegardes hors ligne testées', status: 'Conforme', frameworks: '["NIS2"]', owner: 'Prestataire informatique' },
    { title: 'Sensibilisation des salariés', status: 'Partiellement conforme', frameworks: '["NIS2"]', owner: 'Direction' },
    { title: 'Gestion des comptes à privilèges', status: 'Non conforme', frameworks: '["NIS2","ISO27001"]', owner: 'Responsable informatique' },
    { title: 'Registre des traitements', status: 'Partiellement conforme', frameworks: '["RGPD"]', owner: 'Direction' },
  ];
  for (const c of controls) {
    const control = await prisma.control.create({ data: { ...c, organizationId }, select: { id: true, title: true } });
    if (c.status === 'Conforme') {
      await prisma.evidence.create({
        data: { controlId: control.id, organizationId, label: `Capture de configuration — ${c.title.toLowerCase()}`, source: 'Console d’administration', evidenceDate: ago(25), expiresAt: ahead(340) },
      });
    }
  }

  await prisma.clientPolicyDocument.createMany({
    data: [
      { type: 'PSSI', title: 'Politique de sécurité du système d’information', content: 'Document de démonstration.', status: 'Validé', version: 1, validatedAt: ago(40), validatedByName: 'Direction générale' },
      { type: 'Charte informatique', title: 'Charte informatique', content: 'Document de démonstration.', status: 'Validé', version: 2, validatedAt: ago(35), validatedByName: 'Direction générale' },
      { type: 'Incident', title: 'Procédure de réponse à incident', content: 'Document de démonstration.', status: 'À valider', version: 1 },
    ].map((p) => ({ ...p, organizationId })),
  });

  await prisma.securityAnswer.createMany({
    data: [
      { question: 'Utilisez-vous l’authentification multifacteur pour la messagerie et les accès distants ?', answer: 'Oui, la double authentification est obligatoire pour tous les comptes de messagerie et pour le VPN.', category: 'Accès' },
      { question: 'Vos sauvegardes sont-elles testées régulièrement ?', answer: 'Oui, une sauvegarde hors ligne est réalisée chaque nuit et un test de restauration est effectué chaque trimestre.', category: 'Continuité' },
      { question: 'Disposez-vous d’une politique de sécurité validée par la direction ?', answer: 'Oui, notre politique de sécurité a été validée par la direction générale et est revue chaque année.', category: 'Gouvernance' },
    ].map((a) => ({ ...a, organizationId, status: 'Validé', isNotApplicable: false, answeredAt: ago(20) })),
  });

  let clientUserId: string | null = null;
  if (options.clientEmail && options.clientPassword && options.clientPassword.length >= 12) {
    const email = options.clientEmail.trim().toLowerCase();
    if (!(await prisma.user.findUnique({ where: { email } }))) {
      const user = await prisma.user.create({
        data: { email, name: 'Compte de démonstration', password: await bcrypt.hash(options.clientPassword, 12), role: 'client', organizationId },
        select: { id: true },
      });
      clientUserId = user.id;
    }
  }
  return { created: true as const, organizationId, clientUserId };
}
