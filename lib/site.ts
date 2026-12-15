import type { Metadata } from "next";

export function siteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || "http://localhost:3000").replace(/\/$/, "");
}

export function pageMeta(title: string, description: string): Metadata {
  const fullTitle = `${title} | CyberDrill`;
  return {
    title,
    description,
    openGraph: { title: fullTitle, description },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}
