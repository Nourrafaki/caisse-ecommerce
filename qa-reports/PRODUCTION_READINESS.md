# Préparation à la production — Leader Caisse

**Date** : 7 novembre 2026 · **Base** : v1.4.0 (`aba2597`) + phase de finalisation · **Hébergement prévu** : VPS Ubuntu 2 vCPU / 8 Go, ≤ 2 500 DH/an

## Verdict

### ✅ GO technique · ⛔ NO-GO commercial tant que les 7 actions de la section 9 ne sont pas faites

Le logiciel est prêt pour un lancement avec **paiement à la livraison** :
- le parcours de commande est complet, sécurisé et testé de bout en bout, en desktop et en mobile, jusqu'à l'enregistrement dans PostgreSQL et la baisse du stock ;
- 0 test en échec ;
- aucune vulnérabilité connue dans les dépendances de production ;
- aucune violation d'accessibilité.

La mise en ligne dépend d'éléments que **vous seul** pouvez fournir ou décider : le catalogue réel et ses prix, vos coordonnées, les mentions légales et CGV, le domaine, le VPS, l'adresse SMTP et votre mot de passe administrateur. **Je n'ai rien inventé à leur place.**

---

## 1. Fonctionnalités terminées

| Fonctionnalité | Implémentée | Testée automatiquement |
|---|---|---|
| Catalogue, recherche, filtres, tri, pagination, fiches | ✅ | ✅ unitaire + API + E2E |
| Panier (navigateur), quantités, recalcul | ✅ | ✅ unitaire + E2E |
| **Checkout** : formulaire (prénom, nom, téléphone marocain, e-mail, société, adresse, complément, ville, code postal facultatif, notes) | ✅ | ✅ unitaire + API + E2E desktop/mobile |
| Récapitulatif **calculé par le serveur** (prix, livraison, total, disponibilité) | ✅ | ✅ API + unitaire + E2E |
| **Livraison gratuite** sur toutes les commandes (quel que soit le montant) | ✅ | ✅ API + unitaire + E2E |
| **Paiement à la livraison** : commande « En attente », « Non payée » | ✅ | ✅ API + E2E (vérifié dans PostgreSQL) |
| Prix et frais envoyés par le navigateur ignorés | ✅ | ✅ API + E2E |
| Stock vérifié et décrémenté de façon transactionnelle, sans survente (concurrence) | ✅ | ✅ API (threads, PostgreSQL réel) + E2E |
| Anti-doublon (double clic, renvoi réseau) : clé d'idempotence | ✅ | ✅ API concurrente (3 envois → 1 commande) + E2E double clic |
| Numéro de commande unique `CMD-XXXXXXXX` | ✅ | ✅ |
| Page de confirmation (numéro, articles, total, adresse, étapes suivantes) | ✅ | ✅ E2E + accessibilité + responsive |
| E-mail de confirmation client (texte + HTML) | ✅ | ✅ API (contenu) + E2E (fichier écrit, aucun envoi réel) |
| Notification interne : nouvelle commande, nouvelle demande de devis | ✅ | ✅ API + E2E |
| Un échec d'envoi d'e-mail n'annule pas la commande | ✅ | ✅ API |
| **Admin commandes** : liste, recherche par numéro / e-mail / téléphone, fiche client, articles, historique | ✅ | ✅ API admin |
| Statuts : Confirmer → Préparer → Expédier → Livrer, ou Annuler (avant expédition) | ✅ | ✅ service + admin |
| Annulation : stock restauré **une seule fois** | ✅ | ✅ |
| Paiement encaissé : action séparée, possible seulement après expédition | ✅ | ✅ |
| Demandes de devis : validation, anti-spam par IP réelle, notification | ✅ | ✅ API + E2E |
| Vrai 404 pour un produit inexistant (BUG-008) | ✅ | ✅ E2E |
| Coordonnées commerciales configurables, jamais inventées | ✅ | ✅ unitaire + E2E |
| Responsive (320 → 1920 px), dont checkout et confirmation | ✅ | ✅ E2E (10 résolutions × 8 pages) |

## 2. Implémenté mais **non testé en conditions réelles**

| Élément | Ce qui a été vérifié | Ce qui ne l'a pas été |
|---|---|---|
| Image Docker backend | Construite et lancée sous Linux contre une base de test : « healthy », Gunicorn 3 workers, utilisateur non-root, migrations et `check --deploy` au démarrage | — |
| Image Docker frontend | Construite (après correction BUG-014), utilisateur non-root, aucun secret embarqué | `next build` au démarrage du conteneur, exécuté seulement hors conteneur |
| `docker-compose.prod.yml` | Configuration validée (`docker compose config`) | Pile complète jamais démarrée (Nginx et Certbot exigent un vrai domaine) |
| Nginx, HTTPS, Let's Encrypt | Fichier relu (héritage des en-têtes corrigé) | Jamais exécuté |
| Sauvegarde et restauration chiffrées | Scripts écrits | **Jamais exécutés** : à tester sur le VPS avant le lancement |
| Envoi SMTP réel | Format des e-mails testé avec un backend de test | Aucun e-mail réel envoyé (volontairement) |
| Navigateurs Safari et Firefox | — | Seul Chrome a été testé (desktop + émulation Pixel 7) |

## 3. Fonctionnalités manquantes (hors périmètre du lancement)

- Paiement en ligne (carte, CMI) : non connecté, à faire plus tard en **mode sandbox**.
- Comptes clients, historique des commandes côté client, suivi de commande en ligne.
- Promotions administrables, avis clients.
- Facturation (numérotation légale des factures).

## 4. Bugs

**16 détectés, 16 corrigés** (détail dans BUG_REPORT.md). Ceux de cette phase :

| ID | Gravité | Problème |
|---|---|---|
| BUG-012 | P1 | Anti-spam contournable via `X-Forwarded-For` (prouvé, puis corrigé) |
| BUG-013 | P1 | Statuts de commande librement modifiables dans l'admin, stock jamais restauré |
| BUG-014 | P2 | Fichier de verrouillage npm incomplet pour Linux (Docker cassé) |
| BUG-015 | P2 | Image non autorisée sur un produit |
| BUG-016 | P2 | Coordonnées fictives publiées |
| BUG-008 | P3 | Désormais entièrement corrigé (vrai 404 dès la 1re visite) |

## 5. Tests exécutés (dernière exécution complète, code final)

| Suite | Exécutés | Réussis | Échoués | Ignorés |
|---|---|---|---|---|
| Backend — pytest, PostgreSQL de test isolé | 130 (+65 sous-tests) | 130 | 0 | 0 |
| Frontend — Vitest + Testing Library | 46 | 46 | 0 | 0 |
| E2E — Playwright (Chrome desktop + mobile), axe-core | 120 | 100 | 0 | 20 |
| **Total** | **296** | **276** | **0** | **20** |

- **Les 20 tests ignorés** évitent des doublons entre les projets desktop et mobile : 10 tests responsive pilotent eux-mêmes les 10 résolutions, 5 tests serveur sont lancés une seule fois, 4 tests sont propres à un format, 1 exploration de liens est faite une seule fois.
- **Aucun test désactivé pour masquer un échec.** L'ancien test « commande non implémentée » a été supprimé, car le parcours est maintenant testé dans `checkout.spec.ts`. Le test BUG-008 « fixme » a été remplacé par un vrai test qui passe.
- **Instabilité** : 0 test instable sur la campagne finale. Les tests de concurrence ont été relancés à plusieurs reprises sans échec.

**Autres vérifications, toutes réussies** :
- ESLint, TypeScript, `next build` (à chaque campagne E2E) ;
- `makemigrations --check` ;
- `check --deploy` : 3 avertissements attendus, voir la section 7 ;
- `pip-audit` : 0 vulnérabilité ; `npm audit --omit=dev` : 0 ;
- recherche de secrets : 0.

## 6. Couverture

| | Couverture |
|---|---|
| Backend, code applicatif | **91,0 %** (981 instructions) · `orders/services.py` 99 %, `orders/serializers.py` 99 %, `orders/views.py` 94 % |
| Frontend unitaire | 40,7 % des lignes · `CheckoutView` 97 %, `checkout.ts` 92 %, panier, prix, formulaire de devis et pied de page 92–100 % |
| Composants d'interface | Couverts par Playwright : menu, diaporamas, galerie, barre fixe, confirmation |

## 7. Sécurité (détail dans SECURITY_REPORT.md)

| Point | État |
|---|---|
| Mot de passe administrateur `admin` faible (base de développement) | ⚠️ **À changer par vous** (section 9). Vérifié sans afficher le mot de passe. Aucun compte créé, modifié ni supprimé. |
| Tentatives de connexion admin | ✅ django-axes : 5 échecs depuis une IP → blocage 1 h (testé), plus une limite Nginx |
| IP réelle derrière Nginx, proxys de confiance seulement | ✅ BUG-012 |
| Limitation adaptée à la production | ✅ Cache PostgreSQL partagé entre workers (`DJANGO_CACHE=db`), limites réglables |
| CSRF / CORS / cookies | ✅ Endpoints publics anonymes (sans session ni cookie), CORS limité au domaine, cookies `Secure`, `HttpOnly` |
| Uploads | ✅ JPG, PNG ou WebP, 5 Mo max (Django) et 10 Mo max par requête (Nginx). `/media/` servi avec `nosniff` + CSP sandbox |
| Secrets | ✅ Aucun dans Git. Identifiants SMTP uniquement en variables d'environnement |
| `check --deploy` | W005 / W021 (HSTS sous-domaines et preload) : volontaires. W008 : HTTPS imposé par Nginx et non par Django, car les appels internes sont en HTTP |
| Dépendances de développement | 8 alertes modérées (`minimatch`, outillage ESLint, jamais livré au navigateur) |

## 8. Configuration de déploiement (détail dans DEPLOYMENT.md)

| Élément | Fichier |
|---|---|
| Services | `docker-compose.prod.yml` : PostgreSQL 17 (volume persistant), API Gunicorn, site Next.js, Nginx, Certbot |
| Images | `backend/Dockerfile` (+ `docker-entrypoint.sh`), `frontend/Dockerfile` |
| Reverse proxy, HTTPS, HSTS, limites, médias | `deploy/nginx/templates/default.conf.template` |
| Variables | `deploy/.env.production.example`, à copier en `.env.production` (`chmod 600`, ignoré par Git) |
| Sauvegardes | `deploy/backup/backup.sh` (pg_dump + médias, AES-256, rclone vers stockage externe, rotation 14 j) et `restore.sh` |
| Supervision | Sondes de santé sur les 4 services, `/api/health/` (application + base), journaux en rotation, alerte externe recommandée |
| Rollback | Images taguées par version, sauvegarde avant chaque mise à jour, procédure dans DEPLOYMENT.md |

## 9. ⚠️ Actions qui nécessitent votre intervention

| # | Action | Pourquoi | Comment |
|---|---|---|---|
| 1 | **Changer le mot de passe du compte `admin`** (ou créer un compte nominatif et désactiver `admin`) | Mot de passe faible confirmé | `backend\.venv\Scripts\python backend\manage.py changepassword admin` (local). En production : `createsuperuser` sur une base neuve. |
| 2 | **Remplacer le catalogue de démonstration** | Les 12 produits (« Atlas Démo », « Ziz Démo »…), leurs prix et leurs stocks sont **fictifs** | Dans l'admin : vrais produits, vrais prix, vrais stocks, photos dont vous avez les droits. Je n'ai modifié aucun prix. |
| 3 | **Fournir vos vraies coordonnées** | Elles ne sont plus affichées tant qu'elles sont inconnues | Téléphone, e-mail, adresse et horaires dans `NEXT_PUBLIC_SHOP_*`. Adresse des notifications internes dans `SHOP_NOTIFICATION_EMAILS`. |
| 4 | **Mentions légales, CGV, politique de confidentialité** | Obligatoires pour vendre en ligne. Le site collecte des données personnelles (nom, téléphone, adresse) : la loi marocaine 09-08 et la CNDP encadrent ce traitement. | À rédiger ou faire valider par un professionnel. Je peux ensuite créer les pages. |
| 5 | **Choisir et acheter le VPS et le nom de domaine** | Je n'achète rien | Voir le budget indicatif dans DEPLOYMENT.md (à vérifier chez les fournisseurs) |
| 6 | **Compte SMTP** (e-mails de confirmation) | Sans lui, aucun e-mail n'est envoyé (les commandes restent enregistrées) | Identifiants dans `.env.production` uniquement |
| 7 | **Tester sauvegarde et restauration sur le VPS** avant d'ouvrir le site | Scripts jamais exécutés | DEPLOYMENT.md, section 7 |

**Facultatif** : décider du sort des 3 fichiers images inutilisés dans `backend/media/products/2026/10/`, dont l'image de Napoléon. Je ne les ai pas supprimés.

## 10. Ce qui a changé dans le projet (cette phase)

- **Backend** :
  - API `POST /api/orders/` et `POST /api/orders/preview/` ;
  - services de commande (statuts, annulation, encaissement) et historique `OrderEvent` ;
  - admin des commandes ;
  - e-mails (`templates/emails/`) ;
  - django-axes, `TrustedProxyMiddleware`, `/api/health/` ;
  - réglages de production (cache, SMTP, journaux, médias) ;
  - validation des uploads ;
  - 3 migrations, toutes additives et appliquées sans perte à la base de développement.
- **Frontend** :
  - pages `/commande`, `/commande/confirmation` et `/produit-introuvable` ;
  - `proxy.ts` ;
  - bouton « Commander » actif ;
  - coordonnées configurables ;
  - formulaire de devis anonyme (`credentials: "omit"`).
- **Infrastructure** : Dockerfiles, `docker-compose.prod.yml`, Nginx, sauvegardes, `DEPLOYMENT.md`, `.gitattributes` (fins de ligne LF pour les scripts).
- **Données de développement modifiées** : une seule, l'image du produit « Afficheur client VFD » (BUG-015). Aucune suppression.
