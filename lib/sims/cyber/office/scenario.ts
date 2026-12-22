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

/**
 * Where things are, in metres: x east, z south (towards the camera), y up. The office is the HackLynx
 * office kit (`components/scenes/hacklynx-office/`), whose centre is at x 7, z 5 here: the HR, Finance and
 * server rooms along the north wall, reception and the lobby inside the west door, open-plan desks to the east.
 */
export const OFFICE_SCENE: SceneSpec = {
  slots: [
    { id: "tag-cabinet", x: 1.05, y: 2.7, z: 3.43, label: "Payroll cabinet: property tag", accepts: ["tag"] },
    { id: "tag-pc", x: 7.56, y: 2.85, z: 1.95, label: "Accounts Payable PC: property tag", accepts: ["tag"] },
    { id: "tag-rack", x: 12.08, y: 2.85, z: 1.85, label: "Server rack: property tag", accepts: ["tag"] },
    { id: "c-door", x: 0.08, y: 1.2, z: 6.9, label: "Front door", accepts: ["control"] },
    { id: "c-lobby", x: 0.15, y: 2.55, z: 4.6, label: "Lobby wall", accepts: ["control"] },
    { id: "c-cabinet", x: 1.5, y: 0.92, z: 3.78, label: "Payroll cabinet front", accepts: ["control"] },
    { id: "c-pc", x: 7.56, y: 0.95, z: 2.55, label: "Accounts Payable PC", accepts: ["control"], capacity: 2 },
    { id: "c-rack", x: 12.08, y: 0.6, z: 2.5, label: "Server rack", accepts: ["control"], capacity: 2 },
    { id: "c-router", x: 3.05, y: 1.1, z: 6.12, label: "Internet router", accepts: ["control"] },
    { id: "c-board", x: 5.1, y: 1.5, z: 4.45, label: "Staff notice board", accepts: ["control"] },
  ],
};

/** Everything in the office the learner can click, with the point its numbered pin stands on. */
export const OBJECTS: { id: string; label: string; at: [number, number, number] }[] = [
  { id: "payroll-cabinet", label: "Payroll cabinet", at: [1.05, 1.02, 3.43] },
  { id: "finance-pc", label: "Accounts Payable PC", at: [7.56, 1.16, 2.06] },
  { id: "server-rack", label: "Server rack", at: [12.68, 1.0, 2.19] },
  { id: "sticky-note", label: "Yellow note on the Accounts Payable desk", at: [8.38, 1.0, 1.91] },
  { id: "visitor", label: "Visitor in a hi-vis vest", at: [1.0, 1.75, 8.05] },
  { id: "visitor-log", label: "Visitor book", at: [1.55, 1.06, 6.62] },
  { id: "router", label: "Internet router", at: [3.05, 1.1, 6.12] },
  { id: "plant", label: "Lobby plant", at: [4.21, 1.5, 9.19] },
];
