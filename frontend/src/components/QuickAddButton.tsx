"use client";

import { Check, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";

import { type CartLine, useCart } from "./CartProvider";

/** Ajout rapide d'une unité depuis une carte produit, avec confirmation visible 2 s. */
export function QuickAddButton({ product }: { product: Omit<CartLine, "quantity"> }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 2000);
    return () => window.clearTimeout(timer);
  }, [added]);

  return (
    <button
      type="button"
      onClick={() => {
        addItem(product, 1);
        setAdded(true);
      }}
      className={`btn relative z-10 min-h-11 w-full px-3 ${added ? "bg-success-600 text-white" : "btn-primary"}`}
      aria-label={added ? `${product.name} ajouté au panier` : `Ajouter ${product.name} au panier`}
    >
      {added ? <Check className="h-4 w-4" aria-hidden /> : <ShoppingCart className="h-4 w-4" aria-hidden />}
      <span aria-live="polite">{added ? "Ajouté" : "Ajouter"}</span>
    </button>
  );
}
