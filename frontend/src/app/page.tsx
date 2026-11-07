import Link from "next/link";

import { HeroSlideshow, type Slide } from "@/components/HeroSlideshow";
import { ProductGrid } from "@/components/ProductCard";
import { SectorsCarousel } from "@/components/SectorsCarousel";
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

const BENEFITS = [
  { title: "Livraison gratuite partout au Maroc", text: "Expédition rapide vers toutes les villes, sans frais de livraison quel que soit le montant." },
  { title: "Installation et formation", text: "Mise en service de votre caisse et prise en main par votre équipe." },
  { title: "Garantie et SAV", text: "Matériel garanti et support technique réactif en français et en arabe." },
  { title: "Devis gratuit sous 24 h", text: "Une solution adaptée à votre activité : restaurant, commerce, supérette…" },
];

export default function HomePage() {
  return (
    <>
      <HeroSlideshow slides={HERO_SLIDES}>
        <div className="mx-auto flex min-h-[520px] max-w-7xl items-center px-4 pb-16 pt-12 sm:min-h-[560px] sm:px-16 sm:py-20 lg:min-h-[680px] xl:min-h-[720px]">
          <div className="max-w-xl [text-shadow:0_2px_12px_rgb(0_0_0/0.6)]">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary-500 sm:text-sm">Matériel d&apos;encaissement professionnel</p>
            <h1 className="mt-3 text-[2rem] font-bold leading-tight tracking-tight min-[390px]:text-4xl sm:mt-4 sm:text-5xl">
              {SITE_NAME}, la solution idéale pour gérer votre point de vente
            </h1>
            <p className="mt-4 max-w-xl text-base text-white/90 sm:mt-6 sm:text-lg">
              Caisses tactiles, terminaux, imprimantes de tickets et accessoires : tout pour encaisser plus vite, au meilleur prix en dirhams.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[400px]:flex-row min-[400px]:flex-wrap sm:mt-8">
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

      <SectorsCarousel />

      <CategoriesSection />
      <FeaturedSection />

      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20">
        <h2 className="sr-only">Nos engagements</h2>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title} className="rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
              <div className="mb-3 h-1 w-10 rounded-full bg-primary-600 sm:mb-4" aria-hidden />
              <h3 className="font-semibold text-ink-950">{benefit.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500 sm:mt-2">{benefit.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="flex flex-col items-stretch gap-6 rounded-3xl bg-ink-950 p-6 text-white sm:items-start sm:p-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Besoin d&apos;une solution complète ?</h2>
            <p className="mt-2 max-w-xl text-white/85">
              Décrivez votre activité : nous vous proposons une configuration sur mesure avec matériel, installation et formation.
            </p>
          </div>
          <Link href="/devis" className="btn btn-primary shrink-0 px-6 py-3 text-base md:self-center">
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
    <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20">
      <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">Nos catégories</h2>
      <div className="mt-5 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {categories.map((category) => (
          <Link
            key={category.slug}
            href={`/catalogue?categorie=${category.slug}`}
            className="group rounded-2xl border border-ink-200 bg-white p-4 transition-colors hover:border-ink-950 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-semibold text-ink-900 group-hover:text-primary-600">{category.name}</h3>
              <span className="shrink-0 rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-medium text-primary-600">
                {category.product_count} produit{category.product_count > 1 ? "s" : ""}
              </span>
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm text-ink-500 sm:mt-2 sm:line-clamp-none">{category.description}</p>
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
    <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">Produits à la une</h2>
        <Link href="/catalogue" className="-my-3 shrink-0 py-3 text-sm font-semibold text-primary-600 hover:underline">
          Tout le catalogue →
        </Link>
      </div>
      <div className="mt-5 sm:mt-8">
        <ProductGrid products={results.slice(0, 4)} />
      </div>
    </section>
  );
}
