"use client";

import { useEffect, useState } from "react";
import { getPathProgress, type PathProgress } from "@/lib/path/progress";
import { currentOwner } from "@/lib/progress/account";
import { subscribeLessons } from "@/lib/progress/lessons";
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

/** The learner's saved progress, kept up to date. Null until it has been read. */
export function useProgress() {
  const [loaded, setLoaded] = useState<{ progress: PathProgress; now: Date } | null>(null);
  useEffect(() => {
    let current = true;
    const load = () => {
      void getPathProgress().then((progress) => {
        if (current) setLoaded({ progress: withSavedCompletions(progress, readProjectSaves), now: new Date() });
      });
    };
    load();
    const unsubscribe = subscribeLessons(load);
    // Coming back to an open tab: new day, new "ago" times, and work done in another tab.
    const onShow = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      current = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  return loaded;
}
