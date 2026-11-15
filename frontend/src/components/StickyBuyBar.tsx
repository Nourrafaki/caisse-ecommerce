"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { formatMAD } from "@/lib/format";

import { type CartLine, useCart } from "./CartProvider";

type Props = {
  product: Omit<CartLine, "quantity">;
  inStock: boolean;
};

/**
 * Barre d'achat fixe en bas de l'écran (mobile et tablette uniquement).
 * À placer juste sous le bloc « Ajouter au panier » : un repère invisible
 * la fait apparaître seulement quand ce bloc est sorti de l'écran par le haut,
 * pour ne jamais doubler le bouton ni masquer du contenu inutilement.
 */
export function StickyBuyBar({ product, inStock }: Props) {
  const sentinel = useRef<HTMLDivElement>(null);
  const { addItem } = useCart();
  const [visible, setVisible] = useState(false);
  const [added, setAdded] = useState(false);

  // Mesure au défilement plutôt qu'IntersectionObserver : un défilement rapide
  // peut sauter par-dessus le repère sans déclencher l'observateur.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = sentinel.current;
      if (el) setVisible(el.getBoundingClientRect().top < 0);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  // Tant que la barre est affichée, on réserve sa hauteur en bas de page
  // pour qu'elle ne masque jamais la fin du contenu (pied de page compris).
  useEffect(() => {
    if (!visible || window.matchMedia("(min-width: 1024px)").matches) return;
    document.body.style.paddingBottom = "5rem";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [visible]);

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 2500);
    return () => window.clearTimeout(timer);
  }, [added]);

  return (
    <>
      <div ref={sentinel} aria-hidden />
      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgb(0_0_0/0.06)] backdrop-blur transition-transform duration-200 motion-reduce:transition-none lg:hidden ${
          visible ? "translate-y-0" : "pointer-events-none translate-y-full"
        }`}
        aria-hidden={!visible}
        inert={!visible}
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-ink-500">{product.name}</p>
            <p className="whitespace-nowrap text-base font-bold text-ink-950 min-[360px]:text-lg">{formatMAD(product.price)}</p>
          </div>
          {inStock ? (
            added ? (
              <Link href="/panier" className="btn min-h-11 shrink-0 bg-success-600 px-4 text-white">
                <Check className="h-4 w-4" aria-hidden />
                Panier
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-primary min-h-11 shrink-0 px-4 min-[360px]:px-5"
                onClick={() => {
                  addItem(product, 1);
                  setAdded(true);
                }}
              >
                {/* Un seul nœud texte : l'espacement « gap » du bouton ne s'intercale pas entre les mots. */}
                <span>
                  Ajouter<span className="hidden min-[360px]:inline"> au panier</span>
                </span>
              </button>
            )
          ) : (
            <Link href={`/devis?produit=${product.slug}`} className="btn btn-primary min-h-11 shrink-0 px-4 min-[360px]:px-5">
              <span className="hidden min-[360px]:inline">Demander un devis</span>
              <span className="min-[360px]:hidden">Devis</span>
            </Link>
          )}
        </div>
        <p className="sr-only" role="status">
          {added ? `${product.name} ajouté au panier` : ""}
        </p>
      </div>
    </>
  );
}
