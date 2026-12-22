import { initialState } from "./project";
import { ADMIN_ALERT_ID, ALERT_ID, C2_IP, HOST, HOST_IP, MACRO_ALERTS, MACRO_ASSETS, MACRO_EVENTS, MACRO_PROCESSES, PS_PID, SECOND_HOST, SERVICE_NAME, TICKETS } from "./scenarios/macro-fin-lt-07";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && search.sources.includes("windows_security") && test(search));
const event = (search: SearchSummary, id: string) => search.terms.some((term) => has(term, "event_id", id));

export const traceTheProcessTreeFromAMacroAlert: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "windows-attack-telemetry-deep-dive",
  slug: "trace-the-process-tree-from-a-macro-alert",
  ticket: {
    id: "REQ-4062",
    priority: "High",
    from: "Dana Okafor - SOC Lead",
    title: "Trace the Process Tree from a Macro Alert",
    request: `The EDR flagged Word starting PowerShell on the finance laptop ${HOST}. Walk the process tree, then use the Windows logs to see what the attacker did next and where else they went. Do not touch the laptop yet: tell us what to check on other hosts first.`,
    requirements: [
      "Read the process tree on the laptop and find the link that does not belong",
      "Search process creation (4688) for the command lines and where the download came from",
      "Find the persistence the attacker left, the Kerberos tickets they requested and where they signed in next",
      "Find the service installed on the second workstation",
      "Close both alerts with the verdict the evidence supports and choose the first action",
    ],
  },
  scenario: { host: HOST, hostIp: HOST_IP, events: MACRO_EVENTS, alerts: MACRO_ALERTS, packets: [], processes: MACRO_PROCESSES, connections: [], rules: [], probes: [], assets: MACRO_ASSETS },
  tabs: ["alerts", "endpoint", "siem", "findings"],
  siem: { label: "Search Windows security and system events", placeholder: "source=windows_security event_id=4688 host=FIN-LT-07 | table time,parent,process,user" },
  findingsForm: {
    intro: "Record what the telemetry shows. Read each value from your own searches and the asset list.",
    ip: "Outside address the download came from",
    failures: "Service tickets m.lopez requested with RC4 (0x17)",
    zero: "Workstation reached with a remote desktop (type 10) logon",
    account: "Name of the service installed on that workstation",
    controlLegend: "Before anyone touches the laptop, what is the first action?",
  },
  controls: [
    { id: "scope", label: "Record the process tree and events as evidence, then search every host for the account and the source laptop before containing it" },
    { id: "wipe", label: `Wipe ${HOST} straight away so that nothing can spread` },
    { id: "close", label: "Close the alert, because every event uses the user's own account" },
    { id: "ban", label: "Block PowerShell for every user in the company" },
  ],
  tasks: [
    {
      id: "tree",
      title: "Find the PowerShell that Word started on the Endpoint tab",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.viewed.includes("endpoint") && state.selectedProc === PS_PID,
    },
    {
      id: "lineage",
      title: "Search process creation (4688) on the laptop and read the command lines",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => found(state, (search) => event(search, "4688") && search.terms.some((term) => has(term, "host", HOST) || has(term, "user", "m.lopez"))),
    },
    {
      id: "download",
      title: "Record the outside address certutil downloaded the program from",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => found(state, (search) => event(search, "4688") && search.terms.some((term) => has(term, "process", "certutil.exe"))) && state.findings.ip.trim() === C2_IP,
    },
    {
      id: "persistence",
      title: "Find the scheduled task (4698) that runs the program at logon",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => event(search, "4698")),
    },
    {
      id: "kerberos",
      title: "Count the weak-encryption service tickets the account requested",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) =>
        found(state, (search) => event(search, "4769") && search.terms.some((term) => has(term, "encryption", "0x17")) && search.statsBy === "user") && state.findings.failures.trim() === String(TICKETS),
    },
    {
      id: "lateral",
      title: "Find where the account signed in from the laptop, then the service installed there",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) =>
        found(state, (search) => event(search, "4624") && search.terms.some((term) => has(term, "src_ip", HOST_IP))) &&
        found(state, (search) => event(search, "7045")) &&
        (state.findings.zero ?? "").trim().toLowerCase() === SECOND_HOST.toLowerCase() &&
        state.findings.account.trim().toLowerCase() === SERVICE_NAME.toLowerCase(),
    },
    {
      id: "verdicts",
      title: "Escalate the Word alert with notes and close the certificate-store alert as a false positive",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.verdicts[ALERT_ID]?.verdict === "escalate" && state.verdicts[ALERT_ID].note.trim().length >= 15 && state.verdicts[ADMIN_ALERT_ID]?.verdict === "false-positive",
    },
    {
      id: "action",
      title: "Choose the first action",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => state.findings.control === "scope",
    },
  ],
  initial: () => ({ ...initialState("trace-the-process-tree-from-a-macro-alert", []), tab: "alerts", viewed: ["alerts"] }),
};
