import { initialState } from "./project";
import { BULK_EXPORT_USER, HR_ASSETS, HR_EVENTS, TOP_FAILED_USER, UNPARSED } from "./scenarios/hr-onboarding";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const said = (value: string | undefined, expected: string) => (value ?? "").trim().toLowerCase() === expected.toLowerCase();

export const onboardALogSourceToTheSiem: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "siem-fundamentals",
  slug: "onboard-a-log-source-to-the-siem",
  ticket: {
    id: "REQ-4031",
    priority: "Normal",
    from: "Ben Alvarez - Security Team Lead",
    title: "Onboard a Log Source to the SIEM",
    request:
      "The HR application (hr-app01) now sends its audit log to the SIEM as source hr_app. Before we call the onboarding done, prove the logs are usable: check they arrive and parse, then build the two searches behind our first dashboard panels - repeated failed logons and bulk exports - and confirm how the feed should be collected.",
    requirements: [
      "Confirm the events arrive, and find how many did not parse (the vendor updated the application at 14:00).",
      "Failed logons by user: who has the most?",
      "Exports by user: who exported far more records than anyone?",
      "Choose the collection method.",
    ],
  },
  scenario: { host: "nfs-siem01", hostIp: "10.20.30.200", events: HR_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: HR_ASSETS },
  tabs: ["siem", "findings"],
  siem: { label: "Search the new hr_app source", placeholder: "source=hr_app | stats count by outcome" },
  findingsForm: {
    intro: "Write each answer from your own search results.",
    failures: "Events whose outcome field did not parse (the (none) row)",
    account: "User with the most failed logons",
    zero: "User with the bulk export",
    controlLegend: "How should hr-app01's audit log be collected?",
  },
  controls: [
    { id: "agent", label: "A forwarder agent on hr-app01 reading audit.log and sending to the collector over TLS, with a health alert if it goes silent" },
    { id: "email", label: "Have the HR team email the log file to the security team each week" },
    { id: "share", label: "Share the log directory with write access for everyone so the SIEM can pick it up" },
    { id: "plain", label: "Send each line in clear text over UDP and skip any health monitoring" },
  ],
  tasks: [
    {
      id: "arrive",
      title: "Search the hr_app source and check the events arrive",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => found(state, (search) => search.sources.includes("hr_app")),
    },
    {
      id: "parse",
      title: "Count events by outcome and find the ones that did not parse",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => found(state, (search) => search.sources.includes("hr_app") && search.statsBy === "outcome") && said(state.findings.failures, String(UNPARSED)),
    },
    {
      id: "failed",
      title: "Build the failed-logon panel: failures by user",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.sources.includes("hr_app") && search.terms.some((term) => has(term, "action", "logon")) && search.terms.some((term) => has(term, "outcome", "failure")) && search.statsBy === "user") && said(state.findings.account, TOP_FAILED_USER),
    },
    {
      id: "export",
      title: "Build the export panel: exports by user",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.sources.includes("hr_app") && search.terms.some((term) => has(term, "action", "export"))) && said(state.findings.zero, BULK_EXPORT_USER),
    },
    { id: "method", title: "Choose the collection method", lesson: 2, lessonSlug: "lesson-2", check: (state) => state.findings.control === "agent" },
  ],
  initial: () => ({ ...initialState("onboard-a-log-source-to-the-siem", []), tab: "siem", viewed: ["siem"] }),
};
