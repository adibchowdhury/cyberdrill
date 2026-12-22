/**
 * SOC workbench: the analyst's tools for the Cybersecurity simulator. Plain, serializable state that
 * changes only through actions applied by `applyAction` in `engine.ts`. Everything is invented data in
 * the browser; nothing is sent anywhere.
 */
export const SOC_STATE_VERSION = 1;

export type SocTab = "siem" | "alerts" | "packets" | "endpoint" | "firewall" | "findings";
export const SOC_TABS: SocTab[] = ["siem", "alerts", "packets", "endpoint", "firewall", "findings"];

export type LogSource = "linux_auth" | "windows_security" | "firewall" | "proxy" | "dns" | "zeek_conn" | "zeek_ssl";

export type LogEvent = {
  id: number;
  /** Seconds since midnight on the scenario date. */
  ts: number;
  source: LogSource;
  host: string;
  /** Searchable fields. Values are strings so one query language covers every source. */
  fields: Record<string, string>;
  /** The line as the real log would show it. */
  raw: string;
};

export type Verdict = "false-positive" | "true-positive" | "escalate";
export const VERDICTS: { id: Verdict; label: string }[] = [
  { id: "false-positive", label: "False positive: close" },
  { id: "true-positive", label: "True positive, handled: close" },
  { id: "escalate", label: "True positive: escalate" },
];

export type SocAlert = {
  id: string;
  title: string;
  severity: "low" | "medium" | "high";
  time: string;
  /** The search that explains the alert, offered as a pivot. */
  pivot: string;
  /** What the alert rule saw, and the context the analyst can enrich it with. */
  detail: string[];
  /** The verdict the scenario treats as right. Never shown to the learner. */
  answer: Verdict;
};

export type Packet = {
  no: number;
  time: string;
  src: string;
  sport: number;
  dst: string;
  dport: number;
  proto: "TCP" | "UDP";
  /** Application layer, used by the display filter: dns, http, tls, ssh or none. */
  app: "dns" | "http" | "tls" | "ssh" | "none";
  stream: number;
  info: string;
  /** Text carried by the packet, shown in Follow stream. */
  payload: string;
};

export type Proc = { pid: number; ppid: number; user: string; cmd: string; started: string };
export type Conn = { proto: "tcp" | "udp"; local: string; remote: string; state: string; pid: number };

export type FwRule = { id: number; action: "allow" | "deny"; proto: "tcp" | "udp" | "any"; src: string; dst: string; port: string; comment: string };

/** A packet the firewall test sends through the rule table. */
export type Probe = { id: string; label: string; proto: "tcp" | "udp"; src: string; dst: string; port: number };

export type SocScenario = {
  host: string;
  hostIp: string;
  events: LogEvent[];
  alerts: SocAlert[];
  packets: Packet[];
  processes: Proc[];
  connections: Conn[];
  rules: FwRule[];
  probes: Probe[];
  /** Asset inventory the analyst can read for context. */
  assets: { ip: string; name: string; note: string }[];
};

export type SearchSummary = {
  query: string;
  ok: boolean;
  sources: string[];
  terms: { field: string; op: "=" | "!="; value: string }[];
  statsBy: string | null;
  matched: number;
};

export type Findings = { ip: string; account: string; failures: string; control: string; /** The machine where the attack started. Older saved work may not have it. */ zero?: string };

/** Labels for the findings tab. A field is shown only when its label is given. */
export type FindingsForm = { intro: string; zero?: string; ip?: string; account?: string; failures?: string; controlLegend: string };

export type SocState = {
  version: number;
  project: string;
  tab: SocTab;
  viewed: SocTab[];
  lastQuery: string;
  searches: SearchSummary[];
  verdicts: Record<string, { verdict: Verdict; note: string }>;
  pcapFilter: string;
  /** Every display filter the learner applied that Wireshark-style parsing accepted. Older saved work may not have it. */
  filters?: string[];
  followed: number | null;
  /** Every stream the learner has followed. Older saved work may not have it. */
  followedStreams?: number[];
  selectedProc: number | null;
  rules: FwRule[];
  nextRuleId: number;
  ruleMessage: string;
  findings: Findings;
  note: string;
  completedAt: string | null;
};

export type NewRule = Omit<FwRule, "id"> & { position?: number };

export type SocAction =
  | { type: "tab.open"; tab: SocTab }
  | { type: "search.run"; query: string }
  | { type: "alert.close"; id: string; verdict: Verdict; note: string }
  | { type: "alert.reopen"; id: string }
  | { type: "pcap.filter"; value: string }
  | { type: "pcap.follow"; stream: number | null }
  | { type: "proc.select"; pid: number | null }
  | { type: "rule.add"; rule: NewRule }
  | { type: "rule.delete"; id: number }
  | { type: "rule.move"; id: number; direction: "up" | "down" }
  | { type: "finding.set"; field: keyof Findings; value: string }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type SocTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: SocState, scenario: SocScenario) => boolean };

export type SocProject = {
  kind: "soc";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  scenario: SocScenario;
  /** Tabs this ticket uses. */
  tabs: SocTab[];
  /** Findings tab labels. Without it the tab asks the SSH investigation questions. */
  findingsForm?: FindingsForm;
  /** Search box wording for tickets that search more than one host. */
  siem?: { label: string; placeholder: string };
  /** Choices for the closing control question. */
  controls: { id: string; label: string }[];
  tasks: SocTask[];
  initial: () => SocState;
};
