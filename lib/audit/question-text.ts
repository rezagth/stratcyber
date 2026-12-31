import type { AuditQuestion } from '@/types/audit';
import { auditQuestions } from '@/lib/audit/questions';
import {
  rgpdQuestions, nis2Questions, doraQuestions, lmpQuestions, incidentQuestions, supplyChainQuestions,
  cloudQuestions, craQuestions, isoQuestions, ebiosQuestions, sectorSpecificQuestions,
} from '@/lib/audit/questions-extended';

const byId = new Map<string, AuditQuestion>(
  [
    ...auditQuestions, ...rgpdQuestions, ...nis2Questions, ...doraQuestions, ...lmpQuestions, ...incidentQuestions,
    ...supplyChainQuestions, ...cloudQuestions, ...craQuestions, ...isoQuestions, ...ebiosQuestions,
    ...Object.values(sectorSpecificQuestions).flat(),
  ].map((q) => [q.id, q])
);

/** Les réponses enregistrées portent l'identifiant de la question (« t3 ») : on affiche son texte. */
export const questionText = (id: string) => byId.get(id)?.question ?? id;

const SCALE: Record<string, string> = { '1': 'Non', '2': 'Un peu', '3': 'En partie', '4': 'En grande partie', '5': 'Oui' };
export function readableAnswer(id: string, answer: string): string {
  if (answer.trim() === '') return 'Ne sait pas';
  const type = byId.get(id)?.type;
  if (type === 'scale') return SCALE[answer] ?? answer;
  if (type === 'boolean') return answer.charAt(0).toUpperCase() + answer.slice(1);
  return answer;
}
