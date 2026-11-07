# Rapport de bugs — Leader Caisse

Campagne QA du 7 novembre 2026. Chaque bug a été **reproduit par un test qui échouait**, puis corrigé, puis le test a été relancé avec succès (sauf BUG-008, partiellement corrigé).

Gravité : **P0** critique (perte de données / sécurité majeure) · **P1** fonctionnalité essentielle compromise · **P2** important mais contournable · **P3** mineur ou visuel.

| ID | Gravité | Problème | Statut | Test de non-régression |
|---|---|---|---|---|
| BUG-001 | P1 | Double envoi simultané d'un même panier → 2 commandes, stock décrémenté 2 fois | ✅ Corrigé | `ConcurrencyTests.test_double_submission_of_same_cart_creates_one_order` |
| BUG-002 | P1 | Un produit non publié (ou d'une catégorie masquée) peut être commandé | ✅ Corrigé | `test_unpublished_product_cannot_be_ordered`, `test_product_in_hidden_category_cannot_be_ordered` |
| BUG-003 | P2 | Authentification HTTP Basic active sur l'API (devinette de mots de passe sans limitation) | ✅ Corrigé | `test_http_basic_auth_is_disabled`, E2E `security.spec.ts` |
| BUG-004 | P2 | Site Next.js sans en-têtes de sécurité (clickjacking possible) et `X-Powered-By: Next.js` exposé | ✅ Corrigé | E2E `security.spec.ts` |
| BUG-005 | P3 | Production : pas de redirection HTTPS ni de HSTS (`check --deploy`) | ✅ Corrigé | `manage.py check --deploy` |
| BUG-006 | P3 | Deux produits de même nom (ou catégories « Écrans » / « ecrans ») → erreur 500 (slug en double) | ✅ Corrigé | `SlugTests` |
| BUG-007 | P3 | Contraste insuffisant de l'ancien prix barré (2,7:1, WCAG AA exige 4,5:1) | ✅ Corrigé | E2E `a11y.spec.ts` (axe-core) |
| BUG-008 | P3 | Produit inexistant : HTTP 200 au lieu de 404 | ⚠️ Partiel | E2E `navigation.spec.ts` (test « fixme ») |
| BUG-009 | P3 | Libellé de catégorie en 11 px sur les cartes produit mobiles | ✅ Corrigé | E2E `responsive.spec.ts` (textes ≥ 12 px) |
| BUG-010 | P3 | Catalogue : titres non hiérarchiques (h1 → h3 sans h2) | ✅ Corrigé | Lighthouse accessibilité 99 → 100 |
| BUG-011 | P3 | Image principale (LCP) de l'accueil sans priorité de chargement | ✅ Corrigé | Lighthouse |

**Bilan : 11 bugs détectés, 10 corrigés, 1 corrigé partiellement (BUG-008). Aucun P0.**

---

## BUG-001 — Commande dupliquée en cas de double envoi (P1)

- **Problème** : si le client clique deux fois sur « Commander » (ou si deux requêtes arrivent en même temps), deux commandes sont créées à partir du même panier et le stock est décrémenté deux fois.
- **Cause** : `create_order_from_cart` lisait les articles du panier sans verrou. Les deux transactions voyaient le panier plein avant que la première ne le vide.
- **Reproduction** : test de concurrence avec 2 threads et 2 connexions PostgreSQL réelles → résultat avant correction : `2 != 1 : [<Order: CMD-68A330AB>, <Order: CMD-784CE78A>]`.
- **Correction** (`backend/apps/orders/services.py`) : verrou `SELECT … FOR UPDATE` sur le panier en début de transaction. La seconde transaction attend, puis trouve le panier vide (`EmptyCart`).
- **Vérification** : test passé 5 fois de suite, ainsi que le test « dernier article vendu deux fois » (1 commande, 1 refus `InsufficientStock`, stock final 0).
- **Impact actuel** : faible, car il n'existe pas encore d'API de commande. Critique dès que le paiement sera branché.

## BUG-002 — Produit retiré de la vente commandable (P1)

- **Problème** : un produit dépublié dans l'admin, ou rangé dans une catégorie masquée, restait commandable s'il était déjà dans un panier.
- **Cause** : le service de commande ne vérifiait que le stock.
- **Correction** : contrôle `is_active` du produit **et** de sa catégorie avant toute écriture ; nouvelle exception `ProductUnavailable` ; rien n'est modifié (ni commande, ni stock).

## BUG-003 — HTTP Basic activé sur l'API (P2, sécurité)

- **Cause** : réglage par défaut de Django REST Framework (Session + Basic).
- **Risque** : un attaquant pouvait tester des couples identifiant/mot de passe via l'API, sans limitation de tentatives.
- **Correction** (`config/settings.py`) : `DEFAULT_AUTHENTICATION_CLASSES = [SessionAuthentication]`. Aucune fonctionnalité n'utilisait Basic.

## BUG-004 — En-têtes de sécurité absents côté Next.js (P2, sécurité)

- **Constat** : `curl -I http://localhost:3000/` ne renvoyait que `X-Powered-By: Next.js`. L'API Django avait déjà ses protections.
- **Correction** (`frontend/next.config.ts`) :
  - en-têtes `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` ;
  - CSP `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'` ;
  - `poweredByHeader: false`.
- **Limite** : la CSP ne restreint pas encore les scripts (`script-src`). Cela demande des nonces avec Next.js. Voir SECURITY_REPORT.md.

## BUG-005 — HTTPS non imposé en production (P3)

- **Correction** : avec `DEBUG=False`, `SECURE_SSL_REDIRECT` et `SECURE_HSTS_SECONDS` sont activés. Ils restent réglables par `DJANGO_SECURE_SSL_REDIRECT` / `DJANGO_SECURE_HSTS_SECONDS`, documentés dans `.env.example`.
- **Restent volontairement désactivés** : HSTS « sous-domaines » et « preload » (2 avertissements informatifs). Ces options sont difficiles à annuler : à décider une fois le domaine définitif en HTTPS.

## BUG-006 — Slugs en double → erreur 500 (P3)

- **Cause** : `slugify(name)` sans contrôle d'unicité, alors que le slug est `unique` en base.
- **Correction** (`apps/catalog/models.py`) : fonction `unique_slug` qui ajoute un suffixe `-2`, `-3`… si nécessaire. Un slug saisi à la main est conservé.

## BUG-007 / BUG-009 / BUG-010 / BUG-011 — Accessibilité et performance (P3)

- **BUG-007** : ancien prix en `ink-400` (#9a9aa2) remplacé par `ink-500` (#6b6b73), contraste 5,3:1.
- **BUG-009** : libellé de catégorie passé de 11 px à 12 px.
- **BUG-010** : titre `<h2 class="sr-only">Produits</h2>` ajouté avant la grille.
- **BUG-011** : `fetchPriority="high"` sur la première photo du diaporama.

## BUG-008 — 404 « mou » pour un produit inexistant (P3, partiellement corrigé)

- **Problème** : `/produits/n-importe-quoi` affichait la page « introuvable », mais avec un code HTTP 200.
- **Cause** : avec Cache Components (Next.js 16), la page était entièrement rendue en streaming. Une fois le streaming commencé, le code HTTP ne peut plus changer. Next ajoute seulement `noindex`, ce qui est documenté.
- **Correction appliquée** : vérification de l'existence du produit **avant** tout `<Suspense>` + `generateStaticParams`, comme le recommande la documentation de Next.js.
- **Résultat mesuré** :

  | Visite | Avant | Après |
  |---|---|---|
  | 1re visite d'une URL inconnue | 200 + `noindex` | 200 + `noindex` |
  | Visites suivantes | 200 + `noindex` | **404** |

- **Pourquoi c'est partiel** : la 1re visite passe par le « fallback shell » de Next.js 16.
- **Impact** : faible. La page n'est jamais indexée (`noindex`) et le visiteur voit bien « Page introuvable ».
- **Pour aller plus loin** (décision à prendre) :
  - un `proxy` Next qui interroge l'API avant le rendu, au prix d'une requête de plus par visite de fiche ;
  - ou `dynamicParams = false`, mais chaque nouveau produit exigerait alors un nouveau build.

---

## Défauts constatés hors code (à traiter avant la production)

Ce ne sont pas des bugs de code, mais des risques réels :

| Gravité | Constat |
|---|---|
| **P0** | Compte administrateur `admin` avec un mot de passe faible (créé pour le développement local). À remplacer avant toute mise en ligne. |
| P1 | Pas de parcours de commande : panier sans API de commande, sans paiement ni confirmation. Le bouton « Commander » est désactivé. |
| P2 | Coordonnées de contact fictives (téléphone, e-mail, adresse). |
| P2 | Le produit de démonstration « Afficheur client VFD » a pour photo un tableau de Napoléon (ajouté via l'admin). |
| P3 | Aucune notification e-mail à la réception d'une demande de devis : il faut consulter l'admin. |
