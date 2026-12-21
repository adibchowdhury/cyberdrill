import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HackLynx",
    short_name: "HackLynx",
    description: "Learn IT and cybersecurity by doing the work.",
    start_url: "/",
    display: "standalone",
    background_color: "#18181b",
    theme_color: "#0057FF",
    icons: [
      { src: "/HackLynx-Logo-Kit/Icons/favicon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/HackLynx-Logo-Kit/Icons/favicon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/HackLynx-Logo-Kit/Icons/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
