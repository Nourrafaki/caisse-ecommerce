import type { MetadataRoute } from "next";

import { getCategories, getProducts } from "@/lib/api";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = ["", "/catalogue", "/devis", "/contact"].map((path) => ({ url: `${SITE_URL}${path}` }));

  const categories = (await getCategories()).map((c) => ({ url: `${SITE_URL}/catalogue?categorie=${c.slug}` }));

  const products: MetadataRoute.Sitemap = [];
  for (let page = 1; ; page++) {
    const data = await getProducts({ page });
    products.push(...data.results.map((p) => ({ url: `${SITE_URL}/produits/${p.slug}` })));
    if (!data.next) break;
  }

  return [...staticPages, ...categories, ...products];
}
