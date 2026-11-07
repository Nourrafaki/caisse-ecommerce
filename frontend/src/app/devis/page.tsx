import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/PageHeader";
import { QuoteForm } from "@/components/QuoteForm";
import { getProduct } from "@/lib/api";

export const metadata: Metadata = {
  title: "Demande de devis",
  description:
    "Demandez un devis gratuit pour équiper votre commerce ou restaurant en caisse enregistreuse et matériel POS au Maroc.",
  alternates: { canonical: "/devis" },
};

export default function QuotePage({ searchParams }: PageProps<"/devis">) {
  return (
    <>
      <PageHeader
        title="Demande de devis gratuit"
        description="Décrivez votre activité et vos besoins : un conseiller vous répond sous 24 h ouvrées avec une proposition adaptée."
      />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <Suspense fallback={<div className="h-[600px] animate-pulse rounded-2xl bg-ink-100" />}>
          <QuoteFormWithProduct searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function QuoteFormWithProduct({ searchParams }: { searchParams: PageProps<"/devis">["searchParams"] }) {
  const { produit } = await searchParams;
  const product = typeof produit === "string" ? await getProduct(produit) : null;
  return <QuoteForm product={product ? { slug: product.slug, name: product.name } : null} />;
}
