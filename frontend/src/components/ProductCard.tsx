import Link from "next/link";

import { toCents } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";

import { Price } from "./Price";
import { ProductImage } from "./ProductImage";
import { QuickAddButton } from "./QuickAddButton";
import { StockBadge } from "./StockBadge";

export function ProductCard({ product }: { product: ProductSummary }) {
  const onSale = product.compare_at_price !== null;
  // Remise calculée à partir des deux prix réels du produit.
  const discount = onSale
    ? Math.round((1 - toCents(product.price) / toCents(product.compare_at_price!)) * 100)
    : 0;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white transition duration-300 hover:-translate-y-1 hover:border-primary-600/40 hover:shadow-2xl hover:shadow-ink-900/10 motion-reduce:transition-none">
      {onSale && (
        <span className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-lg bg-primary-600 px-2 py-1 text-xs font-extrabold uppercase text-white shadow-lg shadow-primary-600/30 sm:left-3 sm:top-3 sm:px-2.5">
          <span>Promo</span>
          {discount > 0 && <span>-{discount} %</span>}
        </span>
      )}
      <ProductImage
        image={product.image}
        fallbackAlt={product.name}
        sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 360px) 50vw, 100vw"
      />
      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-5">
        <p className="truncate text-xs font-bold uppercase tracking-wider text-primary-600">{product.category.name}</p>
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-ink-950 transition-colors group-hover:text-primary-700 sm:text-base">
          <Link href={`/produits/${product.slug}`} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>
        <p className="hidden text-sm text-ink-500 sm:line-clamp-2">{product.short_description}</p>
        {/* Prix sur sa propre ligne ; sur mobile, le bouton rond « + » est à droite de la disponibilité. */}
        <div className="mt-auto flex flex-col gap-1.5 pt-2 sm:pt-3">
          <Price price={product.price} compareAt={product.compare_at_price} highlight={onSale} />
          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-stretch">
            <StockBadge inStock={product.in_stock} />
            {product.in_stock && (
              <div className="shrink-0 sm:pt-2">
                <QuickAddButton
                  product={{ slug: product.slug, name: product.name, price: product.price, image: product.image?.image ?? null }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

type GridProps = {
  products: ProductSummary[];
  /** Sur mobile, cartes qui défilent horizontalement (carrousel) au lieu d'une grille. */
  mobileCarousel?: boolean;
};

export function ProductGrid({ products, mobileCarousel = false }: GridProps) {
  const layout = mobileCarousel
    ? "-mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:w-[64%] [&>*]:shrink-0 [&>*]:snap-start min-[400px]:[&>*]:w-[46%] sm:[&>*]:w-auto [&::-webkit-scrollbar]:hidden"
    : "grid grid-cols-1 min-[360px]:grid-cols-2";
  return (
    <div className={`${layout} gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4`}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Chargement des produits">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <div className="aspect-square bg-ink-100" />
          <div className="space-y-3 p-3 sm:p-5">
            <div className="h-3 w-1/3 rounded bg-ink-100" />
            <div className="h-4 w-3/4 rounded bg-ink-100" />
            <div className="h-5 w-1/2 rounded bg-ink-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
