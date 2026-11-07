import { type NextRequest, NextResponse } from "next/server";

/**
 * Vrai HTTP 404 pour une fiche produit inexistante (BUG-008).
 *
 * Sans cela, la 1re visite d'un slug inconnu est servie en streaming par Next.js
 * (HTTP 200 + noindex). Ici, l'existence du produit est vérifiée auprès de l'API
 * avant le rendu ; un slug inconnu est réécrit vers /produit-introuvable, page
 * statique qui renvoie 404. L'URL affichée ne change pas.
 *
 * Résultats mis en cache 60 s par processus (simple optimisation) ; si l'API ne
 * répond pas, la requête continue normalement (la page gère elle-même l'absence).
 */
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";
const TTL_MS = 60_000;
const known = new Map<string, { exists: boolean; until: number }>();

async function productExists(slug: string): Promise<boolean | null> {
  const cached = known.get(slug);
  if (cached && cached.until > Date.now()) return cached.exists;
  try {
    const res = await fetch(`${API_URL}/api/products/${encodeURIComponent(slug)}/`, {
      method: "HEAD",
      signal: AbortSignal.timeout(2000),
    });
    if (res.status !== 200 && res.status !== 404) return null;
    const exists = res.status === 200;
    if (known.size > 1000) known.clear();
    known.set(slug, { exists, until: Date.now() + TTL_MS });
    return exists;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  if (slug && (await productExists(decodeURIComponent(slug))) === false) {
    return NextResponse.rewrite(new URL("/produit-introuvable", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/produits/:slug",
};
