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

/** Lien WhatsApp (wa.me) à partir d'un numéro marocain écrit « 06… », « 07… » ou « +212… ». */
export function whatsappHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const international = digits.startsWith("0") ? `212${digits.slice(1)}` : digits;
  return `https://wa.me/${international}`;
}

export const WHATSAPP_HREF = CONTACT.phone ? whatsappHref(CONTACT.phone) : "";

/**
 * Identité légale de l'entreprise (mentions légales, CGV, confidentialité). Comme CONTACT :
 * uniquement depuis la configuration, jamais inventée. Une valeur absente est signalée en
 * développement et masquée en production (voir components/LegalPage.tsx).
 */
const clean = (value: string | undefined) => value?.trim() ?? "";

/** Auto-entrepreneur : ni capital social ni RC (inscription au registre national de l'auto-entrepreneur). */
export const IS_AUTO_ENTREPRENEUR = /auto[\s-]?entrepreneur/i.test(clean(process.env.NEXT_PUBLIC_LEGAL_FORM));

export const LEGAL = {
  company: { label: IS_AUTO_ENTREPRENEUR ? "Nom commercial" : "Raison sociale", env: "NEXT_PUBLIC_LEGAL_COMPANY", value: clean(process.env.NEXT_PUBLIC_LEGAL_COMPANY) },
  form: { label: "Forme juridique", env: "NEXT_PUBLIC_LEGAL_FORM", value: clean(process.env.NEXT_PUBLIC_LEGAL_FORM) },
  capital: { label: "Capital social", env: "NEXT_PUBLIC_LEGAL_CAPITAL", value: clean(process.env.NEXT_PUBLIC_LEGAL_CAPITAL) },
  address: { label: IS_AUTO_ENTREPRENEUR ? "Adresse" : "Siège social", env: "NEXT_PUBLIC_LEGAL_ADDRESS", value: clean(process.env.NEXT_PUBLIC_LEGAL_ADDRESS) || CONTACT.address },
  rc: { label: "Registre du commerce (RC)", env: "NEXT_PUBLIC_LEGAL_RC", value: clean(process.env.NEXT_PUBLIC_LEGAL_RC) },
  ice: { label: "Identifiant commun de l'entreprise (ICE)", env: "NEXT_PUBLIC_LEGAL_ICE", value: clean(process.env.NEXT_PUBLIC_LEGAL_ICE) },
  taxId: { label: "Identifiant fiscal (IF)", env: "NEXT_PUBLIC_LEGAL_IF", value: clean(process.env.NEXT_PUBLIC_LEGAL_IF) },
  patente: { label: "Taxe professionnelle (patente)", env: "NEXT_PUBLIC_LEGAL_PATENTE", value: clean(process.env.NEXT_PUBLIC_LEGAL_PATENTE) },
  court: { label: "Ville du tribunal compétent", env: "NEXT_PUBLIC_LEGAL_COURT_CITY", value: clean(process.env.NEXT_PUBLIC_LEGAL_COURT_CITY) },
  cndp: { label: "Déclaration CNDP", env: "NEXT_PUBLIC_LEGAL_CNDP", value: clean(process.env.NEXT_PUBLIC_LEGAL_CNDP) },
  hostName: { label: "Hébergeur", env: "NEXT_PUBLIC_HOST_NAME", value: clean(process.env.NEXT_PUBLIC_HOST_NAME) },
  hostAddress: { label: "Adresse de l'hébergeur", env: "NEXT_PUBLIC_HOST_ADDRESS", value: clean(process.env.NEXT_PUBLIC_HOST_ADDRESS) },
  phone: { label: "Téléphone", env: "NEXT_PUBLIC_SHOP_PHONE", value: CONTACT.phone },
  email: { label: "E-mail", env: "NEXT_PUBLIC_SHOP_EMAIL", value: CONTACT.email },
};

/** Réseaux sociaux (URL complètes) ; un lien absent n'est pas affiché. */
export const SOCIAL_LINKS = [
  { label: "Instagram", href: clean(process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM) },
  { label: "Facebook", href: clean(process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK) },
].filter((link) => link.href);

export type LegalField = (typeof LEGAL)[keyof typeof LEGAL];

/** Date de dernière mise à jour des pages légales (à changer à chaque modification du texte). */
export const LEGAL_UPDATED = "11 novembre 2026";

export const LEGAL_LINKS = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/cgv", label: "Conditions générales de vente" },
  { href: "/confidentialite", label: "Confidentialité et cookies" },
] as const;
