export const SITE_NAME = "Leader Caisse";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/devis", label: "Demande de devis" },
  { href: "/contact", label: "Contact" },
] as const;

// Coordonnées fictives à remplacer par les vraies avant la mise en ligne.
export const CONTACT = {
  phone: "+212 5 00 00 00 00",
  email: "contact@exemple.ma",
  address: "Adresse à compléter, Casablanca",
  hours: "Lundi – Samedi, 9h – 19h",
};
