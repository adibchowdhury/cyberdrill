import Link from "next/link";
import { ArrowRight, Check, GraduationCap, Monitor, Ticket } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { MarketingHero, marketingPrimaryButton } from "@/components/marketing/marketing-hero";
import { SectionHeading } from "@/components/marketing/section-heading";
import { SectionBand } from "@/components/home/section";
import { PathCard } from "@/components/path/path-card";
import { PathExplorer, type ExplorerPath } from "@/components/path/path-explorer";
import { PathIntro } from "@/components/path/path-intro";
import { getCurriculum, pathHref } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { curriculumStats } from "@/lib/path/stats";
import { PRO_PLAN } from "@/lib/pricing";

const signupHref = `/signup?next=${encodeURIComponent("/path")}`;

const steps = [
  {
    label: "01",
    title: "Learn",
    text: "Short lessons with interactive diagrams, the real commands you will use and the mistakes to avoid.",
    icon: GraduationCap,
  },
  {
    label: "02",
    title: "Practice",
    text: "Simulated machines and labs you control: type real commands and see exactly what they change.",
    icon: Monitor,
  },
  {
    label: "03",
    title: "Projects",
    text: "Every module ends with a ticket from a fictional company: requirements, not step-by-step instructions.",
    icon: Ticket,
  },
] as const;

const plans = [
  {
    title: "Free",
    text: "With a free account",
    items: ["Phase 1 of every learning path", "Its lessons, diagrams and projects", "Your progress saved to your account"],
  },
  {
    title: PRO_PLAN.name,
    text: `${PRO_PLAN.monthly} a month or ${PRO_PLAN.yearly} a year`,
    items: ["Every phase of every path", "Every simulation as it is built", "The Interview Academy"],
  },
] as const;

/** Two wide cards, then rows of three on large screens; a lone last card spans the row on medium screens. */
function cardSpan(index: number, count: number) {
  const large = index < 2 ? "lg:col-span-3" : "lg:col-span-2";
  const medium = count % 2 === 1 && index === count - 1 ? "md:col-span-2" : "";
  return `${medium} ${large}`;
}

function explorerPaths(): ExplorerPath[] {
  return learningPaths.flatMap((path) => {
    const curriculum = path.status === "available" ? getCurriculum(path.slug) : null;
    if (!curriculum) return [];
    const stats = curriculumStats(path.slug);
    return [
      {
        slug: path.slug,
        title: path.title,
        shortTitle: path.title.split(" ")[0],
        color: path.color,
        illustration: path.illustration,
        href: pathHref(path.slug),
        modules: stats.modules,
        lessons: stats.lessons,
        published: stats.published,
        phases: curriculum.phases.map((phase) => ({
          number: phase.number,
          title: phase.title,
          modules: phase.modules.length,
          free: phase.modules.length > 0 && phase.modules.every((pathModule) => pathModule.tier === "free"),
        })),
      },
    ];
  });
}

export function PathLanding({ signedIn, pro, intro = false }: { signedIn: boolean; pro: boolean; intro?: boolean }) {
  return (
    <div className="-mx-5 -my-8 min-[760px]:-mx-8">
      {intro ? <PathIntro /> : null}
      <MarketingHero
        titleId="path-hero-title"
        eyebrow="Learning paths"
        title="Pick a path. Build real skills."
        subheading="Five paths from fundamentals to job-ready. Every module teaches with lessons and interactive diagrams, then ends with a hands-on project in a simulated environment."
        primary={signedIn ? { href: "#paths", label: "Choose a path" } : { href: signupHref, label: "Get Started" }}
        secondary={signedIn ? { href: "/dashboard", label: "Your dashboard" } : { href: "#paths", label: "Explore paths" }}
        glow
        visual={<PathExplorer paths={explorerPaths()} />}
      />

      <SectionBand id="paths" tone="white" labelledBy="paths-title">
        <SectionHeading
          id="paths-title"
          eyebrow="Paths"
          title="Choose where to start"
          description={pro ? "Every phase of every path is open to you." : "Phase 1 of every path is free with an account."}
        />
        <ul className="mt-12 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-6">
          {learningPaths.map((path, index) => {
            const stats = curriculumStats(path.slug);
            return (
              <li key={path.slug} className={`min-w-0 ${cardSpan(index, learningPaths.length)}`}>
                <PathCard
                  path={path}
                  href={pathHref(path.slug)}
                  phases={stats.phases}
                  modules={stats.modules}
                  lessons={stats.lessons}
                  published={stats.published}
                />
              </li>
            );
          })}
        </ul>
      </SectionBand>

      <SectionBand id="path-how" tone="gray" labelledBy="path-how-title">
        <SectionHeading id="path-how-title" eyebrow="How it works" title="Learn it. Practice it. Prove it." />
        <ol className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.title}>
                <article className="h-full rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                  <div className="flex items-center justify-between">
                    <Icon className="h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-xs font-semibold tracking-[0.16em] text-muted">{step.label}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
                </article>
              </li>
            );
          })}
        </ol>
      </SectionBand>

      {pro ? null : (
        <SectionBand id="path-plans" tone="white" labelledBy="path-plans-title">
          <SectionHeading
            id="path-plans-title"
            eyebrow="Simple pricing"
            title="Start free. Go Pro for every path."
            description="Try phase 1 of every path before you pay anything."
          />
          <ul className="mx-auto mt-10 grid max-w-3xl gap-4 md:grid-cols-2">
            {plans.map((plan) => (
              <li key={plan.title}>
                <article className="h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
                  <h3 className="text-lg font-semibold text-foreground">{plan.title}</h3>
                  <p className="mt-1 text-sm text-muted">{plan.text}</p>
                  <ul className="mt-5 space-y-2">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-sm text-foreground">
                        <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            ))}
          </ul>
          <div className="mt-8 text-center">
            <Link
              href="/pricing"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors"
            >
              See pricing
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </SectionBand>
      )}

      <SectionBand id="path-cta" tone="gray" glow labelledBy="path-cta-title">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="path-cta-title" className="font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl">
            {signedIn ? "Pick up where you left off." : "Start your first path today."}
          </h2>
          <Link href={signedIn ? "/dashboard" : signupHref} className={`${marketingPrimaryButton} mt-8`}>
            {signedIn ? "Go to your dashboard" : "Get Started"}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </SectionBand>
      <SiteFooter />
    </div>
  );
}
