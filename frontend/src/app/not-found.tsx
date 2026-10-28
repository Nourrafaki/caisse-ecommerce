import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-sm font-semibold text-accent-500">Erreur 404</p>
      <h1 className="mt-2 text-3xl font-bold text-brand-900">Page introuvable</h1>
      <p className="mt-4 text-ink-500">Cette page ou ce produit n&apos;existe pas ou n&apos;est plus disponible.</p>
      <Link href="/catalogue" className="btn btn-primary mt-8">
        Voir le catalogue
      </Link>
    </div>
  );
}
