"use client";

import { Loader2, Search, X } from "lucide-react";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { formatMAD } from "@/lib/format";
import type { Paginated, ProductSummary } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 5;

type Props = {
  id: string;
  onSubmit: () => void;
  autoFocus?: boolean;
};

/**
 * Champ de recherche avec suggestions instantanées (produits, photo et prix).
 * Flèches ↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer. Sans suggestion
 * choisie, Entrée affiche les résultats complets dans le catalogue (formulaire classique).
 */
export function SearchAutocomplete({ id, onSubmit, autoFocus = false }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  // Dernière réponse reçue, avec le terme recherché : les suggestions affichées en sont déduites.
  const [fetched, setFetched] = useState<{ term: string; items: ProductSummary[] }>({ term: "", items: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = `${id}-suggestions`;
  const term = query.trim();
  const searching = term.length >= MIN_CHARS;
  const loading = searching && fetched.term !== term;
  const results = searching && !loading ? fetched.items : [];

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/products/?search=${encodeURIComponent(term)}`, {
          signal: controller.signal,
          credentials: "omit",
          headers: { Accept: "application/json" },
        });
        const data: Paginated<ProductSummary> = res.ok ? await res.json() : { count: 0, next: null, previous: null, results: [] };
        setFetched({ term, items: data.results.slice(0, MAX_SUGGESTIONS) });
        setActive(-1);
      } catch (error) {
        // Requête annulée par une nouvelle frappe : la suivante prend le relais.
        if ((error as Error).name !== "AbortError") setFetched({ term, items: [] });
      }
    }, DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [term, searching]);

  const showPanel = open && searching;
  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const goTo = (product: ProductSummary) => {
    close();
    onSubmit();
    router.push(`/produits/${product.slug}`);
  };

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node)) close();
      }}
    >
      <Form
        action="/catalogue"
        role="search"
        onSubmit={(event) => {
          if (active >= 0 && results[active]) {
            event.preventDefault();
            goTo(results[active]);
            return;
          }
          close();
          onSubmit();
        }}
        className="relative"
      >
        <label htmlFor={id} className="sr-only">
          Rechercher un produit
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" aria-hidden />
        <input
          ref={input}
          id={id}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="Imprimante, scanner, caisse…"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={showPanel && active >= 0 ? `${listId}-${active}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              close();
            } else if (event.key === "ArrowDown" && results.length) {
              event.preventDefault();
              setOpen(true);
              setActive((index) => (index + 1) % results.length);
            } else if (event.key === "ArrowUp" && results.length) {
              event.preventDefault();
              setActive((index) => (index <= 0 ? results.length - 1 : index - 1));
            }
          }}
          className="field h-11 rounded-full border-ink-200 bg-ink-50 pl-10 pr-10 focus:bg-white [&::-webkit-search-cancel-button]:appearance-none"
        />
        {loading ? (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-400" aria-hidden />
        ) : (
          query && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => {
                setQuery("");
                close();
                input.current?.focus();
              }}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-primary-50 hover:text-primary-600"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )
        )}
      </Form>

      <div
        hidden={!showPanel}
        className="absolute inset-x-0 top-full z-50 mt-2 min-w-72 overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl shadow-ink-900/15"
      >
        <ul id={listId} role="listbox" aria-label="Suggestions de produits">
          {results.map((product, index) => (
            <li
              key={product.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // mousedown : choisir avant que le champ ne perde le focus.
              onMouseDown={(event) => {
                event.preventDefault();
                goTo(product);
              }}
              onMouseEnter={() => setActive(index)}
              className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 ${index === active ? "bg-primary-50" : ""}`}
            >
              <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                {product.image && (
                  <Image src={product.image.image} alt="" fill sizes="44px" className="object-cover" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-semibold ${index === active ? "text-primary-700" : "text-ink-900"}`}>
                  {product.name}
                </span>
                <span className="block truncate text-xs text-ink-500">{product.category.name}</span>
              </span>
              <span className={`shrink-0 text-sm font-extrabold ${product.compare_at_price ? "text-primary-600" : "text-ink-950"}`}>
                {formatMAD(product.price)}
              </span>
            </li>
          ))}
        </ul>
        {searching && !loading && results.length === 0 && (
          <p className="px-4 py-4 text-sm text-ink-500">Aucun produit ne correspond à « {term} ».</p>
        )}
        {results.length > 0 && (
          <Link
            href={`/catalogue?q=${encodeURIComponent(term)}`}
            onClick={() => {
              close();
              onSubmit();
            }}
            className="block border-t border-ink-200 bg-ink-50 px-4 py-3 text-sm font-bold text-primary-600 hover:bg-primary-50"
          >
            Voir tous les résultats pour « {term} »
          </Link>
        )}
      </div>
    </div>
  );
}
