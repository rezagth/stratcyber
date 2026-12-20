#!/usr/bin/env bash
# Export chiffré de la base (PRA, section 4). Variables attendues :
#   BACKUP_DATABASE_URL    chaîne de connexion PostgreSQL
#   BACKUP_GPG_PUBLIC_KEY  clé publique GPG en armure ASCII (le déchiffrement exige la clé privée, gardée hors ligne)
# Résultat : backup/stratcyber-<date>.dump.gpg. Le fichier en clair n'est jamais écrit sur le disque.
set -euo pipefail
: "${BACKUP_DATABASE_URL:?BACKUP_DATABASE_URL manquant}"
: "${BACKUP_GPG_PUBLIC_KEY:?BACKUP_GPG_PUBLIC_KEY manquant}"

export GNUPGHOME="$(mktemp -d)"
trap 'rm -rf "$GNUPGHOME"' EXIT
printf '%s\n' "$BACKUP_GPG_PUBLIC_KEY" | gpg --batch --quiet --import
RECIPIENT="$(gpg --batch --list-keys --with-colons | awk -F: '/^fpr:/ { print $10; exit }')"
[ -n "$RECIPIENT" ] || { echo "Clé publique GPG illisible" >&2; exit 1; }

mkdir -p backup
OUT="backup/stratcyber-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
pg_dump --format=custom --no-owner --no-privileges "$BACKUP_DATABASE_URL" \
  | gpg --batch --yes --trust-model always --encrypt --recipient "$RECIPIENT" --output "$OUT"
[ -s "$OUT" ] || { echo "Sauvegarde vide" >&2; exit 1; }
echo "Sauvegarde chiffrée : $OUT ($(wc -c < "$OUT") octets)"
