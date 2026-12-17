import type { AccountDecision, PatchVerdict, Right, ServiceStartup } from "./types";

/**
 * A fictional standard laptop image for Northfield Supplies. Names, dates and
 * update numbers are invented for the exercise. The review date is Tuesday 15 December 2026.
 */
export const COMPANY = "Northfield Supplies";
export const IMAGE_NAME = "NFS-LAPTOP-IMG-2026-12";
export const REVIEW_DATE = "2026-12-15";
export const SHARED_FOLDER = "C:\\Data\\Finance";

export type Account = {
  id: string;
  name: string;
  purpose: string;
  groups: string[];
  enabled: boolean;
  /** The decision the lessons support. */
  correct: AccountDecision;
  why: string;
};

export const ACCOUNTS: Account[] = [
  {
    id: "administrator",
    name: "Administrator",
    purpose: "Built-in administrator account",
    groups: ["Administrators"],
    enabled: true,
    correct: "disable",
    why: "A well-known built-in account that nobody on the staff should sign in with. It is enabled in this image and its password is the same on all 200 laptops.",
  },
  {
    id: "itadmin",
    name: "itadmin",
    purpose: "Used by IT Support to manage the laptop; staff do not know the password",
    groups: ["Administrators"],
    enabled: true,
    correct: "keep",
    why: "A named administrator account for IT work. This is what the Administrators group is for.",
  },
  {
    id: "setup",
    name: "imaging-setup",
    purpose: "Used by the deployment task sequence while building the image",
    groups: ["Administrators"],
    enabled: true,
    correct: "disable",
    why: "Only needed while the image is built. Its password is written in the deployment guide. An unused account with administrator rights should be disabled.",
  },
  {
    id: "svc-backup",
    name: "svc-backup",
    purpose: "Service account for the nightly backup agent; it only needs to read files",
    groups: ["Administrators"],
    enabled: true,
    correct: "remove-admin",
    why: "The service still has to work, so the account stays, but it needs backup rights and not full administrator rights. Service accounts get minimal rights.",
  },
  {
    id: "staff",
    name: "staff-user",
    purpose: "The everyday account the employee signs in with",
    groups: ["Administrators", "Users"],
    enabled: true,
    correct: "remove-admin",
    why: "Working as an administrator all day lets any malware the user runs change the whole laptop. The employee keeps the account but not the administrator rights.",
  },
  {
    id: "guest",
    name: "Guest",
    purpose: "Built-in guest account",
    groups: ["Guests"],
    enabled: false,
    correct: "keep",
    why: "Already disabled and not in a privileged group. Nothing to change.",
  },
];

export type AclEntry = {
  id: string;
  who: string;
  kind: "group" | "user" | "builtin";
  right: Exclude<Right, "">;
  /** The right this entry should have after the review ("remove" deletes it). */
  correct: Exclude<Right, "">;
  note: string;
};

export const ACL_ENTRIES: AclEntry[] = [
  { id: "system", who: "NT AUTHORITY\\SYSTEM", kind: "builtin", right: "full", correct: "full", note: "The operating system itself needs this." },
  { id: "admins", who: "BUILTIN\\Administrators", kind: "builtin", right: "full", correct: "full", note: "IT can manage the folder." },
  { id: "everyone", who: "Everyone", kind: "builtin", right: "modify", correct: "remove", note: "Anyone who can reach the laptop, including accounts that have nothing to do with Finance, can change these files." },
  { id: "jlee", who: "NFS\\jlee", kind: "user", right: "full", correct: "remove", note: "One person was given access directly. Access should come through the group, and Full control lets her change who else has access." },
  { id: "finance", who: "NFS\\Finance-Staff", kind: "group", right: "modify", correct: "modify", note: "The group that works on these files. Modify is the right they need." },
  { id: "auditors", who: "NFS\\Auditors", kind: "group", right: "modify", correct: "read", note: "Auditors review the files and never change them." },
];

export type ServiceRow = {
  id: string;
  display: string;
  name: string;
  status: "Running" | "Stopped";
  startup: Exclude<ServiceStartup, "">;
  account: string;
  listening: string;
  /** Whether the lessons support disabling it on a staff laptop. */
  needed: boolean;
  note: string;
};

export const SERVICES: ServiceRow[] = [
  { id: "tlntsvr", display: "Telnet", name: "TlntSvr", status: "Running", startup: "automatic", account: "NT AUTHORITY\\LocalService", listening: "TCP 23", needed: false, note: "Lets people sign in remotely over an unencrypted connection. Nobody at Northfield uses it." },
  { id: "simptcp", display: "Simple TCP/IP Services", name: "simptcp", status: "Running", startup: "automatic", account: "LocalSystem", listening: "TCP 7, 9, 13, 17, 19", needed: false, note: "Old test services such as echo and daytime. Not used by any Northfield application." },
  { id: "ftpsvc", display: "Microsoft FTP Service", name: "FTPSVC", status: "Running", startup: "automatic", account: "LocalSystem", listening: "TCP 21", needed: false, note: "Left over from the vendor's demo software. Sends passwords unencrypted; no staff laptop should host files over FTP." },
  { id: "remotereg", display: "Remote Registry", name: "RemoteRegistry", status: "Running", startup: "automatic", account: "NT AUTHORITY\\LocalService", listening: "none (named pipe)", needed: false, note: "Lets remote users read and change the registry. IT Support does not manage laptops this way." },
  { id: "spooler", display: "Print Spooler", name: "Spooler", status: "Running", startup: "automatic", account: "LocalSystem", listening: "none", needed: true, note: "Staff print to the floor printers every day. Disabling it would stop all printing." },
  { id: "mpssvc", display: "Windows Defender Firewall", name: "mpssvc", status: "Running", startup: "automatic", account: "NT AUTHORITY\\LocalService", listening: "none", needed: true, note: "The host firewall." },
  { id: "windefend", display: "Microsoft Defender Antivirus Service", name: "WinDefend", status: "Running", startup: "automatic", account: "LocalSystem", listening: "none", needed: true, note: "The laptop's antivirus." },
  { id: "eventlog", display: "Windows Event Log", name: "EventLog", status: "Running", startup: "automatic", account: "NT AUTHORITY\\LocalService", listening: "none", needed: true, note: "Records the security events defenders investigate later." },
  { id: "wuauserv", display: "Windows Update", name: "wuauserv", status: "Running", startup: "manual", account: "LocalSystem", listening: "none", needed: true, note: "Downloads and installs updates." },
  { id: "dnscache", display: "DNS Client", name: "Dnscache", status: "Running", startup: "automatic", account: "NT AUTHORITY\\NetworkService", listening: "none", needed: true, note: "Name resolution; the laptop cannot reach anything by name without it." },
];

export type PatchItem = {
  id: string;
  name: string;
  installed: string;
  available: string;
  note: string;
  correct: Exclude<PatchVerdict, "">;
};

/** What `Get-HotFix`, the installed-software list and the update history show on the image. */
export const PATCH_ITEMS: PatchItem[] = [
  {
    id: "os",
    name: "Windows 11 Pro 24H2 monthly cumulative update",
    installed: "2026-11 (installed 2026-11-18)",
    available: "2026-12, released Tuesday 2026-12-08 (Patch Tuesday), not installed",
    note: "The December security update has been out for a week and the image does not have it.",
    correct: "missing",
  },
  {
    id: "defender",
    name: "Microsoft Defender security intelligence",
    installed: "2026-12-15 (today)",
    available: "same",
    note: "Updates itself through its own channel and is current.",
    correct: "current",
  },
  {
    id: "browser",
    name: "Web browser",
    installed: "A version released 2026-09-30",
    available: "Two newer releases, the last one a security update from 2026-12-02",
    note: "Browsers face the internet all day, so a missing security release matters.",
    correct: "missing",
  },
  {
    id: "dotnet",
    name: ".NET Desktop Runtime 8",
    installed: "Installed through the 2026-11 update",
    available: "Nothing newer",
    note: "Nothing to do.",
    correct: "current",
  },
  {
    id: "driver",
    name: "Network adapter driver",
    installed: "Update installed 2026-12-10",
    available: "Reboot required to finish",
    note: "Windows reports that a restart is pending. Until the laptop restarts, the old driver code is still loaded.",
    correct: "reboot",
  },
  {
    id: "legacy",
    name: "Legacy label-printer software (vendor stopped support in 2024)",
    installed: "Version 4.2",
    available: "The vendor publishes no more updates",
    note: "Still used by two staff. No fixes will ever come for it.",
    correct: "end-of-life",
  },
];

export const UPDATE_SETTING = "Updates are paused until 2027-01-05 (set while the image was being built).";

export type TaskLabel = { value: string; label: string };
export const ACCOUNT_CHOICES: TaskLabel[] = [
  { value: "keep", label: "Keep as it is" },
  { value: "remove-admin", label: "Remove from Administrators" },
  { value: "disable", label: "Disable the account" },
];
export const RIGHT_CHOICES: TaskLabel[] = [
  { value: "full", label: "Full control" },
  { value: "modify", label: "Modify" },
  { value: "read", label: "Read" },
  { value: "remove", label: "Remove the entry" },
];
export const STARTUP_CHOICES: TaskLabel[] = [
  { value: "automatic", label: "Automatic" },
  { value: "manual", label: "Manual" },
  { value: "disabled", label: "Disabled" },
];
export const PATCH_CHOICES: TaskLabel[] = [
  { value: "current", label: "Up to date" },
  { value: "missing", label: "Update missing" },
  { value: "reboot", label: "Restart pending" },
  { value: "end-of-life", label: "End of life: no more updates" },
];
