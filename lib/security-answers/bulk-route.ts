import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jsonError } from '@/lib/auth/api-auth';
import { addAiDrafts, bulkSuggest, parseQuestionList, toPrefillCsv } from '@/lib/security-answers/bulk';
import { generateText, isAiConfigured } from '@/lib/ai/provider';

/** Logique commune aux routes administrateur et client ; `organizationId` est déjà autorisé par l'appelant. */
export async function handleBulkSuggest(organizationId: string, body: unknown) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const parsed = parseQuestionList(typeof b.text === 'string' ? b.text : '', { csv: b.csv === true });
  if ('error' in parsed) return jsonError(parsed.error, 400);
  const stored = await prisma.securityAnswer.findMany({
    where: { organizationId },
    select: { id: true, question: true, answer: true, isNotApplicable: true, notApplicableReason: true, status: true, answeredAt: true },
  });
  const result = bulkSuggest(parsed.questions, stored.map((s) => ({ ...s, answeredAt: new Date(s.answeredAt) })));
  const aiDrafts = b.aiDrafts === true && isAiConfigured() ? await addAiDrafts(result.proposals, (p) => generateText(p)) : 0;
  if (b.format === 'csv') {
    return new NextResponse(toPrefillCsv(result.proposals), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="questionnaire-pre-rempli.csv"', 'Cache-Control': 'no-store' },
    });
  }
  return NextResponse.json({ total: parsed.questions.length, covered: result.covered, aiDrafts, aiAvailable: isAiConfigured(), skipped: parsed.skipped, proposals: result.proposals });
}
