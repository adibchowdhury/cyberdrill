"use client";

import { useEffect } from "react";
import { recordTaskCount } from "@/lib/progress/projects";

/**
 * Tells the Projects page and the dashboard how far this project is. A simulator renders it once the learner's
 * saved work has loaded, so an empty start is never recorded over real progress.
 */
export function RecordTasks({ project, done, total, complete = done === total }: { project: string; done: number; total: number; complete?: boolean }) {
  useEffect(() => recordTaskCount(project, done, total, complete), [project, done, total, complete]);
  return null;
}
