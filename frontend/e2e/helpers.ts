import { execFileSync } from "node:child_process";
import path from "node:path";

import { expect, type Page, type TestInfo } from "@playwright/test";

// Mêmes valeurs que e2e/stack.mjs (base isolée "caisse_e2e").
const backend = path.resolve(__dirname, "../../backend");
const python = path.join(backend, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const backendEnv = {
  ...process.env,
  POSTGRES_DB: "caisse_e2e",
  POSTGRES_HOST: "127.0.0.1",
  DJANGO_MEDIA_ROOT: path.join(backend, "media-e2e"),
  PYTHONIOENCODING: "utf-8",
};

export const API = "http://127.0.0.1:8001";
export const CART_KEY = "leader-caisse-cart";

export const isMobile = (testInfo: TestInfo) => testInfo.project.name === "mobile";

/** Exécute du Python dans la base de test isolée "caisse_e2e" et renvoie la sortie. */
export function inTestDatabase(code: string): string {
  return execFileSync(python, ["manage.py", "shell", "-c", code], {
    cwd: backend,
    env: backendEnv,
    encoding: "utf-8",
  }).trim();
}

export async function apiCount(page: Page, query = "") {
  const res = await page.request.get(`${API}/api/products/?${query}`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()).count as number;
}

/** Prix affichés sur les cartes produit, en centimes. */
export async function cardPrices(page: Page) {
  const texts = await page.locator("main article:visible").locator("span.whitespace-nowrap.font-bold").allTextContents();
  return texts.map((t) => Number(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
}

/** Échoue si la page défile horizontalement. */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "débordement horizontal (px)").toBeLessThanOrEqual(0);
}

/** Collecte les erreurs JavaScript de la page. */
export function trackPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}
