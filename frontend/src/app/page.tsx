import { Coffee, Croissant, Pill, ShoppingCart, Store } from "lucide-react";
import Link from "next/link";

import { HeroSlideshow, type Slide } from "@/components/HeroSlideshow";
import { ProductGrid } from "@/components/ProductCard";
import { getCategories, getProducts } from "@/lib/api";
import { SITE_NAME } from "@/lib/site";

import heroBeaute from "../../public/images/hero-beaute.jpg";
import heroBoutique from "../../public/images/hero-boutique.jpg";
import heroCafe from "../../public/images/hero-cafe.jpg";
import heroCaisse from "../../public/images/hero-caisse.jpeg";
import heroParapharmacie from "../../public/images/hero-parapharmacie.jpg";

const HERO_SLIDES: Slide[] = [
  { src: heroCaisse, alt: "Caissière encaissant un client sur une caisse tactile dans un commerce", position: "55% 50%" },
  { src: heroCafe, alt: "Barista souriante au comptoir d'un café", position: "65% 50%" },
  { src: heroBoutique, alt: "Caisse dans une boutique de mode", position: "40% 45%" },
  { src: heroParapharmacie, alt: "Encaissement souriant dans une parapharmacie", position: "25% 60%" },
  { src: heroBeaute, alt: "Accueil d'un salon de beauté", position: "40% 60%" },
];

const SECTORS = [
  { title: "Restaurants & cafés", text: "Prise de commande et tickets cuisine", Icon: Coffee },
  { title: "Commerces de détail", text: "Gestion du stock et codes-barres", Icon: Store },
  { title: "Supérettes", text: "Encaissement rapide à fort débit", Icon: ShoppingCart },
  { title: "Boulangeries", text: "Ventes au poids et à l'unité", Icon: Croissant },
  { title: "Pharmacies", text: "Suivi des lots et des dates de péremption", Icon: Pill },
];

const BENEFITS = [
  { title: "Livraison partout au Maroc", text: "Expédition rapide vers toutes les villes, offerte dès 2 000 MAD d'achat." },
  { title: "Installation et formation", text: "Mise en service de votre caisse et prise en main par votre équipe." },
  { title: "Garantie et SAV", text: "Matériel garanti et support technique réactif en français et en arabe." },
  { title: "Devis gratuit sous 24 h", text: "Une solution adaptée à votre activité : restaurant, commerce, supérette…" },
];

export default function HomePage() {
  return (
    <>
      <HeroSlideshow slides={HERO_SLIDES}>
        <div className="mx-auto flex max-w-7xl items-center px-4 py-20 sm:min-h-[560px] sm:px-16 lg:min-h-[680px] xl:min-h-[720px]">
          <div className="max-w-xl [text-shadow:0_2px_12px_rgb(0_0_0/0.6)]">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary-500">Matériel d&apos;encaissement professionnel</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              {SITE_NAME}, la solution idéale pour gérer votre point de vente
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/85">
              Caisses tactiles, terminaux, imprimantes de tickets et accessoires : tout pour encaisser plus vite, au meilleur prix en dirhams.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catalogue" className="btn btn-primary px-6 py-3 text-base">
                Voir le catalogue
              </Link>
              <Link href="/devis" className="btn btn-ghost-light px-6 py-3 text-base">
                Demander un devis
              </Link>
            </div>
          </div>
        </div>
      </HeroSlideshow>

      <section className="border-b border-ink-200 bg-ink-50">
        <h2 className="sr-only">Pour chaque activité</h2>
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-8 sm:grid-cols-3 sm:px-6 lg:grid-cols-5">
          {SECTORS.map(({ title, text, Icon }) => (
            <div key={title} className="flex flex-col gap-3 last:col-span-2 sm:last:col-span-1">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
              </span>
              <div>
                <dt className="font-semibold text-ink-950">{title}</dt>
                <dd className="mt-1 text-sm text-ink-500">{text}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      <CategoriesSection />
      <FeaturedSection />

      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <h2 className="sr-only">Nos engagements</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title} className="rounded-2xl border border-ink-200 bg-white p-6">
              <div className="mb-4 h-1 w-10 rounded-full bg-primary-600" aria-hidden />
              <h3 className="font-semibold text-ink-950">{benefit.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{benefit.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="flex flex-col items-start gap-6 rounded-3xl bg-ink-950 p-8 text-white sm:p-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Besoin d&apos;une solution complète ?</h2>
            <p className="mt-2 max-w-xl text-white/85">
              Décrivez votre activité : nous vous proposons une configuration sur mesure avec matériel, installation et formation.
            </p>
          </div>
          <Link href="/devis" className="btn btn-primary shrink-0 px-6 py-3 text-base">
            Obtenir mon devis gratuit
          </Link>
        </div>
      </section>
    </>
  );
}

async function CategoriesSection() {
  const categories = await getCategories();
  return (
    <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
      <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">Nos catégories</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <Link
            key={category.slug}
            href={`/catalogue?categorie=${category.slug}`}
            className="group rounded-2xl border border-ink-200 bg-white p-6 transition-colors hover:border-ink-950"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-semibold text-ink-900 group-hover:text-primary-600">{category.name}</h3>
              <span className="shrink-0 rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-medium text-primary-600">
                {category.product_count} produit{category.product_count > 1 ? "s" : ""}
              </span>
            </div>
            <p className="mt-2 text-sm text-ink-500">{category.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

async function FeaturedSection() {
  const { results } = await getProducts({ featured: true });
  if (results.length === 0) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">Produits à la une</h2>
        <Link href="/catalogue" className="text-sm font-semibold text-primary-600 hover:underline">
          Tout le catalogue →
        </Link>
      </div>
      <div className="mt-8">
        <ProductGrid products={results.slice(0, 4)} />
      </div>
    </section>
  );
}
