import type { Metadata } from "next";

import { CheckoutView } from "@/components/CheckoutView";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = {
  title: "Commande",
  robots: { index: false },
};

export default function CheckoutPage() {
  return (
    <>
      <PageHeader title="Finaliser ma commande" description="Paiement à la livraison, partout au Maroc." />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <CheckoutView />
      </div>
    </>
  );
}
