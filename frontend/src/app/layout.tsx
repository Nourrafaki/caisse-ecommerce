import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";

import { CartProvider } from "@/components/CartProvider";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { TopBar } from "@/components/TopBar";
import { getCategories } from "@/lib/api";
import { SITE_NAME, SITE_URL } from "@/lib/site";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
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

export const viewport: Viewport = {
  // Le contenu s'étend sous l'encoche ; les marges de sécurité sont gérées en CSS (env(safe-area-inset-*)).
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${montserrat.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <CartProvider>
          <TopBar />
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}

/** Le menu mobile liste les catégories : en cas d'API indisponible, il s'affiche sans elles. */
async function SiteHeader() {
  const categories = await getCategories().catch(() => []);
  return <Header categories={categories.map(({ name, slug }) => ({ name, slug }))} />;
}
