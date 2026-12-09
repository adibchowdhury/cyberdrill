import { locateProject } from "@/lib/path/data";
import { getPathProgress, type ProjectState } from "@/lib/path/progress";
import { createIndexedDbStore } from "@/lib/sim/persistence";
import { MACHINE_ID, type FsNode, type MachineState } from "@/lib/sim/types";

export type ProjectActivity = {
  progress: Record<string, ProjectState>;
  savedAt: Record<string, string>;
};

function latestStamp(state: MachineState) {
  let latest = state.workspace?.ticket?.completedAt ?? "";
  const nodes = Object.values(state.fs?.nodes ?? {}) as FsNode[];
  for (const node of nodes) {
    for (const stamp of [node.modified, node.created, node.accessed]) {
      if (stamp && stamp > latest) latest = stamp;
    }
  }
  for (const entry of state.fs?.recycle ?? []) {
    if (entry.deleted && entry.deleted > latest) latest = entry.deleted;
  }
  return latest;
}

export async function loadProjectActivity(): Promise<ProjectActivity> {
  const progress = (await getPathProgress()).projects;
  const savedAt: Record<string, string> = {};
  const tracked = locateProject("build-a-windows-server");
  if (!tracked || tracked.project.status !== "available" || typeof indexedDB === "undefined") {
    return { progress, savedAt };
  }
  try {
    const saved = await createIndexedDbStore().load(MACHINE_ID);
    const stamp = saved ? latestStamp(saved) : "";
    if (stamp) savedAt[tracked.project.slug] = stamp;
  } catch {
    return { progress, savedAt };
  }
  return { progress, savedAt };
}
