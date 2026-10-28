import Link from "next/link";

import type { ProductSummary } from "@/lib/types";

import { Price } from "./Price";
import { ProductImage } from "./ProductImage";
import { StockBadge } from "./StockBadge";

export function ProductCard({ product }: { product: ProductSummary }) {
  const onSale = product.compare_at_price !== null;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white transition-shadow hover:shadow-lg hover:shadow-ink-900/5">
      {onSale && (
        <span className="absolute left-3 top-3 z-10 rounded-full bg-accent-400 px-2.5 py-1 text-xs font-bold text-brand-900">
          Promo
        </span>
      )}
      <ProductImage
        image={product.image}
        fallbackAlt={product.name}
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
      />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-brand-600">{product.category.name}</p>
        <h3 className="font-semibold leading-snug text-ink-900">
          <Link href={`/produits/${product.slug}`} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm text-ink-500">{product.short_description}</p>
        <div className="mt-auto flex flex-col gap-1.5 pt-3">
          <Price price={product.price} compareAt={product.compare_at_price} />
          <StockBadge inStock={product.in_stock} />
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Chargement des produits">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <div className="aspect-square bg-ink-100" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/3 rounded bg-ink-100" />
            <div className="h-4 w-3/4 rounded bg-ink-100" />
            <div className="h-5 w-1/2 rounded bg-ink-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
