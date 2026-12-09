import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

const paths = ["/", "/learn", "/about", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return paths.map((path) => ({
    url: path === "/" ? `${base}/` : `${base}${path}`,
  }));
}
