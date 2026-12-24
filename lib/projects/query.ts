import type { TicketPriority, TicketType } from "@/lib/path/data";
import type { PathProgress } from "@/lib/path/progress";
import type { TaskCount } from "@/lib/progress/projects";
import { activeProject } from "@/lib/progress/summary";
import { catalogProjects, pathsWithProjects, phasesForPaths, type CatalogProject } from "@/lib/projects/catalog";

// What the Projects page shows, worked out from its address and saved progress. Pure, so
// lib/projects/run-tests.ts covers it.

export type ProjectTab = "all" | "in-progress" | "saved" | "completed";
export type ProjectSort = "path" | "az" | "recent";
export type ProjectStatus = "not-started" | "in-progress" | "completed";

export type ProjectsQuery = {
  tab: ProjectTab;
  path: string;
  phases: string[];
  types: TicketType[];
  priorities: TicketPriority[];
  q: string;
  sort: ProjectSort;
};

export type ProjectRecords = { progress: PathProgress; tasks: Record<string, TaskCount>; saved: Record<string, string> };

export const projectTabs: ProjectTab[] = ["all", "in-progress", "saved", "completed"];
export const ticketTypes: TicketType[] = ["REQ", "INC", "CHG"];
export const ticketPriorities: TicketPriority[] = ["Normal", "High", "Critical"];

export const emptyProjectsQuery: ProjectsQuery = { tab: "all", path: "", phases: [], types: [], priorities: [], q: "", sort: "path" };

function list<T extends string>(params: URLSearchParams, name: string, allowed: readonly T[]) {
  const chosen = new Set(params.getAll(name).flatMap((value) => value.split(",")));
  return allowed.filter((value) => chosen.has(value));
}

/** The phases to choose from: those of the chosen path. */
export function phaseOptions(path: string) {
  return path ? (phasesForPaths([path])[0]?.phases ?? []) : [];
}

export function parseProjectsQuery(search: string): ProjectsQuery {
  const params = new URLSearchParams(search);
  const path = pathsWithProjects.find((item) => item.slug === params.get("path"))?.slug ?? "";
  const sort = params.get("sort");
  return {
    tab: projectTabs.find((tab) => tab === params.get("tab")) ?? "all",
    path,
    phases: list(params, "phase", phaseOptions(path).map((phase) => phase.slug)),
    types: list(params, "type", ticketTypes),
    priorities: list(params, "priority", ticketPriorities),
    q: (params.get("q") ?? "").trim(),
    sort: sort === "az" || sort === "recent" ? sort : "path",
  };
}

export function projectsHref(query: ProjectsQuery) {
  const params = new URLSearchParams();
  if (query.tab !== "all") params.set("tab", query.tab);
  if (query.path) params.set("path", query.path);
  if (query.phases.length > 0) params.set("phase", query.phases.join(","));
  if (query.types.length > 0) params.set("type", query.types.join(","));
  if (query.priorities.length > 0) params.set("priority", query.priorities.join(","));
  if (query.q.trim()) params.set("q", query.q.trim());
  if (query.sort !== "path") params.set("sort", query.sort);
  const search = params.toString();
  return search ? `/projects?${search}` : "/projects";
}

/** How many choices are set behind the Filters button. */
export function filterCount(query: ProjectsQuery) {
  return query.phases.length + query.types.length + query.priorities.length;
}

export function isNarrowed(query: ProjectsQuery) {
  return filterCount(query) > 0 || query.path !== "" || query.q.trim() !== "";
}

export function projectStatus(project: CatalogProject, { progress }: ProjectRecords): ProjectStatus {
  const { slug } = project;
  if (progress.projectCompleted[slug] || progress.projects[slug] === "completed") return "completed";
  return progress.projectStarts[slug] || progress.projects[slug] === "in-progress" ? "in-progress" : "not-started";
}

function inTab(project: CatalogProject, tab: ProjectTab, records: ProjectRecords) {
  if (tab === "all") return true;
  if (tab === "saved") return Boolean(records.saved[project.slug]);
  return projectStatus(project, records) === tab;
}

export function tabCounts(records: ProjectRecords) {
  return Object.fromEntries(projectTabs.map((tab) => [tab, catalogProjects.filter((project) => inTab(project, tab, records)).length])) as Record<ProjectTab, number>;
}

function matches(project: CatalogProject, query: ProjectsQuery) {
  if (query.path && project.pathSlug !== query.path) return false;
  if (query.phases.length > 0 && !query.phases.includes(project.phaseSlug)) return false;
  if (query.types.length > 0 && !(project.ticketType && query.types.includes(project.ticketType))) return false;
  if (query.priorities.length > 0 && !(project.ticketPriority && query.priorities.includes(project.ticketPriority))) return false;
  return true;
}

/** 2 when every word is in the title, 1 when they are elsewhere in the project, 0 when one is missing. */
function searchScore(project: CatalogProject, words: string[]) {
  const title = project.title.toLowerCase();
  if (words.every((word) => title.includes(word))) return 2;
  const all = `${title} ${project.pathTitle} ${project.moduleTitle} ${project.scenario} ${project.skills} ${project.ticketId ?? ""}`.toLowerCase();
  return words.every((word) => all.includes(word)) ? 1 : 0;
}

function lastActiveAt(project: CatalogProject, { progress }: ProjectRecords) {
  const visited = progress.lastVisited;
  const at = [progress.projectStarts[project.slug], progress.projectCompleted[project.slug], visited?.href.split(/[?#]/)[0] === project.href ? visited?.at : ""];
  return at.reduce<string>((latest, value) => (value && value > latest ? value : latest), "");
}

export function visibleProjects(query: ProjectsQuery, records: ProjectRecords): CatalogProject[] {
  const words = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = catalogProjects.flatMap((project) => {
    const score = searchScore(project, words);
    return score > 0 && inTab(project, query.tab, records) && matches(project, query) ? [{ project, score, at: lastActiveAt(project, records) }] : [];
  });
  if (query.sort === "az") found.sort((a, b) => a.project.title.localeCompare(b.project.title, "en", { sensitivity: "base" }));
  else if (query.sort === "recent") found.sort((a, b) => b.at.localeCompare(a.at));
  else if (words.length > 0) found.sort((a, b) => b.score - a.score);
  const projects = found.map((item) => item.project);

  // The project the learner is on comes first, until they look for something else.
  const current = query.tab === "all" && query.sort === "path" && !isNarrowed(query) ? activeProject(records.progress) : null;
  return current ? [current, ...projects.filter((project) => project.id !== current.id)] : projects;
}
