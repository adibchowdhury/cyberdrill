"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CloseIcon } from "@/components/icons";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectFilters } from "@/components/projects/project-filters";
import type { ProjectState } from "@/lib/path/progress";
import { loadProjectActivity } from "@/lib/projects/activity";
import { pathsWithProjects, phasesForPaths } from "@/lib/projects/catalog";
import {
  activeProjectFilterCount,
  asksForProgress,
  emptyProjectsQuery,
  parseProjectsQuery,
  projectFilterCounts,
  projectsHref,
  statusFilters,
  ticketPriorityFilters,
  ticketTypeFilters,
  visibleProjects,
  type ProjectSort,
  type ProjectsQuery,
  type StatusFilter,
  type TicketPriorityFilter,
  type TicketTypeFilter,
} from "@/lib/projects/query";

function subscribeReady() {
  return () => {};
}

function clientReady() {
  return true;
}

function serverReady() {
  return false;
}

const controlClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function ordered<T extends string>(order: readonly T[], selected: string[]) {
  const chosen = new Set(selected);
  return order.filter((item) => chosen.has(item));
}

function CatalogView({
  query,
  draftQ,
  progress,
  activity,
  loaded,
  onDraftQ,
  onToggleStatus,
  onToggleType,
  onTogglePriority,
  onToggleAvailable,
  onTogglePath,
  onTogglePhase,
  onSort,
  onClear,
  onBrowseAvailable,
  searchRef,
  showDetails,
}: {
  showDetails: boolean;
  query: ProjectsQuery;
  draftQ: string;
  progress: Record<string, ProjectState>;
  activity: Record<string, string>;
  loaded: boolean;
  onDraftQ: (value: string) => void;
  onToggleStatus: (status: StatusFilter) => void;
  onToggleType: (type: TicketTypeFilter) => void;
  onTogglePriority: (priority: TicketPriorityFilter) => void;
  onToggleAvailable: () => void;
  onTogglePath: (slug: string) => void;
  onTogglePhase: (slug: string) => void;
  onSort: (sort: ProjectSort) => void;
  onClear: () => void;
  onBrowseAvailable: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
}) {
  const drawerTitleId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const needsProgress = query.status.some((status) => status !== "coming-soon") || query.sort === "recent";
  const waiting = needsProgress && !loaded;
  const results = waiting ? [] : visibleProjects(query, progress, activity);
  const counts = projectFilterCounts(query, progress);
  const filterCount = activeProjectFilterCount(query);
  const startedEmpty = !waiting && results.length === 0 && asksForProgress(query) && !Object.values(progress).some((state) => state === "in-progress" || state === "completed");

  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = drawerRef.current;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        filtersButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const items = [...drawer.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])")];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    const media = window.matchMedia("(min-width: 1024px)");
    function onMedia() {
      if (media.matches) setDrawerOpen(false);
    }
    document.addEventListener("keydown", onKey);
    media.addEventListener("change", onMedia);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      media.removeEventListener("change", onMedia);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen]);

  function closeDrawer(restoreFocus: boolean) {
    setDrawerOpen(false);
    if (restoreFocus) filtersButtonRef.current?.focus();
  }

  const filterProps = {
    query,
    statusCounts: counts.status,
    typeCounts: counts.types,
    priorityCounts: counts.priorities,
    pathCounts: counts.paths,
    phaseCounts: counts.phases,
    onToggleStatus,
    onToggleType,
    onTogglePriority,
    onToggleAvailable,
    onTogglePath,
    onTogglePhase,
    onClear,
  };

  return (
    <div className="mt-8 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="hidden lg:sticky lg:top-16 lg:block lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto lg:pr-1">
        <ProjectFilters idPrefix="desktop" countsReady={loaded} {...filterProps} />
      </aside>
      <div className="min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            ref={filtersButtonRef}
            type="button"
            className={`inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-foreground lg:hidden ${focusRing}`}
            aria-expanded={drawerOpen}
            aria-controls="projects-filters-drawer"
            onClick={() => setDrawerOpen(true)}
          >
            Filters
            {filterCount > 0 ? <span className="rounded-md bg-selected px-1.5 py-0.5 text-xs text-accent">{filterCount}</span> : null}
          </button>
          <p className="text-sm text-muted" aria-live="polite">
            {waiting ? <span className="inline-block h-4 w-36 animate-pulse rounded bg-raised align-middle motion-reduce:animate-none" /> : `Showing ${results.length} projects`}
          </p>
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:justify-end">
            <div className="min-w-0 sm:w-64">
              <label htmlFor="projects-search" className="sr-only">
                Search projects
              </label>
              <input
                ref={searchRef}
                id="projects-search"
                type="search"
                value={draftQ}
                placeholder="Search projects"
                onChange={(event) => onDraftQ(event.target.value)}
                className={controlClass}
              />
            </div>
            <div className="sm:w-48">
              <label htmlFor="projects-sort" className="sr-only">
                Sort projects
              </label>
              <select id="projects-sort" value={query.sort} onChange={(event) => onSort(event.target.value as ProjectSort)} className={controlClass}>
                <option value="path">Path order</option>
                <option value="az">A-Z</option>
                <option value="recent">Recently active</option>
              </select>
            </div>
          </div>
        </div>
        {waiting ? (
          <ul className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="h-64 animate-pulse rounded-xl bg-surface motion-reduce:animate-none" />
            ))}
          </ul>
        ) : results.length === 0 ? (
          <div className="mt-8 rounded-xl border border-line bg-surface p-6">
            {startedEmpty ? (
              <>
                <p className="text-base text-foreground">You haven&apos;t started any projects yet.</p>
                <button type="button" onClick={onBrowseAvailable} className={`mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent ${focusRing}`}>
                  Browse available projects
                </button>
              </>
            ) : (
              <>
                <p className="text-base text-foreground">No projects match these filters.</p>
                <button type="button" onClick={onClear} className={`mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent ${focusRing}`}>
                  Clear filters
                </button>
              </>
            )}
          </div>
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {results.map((project) => (
              <li key={project.id} className="min-w-0">
                <ProjectCard project={project} showDetails={showDetails} progress={loaded ? (progress[project.slug] ?? "not-started") : null} loaded={loaded || project.status === "coming-soon"} />
              </li>
            ))}
          </ul>
        )}
        <h2 className="sr-only">Projects</h2>
      </div>
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close filters" onClick={() => closeDrawer(true)} />
          <div
            id="projects-filters-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={drawerTitleId}
            className="absolute inset-y-0 left-0 flex w-full max-w-sm flex-col bg-background shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 id={drawerTitleId} className="text-base font-semibold text-foreground">
                Filters
              </h2>
              <button type="button" autoFocus onClick={() => closeDrawer(true)} className={`grid h-10 w-10 place-items-center rounded-lg hover:bg-raised ${focusRing}`}>
                <CloseIcon className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5">
              <ProjectFilters idPrefix="drawer" showHeading={false} countsReady={loaded} {...filterProps} />
            </div>
            <div className="border-t border-line p-4">
              <button type="button" onClick={() => closeDrawer(true)} className={`inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent ${focusRing}`}>
                Show {waiting ? "projects" : `${results.length} projects`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function useProjectsController() {
  const router = useRouter();
  const params = useSearchParams();
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const query = ready ? parseProjectsQuery(params.toString()) : emptyProjectsQuery;
  const [draft, setDraft] = useState<{ text: string; urlQ: string } | null>(null);
  const [progress, setProgress] = useState<Record<string, ProjectState>>({});
  const [activity, setActivity] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  if (draft && draft.urlQ !== query.q) setDraft(null);
  const draftQ = draft?.text ?? query.q;

  useEffect(() => {
    let current = true;
    void loadProjectActivity().then((result) => {
      if (!current) return;
      setProgress(result.progress);
      setActivity(result.savedAt);
      setLoaded(true);
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (!draft || draft.text.trim() === query.q) return;
    const handle = window.setTimeout(() => {
      const trimmed = draft.text.trim();
      const currentQuery = parseProjectsQuery(window.location.search);
      const href = projectsHref({ ...currentQuery, q: trimmed });
      if (projectsHref(currentQuery) === href) return;
      router.replace(href, { scroll: false });
    }, 300);
    return () => window.clearTimeout(handle);
  }, [draft, query.q, router]);

  function commit(next: ProjectsQuery) {
    const href = projectsHref(next);
    if (projectsHref(parseProjectsQuery(window.location.search)) === href) return;
    router.push(href, { scroll: false });
  }

  function baseQuery(): ProjectsQuery {
    return { ...query, q: draftQ.trim() };
  }

  return {
    query,
    draftQ,
    progress,
    activity,
    loaded,
    searchRef,
    onDraftQ: (value: string) => setDraft({ text: value, urlQ: query.q }),
    onToggleStatus: (status: StatusFilter) => {
      const selected = query.status.includes(status) ? query.status.filter((item) => item !== status) : [...query.status, status];
      commit({ ...baseQuery(), status: ordered(statusFilters, selected) });
    },
    onToggleType: (type: TicketTypeFilter) => {
      const selected = query.types.includes(type) ? query.types.filter((item) => item !== type) : [...query.types, type];
      commit({ ...baseQuery(), types: ordered(ticketTypeFilters, selected) });
    },
    onTogglePriority: (priority: TicketPriorityFilter) => {
      const selected = query.priorities.includes(priority) ? query.priorities.filter((item) => item !== priority) : [...query.priorities, priority];
      commit({ ...baseQuery(), priorities: ordered(ticketPriorityFilters, selected) });
    },
    onToggleAvailable: () => commit({ ...baseQuery(), availableOnly: !query.availableOnly }),
    onTogglePath: (slug: string) => {
      const selected = query.paths.includes(slug) ? query.paths.filter((item) => item !== slug) : [...query.paths, slug];
      const order = pathsWithProjects.map((path) => path.slug);
      commit({ ...baseQuery(), paths: ordered(order, selected) });
    },
    onTogglePhase: (slug: string) => {
      const selected = query.phases.includes(slug) ? query.phases.filter((item) => item !== slug) : [...query.phases, slug];
      const order = phasesForPaths([]).flatMap((group) => group.phases.map((phase) => phase.slug));
      commit({ ...baseQuery(), phases: ordered(order, selected) });
    },
    onSort: (sort: ProjectSort) => commit({ ...baseQuery(), sort }),
    onClear: () => {
      setDraft({ text: "", urlQ: query.q });
      commit({ ...query, status: [], types: [], priorities: [], availableOnly: false, paths: [], phases: [], q: "" });
    },
    onBrowseAvailable: () => {
      setDraft({ text: "", urlQ: query.q });
      commit({ ...emptyProjectsQuery, availableOnly: true, sort: query.sort });
    },
  };
}

/** showDetails: signed-out visitors see project titles only, not their scenarios. */
export function ProjectCatalog({ showDetails }: { showDetails: boolean }) {
  const controller = useProjectsController();
  return <CatalogView {...controller} showDetails={showDetails} />;
}
