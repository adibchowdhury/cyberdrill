import Link from "next/link";
import { ArrowRight, GraduationCap, Monitor, Ticket } from "lucide-react";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { SiteFooter } from "@/components/layout/site-footer";
import { MarketingHero, marketingPrimaryButton } from "@/components/marketing/marketing-hero";
import { SectionHeading } from "@/components/marketing/section-heading";
import { SectionBand } from "@/components/home/section";
import { PathArtwork, PathMark } from "@/components/path/path-card";
import { pathHref } from "@/lib/path/data";
import { learningPaths, type Path } from "@/lib/path/paths";
import { curriculumStats } from "@/lib/path/stats";

const signupHref = `/signup?next=${encodeURIComponent("/path")}`;

const cardClass = "block h-full rounded-xl border border-line bg-surface p-5 shadow-sm outline-none md:p-6";

const steps = [
  {
    title: "Learn",
    text: "Textbook lessons with interactive visuals.",
    icon: GraduationCap,
  },
  {
    title: "Build",
    text: "A project at the end of every module, with tickets from a fictional company.",
    icon: Ticket,
  },
  {
    title: "Practise",
    text: "Hands-on simulated environments. Working simulations for some Windows Administration projects, with more being built.",
    icon: Monitor,
  },
] as const;

function PathMarketingCard({ path }: { path: Path }) {
  const available = path.status === "available";
  const stats = available ? curriculumStats(path.slug) : null;
  const body = (
    <>
      <div style={{ color: path.color }}>
        <PathMark illustration={path.illustration} />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-foreground">{path.title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{path.description}</p>
      {stats ? (
        <p className="mt-4 text-sm text-foreground">
          {stats.phases} phases · {stats.modules} modules
        </p>
      ) : (
        <p className="mt-4">
          <ComingSoonBadge />
        </p>
      )}
    </>
  );

  if (!available) {
    return <article className={`${cardClass} border-dashed`}>{body}</article>;
  }

  return (
    <Link href={pathHref(path.slug)} className={`${cardClass} hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent`}>
      {body}
    </Link>
  );
}

export function PathLanding() {
  const windows = learningPaths.find((path) => path.slug === "windows-administration");

  return (
    <div className="-mx-5 -my-8 min-[760px]:-mx-8">
      <MarketingHero
        titleId="path-hero-title"
        eyebrow="Learning paths"
        title="Pick a path. Build real skills."
        subheading="Structured paths from fundamentals to job-ready, with textbook lessons, interactive visuals and hands-on projects in simulated environments."
        primary={{ href: signupHref, label: "Get Started" }}
        secondary={{ href: "#paths", label: "Explore paths" }}
        glow
        visual={windows ? <PathArtwork path={windows} large /> : null}
      />

      <SectionBand id="paths" tone="white" labelledBy="paths-title">
        <SectionHeading id="paths-title" eyebrow="Paths" title="Choose where to start" />
        <ul className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {learningPaths.map((path) => (
            <li key={path.slug} className="min-w-0">
              <PathMarketingCard path={path} />
            </li>
          ))}
        </ul>
      </SectionBand>

      <SectionBand id="path-how" tone="gray" labelledBy="path-how-title">
        <SectionHeading id="path-how-title" title="How every path works" />
        <ol className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.title}>
                <article className="h-full rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                  <Icon className="h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
                </article>
              </li>
            );
          })}
        </ol>
      </SectionBand>

      <SectionBand id="path-cta" tone="gray" glow labelledBy="path-cta-title">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="path-cta-title" className="font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl">
            Start your first path today.
          </h2>
          <Link href={signupHref} className={`${marketingPrimaryButton} mt-8`}>
            Get Started
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </SectionBand>
      <SiteFooter />
    </div>
  );
}
