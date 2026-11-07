export const SITE_NAME = "Leader Caisse";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/devis", label: "Demande de devis" },
  { href: "/contact", label: "Contact" },
] as const;

/**
 * Coordonnées commerciales : uniquement depuis la configuration (.env.local en local,
 * variables d'environnement au build en production). Une valeur absente n'est pas
 * affichée : le site ne publie jamais de coordonnées inventées.
 */
export const CONTACT = {
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE?.trim() ?? "",
  email: process.env.NEXT_PUBLIC_SHOP_EMAIL?.trim() ?? "",
  address: process.env.NEXT_PUBLIC_SHOP_ADDRESS?.trim() ?? "",
  hours: process.env.NEXT_PUBLIC_SHOP_HOURS?.trim() ?? "",
};

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
