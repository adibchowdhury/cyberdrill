"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, type CSSProperties } from "react";
import { PathArt } from "@/components/dashboard/dashboard-icons";
import { useProgress } from "@/components/dashboard/use-progress";
import { pathHref, phasePath } from "@/lib/path/data";
import type { Path } from "@/lib/path/paths";
import { curriculumLessons } from "@/lib/progress/curriculum-lessons";
import { continueItem, lastLesson, lessonsCompleted, pathActivityAt, percentComplete } from "@/lib/progress/summary";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-accent";

export type LearnerPath = Pick<Path, "slug" | "title" | "illustration" | "color"> & {
  /** Keys of lessons that have no text yet, so they are not counted. */
  unpublished: string[];
};

type Banner = { path: LearnerPath; title: string; detail: string; action: { href: string; label: string }; more: string | null };

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-raised motion-reduce:animate-none ${className}`} aria-hidden="true" />;
}

/** The /path page for a signed-in learner: what to go back to, and every path with their progress. */
export function LearnerPaths({ paths }: { paths: LearnerPath[] }) {
  const loaded = useProgress();
  const lists = useMemo(() => paths.map((path) => ({ ...path, lessons: curriculumLessons(path.slug, new Set(path.unpublished)) })), [paths]);
  const progress = loaded?.progress;

  const banner = useMemo((): Banner | null => {
    if (!progress) return null;
    const pathOf = (slug: string) => paths.find((path) => path.slug === slug) ?? paths[0];
    const item = continueItem(lists, progress);
    if (item) {
      const { pathSlug, phaseSlug, phaseNumber, moduleTitle, title } = item.kind === "project" ? item.project : item.lesson;
      const href = item.kind === "project" ? (item.project.href ?? "/projects") : item.lesson.href;
      return {
        path: pathOf(pathSlug),
        title,
        detail: `Phase ${phaseNumber}  /  ${moduleTitle}`,
        action: { href, label: { project: "Resume lab", resume: "Resume lesson", next: "Start lesson" }[item.kind] },
        more: phasePath(pathSlug, phaseSlug),
      };
    }
    const last = lastLesson(lists, progress);
    if (last) {
      const path = pathOf(last.pathSlug);
      return { path, title: "You finished every lesson", detail: "Pick your next path below.", action: { href: pathHref(path.slug), label: "View path" }, more: null };
    }
    const [path] = lists;
    return {
      path,
      title: "Start your first lesson",
      detail: "Begin here, or pick any path below.",
      action: { href: path.lessons[0]?.href ?? pathHref(path.slug), label: "Start lesson" },
      more: pathHref(path.slug),
    };
  }, [lists, paths, progress]);

  return (
    <div className="learner-paths">
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Learning paths</h1>

      <section className="learner-banner mt-5" aria-labelledby="path-continue">
        {banner ? (
          <>
            <Image src={`/path/office-${banner.path.slug}.webp`} alt="" width={2000} height={800} unoptimized loading="eager" className="learner-office" />
            <div className="learner-banner-text">
              <p className="flex items-center gap-3 text-xs font-semibold tracking-[0.13em] text-accent uppercase sm:text-sm">
                <PathArt name={banner.path.illustration} className="h-7 w-8 shrink-0" />
                {banner.path.title}
              </p>
              <h2 id="path-continue" className={`mt-3 line-clamp-3 font-bold tracking-tight text-balance text-white ${banner.title.length > 44 ? "text-2xl lg:text-3xl" : "text-3xl lg:text-4xl"}`} title={banner.title}>
                {banner.title}
              </h2>
              <p className="mt-3 text-base whitespace-pre-wrap text-foreground/85">{banner.detail}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
                <Link href={banner.action.href} className={`inline-flex h-12 items-center gap-2.5 rounded-xl bg-primary px-6 font-semibold text-white hover:bg-primary-hover focus-visible:ring-offset-2 focus-visible:ring-offset-background ${focusRing}`}>
                  {banner.action.label} <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
                </Link>
                {banner.more ? (
                  <Link href={banner.more} className={`rounded-md py-2 font-medium text-white hover:text-accent ${focusRing}`}>
                    View path
                  </Link>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <div className="learner-banner-text">
            <h2 id="path-continue" className="sr-only">
              Continue learning
            </h2>
            <Skeleton className="h-6 w-56" />
            <Skeleton className="mt-4 h-10 w-full" />
            <Skeleton className="mt-4 h-5 w-3/4" />
            <Skeleton className="mt-6 h-12 w-40" />
          </div>
        )}
      </section>

      <h2 className="mt-7 text-2xl font-bold tracking-tight text-white sm:text-3xl">All paths</h2>
      <ul className="learner-cards mt-4">
        {lists.map((path) => {
          const started = progress ? pathActivityAt(path, progress) !== "" : false;
          const percent = progress ? percentComplete(lessonsCompleted(path.lessons, progress), path.lessons.length) : null;
          return (
            <li key={path.slug} className="learner-card" style={{ "--c": path.color } as CSSProperties}>
              <div className="learner-rack">
                <Image src={`/path/rack-${path.slug}.webp`} alt="" width={800} height={548} unoptimized loading="eager" className="h-full w-full object-cover object-top" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
                <h3 className="text-lg leading-snug font-bold text-white xl:text-xl">
                  <Link href={pathHref(path.slug)} className="learner-link">
                    {path.title}
                  </Link>
                </h3>
                <div className="mt-auto pt-4">
                  {!percent ? (
                    <Skeleton className="h-6 w-28" />
                  ) : started ? (
                    <>
                      <div className="h-2 overflow-hidden rounded-full bg-[#2a3850]" aria-hidden="true">
                        <div className="h-full rounded-full bg-(--c)" style={{ width: `${percent.value}%` }} />
                      </div>
                      <p className="mt-2.5 text-sm text-foreground/85">{percent.label} complete</p>
                    </>
                  ) : (
                    <p className="learner-start flex items-center gap-2 font-semibold text-accent" aria-hidden="true">
                      Start path <ArrowRight className="h-4 w-4" />
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
