"use server";
import { prisma } from '../../lib/db';
import { AuditResult, CompanyProfile, ActionItem } from '../../types/audit';
import { auditQuestions } from '../../lib/audit/questions';
import { computeAuditResult } from '../../lib/audit/scoring';
import { rgpdQuestions, nis2Questions, doraQuestions, lmpQuestions, incidentQuestions, supplyChainQuestions, cloudQuestions, craQuestions, sectorSpecificQuestions } from '../../lib/audit/questions-extended';

import { getServerSession } from "next-auth";
import { organizationAllows } from '@/lib/billing/plans';
import { generateActionPlanForAudit } from '@/lib/audit/generate-plan';
import { logActivity } from '@/lib/activity-log';
import { authOptions } from "@/lib/auth/options";

async function getSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Non autorisé");
  }
  return session.user;
}

interface AuditData {
  profile: CompanyProfile;
  answers: { questionId: string; answer: string; score: number }[];
  result: AuditResult;
  actionPlan: ActionItem[];
}

export async function saveAudit(auditData: AuditData, organizationId?: string | null) {
  try {
    const sessionUser = await getSession();
    const userId = sessionUser.id;

    // Rattacher l'audit à un client : réservé à l'administrateur, et le client doit exister.
    // Sans ce rattachement, l'audit n'apparaît ni dans le plan d'action ni dans le dossier du client.
    let linkedOrganizationId: string | null = null;
    // Audit en libre-service : un compte client audite TOUJOURS sa propre organisation (lue dans la session,
    // jamais dans les paramètres), si son offre ou son essai l'inclut. L'audit est partagé d'office avec lui
    // et son plan d'action est généré automatiquement.
    const selfAudit = sessionUser.role === 'client';
    if (selfAudit) {
      if (!sessionUser.organizationId) return { success: false, error: 'Non autorisé' };
      const organization = await prisma.organization.findFirst({
        where: { id: sessionUser.organizationId },
        select: { id: true, plan: true, trialEndsAt: true },
      });
      if (!organization) return { success: false, error: 'Client introuvable' };
      if (!organizationAllows(organization, 'self_audit')) {
        return { success: false, error: 'Votre offre ne comprend pas l\'audit en libre-service.' };
      }
      linkedOrganizationId = organization.id;
    } else if (organizationId) {
      if (sessionUser.role !== 'admin') return { success: false, error: 'Non autorisé' };
      const organization = await prisma.organization.findFirst({ where: { id: organizationId }, select: { id: true } });
      if (!organization) return { success: false, error: 'Client introuvable' };
      linkedOrganizationId = organization.id;
    }

    // Le score, la maturité et les recommandations sont RECALCULÉS côté serveur à partir des réponses :
    // on ne fait pas confiance à un résultat calculé dans le navigateur.
    const answers = auditData.answers.map((a) => ({
      ...a,
      score: Math.min(5, Math.max(0, Number.isFinite(a.score) ? a.score : 0)),
    }));
    const result = computeAuditResult(answers);

    const audit = await prisma.audit.create({
      data: {
        userId,
        organizationId: linkedOrganizationId,
        sharedWithClient: selfAudit,
        score: result.globalScore,
        maturity: result.maturity,
        recommendations: result.recommendations.join('\n'),
        // Stocker le profil de l'entreprise en JSON
        companyProfile: JSON.stringify(auditData.profile),
        // Stocker le plan d'action en JSON
        actionPlan: JSON.stringify(auditData.actionPlan),
        responses: {
          create: answers.map(a => {
            // Create a combined array of all possible questions
            const allQuestions = [
              ...auditQuestions,
              ...rgpdQuestions,
              ...nis2Questions,
              ...doraQuestions,
              ...lmpQuestions,
              ...incidentQuestions,
              ...supplyChainQuestions,
              ...cloudQuestions,
              ...craQuestions,
              // Add sector specific questions
              ...Object.values(sectorSpecificQuestions).flat()
            ];
            
            // Find the question to get its category
            const question = allQuestions.find(q => q.id === a.questionId);
            
            return {
              question: a.questionId,
              category: question?.category || 'Autre',
              answer: a.answer,
              score: a.score,
            };
          }),
        },
      },
    });
    
    if (selfAudit && linkedOrganizationId) {
      await generateActionPlanForAudit({
        id: audit.id,
        organizationId: linkedOrganizationId,
        createdAt: audit.createdAt ?? new Date(),
        responses: answers.map((a) => ({ question: a.questionId, answer: a.answer, score: a.score })),
      });
      await logActivity(sessionUser, { action: 'client.audit.self', targetType: 'audit', targetId: audit.id, organizationId: linkedOrganizationId });
    }

    return { success: true, auditId: audit.id };
  } catch (error) {
    console.error('Erreur lors de la sauvegarde de l\'audit:', error);
    return { success: false, error: 'Erreur lors de la sauvegarde' };
  }
}