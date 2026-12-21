import { evaluate } from "./firewall";
import { initialState } from "./project";
import { EXFIL_IP, HOST, HOST_IP, PATIENT_ZERO, PERSIST_PID, RANSOM_ASSETS, RANSOM_CONNECTIONS, RANSOM_EVENTS, RANSOM_PROBES, RANSOM_PROCESSES, RANSOM_RULES, SERVERS_REACHED, STOLEN_ACCOUNT } from "./scenarios/ransomware-fs01";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, pattern: RegExp) => term.field === field && term.op === "=" && pattern.test(term.value);
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));

export const briefTheTeamOnRansomware: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "malware-and-ransomware-defence",
  slug: "brief-the-team-on-ransomware",
  ticket: {
    id: "INC-4013",
    priority: "High",
    from: "Ben Alvarez - Security Team Lead",
    title: "Brief the Team on Ransomware",
    request: `A hospital's ransomware attack made the news. This afternoon our backup monitoring flagged deleted shadow copies on nfs-fs01. Trace how far this has got, stop it spreading before anything is encrypted, and tell the team which layer would have limited the damage.`,
    requirements: [
      "Find the machine where it started and how it got in",
      "Find the persistence the attacker left there",
      "Find which account moved to other servers, and how many",
      "Find where the data went and the shadow copy deletion",
      "Isolate the laptop and block the transfer without stopping staff, customers or backups",
      "Choose the layer that would have limited the damage most",
    ],
  },
  scenario: { host: HOST, hostIp: HOST_IP, events: RANSOM_EVENTS, alerts: [], packets: [], processes: RANSOM_PROCESSES, connections: RANSOM_CONNECTIONS, rules: RANSOM_RULES, probes: RANSOM_PROBES, assets: RANSOM_ASSETS },
  tabs: ["siem", "endpoint", "firewall", "findings"],
  siem: { label: "Search logs from every host and the network", placeholder: "source=windows_security event_id=4624 | stats count by host" },
  findingsForm: {
    intro: "Record what the logs show. Read the values from your searches.",
    zero: "Host name of the first machine that ran the malicious document",
    account: "Account used to log on to other servers from that machine",
    failures: "How many servers that account logged on to from that machine",
    ip: "Outside address the file server sent a large amount of data to",
    controlLegend: "Which layer would have limited the damage most?",
  },
  controls: [
    { id: "layers", label: "An offline or immutable backup copy that domain accounts cannot delete, a tested restore, and servers that refuse logons from workstations" },
    { id: "av-only", label: "Antivirus alone: it would have caught the document" },
    { id: "blame", label: "More awareness training, and disciplinary action for the user who clicked" },
    { id: "pay", label: "Keep money aside to pay the ransom" },
  ],
  tasks: [
    {
      id: "entry",
      title: "Find the first machine and how it got in",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.sources.includes("proxy")) && (state.findings.zero ?? "").trim().toLowerCase() === PATIENT_ZERO.toLowerCase(),
    },
    {
      id: "persistence",
      title: "Find the persistence the attacker left behind",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => found(state, (search) => search.terms.some((term) => has(term, "event_id", /^4698$/))) && state.selectedProc === PERSIST_PID,
    },
    {
      id: "lateral",
      title: "Find the account that moved to other servers, and how many",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) =>
        found(state, (search) => search.terms.some((term) => has(term, "event_id", /^4624$/)) && search.statsBy === "host") &&
        state.findings.account.trim().toLowerCase() === STOLEN_ACCOUNT &&
        state.findings.failures.trim() === String(SERVERS_REACHED),
    },
    {
      id: "theft",
      title: "Find where the data went",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.sources.includes("firewall") && search.statsBy === "dst_ip") && state.findings.ip.trim() === EXFIL_IP,
    },
    {
      id: "shadow",
      title: "Find the shadow copy deletion that comes just before encryption",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.terms.some((term) => has(term, "process", /^vssadmin/i)) && search.terms.some((term) => has(term, "user", /^svc-backup$/i))),
    },
    {
      id: "contain",
      title: "Isolate the laptop and block the transfer, without stopping staff, customers or backups",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => {
        const verdict = (id: string) => evaluate(state.rules, scenario.probes.find((probe) => probe.id === id)!).action;
        return ["laptop-dc", "laptop-c2", "exfil"].every((id) => verdict(id) === "deny") && ["staff-fs", "staff-web", "customer", "offsite"].every((id) => verdict(id) === "allow");
      },
    },
    {
      id: "layers",
      title: "Choose the layer that would have limited the damage most",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.findings.control === "layers",
    },
  ],
  initial: () => initialState("brief-the-team-on-ransomware", RANSOM_RULES),
};
