import { expect, type Page, test } from "@playwright/test";

import { apiCount, cardPrices, isMobile } from "./helpers";

/** Ouvre le panneau de filtres sur mobile ; sur desktop les filtres sont déjà visibles. */
async function filters(page: Page, mobile: boolean) {
  if (!mobile) return page.locator("aside");
  await page.getByRole("button", { name: /Filtres/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filtres" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test.describe("Catalogue", () => {
  test("affiche les produits publiés (12 par page)", async ({ page }) => {
    const total = await apiCount(page);
    expect(total).toBeGreaterThan(12); // la base de test contient des produits supplémentaires
    await page.goto("/catalogue");
    await expect(page.locator("main article:visible")).toHaveCount(12);
    await expect(page.locator("main").getByText(`${total} produits`, { exact: true })).toBeAttached();
  });

  test("pagination : la page 2 affiche la suite", async ({ page }) => {
    const total = await apiCount(page);
    await page.goto("/catalogue");
    const pagination = page.getByRole("navigation", { name: "Pagination" });
    await pagination.getByRole("link", { name: "2", exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator("main article:visible")).toHaveCount(total - 12);
    await expect(pagination.getByRole("link", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
  });

  test("filtre par catégorie", async ({ page }, testInfo) => {
    const expected = await apiCount(page, "category=terminaux-pos");
    await page.goto("/catalogue");
    const panel = await filters(page, isMobile(testInfo));
    await panel.getByRole("link", { name: /Terminaux POS/ }).click();
    await expect(page).toHaveURL(/categorie=terminaux-pos/);
    await expect(page.locator("main article:visible")).toHaveCount(expected);
    for (const label of await page.locator("main article p.uppercase").allTextContents()) expect(label).toBe("Terminaux POS");
  });

  test("filtre par prix et disponibilité", async ({ page }, testInfo) => {
    const expected = await apiCount(page, "min_price=1000&max_price=10000&in_stock=true");
    await page.goto("/catalogue");
    const panel = await filters(page, isMobile(testInfo));
    await panel.getByLabel("Prix minimum en MAD").fill("1000");
    await panel.getByLabel("Prix maximum en MAD").fill("10000");
    await panel.getByLabel("En stock uniquement").check();
    await panel.getByRole("button", { name: "Appliquer" }).click();
    await expect(page).toHaveURL(/prix_min=1000/);
    await expect(page.locator("main article:visible")).toHaveCount(expected);
    for (const cents of await cardPrices(page)) expect(cents).toBeGreaterThanOrEqual(100_000);
    await expect(page.locator("main article:visible").getByText("Sur commande")).toHaveCount(0);
  });

  test("recherche", async ({ page }) => {
    const expected = await apiCount(page, "search=caisse");
    await page.goto("/catalogue");
    await page.getByLabel("Rechercher un produit").last().fill("caisse");
    await page.getByRole("button", { name: "Rechercher", exact: true }).click();
    await expect(page).toHaveURL(/q=caisse/);
    await expect(page.locator("main article:visible")).toHaveCount(expected);
  });

  test("recherche sans résultat : message et réinitialisation", async ({ page }) => {
    await page.goto("/catalogue?q=zzzz-introuvable");
    await expect(page.getByText("Aucun produit ne correspond à votre recherche.").filter({ visible: true })).toBeVisible();
    await page.getByRole("link", { name: "Réinitialiser les filtres" }).filter({ visible: true }).click();
    await expect(page).toHaveURL("/catalogue");
  });

  test("tri par prix croissant puis décroissant", async ({ page }) => {
    await page.goto("/catalogue");
    await page.getByLabel("Trier par").selectOption("prix-croissant");
    await expect(page).toHaveURL(/tri=prix-croissant/);
    const ascending = await cardPrices(page);
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));

    await page.getByLabel("Trier par").selectOption("prix-decroissant");
    await expect(page).toHaveURL(/tri=prix-decroissant/);
    const descending = await cardPrices(page);
    expect(descending).toEqual([...descending].sort((a, b) => b - a));
  });

  test("paramètres d'URL invalides : pas d'erreur serveur", async ({ page }) => {
    for (const query of ["prix_min=abc", "page=999", "page=-3", "tri=inconnu", "categorie=%27%20OR%201%3D1"]) {
      const res = await page.goto(`/catalogue?${query}`);
      expect(res?.status(), query).toBe(200);
      await expect(page.getByRole("heading", { name: "Catalogue", level: 1 })).toBeVisible();
    }
  });

  test("fiche produit : informations, caractéristiques et données structurées", async ({ page }) => {
    await page.goto("/catalogue");
    const first = page.locator("main article:visible").first();
    const name = (await first.locator("h3").textContent())!.trim();
    await first.locator("h3 a").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(page.getByText(/MAD$/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Caractéristiques techniques" })).toBeVisible();
    const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(jsonLd).toMatchObject({ "@type": "Product", name, offers: { priceCurrency: "MAD" } });
  });

  test("produit indisponible : pas d'achat, devis proposé", async ({ page }) => {
    await page.goto("/produits/afficheur-client-vfd");
    await expect(page.getByText("Sur commande").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajouter au panier" })).toHaveCount(0);
    await page.getByRole("link", { name: "Demander un devis pour ce produit" }).click();
    await expect(page).toHaveURL("/devis?produit=afficheur-client-vfd");
    await expect(page.getByText("Produit concerné")).toContainText("Afficheur client VFD");
  });
});
