import assert from "node:assert/strict";
import { createJiti } from "jiti";
import type { PathProgress } from "@/lib/path/progress";

// The tested files import each other through "@/", which plain `jiti` does not resolve.
const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const { learningPaths } = await jiti.import<typeof import("@/lib/path/paths")>("../path/paths");
const { catalogProjects } = await jiti.import<typeof import("@/lib/projects/catalog")>("../projects/catalog");
const { curriculumLessons } = await jiti.import<typeof import("./curriculum-lessons")>("./curriculum-lessons");
const { unpublishedLessonKeys } = await jiti.import<typeof import("./published")>("./published");
const { activeProject, continueItem, continueLesson, lessonsCompleted, pathActivityAt, percentComplete, recentActivity, relativeTime, weekActivity, withSavedCompletions } =
  await jiti.import<typeof import("./summary")>("./summary");

const paths = learningPaths.map((path) => ({ slug: path.slug, lessons: curriculumLessons(path.slug) }));
const empty: PathProgress = { projects: {}, lessons: {}, lastVisited: null, projectStarts: {}, projectCompleted: {} };
const cyber = paths.find((path) => path.slug === "cybersecurity")!.lessons;
const network = paths.find((path) => path.slug === "network-engineering")!.lessons;
const [first, second] = catalogProjects.filter((project) => project.status === "available" && project.href);
const iso = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();
const seen = (at: string, done: string | null = null) => ({ firstViewedAt: at, completedAt: done });

// A new learner: nothing is made up
assert.equal(continueLesson(paths, empty), null);
assert.equal(activeProject(empty), null);
assert.deepEqual(recentActivity(paths, empty), []);
assert.equal(weekActivity(empty, new Date(2026, 11, 23)).count, 0);

// The last lesson opened comes back while it is unfinished, even when another has a newer record
const visited = { href: `${cyber[4].href}?from=x`, label: "", at: iso(23) };
const opened = { ...empty, lessons: { [cyber[4].key]: seen(iso(20)), [network[0].key]: seen(iso(22)) }, lastVisited: visited };
assert.deepEqual(continueLesson(paths, opened), { lesson: cyber[4], kind: "resume" });
// Without a lesson visit, the newest record wins
assert.equal(continueLesson(paths, { ...opened, lastVisited: { ...visited, href: "/path" } })?.lesson, network[0]);
// Once finished, the next unfinished lesson in that path is offered
const finished = { ...opened, lessons: { [cyber[4].key]: seen(iso(20), iso(23)), [cyber[5].key]: seen(iso(19), iso(19)) } };
assert.deepEqual(continueLesson(paths, finished), { lesson: cyber[6], kind: "next" });
// A finished path offers nothing
const all = { ...empty, lessons: Object.fromEntries(cyber.map((lesson) => [lesson.key, seen(iso(1), iso(2))])) };
assert.equal(continueLesson(paths, all), null);
assert.equal(lessonsCompleted(cyber, all), cyber.length);
assert.equal(lessonsCompleted(network, all), 0);

// Active project: newest start, or the one last visited, never a finished one
const starts = { ...empty, projectStarts: { [first.slug]: iso(20), [second.slug]: iso(21) } };
assert.equal(activeProject(starts)?.slug, second.slug);
assert.equal(activeProject({ ...starts, lastVisited: { href: first.href!, label: "", at: iso(22) } })?.slug, first.slug);
const saved = withSavedCompletions(starts, (slug) => (slug === second.slug ? ["{broken", JSON.stringify({ completedAt: iso(22) })] : ['{"completedAt":null}', "null"]));
assert.equal(activeProject(saved)?.slug, first.slug);
assert.deepEqual(starts.projectCompleted, {});

// Activity: newest first, limited
const mixed = recentActivity(paths, { ...saved, lessons: { [network[2].key]: seen(iso(18), iso(23)) } }, 3);
assert.deepEqual(mixed.map((event) => event.kind), ["lesson-completed", "project-completed", "project-started"]);
assert.equal(mixed[0].title, network[2].title);

// Week: Monday to Sunday on the learner's clock. 23 December 2026 is a Wednesday.
const week = weekActivity({ ...empty, lessons: { a: seen(iso(21, 0), iso(23, 23)), b: seen(iso(20, 23)) }, projectStarts: { p: iso(28, 0) } }, new Date(2026, 11, 23, 9));
assert.deepEqual(week, { active: [true, false, true, false, false, false, false], today: 2, count: 2 });
assert.equal(weekActivity(empty, new Date(2026, 11, 27)).today, 6, "Sunday closes the week");

assert.equal(pathActivityAt(paths.find((path) => path.slug === "cybersecurity")!, opened), iso(23));
assert.equal(pathActivityAt(paths.find((path) => path.slug === "linux-administration")!, opened), "");

// The page learners go back to: the project or the lesson, whichever came last
assert.equal(continueItem(paths, empty), null);
assert.deepEqual(continueItem(paths, opened), { lesson: cyber[4], kind: "resume" });
const project = { kind: "project", project: first };
const both = { ...opened, lastVisited: null, projectStarts: { [first.slug]: iso(21) } };
assert.deepEqual(continueItem(paths, { ...empty, projectStarts: both.projectStarts }), project);
assert.equal(continueItem(paths, both)?.kind, "resume", "a newer lesson wins");
assert.deepEqual(continueItem(paths, { ...both, projectStarts: { [first.slug]: iso(23) } }), project, "a newer project wins");
assert.deepEqual(continueItem(paths, { ...both, lastVisited: { ...visited, href: first.href! } }), project, "the open project wins");
assert.equal(continueItem(paths, { ...both, lastVisited: visited, projectStarts: { [first.slug]: iso(24) } })?.kind, "resume", "the open lesson wins");

assert.deepEqual([[0, 400], [1, 400], [83, 400], [399, 400], [400, 400], [0, 0]].map(([done, total]) => percentComplete(done, total).label), ["0%", "Less than 1%", "20%", "99%", "100%", "0%"]);

const now = Date.parse(iso(23));
assert.deepEqual([0, 5, 120, 60 * 50].map((minutes) => relativeTime(new Date(now - minutes * 60000).toISOString(), now)), ["just now", "5m ago", "2h ago", "2d ago"]);

for (const path of learningPaths) assert.ok(unpublishedLessonKeys(path.slug).length <= curriculumLessons(path.slug).length);
console.log("dashboard progress tests passed");
