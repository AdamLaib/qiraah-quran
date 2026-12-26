import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Qira'ah — Minimalist Quran Reader",
    short_name: "Qira'ah",
    description:
      "Ultra-minimalist, local-first Quran web app and PWA with Madani Mushaf pages, Sabaq/Sabqi/Manzil Hifz tracker, Wave Fast-Scroller, Tafsir, and synced recitation.",
    start_url: "/",
    display: "standalone",
    background_color: "#141413",
    theme_color: "#141413",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
