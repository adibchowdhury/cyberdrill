import { createClient } from "@/lib/supabase/client";
import { currentBrowserUserId, readLessonStore, replaceLessonStore, subscribeLessons } from "@/lib/progress/lessons";
import { mergeProgress, sameProgress, type ProgressData } from "@/lib/progress/merge";

function isObject(value: unknown): value is Record<string, never> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Merge the account's saved progress into this browser, then keep saving changes.
 * Rows are protected by row level security; the user id comes from the session.
 * Returns a function that stops syncing.
 */
export function startProgressSync(): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let unsubscribe: (() => void) | undefined;

  async function run() {
    const userId = currentBrowserUserId();
    if (!userId) return;
    const supabase = createClient();
    const { data, error } = await supabase.from("learner_progress").select("lessons, projects, last_visited").eq("user_id", userId).maybeSingle();
    if (error || stopped || currentBrowserUserId() !== userId) return;

    const local = readLessonStore();
    const remote: ProgressData = {
      lessons: isObject(data?.lessons) ? (data.lessons as ProgressData["lessons"]) : {},
      projects: isObject(data?.projects) ? (data.projects as ProgressData["projects"]) : {},
      lastVisited: isObject(data?.last_visited) ? (data.last_visited as unknown as ProgressData["lastVisited"]) : null,
    };
    const merged = mergeProgress(local, remote);
    if (!sameProgress(merged, local)) replaceLessonStore(merged);

    async function save() {
      // Never write one account's progress into another's row (sign-out, account switch).
      if (stopped || currentBrowserUserId() !== userId) return;
      const current = readLessonStore();
      await supabase.from("learner_progress").upsert({
        user_id: userId,
        lessons: current.lessons,
        projects: current.projects,
        last_visited: current.lastVisited,
        updated_at: new Date().toISOString(),
      });
    }

    if (!data || !sameProgress(merged, remote)) await save();
    if (stopped) return;
    unsubscribe = subscribeLessons(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void save().catch(() => undefined), 2000);
    });
  }

  void run().catch(() => undefined);
  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubscribe?.();
  };
}
