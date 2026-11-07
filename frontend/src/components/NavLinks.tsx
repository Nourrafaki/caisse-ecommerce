"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { NAV_LINKS } from "@/lib/site";

type Props = {
  className: string;
  activeClassName: string;
  inactiveClassName: string;
  onNavigate?: () => void;
  /** Sous-ensemble des liens à afficher (tous par défaut). */
  links?: readonly (typeof NAV_LINKS)[number][];
};

/**
 * Liens de navigation avec surlignage de la page courante.
 * usePathname() dépend de l'URL : avec Cache Components il doit être sous <Suspense>,
 * le fallback (liens sans surlignage) fait partie de la coquille statique.
 */
export function NavLinks(props: Props) {
  return (
    <Suspense fallback={<LinkList {...props} pathname={null} />}>
      <ActiveLinkList {...props} />
    </Suspense>
  );
}

function ActiveLinkList(props: Props) {
  return <LinkList {...props} pathname={usePathname()} />;
}

function LinkList({ className, activeClassName, inactiveClassName, onNavigate, links = NAV_LINKS, pathname }: Props & { pathname: string | null }) {
  const isActive = (href: string) =>
    pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return links.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      onClick={onNavigate}
      aria-current={isActive(link.href) ? "page" : undefined}
      className={`${className} ${isActive(link.href) ? activeClassName : inactiveClassName}`}
    >
      {link.label}
    </Link>
  ));
}
