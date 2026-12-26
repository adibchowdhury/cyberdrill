import { EVERYTHING_FREE } from "@/lib/access-rules";
import Image from "next/image";
import Link from "next/link";
import { brandLogo } from "@/lib/brand";
import { pageContainerClass } from "@/components/layout/page-container";

const columns = [
  {
    title: "Platform",
    links: [
      { href: "/path", label: "Learning paths" },
      { href: "/projects", label: "Projects" },
      { href: "/interview-academy", label: "Interview Academy" },
      ...(EVERYTHING_FREE ? [] : [{ href: "/pricing", label: "Pricing" }]),
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/blog", label: "Blog" },
      { href: "/support", label: "Help and support" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-background">
      <div className={`${pageContainerClass} py-12`}>
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <Link href="/" className="inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <Image
                src={brandLogo.headerOnDark}
                alt="HackLynx home"
                width={brandLogo.width}
                height={brandLogo.height}
                unoptimized
                className="on-dark h-9 w-auto"
              />
              <Image src={brandLogo.headerOnLight} alt="HackLynx home" width={brandLogo.width} height={brandLogo.height} loading="lazy" unoptimized className="on-light h-9 w-auto" />
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted">Learn IT and cybersecurity by doing the work.</p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="text-sm font-semibold text-foreground">{column.title}</p>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 HackLynx</p>
          <p>Build skills. Prove skills.</p>
        </div>
      </div>
    </footer>
  );
}
