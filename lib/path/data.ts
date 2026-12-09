import networkCurriculumFile from "./curricula/network-engineering.json";
import windowsCurriculumFile from "./curricula/windows-administration.json";

export type PhaseIcon =
  | "Activity"
  | "ClipboardList"
  | "Cloud"
  | "GitBranch"
  | "Monitor"
  | "Network"
  | "Route"
  | "Server"
  | "Settings"
  | "ShieldCheck"
  | "Wifi";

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

export type Curriculum = {
  slug: string;
  title: string;
  phases: Phase[];
  moduleCount: number;
};

const phaseIcons = new Set<PhaseIcon>([
  "Activity",
  "ClipboardList",
  "Cloud",
  "GitBranch",
  "Monitor",
  "Network",
  "Route",
  "Server",
  "Settings",
  "ShieldCheck",
  "Wifi",
]);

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
  shortName?: string;
  icon?: string;
  modules: RawModule[];
};

type RawCurriculum = {
  domain: { slug: string; title: string };
  phases: RawPhase[];
};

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

function toCurriculum(file: RawCurriculum): Curriculum {
  const phases = file.phases.map((phase) => {
    if (!phase.shortName || !phase.icon || !phaseIcons.has(phase.icon as PhaseIcon)) {
      throw new Error(`Phase ${phase.number} of ${file.domain.slug} is missing a sidebar name or icon.`);
    }
    return {
      number: phase.number,
      title: phase.title,
      slug: phase.slug,
      shortName: phase.shortName,
      icon: phase.icon as PhaseIcon,
      modules: phase.modules.map(toModule),
    };
  });
  return {
    slug: file.domain.slug,
    title: file.domain.title,
    phases,
    moduleCount: phases.reduce((sum, phase) => sum + phase.modules.length, 0),
  };
}

const registry = new Map<string, Curriculum>(
  [windowsCurriculumFile, networkCurriculumFile].map((file) => {
    const curriculum = toCurriculum(file as RawCurriculum);
    return [curriculum.slug, curriculum];
  }),
);

function assertUniqueSlugs() {
  const phaseSlugs = new Set<string>();
  const projectSlugs = new Set<string>();
  for (const curriculum of registry.values()) {
    const moduleKeys = new Set<string>();
    for (const phase of curriculum.phases) {
      if (phaseSlugs.has(phase.slug)) throw new Error(`Duplicate phase slug ${phase.slug}.`);
      phaseSlugs.add(phase.slug);
      for (const item of phase.modules) {
        const key = `${curriculum.slug}/${phase.slug}/${item.slug}`;
        if (moduleKeys.has(key)) throw new Error(`Duplicate module slug ${key}.`);
        moduleKeys.add(key);
        if (projectSlugs.has(item.project.slug)) throw new Error(`Duplicate project slug ${item.project.slug}.`);
        projectSlugs.add(item.project.slug);
      }
    }
  }
}

assertUniqueSlugs();

export function curriculumList() {
  return [...registry.values()];
}

export function getCurriculum(pathSlug: string) {
  return registry.get(pathSlug) ?? null;
}

export function pathHref(pathSlug: string) {
  return `/path/${pathSlug}`;
}

export function defaultPhase(pathSlug: string) {
  const curriculum = getCurriculum(pathSlug);
  if (!curriculum) return null;
  return curriculum.phases.find((phase) => phase.modules.some((item) => item.status === "available")) ?? curriculum.phases[0] ?? null;
}

export function phaseFromQuery(pathSlug: string, value: string | string[] | undefined) {
  const curriculum = getCurriculum(pathSlug);
  const slug = Array.isArray(value) ? value[0] : value;
  return curriculum?.phases.find((phase) => phase.slug === slug) ?? defaultPhase(pathSlug);
}

export function findPhase(pathSlug: string, phaseSlug: string) {
  return getCurriculum(pathSlug)?.phases.find((phase) => phase.slug === phaseSlug) ?? null;
}

export function findModule(pathSlug: string, phaseSlug: string, moduleSlug: string) {
  const phase = findPhase(pathSlug, phaseSlug);
  const pathModule = phase?.modules.find((item) => item.slug === moduleSlug);
  if (!phase || !pathModule) return null;
  return { phase, module: pathModule };
}

export function findModuleProject(pathSlug: string, phaseSlug: string, moduleSlug: string, projectSlug: string) {
  const found = findModule(pathSlug, phaseSlug, moduleSlug);
  if (!found || found.module.project.status !== "available" || found.module.project.slug !== projectSlug) return null;
  return { ...found, project: found.module.project };
}

export function locateProject(projectSlug: string) {
  for (const curriculum of registry.values()) {
    for (const phase of curriculum.phases) {
      for (const pathModule of phase.modules) {
        if (pathModule.project.slug === projectSlug) {
          return { pathSlug: curriculum.slug, phase, module: pathModule, project: pathModule.project };
        }
      }
    }
  }
  return null;
}

export function phasePath(pathSlug: string, phaseSlug: string) {
  return `${pathHref(pathSlug)}?phase=${phaseSlug}`;
}

export function modulePath(pathSlug: string, phaseSlug: string, moduleSlug: string) {
  return `${pathHref(pathSlug)}/${phaseSlug}/${moduleSlug}`;
}

export function projectPath(pathSlug: string, phaseSlug: string, moduleSlug: string, projectSlug: string) {
  return `${pathHref(pathSlug)}/${phaseSlug}/${moduleSlug}/${projectSlug}`;
}

export function lessonPath(pathSlug: string, phaseSlug: string, moduleSlug: string, lessonSlug: string) {
  return `${pathHref(pathSlug)}/${phaseSlug}/${moduleSlug}/lessons/${lessonSlug}`;
}

export function isProjectWorkspace(pathname: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  for (const curriculum of registry.values()) {
    for (const phase of curriculum.phases) {
      for (const pathModule of phase.modules) {
        if (pathModule.status !== "available") continue;
        if (path === projectPath(curriculum.slug, phase.slug, pathModule.slug, pathModule.project.slug)) return true;
      }
    }
  }
  return false;
}

export function projectHref(projectSlug: string) {
  const found = locateProject(projectSlug);
  if (!found) return "/path";
  return projectPath(found.pathSlug, found.phase.slug, found.module.slug, found.project.slug);
}

export function lessonHref(pathSlug: string, projectSlug: string, lessonSlug: string) {
  const curriculum = getCurriculum(pathSlug);
  if (!curriculum) return pathHref(pathSlug);
  for (const phase of curriculum.phases) {
    for (const pathModule of phase.modules) {
      if (pathModule.project.slug !== projectSlug) continue;
      return lessonPath(pathSlug, phase.slug, pathModule.slug, lessonSlug);
    }
  }
  return pathHref(pathSlug);
}

export function firstAvailableModule(pathSlug: string) {
  const curriculum = getCurriculum(pathSlug);
  if (!curriculum) return null;
  for (const phase of curriculum.phases) {
    for (const pathModule of phase.modules) {
      if (pathModule.status === "available") return { phase, module: pathModule, project: pathModule.project };
    }
  }
  return null;
}
