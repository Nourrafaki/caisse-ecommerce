import Link from "next/link";

import { ProductGrid } from "@/components/ProductCard";
import { getCategories, getProducts } from "@/lib/api";

const BENEFITS = [
  { title: "Livraison partout au Maroc", text: "Expédition rapide vers toutes les villes, offerte dès 2 000 MAD d'achat." },
  { title: "Installation et formation", text: "Mise en service de votre caisse et prise en main par votre équipe." },
  { title: "Garantie et SAV", text: "Matériel garanti et support technique réactif en français et en arabe." },
  { title: "Devis gratuit sous 24 h", text: "Une solution adaptée à votre activité : restaurant, commerce, supérette…" },
];

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div
          className="absolute inset-0 opacity-20 [background:radial-gradient(circle_at_80%_20%,var(--color-brand-600),transparent_55%)]"
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent-400">Matériel d&apos;encaissement professionnel</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Caisses enregistreuses et solutions POS pour votre commerce
            </h1>
            <p className="mt-6 max-w-xl text-lg text-brand-100/85">
              Caisses tactiles, terminaux, imprimantes de tickets et accessoires : tout pour encaisser plus vite, au meilleur prix en dirhams.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catalogue" className="btn btn-accent px-6 py-3 text-base">
                Voir le catalogue
              </Link>
              <Link href="/devis" className="btn border border-white/30 px-6 py-3 text-base text-white hover:bg-white/10">
                Demander un devis
              </Link>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 self-center">
            {[
              ["Restaurants & cafés", "Prise de commande et tickets cuisine"],
              ["Commerces de détail", "Gestion du stock et codes-barres"],
              ["Supérettes", "Encaissement rapide à fort débit"],
              ["Boulangeries", "Ventes au poids et à l'unité"],
            ].map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-1 text-sm text-brand-100/75">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <CategoriesSection />
      <FeaturedSection />

      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <h2 className="sr-only">Nos engagements</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title} className="rounded-2xl border border-ink-200 bg-white p-6">
              <div className="mb-4 h-1 w-10 rounded-full bg-accent-400" aria-hidden />
              <h3 className="font-semibold text-brand-900">{benefit.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{benefit.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="flex flex-col items-start gap-6 rounded-3xl bg-brand-700 p-8 text-white sm:p-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Besoin d&apos;une solution complète ?</h2>
            <p className="mt-2 max-w-xl text-brand-100/85">
              Décrivez votre activité : nous vous proposons une configuration sur mesure avec matériel, installation et formation.
            </p>
          </div>
          <Link href="/devis" className="btn btn-accent shrink-0 px-6 py-3 text-base">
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
      <h2 className="text-2xl font-bold tracking-tight text-brand-900 sm:text-3xl">Nos catégories</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <Link
            key={category.slug}
            href={`/catalogue?categorie=${category.slug}`}
            className="group rounded-2xl border border-ink-200 bg-white p-6 transition-colors hover:border-brand-600"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-semibold text-ink-900 group-hover:text-brand-700">{category.name}</h3>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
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
        <h2 className="text-2xl font-bold tracking-tight text-brand-900 sm:text-3xl">Produits à la une</h2>
        <Link href="/catalogue" className="text-sm font-semibold text-brand-700 hover:underline">
          Tout le catalogue →
        </Link>
      </div>
      <div className="mt-8">
        <ProductGrid products={results.slice(0, 4)} />
      </div>
    </section>
  );
}
