import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { CLOCK, parentOf } from "./fs";
import type { MachineState } from "./types";

/**
 * Package management on the simulated Ubuntu 24.04 server: apt, apt-get, apt-cache, apt-mark, dpkg and dpkg-query.
 * The installed packages are kept in the same plain-text files the real tools use (/var/lib/dpkg/status for what is
 * installed and held, /var/lib/apt/extended_states for what was installed automatically, /var/lib/apt/lists for the
 * package index), so everything a learner reads with cat or grep is the data the commands change.
 * The repository is a small built-in catalog; it needs no network.
 */

type CatalogFile = { path: string; /** A configuration file: `remove` keeps it and `purge` deletes it. */ conf?: boolean; mode?: number; text?: string };
type Package = {
  name: string;
  version: string;
  /** The version in the release pocket, before updates. Shown in `apt-cache policy` when it differs. */
  older?: string;
  arch: "amd64" | "all";
  section: string;
  component: "main" | "universe";
  pocket: string;
  depends: string[];
  description: string;
  longDescription: string;
  /** Installed size in kB and download size in kB. */
  installed: number;
  download: number;
  homepage?: string;
  files: CatalogFile[];
  /** Directories this package creates, removed when empty after a purge. */
  dirs?: string[];
};

const MAINTAINER = "Ubuntu Developers <ubuntu-devel-discuss@lists.ubuntu.com>";
const ELF = "\u007fELF";

const CATALOG: Package[] = [
  {
    name: "nginx",
    version: "1.24.0-2ubuntu7.1",
    older: "1.24.0-2ubuntu7",
    arch: "amd64",
    section: "web",
    component: "main",
    pocket: "noble-updates",
    depends: ["nginx-common"],
    description: "small, powerful, scalable web/proxy server",
    longDescription: " Nginx (\"engine X\") is a high-performance web and reverse proxy server\n created by Igor Sysoev.",
    installed: 1606,
    download: 564,
    homepage: "https://nginx.org",
    files: [
      { path: "/usr/sbin/nginx", mode: 0o755, text: ELF },
      { path: "/usr/lib/systemd/system/nginx.service", text: "[Unit]\nDescription=A high performance web server and a reverse proxy server\nAfter=network-online.target\n\n[Service]\nType=forking\nExecStart=/usr/sbin/nginx -g 'daemon on; master_process on;'\n\n[Install]\nWantedBy=multi-user.target\n" },
      { path: "/usr/share/doc/nginx/copyright", text: "Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/\nUpstream-Name: nginx\n" },
    ],
    dirs: ["/usr/share/doc/nginx"],
  },
  {
    name: "nginx-common",
    version: "1.24.0-2ubuntu7.1",
    older: "1.24.0-2ubuntu7",
    arch: "all",
    section: "web",
    component: "main",
    pocket: "noble-updates",
    depends: [],
    description: "small, powerful, scalable web/proxy server - common files",
    longDescription: " Nginx (\"engine X\") is a high-performance web and reverse proxy server\n created by Igor Sysoev.\n .\n This package contains base configuration files used by all versions of nginx.",
    installed: 1040,
    download: 41,
    homepage: "https://nginx.org",
    files: [
      { path: "/etc/nginx/nginx.conf", conf: true, text: "user www-data;\nworker_processes auto;\npid /run/nginx.pid;\n\nevents {\n\tworker_connections 768;\n}\n\nhttp {\n\tinclude /etc/nginx/mime.types;\n\tdefault_type application/octet-stream;\n\taccess_log /var/log/nginx/access.log;\n\terror_log /var/log/nginx/error.log;\n\tinclude /etc/nginx/sites-enabled/*;\n}\n" },
      { path: "/etc/nginx/mime.types", conf: true, text: "types {\n    text/html                             html htm shtml;\n    text/css                              css;\n}\n" },
      { path: "/etc/nginx/sites-available/default", conf: true, text: "server {\n\tlisten 80 default_server;\n\tlisten [::]:80 default_server;\n\troot /var/www/html;\n\tindex index.html index.htm index.nginx-debian.html;\n\tserver_name _;\n}\n" },
      { path: "/var/www/html/index.nginx-debian.html", text: "<!DOCTYPE html>\n<html><head><title>Welcome to nginx!</title></head>\n<body><h1>Welcome to nginx!</h1></body></html>\n" },
    ],
    dirs: ["/etc/nginx/sites-available", "/etc/nginx"],
  },
  {
    name: "nginx-extras",
    version: "1.24.0-2ubuntu7.1",
    older: "1.24.0-2ubuntu7",
    arch: "amd64",
    section: "web",
    component: "universe",
    pocket: "noble-updates",
    depends: ["nginx-common"],
    description: "nginx web/proxy server (extended version)",
    longDescription: " Nginx (\"engine X\") is a high-performance web and reverse proxy server.\n .\n This package provides a version of nginx with the standard modules plus extras.",
    installed: 2200,
    download: 770,
    homepage: "https://nginx.org",
    files: [{ path: "/usr/sbin/nginx-extras", mode: 0o755, text: ELF }],
  },
  {
    name: "prometheus-node-exporter",
    version: "1.7.0-1ubuntu0.1",
    older: "1.7.0-1",
    arch: "amd64",
    section: "net",
    component: "universe",
    pocket: "noble-updates",
    depends: [],
    description: "Prometheus exporter for machine metrics",
    longDescription: " Prometheus exporter for hardware and OS metrics exposed by *NIX kernels,\n written in Go with pluggable metric collectors.",
    installed: 11360,
    download: 4180,
    homepage: "https://github.com/prometheus/node_exporter",
    files: [
      { path: "/usr/bin/prometheus-node-exporter", mode: 0o755, text: ELF },
      { path: "/etc/default/prometheus-node-exporter", conf: true, text: "# Set the command-line arguments to pass to the server.\nARGS=\"\"\n" },
      { path: "/usr/lib/systemd/system/prometheus-node-exporter.service", text: "[Unit]\nDescription=Prometheus exporter for machine metrics\n\n[Service]\nExecStart=/usr/bin/prometheus-node-exporter $ARGS\n\n[Install]\nWantedBy=multi-user.target\n" },
    ],
  },
  {
    name: "apache2",
    version: "2.4.58-1ubuntu8.4",
    older: "2.4.58-1ubuntu8",
    arch: "amd64",
    section: "web",
    component: "main",
    pocket: "noble-updates",
    depends: ["apache2-bin", "apache2-data", "apache2-utils"],
    description: "Apache HTTP Server",
    longDescription: " The Apache HTTP Server Project's goal is to build a secure, efficient and\n extensible HTTP server as standards-compliant open source software.",
    installed: 465,
    download: 90,
    homepage: "https://httpd.apache.org/",
    files: [
      { path: "/etc/apache2/apache2.conf", conf: true },
      { path: "/etc/apache2/sites-available/000-default.conf", conf: true },
      { path: "/usr/sbin/apache2ctl", mode: 0o755, text: ELF },
    ],
    dirs: ["/etc/apache2/sites-available", "/etc/apache2"],
  },
  {
    name: "apache2-bin",
    version: "2.4.58-1ubuntu8.4",
    older: "2.4.58-1ubuntu8",
    arch: "amd64",
    section: "httpd",
    component: "main",
    pocket: "noble-updates",
    depends: [],
    description: "Apache HTTP Server (modules and other binary files)",
    longDescription: " This package contains the Apache HTTP Server modules and binary files.",
    installed: 5170,
    download: 1330,
    homepage: "https://httpd.apache.org/",
    files: [{ path: "/usr/sbin/apache2", mode: 0o755, text: ELF }],
  },
  {
    name: "apache2-data",
    version: "2.4.58-1ubuntu8.4",
    older: "2.4.58-1ubuntu8",
    arch: "all",
    section: "httpd",
    component: "main",
    pocket: "noble-updates",
    depends: [],
    description: "Apache HTTP Server (common files)",
    longDescription: " This package contains data files for the Apache HTTP Server.",
    installed: 450,
    download: 160,
    homepage: "https://httpd.apache.org/",
    files: [{ path: "/usr/share/apache2/icons/README", text: "Apache icons\n" }],
    dirs: ["/usr/share/apache2/icons", "/usr/share/apache2"],
  },
  {
    name: "apache2-utils",
    version: "2.4.58-1ubuntu8.4",
    older: "2.4.58-1ubuntu8",
    arch: "amd64",
    section: "httpd",
    component: "main",
    pocket: "noble-updates",
    depends: [],
    description: "Apache HTTP Server (utility programs for web servers)",
    longDescription: " This package contains utility programs for web servers, such as htpasswd.",
    installed: 213,
    download: 93,
    homepage: "https://httpd.apache.org/",
    files: [{ path: "/usr/bin/htpasswd", mode: 0o755, text: ELF }],
  },
  {
    name: "openssh-server",
    version: "1:9.6p1-3ubuntu13.7",
    older: "1:9.6p1-3ubuntu13.5",
    arch: "amd64",
    section: "net",
    component: "main",
    pocket: "noble-updates,noble-security",
    depends: [],
    description: "secure shell (SSH) server, for secure access from remote machines",
    longDescription: " This package provides the sshd server.",
    installed: 1943,
    download: 510,
    homepage: "https://www.openssh.com/",
    files: [{ path: "/usr/sbin/sshd", mode: 0o755, text: ELF }],
  },
];

/** Packages installed on the base image, and the version each one has there. Not installable or removable here. */
const BASE: { name: string; version: string; arch: string; description: string }[] = [
  { name: "adduser", version: "3.137ubuntu1", arch: "all", description: "add and remove users and groups" },
  { name: "apt", version: "2.7.14build2", arch: "amd64", description: "commandline package manager" },
  { name: "base-files", version: "13ubuntu10.1", arch: "amd64", description: "Debian base system miscellaneous files" },
  { name: "bash", version: "5.2.21-2ubuntu4", arch: "amd64", description: "GNU Bourne Again SHell" },
  { name: "ca-certificates", version: "20240203", arch: "all", description: "Common CA certificates" },
  { name: "coreutils", version: "9.4-3ubuntu6", arch: "amd64", description: "GNU core utilities" },
  { name: "dpkg", version: "1.22.6ubuntu6.1", arch: "amd64", description: "Debian package management system" },
  { name: "grep", version: "3.11-4build1", arch: "amd64", description: "GNU grep, egrep and fgrep" },
  { name: "libc6", version: "2.39-0ubuntu8.3", arch: "amd64", description: "GNU C Library: Shared libraries" },
  { name: "login", version: "1:4.13+dfsg1-4ubuntu3.2", arch: "amd64", description: "system login tools" },
  { name: "passwd", version: "1:4.13+dfsg1-4ubuntu3.2", arch: "amd64", description: "change and administer password and group data" },
  { name: "sudo", version: "1.9.15p5-3ubuntu5", arch: "amd64", description: "Provide limited super user privileges to specific users" },
  { name: "systemd", version: "255.4-1ubuntu8.4", arch: "amd64", description: "system and service manager" },
];

const STATUS = "/var/lib/dpkg/status";
const EXTENDED = "/var/lib/apt/extended_states";
const STAMP = "/var/lib/apt/periodic/update-success-stamp";
const LISTS = ["archive.ubuntu.com_ubuntu_dists_noble_InRelease", "archive.ubuntu.com_ubuntu_dists_noble-updates_InRelease", "security.ubuntu.com_ubuntu_dists_noble-security_InRelease"];
const LIST_DIR = "/var/lib/apt/lists";
const NOW = () => CLOCK.toISOString();
const ARCHIVE = "http://archive.ubuntu.com/ubuntu";
const DOWNLOAD_BASE = 62_000;

type Entry = { name: string; version: string; want: "install" | "hold" | "deinstall"; state: "installed" | "config-files" };

const catalog = (name: string) => CATALOG.find((p) => p.name === name);

function put(state: MachineState, path: string, content: string, mode = 0o644) {
  ensureDirs(state, parentOf(path));
  state.nodes[path] = { type: "file", owner: "root", group: "root", mode, mtime: NOW(), content };
}

function ensureDirs(state: MachineState, dir: string) {
  if (!dir || dir === "/" || state.nodes[dir]) return;
  ensureDirs(state, parentOf(dir));
  state.nodes[dir] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: NOW() };
}

function text(state: MachineState, path: string) {
  const node = state.nodes[path];
  return node?.type === "file" ? node.content : null;
}

function render(entries: Entry[]) {
  return entries
    .map((e) => {
      const known = catalog(e.name);
      const base = BASE.find((b) => b.name === e.name);
      const arch = known?.arch ?? base?.arch ?? "amd64";
      const description = known?.description ?? base?.description ?? "";
      const lines = [`Package: ${e.name}`, `Status: ${e.want} ok ${e.state}`, "Priority: optional", `Architecture: ${arch}`, `Version: ${e.version}`];
      if (known?.depends.length) lines.push(`Depends: ${known.depends.join(", ")}`);
      lines.push(`Description: ${description}`);
      return lines.join("\n");
    })
    .join("\n\n") + "\n";
}

/** The base image: the base packages plus apache2 and its three helpers, left behind by the image builder. */
function defaults(): Entry[] {
  const base: Entry[] = BASE.map((b) => ({ name: b.name, version: b.version, want: "install", state: "installed" }));
  const left = ["apache2", "apache2-bin", "apache2-data", "apache2-utils"].map((name) => ({ name, version: catalog(name)!.version, want: "install" as const, state: "installed" as const }));
  const ssh: Entry = { name: "openssh-server", version: catalog("openssh-server")!.older!, want: "install", state: "installed" };
  return [...base, ...left, ssh].sort((a, b) => a.name.localeCompare(b.name));
}

/** Reads the installed-package database, creating the base image's files the first time it is needed. */
function readStatus(state: MachineState): Entry[] {
  let raw = text(state, STATUS);
  if (raw === null) {
    const entries = defaults();
    put(state, STATUS, render(entries));
    put(state, EXTENDED, "Package: apache2-bin\nArchitecture: amd64\nAuto-Installed: 1\n\nPackage: apache2-data\nArchitecture: all\nAuto-Installed: 1\n\nPackage: apache2-utils\nArchitecture: amd64\nAuto-Installed: 1\n");
    for (const name of ["apache2", "apache2-bin", "apache2-data", "apache2-utils", "openssh-server"]) for (const file of catalog(name)!.files) if (!state.nodes[file.path]) put(state, file.path, file.text ?? "", file.mode);
    raw = text(state, STATUS) ?? "";
  }
  const entries: Entry[] = [];
  for (const block of raw.split(/\n\n+/)) {
    const field = (key: string) => new RegExp(`^${key}: (.*)$`, "m").exec(block)?.[1];
    const name = field("Package");
    const status = field("Status")?.split(" ");
    const version = field("Version");
    if (!name || !status || !version) continue;
    entries.push({ name, version, want: status[0] as Entry["want"], state: status[2] as Entry["state"] });
  }
  return entries;
}

function writeStatus(state: MachineState, entries: Entry[]) {
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));
  const node = state.nodes[STATUS];
  if (node?.type === "file") {
    node.content = render(sorted);
    node.mtime = NOW();
  } else put(state, STATUS, render(sorted));
}

function readAuto(state: MachineState): Set<string> {
  readStatus(state);
  const names = new Set<string>();
  for (const block of (text(state, EXTENDED) ?? "").split(/\n\n+/)) {
    const name = /^Package: (.*)$/m.exec(block)?.[1];
    if (name && /^Auto-Installed: 1$/m.test(block)) names.add(name);
  }
  return names;
}

function writeAuto(state: MachineState, names: Set<string>) {
  const body = [...names].sort().map((name) => `Package: ${name}\nArchitecture: ${catalog(name)?.arch ?? "amd64"}\nAuto-Installed: 1`).join("\n\n");
  const node = state.nodes[EXTENDED];
  if (node?.type === "file") node.content = body ? `${body}\n` : "";
  else put(state, EXTENDED, body ? `${body}\n` : "");
}

const indexed = (state: MachineState) => !!state.nodes[`${LIST_DIR}/${LISTS[0]}`];
const isRoot = (state: MachineState) => state.user === "root";
const installedEntry = (entries: Entry[], name: string) => entries.find((e) => e.name === name && e.state === "installed");

/** What the repositories offer for a package: only after `apt update`. */
function candidate(state: MachineState, name: string): Package | undefined {
  return indexed(state) ? catalog(name) : undefined;
}

function wrap(names: string[]) {
  const lines: string[] = [];
  let line = " ";
  for (const name of names) {
    if (line.length + name.length + 1 > 78 && line.trim()) {
      lines.push(line);
      line = " ";
    }
    line += ` ${name}`;
  }
  lines.push(line);
  return lines.join("\n") + "\n";
}

const READING = "Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\n";
const lockError = (): Result => ({ out: "", err: "E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n", code: 100 });

function logLine(state: MachineState, action: string, name: string, from: string, to: string) {
  const node = state.nodes["/var/log/dpkg.log"];
  const stamp = NOW().slice(0, 19).replace("T", " ");
  if (node?.type === "file") node.content += `${stamp} ${action} ${name}:${catalog(name)?.arch ?? "amd64"} ${from} ${to}\n`;
}

function installFiles(state: MachineState, pkg: Package) {
  for (const file of pkg.files) if (!state.nodes[file.path]) put(state, file.path, file.text ?? "", file.mode);
}

function removeFiles(state: MachineState, pkg: Package, purge: boolean) {
  for (const file of pkg.files) {
    if (file.conf && !purge) continue;
    delete state.nodes[file.path];
    // Tidy empty directories this package's files were in.
    let dir = parentOf(file.path);
    while ((pkg.dirs ?? []).includes(dir) && !Object.keys(state.nodes).some((path) => parentOf(path) === dir)) {
      delete state.nodes[dir];
      dir = parentOf(dir);
    }
  }
}

function filesOf(entries: Entry[], name: string) {
  const found = entries.find((e) => e.name === name);
  return found && found.state === "installed" ? catalog(name)?.files.map((f) => f.path) ?? [] : [];
}

// ---- apt -----------------------------------------------------------------------------------

const APT_FLAGS = ["y", "s", "q", "f", "V", "yes", "assume-yes", "simulate", "just-print", "dry-run", "no-install-recommends", "purge", "installed", "upgradable", "all-versions", "quiet", "show-progress", "fix-broken", "t", "no-upgrade", "only-upgrade", "reinstall", "autoremove", "fix-missing", "allow-change-held-packages"];

function aptUpdate(state: MachineState): Result {
  if (!isRoot(state))
    return { out: "Reading package lists... Done\n", err: "E: Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)\nE: Unable to lock directory /var/lib/apt/lists/\nW: Problem unlinking the file /var/cache/apt/pkgcache.bin - RemoveCaches (13: Permission denied)\nW: Problem unlinking the file /var/cache/apt/srcpkgcache.bin - RemoveCaches (13: Permission denied)\n", code: 100 };
  const hit = indexed(state);
  for (const name of LISTS) put(state, `${LIST_DIR}/${name}`, `Origin: Ubuntu\nLabel: Ubuntu\nSuite: ${name.includes("security") ? "noble-security" : name.includes("updates") ? "noble-updates" : "noble"}\nCodename: noble\n`);
  put(state, STAMP, "");
  const entries = readStatus(state);
  const upgradable = upgrades(state, entries).length;
  const rows = hit
    ? ["Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease", "Hit:2 http://archive.ubuntu.com/ubuntu noble-updates InRelease", "Hit:3 http://security.ubuntu.com/ubuntu noble-security InRelease"]
    : ["Get:1 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]", "Hit:2 http://archive.ubuntu.com/ubuntu noble InRelease", "Get:3 http://archive.ubuntu.com/ubuntu noble-updates InRelease [126 kB]", "Get:4 http://security.ubuntu.com/ubuntu noble-security/main amd64 Packages [1,108 kB]", "Get:5 http://archive.ubuntu.com/ubuntu noble-updates/main amd64 Packages [1,365 kB]", "Get:6 http://archive.ubuntu.com/ubuntu noble-updates/universe amd64 Packages [1,128 kB]"];
  const fetched = hit ? "" : "Fetched 3,853 kB in 2s (1,926 kB/s)\n";
  const summary = upgradable === 0 ? "All packages are up to date.\n" : `${upgradable} package${upgradable === 1 ? "" : "s"} can be upgraded. Run 'apt list --upgradable' to see ${upgradable === 1 ? "it" : "them"}.\n`;
  return ok(`${rows.join("\n")}\n${fetched}${READING}${summary}`);
}

function upgrades(state: MachineState, entries: Entry[]) {
  if (!indexed(state)) return [];
  return entries.filter((e) => e.state === "installed" && e.want !== "hold" && catalog(e.name) && catalog(e.name)!.version !== e.version).map((e) => catalog(e.name)!);
}

/** Packages that would be removed by `autoremove`: automatically installed and not needed by any manually installed package. */
function unneeded(state: MachineState, entries: Entry[]) {
  const auto = readAuto(state);
  const needed = new Set<string>();
  const visit = (name: string) => {
    if (needed.has(name)) return;
    needed.add(name);
    for (const dep of catalog(name)?.depends ?? []) visit(dep);
  };
  for (const e of entries) if (e.state === "installed" && !auto.has(e.name)) visit(e.name);
  return entries.filter((e) => e.state === "installed" && auto.has(e.name) && !needed.has(e.name)).map((e) => e.name);
}

function count(n: number) {
  return n.toLocaleString("en-US");
}

type Plan = { upgrade: Package[]; install: Package[]; remove: string[]; purge: boolean };

function summarise(state: MachineState, entries: Entry[], plan: Plan, extra: string[], opts: { yes: boolean; simulate: boolean; root: boolean }): Result {
  const notUpgraded = upgrades(state, entries).filter((p) => !plan.upgrade.some((u) => u.name === p.name)).length;
  let out = READING;
  if (extra.length) out += `The following additional packages will be installed:\n${wrap(extra)}`;
  const gone = plan.remove.filter((name) => !plan.install.some((p) => p.name === name));
  if (plan.install.length) out += `The following NEW packages will be installed:\n${wrap(plan.install.map((p) => p.name))}`;
  if (gone.length) out += `The following packages will be REMOVED:\n${wrap(gone.map((n) => (plan.purge ? `${n}*` : n)))}`;
  if (plan.upgrade.length) out += `The following packages will be upgraded:\n${wrap(plan.upgrade.map((p) => p.name))}`;
  out += `${plan.upgrade.length} upgraded, ${plan.install.length} newly installed, ${gone.length} to remove and ${notUpgraded} not upgraded.\n`;
  const download = [...plan.install, ...plan.upgrade].reduce((sum, p) => sum + p.download, 0);
  if (download) out += `Need to get ${count(download)} kB of archives.\n`;
  const added = plan.install.reduce((sum, p) => sum + p.installed, 0);
  const freed = gone.reduce((sum, n) => sum + (catalog(n)?.installed ?? 0), 0);
  const delta = added - freed;
  if (delta > 0) out += `After this operation, ${count(delta)} kB of additional disk space will be used.\n`;
  else if (delta < 0) out += `After this operation, ${count(-delta)} kB disk space will be freed.\n`;
  if (opts.simulate) {
    for (const pkg of plan.install) out += `Inst ${pkg.name} (${pkg.version} Ubuntu:24.04/${pkg.pocket} [${pkg.arch}])\n`;
    for (const pkg of plan.upgrade) out += `Inst ${pkg.name} [${entries.find((e) => e.name === pkg.name)?.version}] (${pkg.version} Ubuntu:24.04/${pkg.pocket} [${pkg.arch}])\n`;
    for (const name of gone) out += `Remv ${name} [${entries.find((e) => e.name === name)?.version}]\n`;
    for (const pkg of [...plan.install, ...plan.upgrade]) out += `Conf ${pkg.name} (${pkg.version} Ubuntu:24.04/${pkg.pocket} [${pkg.arch}])\n`;
    if (!opts.root) out += "NOTE: This is only a simulation!\n      apt needs root privileges for real execution.\n      Keep also in mind that locking is deactivated,\n      so don't depend on the relevant output.\n";
    return ok(out);
  }
  // The simulator does not stop to ask: it answers the question for the learner.
  if (!opts.yes && (plan.install.length || plan.upgrade.length || gone.length)) out += "Do you want to continue? [Y/n] \n";
  return ok(out);
}

function applyPlan(state: MachineState, entries: Entry[], plan: Plan, manual: Set<string>): string {
  let out = "";
  const auto = readAuto(state);
  const baseFiles = 62_000 + entries.filter((e) => e.state === "installed").length * 40;
  const fetch = [...plan.install, ...plan.upgrade];
  fetch.forEach((pkg, index) => {
    out += `Get:${index + 1} ${ARCHIVE} ${pkg.pocket.split(",")[0]}/${pkg.component} amd64 ${pkg.name} ${pkg.arch} ${pkg.version} [${count(pkg.download)} kB]\n`;
  });
  if (fetch.length) out += `Fetched ${count(fetch.reduce((s, p) => s + p.download, 0))} kB in 1s (${count(Math.round(DOWNLOAD_BASE / 30))} kB/s)\n`;
  for (const name of plan.remove.filter((n) => !plan.install.some((p) => p.name === n))) {
    const entry = entries.find((e) => e.name === name)!;
    const pkg = catalog(name);
    if (!pkg) continue;
    if (name === plan.remove[0]) out += `(Reading database ... ${baseFiles} files and directories currently installed.)\n`;
    out += `Removing ${name} (${entry.version}) ...\n`;
    removeFiles(state, pkg, plan.purge);
    if (plan.purge) {
      out += `Purging configuration files for ${name} (${entry.version}) ...\n`;
      entries.splice(entries.indexOf(entry), 1);
    } else {
      entry.want = "deinstall";
      entry.state = "config-files";
      if (!pkg.files.some((f) => f.conf)) entries.splice(entries.indexOf(entry), 1);
    }
    auto.delete(name);
    logLine(state, plan.purge ? "purge" : "remove", name, entry.version, "<none>");
  }
  if (fetch.length) out += `(Reading database ... ${baseFiles} files and directories currently installed.)\n`;
  for (const pkg of fetch) {
    const previous = entries.find((e) => e.name === pkg.name);
    const upgrading = previous?.state === "installed";
    if (!upgrading) out += `Selecting previously unselected package ${pkg.name}.\n`;
    out += `Preparing to unpack .../${pkg.name}_${pkg.version}_${pkg.arch}.deb ...\nUnpacking ${pkg.name} (${pkg.version}) ${upgrading ? `over (${previous!.version}) ` : ""}...\n`;
  }
  for (const pkg of fetch) {
    const previous = entries.find((e) => e.name === pkg.name);
    out += `Setting up ${pkg.name} (${pkg.version}) ...\n`;
    installFiles(state, pkg);
    if (previous) {
      previous.version = pkg.version;
      previous.state = "installed";
      previous.want = "install";
    } else entries.push({ name: pkg.name, version: pkg.version, want: "install", state: "installed" });
    logLine(state, previous?.state === "installed" ? "upgrade" : "install", pkg.name, previous ? previous.version : "<none>", pkg.version);
    if (!manual.has(pkg.name) && !previous) auto.add(pkg.name);
    if (manual.has(pkg.name)) auto.delete(pkg.name);
  }
  writeStatus(state, entries);
  writeAuto(state, auto);
  return out;
}

function aptInstallLike(state: MachineState, cmd: string, verb: string, args: string[]): Result {
  const { flags, operands } = parse(args, "t");
  const bad = [...flags].find((f) => !APT_FLAGS.includes(f));
  if (bad) return fail(`E: Command line option '${bad.length === 1 ? bad : `--${bad}`}' [from ${bad.length === 1 ? `-${bad}` : `--${bad}`}] is not understood in combination with the other options.\n`, 100);
  const simulate = flags.has("s") || flags.has("simulate") || flags.has("dry-run") || flags.has("just-print");
  const yes = flags.has("y") || flags.has("yes") || flags.has("assume-yes");
  const purgeFlag = flags.has("purge");
  const root = isRoot(state);
  if (!simulate && !root) return lockError();
  const entries = readStatus(state);
  const plan: Plan = { upgrade: [], install: [], remove: [], purge: verb === "purge" || purgeFlag };
  const manual = new Set<string>();
  const extra: string[] = [];
  let out = "";
  if (verb === "install") {
    if (!operands.length) return ok("");
    const wanted: string[] = [];
    for (const name of operands) {
      if (name.startsWith("./") || name.startsWith("/") || name.endsWith(".deb")) return fail(`E: Unsupported file ${name} given on commandline\n`, 100);
      const pkg = candidate(state, name);
      if (!pkg) {
        const known = BASE.find((b) => b.name === name);
        if (known && installedEntry(entries, name)) {
          const e = installedEntry(entries, name)!;
          out += `${name} is already the newest version (${e.version}).\n`;
          continue;
        }
        return fail(`E: Unable to locate package ${name}\n`, 100);
      }
      wanted.push(name);
    }
    const add = (name: string, direct: boolean) => {
      const pkg = catalog(name)!;
      const has = installedEntry(entries, name);
      if (has && has.version === pkg.version) {
        if (direct) {
          out += `${name} is already the newest version (${has.version}).\n`;
          manual.add(name);
        }
        return;
      }
      if (has && direct) {
        if (!plan.upgrade.includes(pkg) && has.want !== "hold") plan.upgrade.push(pkg);
        manual.add(name);
        return;
      }
      if (has) return;
      if (!plan.install.includes(pkg)) plan.install.push(pkg);
      if (direct) manual.add(name);
      else extra.push(name);
      for (const dep of pkg.depends) add(dep, false);
    };
    for (const name of wanted) add(name, true);
    plan.install.sort((a, b) => a.name.localeCompare(b.name));
    extra.sort();
    // Direct requests already shown as NEW need not be listed again as "additional".
    for (let i = extra.length - 1; i >= 0; i -= 1) if (manual.has(extra[i])) extra.splice(i, 1);
    if (!plan.install.length && !plan.upgrade.length) {
      const notUpgraded = upgrades(state, entries).length;
      return ok(`${READING}${out}0 upgraded, 0 newly installed, 0 to remove and ${notUpgraded} not upgraded.\n`);
    }
  } else {
    // remove and purge
    const names: string[] = [];
    for (const name of operands) {
      const entry = entries.find((e) => e.name === name);
      if (!entry || (!installedEntry(entries, name) && !(plan.purge && entry.state === "config-files"))) {
        if (!entry && !catalog(name) && !BASE.some((b) => b.name === name)) return fail(`E: Unable to locate package ${name}\n`, 100);
        out += `Package '${name}' is not installed, so not removed\n`;
        continue;
      }
      if (BASE.some((b) => b.name === name)) return fail(`E: Removing essential system-critical packages is not permitted. This might break the system.\n`, 100);
      names.push(name);
    }
    plan.remove = names;
    if (!names.length) return { out: `${READING}${out}0 upgraded, 0 newly installed, 0 to remove and ${upgrades(state, entries).length} not upgraded.\n`, err: "", code: 0 };
    const stay = entries.filter((e) => e.state === "installed" && !names.includes(e.name));
    for (const e of stay) {
      const needs = catalog(e.name)?.depends.filter((d) => names.includes(d)) ?? [];
      if (needs.length && !plan.remove.includes(e.name)) plan.remove.push(e.name);
    }
    plan.remove.sort();
    // What the removal leaves behind: automatically installed packages nothing else needs.
    const after = entries.map((e) => ({ ...e, state: plan.remove.includes(e.name) ? ("config-files" as const) : e.state }));
    const orphans = unneeded(state, after).filter((n) => !plan.remove.includes(n));
    if (orphans.length) out += `The following packages were automatically installed and are no longer required:\n${wrap(orphans)}Use 'sudo apt autoremove' to remove them.\n`;
  }
  const summary = summarise(state, entries, plan, extra, { yes, simulate, root });
  if (simulate) return ok(summary.out.replace(READING, `${READING}${out}`));
  const body = summary.out.replace(READING, `${READING}${out}`);
  return ok(body + applyPlan(state, entries, plan, manual));
}

function aptAutoremove(state: MachineState, args: string[]): Result {
  const { flags } = parse(args);
  const simulate = flags.has("s") || flags.has("simulate");
  if (!simulate && !isRoot(state)) return lockError();
  const entries = readStatus(state);
  const names = unneeded(state, entries);
  const purge = flags.has("purge");
  const plan: Plan = { upgrade: [], install: [], remove: names, purge };
  if (!names.length) return ok(`${READING}0 upgraded, 0 newly installed, 0 to remove and ${upgrades(state, entries).length} not upgraded.\n`);
  const summary = summarise(state, entries, plan, [], { yes: flags.has("y") || flags.has("yes"), simulate, root: isRoot(state) });
  return simulate ? summary : ok(summary.out + applyPlan(state, entries, plan, new Set()));
}

function aptUpgrade(state: MachineState, args: string[], full: boolean): Result {
  const { flags } = parse(args);
  const simulate = flags.has("s") || flags.has("simulate");
  if (!simulate && !isRoot(state)) return lockError();
  const entries = readStatus(state);
  const plan: Plan = { upgrade: upgrades(state, entries), install: [], remove: [], purge: false };
  void full;
  if (!plan.upgrade.length) return ok(`Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\nCalculating upgrade... Done\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\n`);
  const summary = summarise(state, entries, plan, [], { yes: flags.has("y") || flags.has("yes"), simulate, root: isRoot(state) });
  const first = summary.out.replace(READING, `${READING}Calculating upgrade... Done\n`);
  return simulate ? ok(first) : ok(first + applyPlan(state, entries, plan, new Set()));
}

function aptList(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const entries = readStatus(state);
  const auto = readAuto(state);
  const rows: string[] = [];
  const match = (name: string) => !operands.length || operands.some((p) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(name));
  if (flags.has("upgradable")) {
    for (const pkg of upgrades(state, entries)) if (match(pkg.name)) rows.push(`${pkg.name}/${pkg.pocket} ${pkg.version} ${pkg.arch} [upgradable from: ${entries.find((e) => e.name === pkg.name)!.version}]`);
  } else if (flags.has("installed")) {
    for (const e of entries.filter((x) => x.state === "installed")) {
      if (!match(e.name)) continue;
      const pkg = catalog(e.name);
      const base = BASE.find((b) => b.name === e.name);
      const arch = pkg?.arch ?? base?.arch ?? "amd64";
      rows.push(`${e.name}/${pkg?.pocket ?? "noble"} ${e.version} ${arch} [installed${auto.has(e.name) ? ",automatic" : ""}]`);
    }
  } else if (indexed(state)) {
    for (const pkg of CATALOG) {
      if (!match(pkg.name)) continue;
      const e = installedEntry(entries, pkg.name);
      rows.push(`${pkg.name}/${pkg.pocket} ${pkg.version} ${pkg.arch}${e ? ` [installed${auto.has(e.name) ? ",automatic" : ""}${e.version !== pkg.version ? `,upgradable to: ${pkg.version}` : ""}]` : ""}`);
    }
  }
  return { out: `Listing... Done\n${rows.map((r) => `${r}\n`).join("")}`, err: "", code: 0 };
}

function aptSearch(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  if (!operands.length) return fail("E: You must give at least one search pattern\n", 100);
  const entries = readStatus(state);
  const auto = readAuto(state);
  let out = "Sorting... Done\nFull Text Search... Done\n";
  if (indexed(state)) {
    for (const pkg of CATALOG) {
      const hay = `${pkg.name} ${pkg.description} ${pkg.longDescription}`.toLowerCase();
      if (!operands.every((term) => hay.includes(term.toLowerCase()))) continue;
      const e = installedEntry(entries, pkg.name);
      out += `${pkg.name}/${pkg.pocket} ${pkg.version} ${pkg.arch}${e ? ` [installed${auto.has(pkg.name) ? ",automatic" : ""}]` : ""}\n  ${pkg.description}\n\n`;
    }
  }
  return ok(out);
}

function aptShow(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  if (!operands.length) return fail("E: No packages found\n", 100);
  let out = "";
  for (const name of operands) {
    const pkg = candidate(state, name);
    if (!pkg) return { out, err: `N: Unable to locate package ${name}\nE: No packages found\n`, code: 100 };
    out += `Package: ${pkg.name}\nVersion: ${pkg.version}\nPriority: optional\nSection: ${pkg.component === "universe" ? "universe/" : ""}${pkg.section}\nOrigin: Ubuntu\nMaintainer: ${MAINTAINER}\nBugs: https://bugs.launchpad.net/ubuntu/+filebug\nInstalled-Size: ${count(pkg.installed)} kB\n`;
    if (pkg.depends.length) out += `Depends: ${pkg.depends.map((d) => `${d} (= ${catalog(d)?.version ?? pkg.version})`).join(", ")}\n`;
    if (pkg.homepage) out += `Homepage: ${pkg.homepage}\n`;
    out += `Download-Size: ${count(pkg.download)} kB\nAPT-Sources: ${ARCHIVE} ${pkg.pocket.split(",")[0]}/${pkg.component} amd64 Packages\nDescription: ${pkg.description}\n${pkg.longDescription}\n\n`;
  }
  return ok(out);
}

function aptDepends(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  let out = "";
  for (const name of operands) {
    const pkg = candidate(state, name);
    if (!pkg) return { out, err: `E: Unable to locate package ${name}\n`, code: 100 };
    out += `${pkg.name}\n${pkg.depends.map((d) => `  Depends: ${d}\n`).join("")}`;
  }
  return ok(out);
}

function policy(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  const entries = readStatus(state);
  let out = "";
  let err = "";
  for (const name of operands) {
    const pkg = catalog(name);
    const e = installedEntry(entries, name);
    if (!pkg || (!indexed(state) && !e)) {
      err += `N: Unable to locate package ${name}\n`;
      continue;
    }
    const installed = e?.version ?? "(none)";
    const cand = indexed(state) ? pkg.version : e!.version;
    out += `${name}:\n  Installed: ${installed}\n  Candidate: ${cand}\n  Version table:\n`;
    const table: [string, string[]][] = [];
    if (indexed(state)) {
      table.push([pkg.version, [`500 ${ARCHIVE} ${pkg.pocket.split(",")[0]}/${pkg.component} amd64 Packages`]]);
      if (pkg.older) table.push([pkg.older, [`500 ${ARCHIVE} noble/${pkg.component} amd64 Packages`]]);
    }
    if (e && !table.some(([v]) => v === e.version)) table.push([e.version, ["100 /var/lib/dpkg/status"]]);
    else if (e) table.find(([v]) => v === e.version)![1].push("100 /var/lib/dpkg/status");
    for (const [version, sources] of table) out += ` ${e?.version === version ? "***" : "   "} ${version} 500\n${sources.map((s) => `        ${s}\n`).join("")}`;
  }
  return { out, err, code: 0 };
}

export function runApt(state: MachineState, args: string[], cmd = "apt"): Result {
  const rest = [...args];
  const verbAt = rest.findIndex((a) => !a.startsWith("-"));
  if (verbAt === -1) return ok(`apt 2.7.14build2 (amd64)\nUsage: ${cmd} [options] command\n`);
  const verb = rest.splice(verbAt, 1)[0];
  const tail = rest;
  switch (verb) {
    case "update":
      return aptUpdate(state);
    case "upgrade":
      return aptUpgrade(state, tail, false);
    case "full-upgrade":
    case "dist-upgrade":
      return aptUpgrade(state, tail, true);
    case "install":
    case "remove":
    case "purge":
      return aptInstallLike(state, cmd, verb, tail);
    case "autoremove":
    case "autopurge":
      return aptAutoremove(state, verb === "autopurge" ? [...tail, "--purge"] : tail);
    case "list":
      return aptList(state, tail);
    case "search":
      return aptSearch(state, tail);
    case "show":
      return aptShow(state, tail);
    case "depends":
      return aptDepends(state, tail);
    case "policy":
      return policy(state, tail);
    default:
      return fail(`E: Invalid operation ${verb}\n`, 100);
  }
}

export function runAptCache(state: MachineState, args: string[]): Result {
  const [verb, ...tail] = args;
  switch (verb) {
    case "policy":
      return policy(state, tail);
    case "show":
      return aptShow(state, tail);
    case "depends":
      return aptDepends(state, tail);
    case "search":
      return aptSearch(state, tail);
    default:
      return fail(verb ? `E: Invalid operation ${verb}\n` : "Usage: apt-cache [options] command\n", verb ? 100 : 1);
  }
}

export function runAptMark(state: MachineState, args: string[]): Result {
  const [verb, ...names] = args;
  const entries = readStatus(state);
  if (verb === "showhold") return ok(entries.filter((e) => e.want === "hold" && e.state === "installed").map((e) => `${e.name}\n`).join(""));
  if (verb === "hold" || verb === "unhold") {
    if (!names.length) return fail("E: No packages found\n", 100);
    if (!isRoot(state)) return { out: "", err: "E: Could not open lock file /var/lib/dpkg/lock - open (13: Permission denied)\nE: Unable to lock the administration directory (/var/lib/dpkg/), are you root?\n", code: 100 };
    let out = "";
    for (const name of names) {
      const entry = installedEntry(entries, name);
      if (!entry) return { out, err: `E: Can not find package '${name}'\n`.replace("Can not find", "Unable to locate"), code: 100 };
      if (verb === "hold") {
        out += entry.want === "hold" ? `${name} was already set on hold.\n` : `${name} set on hold.\n`;
        entry.want = "hold";
      } else {
        out += entry.want === "hold" ? `Canceled hold on ${name}.\n` : `${name} was not on hold.\n`;
        entry.want = "install";
      }
    }
    writeStatus(state, entries);
    return ok(out);
  }
  if (verb === "auto" || verb === "manual") {
    if (!isRoot(state)) return { out: "", err: "E: Could not open lock file /var/lib/dpkg/lock - open (13: Permission denied)\nE: Unable to lock the administration directory (/var/lib/dpkg/), are you root?\n", code: 100 };
    const auto = readAuto(state);
    let out = "";
    for (const name of names) {
      if (!installedEntry(entries, name)) return fail(`E: Unable to locate package ${name}\n`, 100);
      if (verb === "auto") auto.add(name);
      else auto.delete(name);
      out += `${name} set to ${verb === "auto" ? "automatically" : "manually"} installed.\n`;
    }
    writeAuto(state, auto);
    return ok(out);
  }
  if (verb === "showmanual" || verb === "showauto") {
    const auto = readAuto(state);
    return ok(entries.filter((e) => e.state === "installed" && auto.has(e.name) === (verb === "showauto")).map((e) => `${e.name}\n`).join(""));
  }
  return fail(verb ? `E: Invalid operation ${verb}\n` : "Usage: apt-mark [options] {auto|manual|hold|unhold|showauto|showmanual|showhold} packages\n", verb ? 100 : 1);
}

// ---- dpkg and dpkg-query --------------------------------------------------------------------

function globRegExp(pattern: string) {
  return new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
}

const archOf = (name: string) => catalog(name)?.arch ?? BASE.find((b) => b.name === name)?.arch ?? "amd64";
const descriptionOf = (name: string) => catalog(name)?.description ?? BASE.find((b) => b.name === name)?.description ?? "";

function dpkgList(state: MachineState, patterns: string[]): Result {
  const entries = readStatus(state);
  const rows = entries.filter((e) => (!patterns.length ? true : patterns.some((p) => globRegExp(p).test(e.name) || globRegExp(p).test(`${e.name}:${archOf(e.name)}`)))).filter((e) => patterns.length || e.state === "installed" || e.state === "config-files");
  if (patterns.length) {
    const missing = patterns.filter((p) => !entries.some((e) => globRegExp(p).test(e.name)));
    if (missing.length && !rows.length) return fail(`dpkg-query: no packages found matching ${missing[0]}\n`, 1);
  }
  const nameW = Math.max(4, ...rows.map((e) => e.name.length));
  const verW = Math.max(7, ...rows.map((e) => e.version.length));
  const archW = Math.max(12, ...rows.map((e) => archOf(e.name).length));
  const code = (e: Entry) => `${e.want === "hold" ? "h" : e.want === "deinstall" ? "r" : "i"}${e.state === "installed" ? "i" : "c"} `;
  let out = "Desired=Unknown/Install/Remove/Purge/Hold\n| Status=Not/Inst/Conf-files/Unpacked/halF-conf/Half-inst/trig-aWait/Trig-pend\n|/ Err?=(none)/Reinst-required (Status,Err: uppercase=bad)\n";
  out += `||/ ${"Name".padEnd(nameW)} ${"Version".padEnd(verW)} ${"Architecture".padEnd(archW)} Description\n`;
  out += `+++-${"=".repeat(nameW)}-${"=".repeat(verW)}-${"=".repeat(archW)}-${"=".repeat(11)}\n`;
  for (const e of rows) out += `${code(e)} ${e.name.padEnd(nameW)} ${e.version.padEnd(verW)} ${archOf(e.name).padEnd(archW)} ${descriptionOf(e.name)}\n`;
  return ok(out);
}

function listFiles(state: MachineState, names: string[]): Result {
  const entries = readStatus(state);
  let out = "";
  let err = "";
  for (const name of names) {
    const entry = installedEntry(entries, name) ?? entries.find((e) => e.name === name && e.state === "config-files");
    if (!entry) {
      err += `dpkg-query: package '${name}' is not installed\nUse dpkg --info (= dpkg-deb --info) to examine archive files.\n`;
      continue;
    }
    const files = catalog(name)?.files.map((f) => f.path) ?? [];
    const all = new Set<string>(["/."]);
    for (const file of files) {
      let dir = parentOf(file);
      while (dir && dir !== "/") {
        all.add(dir);
        dir = parentOf(dir);
      }
      all.add(file);
    }
    out += [...all].sort((a, b) => (a === "/." ? -1 : b === "/." ? 1 : a < b ? -1 : 1)).join("\n") + "\n";
  }
  return { out, err, code: err ? 1 : 0 };
}

function owner(state: MachineState, patterns: string[]): Result {
  const entries = readStatus(state);
  let out = "";
  let err = "";
  for (const pattern of patterns) {
    const test = pattern.includes("*") || pattern.includes("?") || pattern.includes("[") ? globRegExp(pattern) : null;
    const hits = new Map<string, string[]>();
    for (const e of entries) {
      for (const file of filesOf(entries, e.name)) {
        const real = file;
        if (test ? test.test(real) : real === pattern) {
          const list = hits.get(real) ?? [];
          list.push(e.name);
          hits.set(real, list);
        }
      }
    }
    if (!hits.size) err += `dpkg-query: no path found matching pattern ${pattern}\n`;
    for (const [file, names] of hits) out += `${names.sort().join(", ")}: ${file}\n`;
  }
  return { out, err, code: err ? 1 : 0 };
}

function formatted(state: MachineState, format: string, names: string[]): Result {
  const entries = readStatus(state);
  const rows = entries.filter((e) => (e.state === "installed" || e.state === "config-files") && (!names.length || names.some((n) => globRegExp(n).test(e.name))));
  const missing = names.filter((n) => !entries.some((e) => globRegExp(n).test(e.name) && (e.state === "installed" || e.state === "config-files")));
  let out = "";
  for (const e of rows) {
    out += format
      .replace(/\$\{Package\}/g, e.name)
      .replace(/\$\{Version\}/g, e.version)
      .replace(/\$\{Architecture\}/g, archOf(e.name))
      .replace(/\$\{db:Status-Abbrev\}/g, `${e.want === "hold" ? "h" : "i"}${e.state === "installed" ? "i" : "c"} `)
      .replace(/\$\{binary:Package\}/g, e.name)
      .replace(/\$\{Status\}/g, `${e.want} ok ${e.state}`)
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t");
  }
  const err = missing.map((n) => `dpkg-query: no packages found matching ${n}\n`).join("");
  return { out, err, code: missing.length ? 1 : 0 };
}

export function runDpkgQuery(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "f");
  if (flags.has("l") || flags.has("list")) return dpkgList(state, operands);
  if (flags.has("L") || flags.has("listfiles")) return listFiles(state, operands);
  if (flags.has("S") || flags.has("search")) return owner(state, operands);
  if (flags.has("W") || flags.has("show")) {
    // dpkg takes the text after `-f` as the format; a leading "=" (as in -f='...') is not part of it.
    const fmt = values.f !== undefined ? values.f.replace(/^=/, "") : "${binary:Package}\t${Version}\n";
    return formatted(state, fmt, operands);
  }
  return fail("Usage: dpkg-query [<option> ...] <command>\n", 2);
}

export function runDpkg(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  if (flags.has("l") || flags.has("list")) return dpkgList(state, operands);
  if (flags.has("L") || flags.has("listfiles")) return listFiles(state, operands);
  if (flags.has("S") || flags.has("search")) return owner(state, operands);
  if (flags.has("i") || flags.has("install")) {
    if (!isRoot(state)) return fail("dpkg: error: requested operation requires superuser privilege\n", 2);
    return fail(`dpkg: error: cannot access archive '${operands[0] ?? ""}': No such file or directory\n`, 2);
  }
  if (flags.has("s") || flags.has("status")) {
    const entries = readStatus(state);
    let out = "";
    for (const name of operands) {
      const e = entries.find((x) => x.name === name);
      if (!e) return fail(`dpkg-query: package '${name}' is not installed and no information is available\nUse dpkg --info (= dpkg-deb --info) to examine archive files.\n`, 1);
      out += `Package: ${name}\nStatus: ${e.want} ok ${e.state}\nArchitecture: ${archOf(name)}\nVersion: ${e.version}\nDescription: ${descriptionOf(name)}\n`;
    }
    return ok(out);
  }
  if (!args.length) return fail("dpkg: error: need an action option\n\nType dpkg --help for help about installing and deinstalling packages [*];\n", 2);
  return fail(`dpkg: error: unknown option or action in this simulator: ${args[0]}\n`, 2);
}

// ---- for project checks -------------------------------------------------------------------

/** The installed (not merely configured) version of a package, or null. */
export function installedVersion(state: MachineState, name: string): string | null {
  return installedEntry(readStatus(state), name)?.version ?? null;
}

/** Whether a package has any trace in the database: installed or with configuration files left. */
export function hasTrace(state: MachineState, name: string) {
  return readStatus(state).some((e) => e.name === name);
}

export function indexRefreshed(state: MachineState) {
  return indexed(state);
}

/** Whether the package index is fresh and every installed package is at the newest version the repositories offer. */
export function fullyPatched(state: MachineState) {
  const entries = readStatus(state);
  return indexed(state) && entries.filter((e) => e.state === "installed" && e.want !== "hold" && catalog(e.name)).every((e) => catalog(e.name)!.version === e.version);
}
