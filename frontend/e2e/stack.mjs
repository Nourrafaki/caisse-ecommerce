/**
 * Démarre la pile isolée des tests de bout en bout :
 *   node e2e/stack.mjs backend   → Django sur 127.0.0.1:8001, base PostgreSQL "caisse_e2e"
 *   node e2e/stack.mjs frontend  → build Next.js dans .next-e2e puis serveur sur :3100
 * Aucune donnée de la base de développement "caisse" n'est lue ni modifiée.
 */
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");
const backend = path.resolve(frontend, "../backend");
const python = path.join(backend, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

const E2E = {
  apiPort: 8001,
  webPort: 3100,
  database: "caisse_e2e",
};

const backendEnv = {
  ...process.env,
  POSTGRES_DB: E2E.database,
  POSTGRES_HOST: "127.0.0.1",
  DJANGO_DEBUG: "True", // sert les images de démonstration
  DJANGO_MEDIA_ROOT: path.join(backend, "media-e2e"),
  CORS_ALLOWED_ORIGINS: `http://localhost:${E2E.webPort}`,
  // E-mails écrits dans des fichiers : aucun envoi réel pendant les tests.
  DJANGO_EMAIL_BACKEND: "django.core.mail.backends.filebased.EmailBackend",
  DJANGO_EMAIL_FILE_PATH: path.join(backend, "sent-emails-e2e"),
  SHOP_NOTIFICATION_EMAILS: "ventes-e2e@exemple.ma",
  SITE_URL: `http://localhost:${E2E.webPort}`,
  THROTTLE_ORDERS: "500/hour",
  THROTTLE_QUOTES: "100/hour",
  PYTHONIOENCODING: "utf-8",
};

const frontendEnv = {
  ...process.env,
  NEXT_DIST_DIR: ".next-e2e",
  API_URL: `http://127.0.0.1:${E2E.apiPort}`,
  NEXT_PUBLIC_API_URL: `http://localhost:${E2E.apiPort}`,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${E2E.webPort}`,
  NEXT_TELEMETRY_DISABLED: "1",
  // Coordonnées de TEST, uniquement pour vérifier leur affichage dans la pile E2E.
  NEXT_PUBLIC_SHOP_PHONE: "+212 5 22 00 00 01",
  NEXT_PUBLIC_SHOP_EMAIL: "test-e2e@exemple.ma",
  NEXT_PUBLIC_SHOP_ADDRESS: "Adresse de test E2E",
  NEXT_PUBLIC_SHOP_HOURS: "Horaires de test",
};

// Produits supplémentaires (base de test uniquement) pour tester la pagination à 12 par page.
const EXTRA_PRODUCTS = `
from decimal import Decimal
from apps.catalog.models import Category, Product
from apps.inventory.models import StockMovement
from apps.inventory.services import adjust_stock
category = Category.objects.get(slug="accessoires-et-consommables")
for i in range(1, 11):
    product, created = Product.objects.update_or_create(
        sku=f"E2E-{i:02d}",
        defaults={"category": category, "name": f"Accessoire de test E2E {i:02d}", "price": Decimal("100.00") + i},
    )
    if created:
        adjust_stock(product.pk, 5, StockMovement.Reason.RESTOCK, "e2e")
# Stocks remis à des valeurs connues à chaque lancement (base de test uniquement) :
# produits de démonstration en stock à 50, accessoires E2E à 5, ruptures conservées.
Product.objects.filter(stock__gt=0).exclude(sku__startswith="E2E-").update(stock=50)
Product.objects.filter(sku__startswith="E2E-").update(stock=5)
`;

function run(cmd, args, options) {
  const result = spawnSync(cmd, args, { stdio: "inherit", ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const target = process.argv[2];
if (target === "backend") {
  const manage = (...args) => run(python, ["manage.py", ...args], { cwd: backend, env: backendEnv });
  manage("migrate", "--noinput");
  manage("seed_demo");
  manage("shell", "-c", EXTRA_PRODUCTS);
  spawn(python, ["manage.py", "runserver", `127.0.0.1:${E2E.apiPort}`, "--noreload"], {
    cwd: backend,
    env: backendEnv,
    stdio: "inherit",
  }).on("exit", (code) => process.exit(code ?? 0));
} else if (target === "frontend") {
  const next = path.join(frontend, "node_modules/next/dist/bin/next");
  if (!process.argv.includes("--no-build")) run(process.execPath, [next, "build"], { cwd: frontend, env: frontendEnv });
  spawn(process.execPath, [next, "start", "-p", String(E2E.webPort)], { cwd: frontend, env: frontendEnv, stdio: "inherit" }).on(
    "exit",
    (code) => process.exit(code ?? 0),
  );
} else if (target) {
  console.error(`Cible inconnue : ${target} (backend | frontend)`);
  process.exit(1);
}

