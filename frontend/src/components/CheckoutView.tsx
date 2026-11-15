"use client";

import { Banknote, Lock, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  CHECKOUT_KEY,
  type CheckoutForm,
  fetchPreview,
  type FieldErrors,
  getCheckoutKey,
  LAST_ORDER_KEY,
  type OrderPreview,
  submitOrder,
  validateCheckout,
} from "@/lib/checkout";
import { formatMAD } from "@/lib/format";

import { useCart } from "./CartProvider";

const EMPTY_FORM: CheckoutForm = {
  first_name: "",
  last_name: "",
  phone: "",
  email: "",
  company_name: "",
  shipping_line1: "",
  shipping_line2: "",
  shipping_city: "",
  shipping_postal_code: "",
  note: "",
};

type FieldProps = {
  name: keyof CheckoutForm;
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">;

export function CheckoutView() {
  const router = useRouter();
  const { lines, ready, clear } = useCart();
  const [form, setForm] = useState<CheckoutForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [placed, setPlaced] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => lines.map((l) => ({ product: l.slug, quantity: l.quantity })), [lines]);
  const itemsKey = JSON.stringify(items);

  // Récapitulatif officiel : prix, livraison et disponibilité recalculés par le serveur.
  useEffect(() => {
    if (!ready || items.length === 0) return;
    let cancelled = false;
    fetchPreview(items)
      .then((data) => {
        if (cancelled) return;
        setPreview(data);
        setPreviewFailed(false);
      })
      .catch(() => !cancelled && setPreviewFailed(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recalcul seulement si le contenu du panier change
  }, [ready, itemsKey]);

  if (!ready) return <div className="h-96 animate-pulse rounded-2xl bg-ink-100" aria-busy="true" />;

  if (lines.length === 0 && !placed) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-8 text-center sm:p-12">
        <ShoppingCart className="mx-auto h-10 w-10 text-ink-400" aria-hidden />
        <p className="mt-4 text-lg font-semibold text-ink-900">Votre panier est vide.</p>
        <Link href="/catalogue" className="btn btn-primary mt-6 min-h-11">
          Voir le catalogue
        </Link>
      </div>
    );
  }

  const update = (name: keyof CheckoutForm) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [name]: event.target.value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const blocking = (preview?.problems.length ?? 0) > 0;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = validateCheckout(form);
    if (Object.keys(local).length > 0) {
      setErrors(local);
      focusFirstError(local);
      return;
    }
    setSending(true);
    setErrors({});
    const result = await submitOrder({
      ...form,
      payment_method: "cod",
      idempotency_key: getCheckoutKey(),
      items,
    });
    if (result.ok) {
      try {
        sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(result.order));
        sessionStorage.removeItem(CHECKOUT_KEY);
      } catch {
        // Stockage indisponible : la page de confirmation affichera le numéro seul.
      }
      setPlaced(true);
      clear();
      router.replace(`/commande/confirmation?numero=${encodeURIComponent(result.order.number)}`);
      return;
    }
    setSending(false);
    setErrors(result.errors);
    if (result.status === 409) {
      fetchPreview(items).then(setPreview).catch(() => setPreviewFailed(true));
    }
    focusFirstError(result.errors);
  }

  function focusFirstError(found: FieldErrors) {
    const first = (Object.keys(EMPTY_FORM) as (keyof CheckoutForm)[]).find((name) => found[name]);
    requestAnimationFrame(() => {
      if (first) document.getElementById(`checkout-${first}`)?.focus();
      else alertRef.current?.focus();
    });
  }

  function Field({ name, label, required = false, hint, className = "", ...input }: FieldProps) {
    const id = `checkout-${name}`;
    const error = errors[name];
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
    return (
      <div className={className}>
        <label htmlFor={id} className="label">
          {label} {required ? <span aria-hidden>*</span> : <span className="font-normal text-ink-500">(facultatif)</span>}
        </label>
        <input
          id={id}
          name={name}
          value={form[name]}
          onChange={update(name)}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="field min-h-11"
          {...input}
        />
        {hint && (
          <p id={`${id}-hint`} className="mt-1 text-xs text-ink-500">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="mt-1 text-sm text-danger-600">
            {error.join(" ")}
          </p>
        )}
      </div>
    );
  }

  const generalErrors = [...(errors.form ?? []), ...(errors.items ?? [])];

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5 sm:space-y-6">
        {generalErrors.length > 0 && (
          <div ref={alertRef} tabIndex={-1} role="alert" className="rounded-xl border border-danger-600/30 bg-red-50 px-4 py-3 text-sm text-danger-600">
            {generalErrors.map((message) => (
              <p key={message}>{message}</p>
            ))}
            {errors.items && (
              <Link href="/panier" className="mt-1 inline-block font-semibold underline">
                Modifier mon panier
              </Link>
            )}
          </div>
        )}

        <fieldset className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6">
          <legend className="px-1 text-lg font-bold text-ink-950">Vos coordonnées</legend>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            {Field({ name: "first_name", label: "Prénom", required: true, autoComplete: "given-name" })}
            {Field({ name: "last_name", label: "Nom", required: true, autoComplete: "family-name" })}
            {Field({
              name: "phone",
              label: "Téléphone",
              required: true,
              type: "tel",
              inputMode: "tel",
              autoComplete: "tel",
              placeholder: "06 12 34 56 78",
              hint: "Nous vous appelons pour confirmer la livraison.",
            })}
            {Field({ name: "email", label: "E-mail", required: true, type: "email", inputMode: "email", autoComplete: "email", hint: "Pour recevoir la confirmation." })}
            {Field({ name: "company_name", label: "Société", autoComplete: "organization", className: "sm:col-span-2" })}
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6">
          <legend className="px-1 text-lg font-bold text-ink-950">Livraison</legend>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            {Field({ name: "shipping_line1", label: "Adresse", required: true, autoComplete: "address-line1", className: "sm:col-span-2" })}
            {Field({ name: "shipping_line2", label: "Complément d'adresse", autoComplete: "address-line2", className: "sm:col-span-2" })}
            {Field({ name: "shipping_city", label: "Ville", required: true, autoComplete: "address-level2" })}
            {Field({ name: "shipping_postal_code", label: "Code postal", inputMode: "numeric", autoComplete: "postal-code", maxLength: 5 })}
            <div className="sm:col-span-2">
              <label htmlFor="checkout-note" className="label">
                Notes de commande <span className="font-normal text-ink-500">(facultatif)</span>
              </label>
              <textarea
                id="checkout-note"
                name="note"
                rows={3}
                maxLength={1000}
                value={form.note}
                onChange={update("note")}
                placeholder="Horaires de livraison, étage, installation souhaitée…"
                className="field"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6">
          <legend className="px-1 text-lg font-bold text-ink-950">Paiement</legend>
          <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border-2 border-primary-600 bg-primary-50/40 p-4">
            <input type="radio" name="payment_method" value="cod" checked readOnly className="mt-1 h-5 w-5 accent-primary-600" />
            <span>
              <span className="flex items-center gap-2 font-semibold text-ink-950">
                <Banknote className="h-5 w-5 text-primary-600" aria-hidden />
                Paiement à la livraison
              </span>
              <span className="mt-1 block text-sm text-ink-700">
                Vous réglez en espèces au livreur, à la réception de votre matériel. Aucun paiement en ligne.
              </span>
            </span>
          </label>
        </fieldset>
      </div>

      <aside className="h-fit space-y-4 rounded-2xl border border-ink-200 bg-white p-4 sm:p-6 lg:sticky lg:top-24" aria-labelledby="recap-title">
        <h2 id="recap-title" className="text-lg font-bold text-ink-950">
          Récapitulatif
        </h2>
        {previewFailed && !preview && (
          <p className="text-sm text-danger-600" role="alert">
            Impossible de calculer le total pour le moment. Vérifiez votre connexion.
          </p>
        )}
        {!preview && !previewFailed && <div className="h-40 animate-pulse rounded-xl bg-ink-100" aria-busy="true" />}
        {preview && (
          <>
            <ul className="divide-y divide-ink-200 text-sm">
              {preview.items.map((item) => (
                <li key={item.product} className="flex justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink-900">{item.name}</span>
                    <span className="text-ink-500">
                      {item.quantity} × {formatMAD(item.unit_price)}
                    </span>
                    {!item.available && <span className="block font-medium text-danger-600">Stock insuffisant</span>}
                  </span>
                  <span className="whitespace-nowrap font-medium">{formatMAD(item.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-ink-200 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-500">Sous-total</dt>
                <dd className="font-medium">{formatMAD(preview.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Livraison</dt>
                <dd className="font-medium">{Number(preview.shipping_cost) === 0 ? "Offerte" : formatMAD(preview.shipping_cost)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-200 pt-2 text-base">
                <dt className="font-semibold">Total à payer à la livraison</dt>
                <dd className="whitespace-nowrap font-bold text-ink-950">{formatMAD(preview.total)}</dd>
              </div>
            </dl>
            {blocking && (
              <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-danger-600" role="alert">
                {preview.problems.map((p) => (
                  <p key={p.detail}>{p.detail}</p>
                ))}
                <Link href="/panier" className="font-semibold underline">
                  Ajuster mon panier
                </Link>
              </div>
            )}
          </>
        )}
        <button type="submit" className="btn btn-primary min-h-12 w-full text-base" disabled={sending || !preview || blocking}>
          {sending ? "Envoi en cours…" : "Confirmer la commande"}
        </button>
        <p className="text-xs text-ink-500">
          En confirmant, vous acceptez nos{" "}
          <Link href="/cgv" className="font-semibold underline underline-offset-2 hover:text-primary-600">
            conditions générales de vente
          </Link>{" "}
          et notre{" "}
          <Link href="/confidentialite" className="font-semibold underline underline-offset-2 hover:text-primary-600">
            politique de confidentialité
          </Link>
          .
        </p>
        <p className="flex items-start gap-2 text-xs text-ink-500">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Prix et frais de livraison calculés par nos serveurs. Vos informations servent uniquement au traitement de la commande.
        </p>
        <Link href="/panier" className="block text-center text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
          Retour au panier
        </Link>
      </aside>
    </form>
  );
}
