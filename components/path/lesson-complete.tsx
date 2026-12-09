"use client";

import { useSyncExternalStore } from "react";
import { completeLesson, readLessonStore, subscribeLessons, undoLesson } from "@/lib/progress/lessons";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function LessonComplete({ lessonKey, legacyKey }: { lessonKey: string; legacyKey?: string }) {
  const completedAt = useSyncExternalStore(
    subscribeLessons,
    () => readLessonStore().lessons[lessonKey]?.completedAt ?? null,
    () => undefined,
  );

  if (completedAt === undefined) {
    return (
      <div className="mt-8">
        <span className="inline-block h-10 w-40 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
        <span className="sr-only">Loading lesson status</span>
      </div>
    );
  }

  if (completedAt) {
    return (
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <p className="text-sm font-semibold text-success-text">Completed ✓</p>
        <button
          type="button"
          onClick={() => {
            undoLesson(lessonKey);
            if (legacyKey) undoLesson(legacyKey);
          }}
          className={`text-sm text-accent underline-offset-2 hover:underline ${focusRing}`}
        >
          Undo
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={() => completeLesson(lessonKey)}
        className={`inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}
      >
        Mark as complete
      </button>
    </div>
  );
}
