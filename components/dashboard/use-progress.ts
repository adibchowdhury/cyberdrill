"use client";

import { useEffect, useState } from "react";
import { getPathProgress, type PathProgress } from "@/lib/path/progress";
import { currentOwner, whenProgressReady } from "@/lib/progress/account";
import { subscribeLessons } from "@/lib/progress/lessons";
import { readSavedProjects, readTaskCounts, subscribeProjectRecords, type TaskCount } from "@/lib/progress/projects";
import { withSavedCompletions } from "@/lib/progress/summary";

/** This browser's saves for a project, whichever simulator made them. */
function readProjectSaves(projectSlug: string): string[] {
  const owner = `:${currentOwner()}:`;
  const ending = new RegExp(`:${projectSlug}:v\\d+$`);
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith("cyberdrill:sim") && key.includes(owner) && ending.test(key))
      .map((key) => localStorage.getItem(key) ?? "");
  } catch {
    return [];
  }
}

export type LoadedProgress = {
  progress: PathProgress;
  now: Date;
  /** Tasks done in each project, for the projects opened since this has been counted. */
  tasks: Record<string, TaskCount>;
  /** When each project was saved for later. */
  saved: Record<string, string>;
};

/** Adds the projects whose tasks are all done. */
function withFinishedTasks(progress: PathProgress, tasks: Record<string, TaskCount>): PathProgress {
  const finished = Object.entries(tasks).flatMap(([slug, { completedAt }]) => (completedAt ? [[slug, completedAt]] : []));
  return { ...progress, projectCompleted: { ...Object.fromEntries(finished), ...progress.projectCompleted } };
}

/** The learner's saved progress, kept up to date. Null until it has been read. */
export function useProgress() {
  const [loaded, setLoaded] = useState<LoadedProgress | null>(null);
  useEffect(() => {
    let current = true;
    const load = () => {
      void getPathProgress().then((progress) => {
        if (!current) return;
        const tasks = readTaskCounts();
        setLoaded({ progress: withFinishedTasks(withSavedCompletions(progress, readProjectSaves), tasks), now: new Date(), tasks, saved: readSavedProjects() });
      });
    };
    load();
    // Again once this browser has the account's latest saves.
    void whenProgressReady().then(() => current && load());
    const unsubscribe = subscribeLessons(load);
    const unsubscribeProjects = subscribeProjectRecords(load);
    // Coming back to an open tab: new day, new "ago" times, and work done in another tab.
    const onShow = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      current = false;
      unsubscribe();
      unsubscribeProjects();
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  return loaded;
}
