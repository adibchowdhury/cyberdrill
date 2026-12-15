import { siteUrl } from "@/lib/site";

const context = "https://schema.org";

function absolute(path: string) {
  return `${siteUrl()}${path}`;
}

export function organizationData(description: string) {
  return {
    "@context": context,
    "@type": "Organization",
    name: "CyberDrill",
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
    provider: { "@type": "Organization", name: "CyberDrill", url: absolute("/") },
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
