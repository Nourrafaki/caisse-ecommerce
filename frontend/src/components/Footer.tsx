import Link from "next/link";

import { CONTACT, NAV_LINKS, SITE_NAME, telHref } from "@/lib/site";

import { Logo } from "./Logo";

// Zone tactile de 44 px sur mobile, liens compacts sur ordinateur.
const FOOTER_LINK = "inline-flex min-h-11 items-center hover:text-white sm:min-h-0";

export function Footer() {
  return (
    <footer className="mt-14 bg-black text-ink-300 sm:mt-20">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:gap-10 sm:px-6 sm:py-12 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 text-lg font-bold text-white">
            <Logo onDark />
            {SITE_NAME}
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/80">
            Solutions d&apos;encaissement pour commerces, restaurants et entreprises partout au Maroc.
          </p>
        </div>
        <nav aria-label="Liens du pied de page">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Navigation</h2>
          <ul className="mt-2 text-sm sm:mt-4 sm:space-y-2">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={FOOTER_LINK}>
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/panier" className={FOOTER_LINK}>
                Panier
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Contact</h2>
          <ul className="mt-2 text-sm sm:mt-4 sm:space-y-2">
            {CONTACT.phone && (
              <li>
                <a href={telHref(CONTACT.phone)} className={FOOTER_LINK}>
                  {CONTACT.phone}
                </a>
              </li>
            )}
            {CONTACT.email && (
              <li>
                <a href={`mailto:${CONTACT.email}`} className={FOOTER_LINK}>
                  {CONTACT.email}
                </a>
              </li>
            )}
            {CONTACT.hours && <li className="py-2 sm:py-0">{CONTACT.hours}</li>}
            <li>
              <Link href="/contact" className={FOOTER_LINK}>
                Nous contacter
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-center text-xs text-white/60">
        © {SITE_NAME} — Prix affichés en dirhams marocains (MAD), TTC. Paiement à la livraison.
      </div>
    </footer>
  );
}
