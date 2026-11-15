import Image from "next/image";

import type { ProductImage as ProductImageType } from "@/lib/types";

type Props = {
  image: ProductImageType | null;
  fallbackAlt: string;
  sizes: string;
  preload?: boolean;
  /** Format du cadre (classes Tailwind) ; carré par défaut. */
  aspect?: string;
  /** Ajustement de la photo dans le cadre ; recadrée (object-cover) par défaut. */
  fit?: string;
};

/** Image produit carrée, avec un placeholder neutre si aucune image n'existe. */
export function ProductImage({ image, fallbackAlt, sizes, preload, aspect = "aspect-square", fit = "object-cover" }: Props) {
  return (
    <div className={`relative ${aspect} overflow-hidden bg-ink-100`}>
      {image ? (
        <Image
          src={image.image}
          alt={image.alt_text || fallbackAlt}
          fill
          sizes={sizes}
          preload={preload}
          className={`${fit} transition-transform duration-300 group-hover:scale-[1.03]`}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-ink-400" role="img" aria-label={fallbackAlt}>
          <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
            <rect x="4" y="4" width="16" height="10" rx="1.5" />
            <path d="M9 14v3h6v-3M6 20h12" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
