import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/hq", "/dashboard", "/login", "/signup", "/forgot-password", "/reset-password", "/auth/"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
