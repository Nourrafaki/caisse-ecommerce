# Audit de sécurité — Leader Caisse

Mis à jour le 7 novembre 2026. Tous les tests sont **locaux et non destructifs**, menés uniquement sur l'application du projet. Aucun secret n'apparaît dans ce rapport.

## Synthèse

| Domaine | État | Détail |
|---|---|---|
| Comptes administrateurs | ⚠️ **Action requise** | 1 seul compte (`admin`, superutilisateur). Son mot de passe figure dans une liste de mots de passe faibles. Vérifié par `check_password`, sans jamais afficher le mot de passe. **Aucun compte créé, modifié ni supprimé.** |
| Essais de mots de passe (admin) | ✅ Corrigé | django-axes 8.3 : 5 échecs depuis une IP → blocage 1 h (HTTP 429), même avec le bon mot de passe ensuite. Remise à zéro après un succès. S'y ajoute une limite Nginx de 10 requêtes/minute sur `/admin/login/`. |
| IP réelle derrière Nginx | ✅ Corrigé (BUG-012) | Faille prouvée : un faux `X-Forwarded-For` contournait la limite anti-spam. Désormais :<br>• l'en-tête n'est lu que depuis les proxys de confiance (`DJANGO_TRUSTED_PROXIES`) ;<br>• Nginx le remplace par l'IP qu'il voit ;<br>• `NUM_PROXIES = 0` pour DRF. |
| Limitation de débit | ✅ Production | Devis 10/h, commandes 20/h, aperçus 300/h par IP réelle (réglables). Le cache PostgreSQL est partagé entre les workers Gunicorn (`DJANGO_CACHE=db`). Limites Nginx en plus. |
| Contrôle d'accès commandes (IDOR) | ✅ Protégé | Aucune API ne permet de lire une commande (GET → 405 ou 404). La page de confirmation affiche uniquement la réponse que le navigateur vient de recevoir, gardée dans l'onglet : impossible de consulter la commande d'un autre en devinant un numéro. |
| Intégrité des prix | ✅ Protégé | Le serveur ignore tout prix, total, frais, statut ou état de paiement envoyé par le navigateur (testé). Prix relus en base sous verrou. |
| Statuts et paiement | ✅ Corrigé (BUG-013) | Transitions contrôlées, statut non modifiable par formulaire. « Payée » uniquement par une action explicite, après expédition, jamais à la confirmation. |
| CSRF | ✅ | Les endpoints publics (`/api/orders/`, `/api/quotes/`) n'utilisent ni session ni cookie : ils n'accordent aucun droit implicite, donc aucun CSRF n'est exploitable. Le navigateur les appelle avec `credentials: "omit"`. L'admin garde la protection CSRF de Django. |
| CORS | ✅ | Seule l'origine du site est autorisée (testé). En production, site et API partagent le même domaine. |
| Cookies | ✅ | En production : `Secure` pour la session et le CSRF, `HttpOnly` pour la session et le cookie CSRF, `SameSite=Lax`. |
| HTTPS / HSTS | ✅ | Nginx redirige HTTP → HTTPS et envoie HSTS (aussi sur `/static` et `/media`). Django renvoie aussi HSTS. Voir la note sur W008 ci-dessous. |
| En-têtes | ✅ | Site : `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, CSP partielle, sans `X-Powered-By`. Médias : `nosniff` + CSP `sandbox`. |
| Uploads | ✅ Corrigé | JPG, PNG ou WebP uniquement, 5 Mo maximum (validateurs Django). Contenu vérifié par Pillow : un faux PNG est refusé (testé). Nginx limite les requêtes à 10 Mo. |
| Injection SQL / XSS | ✅ | ORM partout, React échappe le contenu, e-mails HTML échappés par les gabarits Django (testé dans la campagne précédente, toujours au vert). |
| Secrets | ✅ | `.env` et `.env.production` ignorés par Git. Identifiants SMTP uniquement en variables d'environnement. **0** occurrence des vraies valeurs dans l'historique Git. Aucun motif de clé détecté. Images Docker sans fichier `.env`. |
| `DEBUG` | ✅ | `False` forcé dans `docker-compose.prod.yml`. Pages d'erreur sans trace (testé). |
| Conteneurs | ✅ | API et site exécutés par des utilisateurs non-root (vérifié : uid 1000). Seul Nginx est exposé sur Internet. |
| Dépendances | ✅ / ⚠️ | `pip-audit` : 0 vulnérabilité (django-axes et gunicorn compris). `npm audit --omit=dev` : 0. Outillage de développement : 8 alertes modérées (`minimatch` via ESLint), jamais livrées au navigateur. |

## `manage.py check --deploy` (production simulée)

Exécuté au démarrage de chaque conteneur API (vérifié lors du lancement de l'image) :

| Avertissement | Statut | Explication |
|---|---|---|
| W005 | Volontaire | HSTS sur les sous-domaines : à activer quand tous les sous-domaines seront en HTTPS |
| W021 | Volontaire | Préchargement HSTS : difficile à annuler, à décider plus tard |
| W008 | Volontaire | `SECURE_SSL_REDIRECT=False` en production, parce que **Nginx** impose HTTPS aux visiteurs. Les appels internes (rendu Next.js → API, sondes Docker) passent en HTTP sur le réseau privé et ne doivent pas être redirigés. |

## Recommandations restantes

| Priorité | Recommandation |
|---|---|
| **P0** | Changer le mot de passe `admin` (`manage.py changepassword admin`). En production, créer un compte nominatif sur une base neuve. |
| P1 | Activer la double authentification de l'admin (ex. `django-otp`) une fois en ligne |
| P2 | CSP complète avec nonces (`script-src`) via le `proxy` Next.js |
| P2 | Décider du sort des fichiers images non utilisés dans `media/` (dont l'image non autorisée), jamais supprimés automatiquement |
| P3 | Dépendances de développement : suivre la mise à jour d'`eslint-config-next` qui corrigera `minimatch` |

## Méthode

- **Tests automatisés** :
  - `apps/accounts/tests.py` (admin, axes, uploads, sonde) ;
  - `apps/orders/test_checkout.py` (prix, IDOR, CSRF, anti-spam, proxys) ;
  - `apps/quotes/test_validation.py` ;
  - `apps/catalog/test_extra.py` ;
  - `frontend/e2e/security.spec.ts`.
- **Outils** : `check --deploy`, `pip-audit`, `npm audit`, recherche de secrets (`git log --all -p`), lancement de l'image Docker (`id`, `/api/health/`).
