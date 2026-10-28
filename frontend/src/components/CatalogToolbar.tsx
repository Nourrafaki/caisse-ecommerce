"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Props = {
  count: number;
  search: string;
  sort: string;
};

export function CatalogToolbar({ count, search, sort }: Props) {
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
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <form
        role="search"
        className="flex w-full max-w-md gap-2"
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
          defaultValue={search}
          placeholder="Rechercher : imprimante, scanner…"
          className="field"
        />
        <button type="submit" className="btn btn-primary">
          Rechercher
        </button>
      </form>
      <div className="flex items-center gap-3 text-sm text-ink-500">
        <span aria-live="polite" className={pending ? "opacity-50" : ""}>
          {count} produit{count > 1 ? "s" : ""}
        </span>
        <label htmlFor="catalog-sort" className="sr-only">
          Trier par
        </label>
        <select
          id="catalog-sort"
          value={sort}
          onChange={(event) => update({ tri: event.target.value })}
          className="field w-auto py-2"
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
