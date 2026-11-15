import fs from "node:fs";
import path from "node:path";

import { expect, type Page, test } from "@playwright/test";

import { API, CART_KEY, inTestDatabase } from "./helpers";

const EMAILS = path.resolve(__dirname, "../../backend/sent-emails-e2e");

async function productStock(page: Page, slug: string): Promise<number> {
  return (await (await page.request.get(`${API}/api/products/${slug}/`)).json()).stock;
}

async function fillCheckout(page: Page, email: string) {
  await page.getByLabel(/^Prénom/).fill("Salma");
  await page.getByLabel(/^Nom/).fill("Benani");
  await page.getByLabel(/^Téléphone/).fill("06 12 34 56 78");
  await page.getByLabel(/^E-mail/).fill(email);
  await page.getByLabel(/^Adresse/).fill("12 rue des Orangers");
  await page.getByLabel(/^Ville/).fill("Casablanca");
  await page.getByLabel(/^Code postal/).fill("20250");
  await page.getByLabel(/^Notes de commande/).fill("Livraison après 14 h");
}

const cartWith = (slug: string, quantity: number, price = "100.00") =>
  JSON.stringify([{ slug, name: slug, price, image: null, quantity }]);

test.describe("Commande (paiement à la livraison)", () => {
  test("parcours complet : recherche, fiche, panier, commande, confirmation, PostgreSQL, stock, e-mails", async ({ page }, testInfo) => {
    const email = `commande-${testInfo.project.name}-${Date.now()}@exemple.ma`;

    // 1-3. Ouvrir le site, aller au catalogue, rechercher une caisse.
    await page.goto("/");
    await page.goto("/catalogue?q=caisse");
    await expect(page.locator("main article:visible").first()).toBeVisible();
    const card = page.locator("main article:visible").filter({ hasText: "Caisse compacte Rif 11" });

    // 4. Ouvrir la fiche produit.
    await card.locator("h3 a").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Caisse compacte Rif 11");
    const slug = page.url().split("/produits/")[1];
    const stockBefore = await productStock(page, slug);
    const unitText = (await page.locator("main span.text-3xl").first().textContent())!;
    const unitCents = Math.round(Number(unitText.replace(/[^\d,]/g, "").replace(",", ".")) * 100);

    // 5-6. Ajouter 2 unités, puis passer à 3 dans le panier.
    const buyBox = page.locator("main").getByRole("button", { name: "Ajouter au panier" }).locator("../..");
    await buyBox.getByRole("button", { name: "Augmenter la quantité" }).click();
    await buyBox.getByRole("button", { name: "Ajouter au panier" }).click();
    await page.getByRole("banner").getByRole("link", { name: /^Panier, 2 articles/ }).click();
    await expect(page).toHaveURL("/panier");
    await page.getByRole("button", { name: "Augmenter la quantité" }).filter({ visible: true }).first().click();
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier, 3 articles" })).toBeVisible();

    // 7. Commander : formulaire et récapitulatif calculé par le serveur.
    await page.getByRole("link", { name: "Commander" }).click();
    await expect(page).toHaveURL("/commande");
    await expect(page.getByText("Total à payer à la livraison")).toBeVisible();
    await expect(page.getByRole("radio", { name: /Paiement à la livraison/ })).toBeChecked();
    await fillCheckout(page, email);
    await page.getByRole("button", { name: "Confirmer la commande" }).click();

    // 8. Confirmation avec numéro de commande.
    await expect(page).toHaveURL(/\/commande\/confirmation\?numero=CMD-[0-9A-F]{8}$/);
    const number = new URL(page.url()).searchParams.get("numero")!;
    await expect(page.getByRole("heading", { name: "Merci, votre commande est enregistrée !" })).toBeVisible();
    await expect(page.getByText(number, { exact: true })).toBeVisible();
    await expect(page.getByText("Paiement à la livraison · Non payée")).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier", exact: true })).toBeVisible(); // panier vidé

    // 9. Enregistrement dans PostgreSQL (base de test isolée).
    const row = inTestDatabase(
      `from apps.orders.models import Order; o = Order.objects.get(number="${number}"); i = o.items.get(); ` +
        `print(o.status, o.payment_status, o.payment_method, o.full_name, o.phone, o.shipping_postal_code, o.email, ` +
        `i.quantity, i.unit_price, o.subtotal, o.shipping_cost, o.total, sep="|")`,
    ).split("\n").pop()!;
    const [status, paid, method, name, phone, postal, savedEmail, qty, unit, subtotal, shipping, total] = row.split("|");
    expect([status, paid, method, name, phone, postal, savedEmail, qty]).toEqual([
      "pending", "unpaid", "cod", "Salma Benani", "+212612345678", "20250", email, "3",
    ]);
    expect(Math.round(Number(unit) * 100)).toBe(unitCents);
    expect(Math.round(Number(subtotal) * 100)).toBe(unitCents * 3);
    expect(Number(total)).toBeCloseTo(Number(subtotal) + Number(shipping), 2);

    // 10. Stock décrémenté de 3.
    expect(await productStock(page, slug)).toBe(stockBefore - 3);

    // E-mails écrits localement (aucun envoi réel) : notification à la boutique uniquement,
    // jamais d'e-mail au client (il est rappelé par téléphone).
    const sent = fs.readdirSync(EMAILS).map((f) => fs.readFileSync(path.join(EMAILS, f), "utf-8")).filter((c) => c.includes(number));
    expect(sent.some((c) => c.includes("To: ventes-e2e@exemple.ma"))).toBeTruthy();
    expect(sent.some((c) => c.includes(`To: ${email}`))).toBeFalsy();
  });

  test("champs obligatoires et téléphone non marocain refusés", async ({ page }) => {
    await page.addInitScript(([key, cart]) => localStorage.setItem(key, cart), [CART_KEY, cartWith("accessoire-de-test-e2e-01", 1)]);
    await page.goto("/commande");
    await page.getByRole("button", { name: "Confirmer la commande" }).click();
    for (const label of [/^Prénom/, /^Nom/, /^Téléphone/, /^E-mail/, /^Adresse/, /^Ville/]) {
      await expect(page.getByLabel(label)).toHaveAttribute("aria-invalid", "true");
    }
    await expect(page.getByLabel(/^Prénom/)).toBeFocused();
    await fillCheckout(page, "valide@exemple.ma");
    await page.getByLabel(/^Téléphone/).fill("+33 6 12 34 56 78");
    await page.getByRole("button", { name: "Confirmer la commande" }).click();
    await expect(page.getByText(/Numéro marocain invalide/)).toBeVisible();
    await expect(page).toHaveURL("/commande");
  });

  test("stock insuffisant : confirmation bloquée, rien n'est commandé", async ({ page }) => {
    const before = inTestDatabase("from apps.orders.models import Order; print(Order.objects.count())").split("\n").pop();
    await page.addInitScript(([key, cart]) => localStorage.setItem(key, cart), [CART_KEY, cartWith("accessoire-de-test-e2e-02", 6)]);
    await page.goto("/commande");
    await expect(page.getByText("Stock insuffisant").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirmer la commande" })).toBeDisabled();
    expect(inTestDatabase("from apps.orders.models import Order; print(Order.objects.count())").split("\n").pop()).toBe(before);
  });

  test("rupture survenue pendant la saisie : message 409 et panier conservé", async ({ page }) => {
    const slug = "accessoire-de-test-e2e-03";
    await page.addInitScript(([key, cart]) => localStorage.setItem(key, cart), [CART_KEY, cartWith(slug, 2)]);
    await page.goto("/commande");
    await expect(page.getByText("Total à payer à la livraison")).toBeVisible();
    await fillCheckout(page, "rupture@exemple.ma");
    // Un autre client achète le stock entre-temps.
    inTestDatabase(`from apps.catalog.models import Product; Product.objects.filter(slug="${slug}").update(stock=1)`);
    await page.getByRole("button", { name: "Confirmer la commande" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Stock insuffisant" })).toBeVisible();
    await expect(page).toHaveURL("/commande");
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), CART_KEY);
    expect(stored).toHaveLength(1);
    inTestDatabase(`from apps.catalog.models import Product; Product.objects.filter(slug="${slug}").update(stock=5)`);
  });

  test("double clic sur Confirmer : une seule commande", async ({ page }, testInfo) => {
    const email = `double-${testInfo.project.name}-${Date.now()}@exemple.ma`;
    await page.addInitScript(([key, cart]) => localStorage.setItem(key, cart), [CART_KEY, cartWith("accessoire-de-test-e2e-04", 1)]);
    await page.goto("/commande");
    await expect(page.getByText("Total à payer à la livraison")).toBeVisible();
    await fillCheckout(page, email);
    const button = page.getByRole("button", { name: "Confirmer la commande" });
    await button.dblclick();
    await expect(page).toHaveURL(/\/commande\/confirmation/);
    const count = inTestDatabase(`from apps.orders.models import Order; print(Order.objects.filter(email="${email}").count())`);
    expect(count.split("\n").pop()).toBe("1");
  });

  test("panier vide : pas de formulaire de commande", async ({ page }) => {
    await page.goto("/commande");
    await expect(page.getByText("Votre panier est vide.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirmer la commande" })).toHaveCount(0);
  });

  test("API : un prix envoyé par le navigateur est ignoré", async ({ request }) => {
    const res = await request.post(`${API}/api/orders/`, {
      data: {
        first_name: "Test", last_name: "Prix", email: "prix@exemple.ma", phone: "0612345678",
        shipping_line1: "1 rue", shipping_city: "Rabat", payment_method: "cod",
        idempotency_key: crypto.randomUUID(),
        items: [{ product: "accessoire-de-test-e2e-05", quantity: 1, price: "0.01" }],
        total: "0.01",
      },
    });
    expect(res.status()).toBe(201);
    const order = await res.json();
    expect(order.subtotal).toBe("105.00");
    expect(order.shipping_cost).toBe("0.00"); // livraison gratuite
    expect(order.total).toBe("105.00");
    expect(order.payment_status).toBe("unpaid");
  });
});
