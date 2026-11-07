# Rapport QA global — Leader Caisse

**Mise à jour** : 7 novembre 2026, après la phase de finalisation (checkout, paiement à la livraison, sécurité, production). Le rapport de la campagne précédente est dans l'historique Git (commit `aba2597`).

## Verdict : ✅ GO technique · ⛔ NO-GO commercial en attente de vos actions

Le verdict précédent (NO-GO) reposait sur 4 blocages. Voici où ils en sont :

| Blocage de la campagne précédente | État |
|---|---|
| Pas de parcours de commande, bouton « Commander » désactivé | ✅ Checkout complet, paiement à la livraison, confirmation et e-mails, testé de bout en bout |
| Admin sans protection contre les essais de mots de passe | ✅ django-axes (blocage après 5 échecs, testé) et limite Nginx |
| Anti-spam inadapté à la production | ✅ IP réelle (proxys de confiance), cache partagé. Une **faille de contournement a été trouvée et corrigée** (BUG-012). |
| Configuration de production absente | ✅ Docker, Nginx, HTTPS, sauvegardes, rollback, DEPLOYMENT.md (images testées, pile non démarrée) |
| Coordonnées fictives, image incorrecte | ✅ Retirées du code (BUG-015, BUG-016), en attente de vos vraies informations |
| **Mot de passe admin faible** | ⚠️ Confirmé, à changer **par vous** |

Ce qui reste bloquant ne relève plus du code. Les 7 actions à mener sont listées dans **PRODUCTION_READINESS.md**, section 9 :
- mot de passe administrateur ;
- catalogue réel ;
- coordonnées ;
- mentions légales et CGV ;
- VPS et domaine ;
- compte SMTP ;
- test des sauvegardes.

## Chiffres (dernière exécution complète)

| Suite | Exécutés | Réussis | Échoués | Ignorés |
|---|---|---|---|---|
| Backend (pytest) | 131 (+61 sous-tests) | 131 | 0 | 0 |
| Frontend unitaire (Vitest) | 46 | 46 | 0 | 0 |
| E2E, accessibilité, responsive, sécurité (Playwright) | 120 | 100 | 0 | 20 |
| **Total** | **297** | **277** | **0** | **20** |

- 0 test instable.
- Les 20 tests ignorés évitent des doublons entre desktop et mobile (détail dans TEST_COVERAGE.md).
- Couverture : backend 91,0 % ; frontend unitaire 40,7 % (checkout à 97 %).
- Accessibilité : **0 violation** axe-core sur 9 pages × 2 formats, checkout et confirmation compris.

**Évolution par rapport à la campagne précédente** :

| | Précédente | Actuelle |
|---|---|---|
| Tests | 229 | 297 |
| Tests ignorés | 24 | 20 |
| Bugs corrigés | 10 / 11 | 16 / 16 |

## Bugs de cette phase

| ID | Gravité | Problème |
|---|---|---|
| BUG-012 | P1 | Anti-spam contournable en forgeant `X-Forwarded-For` (prouvé : 3 identités au lieu d'1) |
| BUG-013 | P1 | Statut de commande librement modifiable dans l'admin, stock jamais restauré |
| BUG-014 | P2 | Fichier de verrouillage npm incomplet : `npm ci` impossible sous Linux (Docker) |
| BUG-015 | P2 | Image non autorisée (tableau de Napoléon) sur un produit |
| BUG-016 | P2 | Coordonnées fictives publiées |
| BUG-008 | P3 | Entièrement corrigé : vrai HTTP 404 dès la 1re visite, grâce à `proxy.ts` |

## Parcours de commande vérifié de bout en bout (Playwright, desktop et mobile)

1. Ouvrir le site, puis le catalogue.
2. Rechercher « caisse ».
3. Ouvrir la fiche « Caisse compacte Rif 11 ».
4. En ajouter 2 au panier.
5. Passer la quantité à 3 dans le panier.
6. Cliquer sur « Commander », remplir le formulaire avec un téléphone marocain, vérifier que le paiement à la livraison est sélectionné, puis confirmer.
7. Page de confirmation : numéro `CMD-…`, « Paiement à la livraison · Non payée », panier vidé.
8. **Dans PostgreSQL** (base de test) :
   - statut `pending`, paiement `unpaid` ;
   - téléphone normalisé en `+212612345678` ;
   - quantité 3, prix unitaire égal au prix affiché, total = sous-total + livraison.
9. **Stock** : diminué de 3.
10. **E-mails** : client et boutique, écrits dans des fichiers locaux, sans aucun envoi réel.

**Cas d'erreur testés** :
- champs obligatoires manquants ;
- téléphone étranger ;
- stock insuffisant (confirmation bloquée) ;
- rupture pendant la saisie (409, panier conservé) ;
- double clic (1 seule commande) ;
- panier vide ;
- prix falsifié dans le navigateur (ignoré).

## Documents

- **PRODUCTION_READINESS.md** : fonctionnalités, tests, risques, actions requises, verdict.
- **BUG_REPORT.md** : 16 bugs, causes, corrections, tests.
- **TEST_COVERAGE.md** : détail des suites, couverture, tests ignorés.
- **SECURITY_REPORT.md** : audit de sécurité.
- **PERFORMANCE_REPORT.md** : Lighthouse (campagne précédente, non relancé).
- **../DEPLOYMENT.md** : guide de mise en production.
- `screenshots/` : 24 captures (8 pages × 375, 768 et 1440 px).
- `e2e-results.json`, `e2e-final.log`, `a11y-results.json` : résultats bruts.
