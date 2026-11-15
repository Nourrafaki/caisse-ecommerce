"use client";

import { ChevronDown, Menu, MessageCircle, Phone, Search, ShoppingCart, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { CONTACT, NAV_LINKS, SITE_NAME, telHref, WHATSAPP_HREF } from "@/lib/site";
import type { CategoryRef } from "@/lib/types";
import { useModalDialog } from "@/lib/useModalDialog";

import { useCart } from "./CartProvider";
import { CategoriesMenu } from "./CategoriesMenu";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";
import { SearchAutocomplete } from "./SearchAutocomplete";

const NAV_LINK_CLASSES = {
  className:
    "relative whitespace-nowrap px-3 py-2 text-sm font-semibold transition-colors after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[3px] after:rounded-full after:bg-primary-600 after:transition-transform after:duration-200",
  activeClassName: "text-primary-600 after:scale-x-100",
  inactiveClassName: "text-ink-700 after:scale-x-0 hover:text-primary-600 hover:after:scale-x-100",
};

const ICON_BUTTON =
  "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-700 transition-colors hover:bg-ink-100";

export function Header({ categories }: { categories: CategoryRef[] }) {
  const { itemCount, ready } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const dialog = useModalDialog(menuOpen);
  const scrolled = useScrolled();
  const bump = useBumpOnIncrease(ready ? itemCount : null);

  // Le panneau n'existe que sur mobile : on le ferme si l'écran s'élargit.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const onChange = () => desktop.matches && setMenuOpen(false);
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  const close = () => setMenuOpen(false);
  const cartLabel = ready && itemCount > 0 ? `Panier, ${itemCount} article${itemCount > 1 ? "s" : ""}` : "Panier";

  return (
    <header
      className={`sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] backdrop-blur transition-[background-color,box-shadow,border-color] duration-300 ${
        scrolled ? "border-transparent bg-white/90 shadow-lg shadow-ink-900/10" : "border-ink-200 bg-white shadow-sm shadow-ink-900/5"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-0.5 px-1.5 sm:gap-1 sm:px-6 md:gap-6">
        <button
          type="button"
          className={`${ICON_BUTTON} md:hidden`}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label="Ouvrir le menu"
          onClick={() => setMenuOpen(true)}
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>

        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-2 font-bold text-ink-950 md:gap-2.5"
          aria-label={`${SITE_NAME} — accueil`}
        >
          <Logo transparent size={36} className="transition-transform duration-300 hover:-rotate-6 hover:scale-110 md:h-10 md:w-10" />
          <span className="truncate text-[15px] tracking-tight min-[360px]:text-base sm:text-lg">{SITE_NAME}</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Navigation principale">
          <NavLinks links={NAV_LINKS.slice(0, 1)} {...NAV_LINK_CLASSES} />
          <CategoriesMenu categories={categories}>
            <NavLinks links={NAV_LINKS.slice(1, 2)} {...NAV_LINK_CLASSES} />
          </CategoriesMenu>
          <NavLinks links={NAV_LINKS.slice(2)} {...NAV_LINK_CLASSES} />
        </nav>

        <div className="ml-auto flex items-center md:gap-2">
          <div className="mr-2 hidden w-64 lg:block xl:w-80">
            <SearchAutocomplete id="desktop-search" onSubmit={() => {}} />
          </div>
          <button
            type="button"
            className={`${ICON_BUTTON} md:hidden`}
            aria-expanded={searchOpen}
            aria-controls="mobile-search"
            aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un produit"}
            onClick={() => setSearchOpen((open) => !open)}
          >
            {searchOpen ? <X className="h-6 w-6" aria-hidden /> : <Search className="h-6 w-6" aria-hidden />}
          </button>
          <Link href="/panier" className={`${ICON_BUTTON} group`} aria-label={cartLabel}>
            <ShoppingCart
              className={`h-6 w-6 transition-transform group-hover:-rotate-6 group-hover:scale-110 ${bump ? "animate-cart-bump" : ""}`}
              strokeWidth={1.8}
              aria-hidden
            />
            {ready && itemCount > 0 && (
              <span
                className={`absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1 text-xs font-bold text-white ring-2 ring-white ${bump ? "animate-badge-pop" : ""}`}
                aria-hidden
              >
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </Link>
          {/* Masqué sur tablette (768-1023 px) : la place manque et « Demande de devis » est déjà dans le menu. */}
          <Link href="/devis" className="btn btn-primary ml-1 hidden whitespace-nowrap sm:inline-flex md:hidden lg:inline-flex">
            Devis gratuit
          </Link>
        </div>
      </div>

      {searchOpen && (
        <div id="mobile-search" className="border-t border-ink-200 bg-white px-3 py-2.5 md:hidden">
          <SearchAutocomplete id="header-search" onSubmit={() => setSearchOpen(false)} autoFocus />
        </div>
      )}

      <dialog
        ref={dialog}
        id="mobile-menu"
        aria-label="Menu"
        onClose={close}
        onClick={(event) => {
          // Un clic sur le fond (hors du panneau) referme le menu.
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(22rem,88vw)] max-w-none -translate-x-full bg-white p-0 text-ink-900 shadow-2xl transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-black/50 open:translate-x-0 motion-reduce:transition-none starting:open:-translate-x-full"
      >
        <div className="flex h-full flex-col pb-[max(1rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink-200 pl-4 pr-2">
            <Link href="/" onClick={close} className="flex items-center gap-2 font-bold text-ink-950">
              <Logo transparent size={32} />
              {SITE_NAME}
            </Link>
            <button type="button" className={ICON_BUTTON} aria-label="Fermer le menu" onClick={close}>
              <X className="h-6 w-6" aria-hidden />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            <SearchAutocomplete id="menu-search" onSubmit={close} />

            <nav className="mt-4 flex flex-col" aria-label="Navigation mobile">
              <NavLinks
                links={NAV_LINKS.slice(0, 2)}
                className="flex min-h-12 items-center rounded-lg px-3 text-base font-medium"
                activeClassName="bg-ink-100 text-primary-600"
                inactiveClassName="text-ink-900 hover:bg-ink-50"
                onNavigate={close}
              />
              {categories.length > 0 && (
                <details className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-base font-medium text-ink-900 hover:bg-ink-50 [&::-webkit-details-marker]:hidden">
                    Catégories
                    <ChevronDown className="h-5 w-5 text-ink-500 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="mb-1 ml-3 border-l border-ink-200 pl-2">
                    {categories.map((category) => (
                      <li key={category.slug}>
                        <Link
                          href={`/catalogue?categorie=${category.slug}`}
                          onClick={close}
                          className="flex min-h-11 items-center rounded-lg px-3 text-[15px] text-ink-700 hover:bg-ink-50 hover:text-primary-600"
                        >
                          {category.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <NavLinks
                links={NAV_LINKS.slice(2)}
                className="flex min-h-12 items-center rounded-lg px-3 text-base font-medium"
                activeClassName="bg-ink-100 text-primary-600"
                inactiveClassName="text-ink-900 hover:bg-ink-50"
                onNavigate={close}
              />
              <Link
                href="/panier"
                onClick={close}
                className="flex min-h-12 items-center justify-between rounded-lg px-3 text-base font-medium text-ink-900 hover:bg-ink-50"
              >
                Panier
                {ready && itemCount > 0 && (
                  <span className="rounded-full bg-primary-600 px-2 py-0.5 text-xs font-bold text-white">{itemCount}</span>
                )}
              </Link>
            </nav>
          </div>

          <div className="shrink-0 space-y-3 border-t border-ink-200 px-4 pt-4">
            <Link href="/devis" onClick={close} className="btn btn-primary w-full py-3 text-base">
              Demander un devis gratuit
            </Link>
            {CONTACT.phone && (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={telHref(CONTACT.phone)}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ink-50 text-sm font-semibold text-ink-900"
                >
                  <Phone className="h-4 w-4" aria-hidden />
                  Appeler
                </a>
                <a
                  href={WHATSAPP_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-success-600/10 text-sm font-semibold text-success-600"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}

/** Vrai dès que la page a défilé : la barre devient plus marquée. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return scrolled;
}

/**
 * Vrai pendant 600 ms quand la valeur augmente (article ajouté au panier).
 * null = panier pas encore relu : la 1re valeur connue ne déclenche pas d'animation.
 */
function useBumpOnIncrease(value: number | null) {
  const previous = useRef(value);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    const increased = value !== null && previous.current !== null && value > previous.current;
    previous.current = value;
    if (!increased) return;
    setBump(true);
    const timer = window.setTimeout(() => setBump(false), 600);
    return () => window.clearTimeout(timer);
  }, [value]);
  return bump;
}
