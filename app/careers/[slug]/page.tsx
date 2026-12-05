import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChooseRoleButton } from "@/components/careers/choose-role-button";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { PageHeader } from "@/components/journey/page-header";
import { getAvailableJobs, getJob } from "@/lib/journey/jobs";
import { getPathway } from "@/lib/journey/pathways";

type CareerPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAvailableJobs().map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({ params }: CareerPageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = getJob(slug);
  if (!job || job.status !== "available") {
    return { title: "Career" };
  }
  return {
    title: job.title,
    description: job.summary,
  };
}

export default async function CareerDetailPage({ params }: CareerPageProps) {
  const { slug } = await params;
  const job = getJob(slug);
  const pathway = job ? getPathway(job.slug) : undefined;
  if (!job || job.status !== "available" || !pathway) notFound();

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Career" title={job.title} description={job.summary} />
      <p className="text-sm font-medium text-muted">{job.level}</p>
      <ul className="flex flex-wrap gap-2" aria-label="Skill areas">
        {job.skillAreas.map((area) => (
          <li key={area} className="rounded-md bg-raised px-2 py-1 text-xs text-foreground">
            {area}
          </li>
        ))}
      </ul>
      <section className="space-y-4" aria-labelledby="career-competencies">
        <h2 id="career-competencies" className="text-xl font-semibold tracking-tight">
          Competencies
        </h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {pathway.competencies.map((competency) => (
            <li key={competency.id} className="rounded-xl border border-line bg-surface p-5 shadow-sm">
              <h3 className="text-base font-semibold tracking-tight">{competency.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{competency.description}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="rounded-xl border border-dashed border-warning/40 bg-surface p-5">
        <ComingSoonBadge />
        <p className="mt-3 text-sm leading-6 text-foreground">Training for this career is being built</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <ChooseRoleButton slug={job.slug} />
        <Link
          href="/careers"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors"
        >
          Back to all careers
        </Link>
      </div>
    </div>
  );
}
