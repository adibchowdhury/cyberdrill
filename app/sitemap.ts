import type { MetadataRoute } from "next";
import { allArticles, articleHref } from "@/lib/blog/articles";
import { siteUrl } from "@/lib/site";

// Path, module, lesson and project pages need an account, so only public pages are listed.
const pages = ["/", "/path", "/projects", "/interview-academy", "/blog", "/about", "/support", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    ...pages.map((path) => ({ url: path === "/" ? `${base}/` : `${base}${path}` })),
    ...allArticles().map((article) => ({ url: `${base}${articleHref(article)}`, lastModified: article.updated ?? article.date })),
  ];
}
