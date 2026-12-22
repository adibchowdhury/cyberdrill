import { initialState } from "./project";
import { ALERT_CDN, ALERT_HIT, ALERT_SHARED, HIT_HOST, REPORT_AGENT, REPORT_ALERTS, REPORT_ASSETS, REPORT_DOMAIN, REPORT_EVENTS, REPORT_IP, SHARED_HOST } from "./scenarios/threat-report";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const said = (value: string | undefined, expected: string) => (value ?? "").trim().toLowerCase() === expected.toLowerCase();

export const useAThreatReport: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "threat-intelligence",
  slug: "use-a-threat-report",
  ticket: {
    id: "REQ-4033",
    priority: "Normal",
    from: "Aisha Rahman - Operations Director",
    title: "Use a Threat Report",
    request: `A vendor report (REP-2026-114, TLP:AMBER) describes an invoice-themed campaign aimed at regional distributors like us. Its indicators: address ${REPORT_IP} (shared cloud hosting), domain ${REPORT_DOMAIN}, User-Agent ${REPORT_AGENT} with path /api/v2/ping, and a script started by an Office document. Tell us whether it affects us. Search our logs for each indicator, treat every match as a lead and not a verdict, and work the three alerts the free feed raised.`,
    requirements: [
      "Search the firewall logs for the reported address and see who connected",
      "Check the other indicators: the domain in DNS and the User-Agent in the proxy logs",
      "Search for the behaviour (a script started by an Office document), which outlasts any address",
      "Close each alert with the verdict the combined evidence supports",
      "Record which host is confirmed, which only shares the address, and the first action on the report",
    ],
  },
  scenario: { host: "nfs-siem01", hostIp: "10.20.30.200", events: REPORT_EVENTS, alerts: REPORT_ALERTS, packets: [], processes: [], connections: [], rules: [], probes: [], assets: REPORT_ASSETS },
  tabs: ["alerts", "siem", "findings"],
  siem: { label: "Search firewall, proxy, DNS and Windows logs", placeholder: `source=firewall dst_ip=${REPORT_IP} | stats count by src_ip` },
  findingsForm: {
    intro: "Record what the indicators show. Read each value from your own searches.",
    zero: "Host that matches the domain, the User-Agent and the address",
    account: "Host that only reached the same address, with nothing else in common",
    controlLegend: `The report is marked TLP:AMBER. Aisha wants to forward it to the trade association's public newsletter. What do you do?`,
  },
  controls: [
    { id: "ask", label: "Do not forward it publicly. TLP:AMBER limits it to our organisation and clients who need it, so ask the vendor first and remove internal names from anything that leaves" },
    { id: "forward", label: "Forward it, because the indicators are only addresses" },
    { id: "relabel", label: "Forward it after changing the label to TLP:CLEAR" },
    { id: "stix", label: "Forward it, because STIX is an open standard" },
  ],
  tasks: [
    {
      id: "address",
      title: "Find who connected to the reported address",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.sources.includes("firewall") && search.statsBy === "src_ip" && search.terms.some((term) => has(term, "dst_ip", REPORT_IP))),
    },
    {
      id: "domain",
      title: "Check who looked up the reported domain",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.sources.includes("dns") && search.terms.some((term) => has(term, "query", REPORT_DOMAIN))),
    },
    {
      id: "artefact",
      title: "Search the proxy logs for the reported User-Agent",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => found(state, (search) => search.sources.includes("proxy") && search.terms.some((term) => has(term, "user_agent", REPORT_AGENT))),
    },
    {
      id: "behaviour",
      title: "Hunt for the behaviour: a script interpreter started by an Office document",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) =>
        found(state, (search) => search.sources.includes("windows_security") && search.terms.some((term) => has(term, "parent", "WINWORD.EXE")) && search.terms.some((term) => has(term, "process", "powershell.exe"))),
    },
    {
      id: "verdicts",
      title: "Escalate the confirmed host with notes, and close the shared-hosting and CDN matches as false positives",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) =>
        state.verdicts[ALERT_HIT]?.verdict === "escalate" && state.verdicts[ALERT_HIT].note.trim().length >= 15 && state.verdicts[ALERT_SHARED]?.verdict === "false-positive" && state.verdicts[ALERT_CDN]?.verdict === "false-positive",
    },
    {
      id: "hosts",
      title: "Record the confirmed host and the host that only shares the address",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => said(state.findings.zero, HIT_HOST) && said(state.findings.account, SHARED_HOST),
    },
    {
      id: "sharing",
      title: "Choose what to do about sharing the report",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => state.findings.control === "ask",
    },
  ],
  initial: () => ({ ...initialState("use-a-threat-report", []), tab: "alerts", viewed: ["alerts"] }),
};
