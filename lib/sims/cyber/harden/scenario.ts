import type { AuditSetting, Machine } from "./types";

/** Northfield Supplies is fictional. */
export const COMPANY = "Northfield Supplies";
export const HOST = "FIN-WS07";
export const DOMAIN = "NORTHFIELD";
export const BACKUP_ACCOUNT = `${HOST}\\svc-backup`;
export const EXCEPTION_OWNERS = ["IT Operations", "Finance (Rita Gomez)", "The user of the workstation", "Nobody"];
export const RECOVERY_KEY_OPTIONS = [
  { id: "entra", label: "Saved to Microsoft Entra ID", valid: true },
  { id: "ad", label: "Saved to Active Directory", valid: true },
  { id: "vault", label: "Printed and kept in the IT safe", valid: true },
  { id: "desktop", label: "Saved in a text file on this workstation's desktop", valid: false },
  { id: "none", label: "Not saved yet", valid: false },
];

export const ALLOWED_ADMINS = [`${HOST}\\Administrator`, `${DOMAIN}\\Domain Admins`, BACKUP_ACCOUNT];
export const EXTRA_ADMINS = [`${DOMAIN}\\rgomez`, `${DOMAIN}\\jsmith`, `${DOMAIN}\\finance-temp`];

/** Audit subcategories `auditpol` can show. Only the first three are on the baseline. */
export const AUDIT_CATEGORIES: { category: string; subcategories: string[] }[] = [
  { category: "Account Logon", subcategories: ["Credential Validation"] },
  { category: "Account Management", subcategories: ["Security Group Management", "User Account Management"] },
  { category: "Detailed Tracking", subcategories: ["Process Creation"] },
  { category: "Logon/Logoff", subcategories: ["Logon", "Logoff", "Account Lockout", "Special Logon"] },
];

export function initialMachine(): Machine {
  const audit: Record<string, AuditSetting> = {
    "Credential Validation": "none",
    "Security Group Management": "success",
    "User Account Management": "success",
    "Process Creation": "none",
    Logon: "success",
    Logoff: "success",
    "Account Lockout": "success",
    "Special Logon": "success",
  };
  return {
    admins: [
      { name: `${HOST}\\Administrator`, kind: "User", source: "Local" },
      { name: `${DOMAIN}\\Domain Admins`, kind: "Group", source: "ActiveDirectory" },
      { name: `${DOMAIN}\\rgomez`, kind: "User", source: "ActiveDirectory" },
      { name: `${DOMAIN}\\jsmith`, kind: "User", source: "ActiveDirectory" },
      { name: `${DOMAIN}\\finance-temp`, kind: "User", source: "ActiveDirectory" },
      { name: BACKUP_ACCOUNT, kind: "User", source: "Local" },
    ],
    users: [
      { name: "Administrator", enabled: false, lastLogon: "", description: "Built-in account for administering the computer/domain" },
      { name: "DefaultAccount", enabled: false, lastLogon: "", description: "A user account managed by the system." },
      { name: "Guest", enabled: true, lastLogon: "12/9/2026 3:12:40 PM", description: "Built-in account for guest access to the computer/domain" },
      { name: "svc-backup", enabled: true, lastLogon: "12/17/2026 1:00:03 AM", description: "Runs the nightly backup service (owner: IT Operations)" },
      { name: "WDAGUtilityAccount", enabled: false, lastLogon: "", description: "A user account managed and used by the system for Windows Defender Application Guard scenarios." },
    ],
    audit,
    password: { minLength: 8, maxAge: 42, minAge: 1, history: 24, lockoutThreshold: null, lockoutDuration: 30, lockoutWindow: 30 },
    bitlocker: { protectors: [], encrypted: false },
    firewall: [
      { name: "Domain", enabled: true, inbound: "Block" },
      { name: "Private", enabled: true, inbound: "Block" },
      { name: "Public", enabled: false, inbound: "Allow" },
    ],
    defender: { service: true, realTime: true, tamper: true },
    smb1: false,
  };
}

export type Reason = { id: string; label: string; valid: boolean };
export type BaselineRow = {
  id: string;
  setting: string;
  baseline: string;
  /** What the learner finds on the machine at the start, in words. */
  found: string;
  /** The verdict the learner should record. */
  verdict: "pass" | "fixed" | "exception";
  /** Which console reads show this row's value. */
  readBy: string;
  met: (machine: Machine) => boolean;
  reasons: Reason[];
};

const has = (machine: Machine, name: string) => machine.admins.some((member) => member.name.toLowerCase() === name.toLowerCase());
const audit = (machine: Machine, sub: string) => machine.audit[sub];
const pw = (machine: Machine) => machine.password;

export const ROWS: BaselineRow[] = [
  {
    id: "admins",
    setting: "Local Administrators members",
    baseline: "Only IT-managed accounts: the built-in Administrator, Domain Admins and approved service accounts",
    found: "Three daily-use domain accounts (rgomez, jsmith, finance-temp) are administrators",
    verdict: "fixed",
    readBy: "Get-LocalGroupMember -Group \"Administrators\"",
    met: (machine) => EXTRA_ADMINS.every((name) => !has(machine, name)) && has(machine, `${DOMAIN}\\Domain Admins`),
    reasons: [
      { id: "privilege", label: "Least privilege: malware run by a daily account cannot change the system", valid: true },
      { id: "speed", label: "It makes the workstation faster", valid: false },
      { id: "backup", label: "It stops the backup running", valid: false },
    ],
  },
  {
    id: "backup",
    setting: "svc-backup in Administrators",
    baseline: "Service accounts are not local administrators unless a documented exception exists",
    found: "svc-backup is an administrator because the nightly backup agent runs as it",
    verdict: "exception",
    readBy: "Get-LocalGroupMember -Group \"Administrators\"",
    met: (machine) => has(machine, BACKUP_ACCOUNT),
    reasons: [
      { id: "needed", label: "The backup service needs it today; accepted with an owner and reviewed later", valid: true },
      { id: "harmless", label: "Service accounts cannot be misused, so no record is needed", valid: false },
      { id: "remove", label: "It should be removed at once, whatever depends on it", valid: false },
    ],
  },
  {
    id: "guest",
    setting: "Guest account",
    baseline: "Disabled",
    found: "Guest is enabled and last signed in on 9 December",
    verdict: "fixed",
    readBy: "Get-LocalUser",
    met: (machine) => machine.users.find((user) => user.name === "Guest")?.enabled === false,
    reasons: [
      { id: "anonymous", label: "An anonymous account gives no accountability and is an easy way in", valid: true },
      { id: "licence", label: "It uses up a Windows licence", valid: false },
      { id: "lockout", label: "It locks real users out", valid: false },
    ],
  },
  {
    id: "audit-logon",
    setting: "Audit Logon",
    baseline: "Success and Failure",
    found: "Success only, so failed sign-in attempts are not logged",
    verdict: "fixed",
    readBy: "auditpol /get /category:*",
    met: (machine) => audit(machine, "Logon") === "both",
    reasons: [
      { id: "failed", label: "Failed logons (event 4625) show guessing attacks; without them an investigation has nothing to read", valid: true },
      { id: "space", label: "It saves disk space", valid: false },
      { id: "passwords", label: "It records the passwords people type", valid: false },
    ],
  },
  {
    id: "audit-process",
    setting: "Audit Process Creation",
    baseline: "Success",
    found: "No Auditing, so program launches (event 4688) are not recorded",
    verdict: "fixed",
    readBy: "auditpol /get /category:*",
    met: (machine) => audit(machine, "Process Creation") === "success" || audit(machine, "Process Creation") === "both",
    reasons: [
      { id: "launches", label: "It shows which programs ran, which an investigation needs", valid: true },
      { id: "block", label: "It blocks unwanted programs", valid: false },
      { id: "update", label: "It installs updates", valid: false },
    ],
  },
  {
    id: "audit-groups",
    setting: "Audit Security Group Management",
    baseline: "Success",
    found: "Success: already meets the baseline",
    verdict: "pass",
    readBy: "auditpol /get /category:*",
    met: (machine) => audit(machine, "Security Group Management") === "success" || audit(machine, "Security Group Management") === "both",
    reasons: [
      { id: "membership", label: "Changes to who is in Administrators and other groups must be traceable", valid: true },
      { id: "backup", label: "It backs up the group list", valid: false },
      { id: "speed", label: "It speeds up sign-in", valid: false },
    ],
  },
  {
    id: "pw-length",
    setting: "Minimum password length",
    baseline: "14 characters or more",
    found: "8 characters",
    verdict: "fixed",
    readBy: "net accounts",
    met: (machine) => pw(machine).minLength >= 14,
    reasons: [
      { id: "length", label: "Length matters more than complexity rules; longer passwords resist guessing (NIST SP 800-63B)", valid: true },
      { id: "complex", label: "Short passwords are easier to type, so more people sign in", valid: false },
      { id: "expire", label: "It makes passwords expire sooner", valid: false },
    ],
  },
  {
    id: "lockout",
    setting: "Account lockout",
    baseline: "Threshold of 5 to 10 attempts, with a duration of at least 15 minutes and a window no longer than the duration",
    found: "Threshold Never, so online guessing is not slowed",
    verdict: "fixed",
    readBy: "net accounts",
    met: (machine) => {
      const { lockoutThreshold, lockoutDuration, lockoutWindow } = pw(machine);
      return lockoutThreshold !== null && lockoutThreshold >= 5 && lockoutThreshold <= 10 && lockoutDuration >= 15 && lockoutWindow >= 15 && lockoutWindow <= lockoutDuration;
    },
    reasons: [
      { id: "slow", label: "It slows online guessing without letting an attacker lock everyone out on purpose", valid: true },
      { id: "lock", label: "A threshold of 1 or 2 is safest because it stops every guess", valid: false },
      { id: "never", label: "It is not needed when passwords are long", valid: false },
    ],
  },
  {
    id: "pw-age",
    setting: "Maximum password age",
    baseline: "No forced periodic change (unlimited), unless a password is known to be compromised",
    found: "Passwords expire every 42 days",
    verdict: "fixed",
    readBy: "net accounts",
    met: (machine) => pw(machine).maxAge === null,
    reasons: [
      { id: "predictable", label: "Forced rotation pushes people to predictable passwords; NIST SP 800-63B advises against it", valid: true },
      { id: "fresh", label: "Old passwords are always weaker than new ones", valid: false },
      { id: "audit", label: "Auditors require a 42-day expiry", valid: false },
    ],
  },
  {
    id: "bitlocker",
    setting: "BitLocker on C:",
    baseline: "On, with a recovery password saved",
    found: "Fully Decrypted: a lost laptop can be read by anyone",
    verdict: "fixed",
    readBy: "manage-bde -status C:  or  Get-BitLockerVolume",
    met: (machine) => machine.bitlocker.encrypted && machine.bitlocker.protectors.includes("RecoveryPassword"),
    reasons: [
      { id: "rest", label: "It protects data at rest if the device is lost or stolen", valid: true },
      { id: "malware", label: "It stops malware while the machine is running", valid: false },
      { id: "network", label: "It blocks unwanted network traffic", valid: false },
    ],
  },
  {
    id: "firewall",
    setting: "Windows Defender Firewall",
    baseline: "All three profiles on, inbound blocked by default",
    found: "The Public profile is off and allows inbound traffic",
    verdict: "fixed",
    readBy: "Get-NetFirewallProfile",
    met: (machine) => machine.firewall.every((profile) => profile.enabled && profile.inbound === "Block"),
    reasons: [
      { id: "inbound", label: "It blocks unsolicited inbound connections, most of all on untrusted networks like cafes", valid: true },
      { id: "disk", label: "It encrypts the disk", valid: false },
      { id: "scan", label: "It scans files for viruses", valid: false },
    ],
  },
  {
    id: "defender",
    setting: "Defender real-time and tamper protection",
    baseline: "Both on",
    found: "Both on: already meets the baseline",
    verdict: "pass",
    readBy: "Get-MpComputerStatus",
    met: (machine) => machine.defender.service && machine.defender.realTime && machine.defender.tamper,
    reasons: [
      { id: "malware", label: "Real-time protection catches malware, and tamper protection stops it being turned off", valid: true },
      { id: "backup", label: "It backs up files", valid: false },
      { id: "vpn", label: "It creates a VPN", valid: false },
    ],
  },
  {
    id: "smb1",
    setting: "SMBv1",
    baseline: "Disabled",
    found: "Disabled: already meets the baseline",
    verdict: "pass",
    readBy: "Get-SmbServerConfiguration",
    met: (machine) => !machine.smb1,
    reasons: [
      { id: "old", label: "SMBv1 is an old protocol with known weaknesses that nothing here needs", valid: true },
      { id: "new", label: "SMBv1 is the newest and fastest version", valid: false },
      { id: "print", label: "SMBv1 is needed for printing", valid: false },
    ],
  },
];

export const EXPECTED_COUNTS = {
  checked: ROWS.length,
  passed: ROWS.filter((row) => row.verdict === "pass").length,
  fixed: ROWS.filter((row) => row.verdict === "fixed").length,
  exceptions: ROWS.filter((row) => row.verdict === "exception").length,
};
