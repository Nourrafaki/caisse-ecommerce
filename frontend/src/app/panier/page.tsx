import type { Metadata } from "next";

import { CartView } from "@/components/CartView";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = {
  title: "Panier",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <>
      <PageHeader title="Votre panier" />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <CartView />
      </div>
    </>
  );
}
