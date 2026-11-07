import type { Metadata } from "next";
import { Suspense } from "react";

import { OrderConfirmationView } from "@/components/OrderConfirmationView";

export const metadata: Metadata = {
  title: "Commande confirmée",
  robots: { index: false },
};

export default function OrderConfirmationPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-ink-100" aria-busy="true" />}>
        <OrderConfirmationView />
      </Suspense>
    </div>
  );
}
