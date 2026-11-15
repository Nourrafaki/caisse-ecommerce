import { ArrowRight, Banknote, FileText, ShieldCheck, Truck, Wrench } from "lucide-react";
import Link from "next/link";

import { HeroSlideshow, type Slide } from "@/components/HeroSlideshow";
import { ProductGrid } from "@/components/ProductCard";
import { SectorsCarousel } from "@/components/SectorsCarousel";
import { getCategories, getProducts } from "@/lib/api";
import { categoryIcon } from "@/lib/categoryIcons";
import { SITE_NAME } from "@/lib/site";

import heroBeaute from "../../public/images/hero-beaute.jpg";
import heroBoutique from "../../public/images/hero-boutique.jpg";
import heroCafe from "../../public/images/hero-cafe.jpg";
import heroCaisse from "../../public/images/hero-caisse-hd.jpg";
import heroParapharmacie from "../../public/images/hero-parapharmacie.jpg";

const HERO_SLIDES: Slide[] = [
  { src: heroCaisse, alt: "Caissière encaissant un client sur une caisse tactile dans un commerce", position: "55% 50%" },
  { src: heroCafe, alt: "Barista souriante au comptoir d'un café", position: "65% 50%" },
  { src: heroBoutique, alt: "Caisse dans une boutique de mode", position: "40% 45%" },
  { src: heroParapharmacie, alt: "Encaissement souriant dans une parapharmacie", position: "25% 60%" },
  { src: heroBeaute, alt: "Accueil d'un salon de beauté", position: "40% 60%" },
];

const BENEFITS = [
  { Icon: Truck, title: "Livraison gratuite partout au Maroc", text: "Expédition rapide vers toutes les villes, sans frais de livraison quel que soit le montant." },
  { Icon: Wrench, title: "Installation et formation", text: "Mise en service de votre caisse et prise en main par votre équipe." },
  { Icon: ShieldCheck, title: "Garantie et SAV", text: "Matériel garanti et support technique réactif en français et en arabe." },
  { Icon: FileText, title: "Devis gratuit sous 24 h", text: "Une solution adaptée à votre activité : restaurant, commerce, supérette…" },
];

/** Engagements rappelés sous les boutons du bandeau d'accueil (les mêmes que ci-dessus). */
const HERO_TRUST = [
  { Icon: Truck, text: "Livraison gratuite" },
  { Icon: Banknote, text: "Paiement à la livraison" },
  { Icon: ShieldCheck, text: "Garantie et SAV" },
];


export default function HomePage() {
  return (
    <>
      <HeroSlideshow slides={HERO_SLIDES}>
        {/* Texte : sous la photo sur mobile, dans la zone sombre à gauche sur grand écran. */}
        <div className="mx-auto flex max-w-7xl items-center px-4 pb-7 pt-5 sm:px-10 sm:pb-14 sm:pt-6 lg:min-h-[600px] lg:px-8 lg:py-16 xl:min-h-[640px]">
          <div className="max-w-xl animate-fade-up motion-reduce:animate-none lg:max-w-[30rem] xl:max-w-[34rem]">
            <p className="inline-flex rounded-full bg-primary-600 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-primary-600/30 [text-shadow:none] sm:text-sm">
              Matériel d&apos;encaissement professionnel
            </p>
            <h1 className="mt-3 text-[1.7rem] font-extrabold leading-[1.12] tracking-tight min-[390px]:text-[1.9rem] sm:mt-5 sm:text-4xl lg:text-[2.6rem] xl:text-5xl">
              {SITE_NAME}, la solution idéale pour gérer votre <span className="text-primary-500">point de vente</span>
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/90 sm:mt-6 sm:text-lg">
              Caisses tactiles, terminaux, imprimantes de tickets et accessoires : tout pour encaisser plus vite, au meilleur prix en dirhams.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3">
              <Link href="/catalogue" className="group btn btn-primary px-3 py-3 text-[15px] sm:px-7 sm:py-3.5 sm:text-base">
                Voir le catalogue
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
              <Link href="/devis" className="btn btn-ghost-light px-3 py-3 text-[15px] sm:px-7 sm:py-3.5 sm:text-base">
                Demander un devis
              </Link>
            </div>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[13px] font-semibold text-white sm:mt-9 sm:text-sm">
              {HERO_TRUST.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/30 backdrop-blur">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </HeroSlideshow>

      <SectorsCarousel />

      <CategoriesSection />
      <FeaturedSection />

      <section className="mt-10 bg-ink-50 py-10 sm:mt-20 sm:py-16">
        <h2 className="sr-only">Nos engagements</h2>
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 sm:gap-5 sm:px-6 lg:grid-cols-4">
          {BENEFITS.map(({ Icon, title, text }) => (
            <div
              key={title}
              className="group flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink-200 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-ink-900/10 hover:ring-primary-600/40 sm:gap-4 sm:p-6"
            >
              <span className="icon-tile">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-bold leading-snug text-ink-950 sm:text-base">{title}</h3>
                <p className="mt-1.5 hidden text-sm leading-relaxed text-ink-500 sm:block">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-20">
        <div className="relative isolate flex flex-col items-stretch gap-6 overflow-hidden rounded-3xl bg-linear-to-br from-ink-950 via-ink-900 to-primary-700 p-6 text-white shadow-2xl shadow-primary-700/20 sm:items-start sm:p-12 md:flex-row md:items-center md:justify-between">
          <div aria-hidden className="absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full bg-primary-600/40 blur-3xl" />
          <div aria-hidden className="absolute -bottom-20 left-1/3 -z-10 h-56 w-56 rounded-full bg-primary-500/20 blur-3xl" />
          <div>
            <h2 className="text-2xl font-extrabold sm:text-4xl">Besoin d&apos;une solution complète ?</h2>
            <p className="mt-3 max-w-xl text-white/85 sm:text-lg">
              Décrivez votre activité : nous vous proposons une configuration sur mesure avec matériel, installation et formation.
            </p>
          </div>
          <Link href="/devis" className="group btn btn-light shrink-0 px-7 py-3.5 text-base md:self-center">
            Obtenir mon devis gratuit
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}

async function CategoriesSection() {
  const categories = await getCategories();
  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-20">
      <div className="flex items-end justify-between gap-4">
        <h2 className="section-title">Nos catégories</h2>
        <Link href="/catalogue" className="group -my-3 inline-flex shrink-0 items-center gap-1 py-3 text-sm font-bold text-primary-600 sm:hidden">
          Voir tout
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div className="-mx-4 mt-5 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:mt-8 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
        {categories.map((category) => {
          const Icon = categoryIcon(category.name);
          return (
            <Link
              key={category.slug}
              href={`/catalogue?categorie=${category.slug}`}
              className="group flex w-[7.25rem] shrink-0 snap-start flex-col items-center gap-2.5 rounded-2xl border border-ink-200 bg-white p-3 text-center transition duration-200 hover:-translate-y-1 hover:border-primary-600 hover:shadow-xl hover:shadow-primary-600/10 sm:w-auto sm:flex-row sm:items-start sm:gap-4 sm:p-6 sm:text-left"
            >
              <span className="icon-tile h-14 w-14 rounded-full sm:h-12 sm:w-12 sm:rounded-xl">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-xs font-bold leading-snug text-ink-950 group-hover:text-primary-600 sm:text-base">{category.name}</h3>
                  <span className="hidden shrink-0 rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-bold text-primary-700 sm:inline">
                    {category.product_count} produit{category.product_count > 1 ? "s" : ""}
                  </span>
                </div>
                <p className="mt-1.5 hidden text-sm text-ink-500 sm:block">{category.description}</p>
                <span className="mt-3 hidden items-center gap-1 text-sm font-bold text-primary-600 sm:inline-flex">
                  Découvrir
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

async function FeaturedSection() {
  const { results } = await getProducts({ featured: true });
  if (results.length === 0) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-20">
      <div className="flex items-end justify-between gap-4">
        <h2 className="section-title">Produits à la une</h2>
        <Link href="/catalogue" className="group -my-3 inline-flex shrink-0 items-center gap-1 py-3 text-sm font-bold text-primary-600">
          Tout le catalogue
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </div>
      <div className="mt-5 sm:mt-8">
        <ProductGrid products={results.slice(0, 6)} mobileCarousel />
      </div>
    </section>
  );
}
