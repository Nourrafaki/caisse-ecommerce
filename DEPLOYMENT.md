# Déploiement de Leader Caisse — VPS Ubuntu

Guide pour mettre en ligne le site sur **un seul VPS Ubuntu (2 vCPU, 8 Go RAM)**, avec Docker Compose, Nginx, HTTPS gratuit (Let's Encrypt) et des sauvegardes chiffrées.

> ⚠️ Rien n'a été déployé ni acheté. Ce guide décrit les étapes à suivre **par vous**, quand vous aurez choisi un hébergeur.

## 1. Architecture

```
Internet ──► Nginx (80/443, HTTPS, limites de débit, /static et /media)
               ├──► Next.js  (frontend:3000)   pages du site
               └──► Django   (backend:8000)    /api/ et /admin/  (Gunicorn, 3 workers)
                        └──► PostgreSQL 17 (db, volume persistant)
Certbot : renouvellement automatique des certificats (toutes les 12 h)
```

Seul Nginx est exposé sur Internet. Les autres services sont sur un réseau Docker interne (`172.28.0.0/16`).

| Fichier | Rôle |
|---|---|
| `docker-compose.prod.yml` | Les 5 services, volumes persistants, health checks, rotation des journaux |
| `backend/Dockerfile`, `backend/docker-entrypoint.sh` | API : migrations, table de cache, fichiers statiques et `check --deploy` à chaque démarrage |
| `frontend/Dockerfile` | Site : `next build` au démarrage (l'API doit être joignable), puis `next start` |
| `deploy/nginx/templates/default.conf.template` | Reverse proxy, HTTPS, HSTS, limites, médias |
| `deploy/.env.production.example` | Toutes les variables de production (modèle) |
| `deploy/backup/backup.sh`, `restore.sh` | Sauvegardes chiffrées et restauration |

## 2. Budget indicatif (≤ 2 500 DH/an)

Les ordres de grandeur ci-dessous sont **à vérifier sur le site de chaque fournisseur** : je n'ai consulté aucun tarif, ni créé aucun compte.

| Poste | Ordre de grandeur |
|---|---|
| VPS 2 vCPU / 8 Go (Hetzner, Contabo, OVH…) | ~ 600 à 1 500 DH/an selon le fournisseur |
| Nom de domaine `.ma` (registrar agréé ANRT) | ~ 150 à 400 DH/an |
| Certificat HTTPS (Let's Encrypt) | gratuit |
| Stockage externe des sauvegardes (Backblaze B2, S3 compatible…) | quelques dirhams par mois pour quelques Go |
| SMTP (facultatif, notifications internes uniquement : Brevo, Mailjet…) | 0 DH avec une offre gratuite, ou rien si désactivé |

## 3. Préparer le serveur (une fois)

```bash
# Ubuntu 24.04 LTS, connecté en SSH avec une clé (pas de mot de passe)
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 gnupg rclone ufw fail2ban unattended-upgrades
sudo usermod -aG docker $USER            # puis se reconnecter

# Pare-feu : SSH, HTTP, HTTPS uniquement
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable

# Code
sudo mkdir -p /opt/leadercaisse && sudo chown $USER /opt/leadercaisse
git clone <votre-dépôt-privé> /opt/leadercaisse
cd /opt/leadercaisse && git checkout v1.5.0
```

Le nom de domaine doit pointer vers l'IP du VPS (enregistrement DNS A pour `leadercaisse.ma`, et `www`).

## 4. Configuration

```bash
cp deploy/.env.production.example .env.production
chmod 600 .env.production
nano .env.production       # remplacer TOUTES les valeurs « a-remplacer »
```

Générer les secrets :
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"   # DJANGO_SECRET_KEY
python3 -c "import secrets; print(secrets.token_urlsafe(32))"   # POSTGRES_PASSWORD
```

Les coordonnées commerciales (`NEXT_PUBLIC_SHOP_*`) sont affichées sur le site. Sans valeur, elles ne s'affichent pas : le site n'invente jamais de coordonnées.

## 5. Premier certificat HTTPS

Nginx a besoin d'un certificat pour démarrer en HTTPS. On l'obtient d'abord en mode autonome :

```bash
set -a; . ./.env.production; set +a
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm -p 80:80 \
  --entrypoint certbot certbot certonly --standalone \
  -d "$DOMAIN" -d "www.$DOMAIN" --email <votre-email> --agree-tos --no-eff-email
```

Le conteneur `certbot` renouvelle ensuite le certificat automatiquement, et Nginx recharge la configuration toutes les 6 heures.

## 6. Démarrer

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production ps     # tout doit être « healthy »
```

Le premier démarrage du site prend 1 à 2 minutes, le temps que `next build` s'exécute.

Créer **votre** compte administrateur, avec un mot de passe long et unique :
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production exec backend python manage.py createsuperuser
```

Vérifications :
```bash
curl -fsS https://leadercaisse.ma/api/health/          # {"status": "ok", "database": "ok"}
curl -sI https://leadercaisse.ma/ | grep -i strict      # HSTS présent
```

Contrôles manuels :
- passer une commande de test, la retrouver dans `/admin/`, puis l'annuler (le stock revient) ;
- si `SHOP_NOTIFICATION_EMAILS` est renseigné, vérifier la réception de la notification boutique (aucun e-mail n'est envoyé au client).

## 7. Sauvegardes chiffrées

```bash
# Phrase secrète de chiffrement : à conserver AUSSI hors du serveur (gestionnaire de mots de passe).
sudo sh -c 'python3 -c "import secrets; print(secrets.token_urlsafe(48))" > /root/.leadercaisse-backup-pass && chmod 600 /root/.leadercaisse-backup-pass'

# Stockage externe (ex. Backblaze B2) : configuration interactive
sudo rclone config        # créer un remote, ex. « b2 »

# Test manuel
sudo RCLONE_REMOTE=b2:leadercaisse-sauvegardes /opt/leadercaisse/deploy/backup/backup.sh

# Tous les jours à 3 h
sudo crontab -e
0 3 * * * RCLONE_REMOTE=b2:leadercaisse-sauvegardes /opt/leadercaisse/deploy/backup/backup.sh >> /var/log/leadercaisse-backup.log 2>&1
```

Chaque sauvegarde contient le dump PostgreSQL (`pg_dump -Fc`) et l'archive des images. Elle est chiffrée en AES-256 (gpg), vérifiée par une relecture du dump, puis copiée hors du serveur. Les copies locales sont gardées 14 jours.

### Restauration

```bash
sudo /opt/leadercaisse/deploy/backup/restore.sh /var/backups/leadercaisse/db-AAAAMMJJ-HHMMSS.dump.gpg \
                                                 /var/backups/leadercaisse/media-AAAAMMJJ-HHMMSS.tar.gz.gpg
```

Le script demande de taper `RESTAURER`. **Testez la restauration une fois par trimestre** sur un serveur de test : une sauvegarde jamais restaurée n'est pas une sauvegarde.

## 8. Mise à jour et rollback

```bash
cd /opt/leadercaisse
sudo ./deploy/backup/backup.sh                     # sauvegarde AVANT toute mise à jour
git fetch --tags && git checkout v1.6.0
sed -i 's/^APP_VERSION=.*/APP_VERSION=v1.6.0/' .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Chaque version produit des images taguées (`leadercaisse-backend:v1.6.0`…), et les précédentes restent sur le serveur.

**Rollback** :
1. `git checkout v1.5.0` et `APP_VERSION=v1.5.0` dans `.env.production`.
2. `docker compose … up -d`. Les images v1.5.0 existent déjà : pas de reconstruction.
3. Si la nouvelle version avait modifié la base (migration), restaurer la sauvegarde faite juste avant la mise à jour (section 7).

## 9. Journaux et supervision

- **Journaux** : `docker compose -f docker-compose.prod.yml logs -f backend` (ou `frontend`, `nginx`). La rotation est automatique : 5 × 10 Mo par service.
- **Health checks** : PostgreSQL (`pg_isready`), API (`/api/health/` teste aussi la base), site (page d'accueil), Nginx (`/nginx-health`). Docker redémarre automatiquement un service arrêté (`restart: unless-stopped`).
- **Alerte externe** recommandée : un service gratuit de surveillance (UptimeRobot, Better Stack…) qui interroge `https://leadercaisse.ma/api/health/` toutes les 5 minutes et vous prévient par e-mail ou SMS.
- **Tentatives de connexion admin bloquées** : *Administration > Axes > Access attempts*. Déblocage : `docker compose … exec backend python manage.py axes_reset`.
- **Espace disque** : `df -h` et `docker system df`. Nettoyer les anciennes images avec `docker image prune`.

## 10. Sécurité du serveur

- SSH par clé uniquement (`PasswordAuthentication no`), `fail2ban` actif, mises à jour automatiques de sécurité (`unattended-upgrades`).
- `.env.production` et `/root/.leadercaisse-backup-pass` en `chmod 600`, jamais dans Git.
- HSTS : commencer à 3600 secondes, puis passer à 31536000 (1 an) une fois HTTPS validé.
- Comptes admin nominatifs (un par personne). Donner aux employés les seules permissions nécessaires : par exemple « voir » et « modifier » les commandes, sans accès aux utilisateurs.
