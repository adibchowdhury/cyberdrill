import { DEFAULT_SUDOERS, SUDOERS_README } from "./sudoers";
import type { Acl, FsNode, MachineState } from "./types";

export const CLOCK = new Date(Date.UTC(2026, 11, 16, 8, 30, 0));
export const BOOT = new Date(CLOCK.getTime() - ((3 * 24 + 4) * 60 + 12) * 60_000);

export function normalize(path: string) {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return `/${out.join("/")}`;
}

/** Replaces symbolic links in every directory component of a path, leaving the last component alone. */
function throughLinks(state: MachineState, path: string, hops = 0): string {
  const parts = path.split("/").filter(Boolean);
  let current = "";
  for (let i = 0; i < parts.length; i += 1) {
    const next = `${current}/${parts[i]}`;
    const node = state.nodes[next];
    if (node?.type === "link" && i < parts.length - 1 && hops < 8) {
      const target = node.target.startsWith("/") ? node.target : `${current || "/"}/${node.target}`;
      return throughLinks(state, normalize(`${normalize(target)}/${parts.slice(i + 1).join("/")}`), hops + 1);
    }
    current = next;
  }
  return current || "/";
}

export function resolve(state: MachineState, path: string) {
  const home = state.vars.HOME?.value ?? `/home/${state.user}`;
  let p = path;
  if (p === "~") p = home;
  else if (p.startsWith("~/")) p = `${home}/${p.slice(2)}`;
  return throughLinks(state, normalize(p.startsWith("/") ? p : `${state.cwd}/${p}`));
}

export function parentOf(path: string) {
  return normalize(path.split("/").slice(0, -1).join("/") || "/");
}

export function baseName(path: string) {
  return path === "/" ? "/" : path.split("/").pop() ?? path;
}

/** Follows symbolic links (up to 8 hops) and returns the node at the final path. */
export function lookup(state: MachineState, path: string): { path: string; node: FsNode } | null {
  let current = normalize(path);
  for (let hops = 0; hops < 8; hops += 1) {
    const node = state.nodes[current];
    if (!node) return null;
    if (node.type !== "link") return { path: current, node };
    current = node.target.startsWith("/") ? normalize(node.target) : normalize(`${parentOf(current)}/${node.target}`);
  }
  return null;
}

export function children(state: MachineState, dir: string) {
  const prefix = dir === "/" ? "/" : `${dir}/`;
  return Object.keys(state.nodes)
    .filter((p) => p !== dir && p.startsWith(prefix) && !p.slice(prefix.length).includes("/"))
    // LANG is C.UTF-8, so names sort by code point: capitals before lower case, as `ls` does there.
    .sort((a, b) => (baseName(a) < baseName(b) ? -1 : baseName(a) > baseName(b) ? 1 : 0));
}

export function modeString(node: FsNode) {
  const bits = "rwxrwxrwx";
  let out = node.type === "dir" ? "d" : node.type === "link" ? "l" : node.type === "file" && node.dev ? "b" : "-";
  for (let i = 0; i < 9; i += 1) out += node.mode & (1 << (8 - i)) ? bits[i] : "-";
  const special: [number, number, string][] = [[0o4000, 3, "s"], [0o2000, 6, "s"], [0o1000, 9, "t"]];
  for (const [bit, at, letter] of special) {
    if (!(node.mode & bit)) continue;
    const executable = out[at] === "x";
    out = out.slice(0, at) + (executable ? letter : letter.toUpperCase()) + out.slice(at + 1);
  }
  return out;
}

export function size(node: FsNode) {
  if (node.type === "file") return new TextEncoder().encode(node.content).length + (node.bulk ?? 0);
  if (node.type === "link") return node.target.length;
  return 4096;
}

/** Stable inode number for a node: hard links share the stored one, everything else derives it from the path. */
export function inodeOf(path: string, node: FsNode) {
  if (node.type === "file" && node.inode !== undefined) return node.inode;
  let hash = 0;
  for (const ch of path) hash = (hash * 31 + ch.charCodeAt(0)) % 900_000;
  return 100_000 + hash;
}

/** The number in the second column of `ls -l`. */
export function linkCount(state: MachineState, path: string, node: FsNode) {
  if (node.type === "dir") return 2 + children(state, path).filter((p) => state.nodes[p].type === "dir").length;
  if (node.type === "file" && node.inode !== undefined) {
    return Object.values(state.nodes).filter((n) => n.type === "file" && n.inode === node.inode).length;
  }
  return 1;
}

/** The names of every group a user belongs to: the primary group from /etc/passwd and each group that lists the user. */
export function groupsOfUser(state: MachineState, user: string): string[] {
  const rows = (path: string) => {
    const node = state.nodes[path];
    return node?.type === "file" ? node.content.split("\n").filter(Boolean).map((line) => line.split(":")) : [];
  };
  const primary = rows("/etc/passwd").find((fields) => fields[0] === user)?.[3];
  return rows("/etc/group")
    .filter((fields) => (primary !== undefined && fields[2] === primary) || (fields[3] ?? "").split(",").includes(user))
    .map((fields) => fields[0]);
}

/** Whether an ACL lists named users or groups. Only then does the mode's group digit act as the mask. */
export const hasNamed = (acl: Acl): boolean => Object.keys(acl.users).length + Object.keys(acl.groups).length > 0;

/** Whether `ls -l` shows a + for this node: it has named entries or a default ACL. */
export const hasExtendedAcl = (node: FsNode) => node.type !== "link" && !!node.acl && (hasNamed(node.acl) || !!node.acl.def);

export const umaskOf = (state: MachineState) => state.umask ?? 0o022;

/** Whether the current user holds a permission (4 read, 2 write, 1 execute) on a node. The owner class wins, then named users, then the group class, then other. */
export function permits(state: MachineState, node: FsNode, bit: 4 | 2 | 1) {
  if (state.user === "root") return bit !== 1 || node.type === "dir" || (node.mode & 0o111) !== 0;
  const acl = node.type === "link" ? undefined : node.acl;
  if (acl && hasNamed(acl)) {
    if (node.owner === state.user) return ((node.mode >> 6) & bit) !== 0;
    const named = acl.users[state.user];
    if (named !== undefined) return ((named & acl.mask) & bit) !== 0;
    const groups = groupsOfUser(state, state.user);
    let matched = false;
    let allowed = false;
    if (groups.includes(node.group)) {
      matched = true;
      if (((acl.groupObj & acl.mask) & bit) !== 0) allowed = true;
    }
    for (const [name, perms] of Object.entries(acl.groups)) {
      if (!groups.includes(name)) continue;
      matched = true;
      if (((perms & acl.mask) & bit) !== 0) allowed = true;
    }
    return matched ? allowed : (node.mode & bit) !== 0;
  }
  const shift = node.owner === state.user ? 6 : groupsOfUser(state, state.user).includes(node.group) ? 3 : 0;
  return ((node.mode >> shift) & bit) !== 0;
}

/** Whether the current user can read a file or list a directory. */
export function canRead(state: MachineState, node: FsNode) {
  return permits(state, node, 4);
}

/** Whether the current user can create or remove entries in a directory (write and execute on it). */
export function canWriteDir(state: MachineState, node: FsNode) {
  return permits(state, node, 2) && permits(state, node, 1);
}

/** The first directory on the way to a path that the current user may not enter (no execute permission), or null. */
export function blockedAt(state: MachineState, path: string): string | null {
  if (state.user === "root") return null;
  const parts = normalize(path).split("/").filter(Boolean);
  let current = "";
  for (let i = 0; i < parts.length; i += 1) {
    const dir = current || "/";
    const node = state.nodes[dir];
    if (node?.type === "dir" && !permits(state, node, 1)) return dir;
    current += `/${parts[i]}`;
  }
  return null;
}

/**
 * Owner, group, mode and ACL for a new entry. It takes the directory's group when the directory has the setgid bit.
 * `requested` is the mode the program asks for (666 for files, 777 for directories). A directory's default ACL
 * replaces the umask; otherwise the umask removes bits.
 */
export function newEntry(state: MachineState, parent: FsNode | undefined, type: "dir" | "other", requested = type === "dir" ? 0o777 : 0o666) {
  const inherit = !!parent && (parent.mode & 0o2000) !== 0;
  const extra = inherit && type === "dir" ? 0o2000 : 0;
  const def = parent?.type === "dir" ? parent.acl?.def : undefined;
  let mode = requested & ~umaskOf(state) & 0o777;
  let acl: Acl | undefined;
  if (def) {
    const named = Object.keys(def.users).length + Object.keys(def.groups).length > 0;
    const groupClass = (named ? (def.mask ?? def.group) : def.group) & ((requested >> 3) & 7);
    mode = ((def.user & ((requested >> 6) & 7)) << 6) | (groupClass << 3) | (def.other & (requested & 7));
    if (named || type === "dir") {
      acl = { groupObj: named ? def.group : groupClass, users: { ...def.users }, groups: { ...def.groups }, mask: groupClass };
      if (type === "dir") acl.def = { ...def, users: { ...def.users }, groups: { ...def.groups } };
    }
  }
  return { owner: state.user, group: inherit ? parent.group : state.user, extra, mode: mode | extra, acl };
}

/** Whether the sticky bit on a directory stops the current user removing an entry. */
export function stickyBlocks(state: MachineState, parent: FsNode | undefined, node: FsNode) {
  return !!parent && (parent.mode & 0o1000) !== 0 && state.user !== "root" && node.owner !== state.user && parent.owner !== state.user;
}

export function readFile(state: MachineState, path: string) {
  const found = lookup(state, path);
  return found && found.node.type === "file" ? found.node.content : null;
}

const NOW = CLOCK.toISOString();

export function createNodes(user: string, hostname: string): Record<string, FsNode> {
  const dir = (owner = "root", mode = 0o755): FsNode => ({ type: "dir", owner, group: owner, mode, mtime: NOW });
  const file = (content: string, owner = "root", mode = 0o644): FsNode => ({ type: "file", owner, group: owner, mode, mtime: NOW, content });
  const home = `/home/${user}`;
  const link = (target: string): FsNode => ({ type: "link", owner: "root", group: "root", mode: 0o777, mtime: NOW, target });
  const nodes: Record<string, FsNode> = {
    "/": dir(),
    "/bin": link("usr/bin"),
    "/sbin": link("usr/sbin"),
    "/lib": link("usr/lib"),
    "/lib64": link("usr/lib64"),
    "/boot": dir(),
    "/dev": dir(),
    "/dev/null": file("", "root", 0o666),
    "/etc": dir(),
    "/home": dir(),
    "/media": dir(),
    "/mnt": dir(),
    "/opt": dir(),
    "/opt/vendor-app": dir(),
    "/opt/vendor-app/bin": dir(),
    "/opt/vendor-app/bin/vendor-app": file("#!/bin/sh\n", "root", 0o755),
    "/opt/vendor-app/README.txt": file("Vendor App 2.4: self-contained install. Binaries live in bin/.\n"),
    "/proc": dir(),
    "/root": dir("root", 0o700),
    "/run": dir(),
    "/srv": dir(),
    "/sys": dir(),
    "/tmp": dir("root", 0o777),
    "/usr": dir(),
    "/usr/bin": dir(),
    "/usr/games": dir(),
    "/usr/include": dir(),
    "/usr/lib": dir(),
    "/usr/lib64": dir(),
    "/usr/local": dir(),
    "/usr/local/bin": dir(),
    "/usr/sbin": dir(),
    "/usr/share": dir(),
    "/usr/share/doc": dir(),
    "/usr/share/man": dir(),
    "/var": dir(),
    "/var/backups": dir(),
    "/var/cache": dir(),
    "/var/lib": dir(),
    "/var/lib/dpkg": dir(),
    "/var/log": dir(),
    "/var/mail": dir("root", 0o2755),
    "/var/spool": dir(),
    "/var/tmp": dir("root", 0o1777),
    "/var/www": dir(),
    "/var/www/html": dir(),
    "/var/www/html/index.html": file("<!DOCTYPE html>\n<html><body><h1>lab01 web server</h1></body></html>\n"),
    "/etc/apache2": dir(),
    "/etc/apache2/apache2.conf": file("# Apache2 main configuration file\nServerRoot \"/etc/apache2\"\nIncludeOptional sites-enabled/*.conf\n"),
    "/etc/apache2/sites-available": dir(),
    "/etc/apache2/sites-available/000-default.conf": file("<VirtualHost *:80>\n\tServerAdmin webmaster@localhost\n\tDocumentRoot /var/www/html\n</VirtualHost>\n"),
    "/etc/ssh": dir(),
    "/etc/ssh/ssh_config": file("Include /etc/ssh/ssh_config.d/*.conf\n\nHost *\n    SendEnv LANG LC_*\n"),
    "/etc/ssh/sshd_config": file("Include /etc/ssh/sshd_config.d/*.conf\n\nKbdInteractiveAuthentication no\nUsePAM yes\nX11Forwarding yes\nPrintMotd no\n"),
    "/etc/hostname": file(`${hostname}\n`),
    "/etc/hosts": file(`127.0.0.1 localhost\n127.0.1.1 ${hostname}\n`),
    "/etc/os-release": file(OS_RELEASE),
    "/etc/shells": file("# /etc/shells: valid login shells\n/bin/sh\n/usr/bin/bash\n/bin/bash\n/usr/bin/rbash\n/bin/rbash\n/usr/bin/dash\n/bin/dash\n"),
    "/etc/passwd": file(`root:x:0:0:root:/root:/bin/bash\ndaemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\nsyslog:x:107:113::/nonexistent:/usr/sbin/nologin\nsshd:x:109:65534::/run/sshd:/usr/sbin/nologin\n${user}:x:1000:1000:${user}:${home}:/bin/bash\n`),
    "/etc/shadow": { ...file(`root:*:20400:0:99999:7:::\ndaemon:*:20400:0:99999:7:::\nwww-data:*:20400:0:99999:7:::\nsyslog:*:20400:0:99999:7:::\nsshd:*:20400:0:99999:7:::\n${user}:$y$j9T$Qk3vA1xW0mTn5dLhR8eZz1$Hc7sUo2bYw4pNfG9iJrKxD6vE3tLqMa0ZyXcB5nV8uA:20400:0:99999:7:::\n`, "root", 0o640), group: "shadow" },
    "/etc/group": file(`root:x:0:\ndaemon:x:1:\nadm:x:4:syslog,${user}\nsudo:x:27:${user}\nwww-data:x:33:\nshadow:x:42:\nusers:x:100:${user}\nsyslog:x:113:\nnogroup:x:65534:\n${user}:x:1000:\n`),
    "/etc/login.defs": file("# /etc/login.defs - Configuration control definitions for the login package.\nHOME_MODE\t\t0750\nUMASK\t\t022\nPASS_MAX_DAYS\t99999\nPASS_MIN_DAYS\t0\nPASS_WARN_AGE\t7\nUID_MIN\t\t\t 1000\nUID_MAX\t\t\t60000\nSYS_UID_MIN\t\t  100\nSYS_UID_MAX\t\t  999\nGID_MIN\t\t\t 1000\nGID_MAX\t\t\t60000\nSYS_GID_MIN\t\t  100\nSYS_GID_MAX\t\t  999\nUSERGROUPS_ENAB yes\n"),
    "/etc/default": dir(),
    "/etc/default/useradd": file("# Default values for useradd(8)\n#\n# The SHELL variable specifies the default login shell on your\n# system.\n# Similar to DSHELL in adduser. However, we use \"sh\" here because\n# useradd is a low level utility and should be as general\n# as possible\nSHELL=/bin/sh\n#\n# The default group for users\n# 100=users on Debian systems\n# Same as USERS_GID in adduser\n# This argument is used when the -n flag is specified.\nGROUP=100\n#\n# The default home directory. Same as DHOME for adduser\nHOME=/home\n#\n# The number of days after a password expires until the account\n# is permanently disabled\nINACTIVE=-1\n#\n# The default expire date\nEXPIRE=\n#\n# The SKEL variable specifies the directory containing \"skeletal\" user\n# files; in other words, files such as a sample .profile that will be\n# copied to the new user's home directory when it is created.\nSKEL=/etc/skel\n#\n# Defines whether the mail spool should be created while\n# creating the account\nCREATE_MAIL_SPOOL=no\n"),
    "/etc/skel": dir(),
    "/etc/skel/.bash_logout": file("# ~/.bash_logout: executed by bash(1) when login shell exits.\n"),
    "/etc/skel/.bashrc": file("# ~/.bashrc: executed by bash(1) for non-login shells.\nalias ll='ls -alF'\n"),
    "/etc/skel/.profile": file("# ~/.profile: executed by the command interpreter for login shells.\n"),
    "/var/log/syslog": file("", "syslog", 0o640),
    "/var/log/auth.log": { ...file("", "syslog", 0o640), group: "adm" },
    "/etc/sudoers": file(DEFAULT_SUDOERS, "root", 0o440),
    "/etc/sudoers.d": dir("root", 0o750),
    "/etc/sudoers.d/README": file(SUDOERS_README, "root", 0o440),
    "/var/log/dpkg.log": file("2026-12-13 04:19:10 startup archives unpack\n"),
    "/var/log/kern.log": file("", "syslog", 0o640),
    [home]: dir(user, 0o750),
    [`${home}/.bashrc`]: file("# ~/.bashrc: executed by bash(1) for non-login shells.\nalias ll='ls -alF'\n", user),
    [`${home}/.profile`]: file("# ~/.profile: executed by the command interpreter for login shells.\n", user),
  };
  for (const name of USR_BIN) nodes[`/usr/bin/${name}`] = file("\u007fELF", "root", 0o755);
  for (const name of ["adduser", "fdisk", "ip", "nfsstat", "rpcinfo", "showmount", "modprobe", "insmod", "rmmod", "update-initramfs", "dracut", "useradd", "usermod", "userdel", "groupadd", "groupdel", "visudo", "dpkg-reconfigure", "netplan", "sysctl", "kdump-config"]) nodes[`/usr/sbin/${name}`] = file("\u007fELF", "root", 0o755);
  return nodes;
}

const USR_BIN = [
  "apropos", "awk", "cut", "tee", "uniq", "bash", "cat", "cp", "date", "dd", "df", "diff", "dirname", "du", "env", "find", "grep", "head", "hostname", "id", "less", "ln",
  "ls", "lscpu", "lsmod", "lspci", "lsusb", "man", "mkdir", "modinfo", "mount", "mv", "nproc", "ping", "printenv", "readlink", "realpath", "rm", "rmdir", "sed", "sh", "sort", "ssh", "tail", "touch", "tr",
  "tree", "tty", "uname", "uptime", "wc", "whatis", "whereis", "which", "who", "whoami",
  "sudo", "su", "systemctl", "systemd-analyze", "systemd-detect-virt", "journalctl", "groups", "getent", "passwd", "chage", "gpasswd", "chmod", "chown", "chgrp", "stat", "namei", "getfacl",
  "apt", "apt-get", "apt-cache", "apt-mark", "dpkg", "dpkg-query", "sha256sum", "ip", "resolvectl", "lsinitramfs", "lsof", "timedatectl", "chronyc", "dig", "host",
];

export const OS_RELEASE = `PRETTY_NAME="Ubuntu 24.04.1 LTS"
NAME="Ubuntu"
VERSION_ID="24.04"
VERSION="24.04.1 LTS (Noble Numbat)"
VERSION_CODENAME=noble
ID=ubuntu
ID_LIKE=debian
HOME_URL="https://www.ubuntu.com/"
SUPPORT_URL="https://help.ubuntu.com/"
BUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"
PRIVACY_POLICY_URL="https://www.ubuntu.com/legal/terms-and-policies/privacy-policy"
UBUNTU_CODENAME=noble
LOGO=ubuntu-logo
`;
