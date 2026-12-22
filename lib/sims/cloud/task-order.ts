import type { CloudProject } from "./projects/types";
import type { CloudState } from "./types";

/**
 * Tasks unlock one at a time. A task counts as done only when every task before it is done, so the ticket
 * always has exactly one current task. Work that a later task needs, done early, is remembered by the state
 * and ticks off the moment that task becomes the current one.
 */
export function orderedProgress(project: CloudProject, state: CloudState) {
  const done: boolean[] = [];
  let blocked = false;
  for (const task of project.tasks) {
    const ok = !blocked && task.check(state);
    done.push(ok);
    if (!ok) blocked = true;
  }
  const current = done.findIndex((value) => !value);
  return { done, current, complete: current === -1 };
}
