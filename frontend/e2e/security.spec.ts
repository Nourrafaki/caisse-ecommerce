import { expect, test } from "@playwright/test";

import { API } from "./helpers";

test.describe("Sécurité HTTP", () => {
  // Vérifications côté serveur : une seule exécution (projet desktop) suffit.
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "vérifications serveur, une seule fois");
  });

  test("les pages renvoient les en-têtes de sécurité, sans révéler la technologie", async ({ request }) => {
    for (const url of ["/", "/catalogue", "/produits/caisse-tactile-atlas-duo", "/devis"]) {
      const headers = (await request.get(url)).headers();
      expect(headers["x-frame-options"], url).toBe("DENY");
      expect(headers["x-content-type-options"], url).toBe("nosniff");
      expect(headers["referrer-policy"], url).toBe("strict-origin-when-cross-origin");
      expect(headers["content-security-policy"], url).toContain("frame-ancestors 'none'");
      expect(headers["permissions-policy"], url).toContain("camera=()");
      expect(headers["x-powered-by"], url).toBeUndefined();
    }
  });

  test("CORS : l'API n'autorise que l'origine du site", async ({ request }) => {
    const allowed = await request.get(`${API}/api/products/`, { headers: { Origin: "http://localhost:3100" } });
    expect(allowed.headers()["access-control-allow-origin"]).toBe("http://localhost:3100");
    const foreign = await request.get(`${API}/api/products/`, { headers: { Origin: "https://site-malveillant.example" } });
    expect(foreign.headers()["access-control-allow-origin"]).toBeUndefined();
  });

  test("l'API refuse l'écriture sur le catalogue et l'authentification Basic", async ({ request }) => {
    const write = await request.post(`${API}/api/products/`, { data: { name: "x" } });
    expect([401, 403, 405]).toContain(write.status());
    const basic = await request.get(`${API}/api/products/`, {
      headers: { Authorization: `Basic ${Buffer.from("admin:admin123").toString("base64")}` },
    });
    expect(basic.status()).toBe(200); // l'en-tête Basic est ignoré : aucune authentification par ce biais
    expect(basic.headers()["www-authenticate"]).toBeUndefined();
  });

  test("l'administration exige une connexion", async ({ request }) => {
    const res = await request.get(`${API}/admin/catalog/product/`, { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toContain("/admin/login/");
  });

  test("XSS : une recherche contenant du HTML est affichée comme du texte", async ({ page }) => {
    let dialog = false;
    page.on("dialog", async (d) => {
      dialog = true;
      await d.dismiss();
    });
    const payload = '<img src=x onerror="alert(1)">';
    await page.goto(`/catalogue?q=${encodeURIComponent(payload)}`);
    await expect(page.getByLabel("Rechercher un produit").last()).toHaveValue(payload);
    expect(await page.locator("img[src=x]").count()).toBe(0);
    expect(dialog).toBe(false);
  });
});
