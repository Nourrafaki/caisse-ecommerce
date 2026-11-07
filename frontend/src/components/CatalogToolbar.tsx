"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Props = {
  count: number;
  search: string;
  sort: string;
  /** Bouton du panneau de filtres mobile, placé à côté du tri. */
  filters?: React.ReactNode;
};

export function CatalogToolbar({ count, search, sort, filters }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(changes: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page"); // tout changement de filtre revient à la première page
    const query = params.toString();
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname));
  }

  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
      <form
        role="search"
        className="flex w-full gap-2 sm:max-w-md"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("q");
          update({ q: typeof value === "string" ? value.trim() : "" });
        }}
      >
        <label htmlFor="catalog-search" className="sr-only">
          Rechercher un produit
        </label>
        <input
          id="catalog-search"
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={search}
          placeholder="Rechercher : imprimante, scanner…"
          className="field min-h-11 sm:min-h-0"
        />
        <button type="submit" className="btn btn-primary min-h-11 shrink-0 px-4 sm:min-h-0 sm:px-5">
          Rechercher
        </button>
      </form>
      <div className="flex items-center gap-2 text-sm text-ink-500 sm:gap-3">
        {filters}
        {/* Sous 400 px, le nombre de résultats reste annoncé aux lecteurs d'écran mais n'est pas affiché. */}
        <span aria-live="polite" className={`sr-only whitespace-nowrap min-[400px]:not-sr-only ${pending ? "opacity-50" : ""}`}>
          {count} produit{count > 1 ? "s" : ""}
        </span>
        <label htmlFor="catalog-sort" className="sr-only">
          Trier par
        </label>
        <select
          id="catalog-sort"
          value={sort}
          onChange={(event) => update({ tri: event.target.value })}
          className="field min-h-11 min-w-0 flex-1 py-2 sm:min-h-0 sm:w-auto sm:flex-none"
        >
          <option value="">Pertinence</option>
          <option value="prix-croissant">Prix croissant</option>
          <option value="prix-decroissant">Prix décroissant</option>
          <option value="nouveautes">Nouveautés</option>
        </select>
      </div>
    </div>
  );
}
