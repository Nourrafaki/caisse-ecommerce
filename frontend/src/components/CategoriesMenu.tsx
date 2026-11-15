"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { categoryIcon } from "@/lib/categoryIcons";
import type { CategoryRef } from "@/lib/types";

const CLOSE_DELAY_MS = 150;

type Props = {
  categories: CategoryRef[];
  /** Lien « Catalogue » de la barre, auquel le menu est rattaché. */
  children: React.ReactNode;
};

/**
 * Menu déroulant des catégories, rattaché au lien « Catalogue » (ordinateur).
 * S'ouvre au survol du lien ou au clic sur la flèche ; se ferme avec Échap,
 * un clic à l'extérieur ou en quittant la zone.
 */
export function CategoriesMenu({ categories, children }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  if (categories.length === 0) return children;

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  return (
    <div
      ref={root}
      className="relative flex items-center"
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      // Un clic sur un lien (y compris « Catalogue ») ferme le menu : il ne reste pas ouvert sur la page suivante.
      onClickCapture={(event) => {
        if ((event.target as HTMLElement).closest("a")) setOpen(false);
      }}
      // Quitter le menu au clavier (Tab) le referme.
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      {children}
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Catégories du catalogue"
        onClick={() => setOpen((value) => !value)}
        className={`-ml-2 flex h-8 w-7 items-center justify-center rounded-md transition-colors hover:bg-primary-50 hover:text-primary-600 ${open ? "text-primary-600" : "text-ink-500"}`}
      >
        <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute left-1/2 top-full z-50 mt-3 w-[560px] -translate-x-1/2 animate-fade-up rounded-2xl border border-ink-200 bg-white p-3 shadow-2xl shadow-ink-900/15 [animation-duration:200ms] motion-reduce:animate-none"
      >
        <ul className="grid grid-cols-2 gap-1">
          {categories.map((category) => {
            const Icon = categoryIcon(category.name);
            return (
              <li key={category.slug}>
                <Link
                  href={`/catalogue?categorie=${category.slug}`}
                  onClick={() => setOpen(false)}
                  className="group flex items-center gap-3 rounded-xl p-2.5 text-sm font-semibold text-ink-900 transition-colors hover:bg-primary-50 hover:text-primary-700"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-primary-600 transition-colors group-hover:bg-primary-600 group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  {category.name}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/catalogue"
          onClick={() => setOpen(false)}
          className="group mt-2 flex items-center justify-between rounded-xl bg-ink-950 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-primary-600"
        >
          Voir tout le catalogue
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
