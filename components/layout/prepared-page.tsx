import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";

export function PreparedPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} description={description} />
      <Link
        href="/path"
        className="btn btn-primary inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold"
      >
        Explore learning paths
      </Link>
    </div>
  );
}
