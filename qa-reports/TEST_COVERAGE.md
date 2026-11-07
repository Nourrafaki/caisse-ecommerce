# Couverture des tests — Leader Caisse

Résultats de la **dernière exécution complète** (7 novembre 2026), sur le code final.

| Suite | Outil | Exécutés | Réussis | Échoués | Ignorés |
|---|---|---|---|---|---|
| Backend | pytest + pytest-django + APIClient, PostgreSQL de test isolé | 130 (+65 sous-tests) | 130 | 0 | 0 |
| Frontend unitaire | Vitest 4 + React Testing Library (jsdom) | 46 | 46 | 0 | 0 |
| Bout en bout | Playwright (Chrome desktop 1280×800 + Pixel 7) + axe-core | 120 | 100 | 0 | 20 |
| **Total** | | **296** | **276** | **0** | **20** |

**Vérifications complémentaires, toutes réussies** :
- ESLint, `tsc --noEmit`, `next build` ;
- `makemigrations --check` ;
- `check --deploy` ;
- `pip-audit`, `npm audit --omit=dev` ;
- recherche de secrets ;
- build des 2 images Docker, et lancement de l'image backend sous Linux.

## Tests ignorés (20) et raisons

| Nombre | Raison |
|---|---|
| 10 | Responsive : les 10 résolutions sont pilotées par le projet desktop ; ignorées dans le projet mobile pour éviter les doublons |
| 5 | Vérifications serveur (en-têtes, CORS, API) faites une seule fois |
| 4 | Tests propres à un format (menu desktop / hamburger, recherche du header mobile, barre d'achat mobile) |
| 1 | Exploration des liens internes faite une seule fois |

Aucun test n'est ignoré pour masquer un échec.

## Environnement isolé

- **Tests backend** : base `test_caisse`, créée puis détruite par Django à chaque exécution. Cache mémoire et e-mails en mémoire (`locmem`).
- **Tests E2E** : pile dédiée, démarrée et arrêtée automatiquement par Playwright (`frontend/e2e/stack.mjs`) :
  - base `caisse_e2e` ; API sur le port 8001 ; site compilé (build de production) sur le port 3100 ;
  - dossiers `media-e2e/` et `sent-emails-e2e/` : **aucun e-mail réel** ;
  - stocks remis à des valeurs connues à chaque lancement.
- **Base de développement `caisse`** : jamais utilisée par les tests.

## Couverture de code

### Backend : 91,0 % du code applicatif (981 instructions, hors tests et migrations)

| Fichier | Couverture |
|---|---|
| `orders/services.py` (commande, statuts, annulation, encaissement) | 99 % |
| `orders/serializers.py` (checkout, téléphone, aperçu) | 99 % |
| `orders/views.py` (API) | 94 % |
| `config/middleware.py` (proxys de confiance) | 94 % |
| `orders/notifications.py` (e-mails) | 91 % |
| `orders/admin.py` | 90 % |
| `catalog/*`, `quotes/*`, `inventory/services.py` | 94–100 % |
| `seed_demo.py` | 0 % en unitaire, exécuté à chaque campagne E2E |

### Frontend unitaire : 40,7 % des lignes

| Fichier | Couverture |
|---|---|
| `CheckoutView.tsx` | 97 % |
| `lib/checkout.ts` | 92 % |
| `CartProvider`, `format.ts`, `QuoteForm`, `Footer`, `Price`, `QuickAddButton` | 100 % |
| `CartView.tsx` | 92 % |
| `OrderConfirmationView`, `Header`, diaporamas, galerie, filtres, barre fixe | Couverts par Playwright |

## Ce qui est testé (nouveautés de cette phase)

### API de commande (`apps/orders/test_checkout.py`, 35 tests)
- **Commande à la livraison** : statut « En attente », paiement « Non payée », numéro unique, téléphone normalisé, stock décrémenté, historique créé.
- **Prix** :
  - prix, sous-total, frais, total, statut et paiement envoyés par le client sont ignorés ;
  - lignes en double fusionnées ;
  - plus de 99 unités refusées.
- **Anti-doublon** :
  - même clé, envoyée deux fois → même commande (201 puis 200) ;
  - **3 envois simultanés → 1 commande** ;
  - **4 clients en même temps sur un stock de 5 → 2 commandes, 2 refus 409, stock final 1**.
- **Refus** :
  - stock insuffisant (409, rien n'est enregistré) ;
  - produit retiré de la vente ou inconnu (400) ;
  - téléphone non marocain, e-mail invalide, code postal invalide ;
  - moyen de paiement autre que la livraison ;
  - clé anti-doublon invalide, champs vides, panier vide, quantité invalide.
- **Accès** :
  - aucune lecture de commande possible (405 / 404) ;
  - session admin sans effet (commande anonyme, pas de 403).
- **E-mails** :
  - client (texte + HTML, montants au format français) ;
  - notification interne ;
  - aucune notification interne si l'adresse n'est pas configurée ;
  - un échec SMTP est journalisé sans annuler la commande ;
  - aucun e-mail si la commande échoue.
- **Anti-spam** : impossible de contourner la limite avec un faux `X-Forwarded-For` (BUG-012). Middleware des proxys de confiance : 4 cas.
- **Statuts** :
  - cycle complet ; transitions interdites ; annulation impossible après expédition ;
  - **stock restauré une seule fois** ; produit supprimé ignoré ;
  - encaissement impossible avant expédition, sur une commande annulée, ou deux fois.
- **Admin** :
  - recherche par numéro ; fiche client et articles ;
  - statut non modifiable par le formulaire ; actions respectant les transitions ;
  - ajout et suppression interdits ; personnel en lecture seule sans pouvoir d'action.

### Sécurité et infrastructure (`apps/accounts/tests.py`)
- **django-axes** : blocage après 5 échecs (même avec le bon mot de passe ensuite), autre IP non concernée, remise à zéro après un succès, faux `X-Forwarded-For` sans effet.
- **Sonde `/api/health/`**.
- **Uploads** : SVG refusé, fichier de plus de 5 Mo refusé, faux PNG refusé par l'admin.

### Frontend unitaire (nouveaux tests)
- **Téléphone marocain** : normalisation et refus des autres formats. Validation locale du formulaire.
- **Checkout** :
  - récapitulatif serveur ; paiement à la livraison sélectionné ;
  - envoi bloqué si le formulaire est invalide, focus sur le 1er champ en erreur ;
  - **données envoyées sans aucun prix**, sans cookie ;
  - panier vidé et redirection ; **même clé anti-doublon après une erreur réseau** ;
  - erreurs 400 sous les champs ; message 409 avec panier conservé ;
  - confirmation désactivée si le stock est insuffisant.
- **Pied de page** sans coordonnées configurées : rien d'inventé.

### Bout en bout (Playwright, desktop et mobile)
- **Parcours complet de commande** : recherche → fiche → panier → modification → checkout → confirmation → **PostgreSQL** → **stock** → **e-mails**.
- **Erreurs de commande** : champs obligatoires et téléphone étranger, stock insuffisant, rupture pendant la saisie (409), double clic, panier vide, prix falsifié.
- **404** : vrai code 404 dès la 1re visite d'un produit inexistant (BUG-008).
- **Accessibilité** : 9 pages × 2 formats (dont `/commande` et la confirmation) → 0 violation.
- **Responsive** : 10 résolutions × 8 pages (dont checkout et confirmation), 0 débordement horizontal, 24 captures.
- Ainsi que l'ensemble des tests de la campagne précédente : navigation, catalogue, panier, devis, sécurité HTTP.

## Non testé

- Envoi SMTP réel.
- Pile de production complète (Nginx + Certbot + domaine).
- Scripts de sauvegarde et de restauration.
- Safari/WebKit et Firefox.
- Tests de charge.

## Commandes

```powershell
cd backend; .venv\Scripts\python -m pytest                         # backend
.venv\Scripts\python -m pytest --cov=apps --cov=config             # + couverture
cd frontend; npm run lint; npm run typecheck; npm test             # frontend
npm run test:e2e                                                   # Playwright (pile isolée automatique)
```
