import { createJiti } from "jiti";
import type { PathProgress } from "../path/progress";

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const { cleanLine, displayName, readProfile } = await jiti.import<typeof import("../account/profile")>("../account/profile");
const { curriculumLessons } = await jiti.import<typeof import("../progress/curriculum-lessons")>("../progress/curriculum-lessons");
const { finishedModules } = await jiti.import<typeof import("../progress/summary")>("../progress/summary");
const { catalogProjects } = await jiti.import<typeof import("../projects/catalog")>("../projects/catalog");
const { readReport, REPORT_MAX } = await jiti.import<typeof import("../reports")>("../reports");
const { parseTheme } = await jiti.import<typeof import("../theme")>("../theme");
const { news } = await jiti.import<typeof import("./news")>("./news");
const { buildNotices, isUnread, parsePrefs, parseRead, withRead } = await jiti.import<typeof import("./notices")>("./notices");

let failed = 0;
function check(name: string, ok: boolean) {
  if (ok) return;
  failed++;
  console.error(`FAIL ${name}`);
}

const now = new Date("2026-12-20T12:00:00.000Z");
const day = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const PATH = "network-engineering";
const lessons = curriculumLessons(PATH);
const paths = [{ slug: PATH, lessons }];
const first = lessons.filter((lesson) => lesson.moduleNumber === lessons[0].moduleNumber);
const open = catalogProjects.filter((project) => project.status === "available" && project.href);
const all = { progress: true, news: true };

function progress(change: Partial<PathProgress> = {}): PathProgress {
  return { lessons: {}, projects: {}, projectStarts: {}, projectCompleted: {}, lastVisited: null, ...change } as PathProgress;
}
const done = (count: number) => Object.fromEntries(first.slice(0, count).map((lesson, i) => [lesson.key, { firstViewedAt: day(9), completedAt: day(5 - i / 10) }]));
const notices = (value: PathProgress, prefs = all, items = [] as typeof news, tasks = {}) => buildNotices({ paths, progress: value, tasks, prefs, news: items, now });

// Modules
check("nothing done, nothing shown", notices(progress()).length === 0);
check("a module with a lesson left is not finished", finishedModules(paths, progress({ lessons: done(first.length - 1) })).length === 0);
const [finished] = finishedModules(paths, progress({ lessons: done(first.length) }));
check("a module is finished when its last lesson was", finished?.title === first[0].moduleTitle && finished.at === day(5 - (first.length - 1) / 10));
check("a module links to its page", finished?.href.endsWith("/lessons") === false && first[0].href.startsWith(`${finished?.href}/lessons/`));
check("a finished module is a notice", notices(progress({ lessons: done(first.length) }))[0]?.kind === "module");

// Projects
const project = open[0];
const started = progress({ projectStarts: { [project.slug]: day(4) } });
check("a project left for days is mentioned", notices(started)[0]?.id === `unfinished:${project.slug}` && notices(started)[0].text === project.title);
check("with its task count", notices(started, all, [], { [project.slug]: { done: 2, total: 5, completedAt: null } })[0]?.text === `${project.title}, 2 of 5 tasks done`);
check("a project started today is not", notices(progress({ projectStarts: { [project.slug]: day(0.5) } })).length === 0);
const both = progress({ projectStarts: { [project.slug]: day(4) }, projectCompleted: { [project.slug]: day(1) } });
check("a finished project is only finished", notices(both).map((notice) => notice.kind).join() === "project");
check("old notices drop off", notices(progress({ projectCompleted: { [project.slug]: day(40) } })).length === 0);

// Choices and news
const item = { id: "x", at: day(1), text: "Something new", href: "/path" };
check("news is shown", notices(progress(), all, [item])[0]?.text === "Something new");
check("news from the future waits", notices(progress(), all, [{ ...item, at: day(-1) }]).length === 0);
check("news can be turned off", notices(both, { progress: true, news: false }, [item]).every((notice) => notice.kind !== "news"));
check("progress can be turned off", notices(both, { progress: false, news: true }, [item]).every((notice) => notice.kind === "news"));
check("news entries are complete", news.every((entry) => entry.href.startsWith("/") && Number.isFinite(Date.parse(entry.at)) && entry.text.length > 0) && new Set(news.map((entry) => entry.id)).size === news.length);
check("choices default to on", parsePrefs(null).news && parsePrefs("{bad").progress && !parsePrefs('{"news":false}').news);

// Read and unread
const [recent] = notices(both);
const [old] = notices(progress({ projectCompleted: { [project.slug]: day(12) } }));
check("recent notices start unread, older ones do not", isUnread(recent, null, now) && !isUnread(old, null, now));
check("opening one reads only that one", !isUnread(recent, withRead(recent, null, now), now) && isUnread({ ...recent, id: "other" }, withRead(recent, null, now), now));
check("mark all as read", !isUnread(recent, { before: now.toISOString(), ids: [] }, now));
check("bad saved values are ignored", parseRead("nope") === null && parseRead('{"before":"x"}') === null && parseRead('{"before":"2026-12-01T00:00:00Z","ids":[1,"a"]}')?.ids.join() === "a");

// Profile
check("profile text is one clean line", cleanLine("  Ada \n\t Lovelace\u202E ") === "Ada Lovelace" && cleanLine("x".repeat(99)).length === 60 && cleanLine(5) === "");
check("letters from any language stay", cleanLine("José 李 O'Brien") === "José 李 O'Brien");
check("profile survives missing data", readProfile(null).name === "" && readProfile({ name: ["x"] }).name === "");
check("greeting falls back to the email", displayName(readProfile({}), "sam@example.com") === "sam" && displayName(readProfile({ name: "Sam" }), "x@y.z") === "Sam");

// Reports
const report = readReport({ kind: "broken", message: "  The button does nothing  ", page: "/projects?q=secret#x" });
check("a report keeps the page but not what follows it", "page" in report && report.page === "/projects" && report.message === "The button does nothing");
check("odd pages are left out", ["//evil", "https://x", 5].every((page) => { const value = readReport({ kind: "other", message: "long enough text", page }); return "page" in value && (value.page === null || value.page.startsWith("/")); }));
check("reports need a kind and some text", "error" in readReport({ kind: "status", message: "long enough text", page: "/" }) && "error" in readReport({ kind: "other", message: "   short ", page: "/" }));
check("very long reports are refused", "error" in readReport({ kind: "other", message: "x".repeat(REPORT_MAX + 1), page: "/" }));

check("dark is the default theme", parseTheme(null) === "dark" && parseTheme("blue") === "dark" && parseTheme("light") === "light" && parseTheme("system") === "system");

if (failed) process.exit(1);
console.log("notices, profile and report tests passed");
