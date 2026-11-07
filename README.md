# Leader Caisse — E-commerce de matériel POS (Maroc)

Boutique en ligne de caisses enregistreuses et de matériel d'encaissement : caisses tactiles, terminaux POS, imprimantes thermiques, lecteurs de codes-barres, tiroirs-caisses et accessoires. Le site est en français et les prix sont en dirhams (MAD).

| Couche          | Technologies                                                   |
| --------------- | -------------------------------------------------------------- |
| Backend         | Python 3.14, Django 5.2 LTS, Django REST Framework, django-filter |
| Base de données | PostgreSQL 17 (Docker)                                         |
| Frontend        | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4 |

## Structure

```
caisse-ecommerce/
├── docker-compose.yml      PostgreSQL
├── .env.example            Modèle de configuration (copier en .env)
├── backend/
│   ├── config/             settings, urls
│   └── apps/
│       ├── accounts/       User personnalisé, Address
│       ├── catalog/        Category, Product, ProductImage, API, commande seed_demo
│       ├── inventory/      StockMovement + service adjust_stock (verrou SELECT FOR UPDATE)
│       ├── cart/           Cart, CartItem
│       ├── orders/         Order, OrderItem (prix historique) + service transactionnel
│       └── quotes/         QuoteRequest + API POST
└── frontend/
    └── src/
        ├── app/            pages : / , /catalogue, /produits/[slug], /panier, /devis, /contact
        ├── components/     composants réutilisables (ProductCard, Price, QuoteForm…)
        └── lib/            client API, types, formatage MAD
```

## Prérequis

Python 3.12 ou plus récent, Node.js 20 ou plus récent, Docker Desktop (démarré) et Git.

## Première installation

```powershell
# 1. Configuration
copy .env.example .env                       # puis changer DJANGO_SECRET_KEY et POSTGRES_PASSWORD
copy frontend\.env.example frontend\.env.local

# 2. Base de données
docker compose up -d --wait

# 3. Backend
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_demo         # données de démonstration
.venv\Scripts\python manage.py createsuperuser   # compte admin
cd ..

# 4. Frontend
cd frontend
npm install
cd ..
```

## Démarrage au quotidien (3 terminaux)

```powershell
docker compose up -d --wait                                        # PostgreSQL
backend\.venv\Scripts\python backend\manage.py runserver 127.0.0.1:8000
cd frontend; npm run dev
```

| Service | URL                          |
| ------- | ---------------------------- |
| Site    | http://localhost:3000        |
| API     | http://localhost:8000/api/   |
| Admin   | http://localhost:8000/admin/ |

## API

| Méthode | URL                       | Description                                                          |
| ------- | ------------------------- | -------------------------------------------------------------------- |
| GET     | `/api/products/`          | Liste paginée (12 par page). Paramètres : `search`, `category`, `brand`, `min_price`, `max_price`, `in_stock`, `is_featured`, `ordering` (`price`, `-price`, `-created_at`, `name`) |
| GET     | `/api/products/{slug}/`   | Fiche produit (caractéristiques, images, stock)                     |
| GET     | `/api/categories/`        | Catégories actives et leur nombre de produits                       |
| POST    | `/api/quotes/`            | Demande de devis, sans compte (limitée à 10 par heure et par IP, avec champ piège anti-spam) |

## Tests et qualité

```powershell
# Backend : pytest (base PostgreSQL de test créée puis supprimée automatiquement)
cd backend; .venv\Scripts\python -m pytest
.venv\Scripts\python -m pytest --cov=apps --cov=config      # avec couverture

# Frontend
cd frontend
npm run lint; npm run typecheck
npm test                 # tests unitaires (Vitest)
npm run test:e2e         # Playwright : démarre seul une pile isolée (base caisse_e2e, ports 8001/3100)
```

Avant le premier `test:e2e` : `docker exec caisse-postgres createdb -U caisse caisse_e2e`.
Le rapport QA complet est dans `qa-reports/QA_REPORT.md`.

## Points importants

- **PostgreSQL utilise le port 5433.** Le port 5432 est déjà pris par un PostgreSQL installé sur ce PC.
- **Utiliser `127.0.0.1` plutôt que `localhost` côté serveur.** Sous Windows, `localhost` tente d'abord IPv6, ce qui bloquait la connexion.
- **Prix.** Ils sont stockés en `Decimal` et transmis en chaîne (`"6900.00"`) pour ne perdre aucune précision. Une commande copie le nom, le SKU et le prix de chaque produit dans `OrderItem`.
- **Stock.** Il ne se modifie que par `inventory.services.adjust_stock`, qui verrouille la ligne et journalise chaque mouvement. Si un seul article manque, la création de commande est entièrement annulée.
- **Panier.** Il est stocké pour l'instant dans le navigateur (localStorage). Le bouton « Commander » sera activé quand l'API de commande sera branchée.
- **Données de démonstration.** Les produits, marques, prix et coordonnées sont **fictifs** et doivent être remplacés avant la mise en ligne (voir `frontend/src/lib/site.ts`).
- **Secrets.** Ils se trouvent uniquement dans `.env` et `frontend/.env.local`, que Git ignore.
