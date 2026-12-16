import { mergeProgress, sameProgress, type ProgressData } from "./merge";

let failed = 0;
function check(name: string, ok: boolean) {
  if (!ok) {
    failed++;
    console.error("failed:", name);
  }
}
const local: ProgressData = {
  lessons: { "a:1:1": { firstViewedAt: "2026-01-02T00:00:00Z", completedAt: "2026-01-03T00:00:00Z" }, "a:1:2": { firstViewedAt: "2026-01-04T00:00:00Z", completedAt: null } },
  projects: { p: "2026-01-05T00:00:00Z" },
  lastVisited: { href: "/x", label: "X", at: "2026-01-06T00:00:00Z" },
};
const remote: ProgressData = {
  lessons: { "a:1:2": { firstViewedAt: "2026-01-01T00:00:00Z", completedAt: "2026-01-07T00:00:00Z" }, "a:1:3": { firstViewedAt: "2026-01-08T00:00:00Z", completedAt: null } },
  projects: { p: "2026-01-04T00:00:00Z", q: "2026-01-09T00:00:00Z" },
  lastVisited: { href: "/y", label: "Y", at: "2026-01-10T00:00:00Z" },
};
const m = mergeProgress(local, remote);
check("keeps lessons from both", Object.keys(m.lessons).length === 3);
check("completed on one side stays completed", m.lessons["a:1:2"].completedAt === "2026-01-07T00:00:00Z");
check("earliest first view", m.lessons["a:1:2"].firstViewedAt === "2026-01-01T00:00:00Z");
check("earliest project start", m.projects.p === "2026-01-04T00:00:00Z" && m.projects.q === "2026-01-09T00:00:00Z");
check("latest visit wins", m.lastVisited?.href === "/y");
check("symmetric", sameProgress(m, mergeProgress(remote, local)));
check("idempotent", sameProgress(m, mergeProgress(m, m)));
const empty: ProgressData = { lessons: {}, projects: {}, lastVisited: null };
check("empty is identity", sameProgress(mergeProgress(empty, local), local));
if (failed) process.exit(1);
console.log("progress merge tests passed");
