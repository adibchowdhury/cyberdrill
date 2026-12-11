import { ticketTypeLabel } from "@/lib/path/apps";
import { pathsWithProjects, phasesForPaths } from "@/lib/projects/catalog";
import { statusFilters, ticketPriorityFilters, ticketTypeFilters, type ProjectsQuery, type StatusFilter, type TicketPriorityFilter, type TicketTypeFilter } from "@/lib/projects/query";

const checkboxClass =
  "size-4 shrink-0 accent-primary outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const statusLabel: Record<StatusFilter, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  completed: "Completed",
  "coming-soon": "Coming soon",
};

export function ProjectFilters({
  idPrefix,
  query,
  statusCounts,
  typeCounts,
  priorityCounts,
  pathCounts,
  phaseCounts,
  onToggleStatus,
  onToggleType,
  onTogglePriority,
  onToggleAvailable,
  onTogglePath,
  onTogglePhase,
  onClear,
  showHeading = true,
  countsReady,
}: {
  idPrefix: string;
  query: ProjectsQuery;
  statusCounts: Record<StatusFilter, number>;
  typeCounts: Record<TicketTypeFilter, number>;
  priorityCounts: Record<TicketPriorityFilter, number>;
  pathCounts: Record<string, number>;
  phaseCounts: Record<string, number>;
  onToggleStatus: (status: StatusFilter) => void;
  onToggleType: (type: TicketTypeFilter) => void;
  onTogglePriority: (priority: TicketPriorityFilter) => void;
  onToggleAvailable: () => void;
  onTogglePath: (slug: string) => void;
  onTogglePhase: (slug: string) => void;
  onClear: () => void;
  showHeading?: boolean;
  countsReady: boolean;
}) {
  const active = query.status.length > 0 || query.types.length > 0 || query.priorities.length > 0 || query.availableOnly || query.paths.length > 0 || query.phases.length > 0 || query.q.trim().length > 0;
  const groups = phasesForPaths(query.paths);
  const dimensionReady = countsReady || !query.status.some((status) => status !== "coming-soon");
  const switchId = `${idPrefix}-available`;

  return (
    <div>
      {showHeading ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">Filters</h2>
          {active ? (
            <a
              href="/projects"
              onClick={(event) => {
                event.preventDefault();
                onClear();
              }}
              className="text-sm font-medium text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
            >
              Clear all
            </a>
          ) : null}
        </div>
      ) : active ? (
        <div className="mb-4 flex justify-end">
          <a
            href="/projects"
            onClick={(event) => {
              event.preventDefault();
              onClear();
            }}
            className="text-sm font-medium text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            Clear all
          </a>
        </div>
      ) : null}
      <fieldset>
        <legend className="text-sm font-semibold text-foreground">Status</legend>
        <ul className="mt-2 space-y-2">
          {statusFilters.map((status) => (
            <li key={status}>
              <label htmlFor={`${idPrefix}-status-${status}`} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  id={`${idPrefix}-status-${status}`}
                  type="checkbox"
                  className={checkboxClass}
                  checked={query.status.includes(status)}
                  onChange={() => onToggleStatus(status)}
                />
                <span className="min-w-0 flex-1">{statusLabel[status]}</span>
                <span className="text-xs text-muted">
                  {countsReady || status === "coming-soon" ? (
                    <>
                      {statusCounts[status]}
                      <span className="sr-only"> projects</span>
                    </>
                  ) : (
                    <span className="inline-block h-3 w-4 animate-pulse rounded bg-raised motion-reduce:animate-none" aria-hidden="true" />
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-foreground">Ticket type</legend>
        <ul className="mt-2 space-y-2">
          {ticketTypeFilters.map((type) => (
            <li key={type}>
              <label htmlFor={`${idPrefix}-type-${type}`} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  id={`${idPrefix}-type-${type}`}
                  type="checkbox"
                  className={checkboxClass}
                  checked={query.types.includes(type)}
                  onChange={() => onToggleType(type)}
                />
                <span className="min-w-0 flex-1">{ticketTypeLabel(type)}</span>
                <span className="text-xs text-muted">
                  {typeCounts[type]}
                  <span className="sr-only"> projects</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-foreground">Priority</legend>
        <ul className="mt-2 space-y-2">
          {ticketPriorityFilters.map((priority) => (
            <li key={priority}>
              <label htmlFor={`${idPrefix}-priority-${priority}`} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  id={`${idPrefix}-priority-${priority}`}
                  type="checkbox"
                  className={checkboxClass}
                  checked={query.priorities.includes(priority)}
                  onChange={() => onTogglePriority(priority)}
                />
                <span className="min-w-0 flex-1">{priority}</span>
                <span className="text-xs text-muted">
                  {priorityCounts[priority]}
                  <span className="sr-only"> projects</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-foreground">Availability</legend>
        <button
          id={switchId}
          type="button"
          role="switch"
          aria-checked={query.availableOnly}
          onClick={onToggleAvailable}
          className="mt-3 flex w-full items-center justify-between gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span className="text-sm text-foreground">Available now only</span>
          <span className={`relative h-6 w-11 shrink-0 rounded-full ${query.availableOnly ? "bg-primary" : "bg-line"}`} aria-hidden="true">
            <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform motion-reduce:transition-none ${query.availableOnly ? "translate-x-5" : ""}`} />
          </span>
        </button>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-foreground">Learning path</legend>
        <ul className="mt-2 space-y-2">
          {pathsWithProjects.map((path) => (
            <li key={path.slug}>
              <label htmlFor={`${idPrefix}-path-${path.slug}`} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  id={`${idPrefix}-path-${path.slug}`}
                  type="checkbox"
                  className={checkboxClass}
                  checked={query.paths.includes(path.slug)}
                  onChange={() => onTogglePath(path.slug)}
                />
                <span className="min-w-0 flex-1">{path.title}</span>
                <span className="text-xs text-muted">
                  {dimensionReady ? (
                    <>
                      {pathCounts[path.slug] ?? 0}
                      <span className="sr-only"> projects</span>
                    </>
                  ) : (
                    <span className="inline-block h-3 w-4 animate-pulse rounded bg-raised motion-reduce:animate-none" aria-hidden="true" />
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="mt-6 space-y-5">
        {groups.map((group) => (
          <fieldset key={group.slug}>
            <legend className="text-sm font-semibold text-foreground">{groups.length > 1 ? `${group.title} phases` : "Phase"}</legend>
            <ul className="mt-2 space-y-2">
              {group.phases.map((phase) => (
                <li key={phase.slug}>
                  <label htmlFor={`${idPrefix}-phase-${group.slug}-${phase.slug}`} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                    <input
                      id={`${idPrefix}-phase-${group.slug}-${phase.slug}`}
                      type="checkbox"
                      className={checkboxClass}
                      checked={query.phases.includes(phase.slug)}
                      onChange={() => onTogglePhase(phase.slug)}
                    />
                    <span className="min-w-0 flex-1">
                      Phase {phase.number}: {phase.title}
                    </span>
                    <span className="text-xs text-muted">
                      {dimensionReady ? (
                        <>
                          {phaseCounts[phase.slug] ?? 0}
                          <span className="sr-only"> projects</span>
                        </>
                      ) : (
                        <span className="inline-block h-3 w-4 animate-pulse rounded bg-raised motion-reduce:animate-none" aria-hidden="true" />
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
    </div>
  );
}
