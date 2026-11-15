import type { NextConfig } from "next";

const apiUrl = new URL(process.env.API_URL ?? "http://127.0.0.1:8000");
const isLocalApi = ["localhost", "127.0.0.1"].includes(apiUrl.hostname);
// En production, Django renvoie des URL d'images absolues sur le domaine public (DJANGO_MEDIA_URL).
const mediaUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");

const mediaPattern = (url: URL) => ({
  protocol: url.protocol.replace(":", "") as "http" | "https",
  hostname: url.hostname,
  port: url.port,
  pathname: "/media/**",
});

// En-têtes de sécurité appliqués à toutes les pages. La CSP reste volontairement
// limitée aux directives sans risque pour les scripts inline de Next.js.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // Dossier de build séparé pour les tests de bout en bout (NEXT_DIST_DIR=.next-e2e).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [mediaPattern(apiUrl), mediaPattern(mediaUrl)],
    // 75 : qualité par défaut ; 90 : photos plein écran du diaporama d'accueil.
    qualities: [75, 90],
    // L'optimiseur d'images de Next refuse les adresses locales (protection SSRF) :
    // en local on sert donc les images Django telles quelles.
    unoptimized: isLocalApi,
  },
};

export default nextConfig;
