import type { NextConfig } from "next";

const apiUrl = new URL(process.env.API_URL ?? "http://127.0.0.1:8000");
const isLocalApi = ["localhost", "127.0.0.1"].includes(apiUrl.hostname);

const nextConfig: NextConfig = {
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
    remotePatterns: [
      {
        protocol: apiUrl.protocol.replace(":", "") as "http" | "https",
        hostname: apiUrl.hostname,
        port: apiUrl.port,
        pathname: "/media/**",
      },
    ],
    // L'optimiseur d'images de Next refuse les adresses locales (protection SSRF) :
    // en local on sert donc les images Django telles quelles.
    unoptimized: isLocalApi,
  },
};

export default nextConfig;
