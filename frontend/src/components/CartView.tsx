"use client";

import { Trash2 } from "lucide-react";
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
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-8 text-center sm:p-12">
        <p className="text-lg font-semibold text-ink-900">Votre panier est vide.</p>
        <p className="mt-2 text-ink-500">Parcourez le catalogue pour trouver le matériel adapté à votre commerce.</p>
        <Link href="/catalogue" className="btn btn-primary mt-6 min-h-11">
          Voir le catalogue
        </Link>
      </div>
    );
  }

  const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_COST_CENTS;

  return (
    <div className="grid gap-5 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <ul className="divide-y divide-ink-200 rounded-2xl border border-ink-200 bg-white">
        {lines.map((line) => (
          <li key={line.slug} className="flex gap-3 p-3 sm:gap-4 sm:p-5">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink-100 sm:h-24 sm:w-24">
              {line.image && <Image src={line.image} alt={line.name} fill sizes="96px" className="object-cover" />}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
              <div className="flex items-start justify-between gap-2 sm:min-w-48 sm:flex-1">
                <div className="min-w-0">
                  <Link href={`/produits/${line.slug}`} className="line-clamp-2 font-semibold text-ink-900 hover:text-primary-600">
                    {line.name}
                  </Link>
                  <p className="mt-1 text-sm text-ink-500">{formatMAD(line.price)} l&apos;unité</p>
                </div>
                {/* Mobile : bouton icône en haut à droite, facile à atteindre au pouce. */}
                <RemoveButton name={line.name} onClick={() => removeItem(line.slug)} className="-mr-1.5 -mt-1.5 flex sm:hidden" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:flex-nowrap sm:justify-end sm:gap-4">
                <QuantityInput value={line.quantity} onChange={(q) => setQuantity(line.slug, q)} />
                <p className="whitespace-nowrap text-right font-semibold sm:w-32">{formatMAD(toCents(line.price) * line.quantity)}</p>
                <RemoveButton name={line.name} onClick={() => removeItem(line.slug)} className="hidden sm:flex" />
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink-950">Récapitulatif</h2>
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
            <dd className="font-bold text-ink-950">{formatMAD(subtotalCents + shippingCents)}</dd>
          </div>
        </dl>
        {shippingCents > 0 && (
          <p className="mt-4 text-xs text-ink-500">
            Livraison offerte dès {formatMAD(FREE_SHIPPING_THRESHOLD_CENTS)} d&apos;achat.
          </p>
        )}
        <Link href="/commande" className="btn btn-primary mt-6 min-h-11 w-full">
          Commander
        </Link>
        <p className="mt-2 text-center text-xs text-ink-500">Paiement à la livraison</p>
        <Link href="/devis" className="btn btn-outline mt-3 min-h-11 w-full">
          Demander un devis
        </Link>
      </aside>
    </div>
  );
}

function RemoveButton({ name, onClick, className }: { name: string; onClick: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm text-ink-500 hover:bg-ink-50 hover:text-danger-600 ${className}`}
      aria-label={`Retirer ${name} du panier`}
    >
      <Trash2 className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden />
      <span className="hidden sm:inline">Retirer</span>
    </button>
  );
}
