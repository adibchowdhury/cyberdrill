import { BookOpen, Layers, Route, type LucideIcon } from "lucide-react";
import { pageContainerClass } from "@/components/layout/page-container";
import { PathCard } from "@/components/path/path-card";
import { pathHref } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { curriculumStats } from "@/lib/path/stats";

function StatPill({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <li className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-sm text-foreground">
      <Icon className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
      {label}
    </li>
  );
}

export function PathOverview() {
  const available = learningPaths.filter((path) => path.status === "available");
  const upcoming = learningPaths.filter((path) => path.status !== "available");
  const availableCards = available.map((path) => ({ path, stats: curriculumStats(path.slug) }));
  const modules = availableCards.reduce((total, item) => total + item.stats.modules, 0);
  const published = availableCards.reduce((total, item) => total + item.stats.published, 0);

  return (
    <div className="-mx-5 min-[760px]:-mx-8">
      <div className={pageContainerClass}>
        <header className="path-hero py-6 sm:py-8">
          <div className="hero-glow-layer" aria-hidden="true">
            <div className="hero-glow-primary" />
            <div className="hero-glow-secondary" />
          </div>
          <div className="path-hero-grid" aria-hidden="true" />
          <div className="hero-noise" aria-hidden="true" />
          <div className="relative z-10">
            <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">Learning paths</p>
            <h1 className="mt-3 max-w-4xl font-display text-5xl leading-[0.95] tracking-wide text-foreground sm:text-6xl lg:text-7xl">
              Explore learning paths
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted sm:text-lg">Choose your direction. Build the skills. Advance your career.</p>
            <ul className="mt-6 flex flex-wrap gap-3">
              <StatPill icon={Route} label={`${available.length} paths live`} />
              <StatPill icon={Layers} label={`${modules} modules`} />
              <StatPill icon={BookOpen} label={`${published} lessons published`} />
            </ul>
          </div>
        </header>

        <section className="mt-16" aria-labelledby="available-now">
          <h2 id="available-now" className="text-xl font-semibold tracking-tight text-foreground">
            Available now
          </h2>
          <ul className="mt-6 grid grid-cols-1 items-stretch gap-6 min-[900px]:grid-cols-2">
            {availableCards.map(({ path, stats }) => (
              <li key={path.slug} className="min-w-0">
                <PathCard
                  path={path}
                  href={pathHref(path.slug)}
                  phases={stats.phases}
                  modules={stats.modules}
                  lessons={stats.lessons}
                  published={stats.published}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16" aria-labelledby="coming-soon-paths">
          <h2 id="coming-soon-paths" className="text-xl font-semibold tracking-tight text-foreground">
            Coming soon
          </h2>
          <ul className="mt-6 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((path) => (
              <li key={path.slug} className="min-w-0">
                <PathCard path={path} href={pathHref(path.slug)} phases={0} modules={0} lessons={0} published={0} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
