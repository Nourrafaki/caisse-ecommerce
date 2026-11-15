"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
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
  // Pause demandée avec le bouton (prioritaire sur le survol) : obligatoire pour un contenu qui défile seul.
  const [stopped, setStopped] = useState(false);
  const running = !paused && !stopped;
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
    if (!running || count < 2) return;
    if (reducedMotion()) return;
    const timer = window.setInterval(next, interval);
    return () => window.clearInterval(timer);
  }, [running, count, interval, next, position]);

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
      {/* Photos : en haut sur mobile (format 16:9 compact, texte en dessous) ; sur grand écran,
          à droite, fondues dans le noir à gauche où se trouve le texte. Ainsi le texte ne
          recouvre jamais les personnes ni les caisses. */}
      <div className="relative -z-20 aspect-[16/10] w-full overflow-hidden sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[66%]">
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
              {/* Léger zoom lent sur la photo affichée (effet « Ken Burns »). */}
              <div
                className={`absolute inset-0 motion-reduce:transform-none motion-reduce:transition-none ${
                  i === position ? "scale-[1.03] transition-transform ease-out" : "scale-100 transition-transform duration-700"
                }`}
                style={i === position ? { transitionDuration: `${interval + 1500}ms` } : undefined}
              >
                <Image
                  src={slide.src}
                  alt={slide.alt}
                  fill
                  quality={90}
                  preload={i === (count > 1 ? 1 : 0)}
                  fetchPriority={i === (count > 1 ? 1 : 0) ? "high" : "low"}
                  sizes="100vw"
                  draggable={false}
                  className="object-cover"
                  style={{ objectPosition: slide.position ?? "center" }}
                />
              </div>
            </div>
          ))}
        </div>
        {/* Fondu de la photo dans le noir : vers le bas sur mobile (texte en dessous),
            vers la gauche sur grand écran (texte à gauche). La photo reste nette ailleurs. */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-black to-transparent lg:inset-y-0 lg:left-0 lg:right-auto lg:h-full lg:w-2/5 lg:bg-linear-to-r"
          aria-hidden
        />
        {/* Dégradé bas sur grand écran : points de navigation lisibles sur toutes les photos. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-24 bg-linear-to-t from-black/60 to-transparent lg:block" aria-hidden />
      </div>

      {children}

      {count > 1 && (
        <>
          {/* Barre de commandes en bas de la photo (mobile comme grand écran), jamais sur le texte :
              flèches, compteur, points (zone tactile de 44 px, point visible plus petit) et pause. */}
          <div className="absolute inset-x-0 top-[calc(62.5vw-2.9rem)] flex items-center justify-center sm:top-[calc(56.25vw-2.9rem)] lg:top-auto lg:bottom-2 lg:left-[34%]">
            <button
              type="button"
              onClick={prev}
              aria-label="Photo précédente"
              className="group mr-1 flex h-11 w-11 items-center justify-center text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 ring-1 ring-white/40 backdrop-blur transition group-hover:scale-110 group-hover:bg-primary-600 group-hover:ring-primary-600">
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </span>
            </button>
            <span className="mr-2 hidden font-mono text-xs font-semibold tabular-nums text-white/85 sm:inline" aria-hidden>
              {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
            </span>
            {slides.map((slide, i) => (
              <button
                key={slide.src.src}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Afficher la photo ${i + 1}`}
                aria-current={i === index}
                className="group flex h-11 min-w-7 items-center justify-center px-1"
              >
                {i === index ? (
                  // Point actif : jauge qui se remplit jusqu'à la photo suivante.
                  <span className="relative block h-2.5 w-10 overflow-hidden rounded-full bg-white/35" aria-hidden>
                    <span
                      key={position}
                      className="absolute inset-0 origin-left animate-hero-progress rounded-full bg-primary-600 motion-reduce:animate-none"
                      style={{ animationDuration: `${interval}ms`, animationPlayState: running ? "running" : "paused" }}
                    />
                  </span>
                ) : (
                  <span className="block h-2.5 w-2.5 rounded-full bg-white/60 transition-all group-hover:scale-125 group-hover:bg-white" aria-hidden />
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setStopped((value) => !value)}
              aria-label={stopped ? "Reprendre le défilement des photos" : "Mettre le défilement en pause"}
              className="group ml-1 flex h-11 w-11 items-center justify-center text-white/85 transition hover:text-white"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full ring-1 ring-white/40 transition group-hover:bg-white/15 group-hover:ring-white">
                {stopped ? <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> : <Pause className="h-3.5 w-3.5 fill-current" aria-hidden />}
              </span>
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Photo suivante"
              className="group flex h-11 w-11 items-center justify-center text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 ring-1 ring-white/40 backdrop-blur transition group-hover:scale-110 group-hover:bg-primary-600 group-hover:ring-primary-600">
                <ChevronRight className="h-5 w-5" aria-hidden />
              </span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
