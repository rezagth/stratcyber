'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AuditQuestion } from '@/types/audit';
import { UNKNOWN, answerLabel, optionsFor, type AnswerMap } from '@/lib/audit/questionnaire';

const CATEGORY_LABELS: Record<string, string> = {
  Technique: 'Protection technique',
  Organisationnel: 'Organisation',
  GRC: 'Risques et prestataires',
  Incidents: 'En cas d’attaque',
  Sensibilisation: 'Équipe et réflexes',
  RGPD: 'Données personnelles',
  SupplyChain: 'Fournisseurs',
  Secteur: 'Votre secteur',
};
const categoryLabel = (c: string) => CATEGORY_LABELS[c] ?? c;

interface QuestionDeckProps {
  questions: AuditQuestion[];
  answers: AnswerMap;
  onAnswer: (questionId: string, value: string) => void;
  onFinish: () => void;
  onBackToProfile: () => void;
}

/** Une question par écran : un clic (ou une touche) répond et passe à la suivante, puis un écran de relecture. */
export default function QuestionDeck({ questions, answers, onAnswer, onFinish, onBackToProfile }: QuestionDeckProps) {
  const total = questions.length;
  const firstOpen = questions.findIndex((q) => !answers[q.id]);
  // index === total : écran de relecture. On reprend à la première question sans réponse.
  const [index, setIndex] = useState(firstOpen === -1 ? total : firstOpen);
  const [returnToReview, setReturnToReview] = useState(firstOpen === -1);
  const [picked, setPicked] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const question = index < total ? questions[index] : null;
  const answered = questions.filter((q) => answers[q.id]).length;
  const categories = useMemo(() => [...new Set(questions.map((q) => q.category))], [questions]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // Chaque question s'affiche en haut de l'écran, et le focus la suit (clavier, lecteurs d'écran).
  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' });
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  const goTo = useCallback((next: number) => {
    if (timer.current) clearTimeout(timer.current);
    setPicked(null);
    setIndex(Math.min(total, Math.max(0, next)));
  }, [total]);

  const answer = useCallback((value: string) => {
    if (!question || picked) return;
    onAnswer(question.id, value);
    setPicked(value);
    timer.current = setTimeout(() => {
      setPicked(null);
      setIndex(returnToReview ? total : index + 1);
    }, 220);
  }, [question, picked, onAnswer, returnToReview, total, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!question || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      // Le chiffre se lit aussi par sa touche : sur un clavier français, « 1 » s'écrit avec Maj.
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
      const options = optionsFor(question);
      if (digit === '0') { e.preventDefault(); answer(UNKNOWN); }
      else if (digit && options[Number(digit) - 1]) { e.preventDefault(); answer(options[Number(digit) - 1].value); }
      else if (e.key === 'ArrowLeft' && index > 0) goTo(index - 1);
      else if (e.key === 'ArrowRight' && answers[question.id]) goTo(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, answer, answers, goTo, index]);

  const progress = (
    <div ref={top} className="scroll-mt-24 space-y-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-foreground">{question ? categoryLabel(question.category) : 'Relecture'}</span>
        <span className="tabular-nums text-muted-foreground">{question ? `Question ${index + 1} sur ${total}` : `${answered} sur ${total}`}</span>
      </div>
      <div className="flex gap-1" role="progressbar" aria-label="Progression de l'audit" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}>
        {categories.map((c) => {
          const list = questions.filter((q) => q.category === c);
          const done = list.filter((q) => answers[q.id]).length;
          return (
            <div key={c} title={categoryLabel(c)} className="h-1.5 overflow-hidden rounded-full bg-muted" style={{ flexGrow: list.length, flexBasis: 0 }}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(done / list.length) * 100}%` }} />
            </div>
          );
        })}
      </div>
    </div>
  );

  if (!question) {
    const unknown = questions.filter((q) => answers[q.id] === UNKNOWN);
    const missing = questions.filter((q) => !answers[q.id]);
    const revise = (id: string) => { setReturnToReview(true); goTo(questions.findIndex((q) => q.id === id)); };
    return (
      <div className="space-y-8">
        {progress}
        <div className="space-y-2">
          <h2 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
            {missing.length === 0 ? 'C’est complet' : `Il reste ${missing.length} question${missing.length > 1 ? 's' : ''}`}
          </h2>
          <p className="text-muted-foreground">
            {unknown.length > 0
              ? `${unknown.length} réponse${unknown.length > 1 ? 's' : ''} « Je ne sais pas » : ${unknown.length > 1 ? 'elles comptent comme des manques' : 'elle compte comme un manque'} dans le score tant que ce n’est pas vérifié.`
              : 'Vous pouvez relire vos réponses ou enregistrer l’audit.'}
          </p>
        </div>
        {missing.length > 0
          ? <Button type="button" size="lg" className="h-14 w-full text-base" onClick={() => { setReturnToReview(false); goTo(questions.findIndex((q) => !answers[q.id])); }}>Continuer</Button>
          : <Button type="button" size="lg" className="h-14 w-full text-base" onClick={onFinish}>Enregistrer l’audit et créer le plan d’action</Button>}
        {unknown.length > 0 && <ReviewList title="À vérifier" questions={unknown} answers={answers} onPick={revise} />}
        {categories.map((c) => (
          <details key={c} className="border-t border-border pt-4">
            <summary className="cursor-pointer font-medium">{categoryLabel(c)}</summary>
            <ReviewList questions={questions.filter((q) => q.category === c)} answers={answers} onPick={revise} />
          </details>
        ))}
      </div>
    );
  }

  const options = optionsFor(question);
  const current = picked ?? answers[question.id];
  return (
    <div className="space-y-8">
      {progress}
      <div className="flex min-h-36 flex-col justify-end">
        <h2 ref={heading} tabIndex={-1} aria-live="polite" className="text-2xl font-semibold leading-snug tracking-tight text-balance outline-none md:text-3xl md:leading-snug">
          {question.question}
        </h2>
      </div>
      <div className={`grid gap-3 ${options.length === 3 ? 'md:grid-cols-3' : 'grid-cols-2'}`} role="group" aria-label="Votre réponse">
        {options.map((o, i) => {
          const selected = current === o.value;
          return (
            <button key={o.value} type="button" aria-pressed={selected} onClick={() => answer(o.value)}
              className={`flex min-h-20 items-center justify-between gap-3 rounded-xl border-2 px-5 text-left text-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-card-foreground hover:border-primary/40'}`}>
              <span>{o.label}</span>
              {selected ? <Check className="h-5 w-5 shrink-0" aria-hidden /> : <kbd className="hidden shrink-0 font-sans text-sm text-muted-foreground md:block" aria-hidden>{i + 1}</kbd>}
            </button>
          );
        })}
        <button type="button" aria-pressed={current === UNKNOWN} onClick={() => answer(UNKNOWN)}
          className={`col-span-full flex min-h-14 items-center justify-between rounded-xl border-2 border-dashed px-5 text-left font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            current === UNKNOWN ? 'border-primary bg-accent text-accent-foreground' : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'}`}>
          <span>Je ne sais pas, à vérifier</span>
          <kbd className="hidden font-sans text-sm md:block" aria-hidden>0</kbd>
        </button>
      </div>
      <div className="flex items-center justify-between gap-4">
        <Button type="button" variant="ghost" onClick={() => (index === 0 ? onBackToProfile() : goTo(index - 1))}>
          <ArrowLeft className="mr-2 h-4 w-4" />{index === 0 ? 'Profil' : 'Précédente'}
        </Button>
        {answers[question.id] && (
          <Button type="button" variant="ghost" onClick={() => goTo(returnToReview ? total : index + 1)}>{returnToReview ? 'Retour à la relecture' : 'Suivante'}</Button>
        )}
      </div>
      {question.description && (
        <details key={question.id} className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">D’où vient cette question ?</summary>
          <p className="mt-2">{question.description}</p>
        </details>
      )}
      <p className="text-xs text-muted-foreground">
        Vos réponses sont gardées dans ce navigateur : vous pouvez fermer et reprendre plus tard.
        <span className="hidden md:inline"> Au clavier, les chiffres répondent et les flèches changent de question.</span>
      </p>
    </div>
  );
}

function ReviewList({ title, questions, answers, onPick }: { title?: string; questions: AuditQuestion[]; answers: AnswerMap; onPick: (id: string) => void }) {
  return (
    <div className="space-y-2">
      {title && <h3 className="font-medium">{title}</h3>}
      <ul className="divide-y divide-border">
        {questions.map((q) => (
          <li key={q.id}>
            <button type="button" onClick={() => onPick(q.id)} className="flex w-full items-start justify-between gap-6 py-3 text-left hover:text-primary">
              <span className="text-sm">{q.question}</span>
              <span className="shrink-0 text-sm font-medium">{answerLabel(q, answers[q.id])}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
