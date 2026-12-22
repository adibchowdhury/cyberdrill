/**
 * Retire insecure protocols project: the learner inventories what a scan found, replaces Telnet, FTP, SMBv1 and
 * SNMP v2c with secure services without cutting anyone off, sets the web server's TLS standard, and filters DNS.
 * Plain, serializable state changed only through `applyAction` in `engine.ts`. Everything is invented.
 */
export const PROTOCOLS_STATE_VERSION = 1;

export type ProtocolsTab = "inventory" | "hosts" | "web" | "dns" | "check";
export const PROTOCOLS_TABS: ProtocolsTab[] = ["inventory", "hosts", "web", "dns", "check"];

export type Verdict = "" | "replace" | "isolate" | "fine";

export type OpsGw = { telnet: boolean; ssh: boolean; keyOnly: boolean; rootLogin: boolean };
export type Files01 = { ftp: boolean; sftp: boolean };
export type FsOld = { smb1: boolean; copier: "" | "keep" | "isolate" };
export type WebHost = { http: "serve" | "redirect" | "closed"; tls10: boolean; tls11: boolean; tls12: boolean; tls13: boolean; hsts: boolean; renewal: "" | "manual" | "acme"; owner: boolean };
export type Snmp = "v2c" | "v3" | "off";
export type DnsSettings = { filter: boolean; sinkhole: boolean; logBlocked: boolean; egress: boolean; flagged: Record<string, "" | "investigate" | "normal"> };

export type ProtocolsState = {
  version: number;
  project: string;
  tab: ProtocolsTab;
  viewed: ProtocolsTab[];
  inventory: Record<string, Verdict>;
  opsgw: OpsGw;
  files01: Files01;
  fsold: FsOld;
  web: WebHost;
  snmp: Snmp;
  dns: DnsSettings;
  answers: Record<string, string>;
  completedAt: string | null;
};

export type ProtocolsAction =
  | { type: "tab.open"; tab: ProtocolsTab }
  | { type: "inventory.set"; id: string; value: Verdict }
  | { type: "opsgw.set"; settings: Partial<OpsGw> }
  | { type: "files01.set"; settings: Partial<Files01> }
  | { type: "fsold.set"; settings: Partial<FsOld> }
  | { type: "web.set"; settings: Partial<WebHost> }
  | { type: "snmp.set"; value: Snmp }
  | { type: "dns.set"; settings: Partial<Omit<DnsSettings, "flagged">> }
  | { type: "dns.flag"; client: string; value: "" | "investigate" | "normal" }
  | { type: "answer.set"; id: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type ProtocolsTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: ProtocolsState) => boolean };

export type ProtocolsProject = {
  kind: "protocols";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: ProtocolsTask[];
  initial: () => ProtocolsState;
};
