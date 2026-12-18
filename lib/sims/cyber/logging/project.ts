import { AUDIT_SUBCATEGORIES, CATEGORIES, DEFAULT_LOG_BYTES, EXCLUSION_CHOICES, LINUX_RULES, ONE_GB, SYSMON_EVENTS } from "./scenario";
import { LOGGING_STATE_VERSION } from "./types";
import type { LoggingProject, LoggingState } from "./types";

function initial(): LoggingState {
  return {
    version: LOGGING_STATE_VERSION,
    project: "turn-on-useful-endpoint-logs",
    tool: "events",
    viewed: ["events"],
    categories: [],
    audit: Object.fromEntries(AUDIT_SUBCATEGORIES.map((item) => [item.id, item.current])),
    cmdLine: false,
    securityLogBytes: DEFAULT_LOG_BYTES,
    sysmonInstalled: false,
    sysmon: Object.fromEntries(SYSMON_EVENTS.map((item) => [item.id, "off"])),
    sysmonExclusion: "none",
    rules: Object.fromEntries(LINUX_RULES.map((item) => [item.id, "off"])),
    linuxPersistence: "",
    journal: "volatile",
    windowsForward: "none",
    syslog: "",
    collectorAdmin: "shared",
    silenceAlert: false,
    ntp: false,
    tests: {},
    note: "",
    completedAt: null,
  };
}

export const turnOnUsefulEndpointLogs: LoggingProject = {
  kind: "logging",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "endpoint-logging-with-sysmon-and-auditd",
  slug: "turn-on-useful-endpoint-logs",
  ticket: {
    id: "CHG-4018",
    priority: "Normal",
    from: "Ben Alvarez - Security Team Lead",
    title: "Turn On Useful Endpoint Logs",
    request: "Last incident we had no process or logon logs. Enable the right logging on a Windows and a Linux host, and make sure the logs reach the central collector.",
    requirements: ["Enable Windows audit policy and Sysmon", "Enable auditd rules on Linux", "Confirm logs reach the central collector"],
  },
  tasks: [
    {
      id: "events",
      title: "Choose the events to capture",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => CATEGORIES.every((item) => state.categories.includes(item.id) === item.needed) && state.ntp,
    },
    {
      id: "windows",
      title: "Enable Windows audit policy",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => AUDIT_SUBCATEGORIES.every((item) => item.accept.includes(state.audit[item.id])) && state.cmdLine && state.securityLogBytes >= ONE_GB,
    },
    {
      id: "sysmon",
      title: "Install Sysmon with a config",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.sysmonInstalled && SYSMON_EVENTS.every((item) => item.accept.includes(state.sysmon[item.id])) && EXCLUSION_CHOICES.find((item) => item.value === state.sysmonExclusion)?.ok === true,
    },
    {
      id: "auditd",
      title: "Add auditd rules",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => LINUX_RULES.every((item) => (state.rules[item.id] === "on") === item.good) && state.linuxPersistence === "rules-d" && state.journal === "persistent",
    },
    {
      id: "forward",
      title: "Forward logs",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) =>
        (state.windowsForward === "agent" || state.windowsForward === "wef") &&
        (state.syslog === "tcp" || state.syslog === "tls") &&
        state.collectorAdmin === "separate" &&
        state.silenceAlert &&
        state.tests.windows === "arrived" &&
        state.tests.linux === "arrived",
    },
    {
      id: "report",
      title: "Write the logging summary",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const note = state.note.toLowerCase();
        return state.note.trim().length >= 120 && note.includes("4624") && note.includes("4688") && note.includes("sysmon") && note.includes("auditd") && /forward|collector/.test(note);
      },
    },
  ],
  initial,
};
