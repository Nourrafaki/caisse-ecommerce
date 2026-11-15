import { expect, test } from "@playwright/test";

import { isMobile, trackPageErrors } from "./helpers";

test.describe("Navigation", () => {
  test("la page d'accueil se charge sans erreur JavaScript", async ({ page }) => {
    const errors = trackPageErrors(page);
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(/Leader Caisse/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("la solution idéale pour gérer votre point de vente");
    await expect(page.getByRole("link", { name: "Leader Caisse — accueil" })).toBeVisible();
    await expect(page.locator("footer")).toContainText("Leader Caisse");
    await expect(page.getByRole("heading", { name: "Produits à la une" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("menu desktop : chaque lien mène à la bonne page", async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), "menu desktop masqué sur mobile");
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    for (const [label, path, heading] of [
      ["Catalogue", "/catalogue", "Catalogue"],
      ["Demande de devis", "/devis", "Demande de devis gratuit"],
      ["Contact", "/contact", "Contactez-nous"],
      ["Accueil", "/", "Leader Caisse, la solution idéale"],
    ]) {
      await nav.getByRole("link", { name: label }).click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
      await expect(nav.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
    }
  });

  test("menu hamburger : ouverture, Échap, clic extérieur, focus et navigation", async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), "menu hamburger réservé au mobile");
    await page.goto("/contact");
    const burger = page.getByRole("button", { name: "Ouvrir le menu" });
    const menu = page.getByRole("dialog", { name: "Menu" });

    await burger.click();
    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(burger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");

    await burger.click();
    const viewport = page.viewportSize()!;
    await page.mouse.click(viewport.width - 10, viewport.height / 2); // fond assombri
    await expect(menu).toBeHidden();

    await burger.click();
    await menu.getByText("Catégories").click();
    await menu.getByRole("link", { name: "Terminaux POS" }).click();
    await expect(page).toHaveURL(/\/catalogue\?categorie=terminaux-pos/);
    await expect(menu).toBeHidden();

    await burger.click();
    await menu.getByRole("link", { name: "Demande de devis", exact: true }).click();
    await expect(page).toHaveURL("/devis");
  });

  test("la recherche du header mobile mène au catalogue filtré", async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), "barre de recherche du header mobile");
    await page.goto("/");
    await page.getByRole("button", { name: "Rechercher un produit" }).click();
    const field = page.locator("#header-search");
    await expect(field).toBeFocused();
    await field.fill("scanner");
    await field.press("Enter");
    await expect(page).toHaveURL(/\/catalogue\?q=scanner/);
    await expect(page.locator("main article:visible")).toHaveCount(2);
  });

  test("menu des catégories : survol, clavier, Échap et navigation", async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), "menu déroulant de la barre desktop");
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    const toggle = nav.getByRole("button", { name: "Catégories du catalogue" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await nav.getByRole("link", { name: "Catalogue" }).hover();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: "Imprimantes thermiques" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();

    await page.keyboard.press("Enter"); // ouverture au clavier
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await nav.getByRole("link", { name: "Terminaux POS" }).click();
    await expect(page).toHaveURL(/\/catalogue\?categorie=terminaux-pos/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("recherche instantanée : suggestions, clavier et résultats complets", async ({ page }, testInfo) => {
    await page.goto("/");
    if (isMobile(testInfo)) await page.getByRole("button", { name: "Rechercher un produit" }).click();
    const field = page.locator(isMobile(testInfo) ? "#header-search" : "#desktop-search");
    await field.fill("tensift");
    const options = page.getByRole("option");
    await expect(options).toHaveCount(2);
    await expect(field).toHaveAttribute("aria-expanded", "true");

    await field.press("ArrowDown");
    await field.press("ArrowDown");
    await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
    const name = (await options.nth(1).locator("span.block").first().textContent())!;
    await field.press("Enter");
    await expect(page).toHaveURL(/\/produits\//);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);

    // Aucun résultat, puis « Voir tous les résultats ».
    await page.goto("/");
    if (isMobile(testInfo)) await page.getByRole("button", { name: "Rechercher un produit" }).click();
    await field.fill("zzzz-introuvable");
    await expect(page.getByText("Aucun produit ne correspond")).toBeVisible();
    await field.fill("caisse");
    await page.getByRole("link", { name: "Voir tous les résultats pour « caisse »" }).click();
    await expect(page).toHaveURL(/\/catalogue\?q=caisse/);
  });

  test("panier de la barre : animation à l'ajout d'un article", async ({ page }) => {
    await page.goto("/produits/caisse-compacte-rif-11");
    const icon = page.getByRole("banner").locator("a[href='/panier'] svg");
    await expect(icon).not.toHaveClass(/animate-cart-bump/);
    await page.getByRole("main").getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(icon).toHaveClass(/animate-cart-bump/);
    await expect(icon).not.toHaveClass(/animate-cart-bump/); // l'animation s'arrête
  });

  test("pied de page : liens et coordonnées cliquables", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    for (const label of ["Accueil", "Catalogue", "Demande de devis", "Contact", "Panier"]) {
      await expect(footer.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    // Coordonnées configurées (valeurs de test de la pile E2E) : affichées et cliquables.
    await expect(footer.locator('a[href="tel:+212522000001"]')).toHaveText("+212 5 22 00 00 01");
    await expect(footer.locator('a[href="mailto:test-e2e@exemple.ma"]')).toBeVisible();
    await page.goto("/contact");
    await expect(page.getByText("Adresse de test E2E")).toBeVisible();
  });

  test("page 404 pour une URL inexistante", async ({ page }) => {
    const res = await page.goto("/page-qui-n-existe-pas");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });

  test("produit inexistant : page introuvable non indexable", async ({ page }) => {
    await page.goto(`/produits/inexistant-${Date.now()}`);
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });

  test("produit inexistant : code HTTP 404 dès la première visite (BUG-008)", async ({ page, request }) => {
    for (let i = 0; i < 3; i++) {
      const slug = `inexistant-${Date.now()}-${i}`; // slug jamais visité
      const res = await page.goto(`/produits/${slug}`);
      expect(res?.status(), slug).toBe(404);
      await expect(page).toHaveURL(`/produits/${slug}`); // l'adresse affichée ne change pas
      await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    }
    // Les vraies fiches restent en 200, y compris à la 1re visite.
    expect((await request.get("/produits/caisse-tactile-atlas-15")).status()).toBe(200);
    expect((await request.get("/produits/accessoire-de-test-e2e-07")).status()).toBe(200);
  });

  test("aucun lien interne cassé sur les pages principales", async ({ page, request }) => {
    test.skip(isMobile(test.info()), "exploration faite une fois (desktop)");
    const seen = new Set<string>();
    for (const start of ["/", "/catalogue", "/produits/caisse-tactile-atlas-duo", "/contact", "/devis", "/panier"]) {
      await page.goto(start);
      const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
      hrefs.forEach((h) => seen.add(h.split("#")[0]));
    }
    expect(seen.size).toBeGreaterThan(15);
    const broken: string[] = [];
    for (const href of seen) {
      const res = await request.get(href);
      if (res.status() >= 400) broken.push(`${href} → ${res.status()}`);
    }
    expect(broken).toEqual([]);
  });

  test("sitemap et robots.txt sont servis", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/produits/caisse-tactile-atlas-duo");
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Disallow: /panier");
  });
});
