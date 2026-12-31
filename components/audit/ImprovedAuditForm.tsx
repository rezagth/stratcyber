'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useForm, Controller, SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Building2, Shield } from 'lucide-react';
import QuestionDeck from './QuestionDeck';
import { clearDraft, exampleAnswers, groupByCategory, isTestClient, readDraft, toAuditAnswers, writeDraft, type AnswerMap, type AuditDraft } from '@/lib/audit/questionnaire';
import { saveAudit } from '@/app/strategie/actions';
import { CompanyProfile, AuditQuestion } from '@/types/audit';
import { generateQuestionsForProfile, computeAuditResult, generateActionPlan } from '../../lib/audit/engine';
import { getApplicableRegulations } from '../../lib/compliance/company-profile';

// Schéma de validation pour le profil d'entreprise
const profileSchema = z.object({
  sector: z.enum(['Finance', 'Santé', 'Énergie', 'Transport', 'Numérique', 'Administration', 'Industrie', 'Commerce', 'Autre']),
  size: z.enum(['TPE', 'PME', 'ETI', 'GE']),
  isOIV: z.boolean().optional(),
  isOSE: z.boolean().optional(),
  isFinancial: z.boolean().optional(),
  hasPersonalData: z.boolean(),
  hasCriticalInfra: z.boolean().optional(),
  isProductManufacturer: z.boolean().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

const defaultProfile: CompanyProfile = {
  sector: 'Autre',
  size: 'PME',
  isOIV: false,
  isOSE: false,
  isFinancial: false,
  hasPersonalData: true,
  hasCriticalInfra: false,
  isProductManufacturer: false,
  applicableRegulations: [],
};

const sectorIcons = {
  Finance: '🏦',
  Santé: '🏥',
  Énergie: '⚡',
  Transport: '🚛',
  Numérique: '💻',
  Administration: '🏛️',
  Industrie: '🏭',
  Commerce: '🛒',
  Autre: '🏢'
};

interface ImprovedAuditFormProps {
  initialProfile?: CompanyProfile;
  /** Audit en libre-service par un compte client : pas de choix du client, retour vers son plan d'action. */
  selfService?: boolean;
}

/** Profil complet : cases non cochées à « non » et réglementations applicables déduites. */
function withRegulations(data: ProfileFormData): CompanyProfile {
  const base: CompanyProfile = {
    ...data,
    isOIV: data.isOIV || false,
    isOSE: data.isOSE || false,
    isFinancial: data.isFinancial || false,
    hasCriticalInfra: data.hasCriticalInfra || false,
    isProductManufacturer: data.isProductManufacturer || false,
    applicableRegulations: [],
  };
  return { ...base, applicableRegulations: getApplicableRegulations(base) };
}

export default function ImprovedAuditForm({ initialProfile, selfService = false }: ImprovedAuditFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<'profile' | 'questions' | 'loading'>('profile');
  const [profile, setProfile] = useState<CompanyProfile>(initialProfile || defaultProfile);
  const [questions, setQuestions] = useState<AuditQuestion[]>([]);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [draft, setDraft] = useState<AuditDraft | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Choix du client pour lequel l'audit est réalisé (liste disponible pour l'administrateur seulement).
  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const chooseClientRef = useRef<(id: string) => Promise<void>>(async () => {});
  useEffect(() => {
    if (selfService) return;
    fetch('/api/organizations')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Array<{ id: string; name: string }>) => {
        const all = Array.isArray(list) ? list : [];
        setClients(all);
        // Arrivée depuis le dossier d'un client (?client=<id>) : on présélectionne ce client.
        const wanted = new URLSearchParams(window.location.search).get('client');
        if (wanted && all.some((c) => c.id === wanted)) void chooseClientRef.current(wanted);
      })
      .catch(() => setClients([]));
  }, [selfService]);

  const profileForm = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile,
  });

  // Choisir un client préremplit le secteur et la taille connus de son dossier (modifiables ensuite).
  async function chooseClient(id: string) {
    setOrganizationId(id);
    setAnswers({}); // les réponses d'un client ne passent jamais à un autre
    setProfileNotice(null);
    if (!id) return;
    try {
      const res = await fetch(`/api/organizations/${id}`);
      if (!res.ok) return;
      const org = await res.json();
      if (typeof org?.sector === 'string' && org.sector in sectorIcons) {
        profileForm.setValue('sector', org.sector as ProfileFormData['sector'], { shouldDirty: true });
      }
      const sectorKnown = typeof org?.sector === 'string' && org.sector in sectorIcons;
      let sizeKnown = ['TPE', 'PME', 'ETI', 'GE'].includes(org?.size);
      if (sizeKnown) {
        profileForm.setValue('size', org.size as ProfileFormData['size'], { shouldDirty: true });
      } else if (typeof org?.headcount === 'number' && org.headcount > 0) {
        // Taille déduite de l'effectif (seuils INSEE) quand le dossier n'a pas de taille.
        const h = org.headcount as number;
        profileForm.setValue('size', h < 10 ? 'TPE' : h < 250 ? 'PME' : h < 5000 ? 'ETI' : 'GE', { shouldDirty: true });
        sizeKnown = true;
      }
      setProfileNotice(
        sectorKnown && sizeKnown
          ? null
          : "Le dossier de ce client n'a pas de secteur ou de taille renseignés : vérifiez-les ci-dessous (et complétez l'onglet Profil du dossier)."
      );
    } catch {
      // Le préremplissage est un confort : en cas d'échec, le formulaire reste utilisable à la main.
    }
  }

  chooseClientRef.current = chooseClient;

  // Audit commencé puis quitté : on propose de le reprendre.
  useEffect(() => { if (step === 'profile') setDraft(readDraft(organizationId)); }, [organizationId, step]);

  function startQuestions(nextProfile: CompanyProfile, nextAnswers: AnswerMap) {
    const generated = groupByCategory(generateQuestionsForProfile(nextProfile));
    const known = new Set(generated.map((q) => q.id));
    setProfile(nextProfile);
    setQuestions(generated);
    setAnswers(Object.fromEntries(Object.entries(nextAnswers).filter(([id]) => known.has(id))));
    setSaveError(null);
    setStep('questions');
  }

  function answerQuestion(questionId: string, value: string) {
    const next = { ...answers, [questionId]: value };
    setAnswers(next);
    writeDraft(organizationId, { profile, answers: next, savedAt: Date.now() });
  }

  const onSubmitProfile: SubmitHandler<ProfileFormData> = (data) => {
    const updatedProfile = withRegulations(data);
    // Un profil modifié garde les réponses déjà données (retour en arrière, ou audit en cours).
    startQuestions(updatedProfile, Object.keys(answers).length > 0 ? answers : draft?.answers ?? {});
  };

  const submitAnswers = async () => {
    setSaveError(null);
    setStep('loading');

    try {
      const answersWithScores = toAuditAnswers(questions, answers);

      const finalResult = computeAuditResult(answersWithScores);
      const finalActionPlan = generateActionPlan(finalResult, answersWithScores);

      const auditData = {
        profile,
        answers: answersWithScores,
        result: finalResult,

        actionPlan: finalActionPlan as any, // cast for type compatibility
      };

      const result = await saveAudit(auditData, selfService ? null : organizationId || null);
      
      if (result.success) {
        clearDraft(organizationId);
        router.push(selfService ? '/client/action-plan?fromAudit=1' : organizationId ? `/dashboard/organizations/${organizationId}/action-plan` : '/dashboard');
      } else {
        console.error('Erreur lors de la sauvegarde:', result.error);
        setSaveError(result.error ?? "L'audit n'a pas pu être enregistré. Vos réponses sont gardées : réessayez.");
        setStep('questions');
      }
    } catch (error) {
      console.error('Erreur lors de la soumission:', error);
      setSaveError("L'audit n'a pas pu être enregistré. Vos réponses sont gardées : réessayez.");
      setStep('questions');
    }
  };

  if (step === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <h3 className="text-lg font-semibold">Finalisation de votre audit...</h3>
              <p className="text-muted-foreground">Calcul des scores et génération du plan d'action</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        {step === 'profile' && !selfService && (
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-4">
              <Shield className="h-10 w-10 text-primary mr-3" />
              <h1 className="text-3xl font-bold text-foreground">Audit de cybersécurité</h1>
            </div>
            <p className="text-lg text-muted-foreground">Une question par écran, un clic par réponse.</p>
          </div>
        )}

        {step === 'profile' && draft && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-primary p-4">
            <div>
              <p className="font-medium">Un audit est en cours</p>
              <p className="text-sm text-muted-foreground">
                {Object.keys(draft.answers).length} réponses, gardées le {new Date(draft.savedAt).toLocaleDateString('fr-FR')}.
              </p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => { clearDraft(organizationId); setAnswers({}); setDraft(null); }}>Effacer</Button>
              <Button type="button" onClick={() => startQuestions(draft.profile, draft.answers)}>Reprendre</Button>
            </div>
          </div>
        )}

        {/* Étape 1: Profil de l'entreprise */}
        {step === 'profile' && (
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Building2 className="h-5 w-5 text-primary" />
                <span>Profil de votre organisation</span>
              </CardTitle>
              <CardDescription>
                Ces informations nous permettront d'adapter l'audit à votre contexte réglementaire
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={profileForm.handleSubmit(onSubmitProfile)} className="space-y-6">
                {clients.length > 0 && (
                  <div className="space-y-2">
                    <label htmlFor="audit-client" className="text-sm font-medium text-muted-foreground">Client audité</label>
                    <select id="audit-client" className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                      value={organizationId} onChange={(e) => void chooseClient(e.target.value)}>
                      <option value="">Aucun (audit personnel, non rattaché à un client)</option>
                      {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <p className="text-xs text-muted-foreground">Rattache l'audit au dossier du client pour générer son plan d'action.</p>
                    {profileNotice && <p role="status" className="text-xs text-amber-600">{profileNotice}</p>}
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Secteur d'activité */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Secteur d'activité</label>
                    <Controller
                      control={profileForm.control}
                      name="sector"
                      render={({ field }) => (
                        <div className="grid grid-cols-3 gap-2">
                          {Object.entries(sectorIcons).map(([sector, icon]) => (
                            <button
                              key={sector}
                              type="button"
                              onClick={() => field.onChange(sector)}
                              className={`p-3 rounded-lg border-2 transition-all ${
                                field.value === sector
                                  ? 'border-blue-500 bg-accent'
                                  : 'border-border hover:border-border'
                              }`}
                            >
                              <div className="text-2xl mb-1">{icon}</div>
                              <div className="text-xs font-medium">{sector}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    />
                  </div>

                  {/* Taille de l'entreprise */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Taille de l'organisation</label>
                    <Controller
                      control={profileForm.control}
                      name="size"
                      render={({ field }) => (
                        <div className="space-y-2">
                          {[
                            { value: 'TPE', label: 'TPE (< 10 employés)', icon: '👥' },
                            { value: 'PME', label: 'PME (10-249 employés)', icon: '🏢' },
                            { value: 'ETI', label: 'ETI (250-4999 employés)', icon: '🏬' },
                            { value: 'GE', label: 'Grande Entreprise (≥ 5000)', icon: '🏭' }
                          ].map((size) => (
                            <button
                              key={size.value}
                              type="button"
                              onClick={() => field.onChange(size.value)}
                              className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                                field.value === size.value
                                  ? 'border-blue-500 bg-accent'
                                  : 'border-border hover:border-border'
                              }`}
                            >
                              <div className="flex items-center space-x-3">
                                <span className="text-xl">{size.icon}</span>
                                <span className="font-medium">{size.label}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    />
                  </div>
                </div>

                {/* Caractéristiques spéciales */}
                <details className="space-y-4">
                  <summary className="cursor-pointer font-medium text-foreground">Cas particuliers (banque, opérateur vital, éditeur de logiciel)</summary>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { name: 'hasPersonalData', label: 'Traitement de données personnelles', icon: '🔒', required: true },
                      { name: 'isFinancial', label: 'Secteur financier (banque, assurance)', icon: '💰' },
                      { name: 'isOIV', label: 'Opérateur d\'Importance Vitale (OIV)', icon: '🏛️' },
                      { name: 'isOSE', label: 'Opérateur de Services Essentiels (OSE)', icon: '⚡' },
                      { name: 'hasCriticalInfra', label: 'Infrastructure critique', icon: '🔧' },
                      { name: 'isProductManufacturer', label: 'Fabricant ou éditeur de produits numériques (CRA)', icon: '📦' }
                    ].map((characteristic) => (
                      <Controller
                        key={characteristic.name}
                        control={profileForm.control}
                        name={characteristic.name as keyof ProfileFormData}
                        render={({ field }) => (
                          <label className="flex items-center space-x-3 p-3 rounded-lg border border-border hover:bg-muted/50 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!field.value}
                              onChange={e => field.onChange(e.target.checked)}
                              className="rounded border-border text-primary focus:ring-blue-500"
                            />
                            <span className="text-lg">{characteristic.icon}</span>
                            <span className="font-medium text-muted-foreground">{characteristic.label}</span>
                            {characteristic.required && <Badge variant="secondary">Obligatoire</Badge>}
                          </label>
                        )}
                      />
                    ))}
                  </div>
                </details>

                <Button type="submit" className="w-full" size="lg">
                  <ArrowRight className="h-4 w-4 mr-2" />
                  Commencer les questions
                </Button>
                {isTestClient(clients.find((c) => c.id === organizationId)?.name) && (
                  <Button type="button" variant="outline" className="w-full" onClick={profileForm.handleSubmit((data) => {
                    const filled = withRegulations(data);
                    startQuestions(filled, exampleAnswers(generateQuestionsForProfile(filled)));
                  })}>
                    Client de test : remplir avec des réponses fictives
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
        )}

        {/* Étape 2 : une question par écran */}
        {step === 'questions' && (
          <div className="mx-auto max-w-2xl">
            {saveError && <p role="alert" className="mb-6 rounded-lg border border-destructive p-4 text-sm">{saveError}</p>}
            <QuestionDeck
              questions={questions}
              answers={answers}
              onAnswer={answerQuestion}
              onFinish={() => void submitAnswers()}
              onBackToProfile={() => setStep('profile')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
