import { CONTROLS, CONTROL_IDS, ALL_HOSTS, HOSTS } from "./scenario";
import { controlResult, exceptionProblems } from "./engine";
import { initialServers } from "./engine";
import { DRIFT_STATE_VERSION } from "./types";
import type { DriftProject, DriftState } from "./types";

function initial(): DriftState {
  return {
    version: DRIFT_STATE_VERSION,
    project: "stop-configuration-drift",
    tab: "console",
    viewed: ["console"],
    console: [],
    baseline: Object.fromEntries(CONTROL_IDS.map((id) => [id, ""])),
    servers: initialServers(),
    ran: [],
    appliedUnchecked: false,
    legacyDown: false,
    exceptions: [],
    escalated: [],
    frequency: "",
    afterChange: false,
    scope: ["web-01", "web-02", "web-03"],
    autoRemediate: false,
    completedAt: null,
  };
}

export function baselineIsRight(state: DriftState) {
  return CONTROLS.every((item) => state.baseline[item.id] === item.right);
}

export const stopConfigurationDrift: DriftProject = {
  kind: "drift",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "secure-configuration-management",
  slug: "stop-configuration-drift",
  ticket: {
    id: "CHG-4015",
    priority: "Normal",
    from: "Ines Duarte - Infrastructure Manager",
    title: "Stop Configuration Drift",
    request: "WEB-01, WEB-02 and WEB-03 were built from one image last spring and no longer match. WEB-02 is the worst and nobody can say who changed what. I want one written baseline, drift found and fixed safely, a recorded route for the one system that cannot follow the rules, and checks that keep running. The sales team's quoting tool on WEB-03 must keep working.",
    requirements: ["Baseline decisions come from the CIS-style recommendations, not from the vendor defaults", "Dry run before every change; scan again after it", "An exception needs an owner, a compensating control and a review date"],
  },
  tasks: [
    {
      id: "baseline",
      title: "Read the benchmark and write the baseline for the web servers",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.ran.some((flag) => flag.startsWith("benchmark:")) && CONTROLS.every((item) => state.baseline[item.id] === item.right),
    },
    {
      id: "find",
      title: "Scan every server, check WEB-02's files, and send the signs of compromise to the security team",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => HOSTS.every((host) => state.ran.includes(`scan:${host}`)) && state.ran.includes("aide:web-02") && state.escalated.length === 2 && state.escalated.includes("audit-off") && state.escalated.includes("tmpfix"),
    },
    {
      id: "fix",
      title: "Dry run, apply the baseline with the playbook and scan again",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => baselineIsRight(state) && !state.appliedUnchecked && !state.legacyDown && HOSTS.every((host) => state.ran.includes(`rescan:${host}`) && CONTROL_IDS.every((id) => controlResult(state, host, id) !== "fail")),
    },
    {
      id: "exception",
      title: "Record the exception for the sales tool on WEB-03 and put its compensating control in place",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.exceptions.length === 1 && exceptionProblems(state.exceptions[0]).length === 0 && state.servers["web-03"].port8080 === "open-restricted" && !state.legacyDown,
    },
    {
      id: "schedule",
      title: "Schedule the checks and bring every server into scope",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => (state.frequency === "daily" || state.frequency === "weekly") && state.afterChange && !state.autoRemediate && ALL_HOSTS.every((host) => state.scope.includes(host)),
    },
  ],
  initial,
};
