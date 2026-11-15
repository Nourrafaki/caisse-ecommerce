import type { Metadata } from "next";
import Form from "next/form";
import { X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { CatalogToolbar } from "@/components/CatalogToolbar";
import { MobileFiltersSheet } from "@/components/MobileFiltersSheet";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ProductGrid, ProductGridSkeleton } from "@/components/ProductCard";
import { getCategories, getProducts, PAGE_SIZE } from "@/lib/api";
import type { Category } from "@/lib/types";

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

function parsePrice(value: string | undefined) {
  const n = Number(value);
  return value && Number.isFinite(n) && n >= 0 ? n : undefined;
}

type Filters = {
  category?: string;
  search?: string;
  sort: string;
  page: number;
  inStock: boolean;
  minPrice?: number;
  maxPrice?: number;
};

function parseFilters(params: Awaited<SearchParams>): Filters {
  return {
    category: single(params.categorie),
    search: single(params.q)?.trim() || undefined,
    sort: single(params.tri) ?? "",
    page: Math.max(1, Number(single(params.page)) || 1),
    inStock: single(params.stock) === "1",
    minPrice: parsePrice(single(params.prix_min)),
    maxPrice: parsePrice(single(params.prix_max)),
  };
}

/** Paramètres d'URL du catalogue hors pagination : liens de catégorie et pagination les conservent. */
function filterParams(filters: Filters): Record<string, string | undefined> {
  return {
    categorie: filters.category,
    q: filters.search,
    tri: filters.sort || undefined,
    stock: filters.inStock ? "1" : undefined,
    prix_min: filters.minPrice?.toString(),
    prix_max: filters.maxPrice?.toString(),
  };
}

function catalogueHref(params: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const qs = query.toString();
  return qs ? `/catalogue?${qs}` : "/catalogue";
}

export default function CataloguePage({ searchParams }: PageProps<"/catalogue">) {
  return (
    <>
      <PageHeader
        title="Catalogue"
        description="Tout le matériel d'encaissement pour équiper votre point de vente : caisses, terminaux, imprimantes et accessoires."
      />
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside className="hidden lg:block">
          <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-ink-100" />}>
            <CatalogFilters searchParams={searchParams} />
          </Suspense>
        </aside>
        <div className="min-w-0">
          <Suspense fallback={<ProductGridSkeleton />}>
            <CatalogResults searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

/** Ordinateur : filtres dans la colonne latérale. */
async function CatalogFilters({ searchParams }: { searchParams: SearchParams }) {
  const [categories, params] = await Promise.all([getCategories(), searchParams]);
  return <FilterPanel categories={categories} filters={parseFilters(params)} idPrefix="d" />;
}

function FilterPanel({ categories, filters, idPrefix }: { categories: Category[]; filters: Filters; idPrefix: string }) {
  const base = filterParams(filters);
  const id = (name: string) => `${idPrefix}-${name}`;
  const linkClass = (isActive: boolean) =>
    `flex min-h-11 items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors lg:min-h-0 ${
      isActive ? "bg-ink-950 font-semibold text-white" : "text-ink-700 hover:bg-ink-100"
    }`;

  return (
    <div className="space-y-6">
      <nav aria-label="Catégories">
        <h2 className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-ink-500">Catégories</h2>
        <ul className="flex flex-col gap-1">
          <li>
            <Link href={catalogueHref({ ...base, categorie: undefined })} className={linkClass(!filters.category)}>
              Tous les produits
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.slug}>
              <Link
                href={catalogueHref({ ...base, categorie: category.slug })}
                className={linkClass(filters.category === category.slug)}
                aria-current={filters.category === category.slug ? "true" : undefined}
              >
                <span>{category.name}</span>
                <span className="ml-3 text-xs opacity-70">{category.product_count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Form action="/catalogue" className="space-y-4 border-t border-ink-200 px-3 pt-5">
        {filters.category && <input type="hidden" name="categorie" value={filters.category} />}
        {filters.search && <input type="hidden" name="q" value={filters.search} />}
        {filters.sort && <input type="hidden" name="tri" value={filters.sort} />}

        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">Prix (MAD)</legend>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={id("prix-min")} className="sr-only">
                Prix minimum en MAD
              </label>
              <input
                id={id("prix-min")}
                name="prix_min"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                placeholder="Min"
                defaultValue={filters.minPrice}
                className="field min-h-11 lg:min-h-0"
              />
            </div>
            <div>
              <label htmlFor={id("prix-max")} className="sr-only">
                Prix maximum en MAD
              </label>
              <input
                id={id("prix-max")}
                name="prix_max"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                placeholder="Max"
                defaultValue={filters.maxPrice}
                className="field min-h-11 lg:min-h-0"
              />
            </div>
          </div>
        </fieldset>

        <label htmlFor={id("stock")} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-700 lg:min-h-0">
          <input
            id={id("stock")}
            name="stock"
            type="checkbox"
            value="1"
            defaultChecked={filters.inStock}
            className="h-5 w-5 accent-primary-600"
          />
          En stock uniquement
        </label>

        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary min-h-11 flex-1 lg:min-h-0">
            Appliquer
          </button>
          <Link href="/catalogue" className="btn btn-outline min-h-11 lg:min-h-0">
            Réinitialiser
          </Link>
        </div>
      </Form>
    </div>
  );
}

async function CatalogResults({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseFilters(await searchParams);
  const { category, search, sort, page, inStock, minPrice, maxPrice } = filters;

  const [data, categories] = await Promise.all([
    getProducts({ category, search, ordering: SORT_TO_ORDERING[sort], page, inStock, minPrice, maxPrice }),
    getCategories(),
  ]);
  const totalPages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
  const activeCategory = categories.find((c) => c.slug === category);
  const hasPrice = minPrice !== undefined || maxPrice !== undefined;
  const activeCount = (activeCategory ? 1 : 0) + (inStock ? 1 : 0) + (hasPrice ? 1 : 0);

  return (
    <>
      <h2 className="sr-only">Produits</h2>
      <CatalogToolbar
        count={data.count}
        search={search ?? ""}
        sort={sort}
        filters={
          // Mobile et tablette : panneau de filtres qui monte du bas de l'écran.
          <MobileFiltersSheet activeCount={activeCount}>
            <FilterPanel categories={categories} filters={filters} idPrefix="m" />
          </MobileFiltersSheet>
        }
      />
      {/* Mobile et tablette : puces de catégories qui défilent, la catégorie active en noir (un toucher la retire). */}
      <nav aria-label="Catégories" className="-mx-4 -mt-1 mb-4 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden">
        <Link
          href={catalogueHref({ ...filterParams(filters), categorie: undefined })}
          aria-current={!activeCategory ? "page" : undefined}
          className={`inline-flex min-h-10 shrink-0 snap-start items-center rounded-full border px-4 text-sm font-semibold ${
            !activeCategory ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-700"
          }`}
        >
          Tous
        </Link>
        {categories.map((c) => {
          const active = c.slug === category;
          return (
            <Link
              key={c.slug}
              href={catalogueHref({ ...filterParams(filters), categorie: active ? undefined : c.slug })}
              aria-current={active ? "page" : undefined}
              aria-label={active ? `Retirer le filtre ${c.name}` : undefined}
              className={`inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
                active ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-700"
              }`}
            >
              {c.name}
              {active && <X className="h-4 w-4" aria-hidden />}
            </Link>
          );
        })}
      </nav>
      {data.results.length > 0 ? (
        <ProductGrid products={data.results} />
      ) : (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-8 text-center sm:p-12">
          <p className="font-semibold text-ink-900">Aucun produit ne correspond à votre recherche.</p>
          <Link href="/catalogue" className="btn btn-outline mt-5 min-h-11">
            Réinitialiser les filtres
          </Link>
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} params={filterParams(filters)} />
    </>
  );
}
