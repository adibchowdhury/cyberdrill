"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { lessonPath, type Lesson, type Module, type Phase } from "@/lib/path/data";
import { getPathProgress, lessonCompleted } from "@/lib/path/progress";
import { subscribeLessons } from "@/lib/progress/lessons";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function ModuleLessonList({
  pathSlug,
  phase,
  pathModule,
  lessons,
}: {
  pathSlug: string;
  phase: Phase;
  pathModule: Module;
  lessons: { lesson: Lesson; linked: boolean }[];
}) {
  const [completed, setCompleted] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    let current = true;
    const load = () => {
      void getPathProgress().then((progress) => {
        if (!current) return;
        const next: Record<string, boolean> = {};
        for (const item of lessons) {
          next[item.lesson.slug] = lessonCompleted(progress, pathSlug, pathModule.number, item.lesson.number);
        }
        setCompleted(next);
      });
    };
    load();
    const unsubscribe = subscribeLessons(load);
    return () => {
      current = false;
      unsubscribe();
    };
  }, [lessons, pathModule.number, pathSlug]);

  return (
    <ol className="mt-3 list-none p-0">
      {lessons.map(({ lesson, linked }) => {
        const done = completed?.[lesson.slug] === true;
        const waiting = linked && completed === null;
        return (
          <li key={lesson.slug} className="flex min-h-11 items-center gap-3 py-0.5">
            {waiting ? (
              <span className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-raised motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <span
                aria-hidden="true"
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold ${
                  done ? "border-success bg-complete text-success-text" : linked ? "border-muted text-foreground" : "border-muted text-muted opacity-60"
                }`}
              >
                {lesson.number}
              </span>
            )}
            {linked ? (
              <Link
                href={lessonPath(pathSlug, phase.slug, pathModule.slug, lesson.slug)}
                className={`min-w-0 flex-1 py-1 text-[15px] hover:text-foreground ${focusRing} ${done ? "text-foreground" : "text-muted"}`}
              >
                {lesson.title}
                <span className="sr-only">{waiting ? " Loading status" : done ? " Completed" : " Not started"}</span>
              </Link>
            ) : (
              <p className="min-w-0 flex-1 py-1 text-[15px] text-muted opacity-60">
                {lesson.title}
                <span className="ml-2 text-xs tracking-[0.04em] uppercase">Coming soon</span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
