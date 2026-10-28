import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CatalogToolbar } from "@/components/CatalogToolbar";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ProductGrid, ProductGridSkeleton } from "@/components/ProductCard";
import { getCategories, getProducts, PAGE_SIZE } from "@/lib/api";

export const metadata: Metadata = {
  title: "Catalogue",
  description:
    "Catalogue de caisses enregistreuses, terminaux POS, imprimantes thermiques, lecteurs codes-barres et tiroirs-caisses. Prix en MAD.",
  alternates: { canonical: "/catalogue" },
};

type SearchParams = PageProps<"/catalogue">["searchParams"];

const SORT_TO_ORDERING: Record<string, string> = {
  "prix-croissant": "price",
  "prix-decroissant": "-price",
  nouveautes: "-created_at",
};

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function CataloguePage({ searchParams }: PageProps<"/catalogue">) {
  return (
    <>
      <PageHeader
        title="Catalogue"
        description="Tout le matériel d'encaissement pour équiper votre point de vente : caisses, terminaux, imprimantes et accessoires."
      />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[240px_1fr]">
        <aside>
          <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-ink-100" />}>
            <CategoryFilter searchParams={searchParams} />
          </Suspense>
        </aside>
        <div>
          <Suspense fallback={<ProductGridSkeleton />}>
            <CatalogResults searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function CategoryFilter({ searchParams }: { searchParams: SearchParams }) {
  const [categories, params] = await Promise.all([getCategories(), searchParams]);
  const active = single(params.categorie);
  const linkClass = (isActive: boolean) =>
    `flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
      isActive ? "bg-ink-950 font-semibold text-white" : "text-ink-700 hover:bg-ink-100"
    }`;

  return (
    <nav aria-label="Catégories">
      <h2 className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-ink-500">Catégories</h2>
      <ul className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
        <li className="shrink-0">
          <Link href="/catalogue" className={linkClass(!active)}>
            Tous les produits
          </Link>
        </li>
        {categories.map((category) => (
          <li key={category.slug} className="shrink-0">
            <Link href={`/catalogue?categorie=${category.slug}`} className={linkClass(active === category.slug)}>
              <span>{category.name}</span>
              <span className="ml-3 text-xs opacity-70">{category.product_count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function CatalogResults({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const category = single(params.categorie);
  const search = single(params.q)?.trim();
  const sort = single(params.tri) ?? "";
  const page = Math.max(1, Number(single(params.page)) || 1);

  const data = await getProducts({ category, search, ordering: SORT_TO_ORDERING[sort], page });
  const totalPages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));

  return (
    <>
      <CatalogToolbar count={data.count} search={search ?? ""} sort={sort} />
      {data.results.length > 0 ? (
        <ProductGrid products={data.results} />
      ) : (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center">
          <p className="font-semibold text-ink-900">Aucun produit ne correspond à votre recherche.</p>
          <Link href="/catalogue" className="btn btn-outline mt-5">
            Réinitialiser les filtres
          </Link>
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} params={{ categorie: category, q: search, tri: sort || undefined }} />
    </>
  );
}
