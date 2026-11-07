import fs from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/catalogue", "/produits/caisse-tactile-atlas-duo", "/panier", "/devis", "/contact", "/page-inexistante"];
const REPORT = path.resolve(__dirname, "../../qa-reports/a11y-results.json");

type Finding = { page: string; project: string; id: string; impact: string; help: string; nodes: number; targets: string[] };
const findings: Finding[] = [];

test.describe("Accessibilité (axe-core, WCAG 2.1 A/AA)", () => {
  for (const url of PAGES) {
    test(`aucune violation critique ou grave : ${url}`, async ({ page }, testInfo) => {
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
