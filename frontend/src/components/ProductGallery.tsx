"use client";

import { useRef, useState } from "react";

import type { ProductImage as ProductImageType } from "@/lib/types";

import { ProductImage } from "./ProductImage";

type Props = {
  images: ProductImageType[];
  name: string;
};

/**
 * Galerie de la fiche produit : glisser au doigt entre les photos (défilement
 * natif aimanté), points de position sur mobile, vignettes cliquables.
 */
export function ProductGallery({ images, name }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  if (images.length <= 1) {
    return (
      <div className="overflow-hidden rounded-2xl border border-ink-200">
        <ProductImage image={images[0] ?? null} fallbackAlt={name} aspect="aspect-[4/3] sm:aspect-square" fit="object-contain sm:object-cover" sizes="(min-width: 1024px) 50vw, 100vw" preload />
      </div>
    );
  }

  function show(index: number) {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  }

  return (
    <div className="space-y-3" aria-roledescription="galerie" aria-label={`Photos de ${name}`}>
      <div className="relative">
        <div
          ref={track}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl border border-ink-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(event) => {
            const el = event.currentTarget;
            setCurrent(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {images.map((image, i) => (
            <div
              key={image.id}
              className="w-full shrink-0 snap-center"
              role="group"
              aria-roledescription="photo"
              aria-label={`${i + 1} sur ${images.length}`}
            >
              <ProductImage image={image} fallbackAlt={name} aspect="aspect-[4/3] sm:aspect-square" fit="object-contain sm:object-cover" sizes="(min-width: 1024px) 50vw, 100vw" preload={i === 0} />
            </div>
          ))}
        </div>
        <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white" aria-hidden>
          {current + 1} / {images.length}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {images.map((image, i) => (
          <button
            key={image.id}
            type="button"
            onClick={() => show(i)}
            aria-label={`Afficher la photo ${i + 1}`}
            aria-current={i === current}
            className={`overflow-hidden rounded-xl border-2 transition-colors ${
              i === current ? "border-primary-600" : "border-ink-200 hover:border-ink-400"
            }`}
          >
            <ProductImage image={image} fallbackAlt={name} sizes="20vw" />
          </button>
        ))}
      </div>
    </div>
  );
}
