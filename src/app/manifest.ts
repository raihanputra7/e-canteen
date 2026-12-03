import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "E-Canteen Unpam Viktor",
    short_name: "E-Canteen",
    description: "Pesan makanan tanpa antre di gedung kantin baru Kampus Viktor",
    start_url: "/beranda",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#003366",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
      {
        src: "/icons/icon-maskable.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
