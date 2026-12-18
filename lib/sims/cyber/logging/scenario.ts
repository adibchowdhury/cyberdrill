import type { AuditSetting, CollectorAdmin, ForwardMethod, JournalStorage, LinuxPersistence, SysmonEventSetting, SysmonExclusion, SyslogProtocol } from "./types";

/**
 * A fictional logging change for Northfield Supplies. Host names, accounts and
 * times are invented. The collector uses a private address and an example.com
 * name, never a real one.
 */
export const COMPANY = "Northfield Supplies";
export const WINDOWS_HOST = "NFS-FS01";
export const LINUX_HOST = "NFS-APP02";
export const COLLECTOR = "nfs-siem01.example.com";
export const COLLECTOR_ADDRESS = "10.20.5.10";
export const ONE_GB = 1073741824;
export const CHANGE_DATE = "2026-12-17";

export type Category = { id: string; label: string; detail: string; needed: boolean; why: string };

export const CATEGORIES: Category[] = [
  { id: "logons", label: "Logons and logoffs, successful and failed", detail: "Who signed in, from where, how", needed: true, why: "Answers who and where from. Many failures followed by a success can mean a guessed password." },
  { id: "accounts", label: "Account and group changes", detail: "New users, members added to groups", needed: true, why: "Attackers create accounts and add them to administrator groups to keep access." },
  { id: "process", label: "Process creation with the command line", detail: "What ran, started by what, with which arguments", needed: true, why: "The command line is the most useful field when you ask what ran." },
  { id: "network", label: "Network connections made by processes", detail: "Process, destination address and port", needed: true, why: "Shows where a process connected, such as a script reaching an unknown address." },
  { id: "sensitive-changes", label: "File and registry changes in sensitive places", detail: "Startup folders, run keys, system configuration files", needed: true, why: "Persistence and tampering leave changes in a small number of known places." },
  { id: "services-tasks", label: "Service and scheduled task creation", detail: "New services, new scheduled tasks", needed: true, why: "Services and scheduled tasks are common ways to run code again after a reboot." },
  { id: "admin-use", label: "Use of administrator privileges", detail: "Special privileges assigned at logon", needed: true, why: "Administrator-level activity deserves its own trail." },
  { id: "log-cleared", label: "Log clearing", detail: "Someone clearing the Security log or another log", needed: true, why: "Clearing a log is an attempt to hide earlier activity (ATT&CK T1070), so it must always be seen." },
  { id: "every-read", label: "Every file read on every share", detail: "All read access, all users", needed: false, why: "Far too much volume. It fills disks and buries the events that matter. Choose sensitive locations instead." },
  { id: "every-dll", label: "Every DLL loaded by every process", detail: "Sysmon event 7, no filter", needed: false, why: "Very noisy. Lesson 3 says to use image-load events only with a tight filter." },
  { id: "keystrokes", label: "Everything staff type", detail: "Keystroke capture on all workstations", needed: false, why: "Not an audit log. It collects personal data and passwords and does not answer an investigator's questions." },
];

export type AuditSubcategory = { id: string; name: string; events: string; current: AuditSetting; accept: AuditSetting[]; note: string };

const ON: AuditSetting[] = ["success", "both"];

export const AUDIT_SUBCATEGORIES: AuditSubcategory[] = [
  { id: "logon", name: "Logon", events: "4624 logon, 4625 failed logon", current: "success", accept: ["both"], note: "Both successes and failures are needed to spot guessing followed by a success." },
  { id: "special-logon", name: "Special Logon", events: "4672 special privileges assigned", current: "none", accept: ON, note: "Marks administrator-level logons." },
  { id: "process-creation", name: "Process Creation", events: "4688 a new process was created", current: "none", accept: ON, note: "Not recorded until you turn it on." },
  { id: "user-account", name: "User Account Management", events: "4720 account created", current: "none", accept: ON, note: "Covers new, changed and deleted accounts." },
  { id: "group-management", name: "Security Group Management", events: "4728 and 4732 member added to a group", current: "none", accept: ON, note: "Covers changes to the Administrators group and other security groups." },
  { id: "file-system", name: "File System", events: "4663 an attempt was made to access an object", current: "none", accept: ["none"], note: "This server hosts the shared drives, so auditing file access here would record thousands of events a minute. Leave it off." },
  { id: "handle", name: "Handle Manipulation", events: "4656, 4658 handle requested and closed", current: "none", accept: ["none"], note: "Extremely noisy on a file server and not part of the baseline." },
];

export const AUDIT_CHOICES: { value: AuditSetting; label: string }[] = [
  { value: "none", label: "No Auditing" },
  { value: "success", label: "Success" },
  { value: "failure", label: "Failure" },
  { value: "both", label: "Success and Failure" },
];

export const DEFAULT_LOG_BYTES = 20971520;

export const LOG_SIZE_CHOICES: { value: number; label: string }[] = [
  { value: DEFAULT_LOG_BYTES, label: "20 MB (current)" },
  { value: 134217728, label: "128 MB" },
  { value: ONE_GB, label: "1 GB (1073741824 bytes)" },
  { value: 4 * ONE_GB, label: "4 GB" },
];

export type SysmonEvent = { id: string; number: number; name: string; note: string; accept: SysmonEventSetting[]; why: string };

export const SYSMON_EVENTS: SysmonEvent[] = [
  { id: "process", number: 1, name: "Process created", note: "Full command line, parent process, user and file hashes.", accept: ["all"], why: "Keep every process creation. The parent, command line and hash are the best clues you have." },
  { id: "network", number: 3, name: "Network connection", note: "Off until you enable it in the configuration. Process, source and destination address and port.", accept: ["all", "filtered"], why: "Needed to see where a process connected." },
  { id: "file-create", number: 11, name: "File created", note: "Files created by processes.", accept: ["all", "filtered"], why: "Needed for dropped files. Filter it to sensitive folders to limit volume." },
  { id: "dns", number: 22, name: "DNS query", note: "DNS names a process looked up.", accept: ["all", "filtered"], why: "Shows names a process looked up before connecting." },
  { id: "registry", number: 13, name: "Registry value set", note: "Registry values changed by processes.", accept: ["off", "all", "filtered"], why: "Useful for persistence keys. Optional here." },
  { id: "image-load", number: 7, name: "Image (DLL) loaded", note: "Every DLL a process loads. Very noisy.", accept: ["off", "filtered"], why: "Use it only with a tight filter. Logging every load drowns the real events." },
];

export const SYSMON_CHOICES: { value: SysmonEventSetting; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "filtered", label: "Include only narrow matches" },
  { value: "all", label: "Include all" },
];

export const EXCLUSION_CHOICES: { value: SysmonExclusion; label: string; detail: string; ok: boolean; why: string }[] = [
  { value: "none", label: "No exclusions", detail: "Everything matching the rules above is recorded", ok: true, why: "Safe. The update agent below adds some noise, but nothing is hidden." },
  { value: "update-agent", label: "Exclude one named program by its full path", detail: "Image is C:\\Program Files\\NFS Updater\\nfsupd.exe", ok: true, why: "A narrow exclusion for one known program." },
  { value: "windows-folder", label: "Exclude everything under C:\\Windows\\", detail: "Cuts noise from system folders", ok: false, why: "Attackers run programs from and write files into folders under C:\\Windows\\. An over-broad exclusion is a hiding place." },
  { value: "powershell", label: "Exclude powershell.exe from every rule", detail: "Cuts noise from admin scripts", ok: false, why: "PowerShell is one of the most abused programs. Excluding it hides attacker activity." },
];

export type LinuxRule = { id: string; text: string; good: boolean; why: string };

export const LINUX_RULES: LinuxRule[] = [
  { id: "passwd", text: "-w /etc/passwd -p wa -k identity", good: true, why: "Account list changes." },
  { id: "shadow", text: "-w /etc/shadow -p wa -k identity", good: true, why: "Password hash changes." },
  { id: "group", text: "-w /etc/group -p wa -k identity", good: true, why: "Group membership changes." },
  { id: "sudoers", text: "-w /etc/sudoers -p wa -k privilege", good: true, why: "Who may use sudo." },
  { id: "sshd", text: "-w /etc/ssh/sshd_config -p wa -k sshd", good: true, why: "SSH server settings." },
  { id: "execve", text: "-a always,exit -F arch=b64 -S execve -k exec", good: true, why: "Every program execution. Heavy, so test the load first; this app server is quiet enough." },
  { id: "everything", text: "-w / -p rwxa -k everything", good: false, why: "Watches the whole file system for every access. The volume would fill the disk." },
];

export const PERSISTENCE_CHOICES: { value: LinuxPersistence; label: string; detail: string }[] = [
  { value: "auditctl", label: "Add with auditctl only", detail: "sudo auditctl -w ... (rules last until the next reboot)" },
  { value: "rules-d", label: "Save in /etc/audit/rules.d/ and load with augenrules", detail: "sudo augenrules --load (rules load at every boot)" },
];

export const JOURNAL_CHOICES: { value: JournalStorage; label: string; detail: string }[] = [
  { value: "volatile", label: "Memory only (the current setting)", detail: "The journal is lost when the host restarts" },
  { value: "persistent", label: "Persistent", detail: "Storage=persistent in /etc/systemd/journald.conf, then restart systemd-journald" },
];

export const WINDOWS_FORWARD_CHOICES: { value: ForwardMethod; label: string; detail: string }[] = [
  { value: "none", label: "Keep events on the server", detail: "Nothing leaves the machine" },
  { value: "agent", label: "Agent on the server", detail: "Winlogbeat, Elastic Agent or similar, sending to the collector" },
  { value: "wef", label: "Windows Event Forwarding", detail: "winrm quickconfig on the source, wecutil qc on the collector, and a subscription" },
];

export const SYSLOG_CHOICES: { value: SyslogProtocol; label: string; detail: string }[] = [
  { value: "udp", label: "UDP", detail: 'protocol="udp"' },
  { value: "tcp", label: "TCP", detail: 'protocol="tcp"' },
  { value: "tls", label: "TCP with TLS", detail: "Encrypted, and the collector is authenticated" },
];

export const COLLECTOR_ADMIN_CHOICES: { value: CollectorAdmin; label: string; detail: string }[] = [
  { value: "shared", label: "The server administrators also administer the collector", detail: "Same accounts and passwords" },
  { value: "separate", label: "Separate collector administrators with MFA", detail: "A compromised server admin cannot delete the copies" },
];
