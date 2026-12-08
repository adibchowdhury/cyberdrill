import curriculumFile from "./windows-curriculum.json";

export type PhaseIcon =
  | "Activity"
  | "ClipboardList"
  | "Cloud"
  | "Monitor"
  | "Network"
  | "Server"
  | "Settings"
  | "ShieldCheck";

export type Lesson = {
  number: number;
  title: string;
  slug: string;
};

export type Project = {
  slug: string;
  title: string;
  scenario: string;
  status: "available" | "coming-soon";
  lessons: Lesson[];
};

export type Module = {
  number: number;
  title: string;
  slug: string;
  topics: string[];
  status: "available" | "coming-soon";
  project: Project;
};

export type Phase = {
  number: number;
  title: string;
  slug: string;
  shortName: string;
  icon: PhaseIcon;
  modules: Module[];
};

const PHASE_META: Record<number, { shortName: string; icon: PhaseIcon }> = {
  1: { shortName: "Foundations", icon: "Monitor" },
  2: { shortName: "Core Administration", icon: "Settings" },
  3: { shortName: "Server Infrastructure", icon: "Server" },
  4: { shortName: "Enterprise Infrastructure", icon: "Network" },
  5: { shortName: "Security Administration", icon: "ShieldCheck" },
  6: { shortName: "Cloud and Hybrid", icon: "Cloud" },
  7: { shortName: "Monitoring and Troubleshooting", icon: "Activity" },
  8: { shortName: "IT Operations", icon: "ClipboardList" },
};

type RawLesson = {
  number: number;
  slug: string;
  title: string;
};

type RawProject = {
  slug: string;
  title: string;
  scenario: string;
  status?: string;
  lessons?: RawLesson[];
};

type RawModule = {
  number: number;
  title: string;
  slug: string;
  topics?: string[];
  project?: RawProject;
};

type RawPhase = {
  number: number;
  title: string;
  slug: string;
  modules: RawModule[];
};

type RawCurriculum = {
  domain: { slug: string; title: string };
  phases: RawPhase[];
};

const curriculum = curriculumFile as RawCurriculum;

function toProject(raw: RawProject, moduleNumber: number): Project {
  if (typeof raw.scenario !== "string" || raw.scenario.length === 0) {
    throw new Error(`Module ${moduleNumber} is missing a project scenario.`);
  }
  const lessons = raw.lessons ?? [];
  if (lessons.some((lesson) => typeof lesson !== "object" || !lesson.slug || !lesson.title || typeof lesson.number !== "number")) {
    throw new Error(`Module ${moduleNumber} lessons must be objects with a number, slug, and title.`);
  }
  return {
    slug: raw.slug,
    title: raw.title,
    scenario: raw.scenario,
    status: raw.status === "available" ? "available" : "coming-soon",
    lessons: lessons.map((lesson) => ({ number: lesson.number, slug: lesson.slug, title: lesson.title })),
  };
}

function toModule(raw: RawModule): Module {
  if (!raw.project) throw new Error(`Module ${raw.number} is missing a project.`);
  const project = toProject(raw.project, raw.number);
  return {
    number: raw.number,
    title: raw.title,
    slug: raw.slug,
    topics: raw.topics ?? [],
    status: project.status,
    project,
  };
}

export const pathDomain = {
  slug: curriculum.domain.slug,
  title: curriculum.domain.title,
};

export const phases: Phase[] = curriculum.phases.map((phase) => {
  const meta = PHASE_META[phase.number];
  if (!meta) throw new Error(`Missing sidebar name for phase ${phase.number}.`);
  return {
    number: phase.number,
    title: phase.title,
    slug: phase.slug,
    shortName: meta.shortName,
    icon: meta.icon,
    modules: phase.modules.map(toModule),
  };
});

export const moduleCount = phases.reduce((sum, phase) => sum + phase.modules.length, 0);

function assertUniqueSlugs() {
  const phaseSlugs = new Set<string>();
  const moduleKeys = new Set<string>();
  const projectSlugs = new Set<string>();
  for (const phase of phases) {
    if (phaseSlugs.has(phase.slug)) throw new Error(`Duplicate phase slug ${phase.slug}.`);
    phaseSlugs.add(phase.slug);
    for (const item of phase.modules) {
      const key = `${phase.slug}/${item.slug}`;
      if (moduleKeys.has(key)) throw new Error(`Duplicate module slug ${key}.`);
      moduleKeys.add(key);
      if (projectSlugs.has(item.project.slug)) throw new Error(`Duplicate project slug ${item.project.slug}.`);
      projectSlugs.add(item.project.slug);
    }
  }
}

assertUniqueSlugs();

export function defaultPhase() {
  return phases.find((phase) => phase.modules.some((item) => item.status === "available")) ?? phases[0];
}

export function phaseFromQuery(value: string | string[] | undefined) {
  const slug = Array.isArray(value) ? value[0] : value;
  return phases.find((phase) => phase.slug === slug) ?? defaultPhase();
}

export function findPhase(phaseSlug: string) {
  return phases.find((phase) => phase.slug === phaseSlug) ?? null;
}

export function findModule(phaseSlug: string, moduleSlug: string) {
  const phase = findPhase(phaseSlug);
  const pathModule = phase?.modules.find((item) => item.slug === moduleSlug);
  if (!phase || !pathModule) return null;
  return { phase, module: pathModule };
}

export function findModuleLesson(phaseSlug: string, moduleSlug: string, lessonSlug: string) {
  const found = findModule(phaseSlug, moduleSlug);
  if (!found || found.module.project.status !== "available") return null;
  const lesson = found.module.project.lessons.find((item) => item.slug === lessonSlug);
  if (!lesson) return null;
  return { ...found, project: found.module.project, lesson };
}

export function findModuleProject(phaseSlug: string, moduleSlug: string, projectSlug: string) {
  const found = findModule(phaseSlug, moduleSlug);
  if (!found || found.module.project.status !== "available" || found.module.project.slug !== projectSlug) return null;
  return { ...found, project: found.module.project };
}

export function locateProject(projectSlug: string) {
  for (const phase of phases) {
    for (const pathModule of phase.modules) {
      if (pathModule.project.slug === projectSlug) return { phase, module: pathModule, project: pathModule.project };
    }
  }
  return null;
}

export function modulePath(phaseSlug: string, moduleSlug: string) {
  return `/path/${phaseSlug}/${moduleSlug}`;
}

export function projectPath(phaseSlug: string, moduleSlug: string, projectSlug: string) {
  return `/path/${phaseSlug}/${moduleSlug}/${projectSlug}`;
}

export function isProjectWorkspace(pathname: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  for (const phase of phases) {
    for (const pathModule of phase.modules) {
      if (pathModule.status !== "available") continue;
      if (path === projectPath(phase.slug, pathModule.slug, pathModule.project.slug)) return true;
    }
  }
  return false;
}

export function lessonPath(phaseSlug: string, moduleSlug: string, lessonSlug: string) {
  return `/path/${phaseSlug}/${moduleSlug}/lessons/${lessonSlug}`;
}

export function projectHref(projectSlug: string) {
  const found = locateProject(projectSlug);
  if (!found) return "/path";
  return projectPath(found.phase.slug, found.module.slug, found.project.slug);
}

export function lessonHref(projectSlug: string, lessonSlug: string) {
  const found = locateProject(projectSlug);
  if (!found) return "/path";
  return lessonPath(found.phase.slug, found.module.slug, lessonSlug);
}

export function firstAvailableModule() {
  for (const phase of phases) {
    for (const pathModule of phase.modules) {
      if (pathModule.status === "available") return { phase, module: pathModule, project: pathModule.project };
    }
  }
  return null;
}
