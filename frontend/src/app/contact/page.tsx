import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/Logo";
import { PageHeader } from "@/components/PageHeader";
import { CONTACT, telHref } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contactez nos conseillers pour toute question sur nos caisses enregistreuses et notre matériel POS au Maroc.",
  alternates: { canonical: "/contact" },
};

const CHANNELS = [
  { label: "Téléphone", value: CONTACT.phone, href: telHref(CONTACT.phone) },
  { label: "E-mail", value: CONTACT.email, href: `mailto:${CONTACT.email}` },
  { label: "Adresse", value: CONTACT.address },
  { label: "Horaires", value: CONTACT.hours },
].filter((channel) => channel.value);

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Contactez-nous"
        description="Une question sur un produit, une installation ou le service après-vente ? Notre équipe vous répond."
      />
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-2">
        {CHANNELS.length > 0 ? (
          <dl className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {CHANNELS.map((channel) => (
              <div key={channel.label} className="rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500">{channel.label}</dt>
                <dd className="mt-1.5 break-words font-semibold text-ink-950 sm:mt-2">
                  {channel.href ? (
                    <a href={channel.href} className="-my-2 inline-block py-2 hover:underline">
                      {channel.value}
                    </a>
                  ) : (
                    channel.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-6 text-ink-700">
            <p className="font-semibold text-ink-950">Nos coordonnées seront bientôt publiées.</p>
            <p className="mt-2 text-sm">En attendant, le formulaire de demande de devis est le moyen le plus rapide de nous joindre.</p>
          </div>
        )}
        <div className="rounded-2xl bg-black p-6 text-white sm:p-8">
          <Logo size={56} onDark />
          <h2 className="mt-6 text-2xl font-bold">Un projet d&apos;équipement ?</h2>
          <p className="mt-3 text-white/85">
            Pour recevoir une proposition chiffrée (matériel, installation, formation), le plus rapide est de remplir notre formulaire
            de devis : il nous donne toutes les informations utiles.
          </p>
          <Link href="/devis" className="btn btn-primary mt-6 min-h-11 w-full sm:w-auto">
            Demander un devis gratuit
          </Link>
        </div>
      </div>
    </>
  );
}
