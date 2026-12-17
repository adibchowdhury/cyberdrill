import type { FsNode, MachineState } from "./types";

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
  let out = node.type === "dir" ? "d" : node.type === "link" ? "l" : "-";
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
  if (node.type === "file") return new TextEncoder().encode(node.content).length;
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

/** Whether the current user can read (list) a directory. */
export function canRead(state: MachineState, node: FsNode) {
  if (state.user === "root") return true;
  return node.owner === state.user ? (node.mode & 0o400) !== 0 : (node.mode & 0o004) !== 0;
}

/** Whether the current user can create or remove entries in a directory. */
export function canWriteDir(state: MachineState, node: FsNode) {
  if (state.user === "root") return true;
  return node.owner === state.user ? (node.mode & 0o200) !== 0 : (node.mode & 0o002) !== 0;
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
    "/etc/passwd": file(`root:x:0:0:root:/root:/bin/bash\nsyslog:x:107:113::/nonexistent:/usr/sbin/nologin\n${user}:x:1000:1000:${user}:${home}:/bin/bash\n`),
    "/var/log/syslog": file("", "syslog", 0o640),
    "/var/log/auth.log": file("", "syslog", 0o640),
    "/var/log/dpkg.log": file("2026-12-13 04:19:10 startup archives unpack\n"),
    "/var/log/kern.log": file("", "syslog", 0o640),
    [home]: dir(user, 0o750),
    [`${home}/.bashrc`]: file("# ~/.bashrc: executed by bash(1) for non-login shells.\nalias ll='ls -alF'\n", user),
    [`${home}/.profile`]: file("# ~/.profile: executed by the command interpreter for login shells.\n", user),
  };
  for (const name of USR_BIN) nodes[`/usr/bin/${name}`] = file("\u007fELF", "root", 0o755);
  for (const name of ["adduser", "fdisk", "ip", "useradd"]) nodes[`/usr/sbin/${name}`] = file("\u007fELF", "root", 0o755);
  return nodes;
}

const USR_BIN = [
  "apropos", "awk", "cut", "tee", "uniq", "bash", "cat", "cp", "date", "dd", "df", "diff", "dirname", "du", "env", "find", "grep", "head", "hostname", "id", "less", "ln",
  "ls", "man", "mkdir", "mv", "nproc", "printenv", "readlink", "realpath", "rm", "rmdir", "sed", "sh", "sort", "ssh", "tail", "touch", "tr",
  "tree", "tty", "uname", "uptime", "wc", "whatis", "whereis", "which", "who", "whoami",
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
