# Rapport de performance — Leader Caisse

> **Mise à jour du 7 novembre 2026 (phase de finalisation)** : **Lighthouse n'a pas été relancé** dans cette phase. Les scores ci-dessous sont ceux de la campagne précédente, et les pages `/commande` et `/commande/confirmation` n'ont pas encore été mesurées.
>
> Changements susceptibles d'influencer les mesures :
> - **Fiches produit** : `proxy.ts` ajoute une requête HEAD vers l'API, avec un cache de 60 s. Le coût attendu est faible, mais il n'est pas mesuré.
> - **Production** : l'optimiseur d'images Next.js y sera actif (API sur un domaine public), ce qui devrait améliorer le LCP mobile mesuré en local (2,9 à 3,4 s). À mesurer en préproduction.

Lighthouse 13.6 (Chrome sans interface) sur le **build de production** (`next build` + `next start`, pile isolée `localhost:3100`). Les mesures sont locales, sans latence réseau réelle. Les rapports complets sont dans `lighthouse/*.report.html`.

- Mobile : profil Lighthouse par défaut (Moto G Power, réseau 4G lent simulé, processeur ralenti ×4).
- Desktop : `--preset=desktop`.

## Scores

| Page | Format | Performance | Accessibilité | Bonnes pratiques | SEO |
|---|---|---|---|---|---|
| Accueil | Mobile | **88** | 100 | 100 | 100 |
| Accueil | Desktop | 99 | 100 | 100 | 100 |
| Catalogue | Mobile | 91 | 99 → 100 * | 100 | 100 |
| Catalogue | Desktop | 100 | 100 | 100 | 100 |
| Fiche produit | Mobile | 95 | 100 | 100 | 100 |
| Fiche produit | Desktop | 100 | 100 | 100 | 100 |
| Demande de devis | Mobile | 100 | 100 | 100 | 100 |
| Demande de devis | Desktop | 100 | 100 | 100 | 100 |

\* Le 99 venait de l'ordre des titres (BUG-010), corrigé après la mesure. L'audit axe-core suivant a été refait sur la version corrigée : 0 violation. **Lighthouse n'a pas été relancé après les corrections BUG-010 et BUG-011** : les scores ci-dessus sont ceux mesurés avant ces deux corrections.

**Objectifs (90+)** : atteints sur 31 des 32 mesures. Seule exception : la performance de l'accueil mobile (88).

## Web Vitals mesurés

| Page | Format | LCP | CLS | TBT | FCP | Speed Index |
|---|---|---|---|---|---|---|
| Accueil | Mobile | 3,3 s | 0 | 220 ms | 1,0 s | 1,0 s |
| Accueil | Desktop | 0,9 s | 0 | 0 ms | 0,3 s | 0,4 s |
| Catalogue | Mobile | 3,4 s | 0 | 90 ms | 0,9 s | 0,9 s |
| Catalogue | Desktop | 0,8 s | 0 | 0 ms | 0,3 s | 0,3 s |
| Produit | Mobile | 2,9 s | 0 | 80 ms | 0,8 s | 0,8 s |
| Produit | Desktop | 0,6 s | 0 | 0 ms | 0,2 s | 0,3 s |
| Devis | Mobile | 0,8 s | 0 | 70 ms | 0,8 s | 0,8 s |
| Devis | Desktop | 0,2 s | 0 | 0 ms | 0,2 s | 0,3 s |

- **CLS = 0 partout** : aucun décalage de mise en page, grâce aux images aux dimensions réservées et aux squelettes de chargement.
- **INP** : non mesurable par Lighthouse en navigation simulée, car il faut de vraies interactions. Le TBT, son meilleur indicateur en laboratoire, reste à 220 ms au maximum.
- **LCP mobile 2,9–3,4 s** au-dessus de l'objectif « bon » de 2,5 s, sur l'accueil, le catalogue et la fiche produit.

## Analyse

### Images (principal levier)
- Lighthouse estime **188 Ko d'économie** sur l'accueil (ex. logo de 512 px affiché en 40 px dans le pied de page).
- **Cause** : en local, `next.config.ts` met `images.unoptimized = true` dès que l'API est sur `localhost`, parce que l'optimiseur Next refuse les adresses locales (protection SSRF). En production, avec une API sur un vrai domaine, l'optimiseur sera actif : redimensionnement et format WebP/AVIF. **Le LCP mobile devrait donc baisser en production, mais ce n'est pas mesuré.**
- **Correction appliquée** (BUG-011) : `fetchPriority="high"` sur la première photo du diaporama, qui est l'élément LCP.

### JavaScript
- 26 Ko de JavaScript inutilisé et 14 Ko de polyfills anciens (`Array.prototype.at`, `flat`…) dans le bundle du framework Next.js. Ils ne viennent pas du code du site.
- TBT faible : 0 ms en desktop, 70 à 220 ms en mobile.

### CSS
- Une feuille CSS de 9,8 Ko bloque le rendu, avec 80 ms d'économie estimée. C'est la feuille Tailwind générée, déjà minimale. Aucune action recommandée.

### Requêtes API et SQL
- Pages catalogue et produit servies depuis le cache Next (`"use cache"`, durée « minutes ») : l'API n'est pas appelée à chaque visite.
- **Pas de problème N+1**, vérifié par des tests automatisés : liste produits en ≤ 3 requêtes SQL quel que soit le nombre de produits, catégories en 1 requête, détail produit en ≤ 2 requêtes.
- Index existant sur `(is_active, is_featured)`, et sur les slugs uniques des produits et des catégories.

### Chargement initial
- Accueil, contact et panier sont pré-rendus statiquement. Catalogue, devis et fiche produit sont en pré-rendu partiel (PPR) : la coquille est servie immédiatement, puis le contenu est diffusé en streaming.
- FCP ≤ 1,0 s sur tous les profils.

## Recommandations

1. **Mesurer à nouveau en préproduction**, avec l'API sur un vrai domaine et l'optimiseur d'images actif. C'est le seul moyen de confirmer le LCP mobile.
2. Remplacer les photos PNG/JPEG de 2 Mo d'origine par des versions WebP (les copies web actuelles font environ 200 Ko).
3. Utiliser un CDN (ou le cache nginx) pour `/_next/static` et `/media`.
4. Ne pas lancer de test de charge sur un service partagé. Tester la charge sur le VPS de préproduction (ex. `k6`, quelques dizaines d'utilisateurs simultanés).
