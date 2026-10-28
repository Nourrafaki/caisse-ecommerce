"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { toCents } from "@/lib/format";

export type CartLine = {
  slug: string;
  name: string;
  price: string;
  image: string | null;
  quantity: number;
};

type CartContextValue = {
  lines: CartLine[];
  ready: boolean;
  itemCount: number;
  subtotalCents: number;
  addItem: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (slug: string, quantity: number) => void;
  removeItem: (slug: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "leader-caisse-cart";
const MAX_QUANTITY = 99;

const CartContext = createContext<CartContextValue | null>(null);

/**
 * Panier invité conservé dans le navigateur. Les prix affichés sont indicatifs :
 * lors de la commande, le backend recalcule tout à partir de la base de données.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique du stockage navigateur
      if (saved) setLines(JSON.parse(saved));
    } catch {
      // Stockage indisponible (navigation privée) : panier vide.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignoré : le panier reste utilisable pendant la session.
    }
  }, [lines, ready]);

  const addItem = useCallback((line: Omit<CartLine, "quantity">, quantity = 1) => {
    setLines((current) => {
      const existing = current.find((l) => l.slug === line.slug);
      if (existing) {
        return current.map((l) =>
          l.slug === line.slug ? { ...l, ...line, quantity: Math.min(l.quantity + quantity, MAX_QUANTITY) } : l,
        );
      }
      return [...current, { ...line, quantity: Math.min(quantity, MAX_QUANTITY) }];
    });
  }, []);

  const setQuantity = useCallback((slug: string, quantity: number) => {
    setLines((current) =>
      current.map((l) => (l.slug === slug ? { ...l, quantity: Math.max(1, Math.min(quantity, MAX_QUANTITY)) } : l)),
    );
  }, []);

  const removeItem = useCallback((slug: string) => {
    setLines((current) => current.filter((l) => l.slug !== slug));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      ready,
      itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
      subtotalCents: lines.reduce((sum, l) => sum + toCents(l.price) * l.quantity, 0),
      addItem,
      setQuantity,
      removeItem,
      clear,
    }),
    [lines, ready, addItem, setQuantity, removeItem, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart doit être utilisé dans <CartProvider>.");
  return context;
}
