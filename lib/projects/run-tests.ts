import assert from "node:assert/strict";
import { createJiti } from "jiti";
import type { ProjectRecords } from "./query";

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const { catalogProjects } = await jiti.import<typeof import("./catalog")>("./catalog");
const { emptyProjectsQuery, filterCount, parseProjectsQuery, phaseOptions, projectsHref, projectStatus, tabCounts, visibleProjects } = await jiti.import<typeof import("./query")>("./query");
const { parseSavedProjects, parseTaskCounts, withTaskCount } = await jiti.import<typeof import("../progress/projects")>("../progress/projects");

const none: ProjectRecords = { progress: { projects: {}, lessons: {}, lastVisited: null, projectStarts: {}, projectCompleted: {} }, tasks: {}, saved: {} };
const [first, second] = catalogProjects;
const later = catalogProjects[200];

// Nothing saved: every project, in path order, and no made-up progress
assert.deepEqual(visibleProjects(emptyProjectsQuery, none), catalogProjects);
assert.deepEqual(tabCounts(none), { all: catalogProjects.length, "in-progress": 0, saved: 0, completed: 0 });

// The project the learner is on comes first, until they search, filter or sort
const records: ProjectRecords = {
  ...none,
  progress: { ...none.progress, projectStarts: { [later.slug]: "2026-12-20", [second.slug]: "2026-12-01" }, projectCompleted: { [second.slug]: "2026-12-02" } },
  saved: { [first.slug]: "2026-12-03" },
};
assert.equal(visibleProjects(emptyProjectsQuery, records)[0].id, later.id);
assert.equal(visibleProjects(emptyProjectsQuery, records).length, catalogProjects.length);
assert.equal(visibleProjects({ ...emptyProjectsQuery, path: first.pathSlug }, records)[0].id, first.id);
assert.deepEqual([first, second, later].map((project) => projectStatus(project, records)), ["not-started", "completed", "in-progress"]);
assert.deepEqual(tabCounts(records), { all: catalogProjects.length, "in-progress": 1, saved: 1, completed: 1 });
assert.deepEqual(visibleProjects({ ...emptyProjectsQuery, tab: "saved" }, records), [first]);
assert.deepEqual(visibleProjects({ ...emptyProjectsQuery, sort: "recent" }, records).slice(0, 2), [later, second]);

// Search: every word has to be there, titles first, lessons count as skills
const found = visibleProjects({ ...emptyProjectsQuery, q: "  Active DIRECTORY " }, none);
const inTitle = found.map((project) => project.title.includes("Active Directory"));
assert.ok(inTitle[0] && !inTitle[found.length - 1]);
assert.equal(inTitle.lastIndexOf(true) + 1, inTitle.filter(Boolean).length, "titles come first");
assert.ok(visibleProjects({ ...emptyProjectsQuery, q: "dns" }, none).length > 1);
assert.equal(visibleProjects({ ...emptyProjectsQuery, q: "dns zzzz" }, none).length, 0);

// The address and the filters say the same thing
const phase = phaseOptions("cybersecurity")[1].slug;
const query = parseProjectsQuery(`?tab=saved&path=cybersecurity&phase=${phase},nope&type=INC,XYZ&priority=High&q=log+file&sort=az`);
assert.deepEqual(query, { tab: "saved", path: "cybersecurity", phases: [phase], types: ["INC"], priorities: ["High"], q: "log file", sort: "az" });
assert.deepEqual(parseProjectsQuery(projectsHref(query).split("?")[1]), query);
assert.equal(filterCount(query), 3);
assert.deepEqual(parseProjectsQuery("tab=x&path=x&sort=x"), emptyProjectsQuery);
assert.equal(projectsHref(emptyProjectsQuery), "/projects");

// Task counts: broken entries are dropped, and a finished project stays finished
assert.deepEqual(parseTaskCounts('{"a":{"done":2,"total":5},"b":{"done":9,"total":5},"c":null,"d":{"done":0,"total":0}}'), { a: { done: 2, total: 5, completedAt: null } });
assert.deepEqual(parseTaskCounts("{broken"), {});
assert.deepEqual(parseSavedProjects('{"a":"2026","b":3}'), { a: "2026" });
const finished = withTaskCount(withTaskCount({}, "a", 4, 5, false, "1"), "a", 5, 5, true, "2");
assert.deepEqual(finished.a, { done: 5, total: 5, completedAt: "2" });
assert.deepEqual(withTaskCount(finished, "a", 0, 5, false, "3").a, { done: 0, total: 5, completedAt: "2" });

console.log("projects page tests passed");
