/**
 * SOC workbench: the analyst's tools for the Cybersecurity simulator. Plain, serializable state that
 * changes only through actions applied by `applyAction` in `engine.ts`. Everything is invented data in
 * the browser; nothing is sent anywhere.
 */
export const SOC_STATE_VERSION = 1;

export type SocTab = "siem" | "alerts" | "packets" | "endpoint" | "firewall" | "ids" | "findings";
export const SOC_TABS: SocTab[] = ["siem", "alerts", "packets", "endpoint", "firewall", "ids", "findings"];

export type LogSource = "linux_auth" | "windows_security" | "firewall" | "proxy" | "dns" | "zeek_conn" | "zeek_ssl" | "hr_app";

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

/** A place a sensor can be connected, with the traffic that crosses it. */
export type IdsPoint = { id: string; label: string; detail: string; mbps: number };
/** Traffic the company needs the sensors to see, and the points where it can be seen. */
export type IdsFlow = { id: string; label: string; points: string[] };
export type IdsPriority = "low" | "medium" | "high";
export type IdsMode = "alert" | "drop";
export type IdsRule = { sid: number; msg: string; priority: IdsPriority; mode: IdsMode; note: string };
/** Alerts one rule raised from one source during the one-day trial. */
export type IdsGroup = { id: string; sid: number; src: string; dst: string; count: number; /** Seconds the alerts were spread over. */ span: number; /** True when the alerts show something that really happened. */ real: boolean };
export type IdsNet = { id: string; label: string };
export type IdsScenario = { sensorMbps: number; maxSensors: number; points: IdsPoint[]; flows: IdsFlow[]; rules: IdsRule[]; groups: IdsGroup[]; nets: IdsNet[] };

export type IdsEntryKind = "disable" | "suppress" | "threshold" | "priority";
/** One line of the tuning record: what changed, on which rule, and why. */
export type IdsEntry = { id: number; kind: IdsEntryKind; sid: number; /** Source address or CIDR, for a suppression. */ ip: string; /** Seconds, for a threshold of one alert per source. */ seconds: number; level: IdsPriority; reason: string };
export type IdsSensor = { point: string; method: "span" | "tap" };
export type IdsState = { sensors: IdsSensor[]; mgmt: string; entries: IdsEntry[]; nextEntryId: number; modes: Record<number, IdsMode>; message: string; /** The tuning the learner last replayed the trial with. */ replaySig: string | null };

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
  /** Reference tables a search can join by key, for example `lookup hr_users user`. Table name, then lowercase key, then the columns added. */
  lookups?: Record<string, Record<string, Record<string, string>>>;
  /** Sensors and rule tuning, for the IDS project. */
  ids?: IdsScenario;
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
export type FindingsForm = {
  intro: string;
  zero?: string;
  ip?: string;
  account?: string;
  failures?: string;
  controlLegend: string;
  /** Pick-one rows the learner fills in, such as a coverage rating for each technique. The answer is stored by row id in `choices`. */
  choices?: { id: string; label: string; options: { id: string; label: string }[] }[];
};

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
  /** The learner's pick for each row of the findings form's `choices`. Older saved work may not have it. */
  choices?: Record<string, string>;
  /** Sensor and tuning work. Only the IDS project has it. */
  ids?: IdsState;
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
  | { type: "ids.sensor"; point: string; method: "span" | "tap" | null }
  | { type: "ids.mgmt"; net: string }
  | { type: "ids.mode"; sid: number; mode: IdsMode }
  | { type: "ids.entry.add"; kind: IdsEntryKind; sid: number; ip?: string; seconds?: number; level?: IdsPriority; reason: string }
  | { type: "ids.entry.remove"; id: number }
  | { type: "ids.replay" }
  | { type: "finding.set"; field: keyof Findings; value: string }
  | { type: "choice.set"; id: string; value: string }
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
