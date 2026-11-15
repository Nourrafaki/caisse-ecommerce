import { expect, test } from "@playwright/test";

import { CART_KEY } from "./helpers";

/** Pages légales : présentes, accessibles depuis tout le site, sans information inventée. */
const PAGES = [
  { url: "/mentions-legales", title: "Mentions légales", sections: ["Éditeur du site", "Hébergement", "Propriété intellectuelle", "Droit applicable"] },
  { url: "/cgv", title: "Conditions générales de vente", sections: ["Prix", "Paiement", "Livraison", "Droit de rétractation", "Garanties et service après-vente"] },
  { url: "/confidentialite", title: "Confidentialité et cookies", sections: ["Données collectées", "Vos droits", "Cookies et stockage local"] },
];

test.describe("Pages légales", () => {
  for (const { url, title, sections } of PAGES) {
    test(`${title} : contenu, sommaire et liens`, async ({ page }) => {
      const res = await page.goto(url);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      for (const section of sections) {
        await expect(page.getByRole("heading", { level: 2, name: new RegExp(section) })).toBeVisible();
      }
      // Le site de test est compilé pour la production : aucun marqueur « À compléter » n'y apparaît.
      await expect(page.getByText("À compléter")).toHaveCount(0);
      // Le sommaire mène à la section.
      const summary = page.getByRole("navigation", { name: "Sommaire" });
      await summary.getByRole("link").nth(1).click();
      await expect(page).toHaveURL(new RegExp(`${url}#`));
    });
  }

  test("liens du pied de page vers les 3 pages", async ({ page }) => {
    await page.goto("/");
    const legal = page.getByRole("navigation", { name: "Informations légales", exact: true });
    for (const { url, title } of PAGES) {
      await legal.getByRole("link", { name: new RegExp(title.split(" ")[0]) }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    }
  });

  test("CGV fidèles au fonctionnement du site", async ({ page }) => {
    await page.goto("/cgv");
    const main = page.getByRole("main");
    await expect(main).toContainText("dirhams marocains (MAD), toutes taxes comprises (TTC)");
    await expect(main).toContainText("gratuite partout au Maroc");
    await expect(main).toContainText("à la livraison");
    await expect(main).toContainText("7 jours");
  });

  test("checkout : acceptation des CGV et de la confidentialité signalée avant de confirmer", async ({ page }) => {
    const cart = [{ slug: "accessoire-de-test-e2e-01", name: "Accessoire", price: "101.00", image: null, quantity: 1 }];
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [CART_KEY, JSON.stringify(cart)]);
    await page.goto("/commande");
    const notice = page.getByText("En confirmant, vous acceptez nos");
    await expect(notice).toBeVisible();
    await notice.getByRole("link", { name: "conditions générales de vente" }).click();
    await expect(page).toHaveURL("/cgv");
  });
});
