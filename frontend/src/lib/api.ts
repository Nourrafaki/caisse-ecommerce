import { cacheLife, cacheTag } from "next/cache";

import type { Category, Paginated, ProductDetail, ProductSummary } from "./types";

// Côté serveur on vise 127.0.0.1 : sous Windows, "localhost" peut d'abord tenter IPv6.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

export const PAGE_SIZE = 12;

async function apiGet<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Erreur API ${path} : HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export type ProductQuery = {
  category?: string;
  search?: string;
  ordering?: string;
  page?: number;
  featured?: boolean;
  inStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
};

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return (await apiGet<Category[]>("/api/categories/")) ?? [];
}

export async function getProducts(query: ProductQuery = {}): Promise<Paginated<ProductSummary>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.search) params.set("search", query.search);
  if (query.ordering) params.set("ordering", query.ordering);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.featured) params.set("is_featured", "true");
  if (query.inStock) params.set("in_stock", "true");
  if (query.minPrice !== undefined) params.set("min_price", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("max_price", String(query.maxPrice));
  const empty = { count: 0, next: null, previous: null, results: [] };
  // Une page hors limites renvoie 404 côté DRF : on l'affiche comme une liste vide.
  return (await apiGet<Paginated<ProductSummary>>(`/api/products/?${params}`)) ?? empty;
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog", `product-${slug}`);
  return apiGet<ProductDetail>(`/api/products/${encodeURIComponent(slug)}/`);
}

/** Slugs de tous les produits publiés (toutes les pages de l'API). */
export async function getAllProductSlugs(): Promise<string[]> {
  const slugs: string[] = [];
  for (let page = 1; ; page++) {
    const data = await getProducts({ page });
    slugs.push(...data.results.map((p) => p.slug));
    if (!data.next) return slugs;
  }
}
