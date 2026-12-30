# Sauvegardes de la base (Neon / PostgreSQL)

Les données clients (audits, politiques, preuves) sont dans Neon. Sans sauvegarde testée, une erreur de `db push` ou de suppression est irréversible.

## Niveau 1 — fourni par Neon
- La restauration à un instant donné (« point-in-time », par branche) dépend du plan Neon : **vérifier dans la console Neon la fenêtre de rétention du plan actuel** et la noter ici.
- Avant toute opération sensible (`db push`, nettoyage), créer une **branche Neon** à partir de la production : c'est une copie instantanée et gratuite à conserver quelques jours.

## Niveau 2 — export indépendant (à faire chaque semaine au minimum)
Un export hors de Neon protège contre une erreur de compte ou de plan.

```bash
# DATABASE_URL lue depuis votre environnement local, jamais écrite dans un fichier versionné
pg_dump "$DATABASE_URL" --format=custom --no-owner -f "sauvegarde-$(date +%F).dump"
```

- Stocker le fichier **chiffré** et hors du dépôt Git (disque chiffré ou coffre), pas dans le dossier du projet.
- Garder au moins 4 exports hebdomadaires.
- Le dump contient des données clients : même niveau de protection que la base.

## Niveau 3 — test de restauration (une fois avant le premier client, puis chaque trimestre)
1. Créer une base Neon vide (branche ou projet de test).
2. `pg_restore --no-owner -d "<url de test>" sauvegarde-AAAA-MM-JJ.dump`
3. Se connecter à l'app pointée sur cette base et vérifier qu'un audit et un client sont lisibles.
4. Supprimer la base de test.

Une sauvegarde jamais restaurée n'est pas une sauvegarde.

## Automatisation (PRA de la plateforme, 20/12/2026)

Le workflow `.github/workflows/backup.yml` fait chaque nuit le niveau 2 à votre place :
`pg_dump` → chiffrement GPG → artefact GitHub conservé 30 jours. Il ne fait rien tant que ces deux
secrets du dépôt ne sont pas définis (GitHub > Settings > Secrets and variables > Actions) :

| Secret | Contenu |
| --- | --- |
| `BACKUP_DATABASE_URL` | chaîne de connexion Neon, idéalement d'un rôle en lecture seule dédié |
| `BACKUP_GPG_PUBLIC_KEY` | clé publique GPG en armure ASCII (`gpg --armor --export <id>`) |

La **clé privée** ne doit jamais aller dans GitHub : gardez-la hors ligne (clé USB chiffrée + copie
papier de la phrase secrète). Sans elle, les sauvegardes sont illisibles, y compris pour vous.

### Restaurer depuis une sauvegarde chiffrée

1. Passer l'application en maintenance : variable `MAINTENANCE_MODE=true` dans Vercel, puis redéployer
   (seule `/api/health` reste ouverte).
2. Télécharger l'artefact `stratcyber-db-<n°>` depuis l'onglet Actions de GitHub.
3. Déchiffrer : `gpg --output restauration.dump --decrypt stratcyber-<date>.dump.gpg`
4. Créer une base vierge (nouvelle branche Neon) et restaurer :
   `pg_restore --no-owner --no-privileges -d "<url de la base vierge>" restauration.dump`
5. Vérifier : nombre de clients, derniers audits, connexion d'un compte de test.
6. Remplacer `DATABASE_URL` dans Vercel par l'URL de la base restaurée, retirer `MAINTENANCE_MODE`,
   redéployer, puis supprimer `restauration.dump` de votre poste.
