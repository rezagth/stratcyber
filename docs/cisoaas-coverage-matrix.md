# StratCyber — périmètre du poste de pilotage RSSI externalisé

État vérifié le 17 décembre 2026. Ce document décrit les fonctions présentes dans le code; il ne constitue ni une promesse de conformité, ni un engagement de couverture exhaustive du métier de RSSI.

## Fonctions actuellement gérées dans StratCyber

| Activité courante du RSSI | Couverture dans l’application | Limite opérationnelle |
| --- | --- | --- |
| Gouvernance, comités, décisions, rapports direction | Gouvernance, journal des décisions, synthèse et rapport mensuel; ordre du jour suggéré depuis les risques, actions en retard, incidents et contrôles | Les suggestions sont des rappels fondés sur les données saisies; le RSSI reste responsable de la préparation et la direction valide le compte rendu. |
| Audit, risques et plan de traitement | Audits, registre de risques, recommandations et plan d’action | Pas de validation automatique de l’analyse ni d’acceptation des risques à la place du dirigeant. |
| Contrôles, politiques et éléments de preuve | Contrôles, preuves, bibliothèque de politiques, questionnaires | Les preuves restent à collecter, examiner et dater par les équipes. |
| Incidents | Dossiers d’incident, journal, checklist et calcul de certaines échéances | Pas de détection SOC, d’investigation EDR, de confinement technique ou d’envoi réglementaire automatique. |
| Vulnérabilités et exposition externe | Registre de vulnérabilités, contrôles DNS/surface externe avec autorisation | Pas de scanner authentifié interne, de gestion automatique des correctifs ou de découverte réseau. |
| Fournisseurs | Registre, criticité, clauses, dates de revue et preuves | Pas de collecte automatique auprès des fournisseurs ni d’analyse contractuelle complète. |
| Formation, budget, périmètre commercial | Modules dédiés et suivi de mission | Pas de gestion du temps facturable, de SLA complets, ni de remplacement du CRM/comptable. |
| CRA pour produits numériques | Dossier par produit, exigences, statut et références de preuves | Qualification légale, classe et preuves exigent une revue humaine; le module n’émet pas de certification. |
| Inventaire d’actifs et continuité (nouveau) | Registre manuel d’actifs, services critiques, objectifs RTO/RPO et dates/résultats d’exercices; alertes d’exercices échus | Déclaratif : aucune synchronisation d’annuaire/cloud/CMDB, vérification de sauvegarde ou simulation technique de reprise. |
| Revue des identités et des accès (nouveau) | Registre des revues par système : date, responsable, comptes revus/privilégiés/inactifs, couverture MFA, constats, prochaine échéance; alerte dans le cockpit et section dédiée du rapport mensuel (dernière revue de chaque système uniquement) | Déclaratif : aucune lecture de l’annuaire du client (Entra, Google Workspace…); les chiffres sont saisis après la revue et restent à valider par le client. |
| Gestion multi-clients CISOaaS (nouveau) | État de mission, cadence des points RSSI, file de tâches RSSI par client, alertes, ordre du jour, compte rendu, validation client et données dans le rapport mensuel | Il manque encore les intégrations d’outils client, le calendrier consolidé et le pilotage complet des engagements de service. |

## Fonctions à construire pour un service RSSI plus complet

1. Connecteurs sécurisés et en lecture seule aux outils adoptés par les clients (Microsoft 365/Entra, Google Workspace, EDR, sauvegardes, cloud, ticketing), avec consentement, portée minimale et journalisation.
2. Revue des identités et accès : le registre déclaratif des revues périodiques est en place; reste la collecte automatique en lecture seule (comptes privilégiés, MFA, comptes inactifs) via les connecteurs du point 1 et le suivi de remédiation par compte. Les accès utilisateurs StratCyber ne sont pas un inventaire IAM du SI client.
3. Cycle opérationnel de vulnérabilités : import signé depuis scanner/EDR/cloud, déduplication, SLA de correction convenus, exceptions et preuve de correction. Ne pas lancer de scan sans périmètre et autorisation explicites.
4. Continuité : analyses d’impact métier, dépendances, scénarios, exercices, preuves de restauration et suivi des écarts. La fiche RTO/RPO actuelle ne prouve pas qu’une reprise fonctionne.
5. Exploitation du service : calendrier multi-clients, ordres du jour, décisions, tâches, responsabilités, échéances contractuelles, SLA, compte rendu approuvé et historique des heures/prestations si requis.
6. Matrice de conformité versionnée (NIS2, DORA, ISO 27001, RGPD, CRA, AI Act selon le périmètre réel) avec source et date de validité, écarts, responsable et preuves; aucune conclusion juridique automatique.
7. Processus de gestion des changements et exceptions, collecte des risques émergents et liens entre actifs, fournisseurs, incidents, risques et contrôles.

## Ce que les textes et données permettent d’affirmer pour 2027–2030

- Le CRA prévoit l’application principale à compter du 11 décembre 2027; les signalements visés à l’article 14 s’appliquent depuis le 11 septembre 2026. Cela concerne les rôles et produits qui entrent dans le champ du règlement, pas chaque organisation.
- Le calendrier officiel de l’AI Act indique des dates 2027–2028 pour certaines catégories de systèmes à haut risque. L’applicabilité dépend du système, du rôle de l’organisation et des textes d’application en vigueur.
- DORA est applicable depuis le 17 janvier 2025 aux entités financières concernées; 2027–2030 ne correspond pas à une échéance générale nouvelle pour toutes les PME.
- ENISA constate des difficultés de recrutement cyber chez les PME et des besoins de compétences en réponse aux incidents, cloud, architecture et IAM. Ces constats soutiennent l’intérêt de services cyber externalisés; ils ne démontrent ni la demande future de chaque fonctionnalité, ni le chiffre d’affaires de StratCyber.
- Il n’existe pas de base factuelle permettant de garantir dès aujourd’hui que « toutes les fonctionnalités seront très demandées » en 2027, 2028, 2029 et 2030. Les besoins doivent être validés auprès d’acheteurs réels et réévalués avec les évolutions légales et technologiques.

## Sources primaires consultées

- Commission européenne, CRA : <https://digital-strategy.ec.europa.eu/en/policies/cyber-resilience-act>
- EUR-Lex, règlement CRA 2024/2847 : <https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32024R2847>
- Commission européenne, calendrier AI Act : <https://digital-strategy.ec.europa.eu/en/faqs/navigating-ai-act>
- EUR-Lex, DORA 2022/2554 : <https://eur-lex.europa.eu/eli/reg/2022/2554/oj>
- ENISA, NIS Investments 2025 : <https://www.enisa.europa.eu/sites/default/files/2025-12/NIS%20Investments%202025%20-%20Main%20report.pdf>
