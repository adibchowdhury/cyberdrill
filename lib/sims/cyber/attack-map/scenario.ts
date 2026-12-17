/**
 * Scenario for module 2: the public incident report of a ransomware attack at a competitor
 * (a made-up freight company). Names are invented; nothing here is a real company.
 */
export const COMPANY = "Harlow Freight";

export type StageId = "recon" | "weaponization" | "delivery" | "exploitation" | "installation" | "c2" | "actions";

/** The seven stages of the Lockheed Martin Cyber Kill Chain, in order (lesson 2). */
export const STAGES: { id: StageId; name: string }[] = [
  { id: "recon", name: "Reconnaissance" },
  { id: "weaponization", name: "Weaponization" },
  { id: "delivery", name: "Delivery" },
  { id: "exploitation", name: "Exploitation" },
  { id: "installation", name: "Installation" },
  { id: "c2", name: "Command and control (C2)" },
  { id: "actions", name: "Actions on objectives" },
];

/** The 14 Enterprise ATT&CK tactics in matrix order (lesson 3), with the matrix's own one-line goals. */
export const TACTICS: { id: string; name: string; goal: string }[] = [
  { id: "reconnaissance", name: "Reconnaissance", goal: "Gathering information to plan an operation" },
  { id: "resource-development", name: "Resource Development", goal: "Establishing resources to support operations" },
  { id: "initial-access", name: "Initial Access", goal: "Trying to get into the network" },
  { id: "execution", name: "Execution", goal: "Trying to run malicious code" },
  { id: "persistence", name: "Persistence", goal: "Trying to maintain a foothold" },
  { id: "privilege-escalation", name: "Privilege Escalation", goal: "Trying to gain higher-level permissions" },
  { id: "defense-evasion", name: "Defense Evasion", goal: "Trying to avoid being detected" },
  { id: "credential-access", name: "Credential Access", goal: "Stealing account names and passwords" },
  { id: "discovery", name: "Discovery", goal: "Trying to figure out the environment" },
  { id: "lateral-movement", name: "Lateral Movement", goal: "Moving through the environment" },
  { id: "collection", name: "Collection", goal: "Gathering data of interest" },
  { id: "command-and-control", name: "Command and Control", goal: "Communicating with compromised systems to control them" },
  { id: "exfiltration", name: "Exfiltration", goal: "Stealing data" },
  { id: "impact", name: "Impact", goal: "Manipulating, interrupting or destroying systems and data" },
];

export type AttackEvent = {
  id: StageId;
  /** What the incident report says happened. The stage is the answer, so it is not shown. */
  text: string;
  /** The tactic that matches this activity. */
  tactic: string;
  /** A technique the lessons name for this activity, shown on the finished map. */
  technique?: string;
};

/** The report's findings, in the order the attack happened. */
export const EVENTS: AttackEvent[] = [
  {
    id: "recon",
    text: "Weeks before anything reached Harlow, someone collected the names, job titles and email address format of its accounts payable staff from the company website and a professional networking site.",
    tactic: "reconnaissance",
  },
  {
    id: "weaponization",
    text: "Investigators recovered the attachment and found it had been built outside Harlow's network: a fake invoice file with a script that downloads a second program when the file is opened.",
    tactic: "resource-development",
  },
  {
    id: "delivery",
    text: "On a Tuesday morning an email that looked like it came from a regular supplier reached three accounts payable staff. The fake invoice was attached.",
    tactic: "initial-access",
    technique: "T1566 Phishing",
  },
  {
    id: "exploitation",
    text: "One employee opened the attachment and agreed to enable its content. The script then ran under that employee's account on the laptop.",
    tactic: "execution",
    technique: "T1059 Command and Scripting Interpreter",
  },
  {
    id: "installation",
    text: "The script created a scheduled task that started the downloaded program again at every sign-in, so the attacker kept access after the laptop was restarted.",
    tactic: "persistence",
  },
  {
    id: "c2",
    text: "Two days later the laptop began contacting a server on the internet every few minutes, and that server sent back instructions.",
    tactic: "command-and-control",
  },
  {
    id: "actions",
    text: "Over the following weekend the files on Harlow's main file server were encrypted and a ransom note appeared. Backups kept on the same network were encrypted as well.",
    tactic: "impact",
    technique: "T1486 Data Encrypted for Impact",
  },
];

/** The order the report is shown to the learner (and the order they start in). */
export const SHUFFLED: StageId[] = ["actions", "delivery", "recon", "installation", "weaponization", "c2", "exploitation"];

export type ControlKind = "preventive" | "detective" | "response";

export type Control = {
  id: string;
  label: string;
  kind: ControlKind;
  /** The stages where the lessons place this control. */
  stages: StageId[];
};

/** Lesson 2 ("In practice") and lesson 5 ("Key ideas") place each control. */
export const CONTROLS: Control[] = [
  { id: "mail-filter", label: "Mail filter that blocks and quarantines suspicious attachments", kind: "preventive", stages: ["delivery"] },
  { id: "awareness", label: "Staff awareness training on reporting suspicious email", kind: "preventive", stages: ["delivery"] },
  { id: "patching", label: "Patching the software on every laptop", kind: "preventive", stages: ["exploitation"] },
  { id: "allowlisting", label: "Application allow-listing", kind: "preventive", stages: ["exploitation", "installation"] },
  { id: "edr", label: "Endpoint detection and response on every laptop and server", kind: "detective", stages: ["installation", "actions"] },
  { id: "least-privilege", label: "Least privilege, so one user's account cannot reach the file server", kind: "preventive", stages: ["installation", "actions"] },
  { id: "egress", label: "Egress filtering that only allows approved outbound destinations", kind: "preventive", stages: ["c2"] },
  { id: "dns-monitoring", label: "DNS monitoring that alerts on unusual domains", kind: "detective", stages: ["c2"] },
  { id: "network-monitoring", label: "Network monitoring that alerts on regular outbound beacons", kind: "detective", stages: ["c2"] },
  { id: "backups", label: "Tested offline backups", kind: "response", stages: ["actions"] },
  { id: "bigger-firewall", label: "A bigger firewall at the office edge", kind: "preventive", stages: [] },
];

export const GAP_ID = "gap";
export const GAP_LABEL = "No control available to us at this stage (report it as a gap)";

/** Stages that happen on the attacker's side, where the lessons give the defender no control. */
export const GAP_STAGES: StageId[] = ["recon", "weaponization"];
