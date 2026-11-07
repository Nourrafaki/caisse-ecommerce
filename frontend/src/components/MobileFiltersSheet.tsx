"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";

import { useModalDialog } from "@/lib/useModalDialog";

type Props = {
  /** Nombre de filtres actifs, affiché sur le bouton. */
  activeCount: number;
  children: React.ReactNode;
};

/** Bouton « Filtres » et panneau qui monte du bas de l'écran (mobile et tablette). */
export function MobileFiltersSheet({ activeCount, children }: Props) {
  const [open, setOpen] = useState(false);
  const dialog = useModalDialog(open);
  const close = () => setOpen(false);

  return (
    <div className="shrink-0 lg:hidden">
      <button
        type="button"
        className="btn btn-outline min-h-11 px-4"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="filters-sheet"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden />
        Filtres
        {activeCount > 0 && (
          <span className="rounded-full bg-primary-600 px-1.5 text-xs font-bold text-white">{activeCount}</span>
        )}
      </button>

      <dialog
        ref={dialog}
        id="filters-sheet"
        aria-labelledby="filters-title"
        onClose={close}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        // Choisir une catégorie ou appliquer les filtres referme le panneau.
        onClickCapture={(event) => {
          if ((event.target as Element).closest("a")) close();
        }}
        onSubmitCapture={close}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none translate-y-full rounded-t-3xl bg-white p-0 text-ink-900 shadow-2xl transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-black/50 open:translate-y-0 motion-reduce:transition-none starting:open:translate-y-full"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-ink-200 py-2 pl-5 pr-2">
            <h2 id="filters-title" className="text-lg font-bold text-ink-950">
              Filtres
            </h2>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-ink-100"
              aria-label="Fermer les filtres"
              onClick={close}
            >
              <X className="h-6 w-6" aria-hidden />
            </button>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            {children}
          </div>
        </div>
      </dialog>
    </div>
  );
}
