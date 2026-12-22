import { initialState } from "./project";
import { ALERT_ID, BEACON_COUNT, BEACON_IP, BEACON_NAME, LAPTOP_IP, UPDATER_ALERT_ID, ZEEK_ALERTS, ZEEK_ASSETS, ZEEK_EVENTS, ZEEK_PROBES } from "./scenarios/zeek-beacon";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const onPair = (search: SearchSummary) => search.terms.some((term) => has(term, "src_ip", LAPTOP_IP)) && search.terms.some((term) => has(term, "dst_ip", BEACON_IP));

export const findTheBeaconInTheZeekLogs: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "network-defence",
  module: "network-security-monitoring-with-zeek-and-suricata",
  slug: "find-the-beacon-in-the-zeek-logs",
  ticket: {
    id: "REQ-4072",
    priority: "High",
    from: "Dana Whitfield - SOC Team Lead",
    title: "Find the Beacon in the Zeek Logs",
    request: `Suricata raised a low-severity alert about a rare TLS fingerprint on the finance laptop ${LAPTOP_IP}. Use yesterday's Zeek logs to decide whether it is beaconing. Work the two alerts in the queue, record the evidence, and tell us the first action. Please do not block anything until we agree a plan.`,
    requirements: [
      "Pull the laptop's connections from conn.log and see where they go",
      "Measure the rhythm of the connections to the suspicious address",
      "Read ssl.log for the server name and compare the TLS fingerprint with the rest of the office",
      "Close both alerts with the verdict the evidence supports",
      "Record the evidence and choose the first action",
    ],
  },
  scenario: { host: "nfs-zeek01", hostIp: "10.20.30.250", events: ZEEK_EVENTS, alerts: ZEEK_ALERTS, packets: [], processes: [], connections: [], rules: [], probes: ZEEK_PROBES, assets: ZEEK_ASSETS },
  tabs: ["alerts", "siem", "findings"],
  siem: { label: "Search Zeek conn, ssl and dns logs", placeholder: `source=zeek_conn src_ip=${LAPTOP_IP} | stats count by dst_ip` },
  findingsForm: {
    intro: "Record the evidence for the case note. Read each value from your own searches and the asset list.",
    zero: "Internal host address that is beaconing",
    ip: "Outside address it connects to",
    account: "Server name (SNI) in ssl.log",
    failures: "Connections to that address in the 24 hours",
    controlLegend: "What is the first action?",
  },
  controls: [
    { id: "escalate", label: "Escalate with the evidence, collect more (the endpoint process, a longer window) and agree the containment plan before blocking" },
    { id: "block", label: `Block ${BEACON_IP} at the firewall now` },
    { id: "close", label: "Close the alert, because the traffic is encrypted and no content was seen" },
    { id: "allow", label: "Add the destination to the allow list so the alert stops" },
  ],
  tasks: [
    {
      id: "pair",
      title: "Pull the laptop's connections from conn.log",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => found(state, (search) => search.sources.includes("zeek_conn") && search.terms.some((term) => has(term, "src_ip", LAPTOP_IP))),
    },
    {
      id: "destinations",
      title: "Count the laptop's connections by destination",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => found(state, (search) => search.sources.includes("zeek_conn") && search.statsBy === "dst_ip" && search.terms.some((term) => has(term, "src_ip", LAPTOP_IP))),
    },
    {
      id: "rhythm",
      title: "Measure the gaps between connections to the suspicious address",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => found(state, (search) => search.sources.includes("zeek_conn") && search.statsBy === "gap" && onPair(search)),
    },
    {
      id: "tls",
      title: "Read the server name and fingerprint in ssl.log",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.sources.includes("zeek_ssl") && onPair(search)),
    },
    {
      id: "baseline",
      title: "Compare the fingerprint with how many hosts share each one",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => found(state, (search) => search.sources.includes("zeek_ssl") && search.statsBy === "ja4" && /\|\s*dedup\s+src_ip\b/i.test(search.query)),
    },
    {
      id: "verdicts",
      title: "Escalate the fingerprint alert with notes, and close the update check as a false positive",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.verdicts[ALERT_ID]?.verdict === "escalate" && state.verdicts[ALERT_ID].note.trim().length >= 15 && state.verdicts[UPDATER_ALERT_ID]?.verdict === "false-positive",
    },
    {
      id: "evidence",
      title: "Record the host, address, server name and connection count",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) =>
        (state.findings.zero ?? "").trim() === LAPTOP_IP &&
        state.findings.ip.trim() === BEACON_IP &&
        state.findings.account.trim().toLowerCase() === BEACON_NAME &&
        state.findings.failures.replace(/[,\s]/g, "") === String(BEACON_COUNT),
    },
    {
      id: "action",
      title: "Choose the first action",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.findings.control === "escalate",
    },
  ],
  initial: () => ({ ...initialState("find-the-beacon-in-the-zeek-logs", []), tab: "alerts", viewed: ["alerts"] }),
};
