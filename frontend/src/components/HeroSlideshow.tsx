"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

export type Slide = {
  src: StaticImageData;
  alt: string;
  /** Position de recadrage (object-position) pour garder le sujet visible. */
  position?: string;
};

type Props = {
  slides: Slide[];
  children: React.ReactNode;
  /** Délai entre deux photos en défilement automatique (ms). */
  interval?: number;
};

const SWIPE_THRESHOLD = 50;

/**
 * Bannière d'accueil en diaporama : flèches, points, glisser à la souris ou au doigt,
 * flèches du clavier. Le défilement automatique s'arrête au survol, au focus,
 * et ne démarre pas si l'utilisateur préfère réduire les animations.
 */
export function HeroSlideshow({ slides, children, interval = 6000 }: Props) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStart = useRef<number | null>(null);
  const count = slides.length;

  const goTo = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);
  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(next, interval);
    return () => window.clearInterval(timer);
  }, [paused, count, interval, next, index]);

  function onPointerDown(event: React.PointerEvent) {
    // Ne pas détourner les clics sur les liens et boutons du texte.
    if ((event.target as HTMLElement).closest("a, button")) return;
    dragStart.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent) {
    if (dragStart.current !== null) setDragOffset(event.clientX - dragStart.current);
  }

  function endDrag() {
    if (dragStart.current === null) return;
    if (dragOffset > SWIPE_THRESHOLD) prev();
    else if (dragOffset < -SWIPE_THRESHOLD) next();
    dragStart.current = null;
    setDragOffset(0);
  }

  return (
    <section
      className="relative isolate touch-pan-y select-none overflow-hidden bg-black text-white"
      aria-roledescription="carrousel"
      aria-label="Nos solutions en images"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") prev();
        if (event.key === "ArrowRight") next();
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* Photos visibles en entier : au-dessus du texte sur mobile (format 3:2),
          moitié droite de la bannière sur grand écran, sans voile par-dessus. */}
      <div className="relative aspect-3/2 overflow-hidden sm:aspect-2/1 lg:absolute lg:inset-y-0 lg:left-1/2 lg:right-0 lg:aspect-auto">
        <div
          className={`absolute inset-0 flex ${dragOffset ? "" : "transition-transform duration-700 ease-out motion-reduce:transition-none"}`}
          style={{ transform: `translateX(calc(${-index * 100}% + ${dragOffset}px))` }}
        >
          {slides.map((slide, i) => (
            <div
              key={slide.src.src}
              className="relative h-full w-full shrink-0"
              role="group"
              aria-roledescription="diapositive"
              aria-label={`${i + 1} sur ${count}`}
              aria-hidden={i !== index}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                preload={i === 0}
                sizes="(min-width: 1024px) 50vw, 100vw"
                draggable={false}
                className="object-cover"
                style={{ objectPosition: slide.position ?? "center" }}
              />
            </div>
          ))}
        </div>
        {/* Fondu discret entre le fond noir du texte et la photo. */}
        <div className="absolute inset-y-0 left-0 hidden w-24 bg-linear-to-r from-black to-transparent lg:block" aria-hidden />
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Photo précédente"
              className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-primary-600 hover:ring-primary-600 sm:flex"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Photo suivante"
              className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-primary-600 hover:ring-primary-600 sm:flex"
            >
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
            <div className="absolute inset-x-0 bottom-5 flex justify-center gap-2">
              {slides.map((slide, i) => (
                <button
                  key={slide.src.src}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Afficher la photo ${i + 1}`}
                  aria-current={i === index}
                  className={`h-2.5 rounded-full transition-all ${i === index ? "w-8 bg-primary-600" : "w-2.5 bg-white/60 hover:bg-white"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {children}
    </section>
  );
}
