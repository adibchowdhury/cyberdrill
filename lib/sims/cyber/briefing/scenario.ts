import type { CiaProperty, StatementKind } from "./types";

export const COMPANY = "Northgate Supplies Ltd";

export type Asset = {
  id: string;
  name: string;
  owner: string;
  description: string;
  /** What matters most, by the facts in the description. Never shown to the learner. */
  answer: Exclude<CiaProperty, "">;
  /** Words a briefing about this asset would use. */
  keywords: string[];
};

/** Each description supports exactly one best answer, using the lesson 2 examples. */
export const ASSETS: Asset[] = [
  {
    id: "payroll",
    name: "Payroll records",
    owner: "Dana Whitfield, HR",
    description:
      "Salaries, home addresses, tax codes and bank details of 48 staff. Payroll runs once a month and can slip a day without harm. Every figure is checked by two people before payment. If the file leaked, staff would be exposed to fraud and the company to a data protection complaint.",
    answer: "confidentiality",
    keywords: ["payroll"],
  },
  {
    id: "supplier-invoices",
    name: "Supplier invoices and bank details",
    owner: "Lucy Barnes, Accounts Payable",
    description:
      "The accounts payable system holds every supplier's invoice and the bank account the next payment run will use. Amounts and account numbers are of little interest to outsiders, but if one is changed without anyone noticing, the money goes to the wrong place and is very hard to recover.",
    answer: "integrity",
    keywords: ["invoice"],
  },
  {
    id: "web-shop",
    name: "Customer order website",
    owner: "Sam Okafor, IT",
    description:
      "Trade customers place orders on it at any hour, and it takes about a third of the company's sales. Prices and products on it are public. Every hour it is offline, orders are lost to competitors.",
    answer: "availability",
    keywords: ["website", "web site", "order site", "web shop", "webshop", "online shop"],
  },
  {
    id: "price-list",
    name: "Published trade price list",
    owner: "Marcus Hale, Sales",
    description:
      "A PDF anyone can download from the website. It is not secret. If someone altered a price on the copy customers download, the company would be held to the wrong price or lose customers' trust, and it might not notice for weeks.",
    answer: "integrity",
    keywords: ["price list", "pricelist", "prices"],
  },
  {
    id: "contracts",
    name: "Customer contract terms",
    owner: "Marcus Hale, Sales",
    description:
      "Negotiated discounts and delivery terms for the 30 largest customers. A competitor who saw them could undercut the company. The files are used a few times a week and are backed up every night.",
    answer: "confidentiality",
    keywords: ["contract"],
  },
];

export type Statement = { id: string; text: string; answer: Exclude<StatementKind, ""> };

/** The invoice fraud case: one threat, three weaknesses, the risk they create, and two controls. */
export const CASE_TITLE = "Invoice fraud against Accounts Payable";
export const CASE_STORY = [
  "Last month a supplier called Harbourside Packaging, which Northgate has paid for six years, received a payment that was supposed to be theirs and never arrived. It later emerged that someone emailed Accounts Payable from a look-alike address, claimed Harbourside had changed bank, and the change was made the same afternoon. The loss was caught only when Harbourside chased the invoice.",
  "Accounts Payable has asked what it could have done differently. The statements below were written down in the review. Sort each one into the term the lesson uses for it.",
];
export const STATEMENTS: Statement[] = [
  { id: "fraudster", text: "A criminal who sends emails pretending to be a regular supplier to get bank details changed.", answer: "threat" },
  { id: "no-callback", text: "Staff can change a supplier's bank details after an email request alone, with no check by another route.", answer: "vulnerability" },
  { id: "no-mfa", text: "The shared Accounts Payable mailbox and the accounting system sign in with a password only.", answer: "vulnerability" },
  { id: "unpatched", text: "The accounting software is two versions behind the vendor's latest release.", answer: "vulnerability" },
  { id: "loss", text: "A payment run could send a supplier's money to a criminal's account: fairly likely given the gaps above, and a large loss when it happens.", answer: "risk" },
  { id: "callback-rule", text: "A rule that bank detail changes are confirmed by phoning the supplier on the number already on file.", answer: "control" },
  { id: "change-alert", text: "An automatic alert to the finance manager whenever a supplier's bank details change.", answer: "control" },
];
export const STATEMENT_KINDS: { id: Exclude<StatementKind, "">; label: string }[] = [
  { id: "threat", label: "Threat" },
  { id: "vulnerability", label: "Vulnerability" },
  { id: "risk", label: "Risk" },
  { id: "control", label: "Control" },
];

export type Control = {
  id: string;
  name: string;
  layer: string;
  kind: "Administrative" | "Technical" | "Physical";
  role: "Preventive" | "Detective" | "Corrective";
  effect: string;
  /** Words a briefing would use to recommend it. */
  keywords: string[];
  /** Whether it reduces the invoice fraud risk. */
  fits: boolean;
};

export const CONTROLS: Control[] = [
  {
    id: "callback",
    name: "Call-back rule for bank detail changes",
    layer: "Policies and procedures",
    kind: "Administrative",
    role: "Preventive",
    effect: "A change is made only after staff phone the supplier on the number already on file.",
    keywords: ["call-back","call back","callback","phone","phoning","ring"],
    fits: true,
  },
  {
    id: "dual-approval",
    name: "Two-person approval of every payment run",
    layer: "Policies and procedures",
    kind: "Administrative",
    role: "Preventive",
    effect: "A second person reviews the run and any changed bank details before money leaves.",
    keywords: ["two-person","two person","second person","dual","approval","approve"],
    fits: true,
  },
  {
    id: "mfa",
    name: "Multi-factor authentication on the mailbox and accounting system",
    layer: "Identity and access",
    kind: "Technical",
    role: "Preventive",
    effect: "A stolen or guessed password is no longer enough to sign in to either.",
    keywords: ["multi-factor","multifactor","mfa","two-factor","2fa"],
    fits: true,
  },
  {
    id: "change-alert",
    name: "Alert on supplier bank detail changes",
    layer: "Application",
    kind: "Technical",
    role: "Detective",
    effect: "The finance manager is told within minutes of any change, so a wrong one can be stopped before the next run.",
    keywords: ["alert"],
    fits: true,
  },
  {
    id: "backups",
    name: "Nightly verified backups of the accounting database",
    layer: "Data",
    kind: "Technical",
    role: "Corrective",
    effect: "The database can be restored after loss or corruption. It does not stop a payment made on a bad instruction.",
    keywords: ["backup"],
    fits: false,
  },
  {
    id: "badges",
    name: "Badge readers on the server room door",
    layer: "Physical security",
    kind: "Physical",
    role: "Preventive",
    effect: "Only authorised staff can walk into the server room.",
    keywords: ["badge"],
    fits: false,
  },
  {
    id: "guest-wifi",
    name: "Separate guest Wi-Fi network for visitors",
    layer: "Network",
    kind: "Technical",
    role: "Preventive",
    effect: "Visitors' devices cannot reach internal systems.",
    keywords: ["guest"],
    fits: false,
  },
];
