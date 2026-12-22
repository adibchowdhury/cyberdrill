import type { ControlId, Finding } from "./types";

export const COMPANY = "Northfield Supplies";
export const TODAY = "2026-12-21";
export const HOSTS = ["web-01", "web-02", "web-03"] as const;
export const ALL_HOSTS = ["web-01", "web-02", "web-03", "web-04"] as const;
export const OWNERS = [
  { id: "ines", name: "Ines Duarte, Infrastructure Manager" },
  { id: "sales", name: "Sales Operations" },
  { id: "nobody", name: "No owner yet" },
];
export const RIGHT_OWNER = "ines";

export type Control = {
  id: ControlId;
  label: string;
  /** What the control checks, as the benchmark words it. */
  rule: string;
  options: { id: string; label: string }[];
  right: string;
  audit: string;
  remediation: string;
};

export const CONTROLS: Control[] = [
  {
    id: "sshroot",
    label: "SSH root login",
    rule: "Ensure sshd PermitRootLogin is disabled",
    options: [
      { id: "yes", label: "yes" },
      { id: "no", label: "no" },
      { id: "default", label: "leave at vendor default" },
    ],
    right: "no",
    audit: "sshd -T | grep permitrootlogin",
    remediation: "Set PermitRootLogin no in /etc/ssh/sshd_config",
  },
  {
    id: "sshpass",
    label: "SSH password login",
    rule: "Ensure sshd PasswordAuthentication is disabled (keys only)",
    options: [
      { id: "yes", label: "yes" },
      { id: "no", label: "no" },
      { id: "default", label: "leave at vendor default" },
    ],
    right: "no",
    audit: "sshd -T | grep passwordauthentication",
    remediation: "Set PasswordAuthentication no in /etc/ssh/sshd_config",
  },
  {
    id: "telnet",
    label: "Telnet client package",
    rule: "Ensure the telnet client is not installed",
    options: [
      { id: "present", label: "installed" },
      { id: "absent", label: "removed" },
      { id: "default", label: "leave at vendor default" },
    ],
    right: "absent",
    audit: "dpkg -s telnet",
    remediation: "apt purge telnet",
  },
  {
    id: "auditd",
    label: "Audit logging (auditd)",
    rule: "Ensure auditd is installed, enabled and running",
    options: [
      { id: "enabled", label: "enabled" },
      { id: "disabled", label: "disabled" },
      { id: "default", label: "leave at vendor default" },
    ],
    right: "enabled",
    audit: "systemctl is-enabled auditd",
    remediation: "systemctl enable --now auditd",
  },
  {
    id: "admins",
    label: "Local administrators",
    rule: "Ensure only named, approved accounts are in the sudo group",
    options: [
      { id: "named", label: "named admins only" },
      { id: "any", label: "any account the team needs" },
      { id: "default", label: "leave at vendor default" },
    ],
    right: "named",
    audit: "getent group sudo",
    remediation: "gpasswd -d <user> sudo for any account that is not approved",
  },
  {
    id: "port8080",
    label: "Inbound TCP 8080",
    rule: "Ensure no unnecessary ports accept connections from anywhere",
    options: [
      { id: "blocked", label: "blocked" },
      { id: "open", label: "open to anyone" },
      { id: "default", label: "leave at vendor default" },
    ],
    right: "blocked",
    audit: "ufw status verbose",
    remediation: "ufw delete allow 8080/tcp",
  },
];

export const CONTROL_IDS = CONTROLS.map((control) => control.id);

/** The settings each server has when the project starts. */
export const INITIAL_SERVERS: Record<string, Record<string, string>> = {
  "web-01": { sshroot: "no", sshpass: "yes", telnet: "absent", auditd: "enabled", admins: "named", port8080: "blocked" },
  "web-02": { sshroot: "yes", sshpass: "yes", telnet: "present", auditd: "disabled", admins: "extra", port8080: "blocked" },
  "web-03": { sshroot: "no", sshpass: "no", telnet: "present", auditd: "enabled", admins: "named", port8080: "open" },
  "web-04": { sshroot: "no", sshpass: "no", telnet: "absent", auditd: "enabled", admins: "named", port8080: "blocked" },
};

export const SUDO_MEMBERS = ["alice", "bob"];
export const COMPENSATING = [
  { id: "firewall", label: "Firewall allows 8080 only from the sales subnet 192.0.2.0/24" },
  { id: "none", label: "None: the vendor says the tool is safe" },
  { id: "logging-off", label: "Turn logging off so the alerts stop" },
];

export const FINDINGS: { id: Finding; label: string; security: boolean }[] = [
  { id: "audit-off", label: "WEB-02: audit logging switched off", security: true },
  { id: "tmpfix", label: "WEB-02: new local administrator 'tmpfix'", security: true },
  { id: "ssh-password", label: "WEB-01: SSH password login enabled", security: false },
  { id: "telnet", label: "WEB-03: telnet client installed", security: false },
];

/** Files AIDE reports as changed on a host, from the settings that differ from the golden image. */
export function changedFiles(host: string, settings: Record<string, string>): string[] {
  const files: string[] = [];
  if (settings.sshroot === "yes" || settings.sshpass === "yes") files.push("changed: /etc/ssh/sshd_config");
  if (settings.admins === "extra") files.push("changed: /etc/group", "changed: /etc/passwd", "added:   /home/tmpfix/.ssh/authorized_keys");
  if (settings.auditd === "disabled") files.push("changed: /etc/audit/auditd.conf");
  if (settings.telnet === "present") files.push("added:   /usr/bin/telnet");
  void host;
  return files;
}

export const MAX_REVIEW_DAYS = 183;
