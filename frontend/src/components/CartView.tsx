"use client";

import Image from "next/image";
import Link from "next/link";

import { formatMAD, FREE_SHIPPING_THRESHOLD_CENTS, SHIPPING_COST_CENTS, toCents } from "@/lib/format";

import { QuantityInput } from "./AddToCart";
import { useCart } from "./CartProvider";

export function CartView() {
  const { lines, ready, subtotalCents, setQuantity, removeItem } = useCart();

  if (!ready) {
    return <div className="h-48 animate-pulse rounded-2xl bg-ink-100" aria-busy="true" />;
  }

  if (lines.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center">
        <p className="text-lg font-semibold text-ink-900">Votre panier est vide.</p>
        <p className="mt-2 text-ink-500">Parcourez le catalogue pour trouver le matériel adapté à votre commerce.</p>
        <Link href="/catalogue" className="btn btn-primary mt-6">
          Voir le catalogue
        </Link>
      </div>
    );
  }

  const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_COST_CENTS;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <ul className="divide-y divide-ink-200 rounded-2xl border border-ink-200 bg-white">
        {lines.map((line) => (
          <li key={line.slug} className="flex gap-4 p-4 sm:p-5">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-100 sm:h-24 sm:w-24">
              {line.image && <Image src={line.image} alt={line.name} fill sizes="96px" className="object-cover" />}
            </div>
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link href={`/produits/${line.slug}`} className="font-semibold text-ink-900 hover:text-brand-700">
                  {line.name}
                </Link>
                <p className="mt-1 text-sm text-ink-500">{formatMAD(line.price)} l&apos;unité</p>
              </div>
              <div className="flex items-center gap-4">
                <QuantityInput value={line.quantity} onChange={(q) => setQuantity(line.slug, q)} />
                <p className="w-32 text-right font-semibold">{formatMAD(toCents(line.price) * line.quantity)}</p>
                <button
                  type="button"
                  onClick={() => removeItem(line.slug)}
                  className="text-sm text-ink-500 hover:text-danger-600"
                  aria-label={`Retirer ${line.name} du panier`}
                >
                  Retirer
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-2xl border border-ink-200 bg-white p-6">
        <h2 className="text-lg font-bold text-brand-900">Récapitulatif</h2>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-500">Sous-total</dt>
            <dd className="font-medium">{formatMAD(subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-500">Livraison</dt>
            <dd className="font-medium">{shippingCents === 0 ? "Offerte" : formatMAD(shippingCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-ink-200 pt-3 text-base">
            <dt className="font-semibold">Total TTC</dt>
            <dd className="font-bold text-brand-900">{formatMAD(subtotalCents + shippingCents)}</dd>
          </div>
        </dl>
        {shippingCents > 0 && (
          <p className="mt-4 text-xs text-ink-500">
            Livraison offerte dès {formatMAD(FREE_SHIPPING_THRESHOLD_CENTS)} d&apos;achat.
          </p>
        )}
        <button type="button" className="btn btn-primary mt-6 w-full" disabled title="Bientôt disponible">
          Commander (bientôt disponible)
        </button>
        <Link href="/devis" className="btn btn-outline mt-3 w-full">
          Demander un devis
        </Link>
      </aside>
    </div>
  );
}
