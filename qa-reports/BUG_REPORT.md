# Rapport de bugs — Leader Caisse

Mis à jour le 7 novembre 2026, à l'issue de la phase de finalisation (checkout, sécurité, production).

Chaque bug a d'abord été **reproduit par un test ou une mesure**, puis corrigé, puis le test a été relancé avec succès.

Gravité : **P0** critique · **P1** fonctionnalité essentielle compromise ou faille de sécurité exploitable · **P2** important mais contournable · **P3** mineur.

## Synthèse

| ID | Gravité | Problème | Statut |
|---|---|---|---|
| BUG-001 | P1 | Double envoi simultané d'un panier → 2 commandes | ✅ Corrigé (campagne 1) |
| BUG-002 | P1 | Produit retiré de la vente commandable | ✅ Corrigé (campagne 1) |
| BUG-003 | P2 | Authentification HTTP Basic active sur l'API | ✅ Corrigé (campagne 1) |
| BUG-004 | P2 | En-têtes de sécurité absents sur le site | ✅ Corrigé (campagne 1) |
| BUG-005 | P3 | HTTPS / HSTS non imposés en production | ✅ Corrigé, puis adapté (voir SECURITY_REPORT) |
| BUG-006 | P3 | Slugs en double → erreur 500 | ✅ Corrigé (campagne 1) |
| BUG-007 | P3 | Contraste de l'ancien prix | ✅ Corrigé (campagne 1) |
| **BUG-008** | P3 | Produit inexistant : HTTP 200 à la 1re visite | ✅ **Corrigé** (partiel en campagne 1, complet maintenant) |
| BUG-009 | P3 | Libellé de catégorie en 11 px | ✅ Corrigé (campagne 1) |
| BUG-010 | P3 | Ordre des titres du catalogue | ✅ Corrigé (campagne 1) |
| BUG-011 | P3 | Priorité de l'image LCP | ✅ Corrigé (campagne 1) |
| **BUG-012** | **P1** | Limite anti-spam contournable en forgeant `X-Forwarded-For` | ✅ Corrigé |
| **BUG-013** | **P1** | Admin : statut de commande modifiable librement (aucune règle, stock jamais restauré) | ✅ Corrigé |
| **BUG-014** | P2 | `package-lock.json` incomplet pour Linux : `npm ci` échoue (Docker, serveur) | ✅ Corrigé |
| **BUG-015** | P2 | Image non autorisée (tableau de Napoléon) sur le produit « Afficheur client VFD » | ✅ Corrigé |
| **BUG-016** | P2 | Coordonnées commerciales fictives codées en dur et publiées sur le site | ✅ Corrigé |

**Bilan : 16 bugs détectés, 16 corrigés, 0 restant dans le code.**

Restent des actions qui ne relèvent pas du code, toutes de votre ressort : voir PRODUCTION_READINESS.md.

---

## BUG-008 — Vrai 404 pour un produit inexistant (P3) — corrigé

- **Avant** : la 1re visite d'une URL produit inconnue renvoyait HTTP 200 + `noindex`, à cause du « fallback shell » de Next.js 16. Les visites suivantes renvoyaient 404.
- **Correction** (`frontend/src/proxy.ts`) :
  - avant le rendu, le `proxy` de Next.js vérifie l'existence du produit auprès de l'API (`HEAD /api/products/<slug>/`, résultat gardé 60 s en cache) ;
  - un slug inconnu est réécrit vers `/produit-introuvable`, une page statique qui appelle `notFound()` hors de tout `<Suspense>`, donc servie en vrai 404 ;
  - l'URL affichée ne change pas ;
  - si l'API ne répond pas, la requête continue normalement.
- **Test** : `navigation.spec.ts`, « produit inexistant : code HTTP 404 dès la première visite ». Il vérifie 3 slugs jamais visités, en desktop et en mobile, et contrôle que les vraies fiches restent en 200. L'ancien test marqué « fixme » est remplacé par ce vrai test.
- **Coût** : une requête HEAD vers l'API par fiche produit et par minute.

## BUG-012 — Limitation anti-spam contournable (P1, sécurité) — corrigé

- **Problème** : avec `NUM_PROXIES` non défini, Django REST Framework identifie le client par l'en-tête `X-Forwarded-For`, quelle que soit sa provenance. Un robot pouvait donc envoyer des demandes de devis (et, demain, des commandes) en illimité, en changeant cet en-tête à chaque requête.
- **Preuve avant correction** : 3 requêtes d'un même client, avec 3 valeurs `X-Forwarded-For` forgées, étaient vues comme **3 identités différentes**. Après correction : **1 seule**, l'IP réelle.
- **Correction** :
  - `NUM_PROXIES = 0` ;
  - nouveau middleware `config/middleware.py` (`TrustedProxyMiddleware`) : l'IP réelle n'est lue dans `X-Forwarded-For` que si la requête vient d'un proxy listé dans `DJANGO_TRUSTED_PROXIES` (en production, le réseau Docker de Nginx) ;
  - Nginx **remplace** cet en-tête par l'IP qu'il voit, au lieu de le compléter.
- **Tests** :
  - `ThrottleTests` : 3 commandes avec de faux en-têtes → `[201, 201, 429]` ;
  - `TrustedProxyTests` (4 cas) ;
  - `LoginLockoutTests.test_forged_forwarded_for_does_not_escape_lockout`.

## BUG-013 — Statuts de commande sans contrôle dans l'admin (P1) — corrigé

- **Problème** : `list_editable = ("status",)` permettait de passer n'importe quelle commande à n'importe quel statut depuis la liste (par exemple « Livrée » → « En attente »). Une annulation ne remettait jamais le stock en vente.
- **Correction** :
  - transitions définies dans `Order.TRANSITIONS` :

    | Statut | Statuts suivants autorisés |
    |---|---|
    | En attente | Confirmée ou Annulée |
    | Confirmée | En préparation ou Annulée |
    | En préparation | Expédiée ou Annulée |
    | Expédiée | Livrée |
    | Livrée | aucun (final) |
    | Annulée | aucun (final) |

  - statut en lecture seule dans l'admin, modifiable uniquement par des actions qui appellent `change_order_status` (verrou SQL + historique `OrderEvent`) ;
  - annulation : stock restauré une seule fois (indicateur `stock_restored`, mouvement « Annulation de commande ») ;
  - commandes impossibles à créer ou supprimer depuis l'admin.
- **Tests** :
  - `StatusWorkflowTests` (cycle complet, transitions interdites, restauration unique, produit supprimé) ;
  - `OrderAdminTests` (actions, statut non modifiable par formulaire, droits de lecture seule).

## BUG-014 — Fichier de verrouillage npm incomplet pour Linux (P2) — corrigé

- **Découverte** : en construisant l'image Docker du site. `npm ci` échouait avec « Missing: @emnapi/runtime@1.11.3 from lock file ». Le fichier, généré sous Windows, ne listait pas ces dépendances optionnelles propres à Linux.
- **Correction** : `npm install --package-lock-only` exécuté dans un conteneur `node:24-alpine`. Cela n'a apporté que des **ajouts**, et aucune version existante n'a changé.
- **Vérification** : image Docker construite avec succès, et `npm ci --dry-run` toujours valide sous Windows.

## BUG-015 — Image non autorisée sur un produit (P2) — corrigé

- **Constat** : le produit « Afficheur client VFD » affichait `wp4170569-napoleon-bonaparte-wallpapers.jpg`, un fond d'écran sans rapport avec le produit et de droits inconnus.
- **Correction** : l'image du produit pointe de nouveau vers son placeholder neutre d'origine (`afficheur-client-vfd.png`, généré par `seed_demo`).
- **Aucun fichier supprimé** : l'ancien fichier reste dans `backend/media/products/2026/10/`, comme 2 autres fichiers non utilisés (`WhatsApp_Image_2026-09-07_at_04.44.17.jpeg`, `ajax-document-loader_1.png`). C'est à vous de décider de leur suppression.
- **Prévention** : les uploads n'acceptent plus que JPG, PNG ou WebP de 5 Mo maximum. Le texte d'aide de l'admin rappelle d'utiliser uniquement des photos dont vous avez les droits.

## BUG-016 — Coordonnées fictives publiées (P2) — corrigé

- **Avant** : téléphone `+212 5 00 00 00 00`, `contact@exemple.ma` et une fausse adresse étaient codés en dur dans `frontend/src/lib/site.ts`, puis affichés dans le pied de page, le menu mobile et la page Contact.
- **Correction** :
  - les coordonnées viennent uniquement des variables `NEXT_PUBLIC_SHOP_PHONE`, `_EMAIL`, `_ADDRESS` et `_HOURS` ;
  - une valeur absente n'est **pas affichée** ;
  - la page Contact indique alors « Nos coordonnées seront bientôt publiées » ;
  - le pied de page ne mentionne plus « Site de démonstration ».
- **Tests** :
  - `Footer.test.tsx` : aucune coordonnée inventée sans configuration ;
  - E2E `navigation.spec.ts` : coordonnées de test affichées et cliquables quand elles sont configurées.
- **⚠️ Action requise** : les vraies coordonnées ne sont pas connues. Voir PRODUCTION_READINESS.md.

---

## Détail des bugs de la campagne 1 (BUG-001 à BUG-011)

Inchangé. Causes et corrections dans l'historique Git (commit `aba2597`). Tous les tests de non-régression correspondants passent toujours.
