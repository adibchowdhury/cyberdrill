/**
 * Cybersecurity simulator: plain, serializable state. It changes only through actions applied by
 * `applyAction` in `engine.ts`, the way the Windows Server simulator's engine does.
 */
export const CYBER_STATE_VERSION = 1;

export type ToolId = "firewall" | "dns" | "liveresponse" | "lookup" | "note";

export type ConsoleLine = { kind: "input" | "output" | "error"; text: string };

export type LookupResult = { query: string; lines: string[] };

export type Answers = {
  protocol: "" | "TCP" | "UDP" | "ICMP";
  port: string;
  service: string;
  direction: "" | "outbound" | "inbound";
};

export type CyberState = {
  version: number;
  project: string;
  tool: ToolId;
  /** Tools the learner has opened, so a decision can be checked against the evidence they gathered. */
  viewed: ToolId[];
  /** The firewall log row the learner flagged as the suspicious connection. */
  flaggedRow: number | null;
  answers: Answers;
  /** The name the learner says the destination resolved from. */
  dnsName: string;
  /** Whether the learner judges the destination expected for this host. */
  expected: "" | "expected" | "unexpected";
  /** Findings of the lookups and commands the learner ran, for the checks. */
  ran: string[];
  console: ConsoleLine[];
  lookups: LookupResult[];
  evidence: string[];
  decision: "" | "escalate" | "close";
  note: string;
  completedAt: string | null;
};

export type CyberAction =
  | { type: "tool.open"; tool: ToolId }
  | { type: "row.flag"; id: number | null }
  | { type: "answer.set"; field: keyof Answers; value: string }
  | { type: "dns.name"; value: string }
  | { type: "expected.set"; value: CyberState["expected"] }
  | { type: "lookup.run"; query: string }
  | { type: "console.run"; input: string }
  | { type: "console.clear" }
  | { type: "evidence.toggle"; id: string }
  | { type: "decision.set"; value: CyberState["decision"] }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type FirewallRow = {
  id: number;
  time: string;
  action: "ALLOW" | "DENY";
  protocol: "TCP" | "UDP";
  src: string;
  sport: number;
  dst: string;
  dport: number;
  bytesOut: number;
  bytesIn: number;
  /** The scenario's own label for what generated the row; never shown to the learner. */
  source: string;
};

export type DnsRow = {
  id: number;
  time: string;
  client: string;
  type: "A";
  name: string;
  rcode: "NOERROR" | "NXDOMAIN";
  answer: string;
  ttl: number;
};

export type ProcessInfo = {
  id: number;
  name: string;
  path: string;
  company: string;
  startTime: string;
  handles: number;
  npm: number;
  pm: number;
  ws: number;
  cpu: number;
  session: number;
};

export type ConnectionInfo = {
  localAddress: string;
  localPort: number;
  remoteAddress: string;
  remotePort: number;
  state: "Established";
  owningProcess: number;
};

export type Scenario = {
  /** The internal host under investigation. */
  host: string;
  hostName: string;
  resolverName: string;
  resolverAddress: string;
  firewall: FirewallRow[];
  dns: DnsRow[];
  processes: ProcessInfo[];
  connections: ConnectionInfo[];
  /** Records the lookup tool and nslookup can answer, keyed by lower-case name or address. */
  records: Record<string, { lines: string[]; address?: string }>;
};

export type EvidenceOption = { id: string; label: string; valid: boolean };

export type CyberTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: CyberState) => boolean;
};

export type CyberProject = {
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: {
    id: string;
    priority: string;
    from: string;
    title: string;
    request: string;
    requirements: string[];
  };
  scenario: Scenario;
  services: string[];
  evidence: EvidenceOption[];
  tasks: CyberTask[];
  initial: () => CyberState;
};
