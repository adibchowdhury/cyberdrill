import { filterPackets } from "./packets";
import { initialState } from "./project";
import { BEACON_INTERVAL, BEACON_IP, BEACON_NAME, CAPTURE_ASSETS, CAPTURE_EVENTS, CAPTURE_PACKETS, DOWNLOAD_STREAM, HOST, HOST_IP, LAPTOP_PACKET_NOS, OUTSIDE_PACKET_NOS, OUTSIDE_SENT_NOS, UPLOAD_IP } from "./scenarios/capture-fin-lt-03";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value === value;
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((no) => b.includes(no));

/** Packet numbers a display filter leaves visible. */
function shown(filter: string) {
  const result = filterPackets(CAPTURE_PACKETS, filter);
  return result.ok ? result.packets.map((packet) => packet.no) : [];
}

export const analyseASuspiciousCapture: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "network-defence",
  module: "network-traffic-analysis",
  slug: "analyse-a-suspicious-capture",
  ticket: {
    id: "INC-4025",
    priority: "High",
    from: "SOC Queue - Auto-generated",
    title: "Analyse a Suspicious Capture",
    request: `The finance laptop ${HOST} (${HOST_IP}) is suspected of talking to an unknown server. A five-minute capture from the switch's mirror port is loaded, with the firewall's flow records beside it. Find what the laptop talked to, whether it checks in on a timer, and whether data left the network.`,
    requirements: [
      "Filter the capture down to the laptop's own traffic, then to its outside destinations",
      "Follow the cleartext download and read what asked for it",
      "Use the flow records to compare the laptop's destinations with its baseline",
      "Report the beacon address, its name and its timing, and where the large upload went",
      "Say whether data left the network",
    ],
  },
  scenario: { host: HOST, hostIp: HOST_IP, events: CAPTURE_EVENTS, alerts: [], packets: CAPTURE_PACKETS, processes: [], connections: [], rules: [], probes: [], assets: CAPTURE_ASSETS },
  tabs: ["packets", "siem", "endpoint", "findings"],
  siem: { label: "Search the firewall's flow records and DNS logs", placeholder: `source=firewall src_ip=${HOST_IP} | stats count by dst_ip` },
  findingsForm: {
    intro: "Record what the capture and flow records show. The Endpoint tab lists the laptop's baseline.",
    ip: "Outside address the laptop checks in with on a timer",
    account: "Name it looked up for that address (the DNS query and the TLS server name)",
    failures: "Seconds between its check-ins (about)",
    zero: "Outside address that received the very large upload",
    controlLegend: "What do you report about data leaving the network?",
  },
  controls: [
    { id: "yes", label: "Yes: about 180 MB went to an address the laptop has never used, over encrypted traffic. Escalate it and isolate the laptop" },
    { id: "no-encrypted", label: "No: the upload was encrypted, so nothing readable left" },
    { id: "no-beacon", label: "No: only the small timed check-ins left; the large transfer was the vendor update" },
    { id: "unknown", label: "Cannot say: the capture ends before the upload does, so flow records are not evidence" },
  ],
  tasks: [
    {
      id: "laptop",
      title: "Filter the capture to the laptop's traffic only",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => (state.filters ?? []).some((filter) => sameSet(shown(filter), LAPTOP_PACKET_NOS)),
    },
    {
      id: "outside",
      title: "Filter to the laptop's traffic with outside addresses, hiding the internal ones",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) =>
        (state.filters ?? []).some((filter) => {
          const result = shown(filter);
          return OUTSIDE_SENT_NOS.every((no) => result.includes(no)) && result.every((no) => OUTSIDE_PACKET_NOS.includes(no));
        }),
    },
    {
      id: "follow",
      title: "Follow the cleartext download stream",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => (state.followedStreams ?? []).includes(DOWNLOAD_STREAM),
    },
    {
      id: "flows",
      title: "Summarise the laptop's flow records by destination and compare with its baseline",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.sources.includes("firewall") && search.statsBy === "dst_ip" && search.terms.some((term) => has(term, "src_ip", HOST_IP))),
    },
    {
      id: "beacon",
      title: "Report the beacon: address, name and timing",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const seconds = Number(state.findings.failures.trim());
        return (
          state.viewed.includes("packets") &&
          state.findings.ip.trim() === BEACON_IP &&
          state.findings.account.trim().toLowerCase() === BEACON_NAME &&
          Number.isFinite(seconds) &&
          Math.abs(seconds - BEACON_INTERVAL) <= 3
        );
      },
    },
    {
      id: "upload",
      title: "Find where the large upload went, using the flow records",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => found(state, (search) => search.sources.includes("firewall") && search.terms.some((term) => has(term, "dst_ip", UPLOAD_IP))) && (state.findings.zero ?? "").trim() === UPLOAD_IP,
    },
    {
      id: "report",
      title: "Report whether data left the network",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.findings.control === "yes",
    },
  ],
  initial: () => ({ ...initialState("analyse-a-suspicious-capture", []), tab: "packets", viewed: ["packets"] }),
};
