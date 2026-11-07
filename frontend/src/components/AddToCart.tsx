"use client";

import Link from "next/link";
import { useState } from "react";

import { type CartLine, useCart } from "./CartProvider";

type Props = {
  product: Omit<CartLine, "quantity">;
  inStock: boolean;
};

export function AddToCart({ product, inStock }: Props) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (!inStock) {
    return <p className="text-sm text-ink-500">Produit actuellement sur commande : demandez un devis pour connaître le délai.</p>;
  }

  return (
    <div>
      <div className="flex gap-3">
        <QuantityInput value={quantity} onChange={setQuantity} />
        <button
          type="button"
          className="btn btn-primary min-h-11 flex-1"
          onClick={() => {
            addItem(product, quantity);
            setAdded(true);
          }}
        >
          Ajouter au panier
        </button>
      </div>
      {added && (
        <p className="mt-3 text-sm text-success-600" role="status">
          Produit ajouté.{" "}
          <Link href="/panier" className="font-semibold underline">
            Voir le panier
          </Link>
        </p>
      )}
    </div>
  );
}

export function QuantityInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center rounded-lg border border-ink-200 bg-white">
      <button
        type="button"
        className="h-11 w-10 text-lg text-ink-700 disabled:opacity-40 sm:w-11"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Diminuer la quantité"
      >
        −
      </button>
      <span className="w-7 text-center text-sm font-semibold sm:w-8" aria-live="polite" aria-label="Quantité">
        {value}
      </span>
      <button
        type="button"
        className="h-11 w-10 text-lg text-ink-700 disabled:opacity-40 sm:w-11"
        onClick={() => onChange(value + 1)}
        disabled={value >= 99}
        aria-label="Augmenter la quantité"
      >
        +
      </button>
    </div>
  );
}
