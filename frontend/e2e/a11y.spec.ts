import fs from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/catalogue",
  "/produits/caisse-tactile-atlas-duo",
  "/panier",
  "/commande",
  "/commande/confirmation?numero=CMD-A11Y0001",
  "/devis",
  "/contact",
  "/mentions-legales",
  "/cgv",
  "/confidentialite",
  "/page-inexistante",
];
// Panier rempli et commande de démonstration : le checkout et la confirmation sont analysés avec contenu.
const CART = [{ slug: "caisse-tactile-atlas-duo", name: "Caisse tactile Atlas Duo", price: "8900.00", image: null, quantity: 1 }];
const LAST_ORDER = {
  number: "CMD-A11Y0001", status: "pending", status_label: "En attente", payment_method: "cod",
  payment_method_label: "Paiement à la livraison", payment_status: "unpaid", payment_status_label: "Non payée",
  full_name: "Salma Benani", email: "salma@exemple.ma", phone: "+212612345678", shipping_line1: "12 rue des Orangers",
  shipping_line2: "", shipping_city: "Casablanca", shipping_postal_code: "", created_at: "2026-11-07T10:00:00Z",
  items: [{ product_name: "Caisse tactile Atlas Duo", product_sku: "DEMO", unit_price: "8900.00", quantity: 1, line_total: "8900.00" }],
  subtotal: "8900.00", shipping_cost: "0.00", total: "8900.00",
};
const REPORT = path.resolve(__dirname, "../../qa-reports/a11y-results.json");

type Finding = { page: string; project: string; id: string; impact: string; help: string; nodes: number; targets: string[] };
const findings: Finding[] = [];

test.describe("Accessibilité (axe-core, WCAG 2.1 A/AA)", () => {
  for (const url of PAGES) {
    test(`aucune violation critique ou grave : ${url}`, async ({ page }, testInfo) => {
      await page.addInitScript(([cart, order]) => {
        localStorage.setItem("leader-caisse-cart", cart);
        sessionStorage.setItem("leader-caisse-derniere-commande", order);
      }, [JSON.stringify(CART), JSON.stringify(LAST_ORDER)]);
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of violations) {
        findings.push({
          page: url,
          project: testInfo.project.name,
          id: v.id,
          impact: v.impact ?? "unknown",
          help: v.help,
          nodes: v.nodes.length,
          targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
        });
      }
      const blocking = violations.filter((v) => v.impact === "critical" || v.impact === "serious");
      expect(blocking.map((v) => `${v.id} (${v.impact}) : ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
    });
  }

  test.afterAll(({}, testInfo) => {
    const existing: Finding[] = fs.existsSync(REPORT) ? JSON.parse(fs.readFileSync(REPORT, "utf-8")) : [];
    const others = existing.filter((f) => f.project !== testInfo.project.name);
    fs.mkdirSync(path.dirname(REPORT), { recursive: true });
    fs.writeFileSync(REPORT, JSON.stringify([...others, ...findings], null, 2));
  });
});
