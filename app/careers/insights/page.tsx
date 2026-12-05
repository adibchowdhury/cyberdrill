import type { Metadata } from "next";
import Link from "next/link";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { PageHeader } from "@/components/journey/page-header";

export const metadata: Metadata = {
  title: "Career Insights",
  description: "Explore cybersecurity salaries, hiring demand, trending technical skills, and career opportunities.",
};

export default function CareerInsightsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Career Insights"
        title="Compare cybersecurity careers"
        description="Explore cybersecurity salaries, hiring demand, trending technical skills, and career opportunities."
      />
      <div className="rounded-xl border border-dashed border-warning/40 bg-surface p-5">
        <ComingSoonBadge />
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          Salary and demand information will only be shown from properly sourced, cited data.
        </p>
      </div>
      <Link
        href="/careers"
        className="inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors"
      >
        Back to all careers
      </Link>
    </div>
  );
}
