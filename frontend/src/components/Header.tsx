"use client";

import Link from "next/link";
import { useState } from "react";

import { SITE_NAME } from "@/lib/site";

import { useCart } from "./CartProvider";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";

export function Header() {
  const { itemCount, ready } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-ink-950" aria-label={`${SITE_NAME} — accueil`}>
          <Logo transparent />
          <span className="text-lg tracking-tight">{SITE_NAME}</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Navigation principale">
          <NavLinks
            className="rounded-md px-3 py-2 text-sm font-medium transition-colors"
            activeClassName="bg-ink-100 text-primary-600"
            inactiveClassName="text-ink-700 hover:text-primary-600"
          />
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/panier" className="relative rounded-lg p-2 text-ink-700 hover:bg-ink-100" aria-label="Panier">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L21 8H6.2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="10" cy="20" r="1.3" />
              <circle cx="17" cy="20" r="1.3" />
            </svg>
            {ready && itemCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1 text-xs font-bold text-white">
                {itemCount}
              </span>
            )}
          </Link>
          <Link href="/devis" className="btn btn-primary hidden sm:inline-flex">
            Devis gratuit
          </Link>
          <button
            type="button"
            className="rounded-lg p-2 text-ink-700 hover:bg-ink-100 md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label="Ouvrir le menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              {menuOpen ? <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobile-menu" className="border-t border-ink-200 bg-white px-4 py-3 md:hidden" aria-label="Navigation mobile">
          <NavLinks
            className="block rounded-md px-3 py-2.5 text-base font-medium"
            activeClassName="bg-ink-100 text-primary-600"
            inactiveClassName="text-ink-700"
            onNavigate={() => setMenuOpen(false)}
          />
        </nav>
      )}
    </header>
  );
}
