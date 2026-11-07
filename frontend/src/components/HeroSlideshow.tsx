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

/** Sans animation, la transition ne se termine jamais : on boucle directement. */
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Bannière d'accueil en diaporama : flèches, points, glisser à la souris ou au doigt,
 * flèches du clavier. Le défilement automatique s'arrête au survol, au focus,
 * et ne démarre pas si l'utilisateur préfère réduire les animations.
 */
export function HeroSlideshow({ slides, children, interval = 6000 }: Props) {
  // Boucle infinie : copie de la dernière photo au début et de la première à la fin.
  // On glisse sur la copie, puis on saute sans animation sur la vraie photo.
  const [position, setPosition] = useState(1);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStart = useRef<number | null>(null);
  const count = slides.length;
  const loop = count > 1 ? [slides[count - 1], ...slides, slides[0]] : slides;
  const index = count > 1 ? (position - 1 + count) % count : 0;

  const goTo = useCallback((i: number) => {
    setAnimate(true);
    setPosition(i + 1);
  }, []);
  const prev = useCallback(() => {
    setAnimate(true);
    setPosition((p) => (reducedMotion() ? ((p - 2 + count) % count) + 1 : Math.max(p - 1, 0)));
  }, [count]);
  const next = useCallback(() => {
    setAnimate(true);
    setPosition((p) => (reducedMotion() ? (p % count) + 1 : Math.min(p + 1, count + 1)));
  }, [count]);

  function onTransitionEnd(event: React.TransitionEvent) {
    if (event.target !== event.currentTarget) return;
    if (position === 0 || position === count + 1) {
      setAnimate(false);
      setPosition(position === 0 ? count : 1);
    }
  }

  // Réactive l'animation juste après le saut invisible.
  useEffect(() => {
    if (animate) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(frame);
  }, [animate]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (reducedMotion()) return;
    const timer = window.setInterval(next, interval);
    return () => window.clearInterval(timer);
  }, [paused, count, interval, next, position]);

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
      {/* Photos en plein fond de la bannière. */}
      <div className="absolute inset-0 -z-20 overflow-hidden">
        <div
          className={`absolute inset-0 flex ${animate && !dragOffset ? "transition-transform duration-700 ease-out motion-reduce:transition-none" : ""}`}
          style={{ transform: `translateX(calc(${-(count > 1 ? position : 0) * 100}% + ${dragOffset}px))` }}
          onTransitionEnd={onTransitionEnd}
        >
          {loop.map((slide, i) => (
            <div
              key={`${i}-${slide.src.src}`}
              className="relative h-full w-full shrink-0"
              role="group"
              aria-roledescription="diapositive"
              aria-label={`${((i - 1 + count) % count) + 1} sur ${count}`}
              aria-hidden={i !== position}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                preload={i === (count > 1 ? 1 : 0)}
                fetchPriority={i === (count > 1 ? 1 : 0) ? "high" : "low"}
                sizes="100vw"
                draggable={false}
                className="object-cover"
                style={{ objectPosition: slide.position ?? "center" }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Voile léger : assombrit seulement la zone du texte pour qu'il reste lisible,
          tout en laissant les photos bien visibles. */}
      <div
        className="absolute inset-0 -z-10 bg-black/45 lg:bg-transparent lg:bg-linear-to-r lg:from-black/70 lg:via-black/25 lg:to-transparent"
        aria-hidden
      />

      {children}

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
          {/* Zone tactile de 44 px autour de chaque point, le point visible reste petit. */}
          <div className="absolute inset-x-0 bottom-1 flex justify-center">
            {slides.map((slide, i) => (
              <button
                key={slide.src.src}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Afficher la photo ${i + 1}`}
                aria-current={i === index}
                className="group flex h-11 min-w-7 items-center justify-center px-1"
              >
                <span
                  className={`block h-2.5 rounded-full transition-all ${i === index ? "w-8 bg-primary-600" : "w-2.5 bg-white/60 group-hover:bg-white"}`}
                  aria-hidden
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
