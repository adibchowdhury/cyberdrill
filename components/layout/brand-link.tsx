import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function BrandLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors"
    >
      <ShieldCheck className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
      CyberDrill
    </Link>
  );
}
