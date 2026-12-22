import { initialState } from "./project";
import { ATTACKER_FAILURES, ATTACKER_IP, COMPROMISED_ACCOUNT, LOGON_ASSETS, LOGON_EVENTS, RDP_LOGON_TYPE } from "./scenarios/failed-logons";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const said = (value: string | undefined, expected: string) => (value ?? "").trim().toLowerCase() === expected.toLowerCase();

export const investigateFailedLogons: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "windows-security-logs",
  slug: "investigate-failed-logons",
  ticket: {
    id: "INC-4029",
    priority: "Normal",
    from: "Sam Okafor - Service Desk",
    title: "Investigate Failed Logons",
    request:
      "Overnight the monitoring dashboard showed a burst of failed logons on the file server NFS-FS01, which is reachable from the internet for remote administration. Search its Security log and tell me which address the failures came from, how many there were, whether anyone got in, and how.",
    requirements: [
      "Count the failed logons (Security 4625) by source address and find the outside address.",
      "Count that address's failed logons.",
      "Find the account that signed in from that address (Security 4624).",
      "Find the logon type of the remote desktop sign-in, and say what to do now.",
    ],
  },
  scenario: { host: "NFS-FS01", hostIp: "10.20.30.20", events: LOGON_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: LOGON_ASSETS },
  tabs: ["siem", "findings"],
  siem: { label: "Search the NFS-FS01 Security log", placeholder: "source=windows_security event_id=4625 | stats count by src_ip | sort -count" },
  findingsForm: {
    intro: "Write each answer from your own search results. Addresses, names and numbers must match what the log shows.",
    ip: "Source address of the failed logons (the outside one)",
    failures: "Number of failed logons from that address",
    account: "Account that then signed in successfully from that address",
    zero: "Logon type number of its remote desktop sign-in",
    controlLegend: "What is the right next step?",
  },
  controls: [
    { id: "contain", label: "Treat it as a compromise: disable the account and block the address, reset the credential, then review what the account did after 03:12 and take the server off the internet" },
    { id: "ignore", label: "Do nothing: failed logons are normal and the account signed in only once" },
    { id: "clear", label: "Clear the Security log so the failed logons stop showing on the dashboard" },
    { id: "lockout", label: "Tell the users to change their password at their next sign-in and close the ticket" },
  ],
  tasks: [
    {
      id: "failed",
      title: "Count failed logons (4625) by source address, worst first",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.sources.includes("windows_security") && search.terms.some((term) => has(term, "event_id", "4625")) && search.statsBy === "src_ip") && said(state.findings.ip, ATTACKER_IP),
    },
    {
      id: "count",
      title: "Count the failed logons from that address",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.terms.some((term) => has(term, "event_id", "4625")) && search.terms.some((term) => has(term, "src_ip", ATTACKER_IP))) && said(state.findings.failures, String(ATTACKER_FAILURES)),
    },
    {
      id: "success",
      title: "Find the successful logons (4624) from that address",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.terms.some((term) => has(term, "event_id", "4624")) && search.terms.some((term) => has(term, "src_ip", ATTACKER_IP))) && said(state.findings.account, COMPROMISED_ACCOUNT),
    },
    {
      id: "type",
      title: "Read the logon type of the remote desktop sign-in",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => found(state, (search) => search.terms.some((term) => has(term, "event_id", "4624")) && (search.terms.some((term) => has(term, "src_ip", ATTACKER_IP)) || search.statsBy === "logon_type")) && said(state.findings.zero, RDP_LOGON_TYPE),
    },
    { id: "next", title: "Choose the right next step", lesson: 5, lessonSlug: "lesson-5", check: (state) => state.findings.control === "contain" },
  ],
  initial: () => ({ ...initialState("investigate-failed-logons", []), tab: "siem", viewed: ["siem"] }),
};
