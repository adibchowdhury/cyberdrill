import type { TicketPriority, TicketType } from "@/lib/path/data";
import type { ProjectState } from "@/lib/path/progress";
import { catalogProjects, pathsWithProjects, type CatalogProject } from "@/lib/projects/catalog";

export type StatusFilter = "not-started" | "in-progress" | "completed" | "coming-soon";
export type ProjectSort = "path" | "az" | "recent";
export type TicketTypeFilter = TicketType;
export type TicketPriorityFilter = TicketPriority;

export type ProjectsQuery = {
  status: StatusFilter[];
  types: TicketTypeFilter[];
  priorities: TicketPriorityFilter[];
  availableOnly: boolean;
  paths: string[];
  phases: string[];
  q: string;
  sort: ProjectSort;
};

export const statusFilters: StatusFilter[] = ["not-started", "in-progress", "completed", "coming-soon"];
export const ticketTypeFilters: TicketTypeFilter[] = ["REQ", "INC", "CHG"];
export const ticketPriorityFilters: TicketPriorityFilter[] = ["Normal", "High", "Critical"];

export const emptyProjectsQuery: ProjectsQuery = {
  status: [],
  types: [],
  priorities: [],
  availableOnly: false,
  paths: [],
  phases: [],
  q: "",
  sort: "path",
};

const pathOrder = pathsWithProjects.map((path) => path.slug);
const phaseOrder = [...new Set(catalogProjects.map((project) => project.phaseSlug))];
const catalogIndex = new Map(catalogProjects.map((project, index) => [project.id, index]));

export function parseProjectsQuery(search: string): ProjectsQuery {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const selectedStatus = new Set(
    params
      .getAll("status")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter((value): value is StatusFilter => statusFilters.includes(value as StatusFilter)),
  );
  const selectedPaths = new Set(
    params
      .getAll("path")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter(Boolean),
  );
  const selectedPhases = new Set(
    params
      .getAll("phase")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter(Boolean),
  );
  const selectedTypes = new Set(
    params
      .getAll("type")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter((value): value is TicketTypeFilter => ticketTypeFilters.includes(value as TicketTypeFilter)),
  );
  const selectedPriorities = new Set(
    params
      .getAll("priority")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter((value): value is TicketPriorityFilter => ticketPriorityFilters.includes(value as TicketPriorityFilter)),
  );
  const sortRaw = params.get("sort");
  const sort: ProjectSort = sortRaw === "az" || sortRaw === "recent" ? sortRaw : "path";
  return {
    status: statusFilters.filter((status) => selectedStatus.has(status)),
    types: ticketTypeFilters.filter((type) => selectedTypes.has(type)),
    priorities: ticketPriorityFilters.filter((priority) => selectedPriorities.has(priority)),
    availableOnly: params.get("available") === "1",
    paths: pathOrder.filter((slug) => selectedPaths.has(slug)),
    phases: phaseOrder.filter((slug) => selectedPhases.has(slug)),
    q: (params.get("q") ?? "").trim(),
    sort,
  };
}

export function projectsHref(query: ProjectsQuery) {
  const params = new URLSearchParams();
  if (query.status.length > 0) params.set("status", query.status.join(","));
  if (query.types.length > 0) params.set("type", query.types.join(","));
  if (query.priorities.length > 0) params.set("priority", query.priorities.join(","));
  if (query.availableOnly) params.set("available", "1");
  if (query.paths.length > 0) params.set("path", query.paths.join(","));
  if (query.phases.length > 0) params.set("phase", query.phases.join(","));
  const q = query.q.trim();
  if (q) params.set("q", q);
  if (query.sort === "az") params.set("sort", "az");
  if (query.sort === "recent") params.set("sort", "recent");
  const search = params.toString();
  return search ? `/projects?${search}` : "/projects";
}

export function hasActiveProjectFilters(query: ProjectsQuery) {
  return query.status.length > 0 || query.types.length > 0 || query.priorities.length > 0 || query.availableOnly || query.paths.length > 0 || query.phases.length > 0 || query.q.trim().length > 0;
}

export function activeProjectFilterCount(query: ProjectsQuery) {
  return query.status.length + query.types.length + query.priorities.length + query.paths.length + query.phases.length + (query.availableOnly ? 1 : 0) + (query.q.trim() ? 1 : 0);
}

export function projectFilterStatus(project: CatalogProject, progress: Record<string, ProjectState>): StatusFilter {
  if (project.status === "coming-soon") return "coming-soon";
  return progress[project.slug] ?? "not-started";
}

function matchesSearch(project: CatalogProject, q: string) {
  if (!q) return true;
  return `${project.title} ${project.scenario} ${project.moduleTitle} ${project.requester ?? ""} ${project.request ?? ""}`.toLowerCase().includes(q);
}

type IgnoredFilter = "status" | "path" | "phase" | "type" | "priority";

export function projectMatches(project: CatalogProject, query: ProjectsQuery, progress: Record<string, ProjectState>, ignore?: IgnoredFilter) {
  if (!matchesSearch(project, query.q.trim().toLowerCase())) return false;
  if (query.availableOnly && project.status !== "available") return false;
  if (ignore !== "path" && query.paths.length > 0 && !query.paths.includes(project.pathSlug)) return false;
  if (ignore !== "phase" && query.phases.length > 0 && !query.phases.includes(project.phaseSlug)) return false;
  if (ignore !== "status" && query.status.length > 0 && !query.status.includes(projectFilterStatus(project, progress))) return false;
  if (ignore !== "type" && query.types.length > 0 && (!project.ticketType || !query.types.includes(project.ticketType))) return false;
  if (ignore !== "priority" && query.priorities.length > 0 && (!project.ticketPriority || !query.priorities.includes(project.ticketPriority))) return false;
  return true;
}

export function filterProjects(query: ProjectsQuery, progress: Record<string, ProjectState>, ignore?: IgnoredFilter) {
  return catalogProjects.filter((project) => projectMatches(project, query, progress, ignore));
}

export function sortProjects(projects: CatalogProject[], sort: ProjectSort, activity: Record<string, string | null>) {
  const items = [...projects];
  if (sort === "az") {
    items.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }) || (catalogIndex.get(a.id) ?? 0) - (catalogIndex.get(b.id) ?? 0));
    return items;
  }
  if (sort === "recent") {
    items.sort((a, b) => {
      const left = activity[a.slug] ?? "";
      const right = activity[b.slug] ?? "";
      if (left && !right) return -1;
      if (!left && right) return 1;
      if (left !== right) return right.localeCompare(left);
      return (catalogIndex.get(a.id) ?? 0) - (catalogIndex.get(b.id) ?? 0);
    });
  }
  return items;
}

export function visibleProjects(query: ProjectsQuery, progress: Record<string, ProjectState>, activity: Record<string, string | null>) {
  return sortProjects(filterProjects(query, progress), query.sort, activity);
}

export function projectFilterCounts(query: ProjectsQuery, progress: Record<string, ProjectState>) {
  const status = Object.fromEntries(statusFilters.map((item) => [item, filterProjects(query, progress, "status").filter((project) => projectFilterStatus(project, progress) === item).length])) as Record<StatusFilter, number>;
  const paths = Object.fromEntries(pathOrder.map((slug) => [slug, filterProjects(query, progress, "path").filter((project) => project.pathSlug === slug).length]));
  const phases = Object.fromEntries(phaseOrder.map((slug) => [slug, filterProjects(query, progress, "phase").filter((project) => project.phaseSlug === slug).length]));
  const types = Object.fromEntries(ticketTypeFilters.map((type) => [type, filterProjects(query, progress, "type").filter((project) => project.ticketType === type).length])) as Record<TicketTypeFilter, number>;
  const priorities = Object.fromEntries(ticketPriorityFilters.map((priority) => [priority, filterProjects(query, progress, "priority").filter((project) => project.ticketPriority === priority).length])) as Record<TicketPriorityFilter, number>;
  return { status, paths, phases, types, priorities };
}

export function asksForProgress(query: ProjectsQuery) {
  return query.status.length > 0 && query.status.every((status) => status === "in-progress" || status === "completed");
}
