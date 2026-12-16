import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// Path, module, lesson and project pages need an account, so only public pages are listed.
const pages = ["/", "/path", "/projects", "/learn", "/interview-academy", "/pricing", "/about", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return pages.map((path) => ({
    url: path === "/" ? `${base}/` : `${base}${path}`,
  }));
}
