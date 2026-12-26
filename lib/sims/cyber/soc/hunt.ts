import { initialState } from "./project";
import { HUNT_ASSETS, HUNT_EVENTS, OWNED_TASK, SUSPECT_ACCOUNT, SUSPECT_HOST, SUSPECT_TASK } from "./scenarios/hunt-tasks";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const said = (value: string | undefined, expected: string) => (value ?? "").trim().toLowerCase() === expected.toLowerCase();
const picked = (state: SocState, id: string, answer: string) => (state.choices ?? {})[id] === answer;

const VERDICTS = [
  { id: "expected", label: "Expected: matches the baseline" },
  { id: "suspicious", label: "Unexplained and suspicious: escalate, do not delete" },
  { id: "explained", label: "Explained: the owner confirmed it" },
  { id: "delete", label: "Delete the task now to stop it" },
];
const EMPTY = [
  { id: "nothing", label: "Nothing: the audit policy is off, so there is no record to search" },
  { id: "clean", label: "That the server has no new scheduled tasks" },
  { id: "safe", label: "That the server is safe, so it can be left out of the report" },
];

export const runASmallThreatHunt: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "threat-hunting-basics",
  slug: "run-a-small-threat-hunt",
  ticket: {
    id: "REQ-4036",
    priority: "Normal",
    from: "Ben Alvarez - Security Team Lead",
    title: "Run a Small Threat Hunt",
    request:
      "Vendor report REP-2026-120 says attackers are abusing scheduled tasks to keep access. Hunt for that on our Windows servers in the SIEM, time boxed to one day, and write down what you find. Your hypothesis: if an attacker wants to keep access to a server, we would see a new scheduled task created by an ordinary account that starts a program from a user-writable folder or an encoded command (Security 4698 and process creation). Count the tasks, check the rare ones, and tell me what you covered even where you found nothing.",
    requirements: [
      "Stack the new scheduled tasks by name (Security 4698) to see the common ones and the rare ones",
      "Check the rare tasks: who created them, on which host, and what each runs",
      "Follow the suspect task's process activity on its host (Security 4688)",
      "Give each lead a verdict and note what an empty result would mean on a server that does not log 4698",
      "Choose what happens to the finding and to the hunt record",
    ],
  },
  scenario: { host: "SIEM hunt", hostIp: "10.20.1.5", events: HUNT_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: HUNT_ASSETS },
  tabs: ["siem", "findings"],
  siem: { label: "Hunt through scheduled task and process creation events", placeholder: "source=windows_security event_id=4698 | stats count by task | sort -count" },
  findingsForm: {
    intro: "Record what your searches show. A rare task is a lead to check, not a verdict.",
    account: "Account that created the unexplained task",
    zero: "Host the unexplained task was created on",
    ip: "Last program the task's PowerShell started on that host (file name)",
    choices: [
      { id: "v-backup", label: "Verdict: BackupNightly (created on many hosts by the backup account)", options: VERDICTS },
      { id: "v-onedrive", label: `Verdict: ${SUSPECT_TASK}`, options: VERDICTS },
      { id: "v-cleanup", label: `Verdict: ${OWNED_TASK} (the owner replied)`, options: VERDICTS },
      { id: "gap", label: "What does an empty 4698 search on one of the 40 servers with the audit policy off prove?", options: EMPTY },
    ],
    controlLegend: "What happens next?",
  },
  controls: [
    { id: "escalate", label: "Hand the unexplained task and these notes to incident response without deleting anything, write the hunt record including the 40-server gap, ticket the audit policy, and turn the precise search into a detection with an allow-list" },
    { id: "delete", label: "Delete the unexplained task now, then close the hunt" },
    { id: "nothing", label: "Close the hunt: one odd task out of 80 servers is normal noise" },
    { id: "report", label: "Report the hunt as covering all 120 servers, because that was the scope" },
  ],
  tasks: [
    {
      id: "stack",
      title: "Stack new scheduled tasks (4698) by name",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (s) => s.terms.some((t) => has(t, "event_id", "4698")) && s.statsBy === "task"),
    },
    {
      id: "suspect",
      title: "Find who created the rare task and where",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (s) => s.terms.some((t) => has(t, "event_id", "4698")) && s.terms.some((t) => has(t, "task", SUSPECT_TASK))) && said(state.findings.account, SUSPECT_ACCOUNT) && said(state.findings.zero, SUSPECT_HOST),
    },
    {
      id: "activity",
      title: "Follow the PowerShell the task started on that host (4688)",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (s) => s.terms.some((t) => has(t, "event_id", "4688")) && s.terms.some((t) => has(t, "host", SUSPECT_HOST))) && ["net.exe", "net"].includes((state.findings.ip ?? "").trim().toLowerCase()),
    },
    {
      id: "owned",
      title: "Check the other rare task and give every lead its verdict",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (s) => s.terms.some((t) => has(t, "task", OWNED_TASK))) && picked(state, "v-backup", "expected") && picked(state, "v-onedrive", "suspicious") && picked(state, "v-cleanup", "explained"),
    },
    { id: "gap", title: "Say what an empty result means where 4698 is not logged", lesson: 3, lessonSlug: "lesson-3", check: (state) => picked(state, "gap", "nothing") },
    { id: "next", title: "Choose what happens next", lesson: 5, lessonSlug: "lesson-5", check: (state) => state.findings.control === "escalate" },
  ],
  initial: () => ({ ...initialState("run-a-small-threat-hunt", []), tab: "siem", viewed: ["siem"] }),
};
