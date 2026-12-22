import { ANALYSTS, SUSPECT_HASH, SUSPECT_HOST } from "./scenario";
import { checksCorrect, coveragePercent, isBroadPath, openGaps } from "./engine";
import { EDR_STATE_VERSION } from "./types";
import type { EdrProject, EdrState, Host } from "./types";

export const PROJECT_SLUG = "fix-edr-coverage-gaps-and-exclusions";

const host = (name: string, role: string, os: string, extra: Partial<Host> = {}): Host => ({
  name,
  role,
  os,
  health: "active",
  lastSeenDays: 0,
  cause: "",
  tamper: true,
  isolated: false,
  retired: false,
  exception: null,
  ...extra,
});

function initial(): EdrState {
  return {
    version: EDR_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "fleet",
    viewed: ["fleet"],
    message: "",
    hosts: [
      host("DC01", "Domain controller", "Windows Server 2022"),
      host("DC02", "Domain controller", "Windows Server 2022", { health: "inactive", lastSeenDays: 21, cause: "proxy" }),
      host("FS01", "File server", "Windows Server 2022"),
      host("FS-OLD01", "Legacy file server", "Windows Server 2008 R2", { health: "never", lastSeenDays: null, cause: "unsupported" }),
      host("SQL-PRD01", "Production database", "Windows Server 2022"),
      host("SQL-PRD02", "Production database", "Windows Server 2022", { health: "never", lastSeenDays: null, cause: "not-in-image" }),
      host("WEB01", "Web server", "Windows Server 2022", { health: "impaired", lastSeenDays: 2, cause: "proxy" }),
      host("WEB02", "Web server", "Windows Server 2022", { health: "never", lastSeenDays: null, cause: "not-in-image" }),
      host(SUSPECT_HOST, "Finance application server", "Windows Server 2022"),
      host("APP-HR01", "HR application server", "Windows Server 2022"),
      host("BKP01", "Backup server", "Windows Server 2022", { tamper: false }),
      host("PRINT01", "Print server", "Windows Server 2022"),
      host("PRINT03", "Print server", "Windows Server 2019", { health: "inactive", lastSeenDays: 40, cause: "decommissioned" }),
      host("MGT01", "Management server", "Windows Server 2022"),
    ],
    proxyAllowsEdr: false,
    imageOnboarding: false,
    fixLog: [],
    detail: "",
    hunt: null,
    hunts: [],
    exclusions: [
      { id: "ex1", host: "FS01", path: "D:\\", owner: "file-server team", reason: "backup agent scans were slow", ticket: "", review: "" },
      { id: "ex2", host: "APP-HR01", path: "C:\\Temp", owner: "unknown", reason: "installer was slow", ticket: "", review: "" },
    ],
    nextExclusion: 3,
    analysts: ANALYSTS.map((name) => ({ name, role: "responder" as const })),
    lrLog: [],
    console: [],
    collected: [],
    hashed: false,
    deletedEarly: false,
    evidenceNote: "",
    checks: {},
    completedAt: null,
  };
}

const byName = (state: EdrState, name: string) => state.hosts.find((item) => item.name === name);
const active = (state: EdrState, ...names: string[]) => names.every((name) => byName(state, name)?.health === "active");
const indexOf = (state: EdrState, event: string) => state.lrLog.indexOf(event);

export const fixEdrCoverageGapsAndExclusions: EdrProject = {
  kind: "edr",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "edr-operations-and-response-at-scale",
  slug: PROJECT_SLUG,
  ticket: {
    id: "REQ-4115",
    priority: "High",
    from: "Dana Whitfield - Head of IT Security, Northwind Dental Group",
    title: "Fix EDR Coverage Gaps and Risky Exclusions",
    request:
      "The EDR console shows servers with no working sensor, and two antivirus exclusions look far too broad. Find the real gaps, fix them in order of risk, tighten the exclusions, collect evidence from the suspect finance server without leaving my desk, and cut who can run live response.",
    requirements: [
      "Measure coverage against the server list, not only the EDR device list",
      "Fix the gap that leaves a domain controller blind first, then the rest",
      "A machine that cannot run a sensor gets an owned, dated accepted risk, not a deleted record",
      "Live response on the suspect host follows the order of volatility, and nothing is deleted before it is collected",
    ],
  },
  tasks: [
    {
      id: "hunt",
      title: "Run a hunting query that lists exactly the servers whose sensor is not Active (use a 30-day window)",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.hunts.some((run) => run.exact),
    },
    {
      id: "first-fix",
      title: "Fix the blind domain controller first: allow the EDR cloud endpoints through the proxy",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.fixLog.length > 0 && ["proxy", "DC02"].includes(state.fixLog[0]),
    },
    {
      id: "proxy",
      title: "Restart the sensors on DC02 and WEB01 and see them report Active",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.proxyAllowsEdr && active(state, "DC02", "WEB01"),
    },
    {
      id: "onboard",
      title: "Onboard SQL-PRD02 and WEB02, and add onboarding to the server build image",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => active(state, "SQL-PRD02", "WEB02") && state.imageOnboarding,
    },
    {
      id: "tamper",
      title: "Turn tamper protection on everywhere it is off",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.hosts.filter((item) => !item.retired).every((item) => item.tamper),
    },
    {
      id: "retire",
      title: "Retire the decommissioned print server PRINT03 from the inventory",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => byName(state, "PRINT03")?.retired === true,
    },
    {
      id: "exception",
      title: "Record an owned, dated accepted risk with compensating controls for FS-OLD01",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => !!byName(state, "FS-OLD01")?.exception && !byName(state, "FS-OLD01")?.retired,
    },
    {
      id: "coverage",
      title: "Reach 90% coverage of the real server list with no unexplained gap left",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => coveragePercent(state) >= 90 && openGaps(state).length === 0,
    },
    {
      id: "exclusions",
      title: "Replace the broad exclusions with only the vendor-documented folder, with owner, reason, ticket and review date",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) =>
        state.exclusions.length === 1 &&
        state.exclusions.every((item) => !isBroadPath(item.path) && item.owner.trim() !== "" && item.reason.trim() !== "" && item.ticket.trim() !== "" && item.review !== "") &&
        state.exclusions[0].path.toLowerCase() === "d:\\backupagent\\cache",
    },
    {
      id: "response-order",
      title: `On ${SUSPECT_HOST}: isolate, list processes and connections, then collect and hash the file, with nothing deleted first`,
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => {
        const isolate = indexOf(state, "isolate");
        const processes = indexOf(state, "processes");
        const connections = indexOf(state, "connections");
        const getfile = indexOf(state, "getfile");
        const hash = indexOf(state, "hash");
        return isolate >= 0 && processes > isolate && connections > isolate && getfile > processes && getfile > connections && hash > getfile && !state.deletedEarly && byName(state, SUSPECT_HOST)?.isolated === true;
      },
    },
    {
      id: "note",
      title: "Write the evidence note: the file, its hash, that the host was isolated, and the commands run",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => {
        const text = state.evidenceNote.toLowerCase();
        return state.evidenceNote.trim().length >= 80 && text.includes("svc_update.exe") && text.includes(SUSPECT_HASH.slice(0, 8)) && text.includes("isolat") && /analyst|collected by|i /.test(text);
      },
    },
    {
      id: "roles",
      title: "Cut live response to one or two responders; everyone else is a viewer",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => {
        const responders = state.analysts.filter((analyst) => analyst.role === "responder").length;
        return responders >= 1 && responders <= 2;
      },
    },
    {
      id: "final-check",
      title: "Answer the three final-check questions",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: checksCorrect,
    },
  ],
  initial,
};
