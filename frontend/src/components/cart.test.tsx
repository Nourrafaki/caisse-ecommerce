import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { type CartLine, CartProvider, useCart } from "./CartProvider";
import { CartView } from "./CartView";

const STORAGE_KEY = "leader-caisse-cart";
const CAISSE = { slug: "caisse", name: "Caisse tactile", price: "1490.00", image: null };
const PAPIER = { slug: "papier", name: "Rouleaux", price: "33.33", image: null };

let cart: ReturnType<typeof useCart>;
const capture = (value: ReturnType<typeof useCart>) => {
  cart = value;
};
function Probe({ onRender }: { onRender: typeof capture }) {
  onRender(useCart());
  return null;
}

function renderCart(initial?: CartLine[]) {
  if (initial) localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return render(
    <CartProvider>
      <Probe onRender={capture} />
      <CartView />
    </CartProvider>,
  );
}

describe("CartProvider", () => {
  it("ajoute un produit et fusionne les ajouts successifs", () => {
    renderCart();
    act(() => cart.addItem(CAISSE, 2));
    act(() => cart.addItem(CAISSE, 1));
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].quantity).toBe(3);
    expect(cart.itemCount).toBe(3);
  });

  it("borne les quantités entre 1 et 99", () => {
    renderCart();
    act(() => cart.addItem(CAISSE, 150));
    expect(cart.lines[0].quantity).toBe(99);
    act(() => cart.setQuantity("caisse", 0));
    expect(cart.lines[0].quantity).toBe(1);
    act(() => cart.setQuantity("caisse", -5));
    expect(cart.lines[0].quantity).toBe(1);
  });

  it("calcule le sous-total en centimes sans erreur d'arrondi", () => {
    renderCart();
    act(() => cart.addItem(PAPIER, 3));
    act(() => cart.addItem(CAISSE, 2));
    expect(cart.subtotalCents).toBe(9999 + 298000);
  });

  it("supprime un article et vide le panier", () => {
    renderCart();
    act(() => cart.addItem(CAISSE));
    act(() => cart.addItem(PAPIER));
    act(() => cart.removeItem("caisse"));
    expect(cart.lines.map((l) => l.slug)).toEqual(["papier"]);
    act(() => cart.clear());
    expect(cart.lines).toEqual([]);
  });

  it("persiste le panier dans le navigateur et le restaure", () => {
    const { unmount } = renderCart();
    act(() => cart.addItem(CAISSE, 2));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([{ ...CAISSE, quantity: 2 }]);
    unmount();
    renderCart();
    expect(cart.lines).toEqual([{ ...CAISSE, quantity: 2 }]);
  });

  it("ignore un stockage corrompu au lieu de planter", () => {
    localStorage.setItem(STORAGE_KEY, "{pas du json");
    renderCart();
    expect(cart.ready).toBe(true);
    expect(cart.lines).toEqual([]);
  });
});

describe("CartView", () => {
  it("affiche le panier vide avec un lien vers le catalogue", () => {
    renderCart();
    expect(screen.getByText("Votre panier est vide.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir le catalogue" })).toHaveAttribute("href", "/catalogue");
  });

  it("livraison gratuite même pour une petite commande", () => {
    renderCart([{ ...PAPIER, quantity: 1 }]);
    const summary = screen.getByRole("heading", { name: "Récapitulatif" }).parentElement!;
    expect(within(summary).getByText("Offerte")).toBeInTheDocument();
    expect(within(summary).getAllByText("33,33 MAD")).toHaveLength(2); // sous-total = total
    expect(within(summary).getByText("Livraison gratuite partout au Maroc.")).toBeInTheDocument();
  });

  it("livraison gratuite pour une grosse commande", () => {
    renderCart([{ ...CAISSE, quantity: 2 }]);
    const summary = screen.getByRole("heading", { name: "Récapitulatif" }).parentElement!;
    expect(within(summary).getByText("Offerte")).toBeInTheDocument();
    expect(within(summary).getAllByText("2 980,00 MAD")).toHaveLength(2); // sous-total et total
  });

  it("recalcule le total quand on modifie la quantité", async () => {
    const user = userEvent.setup();
    renderCart([{ ...CAISSE, quantity: 1 }]);
    await user.click(screen.getAllByRole("button", { name: "Augmenter la quantité" })[0]);
    expect(cart.lines[0].quantity).toBe(2);
    expect(screen.getAllByText("2 980,00 MAD").length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("button", { name: "Diminuer la quantité" })[0]);
    expect(cart.lines[0].quantity).toBe(1);
  });

  it("retire un article avec le bouton corbeille", async () => {
    const user = userEvent.setup();
    renderCart([{ ...CAISSE, quantity: 1 }]);
    await user.click(screen.getAllByRole("button", { name: "Retirer Caisse tactile du panier" })[0]);
    expect(screen.getByText("Votre panier est vide.")).toBeInTheDocument();
  });

  it("mène au checkout (paiement à la livraison)", () => {
    renderCart([{ ...CAISSE, quantity: 1 }]);
    expect(screen.getByRole("link", { name: "Commander" })).toHaveAttribute("href", "/commande");
    expect(screen.getByText("Paiement à la livraison")).toBeInTheDocument();
  });
});
