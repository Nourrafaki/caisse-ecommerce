import { ArrowRight, AtSign, Clock, FileText, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Truck, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/Logo";
import { PageHeader } from "@/components/PageHeader";
import { CONTACT, SOCIAL_LINKS, telHref, WHATSAPP_HREF } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contactez nos conseillers pour toute question sur nos caisses enregistreuses et notre matériel POS au Maroc.",
  alternates: { canonical: "/contact" },
};

const mapHref = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

type Channel = { label: string; value: string; Icon: typeof Phone; href?: string; action?: string; external?: boolean };

const CHANNELS: Channel[] = [
  { label: "Téléphone", value: CONTACT.phone, Icon: Phone, href: telHref(CONTACT.phone), action: "Appeler" },
  { label: "WhatsApp", value: CONTACT.phone, Icon: MessageCircle, href: WHATSAPP_HREF, action: "Écrire sur WhatsApp", external: true },
  { label: "E-mail", value: CONTACT.email, Icon: Mail, href: `mailto:${CONTACT.email}`, action: "Écrire" },
  { label: "Adresse", value: CONTACT.address, Icon: MapPin, href: mapHref(CONTACT.address), action: "Voir sur la carte", external: true },
  { label: "Horaires", value: CONTACT.hours, Icon: Clock },
  ...SOCIAL_LINKS.map((link) => ({
    label: link.label,
    value: `@${link.href.replace(/\/+$/, "").split("/").pop()}`,
    Icon: AtSign,
    href: link.href,
    action: "Suivre",
    external: true,
  })),
].filter((channel) => channel.value);

const REASONS = [
  { Icon: FileText, title: "Devis gratuit sous 24 h", text: "Une proposition chiffrée adaptée à votre activité." },
  { Icon: Wrench, title: "Installation et formation", text: "Mise en service et prise en main sur demande." },
  { Icon: Truck, title: "Livraison partout au Maroc", text: "Gratuite, avec paiement à la livraison." },
  { Icon: ShieldCheck, title: "Service après-vente", text: "Un interlocuteur pour vos questions après l'achat." },
];

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Contactez-nous"
        description="Une question sur un produit, une installation ou le service après-vente ? Notre équipe vous répond."
      >
        <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row">
          {CONTACT.phone && (
            <a href={telHref(CONTACT.phone)} className="btn btn-primary min-h-11">
              <Phone className="h-4 w-4" aria-hidden />
              Appeler le {CONTACT.phone}
            </a>
          )}
          <Link href="/devis" className="btn btn-light min-h-11">
            Demander un devis gratuit
          </Link>
        </div>
      </PageHeader>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-[1.35fr_1fr]">
        <section aria-labelledby="coordonnees">
          <h2 id="coordonnees" className="section-title text-xl sm:text-2xl">
            Nos coordonnées
          </h2>
          {CHANNELS.length > 0 ? (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4">
              {CHANNELS.map(({ label, value, Icon, href, action, external }) => {
                const body = (
                  <>
                    <span className="icon-tile">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-ink-500">{label}</span>
                      <span className="mt-1 block break-words font-semibold text-ink-950">
                        {/* Retour à la ligne avant « @ » plutôt qu'au milieu du domaine. */}
                        {value.indexOf("@") > 0 ? (
                          <>
                            {value.slice(0, value.indexOf("@"))}
                            <wbr />
                            {value.slice(value.indexOf("@"))}
                          </>
                        ) : (
                          value
                        )}
                      </span>
                      {action && (
                        <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary-600">
                          {action}
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                        </span>
                      )}
                    </span>
                  </>
                );
                // Icône au-dessus du texte à partir de sm : toute la largeur pour l'e-mail, sur une ligne.
                const card = "group flex h-full items-start gap-4 rounded-2xl border border-ink-200 bg-white p-5 sm:flex-col sm:p-6";
                return (
                  <li key={label}>
                    {href ? (
                      <a
                        href={href}
                        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className={`${card} transition duration-200 hover:-translate-y-0.5 hover:border-primary-600/40 hover:shadow-xl hover:shadow-ink-900/5`}
                      >
                        {body}
                      </a>
                    ) : (
                      <div className={card}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-ink-200 bg-white p-6 text-ink-700">
              <p className="font-semibold text-ink-950">Nos coordonnées seront bientôt publiées.</p>
              <p className="mt-2 text-sm">En attendant, le formulaire de demande de devis est le moyen le plus rapide de nous joindre.</p>
            </div>
          )}
        </section>

        <aside className="relative isolate overflow-hidden rounded-2xl bg-black p-6 text-white sm:p-8">
          <div aria-hidden className="absolute -right-20 -top-24 -z-10 h-64 w-64 rounded-full bg-primary-600/30 blur-3xl" />
          <Logo size={56} onDark />
          <h2 className="mt-6 text-2xl font-bold">Un projet d&apos;équipement ?</h2>
          <p className="mt-3 text-white/85">
            Pour recevoir une proposition chiffrée (matériel, installation, formation), le plus rapide est de remplir notre formulaire
            de devis : il nous donne toutes les informations utiles.
          </p>
          <ul className="mt-6 space-y-4">
            {REASONS.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-white/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link href="/devis" className="btn btn-primary mt-7 min-h-11 w-full sm:w-auto">
            Demander un devis gratuit
          </Link>
        </aside>
      </div>
    </>
  );
}
