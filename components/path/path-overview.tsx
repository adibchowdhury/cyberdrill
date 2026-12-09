import Link from "next/link";
import { Cloud, Monitor, Network, ShieldCheck, Terminal, type LucideIcon } from "lucide-react";
import { pageContainerClass } from "@/components/layout/page-container";
import { pathHref } from "@/lib/path/data";
import { curriculumStats } from "@/lib/path/stats";
import { learningPaths, type PathIconName } from "@/lib/path/paths";

const icons: Record<PathIconName, LucideIcon> = {
  Monitor,
  Terminal,
  Network,
  ShieldCheck,
  Cloud,
};

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function PathOverview() {
  return (
    <div className="-mx-5 min-[760px]:-mx-8">
    <div className={pageContainerClass}>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Learning paths</h1>
      <p className="mt-3 max-w-3xl text-base leading-7 text-muted">
        Choose a path and learn the skills employers expect, one module at a time.
      </p>
      <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        {learningPaths.map((path) => {
          const Icon = icons[path.icon];
          const available = path.status === "available";
          const stats = curriculumStats(path.slug);
          const publishedWidth = stats.lessons === 0 ? 0 : Math.round((stats.published / stats.lessons) * 100);
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${available ? "bg-accent/15 text-accent" : "bg-raised text-muted"}`}>
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                {available ? null : (
                  <span className="inline-flex items-center rounded-md bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning-text">
                    Coming soon
                  </span>
                )}
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">{path.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{path.description}</p>
              {available ? (
                <div className="mt-auto pt-5">
                  <p className="text-sm text-foreground">
                    {stats.phases} phases · {stats.modules} modules · {stats.lessons} lessons
                  </p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${publishedWidth}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-muted">{stats.published} lessons published</p>
                  <span className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent">
                    Open path
                  </span>
                </div>
              ) : null}
            </>
          );

          return (
            <li key={path.slug} className="min-w-0">
              {available ? (
                <Link
                  href={pathHref(path.slug)}
                  className={`flex h-full flex-col rounded-xl border-2 border-accent bg-surface p-5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none ${focusRing}`}
                >
                  {body}
                </Link>
              ) : (
                <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-5">{body}</article>
              )}
            </li>
          );
        })}
      </ul>
    </div>
    </div>
  );
}
