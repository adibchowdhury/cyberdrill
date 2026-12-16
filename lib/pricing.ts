import { curriculumList } from "@/lib/path/data";
import { hasLessonContent } from "@/lib/path/lessons";

/** CyberDrill's one paid plan. Set by the owner on 2026-12-16 (docs/agents/backlog.md, "Owner launch work"). */
export const PRO_PLAN = {
  name: "CyberDrill Pro",
  monthly: "$9.99",
  yearly: "$99",
  yearlyPerMonth: "$8.25",
  /** 12 monthly payments cost $119.88; the yearly plan saves $20.88. */
  yearlySaving: "17%",
  /** Subscriptions open at the public release. */
  opens: "Monday, January 18, 2027",
  opensShort: "Jan 18",
} as const;

export type PathOffer = {
  slug: string;
  title: string;
  /** Modules free with a free account (phase 1). */
  free: number;
  freeTitle: string;
  /** Every module in the path, written or not. */
  total: number;
  /** Modules with lessons published today. */
  published: number;
};

/** What each path offers, from the curricula and the published lesson files. */
export function pathOffers(): PathOffer[] {
  return curriculumList().map((curriculum) => {
    const modules = curriculum.phases.flatMap((phase) => phase.modules);
    const free = modules.filter((module) => module.tier === "free");
    const freePhases = curriculum.phases.filter((phase) => phase.modules.some((module) => module.tier === "free"));
    return {
      slug: curriculum.slug,
      title: curriculum.title,
      free: free.length,
      freeTitle: freePhases.map((phase) => `Phase ${phase.number}: ${phase.title}`).join(", "),
      total: modules.length,
      published: modules.filter((module) => hasLessonContent(curriculum.slug, module.number, 1)).length,
    };
  });
}

/** Working Windows Server simulations, and how many of them are in free modules. */
export function simulationCounts() {
  const modules = curriculumList().flatMap((curriculum) => curriculum.phases.flatMap((phase) => phase.modules));
  const working = modules.filter((module) => module.project.status === "available");
  return { total: working.length, free: working.filter((module) => module.tier === "free").length };
}
