import type { FileId, FilePerms } from "./types";

export const COMPANY = "Northfield Supplies";
export const HOST = "web01";
export const HOST_ADDRESS = "10.0.2.20";
export const OS_NAME = "Ubuntu 24.04 LTS";
export const ADMIN = "alice";

export const BENCHMARKS = [
  { id: "ubuntu-2404", label: "CIS Ubuntu Linux 24.04 LTS Benchmark" },
  { id: "ubuntu-2204", label: "CIS Ubuntu Linux 22.04 LTS Benchmark" },
  { id: "debian-12", label: "CIS Debian Linux 12 Benchmark" },
  { id: "rhel-9", label: "CIS Red Hat Enterprise Linux 9 Benchmark" },
];
export const RIGHT_BENCHMARK = "ubuntu-2404";

export const SUDO_MEMBERS = ["alice", "bob", "olduser"];
/** The group the deploy account gets its sudo rule through. */
export const WEBADMINS = ["alice", "bob", "deploy"];
export const USERS = ["alice", "bob", "deploy", "olduser", "www-data"];

export const FILE_LABELS: Record<FileId, { path: string; note: string }> = {
  sshd_config: { path: "/etc/ssh/sshd_config", note: "The main SSH server configuration." },
  "cloud-init": { path: "/etc/ssh/sshd_config.d/50-cloud-init.conf", note: "A drop-in file written when the server was first built." },
  webadmins: { path: "/etc/sudoers.d/webadmins", note: "Sudo rules for the webadmins group (alice, bob and deploy). Saving runs the same syntax check as visudo." },
};

export const INITIAL_FILES: Record<FileId, string> = {
  sshd_config: `# This is the sshd server system-wide configuration file.
Include /etc/ssh/sshd_config.d/*.conf

#Port 22
PermitRootLogin yes
PubkeyAuthentication yes
PasswordAuthentication yes
KbdInteractiveAuthentication no
UsePAM yes
X11Forwarding yes
PrintMotd no
MaxAuthTries 6
AcceptEnv LANG LC_*
Subsystem sftp /usr/lib/openssh/sftp-server
`,
  "cloud-init": `PasswordAuthentication yes
`,
  webadmins: `# Rules for the web team, added for the launch rehearsal.
%webadmins ALL=(ALL) NOPASSWD: ALL
`,
};

export const INITIAL_PERMS: Record<string, FilePerms> = {
  "/etc/shadow": { mode: "0640", owner: "root", group: "shadow" },
  "/var/www/shop/.env": { mode: "0666", owner: "www-data", group: "www-data" },
  "/usr/bin/sudo": { mode: "4755", owner: "root", group: "root" },
  "/usr/bin/passwd": { mode: "4755", owner: "root", group: "root" },
  "/usr/bin/su": { mode: "4755", owner: "root", group: "root" },
  "/usr/bin/mount": { mode: "4755", owner: "root", group: "root" },
  "/usr/bin/chfn": { mode: "4755", owner: "root", group: "root" },
};
export const FILE_SIZES: Record<string, string> = {
  "/etc/shadow": "1352 Dec 10 09:12",
  "/var/www/shop/.env": " 214 Nov 28 16:40",
  "/usr/bin/sudo": "277936 Apr  8  2024",
  "/usr/bin/passwd": "72056 Apr  9  2024",
  "/usr/bin/su": "55680 Apr  9  2024",
  "/usr/bin/mount": "55680 Apr  9  2024",
  "/usr/bin/chfn": "72056 Apr  9  2024",
};
export const WORLD_WRITABLE_CANDIDATES = ["/var/www/shop/.env"];
export const SETUID_FILES = ["/usr/bin/chfn", "/usr/bin/mount", "/usr/bin/passwd", "/usr/bin/su", "/usr/bin/sudo"];

/** Services that listen on the network, with what `ss -tulpn` shows for each. */
export const LISTENERS: { service: string; proc: string; pid: number; netid: "tcp" | "udp"; address: string; port: number; allowed: boolean }[] = [
  { service: "ssh", proc: "sshd", pid: 812, netid: "tcp", address: "0.0.0.0", port: 22, allowed: true },
  { service: "nginx", proc: "nginx", pid: 1104, netid: "tcp", address: "0.0.0.0", port: 80, allowed: false },
  { service: "nginx", proc: "nginx", pid: 1104, netid: "tcp", address: "0.0.0.0", port: 443, allowed: true },
  { service: "rpcbind", proc: "rpcbind", pid: 640, netid: "tcp", address: "0.0.0.0", port: 111, allowed: false },
  { service: "rpcbind", proc: "rpcbind", pid: 640, netid: "udp", address: "0.0.0.0", port: 111, allowed: false },
  { service: "avahi-daemon", proc: "avahi-daemon", pid: 702, netid: "udp", address: "0.0.0.0", port: 5353, allowed: false },
];
export const DISABLEABLE = ["rpcbind", "avahi-daemon"];

export const JOURNAL = [
  "Dec 17 06:41:12 web01 sshd[2218]: Accepted publickey for alice from 10.0.9.15 port 51822 ssh2: ED25519 SHA256:q3vN7Pq0xT1mL8uYk2Zr4aHc9WdE5sBjF6oGiXnUe0A",
  "Dec 17 06:58:30 web01 sshd[2301]: Accepted publickey for deploy from 10.0.9.31 port 40418 ssh2: ED25519 SHA256:mR2dK9xV4tLp7QeYw1ZnA8hCjU5sBfG3oIiXbTy6E0c",
  "Dec 17 07:02:44 web01 sshd[2340]: Invalid user admin from 198.51.100.77 port 40122",
  "Dec 17 07:02:46 web01 sshd[2340]: Failed password for invalid user admin from 198.51.100.77 port 40122 ssh2",
  "Dec 17 07:02:51 web01 sshd[2344]: Failed password for root from 198.51.100.77 port 40130 ssh2",
  "Dec 17 07:02:55 web01 sshd[2344]: Failed password for root from 198.51.100.77 port 40130 ssh2",
  "Dec 17 07:03:02 web01 sshd[2344]: Failed password for root from 198.51.100.77 port 40130 ssh2",
  "Dec 17 07:15:09 web01 sshd[2402]: Accepted publickey for bob from 10.0.9.18 port 52207 ssh2: ED25519 SHA256:Zt6cH1vYx8NoP3qLw5RmK0eAdU9sBjF2gIiXbTy4E7k",
];

export type CheckDef = {
  id: string;
  label: string;
  /** Whether the check fails on the server as it is handed over. */
  initiallyFails: boolean;
  /** False for a failure the lessons' tools cannot fix: the learner records an exception. */
  fixable: boolean;
};

export const CHECKS: CheckDef[] = [
  { id: "ssh-root", label: "Root SSH login", initiallyFails: true, fixable: true },
  { id: "ssh-password", label: "Password SSH login", initiallyFails: true, fixable: true },
  { id: "ssh-tries", label: "SSH MaxAuthTries", initiallyFails: true, fixable: true },
  { id: "ssh-x11", label: "SSH X11 forwarding", initiallyFails: true, fixable: true },
  { id: "sudo-named", label: "Sudo limited to named admins", initiallyFails: true, fixable: true },
  { id: "stale-account", label: "Accounts of former staff", initiallyFails: true, fixable: true },
  { id: "ports", label: "Open ports", initiallyFails: true, fixable: true },
  { id: "env-perms", label: "Shop credentials file permissions", initiallyFails: true, fixable: true },
  { id: "shadow", label: "Password hash file (/etc/shadow)", initiallyFails: false, fixable: true },
  { id: "updates", label: "Unattended upgrades", initiallyFails: true, fixable: false },
];
export const EXCEPTION_OWNER = "web-team";

export const RESULT_LABELS = { pass: "Pass", fail: "Fail" } as const;
export const ACTION_LABELS = { none: "None needed", remediated: "Remediated and retested", exception: "Accepted exception" } as const;
export const OWNER_LABELS = { "web-team": "Web team", "security-team": "Security team", nobody: "Nobody yet" } as const;
