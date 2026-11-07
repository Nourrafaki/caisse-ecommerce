import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { ProductSummary } from "@/lib/types";

import { CartProvider } from "./CartProvider";
import { ProductCard } from "./ProductCard";

const BASE: ProductSummary = {
  id: 1,
  name: "Caisse tactile Atlas",
  slug: "caisse-tactile-atlas",
  sku: "DEMO-1",
  brand: "Atlas Démo",
  short_description: "Écran 15 pouces",
  price: "6900.00",
  compare_at_price: null,
  in_stock: true,
  is_featured: false,
  category: { name: "Caisses", slug: "caisses" },
  image: null,
};

const renderCard = (product: Partial<ProductSummary> = {}) =>
  render(
    <CartProvider>
      <ProductCard product={{ ...BASE, ...product }} />
    </CartProvider>,
  );

describe("ProductCard", () => {
  it("affiche nom, catégorie, prix en MAD et lien vers la fiche", () => {
    renderCard();
    expect(screen.getByRole("link", { name: "Caisse tactile Atlas" })).toHaveAttribute("href", "/produits/caisse-tactile-atlas");
    expect(screen.getByText("Caisses")).toBeInTheDocument();
    expect(screen.getByText("6 900,00 MAD")).toBeInTheDocument();
    expect(screen.getByText("En stock")).toBeInTheDocument();
  });

  it("affiche le badge Promo et l'ancien prix barré", () => {
    renderCard({ compare_at_price: "7900.00" });
    expect(screen.getByText("Promo")).toBeInTheDocument();
    expect(screen.getByLabelText("Ancien prix 7 900,00 MAD")).toHaveClass("line-through");
  });

  it("ne propose pas l'achat d'un produit indisponible", () => {
    renderCard({ in_stock: false });
    expect(screen.getByText("Sur commande")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ajouter/ })).not.toBeInTheDocument();
  });

  it("ajoute une unité au panier et confirme l'ajout", async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole("button", { name: "Ajouter Caisse tactile Atlas au panier" }));
    expect(screen.getByRole("button", { name: "Caisse tactile Atlas ajouté au panier" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("leader-caisse-cart")!)).toMatchObject([{ slug: "caisse-tactile-atlas", quantity: 1, price: "6900.00" }]);
  });
});
