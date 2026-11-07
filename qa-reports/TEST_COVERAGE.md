# Couverture des tests — Leader Caisse

Résultats de la **dernière exécution complète** (7 novembre 2026), sur le code final.

| Suite | Outil | Tests | Réussis | Échoués | Ignorés |
|---|---|---|---|---|---|
| Backend (Django + DRF + PostgreSQL) | pytest, pytest-django, APIClient | 89 (+ 33 sous-tests) | 89 | 0 | 0 |
| Frontend unitaire | Vitest + React Testing Library (jsdom) | 36 | 36 | 0 | 0 |
| Bout en bout + responsive + accessibilité + sécurité HTTP | Playwright (Chrome) + axe-core | 104 | 80 | 0 | 24 |
| **Total** | | **229** | **205** | **0** | **24** |

Vérifications complémentaires, toutes au vert :
- ESLint ;
- `tsc --noEmit` ;
- `next build` (refait à chaque campagne E2E) ;
- `makemigrations --check` ;
- `manage.py check --deploy` (2 avertissements HSTS volontaires).

## Tests ignorés (24) et raisons

| Nombre | Raison |
|---|---|
| 10 | Tests responsive lancés une seule fois avec 10 résolutions explicites (projet desktop) ; ignorés dans le projet mobile pour ne pas faire doublon |
| 5 | Vérifications d'en-têtes HTTP faites une seule fois (côté serveur, identiques en mobile) |
| 4 | Tests propres à un format : menu desktop ↔ menu hamburger, recherche du header mobile, barre d'achat fixe mobile |
| 1 | Exploration des liens internes faite une seule fois (desktop) |
| 2 | **Commande de bout en bout : non implémentée** (pas d'API de commande, pas de paiement) |
| 2 | **BUG-008** : 404 dès la 1re visite d'un produit inconnu, en attente de décision (`test.fixme`) |

Aucun test en échec n'a été masqué : les 2 « fixme » et les 2 « non implémenté » sont des manques réels, documentés.

## Environnement isolé

- **Tests backend** : base PostgreSQL `test_caisse`, créée puis supprimée par Django à chaque exécution.
- **Tests E2E** : pile dédiée, démarrée et arrêtée automatiquement par Playwright (`frontend/e2e/stack.mjs`) :
  - base PostgreSQL `caisse_e2e`, distincte de la base de développement `caisse` ;
  - API sur `127.0.0.1:8001` ;
  - site compilé (build de production) sur `localhost:3100`, dans le dossier `.next-e2e` ;
  - fichiers média dans `backend/media-e2e/`.
- **Base de développement `caisse`** : ni lue ni modifiée par les tests automatisés. Seules exceptions, des vérifications manuelles antérieures (une demande de devis de test et 2 images de test), supprimées ensuite.

## Couverture de code

### Backend : 88,8 % du code applicatif (636 instructions, hors tests et migrations)

| Fichier | Couverture |
|---|---|
| `orders/services.py`, `inventory/services.py`, `catalog/views.py`, `catalog/serializers.py`, `quotes/views.py`, `quotes/models.py` | 100 % |
| `catalog/models.py` 99 % · `orders/models.py` 97 % · `accounts/models.py` 97 % · `inventory/models.py` 95 % | |
| `config/settings.py` 85 % (branches production non exécutées en test) | |
| `seed_demo.py` 0 % en unitaire, mais **exécuté à chaque campagne E2E** pour remplir la base de test | |

### Frontend unitaire : 25,8 % des lignes (Vitest v8)

| Fichier | Couverture |
|---|---|
| `lib/format.ts` (prix MAD), `CartProvider.tsx` (panier), `QuoteForm.tsx`, `Price.tsx`, `StockBadge.tsx`, `QuickAddButton.tsx`, `ProductImage.tsx` | 100 % |
| `CartView.tsx` | 92 % |
| `Header`, `HeroSlideshow`, `SectorsCarousel`, `MobileFiltersSheet`, `ProductGallery`, `StickyBuyBar`, `CatalogToolbar`, `Pagination` | 0 % en unitaire, **couverts par Playwright** |

Choix assumé : la logique critique (calculs en MAD, panier, formulaire) est testée en unitaire. Les composants d'interface le sont en conditions réelles, dans un navigateur.

## Ce qui est testé

### Backend (89 tests)
- **API catalogue** :
  - liste paginée de 12 produits, détail par slug, catégories et nombres de produits ;
  - filtres catégorie, prix, stock, marque ; recherche ; tri ;
  - paramètres invalides (400, pas de 500), page hors limites (404) ;
  - lecture seule (POST/PATCH/DELETE refusés) ;
  - produits non publiés et catégories masquées invisibles ;
  - niveau de stock non exposé dans la liste.
- **Performances SQL** :
  - liste produits en ≤ 3 requêtes, quel que soit le nombre de produits (pas de N+1) ;
  - catégories en 1 requête ;
  - détail en ≤ 2 requêtes.
- **Prix et commandes** :
  - prix en `Decimal` sans erreur d'arrondi (3 × 33,33 = 99,99) ;
  - seuil de livraison exact (2 000,00 → offerte ; 1 999,99 → 50 MAD) ;
  - somme des lignes = sous-total ;
  - prix toujours relu en base (le panier ne stocke aucun prix) ;
  - prix historique figé après une hausse de prix.
- **Stock et transactions** :
  - produit épuisé refusé, panier conservé ;
  - annulation complète si un article manque ;
  - stock jamais négatif (Python **et** contrainte PostgreSQL) ;
  - mouvements de stock tracés avec le numéro de commande ;
  - panier vide refusé ;
  - double envoi séquentiel refusé.
- **Concurrence** (2 threads, 2 connexions PostgreSQL) : dernier article vendu une seule fois ; double envoi simultané → 1 seule commande.
- **Contraintes PostgreSQL** : prix ≥ 0, stock ≥ 0, quantité ≥ 1, produit unique par panier, panier avec propriétaire, montants de commande ≥ 0, numéro de commande unique, e-mail utilisateur unique.
- **Devis** :
  - champs obligatoires ; e-mail, téléphone et quantité invalides ;
  - quantité énorme (400, pas de 500) ; message limité à 3000 caractères ;
  - type d'activité inconnu ; produit non publié ;
  - champs internes (`status`, `internal_note`) non modifiables par le client ;
  - HTML et injection SQL stockés comme du texte inoffensif ;
  - JSON malformé ; seules les requêtes POST sont acceptées ;
  - champ piège anti-robots ; limitation à 10 envois par heure ;
  - CSRF exigé pour un utilisateur connecté.
- **Administration** :
  - anonyme redirigé vers la connexion ; client refusé ; employé sans permission → 403 ;
  - permission « lecture » sans droit de modification ;
  - pages admin du superutilisateur ;
  - stock en lecture seule après création ; action « réapprovisionner » tracée ;
  - HTML échappé dans la liste des devis ; `X-Frame-Options`.
- **Comptes** : mots de passe hachés, mots de passe faibles refusés par les validateurs, pas de fuite d'informations de débogage avec `DEBUG=False`.

### Frontend unitaire (36 tests)
- `toCents` et `formatMAD` : arrondis, milliers, centimes, constantes de livraison identiques au backend.
- **Panier** : ajout, fusion des ajouts, bornes de quantité 1–99, sous-total en centimes, suppression, vidage, persistance, stockage corrompu ignoré.
- **Affichage du panier** : panier vide, livraison 50 MAD / offerte, recalcul en direct, corbeille, bouton « Commander » désactivé.
- **Formulaire de devis** :
  - succès, avec le produit et le champ piège dans l'envoi ;
  - erreurs par champ, avec `aria-invalid` et `aria-describedby` ;
  - erreurs 429, 500 et réseau ;
  - saisie conservée après erreur ; champs requis.
- **Carte produit** : prix MAD, badge Promo, ancien prix barré, produit indisponible sans bouton d'achat, ajout rapide au panier.

### Bout en bout (Playwright, Chrome desktop 1280×800 et Pixel 7)
- **Navigation** :
  - accueil sans erreur JavaScript ; menu desktop avec `aria-current` ;
  - menu hamburger : Échap, clic extérieur, focus rendu, défilement bloqué, catégories ;
  - recherche du header mobile ; pied de page ;
  - pages 404 ; 0 lien interne cassé (plus de 15 liens vérifiés) ; sitemap et robots.txt.
- **Catalogue** :
  - 12 produits par page, pagination ;
  - filtres catégorie, prix et stock (panneau mobile) ;
  - recherche, y compris sans résultat ; tri croissant et décroissant vérifié sur les prix affichés ;
  - paramètres d'URL invalides sans erreur.
- **Fiches produit** : données structurées JSON-LD ; produit indisponible renvoyant vers le devis.
- **Panier** :
  - ajout avec quantité ; modification et recalcul (17 800 → 26 700 → 8 900 MAD) ;
  - minimum 1 ; suppression ; livraison de 50 MAD ;
  - persistance après rechargement ; prix falsifié dans le navigateur sans effet hors de l'affichage ;
  - barre d'achat fixe mobile qui ne masque pas le contenu.
- **Devis** : erreurs de validation affichées, erreur serveur simulée, **envoi réel vérifié dans PostgreSQL** (produit, quantité, activité, ville, statut).
- **Responsive** : 10 résolutions (320×568 → 1920×1080) × 6 pages :
  - aucun débordement horizontal ;
  - bon menu selon la taille d'écran ;
  - textes ≥ 12 px ; aucune image cassée ;
  - cibles tactiles du header ≥ 44 px ;
  - 18 captures dans `screenshots/`.
- **Accessibilité** : axe-core (WCAG 2.1 A/AA) sur 7 pages × 2 formats → **0 violation**, toutes gravités confondues.
- **Sécurité HTTP** : en-têtes de sécurité, CORS, API en lecture seule, Basic ignoré, admin protégé, XSS dans la recherche.

## Fonctionnalités non testées

Elles n'existent pas, ou ne sont pas testables pour l'instant :
- **Commande et paiement** (étapes 7 à 10 du parcours demandé) : pas d'API de commande ni de page de paiement. Le service `create_order_from_cart` est en revanche testé en profondeur côté backend.
- **Comptes clients** (inscription, connexion, déconnexion, historique, isolation entre clients) : aucune page ni API côté client. Le modèle `User` et l'accès admin sont testés, et aucune route n'expose de commande ou de panier (`/api/orders/`, `/api/cart/` → 404).
- **Upload d'images** : l'envoi n'existe que dans l'admin Django (validation par Pillow via `ImageField`), et il n'a pas de test automatisé dédié.
- **Navigateurs** : Safari/WebKit et Firefox ne sont pas testés. Seul Chrome l'a été, pour éviter de télécharger d'autres navigateurs.
- **Tests de charge** : non réalisés, à la demande (services partagés).

## Commandes

```powershell
# Backend (base de test isolée créée automatiquement)
cd backend; .venv\Scripts\python -m pytest
.venv\Scripts\python -m pytest --cov=apps --cov=config

# Frontend
cd frontend
npm run lint; npm run typecheck
npm test                  # Vitest
npm run test:coverage
npm run test:e2e          # Playwright : démarre et arrête seul la pile isolée (ports 8001/3100)
```

Prérequis E2E (une seule fois) : `docker exec caisse-postgres createdb -U caisse caisse_e2e`.
