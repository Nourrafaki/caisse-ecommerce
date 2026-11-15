import type { MetadataRoute } from "next";

import { getAllProductSlugs, getCategories } from "@/lib/api";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = ["", "/catalogue", "/devis", "/contact", "/mentions-legales", "/cgv", "/confidentialite"].map((path) => ({ url: `${SITE_URL}${path}` }));

  const categories = (await getCategories()).map((c) => ({ url: `${SITE_URL}/catalogue?categorie=${c.slug}` }));

  const products = (await getAllProductSlugs()).map((slug) => ({ url: `${SITE_URL}/produits/${slug}` }));

  return [...staticPages, ...categories, ...products];
}
