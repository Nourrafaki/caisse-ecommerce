import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AddToCart } from "@/components/AddToCart";
import { Price } from "@/components/Price";
import { ProductImage } from "@/components/ProductImage";
import { StockBadge } from "@/components/StockBadge";
import { getProduct } from "@/lib/api";
import { SITE_URL } from "@/lib/site";
import type { ProductDetail } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/produits/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Produit introuvable" };
  return {
    title: product.name,
    description: product.short_description,
    alternates: { canonical: `/produits/${product.slug}` },
    openGraph: { title: product.name, description: product.short_description, images: product.images.map((i) => i.image) },
  };
}

export default function ProductPage({ params }: PageProps<"/produits/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetails params={params} />
    </Suspense>
  );
}

async function ProductDetails({ params }: { params: PageProps<"/produits/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const specs = Object.entries(product.specifications);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <ProductJsonLd product={product} />
      <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-ink-500">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/catalogue" className="hover:text-primary-600">
              Catalogue
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/catalogue?categorie=${product.category.slug}`} className="hover:text-primary-600">
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li className="text-ink-900" aria-current="page">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-ink-200">
            <ProductImage image={product.images[0] ?? null} fallbackAlt={product.name} sizes="(min-width: 1024px) 50vw, 100vw" preload />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.slice(1).map((image) => (
                <div key={image.id} className="overflow-hidden rounded-xl border border-ink-200">
                  <ProductImage image={image} fallbackAlt={product.name} sizes="12vw" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-sm font-medium uppercase tracking-wider text-primary-600">{product.brand}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{product.name}</h1>
          <p className="mt-4 text-lg text-ink-500">{product.short_description}</p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Price price={product.price} compareAt={product.compare_at_price} size="lg" />
            <StockBadge inStock={product.in_stock} />
          </div>
          <p className="mt-1 text-xs text-ink-500">Prix TTC en dirhams marocains · Réf. {product.sku}</p>

          <div className="mt-8 rounded-2xl border border-ink-200 bg-white p-5">
            <AddToCart
              product={{
                slug: product.slug,
                name: product.name,
                price: product.price,
                image: product.images[0]?.image ?? null,
              }}
              inStock={product.in_stock}
            />
            <Link href={`/devis?produit=${product.slug}`} className="btn btn-outline mt-3 w-full">
              Demander un devis pour ce produit
            </Link>
          </div>

          <ul className="mt-6 space-y-2 text-sm text-ink-700">
            <li>✓ Garantie {product.warranty_months} mois</li>
            <li>✓ Livraison partout au Maroc</li>
            <li>✓ Installation et formation sur demande</li>
          </ul>
        </div>
      </div>

      <div className="mt-14 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="text-xl font-bold text-ink-950">Description</h2>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-700">{product.description}</p>
        </section>
        {specs.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-ink-950">Caractéristiques techniques</h2>
            <dl className="mt-4 divide-y divide-ink-200 overflow-hidden rounded-2xl border border-ink-200 bg-white">
              {specs.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[40%_1fr] gap-4 px-5 py-3 text-sm">
                  <dt className="font-medium text-ink-500">{label}</dt>
                  <dd className="text-ink-900">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}

/** Données structurées schema.org pour les résultats enrichis Google. */
function ProductJsonLd({ product }: { product: ProductDetail }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.short_description,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    image: product.images.map((i) => i.image),
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/produits/${product.slug}`,
      priceCurrency: "MAD",
      price: product.price,
      availability: product.in_stock ? "https://schema.org/InStock" : "https://schema.org/BackOrder",
    },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto grid max-w-7xl animate-pulse gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2" aria-busy="true">
      <div className="aspect-square rounded-2xl bg-ink-100" />
      <div className="space-y-4">
        <div className="h-4 w-1/4 rounded bg-ink-100" />
        <div className="h-9 w-3/4 rounded bg-ink-100" />
        <div className="h-5 w-full rounded bg-ink-100" />
        <div className="h-8 w-1/3 rounded bg-ink-100" />
      </div>
    </div>
  );
}
