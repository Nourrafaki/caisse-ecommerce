import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { CartProvider } from "@/components/CartProvider";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SITE_NAME, SITE_URL } from "@/lib/site";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Caisses enregistreuses et matériel POS au Maroc`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Caisses enregistreuses tactiles, terminaux POS, imprimantes thermiques et accessoires pour commerces et restaurants au Maroc. Prix en dirhams, devis gratuit.",
  openGraph: { type: "website", locale: "fr_MA", siteName: SITE_NAME },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <CartProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
