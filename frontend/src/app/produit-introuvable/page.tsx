import { notFound } from "next/navigation";

/**
 * Cible de réécriture de proxy.ts pour un slug produit inconnu : notFound() est appelé
 * hors de tout <Suspense>, la page est donc servie avec un vrai code HTTP 404.
 */
export default function ProductNotFound() {
  notFound();
}
