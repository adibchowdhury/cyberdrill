/**
 * Safe practice lab: the learner builds a home lab (networks, virtual machines, snapshots) and proves it
 * is isolated. Plain, serializable state that changes only through `applyAction` in `engine.ts`.
 * Everything is invented and runs in the browser; no real network or hypervisor is touched.
 */
export const LAB_STATE_VERSION = 1;

export type LabTab = "networks" | "machines" | "console" | "rules" | "journal";
export const LAB_TABS: LabTab[] = ["networks", "machines", "console", "rules", "journal"];

export type NetMode = "nat" | "bridged" | "hostonly" | "internal";
export const NET_MODES: NetMode[] = ["nat", "bridged", "hostonly", "internal"];
export type Network = { id: string; name: string; mode: NetMode; subnet: string };

export type Os = "windows" | "ubuntu" | "analyst";
export const OSES: Os[] = ["windows", "ubuntu", "analyst"];
export type Clipboard = "off" | "host-to-guest" | "guest-to-host" | "bidirectional";
export const CLIPBOARDS: Clipboard[] = ["off", "host-to-guest", "guest-to-host", "bidirectional"];

export type Vm = {
  name: string;
  os: Os;
  /** Sequence number, used for the machine's address on each network. */
  seq: number;
  /** The network each of the two adapters is attached to; "" means not attached. */
  adapters: [string, string];
  sharedFolders: boolean;
  clipboard: Clipboard;
  snapshots: string[];
};

/** One packet of traffic between lab machines, kept so the analyst machine can capture it. */
export type Pkt = { network: string; src: string; dst: string; proto: "icmp" | "tcp"; info: string };

export type ConsoleLine = { target: string; kind: "input" | "output" | "error"; text: string };

export type LabState = {
  version: number;
  project: string;
  tab: LabTab;
  viewed: LabTab[];
  networks: Network[];
  nextNetwork: number;
  vms: Vm[];
  nextSeq: number;
  message: string;
  /** "host" is the learner's laptop; otherwise a virtual machine's name. */
  target: string;
  console: ConsoleLine[];
  /** Every ping the learner ran from a lab machine, with whether it got an answer. */
  pings: { vm: string; target: string; ok: boolean }[];
  /** Every scan the learner tried; out-of-scope scans are refused and recorded. */
  scans: { vm: string; target: string; inScope: boolean }[];
  traffic: Pkt[];
  pcaps: Record<string, { vm: string; packets: Pkt[] }>;
  reads: { file: string; filter: string; shown: number }[];
  rules: string[];
  journal: string;
  completedAt: string | null;
};

export type LabAction =
  | { type: "tab.open"; tab: LabTab }
  | { type: "net.create"; name: string; mode: NetMode; subnet: string }
  | { type: "net.delete"; id: string }
  | { type: "vm.create"; name: string; os: Os }
  | { type: "vm.delete"; name: string }
  | { type: "vm.adapter"; name: string; slot: 0 | 1; network: string }
  | { type: "vm.sharing"; name: string; sharedFolders: boolean; clipboard: Clipboard }
  | { type: "console.target"; target: string }
  | { type: "console.run"; input: string }
  | { type: "rule.toggle"; id: string }
  | { type: "journal.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type LabTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: LabState) => boolean };

export type LabProject = {
  kind: "lab";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: LabTask[];
  initial: () => LabState;
};
