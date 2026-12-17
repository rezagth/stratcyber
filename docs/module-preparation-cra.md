# Module de préparation CRA par produit

## Ce qui est livré

- Entrée depuis le dossier d'une organisation : **Préparation CRA**.
- Création et suivi de plusieurs produits et versions par organisation.
- Fiche produit : rôle dans la chaîne, marché, description, applicabilité, catégorie, voie d'évaluation, période de support et références documentaires.
- Liste initiale de 15 exigences avec références aux articles/annexes, statut, responsable, échéance, notes et preuve datée.
- Export du dossier affiché par impression navigateur / PDF.
- Journal des modifications via le journal d'activité existant.
- API réservée au rôle `admin`, contrôlée côté serveur.

## Base de données

Le modèle Prisma a été étendu par deux tables et une migration SQL additive est fournie dans `prisma/migrations/202612170001_add_cra_product_workspace/migration.sql`.

Après sauvegarde et vérification de la base ciblée, appliquer la migration dans l'environnement voulu avec :

```bash
pnpm exec prisma migrate deploy
```

Puis générer le client Prisma et déployer l'application. La migration n'a pas été appliquée automatiquement : la configuration locale utilise une base Neon distante, qui peut être partagée ou de production.

## Limites à garder en tête

- Applicabilité, catégorie et procédure d'évaluation sont des champs à déterminer et faire valider par une personne compétente. L'application n'émet pas de verdict de conformité.
- Les preuves sont des références, dates et notes ; aucun fichier n'est téléversé ou conservé par ce module.
- Il n'y a pas d'intégration SBOM, dépôt de code, outil de tickets ou plateforme européenne de signalement.
- L'export est un rapport de suivi, pas à lui seul la documentation technique complète de l'Annexe VII, la déclaration UE de conformité ou une certification.
- Le contenu réglementaire doit être relu à chaque évolution du règlement, des lignes directrices et des actes d'exécution.
