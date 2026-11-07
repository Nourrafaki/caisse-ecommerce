# Rapport QA global — Leader Caisse

**Date** : 7 novembre 2026 · **Périmètre** : application locale (Django 5.2 + DRF + PostgreSQL 17, Next.js 16 + React 19) · **Version de départ** : v1.3.0 (`9259328`)

## Verdict : **NO-GO** pour une mise en production e-commerce · GO conditionnel pour un site vitrine + devis

Le code testé est solide : 0 test en échec, aucune vulnérabilité connue dans les dépendances de production, 0 violation d'accessibilité, et la performance desktop atteint 99–100.

La mise en production reste bloquée par des **manques fonctionnels et de configuration**, pas par des bugs :

1. **P0** — Le compte administrateur `admin` a un mot de passe faible.
2. **P1** — Le parcours d'achat n'existe pas : ni API de commande, ni paiement, ni confirmation. Le bouton « Commander » est désactivé. Le site ne peut pas encore vendre en ligne.
3. **P2** — Les coordonnées de contact sont fictives, et un produit de démonstration a pour photo un tableau (Napoléon).
4. Il n'y a pas encore de configuration de déploiement : HTTPS, nginx, `DEBUG=False`, sauvegardes.

**Pour un GO « vitrine + demande de devis »**, il suffit de corriger les points 1 et 3, puis de déployer avec la configuration de production décrite dans SECURITY_REPORT.md. La commande en ligne viendra ensuite.

## Chiffres de la campagne (dernière exécution, code final)

| | Exécutés | Réussis | Échoués | Ignorés |
|---|---|---|---|---|
| Backend (pytest) | 89 (+33 sous-tests) | 89 | 0 | 0 |
| Frontend unitaire (Vitest) | 36 | 36 | 0 | 0 |
| Bout en bout, responsive, accessibilité, sécurité (Playwright) | 104 | 80 | 0 | 24 |
| **Total** | **229** | **205** | **0** | **24** |

**Tests ignorés (24)** :
- 20 évitent les doublons entre les projets desktop et mobile (tests propres à un format, ou faits une seule fois) ;
- 2 portent sur la commande de bout en bout, **non implémentée** ;
- 2 portent sur BUG-008, **en attente de décision**.

Le détail est dans TEST_COVERAGE.md.

**Autres vérifications, toutes réussies** :
- ESLint, TypeScript et `next build` ;
- `makemigrations --check` ;
- `pip-audit` et `npm audit --omit=dev` : 0 vulnérabilité ;
- `check --deploy` : 2 avertissements HSTS laissés volontairement ;
- recherche de secrets dans l'historique Git : 0 trouvé.

**Historique de la campagne Playwright** :

| Exécution | Réussis | Échoués |
|---|---|---|
| 1re (après démarrage de la pile) | 51 | 22 |
| 2e | 70 | 3 |
| 3e | 74 | 1 |
| Finale | 80 | 0 |

Les échecs venaient pour partie de vrais bugs (corrigés) et pour partie de tests à ajuster. Le journal de la 1re exécution est conservé : `e2e-run1.log`.

**Couverture** :
- backend : 88,8 % du code applicatif ;
- frontend unitaire : 26 % des lignes, 92 à 100 % sur la logique critique (prix, panier, devis). Les composants d'interface sont couverts par les tests E2E.

## Bugs

| | Nombre |
|---|---|
| Détectés | 11 (0 P0 · 2 P1 · 2 P2 · 7 P3) |
| Corrigés | 10 |
| Partiellement corrigé | 1 (BUG-008, P3) |
| Restants dans le code | 1 (BUG-008) |

Les plus importants :
- **BUG-001 (P1)** : un double envoi simultané d'un panier créait 2 commandes et décrémentait le stock 2 fois. Corrigé par un verrou PostgreSQL, et prouvé par un test multi-thread sur de vraies connexions.
- **BUG-002 (P1)** : un produit retiré de la vente restait commandable. Corrigé.
- **BUG-003 / BUG-004 (P2)** : authentification Basic sur l'API, et en-têtes de sécurité absents côté site. Corrigés.

Tout le détail est dans BUG_REPORT.md.

## Ce qui a été vérifié et fonctionne

- **Calculs en MAD** :
  - `Decimal` côté serveur et centimes entiers côté navigateur : aucune erreur d'arrondi ;
  - seuil de livraison à 2 000 MAD exact au centime ;
  - prix toujours relu en base : un prix falsifié dans le navigateur n'a aucun effet.
- **Stock** :
  - jamais négatif (code et contrainte PostgreSQL) ;
  - dernier article impossible à vendre deux fois en simultané ;
  - commande annulée en entier s'il manque un article ;
  - mouvements tracés.
- **Prix historiques** figés dans les lignes de commande.
- **Demandes de devis** : validation complète, anti-spam, enregistrement vérifié dans PostgreSQL depuis le navigateur.
- **Catalogue** : filtres, recherche, tri, pagination, résultats identiques entre l'API et le site, pas de requêtes N+1.
- **Responsive** : 10 résolutions de 320 à 1920 px, 0 débordement, menu adapté, textes ≥ 12 px, cibles tactiles ≥ 44 px. 18 captures dans `screenshots/`.
- **Accessibilité** : axe-core WCAG 2.1 AA, 0 violation sur 7 pages en desktop et mobile. Lighthouse accessibilité 99–100.
- **Performance** : Lighthouse desktop 99–100, mobile 88–100, CLS 0 partout (voir PERFORMANCE_REPORT.md).
- **Sécurité** : injection SQL, XSS, CSRF, CORS, contrôle d'accès et admin testés (voir SECURITY_REPORT.md).

## Fonctionnalités non testées (absentes de l'application)

- **Commande et paiement** : étapes 7 à 10 du parcours demandé (commande de test, confirmation, enregistrement, stock après commande).
  - Le **service** de commande est testé en profondeur côté backend (prix, stock, transactions, concurrence).
  - Il n'est appelé par aucune API ni aucune page.
- **Comptes clients** : inscription, connexion, déconnexion, pages protégées, historique, isolation des données entre clients. Il n'y a pas de pages ni d'API côté client. Aucune route n'expose de commandes, de paniers ou d'utilisateurs (vérifié).
- **Échec de paiement** : pas de paiement.
- **Bouton « Vider le panier »** : il n'existe pas dans l'interface. La fonction existe dans le code et elle est testée en unitaire. On retire les articles un par un.
- **Navigateurs** : Safari/WebKit et Firefox non testés (Chrome uniquement).
- **Tests de charge** : non réalisés.

## Risques avant la production

| Priorité | Risque |
|---|---|
| P0 | Mot de passe administrateur faible |
| P1 | Pas de parcours de commande et de paiement : à développer, puis à tester avec le **mode sandbox** du prestataire de paiement |
| P1 | Admin sans limitation des tentatives de connexion (brute force) |
| P1 | Limitation anti-spam des devis à reconfigurer derrière un reverse proxy (IP réelle, cache partagé) |
| P2 | Coordonnées fictives ; photo inadaptée sur « Afficheur client VFD » |
| P2 | Pas de notification e-mail des nouvelles demandes de devis |
| P2 | CSP sans restriction des scripts ; pas de limite de taille des uploads |
| P2 | Infrastructure de production à écrire : Docker Compose ne contient que PostgreSQL ; nginx, HTTPS, `/media` et `/static` à prévoir ; sauvegardes |
| P3 | BUG-008 : 1re visite d'une URL produit inconnue en HTTP 200 + `noindex` |
| P3 | LCP mobile de 2,9 à 3,4 s mesuré en local avec les images non optimisées, à remesurer en préproduction |
| P3 | 8 vulnérabilités npm modérées dans l'outillage ESLint (hors production) |

## Ce qui a été ajouté au projet

**Outils installés** (dépendances de développement uniquement, sans changement de version majeure) :
- **Python** : pytest, pytest-django, pytest-cov, pip-audit ;
- **npm** :
  - Vitest 4 et `@vitest/coverage-v8` ;
  - Testing Library, jsdom, `@vitejs/plugin-react` ;
  - Playwright, avec le Chrome déjà installé, sans téléchargement de navigateur ;
  - `@axe-core/playwright` et Lighthouse.
- Vitest 5 a été écarté, car il exigeait de passer `@types/node` à une version majeure supérieure.

**Isolation des tests** :
- base `caisse_e2e` (créée), dossiers `media-e2e/` et `.next-e2e/` ;
- variables `DJANGO_MEDIA_ROOT` et `NEXT_DIST_DIR`, sans effet sur l'usage normal.

**Scripts npm** : `test`, `test:coverage`, `test:e2e`, `typecheck`.

## Documents

- `BUG_REPORT.md` : bugs, causes, corrections, tests de non-régression.
- `TEST_COVERAGE.md` : détail des tests, couverture, tests ignorés, commandes.
- `SECURITY_REPORT.md` : audit de sécurité et recommandations.
- `PERFORMANCE_REPORT.md` : Lighthouse, Web Vitals, SQL.
- `screenshots/` : 18 captures (6 pages × 375, 768 et 1440 px).
- `lighthouse/` : 8 rapports HTML.
- `e2e-results.json`, `e2e-final.log`, `e2e-run1.log`, `a11y-results.json` : résultats bruts.
