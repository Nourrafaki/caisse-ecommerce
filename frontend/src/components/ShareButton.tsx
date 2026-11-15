"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";

type Props = { title: string; text: string };

/**
 * Partage de la page : feuille de partage native sur téléphone (WhatsApp, SMS, e-mail…),
 * sinon copie du lien dans le presse-papiers.
 */
export function ShareButton({ title, text }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // Partage annulé par le visiteur : rien à faire.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Presse-papiers indisponible : le lien reste dans la barre d'adresse.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 hover:text-primary-600"
      aria-label={copied ? "Lien copié" : "Partager cette fiche produit"}
    >
      {copied ? <Check className="h-5 w-5 text-success-600" aria-hidden /> : <Share2 className="h-5 w-5" aria-hidden />}
      <span aria-live="polite">{copied ? "Lien copié" : "Partager"}</span>
    </button>
  );
}
