import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aqua Rush",
    short_name: "Aqua Rush",
    description: "Rule the water. An endless ocean runner with live multiplayer racing.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b2f44",
    theme_color: "#0b2f44",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}