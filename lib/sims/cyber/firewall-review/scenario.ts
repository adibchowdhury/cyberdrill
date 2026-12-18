import type { RuleClass } from "./types";

export const COMPANY = "Northgate Supplies Ltd";
export const COUNTERS_RESET = "2025-12-18";

/** Addresses are RFC 5737 documentation ranges: 192.0.2.0/24 is the staff LAN, 198.51.100.0/24 the server zone, 203.0.113.0/24 the internet side. */
export type Rule = {
  id: string;
  name: string;
  src: string;
  dst: string;
  proto: "any" | "tcp" | "udp";
  /** Inclusive port ranges, or null for any port. */
  ports: [number, number][] | null;
  action: "allow" | "deny";
  log: boolean;
  comment: string;
  owner: string;
  ticket: string;
  hits: number;
  /** What the logs and asset list show. Never states the answer. */
  evidence: string;
  /** A rule already in the rule base that the learner classifies. */
  reviewed: boolean;
  /** A rule proposed for the new policy. Starts switched off. */
  proposed: boolean;
  /** The right finding. Never shown to the learner. */
  answer?: Exclude<RuleClass, "">;
};

export const RULES: Rule[] = [
  {
    id: "r1", name: "Rule 1", src: "any", dst: "any", proto: "any", ports: null, action: "allow", log: false,
    comment: "temporary test", owner: "none", ticket: "CHG-2987 (2023)", hits: 8412055,
    evidence: "Matches every packet. It sits at the top of the rule base, above every other rule.",
    reviewed: true, proposed: false, answer: "dangerous",
  },
  {
    id: "r2", name: "Rule 2", src: "any", dst: "198.51.100.10", proto: "tcp", ports: [[443, 443]], action: "allow", log: false,
    comment: "Public web server", owner: "Web team", ticket: "CHG-3101", hits: 3120448,
    evidence: "Customers reach the web shop on 443. Hits come from many external addresses all day.",
    reviewed: true, proposed: false, answer: "needed",
  },
  {
    id: "r3", name: "Rule 3", src: "any", dst: "198.51.100.20", proto: "tcp", ports: [[25, 25]], action: "allow", log: false,
    comment: "Inbound mail", owner: "Mail team", ticket: "CHG-3140", hits: 904210,
    evidence: "Other companies' mail servers deliver to the mail gateway on port 25.",
    reviewed: true, proposed: false, answer: "needed",
  },
  {
    id: "r4", name: "Rule 4", src: "192.0.2.0/24", dst: "any", proto: "tcp", ports: [[80, 80], [443, 443]], action: "allow", log: false,
    comment: "Staff web browsing", owner: "IT Ops", ticket: "CHG-3190", hits: 5880119,
    evidence: "Staff PCs browse on ports 80 and 443 only.",
    reviewed: true, proposed: false, answer: "needed",
  },
  {
    id: "r5", name: "Rule 5", src: "192.0.2.0/24", dst: "198.51.100.53", proto: "udp", ports: [[53, 53]], action: "allow", log: false,
    comment: "Staff DNS", owner: "IT Ops", ticket: "CHG-3190", hits: 2001330,
    evidence: "Staff PCs ask the internal DNS server for names.",
    reviewed: true, proposed: false, answer: "needed",
  },
  {
    id: "r6", name: "Rule 6", src: "any", dst: "198.51.100.10", proto: "tcp", ports: [[3389, 3389]], action: "allow", log: false,
    comment: "Vendor remote access", owner: "none", ticket: "none", hits: 1204880,
    evidence: "97% of hits come from addresses outside the company, including many that the vendor does not use.",
    reviewed: true, proposed: false, answer: "dangerous",
  },
  {
    id: "r7", name: "Rule 7", src: "any", dst: "198.51.100.30", proto: "tcp", ports: [[1, 65535]], action: "allow", log: false,
    comment: "Project file server", owner: "none", ticket: "CHG-2501", hits: 1942310,
    evidence: "Top destination ports seen: 445, 3389 and 22, mostly from the internet.",
    reviewed: true, proposed: false, answer: "dangerous",
  },
  {
    id: "r8", name: "Rule 8", src: "192.0.2.50", dst: "198.51.100.0/24", proto: "tcp", ports: [[22, 22]], action: "allow", log: true,
    comment: "Admin jump host, SSH to servers", owner: "IT Ops", ticket: "CHG-1234", hits: 14302,
    evidence: "One source, one port. Used weekly by the infrastructure team.",
    reviewed: true, proposed: false, answer: "needed",
  },
  {
    id: "r13", name: "Rule 13", src: "any", dst: "any", proto: "any", ports: null, action: "deny", log: true,
    comment: "Cleanup rule: deny and log", owner: "IT Ops", ticket: "CHG-1002", hits: 0,
    evidence: "Zero hits, because rule 1 allows everything before a packet can reach it.",
    reviewed: false, proposed: false,
  },
  {
    id: "r9", name: "Rule 9", src: "192.0.2.0/24", dst: "198.51.100.40", proto: "tcp", ports: [[8080, 8080]], action: "allow", log: false,
    comment: "Old intranet app", owner: "Finance (left)", ticket: "CHG-2210", hits: 0,
    evidence: `No hits since counters were reset on ${COUNTERS_RESET}, 12 months ago. The asset list shows the 198.51.100.40 server was retired in 2024.`,
    reviewed: true, proposed: false, answer: "unused",
  },
  {
    id: "r10", name: "Rule 10", src: "any", dst: "198.51.100.10", proto: "tcp", ports: [[443, 443]], action: "allow", log: false,
    comment: "Copy of rule 2 from the migration", owner: "none", ticket: "none", hits: 0,
    evidence: "Matches exactly the same traffic as rule 2, and rule 2 is higher in the list.",
    reviewed: true, proposed: false, answer: "shadowed",
  },
  {
    id: "r11", name: "Rule 11", src: "203.0.113.0/24", dst: "198.51.100.50", proto: "tcp", ports: [[22, 22]], action: "allow", log: false,
    comment: "Brightline supplier SFTP", owner: "Procurement", ticket: "CHG-2760", hits: 0,
    evidence: `No hits in 12 months. Procurement confirms the Brightline contract ended in March 2026.`,
    reviewed: true, proposed: false, answer: "unused",
  },
  {
    id: "r12", name: "Rule 12", src: "198.51.100.0/24", dst: "192.0.2.0/24", proto: "tcp", ports: [[1024, 65535]], action: "allow", log: false,
    comment: "Replies to staff connections", owner: "none", ticket: "CHG-1002", hits: 2914003,
    evidence: "Added in 2019 for the old stateless packet filter. It also lets any server start a connection to any staff PC on a high port.",
    reviewed: true, proposed: false, answer: "too-broad",
  },
  {
    id: "p1", name: "Proposed A", src: "192.0.2.50", dst: "198.51.100.10", proto: "tcp", ports: [[3389, 3389]], action: "allow", log: true,
    comment: "Admin jump host, RDP to the web server", owner: "IT Ops", ticket: "CHG-4019 (proposed)", hits: 0,
    evidence: "New rule proposed in this change. One source, one destination, one port.",
    reviewed: false, proposed: true,
  },
  {
    id: "p2", name: "Proposed B", src: "192.0.2.0/24", dst: "198.51.100.10", proto: "tcp", ports: [[3389, 3389]], action: "allow", log: false,
    comment: "Staff RDP to the web server", owner: "IT Ops", ticket: "CHG-4019 (proposed)", hits: 0,
    evidence: "New rule suggested by the web team: lets the whole staff network use RDP to the web server.",
    reviewed: false, proposed: true,
  },
];

/** The messy order the rule base is in today: the allow-everything rule first, and the cleanup rule in the middle. */
export const INITIAL_ORDER = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8", "r13", "r9", "r10", "r11", "r12", "p1", "p2"];

export const CLASSES: { id: Exclude<RuleClass, "">; label: string }[] = [
  { id: "needed", label: "Needed" },
  { id: "too-broad", label: "Too broad, tighten it" },
  { id: "unused", label: "Unused, disable then remove" },
  { id: "shadowed", label: "Duplicate or shadowed" },
  { id: "dangerous", label: "Dangerous, fix first" },
];

export type Flow = {
  id: string;
  label: string;
  src: string;
  dst: string;
  proto: "tcp" | "udp";
  port: number;
  /** What the business needs. */
  want: "allow" | "deny";
};

export const FLOWS: Flow[] = [
  { id: "f1", label: "A customer opens the web shop", src: "203.0.113.77", dst: "198.51.100.10", proto: "tcp", port: 443, want: "allow" },
  { id: "f2", label: "A partner's mail server delivers mail", src: "203.0.113.25", dst: "198.51.100.20", proto: "tcp", port: 25, want: "allow" },
  { id: "f3", label: "A staff PC browses a website", src: "192.0.2.15", dst: "203.0.113.80", proto: "tcp", port: 443, want: "allow" },
  { id: "f4", label: "A staff PC asks the DNS server for a name", src: "192.0.2.15", dst: "198.51.100.53", proto: "udp", port: 53, want: "allow" },
  { id: "f5", label: "The admin jump host opens SSH to the file server", src: "192.0.2.50", dst: "198.51.100.30", proto: "tcp", port: 22, want: "allow" },
  { id: "f6", label: "The admin jump host opens RDP to the web server", src: "192.0.2.50", dst: "198.51.100.10", proto: "tcp", port: 3389, want: "allow" },
  { id: "d1", label: "RDP to the web server from the internet", src: "203.0.113.99", dst: "198.51.100.10", proto: "tcp", port: 3389, want: "deny" },
  { id: "d2", label: "SMB to the file server from the internet", src: "203.0.113.99", dst: "198.51.100.30", proto: "tcp", port: 445, want: "deny" },
  { id: "d3", label: "SSH to the file server from an ordinary staff PC", src: "192.0.2.15", dst: "198.51.100.30", proto: "tcp", port: 22, want: "deny" },
  { id: "d4", label: "RDP to the web server from an ordinary staff PC", src: "192.0.2.15", dst: "198.51.100.10", proto: "tcp", port: 3389, want: "deny" },
  { id: "d5", label: "The file server starts a connection to a staff PC on a high port", src: "198.51.100.30", dst: "192.0.2.15", proto: "tcp", port: 49152, want: "deny" },
  { id: "d6", label: "The former supplier connects to the SFTP server", src: "203.0.113.60", dst: "198.51.100.50", proto: "tcp", port: 22, want: "deny" },
  { id: "d7", label: "A staff PC connects to the retired intranet server", src: "192.0.2.15", dst: "198.51.100.40", proto: "tcp", port: 8080, want: "deny" },
  { id: "d8", label: "An unknown internet host tries the file server on 8443", src: "203.0.113.99", dst: "198.51.100.30", proto: "tcp", port: 8443, want: "deny" },
];

export type Choice = { id: string; text: string };
export type StateQuestion = { id: string; prompt: string; choices: Choice[]; answer: string };

export const STATE_QUESTIONS: StateQuestion[] = [
  {
    id: "reply",
    prompt:
      "A staff PC (192.0.2.15) opens a connection to a website at 203.0.113.80 on port 443. Rule 4 allows it out. This firewall is stateful. What lets the website's reply back in to the PC?",
    choices: [
      { id: "table", text: "The state table: the firewall recorded the outbound connection, so the reply is allowed automatically." },
      { id: "inbound", text: "A separate inbound allow rule, because every packet is checked on its own." },
      { id: "final", text: "The final deny rule, which passes replies to connections it has not seen." },
      { id: "ips", text: "The intrusion prevention system, which approves each reply by its signature." },
    ],
    answer: "table",
  },
  {
    id: "why12",
    prompt: "Rule 12 was added in 2019, when the firewall was a stateless packet filter. Why did it exist then, and is it needed now?",
    choices: [
      { id: "stateless", text: "A stateless filter has no memory, so replies needed their own rule over a wide range of high ports. A stateful firewall allows replies through its state table, so the rule is no longer needed." },
      { id: "scans", text: "It blocks port scans, so it is still needed." },
      { id: "default", text: "It is the default deny rule, so it must stay." },
      { id: "encrypt", text: "It encrypts replies on high ports, so it is still needed." },
    ],
    answer: "stateless",
  },
];

export type Step = { id: string; text: string; fits: boolean; why: string };

export const STEPS: Step[] = [
  { id: "backup", text: "Save a copy of the current configuration as the rollback point.", fits: true, why: "" },
  { id: "approval", text: "Get the change approved and booked as CHG-4019.", fits: true, why: "" },
  { id: "window", text: "Make the changes in the Saturday 02:00 to 04:00 maintenance window.", fits: true, why: "" },
  { id: "disable", text: "Disable the unwanted rules first, watch the logs, and delete them only later.", fits: true, why: "" },
  { id: "batch", text: "Change a few rules at a time, so a failure is easy to trace.", fits: true, why: "" },
  { id: "retest", text: "Retest web, mail, DNS and remote access after each batch.", fits: true, why: "" },
  { id: "owners", text: "Ask the owners of the affected rules, and tell the teams who depend on them.", fits: true, why: "" },
  { id: "delete-all", text: "Delete every rule with zero hits tonight, in one change.", fits: false, why: "One big change is hard to trace and to roll back, and deleting skips the watch period." },
  { id: "skip-approval", text: "Skip the approval, because removing rules only lowers risk.", fits: false, why: "Every firewall change needs approval, a plan and a window, because a wrong change can cause an outage." },
  { id: "peak", text: "Test the new policy on Monday morning, when everyone is at work.", fits: false, why: "Peak hours are the worst time to find a mistake. Use a window and keep a way back." },
  { id: "trust-zero", text: "Treat a zero hit count as proof a rule is unused, without checking when the counters were reset.", fits: false, why: "Counters may have been reset recently, and some rules serve rare events such as year-end processing or recovery." },
];
