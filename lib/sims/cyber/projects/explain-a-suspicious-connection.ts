import { SUSPICIOUS_DESTINATION, SUSPICIOUS_NAME, SUSPICIOUS_PID, createSuspiciousConnectionScenario } from "../scenarios/suspicious-connection";
import { CYBER_STATE_VERSION } from "../types";
import type { CyberProject, CyberState } from "../types";

const scenario = createSuspiciousConnectionScenario();
const beaconRows = new Set(scenario.firewall.filter((row) => row.source === "beacon").map((row) => row.id));

export function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

function initial(): CyberState {
  return {
    version: CYBER_STATE_VERSION,
    project: "explain-a-suspicious-connection",
    tool: "firewall",
    viewed: ["firewall"],
    flaggedRow: null,
    answers: { protocol: "", port: "", service: "", direction: "" },
    dnsName: "",
    expected: "",
    ran: [],
    console: [],
    lookups: [],
    evidence: [],
    decision: "",
    note: "",
    completedAt: null,
  };
}

export const explainASuspiciousConnection: CyberProject = {
  path: "cybersecurity",
  phase: "security-foundations",
  module: "networking-for-security",
  slug: "explain-a-suspicious-connection",
  ticket: {
    id: "INC-4004",
    priority: "Normal",
    from: "Sam Okafor - Service Desk",
    title: "Explain a Suspicious Connection",
    request:
      "A user reports a slow laptop (LAPTOP-JLEE, 10.0.4.23). The firewall log shows repeated outbound connections to an unfamiliar address. Explain what the traffic is and whether it needs escalating.",
    requirements: [
      "Identify the protocol and port from the log",
      "Resolve the destination and judge whether it is expected",
      "Decide whether to escalate",
    ],
  },
  scenario,
  services: ["HTTPS (web, TLS)", "HTTP (web, unencrypted)", "DNS", "SSH", "SMB (file sharing)", "RDP (remote desktop)", "NTP (time)"],
  evidence: [
    { id: "regular-interval", label: "The laptop connects to the same address about every 60 seconds, a regular beacon pattern", valid: true },
    { id: "new-domain", label: "The name it looks up was registered about a week ago and has no category", valid: true },
    { id: "single-host", label: "Only this one laptop talks to the destination; no other host does", valid: true },
    { id: "temp-process", label: "The program that owns the connection runs from a user's Temp folder and shows no publisher", valid: true },
    { id: "port-443", label: "It uses port 443, so it is ordinary HTTPS and safe", valid: false },
    { id: "public-address", label: "The destination is a public address, which alone proves it is malicious", valid: false },
    { id: "firewall-allowed", label: "The firewall allowed it, so it has already been approved", valid: false },
    { id: "huge-transfer", label: "A very large amount of data is leaving the network", valid: false },
  ],
  tasks: [
    {
      id: "protocol-port",
      title: "Identify protocol and port",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => {
        const row = state.flaggedRow;
        return row !== null && beaconRows.has(row) && state.answers.protocol === "TCP" && state.answers.port === "443" && state.answers.service.startsWith("HTTPS") && state.answers.direction === "outbound";
      },
    },
    {
      id: "dns-lookup",
      title: "Check the DNS lookup behind the connection",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) =>
        normalizeName(state.dnsName) === SUSPICIOUS_NAME && state.ran.includes(`lookup:${SUSPICIOUS_NAME}`) && state.expected === "unexpected",
    },
    {
      id: "escalate",
      title: "Decide and justify escalation",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const valid = state.evidence.filter((id) => ["regular-interval", "new-domain", "single-host", "temp-process"].includes(id));
        const wrong = state.evidence.filter((id) => !["regular-interval", "new-domain", "single-host", "temp-process"].includes(id));
        const gathered = state.ran.includes("conns") && state.ran.includes(`proc:${SUSPICIOUS_PID}`);
        const note = state.note.toLowerCase();
        return (
          state.decision === "escalate" &&
          valid.length >= 3 &&
          wrong.length === 0 &&
          (gathered || !valid.includes("temp-process")) &&
          state.note.trim().length >= 60 &&
          note.includes(scenario.host) &&
          note.includes(SUSPICIOUS_DESTINATION)
        );
      },
    },
  ],
  initial,
};
