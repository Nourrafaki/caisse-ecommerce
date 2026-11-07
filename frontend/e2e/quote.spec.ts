import { expect, test } from "@playwright/test";

import { inTestDatabase } from "./helpers";

test.describe("Demande de devis", () => {
  test("champs obligatoires : erreurs affichées sous chaque champ", async ({ page }) => {
    await page.goto("/devis");
    await page.getByRole("button", { name: "Envoyer ma demande" }).click();
    for (const label of ["Nom complet *", "E-mail *", "Téléphone *", "Ville *", "Votre besoin *"]) {
      await expect(page.getByLabel(label)).toHaveAttribute("aria-invalid", "true");
    }
  });

  test("e-mail et téléphone invalides refusés", async ({ page }) => {
    await page.goto("/devis");
    await page.getByLabel("Nom complet *").fill("Test");
    await page.getByLabel("E-mail *").fill("pas-un-email");
    await page.getByLabel("Téléphone *").fill("12");
    await page.getByLabel("Ville *").fill("Rabat");
    await page.getByLabel("Votre besoin *").fill("Test");
    await page.getByRole("button", { name: "Envoyer ma demande" }).click();
    await expect(page.getByLabel("E-mail *")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Téléphone *")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Nom complet *")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("erreur serveur : message clair et saisie conservée", async ({ page }) => {
    await page.route("**/api/quotes/", (route) => route.fulfill({ status: 500, body: "boom" }));
    await page.goto("/devis");
    await page.getByLabel("Nom complet *").fill("Panne");
    await page.getByRole("button", { name: "Envoyer ma demande" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Erreur serveur" })).toContainText("Erreur serveur (500)");
    await expect(page.getByLabel("Nom complet *")).toHaveValue("Panne");
  });

  test("envoi depuis une fiche produit et enregistrement dans PostgreSQL", async ({ page }, testInfo) => {
    const email = `e2e-${testInfo.project.name}-${Date.now()}@exemple.ma`;
    await page.goto("/produits/caisse-tactile-atlas-15");
    await page.getByRole("link", { name: "Demander un devis pour ce produit" }).click();
    await expect(page.getByText("Produit concerné")).toContainText("Caisse tactile Atlas 15");
    await page.getByLabel("Nom complet *").fill("Client E2E");
    await page.getByLabel("Société").fill("Épicerie Test");
    await page.getByLabel("E-mail *").fill(email);
    await page.getByLabel("Téléphone *").fill("+212 612345678");
    await page.getByLabel("Ville *").fill("Marrakech");
    await page.getByLabel("Type d'activité").selectOption("supermarket");
    await page.getByLabel("Nombre de postes / quantité").fill("3");
    await page.getByLabel("Votre besoin *").fill("Deux caisses et un terminal.");
    await page.getByRole("button", { name: "Envoyer ma demande" }).click();
    await expect(page.getByText("Merci, votre demande a bien été envoyée !")).toBeVisible();

    const row = inTestDatabase(
      `from apps.quotes.models import QuoteRequest as Q; q = Q.objects.get(email="${email}"); ` +
        `print(q.product.slug, q.quantity, q.business_type, q.city, q.status, sep="|")`,
    );
    expect(row.split("\n").pop()).toBe("caisse-tactile-atlas-15|3|supermarket|Marrakech|new");
  });
});

test.describe("Commande", () => {
  test.skip(true, "Non implémenté : aucune API de commande ni page de paiement (bouton « Commander » désactivé).");
  test("passer une commande de test, confirmation, enregistrement et stock", async () => {});
});
