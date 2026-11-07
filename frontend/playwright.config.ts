import { defineConfig, devices } from "@playwright/test";

/**
 * Tests de bout en bout sur une pile isolée (base PostgreSQL "caisse_e2e", ports 8001/3100).
 * Navigateur : le Google Chrome installé sur le poste (channel "chrome"), sans téléchargement.
 */
const WEB = "http://localhost:3100";
const chrome = { channel: "chrome" as const };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1, // une seule pile partagée : exécution séquentielle, résultats reproductibles
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["json", { outputFile: "../qa-reports/e2e-results.json" }]],
  use: {
    baseURL: WEB,
    locale: "fr-FR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], ...chrome, viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], ...chrome } },
  ],
  webServer: [
    {
      command: "node e2e/stack.mjs backend",
      url: "http://127.0.0.1:8001/api/categories/",
      timeout: 180_000,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: "node e2e/stack.mjs frontend",
      url: WEB,
      timeout: 300_000,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
