import type { FrameworkKind, FunctionId, LayerKind, SafeguardStatus } from "./types";

export const COMPANY = "Ashdown Logistics Ltd";
/** The date on the engagement. Review dates are checked against it. */
export const TODAY = "2027-01-18";

export const PROFILE: { item: string; detail: string }[] = [
  { item: "Staff", detail: "50 people, almost all in one office. Company laptops only; nobody works from home." },
  { item: "Security staff", detail: "None. A part-time IT contractor (Priya Nair, two days a week) looks after laptops, the two servers and the firewall." },
  { item: "Payments", detail: "No card payments taken. Customers pay by bank transfer." },
  { item: "Budget", detail: "Modest. Nothing is set aside for an external audit this year." },
  { item: "Written rules", detail: "None. The board asked in December what the company is doing about security and nobody could answer." },
  { item: "Recent events", detail: "In November the file server stopped for a day and nobody knew who should decide what to do or whom to call. The finance login is shared by three people." },
  { item: "Customer pressure", detail: "Northgate Retail's procurement team asked: \"Are you ISO/IEC 27001 certified? If not, tell us what you follow today and when you plan to certify.\" Their contract does not make certification a condition." },
];

export const PEOPLE = [
  { id: "helen", name: "Helen Cho", role: "Managing Director", employee: true },
  { id: "sam", name: "Sam Okafor", role: "Operations Manager", employee: true },
  { id: "dana", name: "Dana Whitfield", role: "HR Manager", employee: true },
  { id: "lucy", name: "Lucy Barnes", role: "Finance Manager", employee: true },
  { id: "priya", name: "Priya Nair", role: "IT contractor (part-time, external)", employee: false },
];

export type Framework = { id: string; name: string; detail: string; kind: Exclude<FrameworkKind, ""> };

/** Kinds follow lessons 1, 2, 3 and 4. */
export const FRAMEWORKS: Framework[] = [
  { id: "csf", name: "NIST Cybersecurity Framework 2.0", detail: "Six Functions: Govern, Identify, Protect, Detect, Respond, Recover. Free. Written for any size of organisation.", kind: "guidance" },
  { id: "cis", name: "CIS Critical Security Controls v8.1", detail: "18 prioritised Controls. Implementation Group 1 is \"essential cyber hygiene\" for small organisations with limited security staff.", kind: "guidance" },
  { id: "iso", name: "ISO/IEC 27001", detail: "Requirements for an information security management system. An accredited certification body audits you and issues a certificate.", kind: "certifiable" },
  { id: "soc2", name: "SOC 2", detail: "An independent auditor's report against criteria set by the AICPA. Often requested from software and cloud providers.", kind: "attestation" },
  { id: "pci", name: "PCI DSS", detail: "Required by card brands and acquirers of organisations that handle payment card data.", kind: "contractual" },
];

export const KIND_LABELS: { id: Exclude<FrameworkKind, "">; label: string }[] = [
  { id: "guidance", label: "Voluntary guidance" },
  { id: "certifiable", label: "Certifiable standard" },
  { id: "attestation", label: "Attestation report" },
  { id: "contractual", label: "Contractual requirement" },
];

/** The starting frameworks the firm can reasonably recommend. */
export const PICKABLE = ["csf", "cis", "iso", "soc2", "pci"];
export const ACCEPTED_PICKS = ["csf", "cis"];

export type Reason = { id: string; text: string; sound: boolean };

export const REASONS: Reason[] = [
  { id: "no-requirement", text: "No customer, regulator or contract requires a certificate from us this year.", sound: true },
  { id: "size", text: "It is sized for a small firm with no security staff and can be adopted in steps.", sound: true },
  { id: "free-no-audit", text: "It needs no certification body, so the audit budget we do not have is not needed.", sound: true },
  { id: "later", text: "We can still aim for ISO/IEC 27001 later, once the basics are in place.", sound: true },
  { id: "guarantee", text: "Once we meet it, the company cannot be breached.", sound: false },
  { id: "nist-cert", text: "NIST will certify us as \"CSF compliant\".", sound: false },
  { id: "iso-now", text: "Northgate Retail will drop us unless we hold ISO/IEC 27001 now.", sound: false },
  { id: "card", text: "We must follow it because we take card payments.", sound: false },
];

export const FUNCTIONS: { id: FunctionId; name: string; summary: string }[] = [
  { id: "govern", name: "Govern", summary: "Strategy, roles, policy and oversight" },
  { id: "identify", name: "Identify", summary: "Finding assets and risks" },
  { id: "protect", name: "Protect", summary: "Safeguards that stop or limit harm" },
  { id: "detect", name: "Detect", summary: "Spotting problems" },
  { id: "respond", name: "Respond", summary: "Handling an incident" },
  { id: "recover", name: "Recover", summary: "Getting back to normal" },
];

export type Practice = { id: string; text: string; fn: FunctionId };

/** What Ashdown does today. The mapping follows lesson 2: asset inventory is Identify, log and alert watching is Detect, tested backups are Recover. */
export const PRACTICES: Practice[] = [
  { id: "asset-list", text: "Priya keeps a spreadsheet of every laptop, server and phone and updates it at each purchase and leaver.", fn: "identify" },
  { id: "risk-walk", text: "Each January Helen and Sam list the systems the business cannot run without (orders, finance, email).", fn: "identify" },
  { id: "mfa-email", text: "Email sign-in requires a code from an authenticator app.", fn: "protect" },
  { id: "disk-encryption", text: "Every laptop has full-disk encryption turned on.", fn: "protect" },
  { id: "leavers", text: "A leaver checklist makes Priya disable accounts and collect devices on the last day.", fn: "protect" },
  { id: "av-console", text: "Priya reads the antivirus console alerts each morning she is in.", fn: "detect" },
  { id: "backup", text: "Nightly backups of the file server and finance system go to a cloud storage service.", fn: "recover" },
  { id: "contract-it", text: "The IT contractor's agreement says who to call for hardware failure.", fn: "recover" },
];

export type Safeguard = { id: string; name: string; evidence: string; answer: Exclude<SafeguardStatus, ""> };

/** The first wins listed for a small company in lesson 3. Counting follows the lesson: a safeguard is done only when it is configured and working. */
export const SAFEGUARDS: Safeguard[] = [
  { id: "assets", name: "Asset list (Control 1)", evidence: "Spreadsheet of laptops, servers and phones, updated at each purchase and leaver. Last updated last week.", answer: "done" },
  { id: "software", name: "Software list (Control 2)", evidence: "No list. Staff install what they need. Priya has never counted the programs on the servers.", answer: "not-done" },
  { id: "mfa", name: "MFA on important accounts (Control 6)", evidence: "Required for email. Not turned on for the finance system or the firewall's remote administration, the two accounts that can move money or open the network.", answer: "partly" },
  { id: "updates", name: "Automatic updates", evidence: "Windows Update runs on the 50 laptops. The two servers and the firewall have not been patched for 14 months.", answer: "partly" },
  { id: "backups", name: "Backups that are tested", evidence: "Nightly backups run and report success. A restore has never been tried, not even of one file.", answer: "partly" },
  { id: "leavers", name: "Remove access when someone leaves (Control 5)", evidence: "Written checklist. The last four leavers had every account disabled on their final day, confirmed from the admin console.", answer: "done" },
];

export const STATUS_LABELS: { id: Exclude<SafeguardStatus, "">; label: string }[] = [
  { id: "done", label: "Done" },
  { id: "partly", label: "Partly done" },
  { id: "not-done", label: "Not done" },
];

export type Outcome = { id: string; text: string; fn: FunctionId };

/** Outcomes the learner can add to the Target Profile. Each belongs to one CSF Function. */
export const OUTCOMES: Outcome[] = [
  { id: "g-owner", text: "A named person is accountable for security and reports to the board", fn: "govern" },
  { id: "g-policy", text: "Security policies are written, approved by management and reviewed", fn: "govern" },
  { id: "i-software", text: "Software in use is inventoried", fn: "identify" },
  { id: "p-patch", text: "Servers and network devices are patched on a schedule", fn: "protect" },
  { id: "d-logs", text: "Logs from key systems are collected and someone reviews them", fn: "detect" },
  { id: "r-plan", text: "An incident response plan names roles and who to call", fn: "respond" },
  { id: "r-comms", text: "Incident communications to staff and customers are planned", fn: "respond" },
  { id: "rc-test", text: "Backups are restored in a test and the result recorded", fn: "recover" },
];

export type PolicyEntry = { id: string; name: string; why: string; wanted: boolean; keywords: string[] };

/** Lesson 5: a sensible first five are acceptable use, access control and passwords, incident response, backup and recovery, and patching. */
export const POLICIES: PolicyEntry[] = [
  { id: "aup", name: "Acceptable use", why: "Nothing is written down about how staff may use company systems.", wanted: true, keywords: ["email", "laptop", "software", "system", "device", "internet", "personal"] },
  { id: "access", name: "Access control and passwords", why: "Three people share the finance login and MFA is not on the finance system.", wanted: true, keywords: ["password", "mfa", "multi-factor", "account", "sign in", "sign-in", "login"] },
  { id: "incident", name: "Incident response", why: "In November nobody knew who should decide or whom to call.", wanted: true, keywords: ["report", "incident", "call", "contact", "decide", "lead"] },
  { id: "backup", name: "Backup and recovery", why: "Backups run but a restore has never been tested.", wanted: true, keywords: ["backup", "restore", "recover", "test"] },
  { id: "patch", name: "Patch and vulnerability management", why: "The servers and firewall have not been patched for 14 months.", wanted: true, keywords: ["patch", "update", "vulnerab", "firmware"] },
  { id: "remote", name: "Remote work", why: "Nobody works from home; every laptop stays in the office network.", wanted: false, keywords: [] },
  { id: "byod", name: "Bring your own device (BYOD)", why: "Only company laptops are used.", wanted: false, keywords: [] },
  { id: "classification", name: "Information classification and handling", why: "Useful soon, but it is not what caused the recent problems.", wanted: false, keywords: [] },
  { id: "supplier", name: "Third-party and supplier security", why: "Worth adding as the company grows, after the basics.", wanted: false, keywords: [] },
  { id: "retention", name: "Data retention", why: "Worth adding as the company grows, after the basics.", wanted: false, keywords: [] },
];

export const SCOPES = [
  { id: "", label: "Choose…" },
  { id: "all-staff", label: "All staff and contractors" },
  { id: "it", label: "The IT contractor only" },
  { id: "managers", label: "Managers only" },
];

export type SampleDocument = { id: string; text: string; answer: Exclude<LayerKind, ""> };

/** The four examples of lesson 5. */
export const DOCUMENTS: SampleDocument[] = [
  { id: "mfa-policy", text: "\"All remote access requires multi-factor authentication.\"", answer: "policy" },
  { id: "mfa-standard", text: "\"MFA must use an authenticator app or a security key, not SMS.\"", answer: "standard" },
  { id: "reset-steps", text: "\"1. Call the person back on the number in the staff directory. 2. Ask two questions only they can answer. 3. Reset the password and require a change at next sign-in. 4. Record the reset in the log.\"", answer: "procedure" },
  { id: "lock-screen", text: "\"Staff are encouraged to lock their screen whenever they leave their desk.\"", answer: "guideline" },
];

export const LAYER_LABELS: { id: Exclude<LayerKind, "">; label: string }[] = [
  { id: "policy", label: "Policy" },
  { id: "standard", label: "Standard" },
  { id: "procedure", label: "Procedure" },
  { id: "guideline", label: "Guideline" },
];

export const VAGUE_WORDS = ["appropriate", "adequate", "reasonable", "suitable", "as needed"];
