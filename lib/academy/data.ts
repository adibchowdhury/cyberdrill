import academyFile from "@/lib/path/curricula/interview-academy.json";
import { academyRoleIds, type AcademyRole } from "@/lib/academy/role";

export type { AcademyRole };

export type AcademyLesson = {
  number: number;
  title: string;
  slug: string;
};

export type AcademyModule = {
  number: number;
  slug: string;
  title: string;
  role: AcademyRole | null;
  lessons: AcademyLesson[];
};

export type AcademyInterview = {
  slug: string;
  title: string;
  status: "coming-soon";
  interviewer: { name: string; title: string; photo?: string };
  durationMinutes: number;
  questionCount: number;
  sampleQuestion: string;
  passCriteria: string[];
};

export type AcademyStage = {
  number: number;
  slug: string;
  title: string;
  summary: string;
  modules: AcademyModule[];
  interview: AcademyInterview;
};

export type Academy = {
  slug: string;
  title: string;
  summary: string;
  roles: AcademyRole[];
  roleLabels: Record<AcademyRole, string>;
  stages: AcademyStage[];
};

const roles: AcademyRole[] = [...academyRoleIds];

function isRole(value: string): value is AcademyRole {
  return roles.includes(value as AcademyRole);
}

function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function requireText(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) throw new Error(`${label} is missing.`);
  return value.trim();
}

type RawModule = {
  slug?: string;
  title?: string;
  lessons?: unknown;
  role?: string;
};

type RawStage = {
  number?: number;
  slug?: string;
  title?: string;
  summary?: string;
  modules?: RawModule[];
  interview?: {
    slug?: string;
    title?: string;
    status?: string;
    interviewer?: { name?: string; title?: string; photo?: string };
    durationMinutes?: number;
    questionCount?: number;
    sampleQuestion?: string;
    passCriteria?: unknown;
  };
};

function toLessons(titles: unknown, moduleSlug: string): AcademyLesson[] {
  if (!Array.isArray(titles) || titles.some((title) => typeof title !== "string" || title.trim().length === 0)) {
    throw new Error(`Module ${moduleSlug} lessons must be titles.`);
  }
  const used = new Set<string>();
  return titles.map((title, index) => {
    const name = (title as string).trim();
    let slug = slugify(name);
    if (!slug) throw new Error(`Module ${moduleSlug} lesson ${index + 1} has an empty slug.`);
    if (used.has(slug)) slug = `${slug}-${index + 1}`;
    used.add(slug);
    return { number: index + 1, title: name, slug };
  });
}

function toInterview(raw: RawStage["interview"], stageSlug: string): AcademyInterview {
  if (!raw) throw new Error(`Stage ${stageSlug} is missing an interview.`);
  const criteria = raw.passCriteria;
  if (!Array.isArray(criteria) || criteria.length === 0 || criteria.some((item) => typeof item !== "string" || item.trim().length === 0)) {
    throw new Error(`Stage ${stageSlug} interview is missing pass criteria.`);
  }
  if (typeof raw.durationMinutes !== "number" || raw.durationMinutes <= 0 || typeof raw.questionCount !== "number" || raw.questionCount <= 0) {
    throw new Error(`Stage ${stageSlug} interview is missing a duration or question count.`);
  }
  const photo = raw.interviewer?.photo;
  if (photo != null && (typeof photo !== "string" || photo.trim().length === 0)) {
    throw new Error(`Stage ${stageSlug} interviewer photo is invalid.`);
  }
  return {
    slug: requireText(raw.slug, `Stage ${stageSlug} interview slug`),
    title: requireText(raw.title, `Stage ${stageSlug} interview title`),
    status: "coming-soon",
    interviewer: {
      name: requireText(raw.interviewer?.name, `Stage ${stageSlug} interviewer name`),
      title: requireText(raw.interviewer?.title, `Stage ${stageSlug} interviewer title`),
      ...(typeof photo === "string" ? { photo: photo.trim() } : {}),
    },
    durationMinutes: raw.durationMinutes,
    questionCount: raw.questionCount,
    sampleQuestion: requireText(raw.sampleQuestion, `Stage ${stageSlug} sample question`),
    passCriteria: criteria.map((item) => (item as string).trim()),
  };
}

function loadAcademy(): Academy {
  const file = academyFile as {
    slug?: string;
    title?: string;
    summary?: string;
    roles?: unknown;
    roleLabels?: Record<string, unknown>;
    stages?: RawStage[];
  };
  if (!Array.isArray(file.roles) || file.roles.length === 0 || file.roles.some((role) => typeof role !== "string" || !isRole(role))) {
    throw new Error("Interview Academy roles are missing.");
  }
  const labels = {} as Record<AcademyRole, string>;
  for (const role of roles) {
    labels[role] = requireText(file.roleLabels?.[role], `Role label ${role}`);
  }
  if (!Array.isArray(file.stages) || file.stages.length === 0) throw new Error("Interview Academy has no stages.");

  let moduleNumber = 0;
  const stageSlugs = new Set<string>();
  const moduleSlugs = new Set<string>();
  const stages = file.stages.map((stage) => {
    const slug = requireText(stage.slug, "Stage slug");
    if (stageSlugs.has(slug)) throw new Error(`Duplicate stage slug ${slug}.`);
    stageSlugs.add(slug);
    if (typeof stage.number !== "number") throw new Error(`Stage ${slug} is missing a number.`);
    if (!Array.isArray(stage.modules) || stage.modules.length === 0) throw new Error(`Stage ${slug} has no modules.`);
    const modules = stage.modules.map((item) => {
      const moduleSlug = requireText(item.slug, `Stage ${slug} module slug`);
      if (moduleSlugs.has(moduleSlug)) throw new Error(`Duplicate module slug ${moduleSlug}.`);
      moduleSlugs.add(moduleSlug);
      moduleNumber += 1;
      const role = item.role === undefined ? null : item.role;
      if (role !== null && !isRole(role)) throw new Error(`Module ${moduleSlug} has an unknown role.`);
      return {
        number: moduleNumber,
        slug: moduleSlug,
        title: requireText(item.title, `Module ${moduleSlug} title`),
        role,
        lessons: toLessons(item.lessons, moduleSlug),
      };
    });
    return {
      number: stage.number,
      slug,
      title: requireText(stage.title, `Stage ${slug} title`),
      summary: requireText(stage.summary, `Stage ${slug} summary`),
      modules,
      interview: toInterview(stage.interview, slug),
    };
  });

  return {
    slug: requireText(file.slug, "Interview Academy slug"),
    title: requireText(file.title, "Interview Academy title"),
    summary: requireText(file.summary, "Interview Academy summary"),
    roles,
    roleLabels: labels,
    stages,
  };
}

export const academy = loadAcademy();

export function academyHome() {
  return "/interview-academy";
}

export function stagePath(stageSlug: string) {
  return `${academyHome()}/${stageSlug}`;
}

export function academyModulePath(stageSlug: string, moduleSlug: string) {
  return `${stagePath(stageSlug)}/${moduleSlug}`;
}

export function academyLessonPath(stageSlug: string, moduleSlug: string, lessonSlug: string) {
  return `${academyModulePath(stageSlug, moduleSlug)}/lessons/${lessonSlug}`;
}

export function interviewPath(stageSlug: string) {
  return `${stagePath(stageSlug)}/interview`;
}

export function findStage(stageSlug: string) {
  return academy.stages.find((stage) => stage.slug === stageSlug) ?? null;
}

export function findAcademyModule(stageSlug: string, moduleSlug: string) {
  const stage = findStage(stageSlug);
  const pathModule = stage?.modules.find((item) => item.slug === moduleSlug);
  if (!stage || !pathModule) return null;
  return { stage, module: pathModule };
}

export function visibleModules(stage: AcademyStage, role: AcademyRole) {
  return stage.modules.filter((item) => item.role === null || item.role === role);
}

export function stageLessonCount(stage: AcademyStage, role: AcademyRole) {
  return visibleModules(stage, role).reduce((sum, item) => sum + item.lessons.length, 0);
}
