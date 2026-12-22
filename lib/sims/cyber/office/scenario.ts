import type { SceneItem, SceneSpec } from "../../../scenes/types";

export const COMPANY = "Northgate Supplies Ltd";

export type CiaTag = "confidentiality" | "integrity" | "availability";

/** The three assets of the office. The answer is never shown to the learner. */
export const ASSET_IDS = ["payroll-cabinet", "finance-pc", "server-rack"] as const;
export const ASSET_TAG_SLOTS: Record<string, string> = {
  "payroll-cabinet": "tag-cabinet",
  "finance-pc": "tag-pc",
  "server-rack": "tag-rack",
};
export const ASSET_ANSWER: Record<string, CiaTag> = {
  "payroll-cabinet": "confidentiality",
  "finance-pc": "integrity",
  "server-rack": "availability",
};

export type Inspectable = { id: string; title: string; lines: string[]; asset?: boolean };

/** What the learner reads when they click an object. Facts only: each one supports one answer. */
export const INSPECT: Record<string, Inspectable> = {
  "payroll-cabinet": {
    id: "payroll-cabinet",
    title: "Payroll cabinet (HR office)",
    asset: true,
    lines: [
      "Paper payslips, signed contracts and the bank details of 48 staff. Dana Whitfield, HR, owns it.",
      "Payroll runs once a month and can slip a day without harm. Two people check every figure before payment.",
      "If the contents leaked, staff would be open to fraud and the company to a data protection complaint.",
      "The lock is a standard cabinet lock. The key is hanging in it.",
    ],
  },
  "finance-pc": {
    id: "finance-pc",
    title: "Accounts Payable PC (Finance office)",
    asset: true,
    lines: [
      "Runs the accounts payable system: every supplier invoice and the bank account the next payment run will use. Lucy Barnes owns it.",
      "The amounts and account numbers mean little to an outsider, and the PC is rarely offline for an hour without anyone minding.",
      "If one bank account number were changed without anyone noticing, a payment would go to the wrong place and be very hard to recover.",
      "Sign-in is a password only.",
    ],
  },
  "server-rack": {
    id: "server-rack",
    title: "Server rack (server cupboard)",
    asset: true,
    lines: [
      "Hosts the customer order website. Trade customers order at any hour and it brings in about a third of sales. Sam Okafor, IT, owns it.",
      "The products and prices on it are public. Nothing on it is secret.",
      "Every hour it is offline, orders go to competitors.",
      "One power feed, no battery. The label on the backup drive says: last backup 41 days ago.",
    ],
  },
  router: {
    id: "router",
    title: "Internet router (lobby)",
    lines: ["Connects the office to the internet provider. Managed by Sam Okafor. Firmware is current and the default password was changed."],
  },
  "sticky-note": {
    id: "sticky-note",
    title: "Yellow note on the Accounts Payable desk",
    lines: ["In marker pen: \"AP system - Lucy2019!\". It is stuck beside the monitor, in view of the finance office door."],
  },
  visitor: {
    id: "visitor",
    title: "Visitor in the lobby",
    lines: [
      "A man in a hi-vis vest. He says he is from the IT supplier and needs to get into the server cupboard \"to check the rack\".",
      "There is no visit booked, and the receptionist cannot reach Sam Okafor to confirm.",
    ],
  },
  plant: { id: "plant", title: "Lobby plant", lines: ["A rubber plant in a pot. It is watered on Fridays."] },
  "visitor-log": {
    id: "visitor-log",
    title: "Visitor book (reception)",
    lines: ["Every visitor this month is signed in with name, company, who they came to see and time. Entries are legible and signed out."],
  },
};

/** Ground truth for the "find what is wrong" task. */
export const VULNERABILITIES = ["sticky-note", "payroll-cabinet", "server-rack"] as const;
export const THREATS = ["visitor"] as const;

export type Layer = "physical" | "technical" | "administrative";
export type Role = "preventive" | "detective" | "corrective";

export type ControlInfo = {
  id: string;
  name: string;
  layer: Layer;
  role: Role;
  /** Slots it works in. */
  slots: string[];
  /** What it does once placed. Shown in the scene's log. */
  effect: string;
  /** The asset it protects, if any. */
  protects?: string;
};

export const CONTROLS: ControlInfo[] = [
  { id: "badge-reader", name: "Badge reader", layer: "physical", role: "preventive", slots: ["c-door"], effect: "The front door now only opens for a staff badge. Visitors are let in by reception." },
  { id: "camera", name: "Camera", layer: "physical", role: "detective", slots: ["c-lobby"], effect: "A camera covers the lobby and the way to the server cupboard. Footage is kept for 30 days." },
  { id: "cabinet-lock", name: "Cabinet lock, key held by HR", layer: "physical", role: "preventive", slots: ["c-cabinet"], effect: "The payroll cabinet locks with a key that only Dana Whitfield holds. The key is no longer left in it.", protects: "payroll-cabinet" },
  { id: "mfa-token", name: "MFA token", layer: "technical", role: "preventive", slots: ["c-pc"], effect: "The accounts payable system asks for a code from a token as well as the password.", protects: "finance-pc" },
  { id: "integrity-check", name: "Bank-detail change alert", layer: "technical", role: "detective", slots: ["c-pc"], effect: "Any change to a supplier's bank details sends an alert to the finance manager and is logged.", protects: "finance-pc" },
  { id: "backup-drive", name: "Verified nightly backup", layer: "technical", role: "corrective", slots: ["c-rack"], effect: "The order site is backed up nightly and a restore is tested each month.", protects: "server-rack" },
  { id: "ups", name: "UPS and second power feed", layer: "technical", role: "preventive", slots: ["c-rack"], effect: "A short power cut no longer takes the order website down.", protects: "server-rack" },
  { id: "firewall", name: "Firewall", layer: "technical", role: "preventive", slots: ["c-router"], effect: "Only the traffic the office needs passes the router. Everything else from the internet is dropped." },
  { id: "training", name: "Awareness training and visitor policy", layer: "administrative", role: "preventive", slots: ["c-board"], effect: "Staff are trained to challenge unexpected visitors and never write passwords down." },
];

export const controlInfo = (id: string) => CONTROLS.find((control) => control.id === id);

export const ITEMS: SceneItem[] = [
  { id: "tag-confidentiality", kind: "tag", label: "Confidentiality", glyph: "C", color: "#7c3aed" },
  { id: "tag-integrity", kind: "tag", label: "Integrity", glyph: "I", color: "#0891b2" },
  { id: "tag-availability", kind: "tag", label: "Availability", glyph: "A", color: "#16a34a" },
  { id: "badge-reader", kind: "control", label: "Badge reader", glyph: "ID", color: "#2563eb" },
  { id: "camera", kind: "control", label: "Camera", glyph: "CAM", color: "#475569" },
  { id: "cabinet-lock", kind: "control", label: "Cabinet lock", glyph: "LK", color: "#b45309" },
  { id: "mfa-token", kind: "control", label: "MFA token", glyph: "MFA", color: "#0f766e" },
  { id: "integrity-check", kind: "control", label: "Bank-detail change alert", glyph: "ALR", color: "#be123c" },
  { id: "backup-drive", kind: "control", label: "Verified backup", glyph: "BK", color: "#4f46e5" },
  { id: "ups", kind: "control", label: "UPS and second feed", glyph: "UPS", color: "#ca8a04" },
  { id: "firewall", kind: "control", label: "Firewall", glyph: "FW", color: "#dc2626" },
  { id: "training", kind: "control", label: "Training and visitor policy", glyph: "TRN", color: "#0369a1" },
];

export const itemInfo = (id: string) => ITEMS.find((item) => item.id === id);

const wall = "#e2e8f0";

export const OFFICE_SCENE: SceneSpec = {
  cols: 10,
  rows: 8,
  wallHeight: 2.9,
  rooms: [
    { id: "hr", x: 0, y: 0, w: 4, d: 4, color: "#e8dcc2", label: "HR office" },
    { id: "finance", x: 4, y: 0, w: 6, d: 4, color: "#cfdcea", label: "Finance office" },
    { id: "lobby", x: 0, y: 4, w: 7, d: 4, color: "#dfe3d0", label: "Lobby and reception" },
    { id: "server", x: 7, y: 4, w: 3, d: 4, color: "#c7ccd6", label: "Server cupboard" },
  ],
  boxes: [
    // Low partitions with doorways.
    { id: "p1", kind: "wall", x: 3.9, y: 0, w: 0.15, d: 1.3, h: 1.3, color: wall, label: "Partition" },
    { id: "p2", kind: "wall", x: 3.9, y: 2.6, w: 0.15, d: 1.4, h: 1.3, color: wall, label: "Partition" },
    { id: "p3", kind: "wall", x: 0, y: 3.9, w: 2.4, d: 0.15, h: 1.3, color: wall, label: "Partition" },
    { id: "p4", kind: "wall", x: 3.6, y: 3.9, w: 0.4, d: 0.15, h: 1.3, color: wall, label: "Partition" },
    { id: "p5", kind: "wall", x: 4, y: 3.9, w: 1.7, d: 0.15, h: 1.3, color: wall, label: "Partition" },
    { id: "p6", kind: "wall", x: 6.8, y: 3.9, w: 0.2, d: 0.15, h: 1.3, color: wall, label: "Partition" },
    { id: "p7", kind: "wall", x: 6.9, y: 4.0, w: 0.15, d: 1.6, h: 1.3, color: wall, label: "Partition" },
    { id: "p8", kind: "wall", x: 6.9, y: 6.4, w: 0.15, d: 1.6, h: 1.3, color: wall, label: "Partition" },
    // HR office.
    { id: "payroll-cabinet", kind: "cabinet", x: 1, y: 0.7, w: 1, d: 0.9, h: 1.6, color: "#64748b", label: "Payroll cabinet", interactive: true },
    { id: "hr-desk", kind: "desk", x: 2.2, y: 2.3, w: 1.4, d: 0.8, h: 0.6, color: "#a8825a", label: "HR desk" },
    // Finance office.
    { id: "finance-desk", kind: "desk", x: 6, y: 1.2, w: 2.6, d: 1, h: 0.6, color: "#a8825a", label: "Accounts Payable desk" },
    { id: "finance-pc", kind: "pc", x: 6.5, y: 1.35, w: 0.9, d: 0.6, h: 0.55, z: 0.6, color: "#334155", label: "Accounts Payable PC", interactive: true },
    { id: "sticky-note", kind: "note", x: 7.7, y: 1.4, w: 0.5, d: 0.5, h: 0.03, z: 0.6, color: "#fde047", label: "Yellow note on the desk", interactive: true },
    // Lobby.
    { id: "reception-desk", kind: "desk", x: 3.2, y: 5.2, w: 2.2, d: 0.9, h: 0.7, color: "#8b6b4a", label: "Reception desk" },
    { id: "visitor-log", kind: "note", x: 3.6, y: 5.45, w: 0.55, d: 0.4, h: 0.04, z: 0.7, color: "#f8fafc", label: "Visitor book", interactive: true },
    { id: "visitor", kind: "person", x: 1.4, y: 5.6, w: 0.5, d: 0.5, h: 1.5, color: "#f59e0b", label: "Visitor in a hi-vis vest", interactive: true },
    { id: "plant", kind: "plant", x: 0.4, y: 7, w: 0.6, d: 0.6, h: 0.9, color: "#16a34a", label: "Lobby plant", interactive: true },
    { id: "router", kind: "router", x: 5.3, y: 7, w: 1.1, d: 0.6, h: 0.5, color: "#1e293b", label: "Internet router", interactive: true },
    { id: "front-door", kind: "door", x: 0, y: 5.2, w: 0.14, d: 1.4, h: 2.2, color: "#7c5a3a", label: "Front door" },
    { id: "notice-board", kind: "board", x: 5.2, y: 0, w: 2, d: 0.1, h: 1, z: 1.2, color: "#a16207", label: "Staff notice board" },
    // Server cupboard.
    { id: "server-rack", kind: "rack", x: 8.1, y: 5.2, w: 1.1, d: 1.1, h: 2.1, color: "#1f2937", label: "Server rack", interactive: true },
  ],
  slots: [
    { id: "tag-cabinet", x: 1.5, y: 1.15, z: 2.3, label: "Payroll cabinet: property tag", accepts: ["tag"] },
    { id: "tag-pc", x: 6.95, y: 1.65, z: 1.7, label: "Accounts Payable PC: property tag", accepts: ["tag"] },
    { id: "tag-rack", x: 8.65, y: 5.75, z: 2.9, label: "Server rack: property tag", accepts: ["tag"] },
    { id: "c-door", x: 0.15, y: 5.9, z: 1.2, label: "Front door", accepts: ["control"] },
    { id: "c-lobby", x: 0.15, y: 3.3, z: 2.4, label: "Lobby wall", accepts: ["control"] },
    { id: "c-cabinet", x: 2.05, y: 1.9, z: 0.9, label: "Payroll cabinet front", accepts: ["control"] },
    { id: "c-pc", x: 6.9, y: 2.6, z: 0.7, label: "Accounts Payable PC", accepts: ["control"], capacity: 2 },
    { id: "c-rack", x: 8.65, y: 7.0, z: 0.9, label: "Server rack", accepts: ["control"], capacity: 2 },
    { id: "c-router", x: 5.85, y: 7.9, z: 0.5, label: "Internet router", accepts: ["control"] },
    { id: "c-board", x: 6.2, y: 0.15, z: 1.7, label: "Staff notice board", accepts: ["control"] },
  ],
};
