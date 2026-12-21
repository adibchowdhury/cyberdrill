/**
 * Module 9 scenario. At Example Co (example.com) a caller claiming to be the Finance Director got
 * a password reset and a new MFA device from the help desk. The caller was an attacker. Phone
 * numbers use the fictional 555-01xx block and the one sign-in address is from the RFC 5737
 * documentation range 203.0.113.0/24.
 *
 * The truth: Maria Alvarez is on annual leave and never called. The call came in over an
 * outside trunk, with the caller ID shown as ext 4100 (the Meeting Room 4 phone) forged. The
 * "call-back" number the caller offered is the attacker's. The same caller also phoned Facilities
 * and Dev Patel in Accounts Payable earlier that morning.
 */

export const COMPANY = "Example Co";
export const HELP_DESK_EXT = "4200";

export type Person = {
  id: string;
  name: string;
  role: string;
  department: string;
  risk: "Standard" | "High-risk";
  riskNote: string;
  desk: string;
  mobile: string;
  email: string;
  manager: string;
  calendar: string;
};

export const PEOPLE: Person[] = [
  {
    id: "maria",
    name: "Maria Alvarez",
    role: "Finance Director",
    department: "Finance",
    risk: "High-risk",
    riskNote: "Can approve payments. Resets need her manager's approval.",
    desk: "4102",
    mobile: "+1 202 555 0188",
    email: "maria.alvarez@example.com",
    manager: "Peter Lindqvist",
    calendar: "Annual leave today and until Monday",
  },
  {
    id: "peter",
    name: "Peter Lindqvist",
    role: "Chief Financial Officer",
    department: "Finance",
    risk: "High-risk",
    riskNote: "Can approve payments. Resets need the CEO's approval.",
    desk: "4101",
    mobile: "+1 202 555 0112",
    email: "peter.lindqvist@example.com",
    manager: "Grace Okafor (CEO)",
    calendar: "In the office",
  },
  {
    id: "dev",
    name: "Dev Patel",
    role: "Accounts Payable Clerk",
    department: "Finance",
    risk: "Standard",
    riskNote: "Can enter supplier invoices and bank-detail changes for approval.",
    desk: "4155",
    mobile: "+1 202 555 0155",
    email: "dev.patel@example.com",
    manager: "Maria Alvarez",
    calendar: "In the office",
  },
  {
    id: "tom",
    name: "Tom Reyes",
    role: "Help Desk Agent",
    department: "IT",
    risk: "Standard",
    riskNote: "Can reset passwords and MFA for standard accounts.",
    desk: "4210",
    mobile: "+1 202 555 0121",
    email: "tom.reyes@example.com",
    manager: "Priya Nair",
    calendar: "In the office",
  },
  {
    id: "priya",
    name: "Priya Nair",
    role: "Help Desk Lead",
    department: "IT",
    risk: "Standard",
    riskNote: "Owns the reset procedure.",
    desk: "4200",
    mobile: "+1 202 555 0130",
    email: "priya.nair@example.com",
    manager: "Grace Okafor (CEO)",
    calendar: "In the office",
  },
];

export const CALL_NOTES = [
  "Reported by: Tom Reyes, help desk agent",
  "Contact: Phone, 10:42, caller ID shown as internal extension 4100",
  'Claimed identity: Maria Alvarez, Finance Director',
  'Request: Urgent password reset and MFA re-registration on a new phone, "locked out before a board meeting at 11:00"',
  "What the caller knew: Maria's job title, her manager's name and her start date",
  "What Tom did: asked security questions (date of birth, manager's name), reset the password, registered a new MFA device, and read the temporary password aloud to the caller",
  "Call-back number the caller gave Tom: +1 202 555 0171",
  'Tom\'s comment: "She sounded stressed and said the CFO would be furious if I made her wait."',
];

/** Numbers the learner can dial. Keys are digits only. */
export type DialNumber = { id: string; match: string[]; label: string; result: string; answered: boolean };

export const DIAL_PLAN: DialNumber[] = [
  {
    id: "caller-id",
    match: ["4100"],
    label: "Ext 4100 (the caller ID shown)",
    answered: false,
    result: "Ringing... no answer. Ext 4100 is the shared phone in Meeting Room 4 and nobody is in there.",
  },
  {
    id: "caller-supplied",
    match: ["12025550171", "2025550171"],
    label: "+1 202 555 0171 (the number the caller gave)",
    answered: true,
    result: 'Answered: "Hello, Maria Alvarez. Yes, that was me. I really am locked out, please finish the reset and don\'t involve anyone else."',
  },
  {
    id: "desk-record",
    match: ["4102"],
    label: "Ext 4102 (Maria's desk phone on record)",
    answered: false,
    result: "Ringing... no answer. Voicemail: \"You have reached Maria Alvarez. I am on annual leave.\"",
  },
  {
    id: "mobile-record",
    match: ["12025550188", "2025550188"],
    label: "+1 202 555 0188 (Maria's mobile on record)",
    answered: true,
    result: 'Answered by the real Maria Alvarez: "No, I haven\'t called the help desk. I\'m on leave, at the airport. I have not asked for any reset."',
  },
  {
    id: "peter-desk",
    match: ["4101"],
    label: "Ext 4101 (Peter Lindqvist, desk)",
    answered: true,
    result: 'Answered by Peter Lindqvist: "I haven\'t asked for anything for Maria and she is on leave. Do not reset anything. I do not approve this."',
  },
];

export const RECENT_NUMBERS = [
  { label: "Caller ID on the 10:42 call", digits: "4100" },
  { label: "Call-back number the caller gave", digits: "+1 202 555 0171" },
];

export type ChatReply = { id: string; reply: string };
export const CHAT_REPLIES: Record<string, string> = {
  peter:
    "Maria is on leave until Monday and I haven't asked for any reset. I do not approve this. Please lock anything that was changed and tell Security.",
  dev: "She phoned me at about 10:31 asking me to change the bank details on the Halstead Supplies invoice, and said Maria had approved it. I said I needed the approval in writing first, so I haven't changed anything. Should I keep it on hold?",
  tom: "I'm sorry. I think I got played. What do you need from me?",
  priya: "Thanks for picking this up. Keep me posted.",
  maria: "Auto-reply: I am on annual leave until Monday and will reply when I return.",
};

export type CallLogRow = { time: string; presented: string; origin: string; to: string; length: string; note: string };

export const CALL_LOG: CallLogRow[] = [
  { time: "08:55", presented: "ext 4101", origin: "internal", to: "ext 4102 (Maria Alvarez)", length: "0:41", note: "internal call" },
  { time: "09:20", presented: "ext 4155", origin: "internal", to: "ext 4101 (Peter Lindqvist)", length: "2:10", note: "internal call" },
  { time: "10:12", presented: "ext 4100", origin: "SIP trunk 2, +1 202 555 0143", to: "ext 4300 (Facilities desk)", length: "0:08", note: "hung up" },
  { time: "10:31", presented: "ext 4100", origin: "SIP trunk 2, +1 202 555 0143", to: "ext 4155 (Dev Patel)", length: "6:12", note: "answered" },
  { time: "10:42", presented: "ext 4100", origin: "SIP trunk 2, +1 202 555 0143", to: "ext 4210 (Tom Reyes, help desk)", length: "5:47", note: "answered" },
  { time: "10:44", presented: "ext 4210", origin: "internal", to: "ext 4100", length: "0:00", note: "no answer (Meeting Room 4)" },
  { time: "10:58", presented: "ext 4200", origin: "internal", to: "ext 4210 (Tom Reyes)", length: "0:35", note: "internal call" },
];

export type DeviceInfo = { id: string; label: string; added: string; genuine: boolean };
export type SignIn = { time: string; text: string };
export type AccountInfo = { id: string; name: string; devices: DeviceInfo[]; signins: SignIn[]; session: string };

export const ACCOUNTS: AccountInfo[] = [
  {
    id: "maria",
    name: "Maria Alvarez",
    session: "s-4471: finance portal and VPN, from 203.0.113.45 (never seen before), started 10:49",
    devices: [
      { id: "iphone", label: "iPhone, authenticator app", added: "14 Mar 2025", genuine: true },
      { id: "android", label: "Android phone, authenticator app", added: "Today 10:45, added in a help desk session", genuine: false },
    ],
    signins: [
      { time: "Yesterday 08:02", text: "Sign-in succeeded from 192.0.2.10 (office), iPhone approved" },
      { time: "Today 10:44", text: "Password reset by treyes (help desk)" },
      { time: "Today 10:45", text: "MFA method added: Android phone, by treyes (help desk)" },
      { time: "Today 10:49", text: "Sign-in succeeded from 203.0.113.45, new device, Android approved" },
      { time: "Today 10:52", text: "Finance portal: supplier bank-detail report viewed" },
    ],
  },
  {
    id: "peter",
    name: "Peter Lindqvist",
    session: "s-2210: finance portal, from 192.0.2.10 (office), started 08:30",
    devices: [{ id: "phone", label: "iPhone, authenticator app", added: "02 Feb 2025", genuine: true }],
    signins: [{ time: "Today 08:30", text: "Sign-in succeeded from 192.0.2.10 (office), iPhone approved" }],
  },
  {
    id: "tom",
    name: "Tom Reyes",
    session: "s-3305: help desk console, from 192.0.2.10 (office), started 08:12",
    devices: [{ id: "phone", label: "Hardware security key", added: "11 Nov 2025", genuine: true }],
    signins: [{ time: "Today 08:12", text: "Sign-in succeeded from 192.0.2.10 (office), security key" }],
  },
];

export const NOTIFY_TARGETS = [
  { id: "maria-work", label: "Maria's work email on record (maria.alvarez@example.com)", valid: true },
  { id: "maria-mobile", label: "Maria's mobile on record, by text message (+1 202 555 0188)", valid: true },
  { id: "caller-email", label: "The email address the caller offered (m.alvarez.fin@example.net)", valid: false },
  { id: "caller-number", label: "The number the caller gave (+1 202 555 0171)", valid: false },
];

export const AUDIENCES = [
  { id: "all", label: "All staff", valid: true },
  { id: "finance", label: "Finance, Accounts Payable and the help desk", valid: true },
  { id: "helpdesk", label: "Help desk only", valid: false },
  { id: "tom", label: "Tom Reyes only", valid: false },
];

export const REPLIES = [
  { id: "thank", label: "Thank Tom for reporting quickly, tell him what happened next, and make clear it will be handled without blame" },
  { id: "warn", label: "Tell Tom he broke the procedure and will get a formal warning" },
  { id: "none", label: "Say nothing to Tom until the investigation is finished" },
];

export const TECHNIQUES = [
  { id: "pretexting", label: "Pretexting: an invented story (locked out before a board meeting)", valid: true },
  { id: "vishing", label: "Vishing: the attempt was made by voice call", valid: true },
  { id: "smishing", label: "Smishing: the attempt used a text message", valid: false },
  { id: "baiting", label: "Baiting: a tempting item such as a USB drive was left behind", valid: false },
  { id: "bec", label: "Business email compromise: a payment change was requested by email", valid: false },
  { id: "fatigue", label: "MFA fatigue: repeated approval prompts were sent to the user", valid: false },
];

export const PRESSURES = [
  { id: "authority", label: "Authority: a director, with the CFO named as getting angry", valid: true },
  { id: "urgency", label: "Urgency: a meeting at 11:00", valid: true },
  { id: "familiarity", label: "Familiarity: inside knowledge such as the manager's name", valid: true },
  { id: "fear", label: "Fear of the account being closed for a security breach", valid: false },
  { id: "reward", label: "A prize offered for helping quickly", valid: false },
];

export const INSIDER_OPTIONS = [
  { id: "compromised", label: "A compromised insider: a legitimate account controlled by an outside attacker" },
  { id: "malicious", label: "A malicious insider: Maria acting deliberately for gain" },
  { id: "negligent", label: "A negligent insider: Maria carelessly emailing a file to the wrong person" },
  { id: "none", label: "No insider threat: the sign-in would use a new MFA device" },
];
