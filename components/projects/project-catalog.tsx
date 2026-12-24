"use client";

import { Bookmark, ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useProgress } from "@/components/dashboard/use-progress";
import { ProjectDetail } from "@/components/projects/project-detail";
import { ProjectTile } from "@/components/projects/project-tile";
import { ticketTypeLabel } from "@/lib/path/apps";
import { setProjectSaved } from "@/lib/progress/projects";
import { pathsWithProjects, type CatalogProject } from "@/lib/projects/catalog";
import {
  emptyProjectsQuery,
  filterCount,
  isNarrowed,
  parseProjectsQuery,
  phaseOptions,
  projectsHref,
  projectStatus,
  projectTabs,
  tabCounts,
  ticketPriorities,
  ticketTypes,
  visibleProjects,
  type ProjectRecords,
  type ProjectSort,
  type ProjectsQuery,
  type ProjectTab,
} from "@/lib/projects/query";

const PAGE = 24;
const WIDE = "(min-width: 1024px)";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-accent";
const control = `h-12 w-full rounded-lg border border-[#33425c] bg-[#0b1220] text-base text-foreground hover:border-[#4b5e80] ${focusRing}`;

const tabLabel: Record<ProjectTab, string> = { all: "All projects", "in-progress": "In progress", saved: "Saved", completed: "Completed" };

function subscribeWide(notify: () => void) {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={`${control} cursor-pointer appearance-none truncate pr-8 pl-3 xl:pr-9 xl:pl-4`}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-5 w-5 xl:right-3.5 -translate-y-1/2" aria-hidden="true" />
    </span>
  );
}

function Choices<T extends string>({ legend, options, chosen, onChange }: { legend: string; options: { value: T; label: string }[]; chosen: T[]; onChange: (chosen: T[]) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-white">{legend}</legend>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map(({ value, label }) => {
          const on = chosen.includes(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(options.map((option) => option.value).filter((item) => (item === value ? !on : chosen.includes(item))))}
              className={`min-h-9 rounded-lg border px-3 py-1.5 text-left text-sm ${focusRing} ${on ? "border-primary bg-primary/25 text-white" : "border-[#33425c] text-foreground hover:border-[#4b5e80]"}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Row({ project, records, selected, wide, onSelect }: { project: CatalogProject; records: ProjectRecords; selected: boolean; wide: boolean; onSelect: () => void }) {
  const status = projectStatus(project, records);
  const saved = Boolean(records.saved[project.slug]);
  return (
    <li className="projects-row" data-selected={selected || undefined}>
      <div className="relative flex items-center gap-3.5 py-3.5 pr-2 pl-4 sm:gap-5 sm:py-[1.125rem] sm:pr-4 sm:pl-7">
        <ProjectTile pathSlug={project.pathSlug} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-bold text-white sm:text-lg">
            <button type="button" className="projects-pick" aria-expanded={wide ? undefined : selected} aria-pressed={wide ? selected : undefined} onClick={onSelect}>
              {project.title}
            </button>
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 text-sm text-[#b6c2d6] sm:text-base">
            <span>{project.pathTitle}</span>
            <span aria-hidden="true">·</span>
            <span>{project.ticketType ? ticketTypeLabel(project.ticketType) : `Module ${project.moduleNumber}`}</span>
            {status === "not-started" ? null : (
              <span className={`flex items-center gap-2 xl:ml-5 ${status === "completed" ? "text-success-text" : "text-[#4aa8ff]"}`}>
                <span className="h-2.5 w-2.5 rounded-full bg-current" aria-hidden="true" />
                {status === "completed" ? "Completed" : "In progress"}
              </span>
            )}
          </p>
        </div>
        <button type="button" aria-pressed={saved} aria-label={`Save ${project.title}`} title={saved ? "Remove from saved" : "Save for later"} onClick={() => setProjectSaved(project.slug, !saved)} className={`relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-lg ${focusRing} ${saved ? "text-[#4aa8ff]" : "text-white hover:text-[#4aa8ff]"}`}>
          <Bookmark className="h-6 w-6" strokeWidth={1.8} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>
      {selected && !wide ? (
        <div className="px-4 pb-4 sm:px-7 sm:pb-6">
          <ProjectDetail project={project} records={records} inline />
        </div>
      ) : null}
    </li>
  );
}

function Empty({ query, onQuery }: { query: ProjectsQuery; onQuery: (query: ProjectsQuery) => void }) {
  const narrowed = isNarrowed(query);
  const text = narrowed
    ? "No projects match your search and filters."
    : { all: "No projects yet.", "in-progress": "You have no projects in progress.", saved: "You have no saved projects. Select the bookmark on a project to keep it here.", completed: "You have not completed a project yet." }[query.tab];
  return (
    <div className="rounded-xl border border-[#2b3a55] bg-[#0b1220] p-6 sm:p-8">
      <p className="text-lg text-white">{text}</p>
      <button type="button" onClick={() => onQuery(narrowed ? { ...emptyProjectsQuery, tab: query.tab, sort: query.sort } : emptyProjectsQuery)} className={`mt-5 inline-flex h-11 items-center rounded-lg bg-primary px-5 font-semibold text-white hover:bg-primary-hover ${focusRing}`}>
        {narrowed ? "Clear search and filters" : "See all projects"}
      </button>
    </div>
  );
}

function Loading() {
  return (
    <div className="projects-layout" role="status">
      <span className="sr-only">Loading your projects…</span>
      <div className="space-y-2.5">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl bg-[#0b1220] motion-reduce:animate-none" />
        ))}
      </div>
      <div className="hidden h-[34rem] animate-pulse rounded-xl bg-[#0b1220] motion-reduce:animate-none lg:block" />
    </div>
  );
}

/** The /projects page: every project, with what the learner started, saved and finished. The filters live in the address. */
export function ProjectCatalog() {
  const address = useSearchParams().toString();
  const query = useMemo(() => parseProjectsQuery(address), [address]);
  const loaded = useProgress();
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);
  const [draft, setDraft] = useState<{ text: string; from: string } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [shown, setShown] = useState({ address, count: PAGE });

  // What is typed shows at once; the address follows a moment later. Going back or forward drops it.
  const typed = draft && draft.from === query.q ? draft.text : query.q;
  useEffect(() => {
    if (typed.trim() === query.q) return;
    const timer = window.setTimeout(() => window.history.replaceState(null, "", projectsHref({ ...query, q: typed })), 300);
    return () => window.clearTimeout(timer);
  }, [typed, query]);

  const live = useMemo(() => ({ ...query, q: typed }), [query, typed]);
  const results = useMemo(() => (loaded ? visibleProjects(live, loaded) : []), [live, loaded]);
  const counts = useMemo(() => (loaded ? tabCounts(loaded) : null), [loaded]);
  const count = shown.address === address ? shown.count : PAGE;
  const selected = results.find((project) => project.id === picked) ?? (wide ? results[0] : undefined);
  const filters = filterCount(query);

  function go(next: ProjectsQuery) {
    setDraft(null);
    const href = projectsHref(next);
    if (href !== projectsHref(query)) window.history.pushState(null, "", href);
  }

  return (
    <div className="projects-page">
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-[2.75rem] sm:leading-tight">Projects</h1>

      <div className="projects-tabs mt-3 sm:mt-4" role="group" aria-label="Show">
        {projectTabs.map((tab) => (
          <button key={tab} type="button" aria-pressed={query.tab === tab} className="projects-tab" onClick={() => go({ ...live, tab })}>
            {tabLabel[tab]}
            {counts && (tab !== "saved" || counts.saved > 0) ? <span className="rounded-full bg-[#263145] px-2.5 py-0.5 text-sm font-semibold text-white tabular-nums">{counts[tab]}</span> : null}
          </button>
        ))}
      </div>

      <div className="projects-controls mt-5 sm:mt-6">
        <div className="relative col-span-2 sm:col-span-3 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 sm:left-6" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search by skill or project"
            value={typed}
            onChange={(event) => setDraft({ text: event.target.value, from: query.q })}
            className={`${control} pr-3 pl-12 placeholder:text-[#b6c2d6] sm:pl-16`}
          />
        </div>
        <div className="contents lg:grid lg:grid-cols-[minmax(0,40fr)_minmax(0,28fr)_minmax(0,33fr)] lg:gap-[inherit]">
        <Select label="Learning path" value={query.path} onChange={(path) => go({ ...live, path, phases: [] })}>
          <option value="">All paths</option>
          {pathsWithProjects.map((path) => (
            <option key={path.slug} value={path.slug}>
              {path.title}
            </option>
          ))}
        </Select>
        <button type="button" aria-expanded={filtersOpen} aria-controls="projects-filters" onClick={() => setFiltersOpen(!filtersOpen)} className={`${control} order-last col-span-2 flex items-center justify-center gap-2 px-2 sm:order-none xl:gap-3 sm:col-span-1`}>
          <SlidersHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
          Filters
          {filters > 0 ? <span className="rounded-full bg-primary px-2 text-sm font-semibold text-white">{filters}</span> : null}
        </button>
        <Select label="Sort" value={query.sort} onChange={(sort) => go({ ...live, sort: sort as ProjectSort })}>
          <option value="path">Path order</option>
          <option value="az">A to Z</option>
          <option value="recent">Recently active</option>
        </Select>
        </div>
      </div>

      {filtersOpen ? (
        <div id="projects-filters" className="mt-3 rounded-xl border border-[#33425c] bg-[#0b1220] p-5">
          <div className="flex flex-wrap gap-x-12 gap-y-5">
            <Choices legend="Ticket type" options={ticketTypes.map((type) => ({ value: type, label: ticketTypeLabel(type) }))} chosen={query.types} onChange={(types) => go({ ...live, types })} />
            <Choices legend="Priority" options={ticketPriorities.map((priority) => ({ value: priority, label: priority }))} chosen={query.priorities} onChange={(priorities) => go({ ...live, priorities })} />
            {query.path ? (
              <Choices legend="Phase" options={phaseOptions(query.path).map((phase) => ({ value: phase.slug, label: `${phase.number}. ${phase.title}` }))} chosen={query.phases} onChange={(phases) => go({ ...live, phases })} />
            ) : (
              <p className="self-end pb-1.5 text-sm text-muted">Choose a learning path to filter by phase.</p>
            )}
          </div>
          {filters > 0 ? (
            <button type="button" onClick={() => go({ ...live, types: [], priorities: [], phases: [] })} className={`mt-5 rounded text-sm font-semibold text-accent hover:text-white ${focusRing}`}>
              Clear filters
            </button>
          ) : null}
        </div>
      ) : null}

      <p className="sr-only" role="status">
        {loaded ? `${results.length} ${results.length === 1 ? "project" : "projects"}` : ""}
      </p>

      <div className="mt-6 sm:mt-7">
        {!loaded ? (
          <Loading />
        ) : results.length === 0 ? (
          <Empty query={live} onQuery={go} />
        ) : (
          <div className="projects-layout">
            <div className="min-w-0">
              <h2 className="sr-only">{tabLabel[query.tab]}</h2>
              <ul className="space-y-2.5">
                {results.slice(0, count).map((project) => (
                  <Row key={project.id} project={project} records={loaded} selected={project === selected} wide={wide} onSelect={() => setPicked(!wide && project === selected ? null : project.id)} />
                ))}
              </ul>
              {results.length > count ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <button type="button" onClick={() => setShown({ address, count: count + PAGE })} className={`${control} w-auto px-6 font-semibold`}>
                    Show more
                  </button>
                  <p className="text-sm text-muted">
                    Showing {count} of {results.length}
                  </p>
                </div>
              ) : null}
            </div>
            {wide && selected ? (
              <aside aria-label="Selected project" className="projects-aside">
                <ProjectDetail project={selected} records={loaded} />
              </aside>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
