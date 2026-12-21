# V2 — conformité en libre-service et marque blanche (20/12/2026)

Branche `v2/conformite-libre-service`. Référence fonctionnelle : PRD V2 et spécification technique V2
dans Notion (InfraCyb — Centre de pilotage).

## Ce que la branche ajoute

| Brique | Où | Accès |
| --- | --- | --- |
| Partenaires revendeurs (modèle `Partner`, rôle `partner`) | `lib/partners/*`, `app/api/admin/partners/*`, `app/api/partner/*`, `/partner`, `/dashboard/partners` | admin pour la gestion ; partenaire confiné à `/partner` et à SES clients |
| Offres et droits (`Organization.plan`) | `lib/billing/plans.ts`, `PATCH /api/organizations/[id]/plan` | admin |
| Test d'éligibilité NIS2 | `lib/compliance/nis2-eligibility.ts`, `POST /api/organizations/[id]/nis2-eligibility` (admin), `GET/POST /api/public/nis2-eligibility` (public, sans base) | — |
| Page de confiance publique | `lib/trust/public-view.ts`, `/confiance/<slug>`, `/client/trust-page` | client (offres Pro et RSSI) et admin |
| Pré-remplissage d'un questionnaire entier | `lib/security-answers/bulk.ts`, `/client/questionnaire-import` | client (Pro et RSSI) et admin |
| Mode maintenance | `middleware.ts`, variable `MAINTENANCE_MODE` | — |
| Sauvegarde quotidienne chiffrée | `.github/workflows/backup.yml`, `scripts/backup-db.sh` | voir `docs/sauvegardes.md` |
| Audit en libre-service | `app/strategie/actions.ts` (compte client), `/client/audit/new`, `lib/audit/generate-plan.ts` | client (Essentiel, Pro, RSSI ou essai) |
| Essai gratuit de 14 jours | `Organization.trialEndsAt`, `effectivePlan` dans `lib/billing/plans.ts` | — |
| Inscription en libre-service avec confirmation de l'adresse | `lib/auth/signup.ts`, `/inscription`, `/api/public/signup`, `/api/public/verify-email` | public, fermé sans `SELF_SIGNUP_ENABLED=true` |
| Mot de passe oublié | `lib/auth/password-reset.ts`, `/auth/mot-de-passe-oublie`, `/auth/nouveau-mot-de-passe` | public |
| Dossier de sécurité à remettre (client, assureur) | `lib/organizations/evidence-dossier.ts`, `/api/client/evidence-dossier`, bouton dans « Mes preuves » | client (offres payantes ou essai) et admin |
| Import d'un questionnaire Excel | `/client/questionnaire-import` (lu dans le navigateur, dépendance `read-excel-file`) | client |
| Conditions générales d'utilisation | `/conditions` | public |

Règles de sécurité tenues par les tests (`tests/api/partners.test.ts`, `trust-page.test.ts`,
`security-answers-bulk.test.ts`, `public-nis2.test.ts`, `middleware.test.ts`) :

- un partenaire ne voit et ne crée que des clients rattachés à SON `partnerId`, toujours lu dans la session ;
- un partenaire n'atteint aucune route d'administration existante (`organizationScopeWhere` le refuse et
  le middleware le confine) ; la double authentification lui est imposée comme à l'administrateur ;
- la page de confiance ne publie que des agrégats et des titres, jamais un score, un constat ou une preuve,
  et disparaît si l'offre ne l'inclut plus ;
- le pré-remplissage ne propose que des réponses déjà données par l'entreprise et n'enregistre rien.

## Mise en production

1. Fusionner la branche dans `dev`, vérifier la CI, puis dans `master`.
2. Appliquer la migration : `npx prisma migrate deploy` (migration `202612200001_partners_plans_trust_page`,
   purement additive : les clients existants restent directs, sans offre, sans page publiée).
3. Variables d'environnement facultatives :
   - `PUBLIC_API_ALLOWED_ORIGINS` (par défaut `https://infracyb.fr,https://www.infracyb.fr`) ;
   - `PARTNER_MFA_REQUIRED=false` seulement en cas d'urgence ;
   - `MAINTENANCE_MODE=true` pendant une restauration.
4. Appliquer aussi la migration `202612200002_self_service` (additive).
5. Fixer l'offre de chaque client existant dans `/dashboard/partners` (sinon `aucun`).

### Avant d'ouvrir l'inscription en libre-service (`SELF_SIGNUP_ENABLED=true`)

- `EMAIL_MODE=live` avec Resend configuré : en simulation, les liens de confirmation et de mot de passe
  oublié ne partent pas et personne ne peut activer son compte.
- Faire relire `/conditions` par un juriste (durées, limitation de responsabilité, résiliation) et
  compléter l'identité légale (variables `INFRACYB_*`, SIRET).
- Vérifier que `NEXTAUTH_URL` est l'adresse publique : elle sert à construire les liens envoyés par e-mail.

## Ce qui reste hors de cette branche

- Paiement en ligne (Stripe ou Mollie) : à brancher après le choix du fournisseur et l'immatriculation
  (SIRET, TVA). Le webhook écrira `Organization.plan` ; la logique de droits existe déjà.
- Marque blanche complète (sous-domaine par partenaire, PDF aux couleurs du partenaire) : les champs
  `Partner.brandName`, `logoUrl` et `primaryColor` sont prêts, l'espace partenaire les utilise déjà.
- Connecteurs Microsoft 365 et Google Workspace.
- Formulaire NIS2 sur le site infracyb.fr (autre dépôt) : il appelle `POST /api/public/nis2-eligibility`.

## Branche `v3/finitions` (21/12/2026)

| Brique | Où | À activer |
| --- | --- | --- |
| Paiement Stripe (Essentiel, Pro), portail client, webhook signé et idempotent | `lib/billing/stripe.ts`, `/client/abonnement`, `/api/client/billing/*`, `/api/public/stripe-webhook` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ESSENTIEL`, `STRIPE_PRICE_PRO` ; webhook Stripe vers `/api/public/stripe-webhook` avec les événements `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` |
| E-mails de l'essai (bienvenue, J-3, fin) | `lib/trial/emails.ts`, appelé par la tâche planifiée quotidienne existante | `CRON_SECRET` et `EMAIL_MODE=live` |
| Brouillons IA pour les questions sans réponse (seule la question est envoyée) | `lib/security-answers/bulk.ts` | `ANTHROPIC_API_KEY` et `AI_MODEL` |
| Progression entre deux audits | `lib/audit/compare.ts`, carte sur l'accueil client | — |
| Marque du partenaire chez ses clients (bandeau, dossier de sécurité) | `lib/partners/branding.ts` | renseigner nom de marque, logo https et couleur du partenaire |
| Alerte sur erreur serveur | `instrumentation.ts`, `lib/observability/alert.ts` | `ERROR_ALERT_WEBHOOK_URL` (https : Slack, Discord, Mattermost…) |
| Client de démonstration fictif complet | `lib/demo/seed.ts`, bouton dans `/dashboard/partners` | — |

Migration à appliquer : `202612210001_billing_stripe` (additive).

Règle tenue par les tests (`tests/api/v3-finitions.test.ts`) : l'offre d'un client ne change JAMAIS au
retour du navigateur, seulement sur un webhook signé par Stripe ; un événement rejoué n'est appliqué
qu'une fois ; l'offre RSSI externalisé n'est jamais modifiée par Stripe.

Testez d'abord en mode test Stripe (`sk_test_...`, carte 4242 4242 4242 4242), avec la Stripe CLI :
`stripe listen --forward-to <adresse>/api/public/stripe-webhook`.
