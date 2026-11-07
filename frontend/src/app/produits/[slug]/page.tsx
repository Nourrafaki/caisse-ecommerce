import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AddToCart } from "@/components/AddToCart";
import { Price } from "@/components/Price";
import { ProductGallery } from "@/components/ProductGallery";
import { StockBadge } from "@/components/StockBadge";
import { StickyBuyBar } from "@/components/StickyBuyBar";
import { getAllProductSlugs, getProduct } from "@/lib/api";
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

export async function generateStaticParams() {
  return (await getAllProductSlugs()).map((slug) => ({ slug }));
}

/**
 * Vérification d'existence avant tout <Suspense> : un produit inconnu renvoie un vrai
 * HTTP 404 (après le début du streaming, Next.js ne pourrait plus renvoyer que 200 + noindex).
 */
export default async function ProductPage({ params }: PageProps<"/produits/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return <ProductDetails product={product} />;
}

function ProductDetails({ product }: { product: ProductDetail }) {

  const specs = Object.entries(product.specifications);
  const cartProduct = {
    slug: product.slug,
    name: product.name,
    price: product.price,
    image: product.images[0]?.image ?? null,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pt-8">
      <ProductJsonLd product={product} />
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm text-ink-500 sm:mb-6">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/catalogue" className="-my-2 inline-block py-2 hover:text-primary-600">
              Catalogue
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/catalogue?categorie=${product.category.slug}`} className="-my-2 inline-block py-2 hover:text-primary-600">
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden className="hidden sm:block">/</li>
          <li className="hidden text-ink-900 sm:block" aria-current="page">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-6 sm:gap-10 lg:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} />

        <div>
          <p className="text-sm font-medium uppercase tracking-wider text-primary-600">{product.brand}</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-ink-950 sm:mt-2 sm:text-4xl">{product.name}</h1>
          <p className="mt-3 text-base text-ink-500 sm:mt-4 sm:text-lg">{product.short_description}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mt-6">
            <Price price={product.price} compareAt={product.compare_at_price} size="lg" />
            <StockBadge inStock={product.in_stock} />
          </div>
          <p className="mt-1 text-xs text-ink-500">Prix TTC en dirhams marocains · Réf. {product.sku}</p>

          <div className="mt-6 rounded-2xl border border-ink-200 bg-white p-4 sm:mt-8 sm:p-5">
            <AddToCart product={cartProduct} inStock={product.in_stock} />
            <Link href={`/devis?produit=${product.slug}`} className="btn btn-outline mt-3 min-h-11 w-full">
              Demander un devis pour ce produit
            </Link>
          </div>
          <StickyBuyBar product={cartProduct} inStock={product.in_stock} />

          <ul className="mt-5 space-y-2 text-sm text-ink-700 sm:mt-6">
            <li>✓ Garantie {product.warranty_months} mois</li>
            <li>✓ Livraison gratuite partout au Maroc</li>
            <li>✓ Installation et formation sur demande</li>
          </ul>
        </div>
      </div>

      <div className="mt-10 grid gap-10 sm:mt-14 lg:grid-cols-2">
        <section>
          <h2 className="text-xl font-bold text-ink-950">Description</h2>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-700">{product.description}</p>
        </section>
        {specs.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-ink-950">Caractéristiques techniques</h2>
            <dl className="mt-4 divide-y divide-ink-200 overflow-hidden rounded-2xl border border-ink-200 bg-white">
              {specs.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[40%_1fr] gap-3 px-4 py-3 text-sm sm:gap-4 sm:px-5">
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
