import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";

export function PreparedPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} description={description} />
      <Link
        href="/careers"
        className="inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors"
      >
        Explore Careers
      </Link>
    </div>
  );
}
