import { initialState } from "./project";
import { COVERAGE_ASSETS, COVERAGE_EVENTS, MISSED_PARENT } from "./scenarios/coverage-replay";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const ran = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && test(search));
const rated = (state: SocState, id: string, answer: string) => (state.choices ?? {})[id] === answer;

const RATINGS = [
  { id: "none", label: "None: the rule cannot fire" },
  { id: "untested", label: "Untested: a rule exists but has never been shown to work" },
  { id: "partial", label: "Partial: it catches some ways of doing it and misses others" },
  { id: "good", label: "Good: proven by a recent test" },
];
const GAPS = [
  { id: "spray", label: "T1110.003 Password Spraying: test and tune R2" },
  { id: "task", label: "T1053.005 Scheduled Task: turn on Security 4698 auditing, then write a rule" },
  { id: "ps", label: "T1059.001 PowerShell: script block logging on workstations, and a rule for non-Office parents" },
  { id: "lsass", label: "T1003.001 LSASS Memory: change and test the Sysmon configuration on every host" },
  { id: "firmware", label: "A technique no report about our sector mentions, needing specialist vendor tooling" },
];
const PRIORITY_IDS = ["first", "second", "third"];

export const measureOurDetectionCoverage: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "mitre-attandck-for-defenders",
  slug: "measure-our-detection-coverage",
  ticket: {
    id: "REQ-4034",
    priority: "Normal",
    from: "Priya Nair - Chief Operating Officer, Northwind Dental Group",
    title: "Measure Our Detection Coverage",
    request:
      "The board asked whether we would notice an attack tomorrow. The vendor says we are fully covered and the dashboard is green. Use the lab replay (the safe tests our team ran on lab machines) and the asset notes (our rule inventory, what we collect and the threat report) to rate each technique honestly, then pick the three gaps to close first.",
    requirements: [
      "Check in the SIEM which data we collect: logons, process creation, scheduled tasks and process access",
      "Find the PowerShell start in the replay that no rule alerted on",
      "Rate T1110.003, T1059.001, T1053.005 and T1003.001 from the evidence",
      "Choose the three gaps to close first",
      "Choose how to present the map to the board and the insurer",
    ],
  },
  scenario: { host: "SIEM lab replay", hostIp: "10.20.1.5", events: COVERAGE_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: COVERAGE_ASSETS },
  tabs: ["siem", "findings"],
  siem: { label: "Search the lab replay and what we collect", placeholder: "source=windows_security event_id=4688 process=*powershell.exe | table time,host,parent,user" },
  findingsForm: {
    intro: "Rate each technique from your own searches and the asset notes, not from the vendor's dashboard.",
    account: "Parent program of the PowerShell start that no rule alerted on",
    choices: [
      { id: "r-spray", label: "T1110.003 Password Spraying (rule R2)", options: RATINGS },
      { id: "r-lsass", label: "T1003.001 LSASS Memory (rule R4)", options: RATINGS },
      { id: "r-task", label: "T1053.005 Scheduled Task", options: RATINGS },
      { id: "r-ps", label: "T1059.001 PowerShell (rule R3)", options: RATINGS },
      { id: "first", label: "Gap to close first", options: GAPS },
      { id: "second", label: "Gap to close second", options: GAPS },
      { id: "third", label: "Gap to close third", options: GAPS },
    ],
    controlLegend: "How do you present the map?",
  },
  controls: [
    { id: "evidence", label: "Each rating traces to a rule and a test date, the ATT&CK version is on the map, the detailed layer stays inside the company and the insurer gets a summary" },
    { id: "green", label: "Report that we are fully covered, as the vendor's dashboard says" },
    { id: "public", label: "Send the detailed layer to the insurer with a public file-sharing link" },
    { id: "once", label: "Make the map once and file it, because the matrix does not change" },
  ],
  tasks: [
    {
      id: "data",
      title: "Check which data we collect: logons are there, scheduled task creation (4698) and process access (event 10) are not",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) =>
        ran(state, (s) => s.matched > 0 && s.terms.some((t) => has(t, "event_id", "4625"))) &&
        ran(state, (s) => s.matched === 0 && s.terms.some((t) => has(t, "event_id", "4698"))) &&
        ran(state, (s) => s.matched === 0 && s.terms.some((t) => has(t, "event_id", "10"))),
    },
    {
      id: "missed",
      title: "Find the PowerShell start no rule alerted on",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => {
        const said = (state.findings.account ?? "").trim().toLowerCase();
        return ran(state, (s) => s.matched > 0 && s.terms.some((t) => t.field === "event_id" && has(t, "event_id", "4688"))) && (said === MISSED_PARENT || said.endsWith(`\\${MISSED_PARENT}`));
      },
    },
    {
      id: "ratings",
      title: "Rate the four techniques honestly",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => rated(state, "r-spray", "untested") && rated(state, "r-lsass", "none") && rated(state, "r-task", "none") && rated(state, "r-ps", "partial"),
    },
    {
      id: "gaps",
      title: "Choose the three gaps to close first",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const picks = PRIORITY_IDS.map((id) => (state.choices ?? {})[id]);
        return new Set(picks).size === 3 && ["spray", "task", "ps"].every((id) => picks.includes(id));
      },
    },
    { id: "present", title: "Choose how to present the map", lesson: 4, lessonSlug: "lesson-4", check: (state) => state.findings.control === "evidence" },
  ],
  initial: () => ({ ...initialState("measure-our-detection-coverage", []), tab: "siem", viewed: ["siem"] }),
};
