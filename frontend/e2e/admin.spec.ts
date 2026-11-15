import { randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { expect, type Page, test } from "@playwright/test";

import { API, inTestDatabase, trackPageErrors } from "./helpers";

/**
 * Administration (base de test isolée "caisse_e2e", API sur le port 8001) :
 * connexion, tableau de bord, produits, stock, commandes, devis.
 * Compte administrateur temporaire, créé puis supprimé par ces tests ; mot de passe aléatoire.
 */
const ADMIN = `${API}/admin`;
const EMAILS = path.resolve(__dirname, "../../backend/sent-emails-e2e");
const MEDIA = path.resolve(__dirname, "../../backend/media-e2e/products/2026/11");
const RUN = Date.now().toString(36).toUpperCase();
const USERNAME = `admin-e2e-${RUN.toLowerCase()}`;
const PASSWORD = randomBytes(18).toString("base64url");
const SKU = `ADM-${RUN}`;

const py = (code: string) => inTestDatabase(code).split("\n").pop()!;

/** Connexion rapide : session ouverte directement en base (le formulaire est testé à part). */
async function login(page: Page) {
  const session = py(
    `from django.contrib.auth import SESSION_KEY, BACKEND_SESSION_KEY, HASH_SESSION_KEY; ` +
      `from django.contrib.sessions.backends.db import SessionStore; from apps.accounts.models import User; ` +
      `u = User.objects.get(username="${USERNAME}"); s = SessionStore(); s[SESSION_KEY] = str(u.pk); ` +
      `s[BACKEND_SESSION_KEY] = "django.contrib.auth.backends.ModelBackend"; s[HASH_SESSION_KEY] = u.get_session_auth_hash(); ` +
      `s.create(); print(s.session_key)`,
  );
  await page.context().addCookies([{ name: "sessionid", value: session, domain: "127.0.0.1", path: "/" }]);
}

const stockOf = (sku: string) => Number(py(`from apps.catalog.models import Product; print(Product.objects.get(sku="${sku}").stock)`));
const success = (page: Page) => page.locator("ul.messagelist li.success");

/** Commande passée sur le site (API publique), renvoie son numéro. */
async function placeOrder(page: Page, slug: string, quantity: number) {
  const res = await page.request.post(`${API}/api/orders/`, {
    data: {
      first_name: "Admin", last_name: "Test", email: "admin-test@exemple.ma", phone: "0612345678",
      shipping_line1: "1 rue des Tests", shipping_city: "Fès", payment_method: "cod",
      idempotency_key: randomUUID(), items: [{ product: slug, quantity }],
    },
  });
  expect(res.status()).toBe(201);
  return (await res.json()).number as string;
}

test.describe("Administration", () => {
  // L'admin est la même sur tous les écrans : une seule passe, sur ordinateur.
  test.skip(({ isMobile }) => isMobile, "Admin testée une fois (desktop)");

  let slug = "";

  test.beforeAll(() => {
    inTestDatabase(
      `from apps.accounts.models import User; ` +
        `User.objects.create_superuser("${USERNAME}", "${USERNAME}@exemple.test", "${PASSWORD}")`,
    );
    // Produit dédié aux tests de commande (stock 10, seuil 3).
    slug = py(
      `from decimal import Decimal; from apps.catalog.models import Category, Product; ` +
        `p = Product.objects.create(category=Category.objects.get(slug="accessoires-et-consommables"), ` +
        `name="Produit admin ${RUN}", sku="${SKU}-CMD", price=Decimal("250.00"), stock=10, low_stock_threshold=3); print(p.slug)`,
    );
  });

  test.afterAll(() => {
    inTestDatabase(
      `from apps.accounts.models import User; from apps.catalog.models import Product; from apps.orders.models import OrderItem; ` +
        `OrderItem.objects.filter(product__sku__startswith="${SKU}").update(product=None); ` +
        `Product.objects.filter(sku__startswith="${SKU}").delete(); User.objects.filter(username="${USERNAME}").delete()`,
    );
  });

  test("connexion : mauvais mot de passe refusé, bon mot de passe accepté", async ({ page }) => {
    await page.goto(`${ADMIN}/login/`);
    await page.locator("#id_username").fill(USERNAME);
    await page.locator("#id_password").fill("mauvais-mot-de-passe");
    await page.locator("input[type=submit]").click();
    await expect(page.locator(".errornote")).toBeVisible();

    await page.locator("#id_password").fill(PASSWORD);
    await page.locator("input[type=submit]").click();
    await expect(page).toHaveURL(`${ADMIN}/`);
    await expect(page.getByText("Commandes à confirmer")).toBeVisible();
  });

  test("tableau de bord : chiffres, raccourcis et liens filtrés", async ({ page }) => {
    const errors = trackPageErrors(page);
    await login(page);
    await page.goto(`${ADMIN}/`);
    for (const label of ["Commandes à confirmer", "À préparer et expédier", "Paiements à encaisser",
      "Nouvelles demandes de devis", "Produits en rupture", "Stock faible", "Encaissé ce mois-ci"]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "À réapprovisionner" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dernières commandes" })).toBeVisible();

    const outCount = Number(py(`from apps.catalog.models import Product; print(Product.objects.filter(stock=0).count())`));
    await page.getByRole("link", { name: /Produits en rupture/ }).click();
    await expect(page).toHaveURL(/stock_level=out/);
    await expect(page.locator("#result_list tbody tr")).toHaveCount(outCount);
    expect(errors).toEqual([]);
  });

  test("produit : création avec photo, stock initial tracé, visible sur le site", async ({ page }) => {
    await login(page);
    await page.goto(`${ADMIN}/catalog/product/add/`);
    await page.locator("#id_name").fill(`Caisse test admin ${RUN}`);
    await page.locator("#id_sku").fill(`${SKU}-NEW`);
    await page.locator("#id_category").selectOption({ label: "Caisses enregistreuses tactiles" });
    await page.locator("#id_price").fill("4500");
    await page.locator("#id_stock").fill("7");
    await page.locator("#id_low_stock_threshold").fill("2");
    await page.locator("#id_images-0-image").setInputFiles(path.join(MEDIA, "caisse-compacte-rif-11.png"));
    await page.locator("input[name=_save]").click();
    await expect(success(page)).toContainText("ajouté");

    const [stock, movement] = py(
      `from apps.catalog.models import Product; p = Product.objects.get(sku="${SKU}-NEW"); m = p.stock_movements.get(); ` +
        `print(p.stock, f"{m.quantity}|{m.reference}|{m.created_by.username}", sep=";")`,
    ).split(";");
    expect(stock).toBe("7");
    expect(movement).toBe(`7|Stock initial|${USERNAME}`);

    const newSlug = py(`from apps.catalog.models import Product; print(Product.objects.get(sku="${SKU}-NEW").slug)`);
    const product = await (await page.request.get(`${API}/api/products/${newSlug}/`)).json();
    expect(product.price).toBe("4500.00");
    expect(product.images).toHaveLength(1);
  });

  test("produit : enregistrement avec caractéristiques vides (régression erreur 500)", async ({ page }) => {
    await login(page);
    const id = py(`from apps.catalog.models import Product; print(Product.objects.get(sku="${SKU}-CMD").pk)`);
    await page.goto(`${ADMIN}/catalog/product/${id}/change/`);
    await page.locator("#id_specifications").fill("");
    await page.locator("#id_price").fill("260");
    await page.locator("input[name=_save]").click();
    await expect(success(page)).toBeVisible();
    expect(py(`from apps.catalog.models import Product; p = Product.objects.get(sku="${SKU}-CMD"); print(p.price, p.specifications)`)).toBe("260.00 {}");
    // Remise au prix initial pour les tests de commande.
    inTestDatabase(`from apps.catalog.models import Product; Product.objects.filter(sku="${SKU}-CMD").update(price=250)`);
  });

  test("stock : réception, sortie, inventaire, refus, alerte e-mail et export", async ({ page }) => {
    await login(page);
    const id = py(`from apps.catalog.models import Product; print(Product.objects.get(sku="${SKU}-CMD").pk)`);
    const before = stockOf(`${SKU}-CMD`);
    await page.goto(`${ADMIN}/catalog/product/?q=${SKU}-CMD`);
    await page.locator("#result_list").getByRole("link", { name: "Ajuster" }).click();
    await expect(page).toHaveURL(`${ADMIN}/catalog/product/${id}/stock/`);

    // Réception de marchandise (+5).
    await page.getByLabel(/Réception de marchandise/).check();
    await page.locator("#id_quantity").fill("5");
    await page.locator("#id_note").fill("BL test");
    await page.locator("input[name=_continue]").click();
    await expect(success(page)).toContainText(`nouveau stock = ${before + 5}`);

    // Sortie supérieure au stock : refusée, rien ne change.
    await page.getByLabel(/Sortie : casse/).check();
    await page.locator("#id_quantity").fill("999");
    await page.locator("input[name=_continue]").click();
    await expect(page.locator(".errorlist")).toContainText("Impossible");
    expect(stockOf(`${SKU}-CMD`)).toBe(before + 5);

    // Inventaire : stock compté = 3, au niveau du seuil → alerte e-mail à la boutique.
    const emailsBefore = fs.readdirSync(EMAILS).length;
    await page.getByLabel(/Inventaire/).check();
    await page.locator("#id_quantity").fill("3");
    await page.locator("input[name=_continue]").click();
    await expect(success(page)).toContainText("stock = 3");
    expect(stockOf(`${SKU}-CMD`)).toBe(3);
    await expect.poll(() => fs.readdirSync(EMAILS).length).toBeGreaterThan(emailsBefore);
    const alert = fs.readdirSync(EMAILS).map((f) => fs.readFileSync(path.join(EMAILS, f), "utf-8"))
      // L'objet est encodé (accents) : on vérifie le corps du message.
      .find((c) => c.includes(`Alerte de stock : Produit admin ${RUN}`) && c.includes("To: ventes-e2e@exemple.ma"));
    expect(alert).toBeDefined();

    // Historique visible, puis remise à 10 pour les tests de commande.
    await expect(page.locator(".lc-history")).toContainText("BL test");
    await page.getByLabel(/Réception de marchandise/).check();
    await page.locator("#id_quantity").fill("7");
    await page.locator("input[type=submit].default").click();
    await expect(page).toHaveURL(`${ADMIN}/catalog/product/`);
    expect(stockOf(`${SKU}-CMD`)).toBe(10);

    // Export de l'inventaire (fichier CSV pour Excel).
    await page.goto(`${ADMIN}/catalog/product/?q=${SKU}-CMD`);
    await page.locator("#result_list tbody input[type=checkbox]").first().check();
    await page.locator("select[name=action]").selectOption("export_inventory");
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("button[name=index]").click()]);
    expect(download.suggestedFilename()).toBe("inventaire-leader-caisse.csv");
    const csv = fs.readFileSync(await download.path(), "utf-8");
    expect(csv).toContain(`${SKU}-CMD;Produit admin ${RUN};`);
  });

  test("commande : cycle complet avec les boutons, jusqu'au paiement encaissé", async ({ page }) => {
    await login(page);
    const number = await placeOrder(page, slug, 2);
    expect(stockOf(`${SKU}-CMD`)).toBe(8);

    await page.goto(`${ADMIN}/orders/order/?q=${number}`);
    await page.getByRole("link", { name: number }).click();
    await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/212612345678");
    await expect(page.getByRole("button", { name: "Marquer expédiée" })).toHaveCount(0); // étape pas encore permise

    for (const [button, status] of [
      ["Confirmer la commande", "Confirmée"], ["Passer en préparation", "En préparation"],
      ["Marquer expédiée", "Expédiée"], ["Marquer livrée", "Livrée"],
    ]) {
      await page.getByRole("button", { name: button }).click();
      await expect(success(page)).toContainText(`statut passé à « ${status} »`);
    }
    await page.getByRole("button", { name: "Paiement encaissé" }).click();
    await expect(success(page)).toContainText("paiement enregistré");
    await expect(page.getByRole("button", { name: "Annuler la commande" })).toHaveCount(0);

    expect(py(`from apps.orders.models import Order; o = Order.objects.get(number="${number}"); print(o.status, o.payment_status, o.events.count())`))
      .toBe("delivered paid 6");
    expect(stockOf(`${SKU}-CMD`)).toBe(8); // une commande livrée ne rend pas le stock
  });

  test("commande : annulation avec confirmation, stock remis en vente une seule fois", async ({ page }) => {
    await login(page);
    const before = stockOf(`${SKU}-CMD`);
    const number = await placeOrder(page, slug, 3);
    expect(stockOf(`${SKU}-CMD`)).toBe(before - 3);

    await page.goto(`${ADMIN}/orders/order/?q=${number}`);
    await page.getByRole("link", { name: number }).click();
    // 1er essai : l'utilisateur répond « Annuler » à la confirmation → rien ne change.
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.getByRole("button", { name: "Annuler la commande" }).click();
    expect(py(`from apps.orders.models import Order; print(Order.objects.get(number="${number}").status)`)).toBe("pending");
    // 2e essai : confirmé.
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Annuler la commande" }).click();
    await expect(success(page)).toContainText("Annulée");
    expect(stockOf(`${SKU}-CMD`)).toBe(before);

    // Rejouer l'annulation (double envoi) est refusé et ne rend pas le stock deux fois.
    const id = py(`from apps.orders.models import Order; print(Order.objects.get(number="${number}").pk)`);
    await page.evaluate(async (url) => {
      const token = document.querySelector<HTMLInputElement>("input[name=csrfmiddlewaretoken]")?.value ?? "";
      await fetch(url, { method: "POST", body: new URLSearchParams({ csrfmiddlewaretoken: token }) });
    }, `/admin/orders/order/${id}/statut/cancelled/`);
    expect(stockOf(`${SKU}-CMD`)).toBe(before);
  });

  test("devis : changement de statut depuis la liste", async ({ page }) => {
    await login(page);
    const id = py(
      `from apps.quotes.models import QuoteRequest; q = QuoteRequest.objects.create(full_name="Devis admin ${RUN}", ` +
        `email="devis@exemple.ma", phone="+212600000000", city="Rabat", message="Test admin"); print(q.pk)`,
    );
    await page.goto(`${ADMIN}/quotes/quoterequest/?q=Devis admin ${RUN}`);
    await page.locator(`select[name="form-0-status"]`).selectOption("in_progress");
    await page.locator("input[name=_save]").click();
    await expect(success(page)).toBeVisible();
    expect(py(`from apps.quotes.models import QuoteRequest; print(QuoteRequest.objects.get(pk=${id}).status)`)).toBe("in_progress");
    inTestDatabase(`from apps.quotes.models import QuoteRequest; QuoteRequest.objects.filter(pk=${id}).delete()`);
  });

  test("historique du stock : lecture seule, filtré par produit", async ({ page }) => {
    await login(page);
    const id = py(`from apps.catalog.models import Product; print(Product.objects.get(sku="${SKU}-CMD").pk)`);
    await page.goto(`${ADMIN}/inventory/stockmovement/?product__id__exact=${id}`);
    await expect(page.locator("#result_list tbody tr").first()).toBeVisible();
    await expect(page.locator("#result_list")).toContainText("Réapprovisionnement");
    await expect(page.locator("#result_list")).toContainText("Annulation de commande");
    expect((await page.request.get(`${ADMIN}/inventory/stockmovement/add/`)).status()).toBe(403);
  });
});
