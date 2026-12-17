# Audit d'avancement InfraCyb — dépôt StratCyber (2026-12-01)

**Périmètre.** Ce dépôt est **StratCyber** (`rezagth/stratcyber`, branche `master`, HEAD du 2026-11-25). Les blocs A (CRM) et D (site vitrine) ne s'y appliquent pas : ils sont marqués « N/A — autre dépôt », sauf A9 (côté réception dans StratCyber).
**Méthode.** Lecture seule. Commandes lancées : `tsc --noEmit`, `vitest run`, `next lint`, `npm audit --omit=dev`, recherche de secrets (fichiers suivis + historique git). Aucun fichier de code modifié.
**Limites.** Je n'ai pas accès à Notion ni au déploiement Vercel/Neon, et je n'ai relu aucune des URL officielles citées. Je n'ai pas lu les 116 routes une à une : j'ai lu les mécanismes communs (middleware, `withApiAuth`, filtres d'organisation), plusieurs routes sensibles, et vérifié par grep que toute route sauf NextAuth passe par un garde.

---

## 1. Résumé

- **État global** : socle technique solide et au-dessus de la moyenne d'un projet solo : `tsc` propre, **572 tests verts (53 fichiers)**, auth durcie (limitation de débit en base, MFA TOTP, inscription fermée), cloisonnement par client testé, journal d'audit, webhook CRM signé HMAC, garde anti-SSRF.
- **Le questionnaire est en bonne voie sur le fond** : règle « pas de source, pas de question » appliquée (47 questions sourcées, 6 « à valider par le consultant » hors score).
- **Mais** les **seuils de maturité, niveaux de risque et « amende estimée »** du scoring ne reposent sur aucune source : c'est le défaut le plus gênant pour vous.
- **Le guide d'hygiène de l'ANSSI n'est pas la base du questionnaire** (Cybermalveillance + MonAideCyber + CNIL). À assumer ou à corriger.
- **Trois points bloquants pour le 1er client payant** :
  1. Scoring : seuils et « amende estimée » non sourcés, à corriger ou masquer dans le rapport.
  2. Mentions légales / RGPD de l'outil quasi vides (pas de SIRET, hébergeur, sous-traitants, durées).
  3. Aucun suivi d'erreurs et aucun test de restauration documenté ; PDF jamais prouvé sur Vercel.
- **Trois risques de sécurité les plus graves** :
  1. `npm audit` : 28 vulnérabilités (5 critiques, 18 hautes), dont `next`, `@auth/prisma-adapter`, `swiper` en direct.
  2. Pas de vérification d'e-mail, MFA **optionnelle** (même pour l'admin), pas de flux d'invitation ni de réinitialisation ; le rôle est figé dans le JWT 24 h.
  3. CI minimale (`prisma validate` + tests, ni build, ni lint, ni audit) : une régression ou une dépendance vulnérable passe sans alerte.

---

## 2. Tableau de synthèse

Priorité : (a) bloque le 1er client payant · (b) protège les données d'un vrai client · (c) conversion · (d) à geler.

| Point | Statut | Preuve | Prio |
|---|---|---|---|
| A1–A8, A10 | N/A — autre dépôt (CRM) | — | — |
| A9 réception CRM → StratCyber | **Fait** | `app/api/integrations/crm/route.ts` (HMAC `lib/integrations/crm-signature.ts`, fenêtre 300 s, corps ≤10 ko, 503 sans secret, crée l'organisation, n'active aucune suspension, statut impayé = affichage admin) ; `tests/api/crm-integration.test.ts` | — |
| B1 Questionnaire sourcé ANSSI | **Partiel** | `lib/audit/sources.ts` : 47 questions sourcées (Cybermalveillance, MonAideCyber, CNIL) ; guide d'hygiène ANSSI absent des sources (mention seulement `lib/audit-report/html.ts:131`) ; pas de statut déclaré/vérifié | a |
| B2 Mode entretien (notes/preuve par question) | **Partiel** | `AuditResponse` = `question, category, answer, score` (`prisma/schema.prisma:337`) : ni note ni preuve par question. `Control`/`Evidence` existent au niveau du client | c |
| B3 Mauvaise réponse → constat/risque/action | **Fait** (réserve) | `lib/audit/scoring.ts` (`generateActionPlan`), `dedupe-actions.ts`, `tests/audit/action-plan-coverage.test.ts`. Réserve : recommandations génériques par catégorie non sourcées (`scoring.ts:15-80`) | b |
| B4 Moteur de scoring | **Partiel** | Implémenté et testé (`tests/audit/scoring.test.ts`, 12 tests, cas limites NaN/hors échelle/vide). **Non sourcés** : seuils 40/70 (`:10-14`), niveaux de risque 40/60/80, `estimatedFine` = plafond légal affiché dès que risque ≠ LOW, `legalRiskScore = 100 − score` | a |
| B5 Audit à blanc de bout en bout | **Partiel** | `tests/api/organization-dossier.test.ts`, `incident-scenario.test.ts` (fausse Prisma, `tests/helpers/fake-prisma.ts`). Pas de base de test dédiée ni de seed versionné (`scripts/create-client-demo.js` est ignoré par git) | b |
| B6 Rapport PDF client-ready | **Partiel / Non vérifiable** | `lib/pdf/launch-browser.ts` (`@sparticuz/chromium`, `serverExternalPackages` dans `next.config.ts`, `maxDuration 60` dans `vercel.json`), `tests/lib/audit-report-html.test.ts`. Rendu réel sur Vercel et charte InfraCyb non vérifiés par moi | a |
| B7 Cloisonnement entre clients | **Fait** (réserve) | `lib/auth/access.ts` (`organizationScopeWhere`, `clientAuditWhere`) ; utilisé dans 47 appels ; `middleware.ts` confine le rôle `client` à `/client`, `/api/client`, `/account` ; 404 identique si hors périmètre (`report-pdf/route.ts`) ; tests d'isolation dans ≥10 fichiers. Réserve : non relu route par route | b |
| B8 Espace client en lecture seule | **Partiel** | `app/api/client/*` : plusieurs routes d'écriture (`security-answers/[id]`, `evidence`, `training/.../attempts`, `progress`). Cohérent produit, mais **pas « lecture seule »** | c |
| B9 Statut des actions en base | **Fait** | `model ActionStatus` (`schema.prisma:275`), `lib/roadmap/action-status.ts`, `tests/api/roadmap-actions.test.ts`. Clé = `userId`, pas organisation | — |
| B10 Journal d'audit | **Fait** (réserve) | `model ActivityLog` (`:287`), `lib/activity-log.ts`, 78 appels dans 57 routes, `app/api/admin/activity`. Manque : connexions réussies/échouées non journalisées ; pas de durée de conservation | b |
| B11 Modules #27, #33, #34–41 | **Non vérifiable** (Notion) | Voir §5 : le code contient bien les domaines client, journal, contrôles, risques, incidents, scan, politiques, réponses sécurité, gouvernance, fournisseurs, budget, formation, chacun avec routes + tests | — |
| B12 Dossier de conformité + mode urgence | **Partiel** | `lib/policy/library-documents.ts` : **15 modèles** (pas 9), `policy-pack` ; crise : `components/incident/crisis-room.tsx`, `lib/incidents/deadlines.ts`, `tests/api/incident-crisis.test.ts`. **Relecture juridique : non faite (hors code)** | a |
| C1 Authentification durcie | **Partiel** | Fait : limitation de débit en base e-mail+IP (`lib/auth/login-guard.ts`), bcrypt 12, 12 car. min, TOTP + codes de secours (`lib/auth/totp.ts`), inscription réservée à l'admin (`register/route.ts`). Manque : e-mail non vérifié, MFA non imposée, pas de réinitialisation, pas d'invitation | b |
| C2 Autorisation partout | **Fait** | Toutes les routes sauf `[...nextauth]` utilisent `withApiAuth`/vérifient un secret (contrôle par grep, 116 routes) ; `middleware.ts` ; `tests/middleware.test.ts` | — |
| C3 Dépôt public : secrets/données | **Fait** (réserve) | Aucun secret dans les fichiers suivis (seuls exemples factices : `.github/workflows/node.js.yml:33`, `MIGRATIONS_NEON.md:99,102`) ; aucun `.env`, dump, CSV ni bundle dans l'historique (recherche par noms et motifs). Réserve : recherche par motifs, pas un scanner dédié | b |
| C4 Failles évidentes | **Partiel** | Bon : aucun `dangerouslySetInnerHTML`, pas d'upload, garde SSRF (`lib/scan/net-guard.ts`, 41 tests), en-têtes HSTS/XFO/nosniff. Manque : **CSP absente** (`next.config.ts:3`), `npm audit` (voir §3), échappement du HTML injecté dans les PDF non vérifié | b |
| C5 CI complète | **Partiel** | `.github/workflows/node.js.yml` : `prisma validate` + `npm test` seulement ; build commenté ; pas de lint ni `tsc` ; CI en `npm ci` mais Vercel en `pnpm install` (deux lockfiles) | b |
| C6 Suivi d'erreurs + sauvegardes | **Non fait** | Aucun Sentry/équivalent (`package.json`). `docs/sauvegardes.md` décrit la procédure, mais rétention Neon « à vérifier » et aucun test de restauration consigné | a |
| C7 RGPD de l'outil | **Partiel** | `app/legal/page.tsx` : éditeur « InfraCyb » sans SIRET, adresse, hébergeur ni contact ; aucune politique de confidentialité, registre, liste des sous-traitants (Vercel, Neon, Resend), ni durée de conservation | a |
| C8 Hygiène du dépôt | **Partiel** | `README.md` obsolète (annonce SQLite, `pnpm`) ; pas de `.env.example` ; fichiers racine à nettoyer (`export-data.js`, `import-data.js`, `cleanup-migration.js`, `verify-migration.js`, `test-*.js`) ; doublons `app/compliance/*.md` ; 2 lockfiles ; 1 erreur lint (`components/ui/textarea.tsx:5`) et lint ignoré au build (`next.config.ts:19`). `.env` non commité ✔ | c |
| D1–D6 | N/A — autre dépôt (site) | — | — |
| E Hors code | Voir §6 | — | — |

**Contrôles exécutés** : `tsc --noEmit` ✔ · `vitest` 572/572 ✔ · `next lint` ✘ (1 erreur + avertissements ; non bloquant au build) · `npm audit` ✘ (28 vulnérabilités).

---

## 3. Détail des points Partiel et Non fait

### B4 — Moteur de scoring (prio a)
- **Existe** : calcul reproductible, poids égaux, notes bornées 0–5, non-réponse = 0, sections hors périmètre non pénalisées, 12 tests.
- **Manque** :
  - seuils de maturité 40/70 et de risque 40/60/80 sans source ;
  - `estimatedFine` renvoie le plafond légal (20 M€ RGPD, 10 M€ NIS2, 15 M€ CRA) dès que le risque dépasse LOW : un dirigeant peut lire « amende estimée 20 M€ » ; les montants sont des plafonds, non une estimation ;
  - `legalRiskScore = 100 − score` n'a aucun fondement juridique ;
  - NIS2 : transposition française non finalisée (la note le dit, le chiffre reste affiché).
- **Plan (≈6 h)** :
  1. Renommer en « plafond légal théorique » ou retirer l'affichage chiffré du rapport client (`lib/audit-report/html.ts`, `scoring.ts`) ;
  2. Retirer `legalRiskScore` du rapport ;
  3. Documenter les seuils comme « barème interne InfraCyb » dans le rapport, avec leur définition ;
  4. Ajouter des tests de non-régression sur ces libellés.
- **Terminé quand** : aucun chiffre du rapport PDF n'est présenté comme estimation sans source ; test vérifiant l'absence de « amende estimée ».
- **Risque** : promesse chiffrée contestable devant un client ou un juriste.

### B1 — Questionnaire fondé sur le guide d'hygiène ANSSI (prio a)
- **Existe** : mécanisme de sources par question (`QUESTION_SOURCES`) avec date de lecture, test `tests/audit/sources.test.ts`, périmètre non couvert affiché (`NOT_COVERED_SCOPE`).
- **Manque** : aucune question n'est rattachée au guide d'hygiène informatique de l'ANSSI ; pas de statut « déclaré / vérifié » par réponse ; je n'ai pas pu confirmer que les pages citées disent ce que les notes affirment.
- **Plan (≈10 h)** : (1) décider : annoncer « Cybermalveillance + MonAideCyber + CNIL » (corriger le discours commercial) **ou** ajouter les règles de l'ANSSI pertinentes avec lecture de la source ; (2) ajouter `evidenceStatus` (`declare`/`verifie`) à `AuditResponse` (migration) et l'afficher dans le rapport ; (3) relire les 47 sources par échantillon.
- **Terminé quand** : chaque question affichée cite une source consultable ; le rapport distingue déclaré/vérifié.
- **Risque** : écart entre ce que vous annoncez (ANSSI) et ce que le code fait.

### B2 — Mode entretien (prio c)
- **Plan (≈8 h)** : champs `note` et `proofRequested` sur `AuditResponse`, saisie dans `components/audit/ImprovedAuditForm.tsx`, restitution dans le PDF. **Terminé quand** une note par question est sauvegardée et rendue.

### B5 — Audit à blanc (prio b)
- **Plan (≈4 h)** : script `scripts/seed-demo.ts` créant une entreprise fictive sur une base de test refusée si l'URL ressemble à la production ; procédure dans le README. **Terminé quand** un audit complet fictif donne un PDF sans toucher la production.

### B6 — PDF fiable sur Vercel (prio a)
- **Plan (≈3 h)** : déployer en préproduction, générer un PDF réel (audit + mensuel), mesurer durée et mémoire, vérifier la charte et l'échappement de toute donnée saisie dans le HTML (`lib/audit-report/html.ts`). **Terminé quand** 3 PDF successifs sortent < 30 s sur Vercel. **Risque** : échec devant le client.

### B8 — Espace client « lecture seule » (prio c)
- **Plan (≈1 h)** : décider : conserver les écritures actuelles (et le dire) ou les restreindre. Aucune action si assumé.

### B12 — Dossier de conformité / mode urgence (prio a)
- **Existe** : 15 modèles, génération, kit de crise avec échéances, tests.
- **Manque** : relecture juridique (hors code) ; je n'ai pas relu le contenu des 15 modèles.
- **Plan (≈2 h + juriste)** : faire relire PSSI, violation, droits, conservation ; ajouter la date de relecture dans chaque modèle.

### C1 — Authentification (prio b)
- **Plan (≈10 h)** : MFA obligatoire pour l'admin (refus de session sans MFA) ; flux « invitation » avec lien à usage unique pour les clients (au lieu d'un mot de passe saisi par l'admin) ; réinitialisation par e-mail ; revalidation du rôle en base à chaque requête sensible ou durée de session réduite (`lib/auth/options.ts`, `jwt` callback). **Terminé quand** un compte désactivé perd l'accès en ≤ 15 min et l'admin ne peut pas se connecter sans MFA.

### C4 — Failles (prio b)
- **Plan (≈6 h)** : `npm audit fix` puis mise à jour de `next` (critique), `@auth/prisma-adapter`, `swiper` ; test de non-régression complet ; CSP en mode `Report-Only` d'abord. **Terminé quand** `npm audit --omit=dev` ne remonte plus de critique.
- **Risque** : exploitation d'une faille connue de `next` sur un dépôt public.

### C5 — CI (prio b)
- **Plan (≈3 h)** : ajouter `npx tsc --noEmit`, `npm run lint` (après correction de l'erreur), `npm run build`, `npm audit --omit=dev --audit-level=critical` ; aligner le gestionnaire de paquets (un seul lockfile). **Terminé quand** un push cassant le typage ou le build est rejeté.

### C6 — Suivi d'erreurs et sauvegardes (prio a)
- **Plan (≈5 h)** : brancher Sentry (sans données personnelles dans les événements) ; route de santé ; relever la rétention Neon ; exécuter **un test de restauration** et le consigner dans `docs/sauvegardes.md`. **Terminé quand** une erreur provoquée apparaît dans Sentry et une restauration est datée dans le document.

### C7 — RGPD de l'outil (prio a)
- **Plan (≈6 h)** : compléter `app/legal/page.tsx` (raison sociale, SIRET dès qu'il existe, adresse, contact, hébergeur Vercel, base Neon) ; ajouter politique de confidentialité, registre des traitements interne, liste des sous-traitants, durées de conservation (dont journal d'audit). **Terminé quand** ces pages existent et correspondent au fonctionnement réel. **Risque** : manquement RGPD de l'outil que vous vendez.

### C8 — Hygiène du dépôt (prio c)
- **Plan (≈3 h)** : réécrire `README.md` (PostgreSQL, variables par nom : `DATABASE_URL`, `NEXTAUTH_SECRET`, `MFA_ENCRYPTION_KEY`, `CRON_SECRET`, `CRM_WEBHOOK_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_MODE`, `ANTHROPIC_API_KEY`, `INFRACYB_SIRET`, `INFRACYB_LEGAL_NAME`), créer `.env.example`, supprimer scripts de migration terminés et doublons `app/compliance/*.md`, retirer un lockfile, corriger l'erreur lint.

---

## 4. Plan global sur 2 semaines (chemin le plus court vers un premier audit payé)

| Jour | Travail | Heures |
|---|---|---|
| J1 | C4 : mise à jour `next` / adapter / swiper, `npm audit`, tests | 5 |
| J2 | C5 : CI complète ; C8 : lint + lockfile | 5 |
| J3 | B4 : retirer « amende estimée » et `legalRiskScore`, documenter le barème | 6 |
| J4 | B6 : test PDF sur Vercel préproduction ; échappement HTML | 4 |
| J5 | C6 : Sentry + route de santé ; test de restauration Neon | 5 |
| J6 | C7 : mentions légales, confidentialité, sous-traitants, conservation | 6 |
| J7 | B1 : décision sur la base ANSSI ; relecture par échantillon des sources | 5 |
| J8 | B5 : seed d'audit fictif + audit à blanc complet de bout en bout | 5 |
| J9 | C1 : MFA admin obligatoire + revalidation du rôle | 5 |
| J10 | Relecture juridique (B12, contrat) ; audit à blanc final ; README | 4 |

**À geler** : B2 (notes par question), B8, CSP stricte, refonte invitation/réinitialisation (après le premier client), nouveaux modules.

---

## 5. Écarts Notion ↔ code

Je n'ai pas lu Notion : **comparaison impossible**. Voici l'état réel du code à rapprocher de vos statuts.

- **#27 Espace client** : présent (`app/client/*`, `app/api/client/*`, middleware de confinement, tests) mais pas strictement lecture seule.
- **#33 Journal + statuts** : présents et branchés (`ActivityLog`, `ActionStatus`), journal incomplet sur les connexions.
- **#34–41 (modules A–K)** : je ne peux pas associer chaque numéro à sa lettre. Domaines trouvés avec routes, modèles Prisma et tests : profil et applicabilité (`organizations/[id]` PATCH), contrôles/preuves, risques, incidents/crise, scan de surface, politiques, réponses aux questionnaires de sécurité, gouvernance/formation dirigeants, fournisseurs, budget, formation/quiz.
- **Écarts déjà visibles sans Notion** : `next.config.ts:18` parle de « ~230 erreurs » ESLint (je n'ai pas recompté) ; README annonce SQLite alors que le schéma est PostgreSQL ; Vercel installe avec `pnpm` alors que la CI utilise `npm`.

---

## 6. Points hors code (E)

| Point | Trace dans le dépôt | À faire par vous |
|---|---|---|
| Micro-entreprise / SIRET | Variables `INFRACYB_SIRET`, `INFRACYB_LEGAL_NAME` dans le générateur de contrat ; absent des mentions légales | Créer la structure au premier « oui », renseigner les variables |
| Assurance RC pro | Aucune | À souscrire avant la mission |
| Relecture juridique lettre de mission / CGV | Générateur `lib/contract/template.ts`, `provider.ts` | Faire relire le modèle |
| Grille de prix | Non trouvée (budget interne seulement) | À valider |
| DNS SPF/DKIM/DMARC infracyb.fr | Aucune (config chez IONOS/Brevo) ; StratCyber envoie via Resend (`lib/email/`) | Vérifier chez le registrar et les fournisseurs d'e-mail |

---

## 7. Questions pour vous

1. Le dépôt `rezagth/stratcyber` est-il bien **public** aujourd'hui ? (Je ne peux pas le vérifier depuis ici.)
2. Voulez-vous annoncer « guide d'hygiène ANSSI » aux clients, ou « Cybermalveillance + MonAideCyber + CNIL » ?
3. Quelle est la rétention de votre plan Neon ?
4. Les e-mails de StratCyber passent par Resend, le CRM par Brevo : voulez-vous unifier avant le premier client ?
5. Pouvez-vous m'exporter la liste des tâches Notion (#27, #33, #34–41) pour que je fasse la comparaison §5 ?
