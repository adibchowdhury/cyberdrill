import { articleHref, type Article } from "@/lib/blog/articles";
import { siteUrl } from "@/lib/site";

const context = "https://schema.org";

function absolute(path: string) {
  return `${siteUrl()}${path}`;
}

export function organizationData(description: string) {
  return {
    "@context": context,
    "@type": "Organization",
    name: "HackLynx",
    url: absolute("/"),
    description,
  };
}

export function courseData(name: string, description: string, path: string) {
  return {
    "@context": context,
    "@type": "Course",
    name,
    description,
    url: absolute(path),
    provider: { "@type": "Organization", name: "HackLynx", url: absolute("/") },
  };
}

export function articleData(article: Article) {
  const publisher = { "@type": "Organization", name: "HackLynx", url: absolute("/") };
  return {
    "@context": context,
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    image: absolute(article.image),
    datePublished: article.date,
    dateModified: article.updated ?? article.date,
    mainEntityOfPage: absolute(articleHref(article)),
    author: publisher,
    publisher,
  };
}

export function breadcrumbData(items: { name: string; path: string }[]) {
  return {
    "@context": context,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absolute(item.path),
    })),
  };
}
