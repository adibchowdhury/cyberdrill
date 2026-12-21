import { evaluate } from "./firewall";
import { initialState } from "./project";
import { ALERT_ID, C2_IP, DLL_PID, EDR_ALERTS, EDR_ASSETS, EDR_CONNECTIONS, EDR_EVENTS, EDR_PROBES, EDR_PROCESSES, EDR_RULES, FINANCE_ALERT_ID, FINANCE_HOST, HOST, HOST_IP, OTHER_DEVICES, OTHER_HOST } from "./scenarios/edr-sal-lt-07";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, pattern: RegExp) => term.field === field && term.op === "=" && pattern.test(term.value);
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));

export const triageAnEndpointAlert: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "antivirus-and-endpoint-detection-and-response",
  slug: "triage-an-endpoint-alert",
  ticket: {
    id: "INC-4014",
    priority: "High",
    from: "SOC Queue (auto-generated), reviewed by Aisha Rahman",
    title: "Triage an Endpoint Alert",
    request: `The EDR has two alerts waiting. One is on a sales laptop (${HOST}), the other on a finance PC (${FINANCE_HOST}). Work the queue: read the process tree, decide each alert, contain the laptop if it is real, and check whether anyone else is affected.`,
    requirements: [
      "Read the process tree and find the process that made the new outside connection",
      "Read the command line in the logs, then close both alerts with the verdict the evidence supports",
      "Check which other devices have contacted the same outside address",
      "Isolate the laptop so it keeps its link to the EDR service, and stop the outside address being reached, without stopping other staff",
      "Choose the best tuning change for a noisy alert that turns out to be approved",
    ],
  },
  scenario: { host: HOST, hostIp: HOST_IP, events: EDR_EVENTS, alerts: EDR_ALERTS, packets: [], processes: EDR_PROCESSES, connections: EDR_CONNECTIONS, rules: EDR_RULES, probes: EDR_PROBES, assets: EDR_ASSETS },
  tabs: ["alerts", "endpoint", "siem", "firewall", "findings"],
  siem: { label: "Search endpoint, proxy and firewall logs", placeholder: "source=firewall dst_ip=203.0.113.23 | stats count by src_ip" },
  findingsForm: {
    intro: "Record what the logs show. Read the values from your searches and from the asset list on the Endpoint tab.",
    ip: "Outside address the first laptop connected to",
    failures: "How many other devices have already contacted that address",
    zero: "Host name of that other device",
    controlLegend: "The finance add-in alert fires 212 times in 30 days and is approved. What is the best tuning change?",
  },
  controls: [
    { id: "narrow", label: "Exclude only that signed add-in on the Finance group's devices, with an owner, an approver and a 90-day review" },
    { id: "profile", label: "Exclude the whole C:\\Users folder so the noise stops" },
    { id: "off", label: "Switch the rule off for every device" },
    { id: "ext", label: "Exclude every .xlam and .docm file everywhere" },
  ],
  tasks: [
    {
      id: "tree",
      title: "Find the process that made the new outside connection",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.viewed.includes("endpoint") && state.selectedProc === DLL_PID,
    },
    {
      id: "cmdline",
      title: "Read the encoded PowerShell command line in the logs",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => found(state, (search) => search.terms.some((term) => has(term, "process", /^powershell/i))),
    },
    {
      id: "verdict",
      title: "Escalate the laptop alert and record what you checked",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.verdicts[ALERT_ID]?.verdict === "escalate" && state.verdicts[ALERT_ID].note.trim().length >= 15,
    },
    {
      id: "benign",
      title: "Close the finance alert as a false positive",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.verdicts[FINANCE_ALERT_ID]?.verdict === "false-positive",
    },
    {
      id: "sweep",
      title: "Find which other devices have contacted the same outside address",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) =>
        found(state, (search) => search.sources.includes("firewall") && search.statsBy === "src_ip" && search.terms.some((term) => has(term, "dst_ip", new RegExp(`^${C2_IP.replace(/\./g, "\\.")}$`)))) &&
        state.findings.ip.trim() === C2_IP &&
        state.findings.failures.trim() === String(OTHER_DEVICES) &&
        (state.findings.zero ?? "").trim().toLowerCase() === OTHER_HOST.toLowerCase(),
    },
    {
      id: "contain",
      title: "Isolate the laptop but keep its EDR link, block the outside address, leave other staff working",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => {
        const verdict = (id: string) => evaluate(state.rules, scenario.probes.find((probe) => probe.id === id)!).action;
        return ["laptop-dc", "laptop-fs", "laptop-c2", "other-c2"].every((id) => verdict(id) === "deny") && ["laptop-edr", "staff-fs", "staff-web"].every((id) => verdict(id) === "allow");
      },
    },
    {
      id: "tuning",
      title: "Choose the best tuning change",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.findings.control === "narrow",
    },
  ],
  initial: () => ({ ...initialState("triage-an-endpoint-alert", EDR_RULES), tab: "alerts", viewed: ["alerts"] }),
};
