"use client";

import Link from "next/link";
import { useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const BUSINESS_TYPES = [
  ["restaurant", "Restaurant / Café"],
  ["retail", "Commerce de détail"],
  ["supermarket", "Supérette / Supermarché"],
  ["bakery", "Boulangerie / Pâtisserie"],
  ["pharmacy", "Pharmacie / Parapharmacie"],
  ["other", "Autre"],
] as const;

type FieldErrors = Record<string, string[]>;

/** Ordre d'affichage des champs, pour trouver la première erreur. */
const FIELD_ORDER = ["full_name", "company_name", "email", "phone", "city", "business_type", "quantity", "message"];
type Status = "idle" | "sending" | "success" | "error";

type Props = {
  product: { slug: string; name: string } | null;
};

export function QuoteForm({ product }: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setErrors({});
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const res = await fetch(`${API_URL}/api/quotes/`, {
        method: "POST",
        credentials: "omit", // demande anonyme : aucun cookie envoyé
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...payload, product: product?.slug ?? null }),
      });
      if (res.ok) {
        setStatus("success");
        return;
      }
      if (res.status === 400) {
        const found: FieldErrors = await res.json();
        setErrors(found);
        focusFirstError(found);
      } else if (res.status === 429) setErrors({ form: ["Trop de demandes envoyées. Réessayez plus tard."] });
      else setErrors({ form: [`Erreur serveur (${res.status}). Réessayez dans un instant.`] });
    } catch {
      setErrors({ form: ["Impossible de joindre le serveur. Vérifiez votre connexion."] });
    }
    setStatus("error");
  }

  /** Sur mobile, le bouton d'envoi est en bas : on ramène le visiteur sur le premier champ en erreur. */
  function focusFirstError(found: FieldErrors) {
    const first = FIELD_ORDER.find((name) => found[name]);
    if (!first) return;
    requestAnimationFrame(() => document.getElementById(first)?.focus());
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-success-600/30 bg-white p-6 text-center sm:p-10" role="status">
        <p className="text-xl font-bold text-ink-950">Merci, votre demande a bien été envoyée !</p>
        <p className="mt-3 text-ink-500">Un conseiller vous contactera sous 24 h ouvrées.</p>
        <Link href="/catalogue" className="btn btn-primary mt-6 min-h-11">
          Retour au catalogue
        </Link>
      </div>
    );
  }

  const fieldError = (name: string) =>
    errors[name] && (
      <p id={`${name}-error`} className="mt-1 text-sm text-danger-600">
        {errors[name].join(" ")}
      </p>
    );
  const a11y = (name: string) => ({
    "aria-invalid": Boolean(errors[name]) || undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-ink-200 bg-white p-4 sm:p-8" noValidate>
      {product && (
        <p className="rounded-lg bg-ink-100 px-4 py-3 text-sm text-primary-600">
          Produit concerné : <strong>{product.name}</strong>
        </p>
      )}
      {errors.form && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-danger-600" role="alert">
          {errors.form.join(" ")}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
        <div>
          <label htmlFor="full_name" className="label">Nom complet *</label>
          <input id="full_name" name="full_name" required autoComplete="name" className="field" {...a11y("full_name")} />
          {fieldError("full_name")}
        </div>
        <div>
          <label htmlFor="company_name" className="label">Société</label>
          <input id="company_name" name="company_name" autoComplete="organization" className="field" {...a11y("company_name")} />
          {fieldError("company_name")}
        </div>
        <div>
          <label htmlFor="email" className="label">E-mail *</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="field" {...a11y("email")} />
          {fieldError("email")}
        </div>
        <div>
          <label htmlFor="phone" className="label">Téléphone *</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" required autoComplete="tel" placeholder="+212 6 12 34 56 78" className="field" {...a11y("phone")} />
          {fieldError("phone")}
        </div>
        <div>
          <label htmlFor="city" className="label">Ville *</label>
          <input id="city" name="city" required autoComplete="address-level2" className="field" {...a11y("city")} />
          {fieldError("city")}
        </div>
        <div>
          <label htmlFor="business_type" className="label">Type d&apos;activité</label>
          <select id="business_type" name="business_type" defaultValue="other" className="field" {...a11y("business_type")}>
            {BUSINESS_TYPES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {fieldError("business_type")}
        </div>
        <div>
          <label htmlFor="quantity" className="label">Nombre de postes / quantité</label>
          <input id="quantity" name="quantity" type="number" inputMode="numeric" min={1} defaultValue={1} className="field" {...a11y("quantity")} />
          {fieldError("quantity")}
        </div>
      </div>

      <div>
        <label htmlFor="message" className="label">Votre besoin *</label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          maxLength={3000}
          placeholder="Ex : restaurant de 40 couverts, besoin d'une caisse tactile, d'une imprimante cuisine et d'un terminal mobile."
          className="field"
          {...a11y("message")}
        />
        {fieldError("message")}
      </div>

      {/* Champ piège anti-robots, invisible pour les visiteurs. */}
      <div className="hidden" aria-hidden>
        <label htmlFor="website">Site web</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <button type="submit" className="btn btn-primary w-full py-3 text-base" disabled={status === "sending"}>
        {status === "sending" ? "Envoi en cours…" : "Envoyer ma demande"}
      </button>
      <p className="text-xs text-ink-500">
        Vos informations servent uniquement à traiter votre demande de devis (loi n° 09-08). En savoir plus :{" "}
        <Link href="/confidentialite" className="font-semibold underline underline-offset-2 hover:text-primary-600">
          confidentialité
        </Link>
        .
      </p>
    </form>
  );
}
