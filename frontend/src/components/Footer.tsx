import Link from "next/link";

import { CONTACT, NAV_LINKS, SITE_NAME } from "@/lib/site";

import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-20 bg-brand-900 text-brand-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 text-lg font-bold text-white">
            <Logo />
            {SITE_NAME}
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-brand-100/80">
            Solutions d&apos;encaissement pour commerces, restaurants et entreprises partout au Maroc.
          </p>
        </div>
        <nav aria-label="Liens du pied de page">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Navigation</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/panier" className="hover:text-white">
                Panier
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Contact</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li>{CONTACT.phone}</li>
            <li>{CONTACT.email}</li>
            <li>{CONTACT.hours}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-brand-100/60">
        © {SITE_NAME} — Prix affichés en dirhams marocains (MAD), TTC. Site de démonstration.
      </div>
    </footer>
  );
}
