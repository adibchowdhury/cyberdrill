import { locateProject } from "@/lib/path/data";
import { createIndexedDbStore } from "@/lib/sim/persistence";
import { MACHINE_ID } from "@/lib/sim/types";

export type ProjectState = "not-started" | "in-progress" | "completed";

export type PathProgress = {
  projects: Record<string, ProjectState>;
};

/**
 * Real progress for projects that have a saved simulator.
 * The Build a Windows Server project is stored by the existing SimStore.
 * A saved machine is in progress. completedAt marks it completed.
 * Lessons have no stored progress yet.
 */
export async function getPathProgress(): Promise<PathProgress> {
  const projects: Record<string, ProjectState> = {};
  if (typeof indexedDB === "undefined") return { projects };

  const tracked = locateProject("build-a-windows-server");
  if (!tracked || tracked.project.status !== "available") return { projects };

  try {
    const saved = await createIndexedDbStore().load(MACHINE_ID);
    if (!saved) return { projects };
    projects[tracked.project.slug] = saved.workspace.ticket.completedAt ? "completed" : "in-progress";
  } catch {
    return { projects };
  }

  return { projects };
}

export function projectAction(state: ProjectState) {
  if (state === "completed") return "View results";
  if (state === "in-progress") return "Continue project";
  return "Start project";
}

export function projectStatusLabel(state: ProjectState) {
  if (state === "completed") return "Completed";
  if (state === "in-progress") return "In progress";
  return "Not started";
}
