"use client";

import { Check, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";

import { type CartLine, useCart } from "./CartProvider";

/**
 * Ajout rapide d'une unité depuis une carte produit, avec confirmation visible 2 s.
 * Sur mobile : bouton rond (icône seule) à côté du prix ; à partir de sm : bouton large avec texte.
 */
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
      className={`btn relative z-10 h-11 w-11 rounded-full p-0 sm:h-auto sm:min-h-11 sm:w-full sm:rounded-xl sm:px-3 ${added ? "bg-success-600 text-white" : "btn-primary"}`}
      aria-label={added ? `${product.name} ajouté au panier` : `Ajouter ${product.name} au panier`}
    >
      {added ? <Check className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden /> : <Plus className="h-5 w-5 sm:hidden" aria-hidden />}
      {!added && <ShoppingCart className="hidden h-4 w-4 sm:block" aria-hidden />}
      <span aria-live="polite" className="sr-only sm:not-sr-only">{added ? "Ajouté" : "Ajouter"}</span>
    </button>
  );
}
