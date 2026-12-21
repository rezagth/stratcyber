'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

type Proposal = { question: string; aiDraft?: string | null; proposal: null | { sourceQuestion: string; answer: string | null; isNotApplicable: boolean; notApplicableReason: string | null; status: string } };
type Result = { total: number; covered: number; aiDrafts?: number; aiAvailable?: boolean; skipped: number; proposals: Proposal[] };

/** Le client colle un questionnaire reçu et retrouve les réponses qu'il a déjà données, à relire avant envoi. */
export default function QuestionnaireImportPage() {
  const [text, setText] = useState('');
  const [isCsv, setIsCsv] = useState(false);
  const [withAi, setWithAi] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Fichier Excel lu DANS le navigateur : seule la première colonne (les questions) part au serveur.
  async function loadExcel(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) { setError('Fichier trop volumineux (5 Mo maximum).'); return; }
    try {
      const { default: readXlsxFile } = await import('read-excel-file');
      const rows = await readXlsxFile(file);
      const questions = rows
        .map((row) => (row[0] == null ? '' : String(row[0]).replace(/\s+/g, ' ').trim()))
        .filter(Boolean);
      setText(questions.join('\n'));
      setIsCsv(false);
    } catch {
      setError('Lecture du fichier impossible : utilisez un fichier .xlsx avec les questions en première colonne.');
    }
  }

  async function run(format: 'json' | 'csv') {
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/client/security-answers/bulk-suggest', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, csv: isCsv, format, aiDrafts: withAi }),
      });
      if (!res.ok) { setError((await res.json().catch(() => ({}))).error ?? 'Traitement impossible.'); return; }
      if (format === 'csv') {
        const url = URL.createObjectURL(await res.blob());
        const a = document.createElement('a');
        a.href = url; a.download = 'questionnaire-pre-rempli.csv'; a.click();
        URL.revokeObjectURL(url);
      } else {
        setResult(await res.json());
      }
    } finally { setBusy(false); }
  }

  return (
    <div className="container mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Pré-remplir un questionnaire</h1>
      <Card>
        <CardHeader>
          <CardTitle>Questionnaire reçu</CardTitle>
          <CardDescription>
            Importez le fichier Excel reçu, ou collez les questions (une par ligne, ou le contenu d&apos;un fichier CSV avec la question en première colonne).
            Seules vos réponses déjà enregistrées sont proposées : relisez chaque ligne avant de l&apos;envoyer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="block text-sm">
            Importer un fichier Excel (.xlsx, questions en première colonne) :
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="mt-1 block text-sm"
              onChange={(e) => void loadExcel(e.target.files?.[0])} />
          </label>
          <Textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder="Utilisez-vous l'authentification multifacteur ?" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isCsv} onChange={(e) => setIsCsv(e.target.checked)} />
            Le texte vient d&apos;un fichier CSV (question en première colonne)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={withAi} onChange={(e) => setWithAi(e.target.checked)} />
            Proposer un brouillon IA pour les questions sans réponse (seule la question est envoyée, 20 au maximum)
          </label>
          <div className="flex gap-2">
            <Button onClick={() => run('json')} disabled={busy || !text.trim()}>Proposer des réponses</Button>
            <Button variant="outline" onClick={() => run('csv')} disabled={busy || !text.trim()}>Télécharger le CSV pré-rempli</Button>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle>{result.covered} réponse(s) trouvée(s) sur {result.total} question(s)</CardTitle>
            {withAi && result.aiAvailable === false && <CardDescription>L&apos;IA n&apos;est pas activée sur cette plateforme : aucun brouillon généré.</CardDescription>}
            {result.skipped > 0 && <CardDescription>{result.skipped} ligne(s) ignorée(s) : trop courtes ou trop longues.</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-4">
            {result.proposals.map((p) => (
              <div key={p.question} className="rounded-md border p-3">
                <p className="font-medium">{p.question}</p>
                {p.proposal ? (
                  <div className="mt-2 space-y-1 text-sm">
                    <p>{p.proposal.isNotApplicable ? `Non applicable : ${p.proposal.notApplicableReason ?? ''}` : p.proposal.answer}</p>
                    <p className="text-muted-foreground">D&apos;après : « {p.proposal.sourceQuestion} » <Badge variant="outline">{p.proposal.status}</Badge></p>
                  </div>
                ) : p.aiDraft ? (
                  <div className="mt-2 space-y-1 text-sm">
                    <p className="whitespace-pre-line">{p.aiDraft}</p>
                    <p className="text-muted-foreground"><Badge variant="secondary">Brouillon IA</Badge> à adapter et vérifier avant envoi</p>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">Aucune réponse existante : à rédiger.</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
