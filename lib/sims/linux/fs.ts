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

export function resolve(state: MachineState, path: string) {
  const home = state.vars.HOME?.value ?? `/home/${state.user}`;
  let p = path;
  if (p === "~") p = home;
  else if (p.startsWith("~/")) p = `${home}/${p.slice(2)}`;
  return normalize(p.startsWith("/") ? p : `${state.cwd}/${p}`);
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
    .sort((a, b) => baseName(a).localeCompare(baseName(b), "en", { sensitivity: "base" }));
}

export function modeString(node: FsNode) {
  const bits = "rwxrwxrwx";
  let out = node.type === "dir" ? "d" : node.type === "link" ? "l" : "-";
  for (let i = 0; i < 9; i += 1) out += node.mode & (1 << (8 - i)) ? bits[i] : "-";
  return out;
}

export function size(node: FsNode) {
  if (node.type === "file") return new TextEncoder().encode(node.content).length;
  if (node.type === "link") return node.target.length;
  return 4096;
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
  const nodes: Record<string, FsNode> = {
    "/": dir(),
    "/bin": { type: "link", owner: "root", group: "root", mode: 0o777, mtime: NOW, target: "usr/bin" },
    "/boot": dir(),
    "/dev": dir(),
    "/etc": dir(),
    "/home": dir(),
    "/opt": dir(),
    "/root": dir("root", 0o700),
    "/tmp": dir("root", 0o777),
    "/usr": dir(),
    "/usr/bin": dir(),
    "/usr/local": dir(),
    "/usr/local/bin": dir(),
    "/usr/share": dir(),
    "/var": dir(),
    "/var/log": dir(),
    "/etc/hostname": file(`${hostname}\n`),
    "/etc/os-release": file(OS_RELEASE),
    "/etc/shells": file("# /etc/shells: valid login shells\n/bin/sh\n/usr/bin/bash\n/bin/bash\n/usr/bin/rbash\n/bin/rbash\n/usr/bin/dash\n/bin/dash\n"),
    "/etc/passwd": file(`root:x:0:0:root:/root:/bin/bash\nsyslog:x:107:113::/nonexistent:/usr/sbin/nologin\n${user}:x:1000:1000:${user}:${home}:/bin/bash\n`),
    "/var/log/syslog": file("", "syslog", 0o640),
    [home]: dir(user, 0o750),
    [`${home}/.bashrc`]: file("# ~/.bashrc: executed by bash(1) for non-login shells.\nalias ll='ls -alF'\n", user),
    [`${home}/.profile`]: file("# ~/.profile: executed by the command interpreter for login shells.\n", user),
  };
  return nodes;
}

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
