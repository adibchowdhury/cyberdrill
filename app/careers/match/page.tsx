import type { Metadata } from "next";
import Link from "next/link";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { PageHeader } from "@/components/journey/page-header";

export const metadata: Metadata = {
  title: "Career Match",
  description: "Find cybersecurity roles that fit your interests, personality, strengths, and preferred work style.",
};

export default function CareerMatchPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Career Match"
        title="Not sure which cybersecurity career fits you?"
        description="Find cybersecurity roles that fit your interests, personality, strengths, and preferred work style."
      />
      <div className="rounded-xl border border-dashed border-warning/40 bg-surface p-5">
        <ComingSoonBadge />
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          The planned tool is an interactive assessment that suggests possible career paths from interests, strengths,
          work preferences, and realistic workplace scenarios. Results will be informational, not scientific
          predictions. The tool will be free and will not require an account.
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
