import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zgym — Family Meal & Gym Peer Review",
    short_name: "Zgym",
    description:
      "Snap meal proof photos for live family peer review and clear gym-tax punishments.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f5f1",
    theme_color: "#0d7a5f",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
