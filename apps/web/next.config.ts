import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Registre des catégories partagé avec le Worker (paquet TypeScript du monorepo).
  transpilePackages: ["@bobo/categories"],
  // Métadonnées (title, Open Graph, X) toujours écrites dans le <head> du HTML
  // initial : Telegram, Pinterest, Viber, Mastodon… ne figurent pas dans la
  // liste par défaut des robots et recevraient sinon des métadonnées streamées.
  htmlLimitedBots: /.*/,
  // La police des images de partage est lue sur disque : on l'embarque dans la fonction.
  outputFileTracingIncludes: {
    "/partage/image": ["./assets/fonts/**"],
    "/partage/article/[slug]": ["./assets/fonts/**"],
    "/partage/podcast/[slug]": ["./assets/fonts/**"],
    "/api/admin/share-preview": ["./assets/fonts/**"],
  },
  async headers() {
    return [
      {
        source: "/",
        headers: [{ key: "Vary", value: "Accept, Accept-Encoding" }],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.workers.dev",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
      {
        protocol: "https",
        hostname: "cdn.pixabay.com",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
      },
    ],
  },
};

export default nextConfig;
