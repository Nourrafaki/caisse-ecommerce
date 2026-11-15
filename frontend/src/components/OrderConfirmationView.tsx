"use client";

import { CheckCircle2, Phone } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

import { LAST_ORDER_KEY, type OrderConfirmation } from "@/lib/checkout";
import { formatMAD } from "@/lib/format";

const subscribe = () => () => {};
const readStored = () => {
  try {
    return sessionStorage.getItem(LAST_ORDER_KEY);
  } catch {
    return null;
  }
};

/** Confirmation : le détail vient de la réponse du serveur gardée dans l'onglet (aucune donnée
 * client n'est relue depuis l'API, donc personne ne peut consulter la commande d'un autre). */
export function OrderConfirmationView() {
  const number = useSearchParams().get("numero") ?? "";
  const stored = useSyncExternalStore(subscribe, readStored, () => null);
  let order: OrderConfirmation | null = null;
  try {
    const parsed = stored ? (JSON.parse(stored) as OrderConfirmation) : null;
    order = parsed && parsed.number === number ? parsed : null;
  } catch {
    order = null;
  }

  if (!number) {
    return (
      <div className="rounded-2xl border border-ink-200 bg-white p-8 text-center">
        <p className="font-semibold text-ink-900">Aucune commande à afficher.</p>
        <Link href="/catalogue" className="btn btn-primary mt-6 min-h-11">
          Voir le catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl border border-success-600/30 bg-white p-5 text-center sm:p-8" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-success-600" aria-hidden />
        <h1 className="mt-3 text-2xl font-bold text-ink-950 sm:text-3xl">Merci, votre commande est enregistrée !</h1>
        <p className="mt-3 text-sm text-ink-500">Numéro de commande</p>
        <p className="mt-1 break-all text-2xl font-bold tracking-wide text-primary-600 sm:text-3xl">{number}</p>
        <p className="mx-auto mt-4 max-w-md text-sm text-ink-700">
          {order ? (
            <>
              Nous vous appelons au <strong className="whitespace-nowrap">{order.phone}</strong> pour confirmer votre commande.
            </>
          ) : (
            "Nous vous appelons pour confirmer votre commande."
          )}{" "}
          Conservez ce numéro pour tout échange avec nous.
        </p>
      </div>

      <div className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink-950">
          <Phone className="h-5 w-5 text-primary-600" aria-hidden />
          Et maintenant ?
        </h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-700">
          <li>Nous vous appelons pour confirmer la commande et convenir de la livraison.</li>
          <li>Votre matériel est préparé puis expédié.</li>
          <li>
            Vous payez <strong>en espèces à la livraison</strong>
            {order && <> : {formatMAD(order.total)}</>}.
          </li>
        </ol>
      </div>

      {order && (
        <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6" aria-labelledby="articles-title">
            <h2 id="articles-title" className="text-lg font-bold text-ink-950">
              Articles
            </h2>
            <ul className="mt-3 divide-y divide-ink-200 text-sm">
              {order.items.map((item) => (
                <li key={item.product_sku} className="flex justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink-900">{item.product_name}</span>
                    <span className="text-ink-500">
                      {item.quantity} × {formatMAD(item.unit_price)}
                    </span>
                  </span>
                  <span className="whitespace-nowrap font-medium">{formatMAD(item.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-2 border-t border-ink-200 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-500">Sous-total</dt>
                <dd>{formatMAD(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Livraison</dt>
                <dd>{Number(order.shipping_cost) === 0 ? "Offerte" : formatMAD(order.shipping_cost)}</dd>
              </div>
              <div className="flex justify-between text-base">
                <dt className="font-semibold">Total</dt>
                <dd className="font-bold text-ink-950">{formatMAD(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6" aria-labelledby="livraison-title">
            <h2 id="livraison-title" className="text-lg font-bold text-ink-950">
              Livraison et paiement
            </h2>
            <address className="mt-3 break-words text-sm not-italic leading-relaxed text-ink-700">
              {order.full_name}
              <br />
              {order.shipping_line1}
              {order.shipping_line2 && (
                <>
                  <br />
                  {order.shipping_line2}
                </>
              )}
              <br />
              {order.shipping_postal_code && `${order.shipping_postal_code} `}
              {order.shipping_city}
              <br />
              {order.phone}
            </address>
            <p className="mt-4 rounded-xl bg-ink-50 px-3 py-2 text-sm text-ink-700">
              {order.payment_method_label} · <span className="font-medium">{order.payment_status_label}</span>
            </p>
          </section>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/catalogue" className="btn btn-primary min-h-11">
          Continuer mes achats
        </Link>
        <Link href="/contact" className="btn btn-outline min-h-11">
          Nous contacter
        </Link>
      </div>
    </div>
  );
}
