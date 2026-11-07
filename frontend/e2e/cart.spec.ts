import { expect, test } from "@playwright/test";

import { CART_KEY, isMobile } from "./helpers";

const PRODUCT = "/produits/caisse-tactile-atlas-duo"; // 8 900,00 MAD
const CHEAP = "/produits/rouleaux-thermiques-8080-lot-de-50";

const summary = (page: import("@playwright/test").Page) =>
  page.getByRole("heading", { name: "Récapitulatif" }).locator("..");

test.describe("Panier", () => {
  test("ajout avec quantité, modification, recalcul et suppression", async ({ page }) => {
    await page.goto(PRODUCT);
    const buyBox = page.locator("main").getByRole("button", { name: "Ajouter au panier" }).locator("../..");
    await buyBox.getByRole("button", { name: "Augmenter la quantité" }).click();
    await buyBox.getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Produit ajouté" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Panier, 2 articles" })).toBeVisible();

    await page.goto("/panier");
    await expect(summary(page)).toContainText("17 800,00 MAD");
    await expect(summary(page)).toContainText("Offerte");

    await page.getByRole("button", { name: "Augmenter la quantité" }).first().click();
    await expect(summary(page)).toContainText("26 700,00 MAD");
    await expect(page.getByRole("link", { name: "Panier, 3 articles" })).toBeVisible();

    await page.getByRole("button", { name: "Diminuer la quantité" }).first().click();
    await page.getByRole("button", { name: "Diminuer la quantité" }).first().click();
    await expect(page.getByRole("button", { name: "Diminuer la quantité" }).first()).toBeDisabled(); // minimum 1
    await expect(summary(page)).toContainText("8 900,00 MAD");

    await page.getByRole("button", { name: /^Retirer .* du panier$/ }).first().click();
    await expect(page.getByText("Votre panier est vide.")).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier", exact: true })).toBeVisible();
  });

  test("livraison gratuite même pour une petite commande, total exact", async ({ page }) => {
    await page.goto(CHEAP);
    const price = (await page.locator("main span.text-3xl").textContent())!; // ex. "390,00 MAD"
    const cents = Number(price.replace(/[^\d,]/g, "").replace(",", ".")) * 100;
    await page.locator("main").getByRole("button", { name: "Ajouter au panier" }).click();
    await page.goto("/panier");
    await expect(summary(page)).toContainText("Offerte");
    await expect(summary(page)).toContainText("Livraison gratuite partout au Maroc.");
    const total = cents / 100;
    const formatted = `${total.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ")} MAD`;
    await expect(summary(page).getByText(formatted)).toHaveCount(2); // sous-total = total TTC
  });

  test("le panier persiste après rechargement et entre les pages", async ({ page }) => {
    await page.goto("/catalogue");
    await page.locator("main article:visible").getByRole("button", { name: /^Ajouter .* au panier$/ }).first().click();
    await page.reload();
    await expect(page.getByRole("link", { name: "Panier, 1 article" })).toBeVisible();
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), CART_KEY);
    expect(stored).toHaveLength(1);
    await page.goto("/contact");
    await expect(page.getByRole("link", { name: "Panier, 1 article" })).toBeVisible();
  });

  test("un prix falsifié dans le navigateur est remplacé par le prix serveur au checkout", async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify([{ slug: "caisse-tactile-atlas-duo", name: "Caisse", price: "1.00", image: null, quantity: 1 }]));
    }, CART_KEY);
    await page.goto("/panier");
    await expect(summary(page)).toContainText("1,00 MAD"); // affichage local seulement
    await page.getByRole("link", { name: "Commander" }).click();
    const recap = page.getByRole("complementary", { name: "Récapitulatif" });
    await expect(recap).toContainText("8 900,00 MAD"); // prix réel, calculé par le serveur
    await expect(recap).not.toContainText(" 1,00 MAD");
  });

  test("barre d'achat fixe (mobile) : apparaît au défilement et ne masque pas le contenu", async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), "barre réservée au mobile");
    await page.goto(PRODUCT);
    const bar = page.locator("div.fixed.inset-x-0.bottom-0:visible");
    await expect(bar).toHaveAttribute("aria-hidden", "true");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(bar).toHaveAttribute("aria-hidden", "false");
    // La barre réserve sa hauteur en bas de page : en défilant jusqu'au bout,
    // le dernier élément du pied de page reste au-dessus d'elle.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const barTop = (await bar.boundingBox())!.y;
    const lastFooterLine = (await page.locator("footer > div").last().boundingBox())!;
    expect(lastFooterLine.y + lastFooterLine.height).toBeLessThanOrEqual(barTop + 1);
    await bar.getByRole("button", { name: /Ajouter/ }).click();
    await expect(page.getByRole("link", { name: "Panier, 1 article" })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(bar).toHaveAttribute("aria-hidden", "true");
  });
});
