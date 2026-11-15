"use client";

import {
  Bath,
  Beef,
  CakeSlice,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Croissant,
  Pill,
  Scissors,
  Shirt,
  ShoppingBasket,
  Store,
  WashingMachine,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const SECTORS = [
  { title: "Mini market", text: "Encaissement rapide et codes-barres", Icon: ShoppingBasket },
  { title: "Parapharmacie", text: "Suivi des lots et des dates de péremption", Icon: Pill },
  { title: "Boucherie", text: "Ventes au poids avec balance connectée", Icon: Beef },
  { title: "Pâtisserie", text: "Commandes, vitrine et ventes à l'unité", Icon: CakeSlice },
  { title: "Prêt-à-porter", text: "Tailles, couleurs et gestion du stock", Icon: Shirt },
  { title: "Salon de beauté", text: "Prestations, rendez-vous et fidélité", Icon: Scissors },
  { title: "Spa & hammam", text: "Forfaits, abonnements et cartes cadeaux", Icon: Bath },
  { title: "Café & restaurant", text: "Prise de commande et tickets cuisine", Icon: Coffee },
  { title: "Magasin de commerce", text: "Stock, fournisseurs et inventaire", Icon: Store },
  { title: "Viennoiserie", text: "Ventes rapides au comptoir", Icon: Croissant },
  { title: "Pressing", text: "Tickets de dépôt et suivi des articles", Icon: WashingMachine },
];

const AUTOPLAY_MS = 3500;
const GAP_PX = 16;
/** La liste est affichée 3 fois de suite pour une boucle sans fin. */
const COPIES = [0, 1, 2];

/** Largeur d'une copie complète de la liste. */
function setWidth(el: HTMLElement) {
  const first = el.children[0] as HTMLElement | undefined;
  const nextCopy = el.children[SECTORS.length] as HTMLElement | undefined;
  return first && nextCopy ? nextCopy.offsetLeft - first.offsetLeft : 0;
}

/** Garde la position dans la copie du milieu ; renvoie le décalage appliqué. */
function recenter(el: HTMLElement) {
  const width = setWidth(el);
  if (!width) return 0;
  let shift = 0;
  if (el.scrollLeft < width * 0.5) shift = width;
  else if (el.scrollLeft >= width * 1.5) shift = -width;
  if (shift) el.scrollLeft += shift;
  return shift;
}

/**
 * Bande des activités en carrousel : flèches, glisser à la souris ou au doigt,
 * molette / pavé tactile, flèches du clavier. Boucle infinie (liste affichée 3 fois),
 * défilement automatique en pause au survol.
 */
export function SectorsCarousel() {
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; scroll: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const scrollTimer = useRef<number | undefined>(undefined);

  const step = useCallback((direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    recenter(el);
    const card = el.firstElementChild as HTMLElement | null;
    el.scrollBy({ left: direction * (card ? card.offsetWidth + GAP_PX : el.clientWidth), behavior: "smooth" });
  }, []);

  // Démarre sur la copie du milieu pour pouvoir défiler des deux côtés.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = setWidth(el);
  }, []);

  function onScroll() {
    // Une fois le défilement terminé, on se replace discrètement au milieu.
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      if (scroller.current && !drag.current) recenter(scroller.current);
    }, 150);
  }

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => step(1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, step]);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    // Le doigt utilise le défilement natif ; on gère seulement le glisser à la souris.
    if (event.pointerType !== "mouse") return;
    drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const delta = event.clientX - drag.current.x;
    event.currentTarget.scrollLeft = drag.current.scroll - delta;
    drag.current.scroll += recenter(event.currentTarget);
  }

  function endDrag() {
    drag.current = null;
    setDragging(false);
  }

  return (
    <section
      className="relative border-b border-ink-200 bg-ink-50"
      aria-roledescription="carrousel"
      aria-label="Nos solutions pour chaque activité"
      onMouseEnter={() => setPaused(true)}
      // Au toucher, on arrête le défilement automatique pour laisser la main au visiteur.
      onTouchStart={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Sur mobile, un titre visible et une invitation à glisser : les flèches n'y sont pas affichées. */}
      <div className="mx-auto flex max-w-7xl items-baseline justify-between px-4 pt-5 sm:sr-only">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-950">Pour chaque activité</h2>
        <p className="text-xs text-ink-500" aria-hidden>
          Faites glisser →
        </p>
      </div>
      <div className="mx-auto flex max-w-7xl items-center gap-2 pb-6 pt-3 sm:px-4 sm:py-8">
        <ArrowButton label="Activités précédentes" onClick={() => step(-1)}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </ArrowButton>

        <div
          ref={scroller}
          className={`flex min-w-0 flex-1 gap-4 overflow-x-auto scroll-px-4 px-4 py-1 [scrollbar-width:none] sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden ${dragging ? "cursor-grabbing" : "cursor-grab snap-x snap-mandatory"}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onScroll={onScroll}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") step(-1);
            if (event.key === "ArrowRight") step(1);
          }}
          tabIndex={0}
          aria-label="Liste des activités, faites défiler avec les flèches"
        >
          {COPIES.flatMap((copy) =>
            SECTORS.map(({ title, text, Icon }) => (
              <div
                key={`${copy}-${title}`}
                aria-hidden={copy !== 1}
                className="group flex w-[44%] shrink-0 snap-start select-none flex-col gap-3 rounded-2xl border border-ink-200 bg-white p-4 sm:p-5 transition hover:-translate-y-0.5 hover:border-primary-600 hover:shadow-md sm:w-[calc(33.333%-0.667rem)] lg:w-[calc(20%-0.8rem)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600 transition group-hover:bg-primary-600 group-hover:text-white">
                  <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
                </span>
                <div>
                  <h3 className="font-semibold text-ink-950">{title}</h3>
                  <p className="mt-1 text-sm text-ink-500">{text}</p>
                </div>
              </div>
            )),
          )}
        </div>

        <ArrowButton label="Activités suivantes" onClick={() => step(1)}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </ArrowButton>
      </div>
    </section>
  );
}

function ArrowButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full sm:flex border border-ink-200 bg-white text-ink-950 transition hover:border-primary-600 hover:bg-primary-600 hover:text-white"
    >
      {children}
    </button>
  );
}
