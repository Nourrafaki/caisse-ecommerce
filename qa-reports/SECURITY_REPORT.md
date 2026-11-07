# Audit de sécurité — Leader Caisse

Tests **locaux et non destructifs**, uniquement sur l'application du projet. Aucun scan d'un site public ou d'un service tiers. Aucun secret n'apparaît dans ce rapport.

## Synthèse

| Domaine | Résultat | Détail |
|---|---|---|
| Injection SQL | ✅ Protégé | ORM Django partout, aucune requête brute. Charges `' OR 1=1 --` et `UNION SELECT` testées sur la recherche, les filtres et le formulaire de devis : 200 sans résultat, ou stockées comme du texte. |
| XSS | ✅ Protégé | React échappe tout. JSON-LD protégé (`<` → `<`). HTML dans un devis échappé dans l'admin. `<img onerror>` dans la recherche affiché comme texte, sans exécution (E2E). |
| CSRF | ✅ Protégé | Middleware CSRF actif. Un utilisateur connecté qui envoie un devis sans jeton reçoit 403. Le site public envoie ses devis sans cookie (anonyme). |
| Contrôle d'accès / IDOR | ✅ Protégé | API catalogue en lecture seule. Devis en création seule (lecture, modification et suppression → 401/403/405). Aucune route n'expose de commandes, de paniers ni d'utilisateurs (404). Champs internes non modifiables. |
| Authentification | ✅ Corrigé | **BUG-003** : HTTP Basic désactivé. Session Django uniquement. Mots de passe hachés (PBKDF2) avec validateurs de robustesse. |
| Admin Django | ✅ Protégé · ⚠️ 1 risque | Anonyme → connexion. Client → refusé. Employé sans permission → 403. Permission « lecture » sans droit de modification. Stock modifiable uniquement par des mouvements tracés. **Risque P0 : mot de passe `admin` faible** (environnement local). |
| Cookies | ✅ En production | `SESSION_COOKIE_SECURE` et `CSRF_COOKIE_SECURE` activés quand `DEBUG=False`. `HttpOnly` par défaut sur la session. |
| HTTPS / HSTS | ✅ Corrigé | **BUG-005** : redirection HTTPS + HSTS 1 an en production. `SECURE_PROXY_SSL_HEADER` prévu pour un reverse proxy. |
| En-têtes HTTP (site) | ✅ Corrigé | **BUG-004** : `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, CSP partielle, `X-Powered-By` supprimé. |
| En-têtes HTTP (API) | ✅ Déjà présents | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy`. |
| CORS | ✅ Protégé | Seule l'origine du site est autorisée (testé : origine étrangère → aucun en-tête `Access-Control-Allow-Origin`). |
| Secrets | ✅ Conforme | `.env` et `frontend/.env.local` ignorés par Git. Seuls les fichiers `.env.example` (valeurs factices) sont versionnés. Les vraies valeurs (clé secrète, mot de passe PostgreSQL) apparaissent **0 fois** dans tout l'historique Git. Aucun motif de clé (AWS, Stripe, clé privée) détecté. |
| `DEBUG` | ✅ Conforme | `False` par défaut si la variable est absente. Pages d'erreur sans trace ni secret avec `DEBUG=False` (testé). En local, `.env` contient `DEBUG=True`, à passer à `False` en production. |
| Anti-spam devis | ✅ Protégé | Champ piège, limite de 10 demandes par heure et par IP (testée), message de 3000 caractères maximum, quantité bornée. |
| Uploads | ⚠️ Partiel | Images envoyées uniquement via l'admin. `ImageField` vérifie avec Pillow que le fichier est une image. **Pas de limite de taille**, à fixer au niveau du serveur web (ex. `client_max_body_size 5m` dans nginx). |
| Dépendances Python | ✅ 0 vulnérabilité | `pip-audit -r requirements.txt` |
| Dépendances npm (production) | ✅ 0 vulnérabilité | `npm audit --omit=dev` |
| Dépendances npm (développement) | ⚠️ 8 modérées | Toutes via `minimatch` (déni de service par motif glob), utilisé seulement par ESLint, **jamais envoyé au navigateur**. Le correctif automatique (`--force`) imposerait un changement de version majeure de `eslint-config-next`, non appliqué sans ton accord. |

## `python manage.py check --deploy` (avec `DEBUG=False`)

- **Avant** : 2 avertissements, W004 (HSTS absent) et W008 (pas de redirection HTTPS).
- **Après** : 2 avertissements informatifs restants, volontairement non activés pour l'instant :
  - W005 : `SECURE_HSTS_INCLUDE_SUBDOMAINS` ;
  - W021 : `SECURE_HSTS_PRELOAD`.

  Ces deux options sont difficiles à annuler une fois publiées. Elles peuvent rendre inaccessibles des sous-domaines sans HTTPS. À activer quand le domaine définitif et tous ses sous-domaines seront en HTTPS.
- Aucun avertissement sur la clé secrète (longueur et caractère aléatoire corrects), sur `ALLOWED_HOSTS`, ni sur les cookies.

## Risques restants avant la production

| Priorité | Risque | Recommandation |
|---|---|---|
| **P0** | Compte `admin` avec un mot de passe faible | Créer un compte nominatif avec un mot de passe long et unique, supprimer ou changer `admin` |
| P1 | Pas de limitation des tentatives de connexion à l'admin | Ajouter `django-axes` (verrouillage après N échecs) ou une limite au niveau du reverse proxy ; idéalement une 2FA pour l'admin |
| P1 | Limitation des devis par IP fragile derrière un reverse proxy (toutes les requêtes semblent venir du proxy) et cache en mémoire par processus | Configurer `NUM_PROXIES`, et utiliser un cache partagé (Redis) avec plusieurs workers |
| P2 | CSP sans `script-src` | Mettre en place une CSP à nonces via le `proxy` Next.js (documentation « Content Security Policy » de Next 16) |
| P2 | Pas de limite de taille des uploads | `client_max_body_size` dans nginx, plus `DATA_UPLOAD_MAX_MEMORY_SIZE` |
| P2 | Images de `/media/` servies par Django seulement en `DEBUG` | En production, servir `/media/` et `/static/` par nginx |
| P3 | `DEBUG=True` dans le `.env` local | `.env` de production distinct, avec `DJANGO_DEBUG=False` et des `ALLOWED_HOSTS` précis |
| P3 | Sauvegardes PostgreSQL non configurées | `pg_dump` quotidien chiffré, avec un test de restauration |

## Méthode

- Tests automatisés : `backend/apps/*/test*.py` (contrôle d'accès, CSRF, injections, validation) et `frontend/e2e/security.spec.ts`.
- Outils : `manage.py check --deploy`, `pip-audit`, `npm audit`, `curl -I` (en-têtes), recherche de secrets dans l'historique Git (`git log --all -p`).
