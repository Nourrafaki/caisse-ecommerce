import Link from "next/link";

import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:py-24">
      <Logo size={72} className="mx-auto" />
      <p className="mt-8 text-sm font-semibold text-primary-600">Erreur 404</p>
      <h1 className="mt-2 text-3xl font-bold text-ink-950">Page introuvable</h1>
      <p className="mt-4 text-ink-500">Cette page ou ce produit n&apos;existe pas ou n&apos;est plus disponible.</p>
      <Link href="/catalogue" className="btn btn-primary mt-8 min-h-11">
        Voir le catalogue
      </Link>
    </div>
  );
}
