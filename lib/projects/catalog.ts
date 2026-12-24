import { getCurriculum, projectPath, type TicketPriority, type TicketType } from "@/lib/path/data";
import { learningPaths, type Path, type PathProject } from "@/lib/path/paths";

export type ProjectAvailability = "available" | "coming-soon";

export type CatalogProject = {
  id: string;
  pathSlug: string;
  pathTitle: string;
  phaseNumber: number;
  phaseTitle: string;
  phaseSlug: string;
  moduleNumber: number;
  moduleTitle: string;
  moduleSlug: string;
  slug: string;
  title: string;
  scenario: string;
  /** The titles of its lessons, for search. */
  skills: string;
  lessonCount: number;
  status: ProjectAvailability;
  href: string | null;
  ticketId: string | null;
  ticketType: TicketType | null;
  ticketPriority: TicketPriority | null;
  requester: string | null;
  request: string | null;
};

function fromDeclaration(path: Path, project: PathProject): CatalogProject {
  return {
    id: `${path.slug}:${project.slug}`,
    pathSlug: path.slug,
    pathTitle: path.title,
    phaseNumber: project.phaseNumber,
    phaseTitle: project.phaseTitle,
    phaseSlug: project.phaseSlug,
    moduleNumber: project.moduleNumber,
    moduleTitle: project.moduleTitle,
    moduleSlug: project.moduleSlug,
    slug: project.slug,
    title: project.title,
    scenario: project.scenario,
    skills: "",
    lessonCount: project.lessonCount,
    status: project.status,
    href: project.status === "available" ? project.href : null,
    ticketId: null,
    ticketType: null,
    ticketPriority: null,
    requester: null,
    request: null,
  };
}

function curriculumProjects(path: Path): CatalogProject[] {
  const curriculum = getCurriculum(path.slug);
  if (!curriculum) return [];
  return curriculum.phases.flatMap((phase) =>
    phase.modules.map((pathModule) => {
      const brief = pathModule.project.brief;
      return {
        id: `${path.slug}:${pathModule.project.slug}`,
        pathSlug: path.slug,
        pathTitle: path.title,
        phaseNumber: phase.number,
        phaseTitle: phase.title,
        phaseSlug: phase.slug,
        moduleNumber: pathModule.number,
        moduleTitle: pathModule.title,
        moduleSlug: pathModule.slug,
        slug: pathModule.project.slug,
        title: pathModule.project.title,
        scenario: pathModule.project.scenario,
        skills: pathModule.project.lessons.map((lesson) => lesson.title).join(" "),
        lessonCount: pathModule.project.lessons.length,
        status: pathModule.project.status,
        href: projectPath(path.slug, phase.slug, pathModule.slug, pathModule.project.slug),
        ticketId: brief?.ticket.id ?? null,
        ticketType: brief?.ticket.type ?? null,
        ticketPriority: brief?.ticket.priority ?? null,
        requester: brief?.ticket.requester ?? null,
        request: brief?.ticket.request ?? null,
      };
    }),
  );
}

export const catalogProjects: CatalogProject[] = learningPaths.flatMap((path) => {
  const curriculum = curriculumProjects(path);
  const seen = new Set(curriculum.map((project) => project.slug));
  const declared = (path.projects ?? []).filter((project) => !seen.has(project.slug)).map((project) => fromDeclaration(path, project));
  return [...curriculum, ...declared];
});

export const pathsWithProjects = learningPaths.filter((path) => catalogProjects.some((project) => project.pathSlug === path.slug));

export function phasesForPaths(pathSlugs: string[]) {
  const selected = pathSlugs.length > 0 ? pathSlugs : pathsWithProjects.map((path) => path.slug);
  return selected
    .map((slug) => {
      const projects = catalogProjects.filter((project) => project.pathSlug === slug);
      const phasesSeen = new Map<string, { slug: string; number: number; title: string }>();
      for (const project of projects) {
        if (!phasesSeen.has(project.phaseSlug)) {
          phasesSeen.set(project.phaseSlug, { slug: project.phaseSlug, number: project.phaseNumber, title: project.phaseTitle });
        }
      }
      return {
        slug,
        title: projects[0]?.pathTitle ?? slug,
        phases: [...phasesSeen.values()],
      };
    })
    .filter((group) => group.phases.length > 0);
}
