import Link from "next/link";
import { connection } from "next/server";
import { PathIcon } from "@/components/path/icons";
import { ContinueCard, PathSidePanel, type ContinueCardModel } from "@/components/path/path-side-panel";
import { Roadmap, type RoadmapProject } from "@/components/path/roadmap";
import { domains, type Domain } from "@/lib/path/data";
import {
  domainStep,
  emptyPathProgress,
  getPathProgress,
  progressTotals,
  type PathProgress,
} from "@/lib/path/progress";
import { createClient } from "@/lib/supabase/server";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function selectedDomain(requested: string | string[] | undefined, progress: PathProgress) {
  const value = Array.isArray(requested) ? requested[0] : requested;
  const match = domains.find((domain) => domain.slug === value);
  if (match) return match;
  return domains.find((domain) => domainStep(domain, progress)) ?? domains[0];
}

async function readSignedIn() {
  await connection();
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    return Boolean(data?.claims.sub);
  } catch {
    return false;
  }
}

function roadmapProjects(domain: Domain, progress: PathProgress): RoadmapProject[] {
  const step = domainStep(domain, progress);
  return domain.projects.map((project) => {
    const record = progress.projects[project.number];
    const lessons = project.lessons.map((lesson) => {
      const state = record?.lessons[lesson.slug];
      const current = step?.type === "lesson" && step.project.number === project.number && step.lesson.slug === lesson.slug;
      return {
        number: lesson.number,
        title: lesson.title,
        slug: lesson.slug,
        walkthroughDone: Boolean(state?.walkthroughDone),
        diyDone: Boolean(state?.diyDone),
        current,
        href: `/path/${domain.slug}/${project.slug}/${lesson.slug}`,
      };
    });
    const completed = Boolean(record?.projectCompleted);
    const currentMilestone = step?.type === "milestone" && step.project.number === project.number;
    const inProgress = !completed && !currentMilestone && lessons.some((lesson) => lesson.walkthroughDone || lesson.diyDone);
    return {
      number: project.number,
      name: project.name,
      slug: project.slug,
      icon: project.icon,
      scenario: project.scenario,
      href: `/path/${domain.slug}/${project.slug}`,
      completed,
      currentMilestone,
      inProgress,
      lessons,
    };
  });
}

function continueCard(domain: Domain, progress: PathProgress, signedIn: boolean): ContinueCardModel {
  const step = domainStep(domain, progress);
  const totals = progressTotals(progress);
  const started =
    signedIn && (totals.completedLessons > 0 || totals.completedProjects > 0 || (step?.type === "lesson" && step.phase === "Do it yourself"));

  if (!step || step.type === "milestone") {
    const project = step?.type === "milestone" ? step.project : domain.projects[0];
    return {
      eyebrow: started ? "Continue" : "Start here",
      lessonTitle: project.name,
      projectName: project.name,
      phase: "Walkthrough",
      href: `/path/${domain.slug}/${project.slug}`,
      action: "Start",
      comingSoon: domain.comingSoon,
    };
  }

  return {
    eyebrow: started ? "Continue" : "Start here",
    lessonTitle: step.lesson.title,
    projectName: step.project.name,
    phase: step.phase,
    href: `/path/${domain.slug}/${step.project.slug}/${step.lesson.slug}`,
    action: step.phase === "Do it yourself" ? "Continue" : "Start",
    comingSoon: domain.comingSoon,
  };
}

export async function LearningPath({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string | string[] }>;
}) {
  const [params, signedIn] = await Promise.all([searchParams, readSignedIn()]);
  const progress = signedIn ? getPathProgress() : emptyPathProgress();
  const domain = selectedDomain(params.domain, progress);
  const current = continueCard(domain, progress, signedIn);
  const summary = progressTotals(progress);
  const completed = domain.projects.filter((project) => progress.projects[project.number]?.projectCompleted).length;
  const total = domain.projects.length;
  const percent = domain.comingSoon || total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="flex flex-col gap-8 min-[760px]:flex-row min-[760px]:items-start min-[760px]:gap-10 min-[1280px]:mx-auto min-[1280px]:w-full min-[1280px]:max-w-[1420px]">
      <nav
        aria-label="Learning path"
        className="min-w-0 min-[760px]:sticky min-[760px]:top-[68px] min-[760px]:w-[260px] min-[760px]:shrink-0 min-[760px]:self-start"
      >
        <p className="mb-3 hidden text-xs font-medium tracking-[0.08em] text-muted uppercase min-[760px]:block">
          Learning path
        </p>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 min-[760px]:mx-0 min-[760px]:flex-col min-[760px]:overflow-visible min-[760px]:px-0 min-[760px]:pb-0">
          {domains.map((item) => {
            const active = item.slug === domain.slug;
            return (
              <Link
                key={item.slug}
                href={`/path?domain=${item.slug}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-12 shrink-0 items-center gap-3 rounded-[10px] px-3 text-sm font-medium motion-safe:transition-colors ${focusRing} ${
                  active ? "bg-selected text-accent" : "bg-surface text-foreground hover:bg-hover"
                }`}
              >
                <PathIcon name={item.icon} className="h-5 w-5" />
                {item.shortName}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-6 min-[760px]:max-w-[760px]">
        <div className="min-[1280px]:hidden">
          <ContinueCard {...current} />
        </div>
        <section>
          <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Domain {domain.number}</p>
          <h1 className="mt-2 text-[28px] leading-tight font-bold">{domain.name}</h1>
          <p className="mt-2 text-base text-muted">{domain.description}</p>
          <div className="mt-5 h-1 w-[300px] max-w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full bg-success" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">
            {domain.comingSoon ? `Coming soon · ${total} projects planned` : `${completed} of ${total} projects completed`}
          </p>
          <div className="mt-6">
            <Roadmap key={domain.slug} domainSlug={domain.slug} comingSoon={domain.comingSoon} projects={roadmapProjects(domain, progress)} />
          </div>
        </section>
      </div>
      <PathSidePanel current={current} progress={summary} signedIn={signedIn} />
    </div>
  );
}
