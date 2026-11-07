"use client";

import { useEffect, useRef } from "react";

/**
 * Pilote un <dialog> en mode modal à partir d'un état React.
 * Le navigateur gère le piège du focus, la touche Échap (événement close),
 * l'arrière-plan inerte et le retour du focus au bouton d'ouverture ;
 * on ajoute le verrouillage du défilement de la page.
 */
export function useModalDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [open]);

  return ref;
}
