import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";

export function PreparedPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} description={description} />
      <Link
        href="/path"
        className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors"
      >
        Explore learning paths
      </Link>
    </div>
  );
}
