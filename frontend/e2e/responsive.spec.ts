import path from "node:path";

import { expect, test } from "@playwright/test";

import { CART_KEY, expectNoHorizontalOverflow } from "./helpers";

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const PAGES = {
  accueil: "/",
  catalogue: "/catalogue",
  produit: "/produits/caisse-tactile-atlas-duo",
  panier: "/panier",
  commande: "/commande",
  confirmation: "/commande/confirmation?numero=CMD-RESP0001",
  devis: "/devis",
  contact: "/contact",
};
// Captures pleine page conservées pour le rapport (mobile, tablette, desktop).
const SCREENSHOT_WIDTHS = new Set([375, 768, 1440]);
const SCREENSHOTS = path.resolve(__dirname, "../../qa-reports/screenshots");
const LAST_ORDER = {
  number: "CMD-RESP0001", status: "pending", status_label: "En attente", payment_method: "cod",
  payment_method_label: "Paiement à la livraison", payment_status: "unpaid", payment_status_label: "Non payée",
  full_name: "Mohamed Amine El Alaoui Ismaili", email: "adresse.electronique.tres.longue@entreprise-exemple.ma",
  phone: "+212612345678", shipping_line1: "Résidence Les Jardins, immeuble 12, appartement 34, boulevard Mohammed V",
  shipping_line2: "", shipping_city: "Casablanca", shipping_postal_code: "20250", created_at: "2026-11-07T10:00:00Z",
  items: [{ product_name: "Caisse tactile Atlas Duo", product_sku: "DEMO", unit_price: "8900.00", quantity: 2, line_total: "17800.00" }],
  subtotal: "17800.00", shipping_cost: "0.00", total: "17800.00",
};
const CART = [
  { slug: "caisse-tactile-atlas-duo", name: "Caisse tactile Atlas Duo", price: "8900.00", image: null, quantity: 2 },
  { slug: "rouleaux-thermiques-8080-lot-de-50", name: "Rouleaux thermiques 80×80 (lot de 50)", price: "390.00", image: null, quantity: 1 },
];

test.describe("Responsive", () => {

  for (const viewport of VIEWPORTS) {
    const mobile = viewport.width < 768;
    test(`${viewport.width}×${viewport.height}`, async ({ browser }, testInfo) => {
      // Les 10 résolutions sont pilotées explicitement : un seul passage (projet desktop) suffit.
      test.skip(testInfo.project.name !== "desktop", "exécuté une fois, résolutions explicites");
      const context = await browser.newContext({
        viewport,
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: mobile ? 2 : 1,
        locale: "fr-FR",
      });
      await context.addInitScript(
        ([key, cart, order]) => {
          localStorage.setItem(key as string, cart as string);
          sessionStorage.setItem("leader-caisse-derniere-commande", order as string);
        },
        [CART_KEY, JSON.stringify(CART), JSON.stringify(LAST_ORDER)],
      );
      const page = await context.newPage();

      for (const [name, url] of Object.entries(PAGES)) {
        await test.step(name, async () => {
          await page.goto(url);
          await page.waitForLoadState("networkidle");
          await expectNoHorizontalOverflow(page);

          // Navigation adaptée : hamburger sous 768 px, menu complet au-delà.
          await expect(page.getByRole("button", { name: "Ouvrir le menu" })).toBeVisible({ visible: mobile });
          await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible({ visible: !mobile });

          // Textes lisibles : aucun paragraphe visible sous 12 px.
          const tooSmall = await page.locator("main p:visible").evaluateAll((els) =>
            els.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12).map((el) => el.textContent?.slice(0, 30)),
          );
          expect(tooSmall, "paragraphes < 12 px").toEqual([]);

          // Images : aucune image cassée ni étirée hors de son conteneur.
          const broken = await page.locator("main img:visible").evaluateAll((imgs) =>
            (imgs as HTMLImageElement[]).filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src),
          );
          expect(broken, "images non chargées").toEqual([]);

          if (mobile) {
            // Cibles tactiles du header : 44 px minimum.
            const small = await page.locator("header a:visible, header button:visible").evaluateAll((els) =>
              els
                .map((el) => ({ label: el.getAttribute("aria-label") ?? el.textContent, box: el.getBoundingClientRect() }))
                .filter(({ box }) => box.height < 44 || box.width < 44)
                .map(({ label, box }) => `${label} ${Math.round(box.width)}×${Math.round(box.height)}`),
            );
            expect(small, "cibles tactiles < 44 px dans le header").toEqual([]);
          }

          if (SCREENSHOT_WIDTHS.has(viewport.width)) {
            await page.screenshot({ path: `${SCREENSHOTS}/${name}-${viewport.width}x${viewport.height}.png`, fullPage: true, animations: "disabled" });
          }
        });
      }
      await context.close();
    });
  }
});
