/**
 * The Red Hat family side of the simulator: a Rocky Linux 9 machine with dnf and rpm. It exists so a project can put two
 * distributions side by side. Only what the module teaches is here: the same job (installing the web server) with the other
 * family's tool, and its own errors. Installed packages are kept in /var/lib/rpm-sim/installed, one "name-version-release.arch" per line.
 */
import { fail, ok } from "../commands";
import type { Result } from "../commands";
import { CLOCK } from "../fs";
import type { MachineState } from "../types";

export const RPM_KERNEL = "5.14.0-503.14.1.el9_5.x86_64";
export const RPM_KERNEL_VERSION = "#1 SMP PREEMPT_DYNAMIC Fri Nov 15 12:04:32 UTC 2024";

export const ROCKY_OS_RELEASE = `NAME="Rocky Linux"
VERSION="9.5 (Blue Onyx)"
ID="rocky"
ID_LIKE="rhel centos fedora"
VERSION_ID="9.5"
PLATFORM_ID="platform:el9"
PRETTY_NAME="Rocky Linux 9.5 (Blue Onyx)"
ANSI_COLOR="0;32"
LOGO="fedora-logo-icon"
CPE_NAME="cpe:/o:rocky:rocky:9::baseos"
HOME_URL="https://rockylinux.org/"
VENDOR_NAME="RESF"
VENDOR_URL="https://resf.org/"
BUG_REPORT_URL="https://bugs.rockylinux.org/"
SUPPORT_END="2032-05-31"
ROCKY_SUPPORT_PRODUCT="Rocky-Linux-9"
ROCKY_SUPPORT_PRODUCT_VERSION="9.5"
REDHAT_SUPPORT_PRODUCT="Rocky Linux"
REDHAT_SUPPORT_PRODUCT_VERSION="9.5"
`;

const DB = "/var/lib/rpm-sim/installed";

type Pkg = { name: string; version: string; arch: string; repo: string; size: string; kb: number; installedKb: number };

/** What the AppStream repository offers for the web server, with the packages it needs. */
const WEB: Pkg[] = [
  { name: "httpd", version: "2.4.62-4.el9", arch: "x86_64", repo: "appstream", size: "47 k", kb: 47, installedKb: 59 },
  { name: "httpd-core", version: "2.4.62-4.el9", arch: "x86_64", repo: "appstream", size: "1.5 M", kb: 1536, installedKb: 3600 },
  { name: "httpd-filesystem", version: "2.4.62-4.el9", arch: "noarch", repo: "appstream", size: "11 k", kb: 11, installedKb: 0 },
  { name: "httpd-tools", version: "2.4.62-4.el9", arch: "x86_64", repo: "appstream", size: "81 k", kb: 81, installedKb: 196 },
  { name: "apr", version: "1.7.0-12.el9_3", arch: "x86_64", repo: "appstream", size: "123 k", kb: 123, installedKb: 304 },
  { name: "apr-util", version: "1.6.1-23.el9", arch: "x86_64", repo: "appstream", size: "95 k", kb: 95, installedKb: 207 },
  { name: "mod_http2", version: "2.0.26-4.el9", arch: "x86_64", repo: "appstream", size: "166 k", kb: 166, installedKb: 421 },
  { name: "rocky-logos-httpd", version: "90.16-1.el9", arch: "noarch", repo: "baseos", size: "24 k", kb: 24, installedKb: 38 },
];

const full = (p: Pkg) => `${p.name}-${p.version}.${p.arch}`;
const installedLines = (state: MachineState) => {
  const node = state.nodes[DB];
  return node?.type === "file" ? node.content.split("\n").filter(Boolean) : [];
};
export const rpmInstalled = (state: MachineState, name: string) => installedLines(state).some((line) => line.startsWith(`${name}-`) && /^\d/.test(line.slice(name.length + 1)));

function writeDb(state: MachineState, lines: string[]) {
  const mtime = CLOCK.toISOString();
  state.nodes["/var/lib/rpm-sim"] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime };
  state.nodes[DB] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime, content: lines.join("\n") + (lines.length ? "\n" : "") };
}

function put(state: MachineState, path: string, content: string, mode = 0o644) {
  const mtime = CLOCK.toISOString();
  let dir = "";
  for (const part of path.split("/").slice(1, -1)) {
    dir += `/${part}`;
    state.nodes[dir] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime };
  }
  state.nodes[path] = { type: "file", owner: "root", group: "root", mode, mtime, content };
}

const HTTPD_CONF = `ServerRoot "/etc/httpd"\nListen 80\nInclude conf.modules.d/*.conf\nUser apache\nGroup apache\nServerAdmin root@localhost\nDocumentRoot "/var/www/html"\nIncludeOptional conf.d/*.conf\n`;
const ROOT_ONLY = "Error: This command has to be run with superuser privileges (under the root user on most systems).\n";
const METADATA = "Last metadata expiration check: 0:21:08 ago on Mon 21 Dec 2026 04:57:41 AM UTC.\n";

export function runRpm(state: MachineState, args: string[]): Result {
  const flags = args.filter((arg) => arg.startsWith("-"));
  const names = args.filter((arg) => !arg.startsWith("-"));
  const installed = installedLines(state);
  if (flags.includes("--version")) return ok("RPM version 4.16.1.3\n");
  if (flags.includes("-qa") || (flags.includes("-q") && flags.includes("-a"))) return ok(installed.map((line) => `${line}\n`).join(""));
  if (flags.includes("-q")) {
    if (!names.length) return fail("rpm: no arguments given for query\n", 1);
    let out = "";
    let code = 0;
    for (const name of names) {
      const hit = installed.find((line) => line.startsWith(`${name}-`) && /^\d/.test(line.slice(name.length + 1)));
      if (hit) out += `${hit}\n`;
      else {
        out += `package ${name} is not installed\n`;
        code = 1;
      }
    }
    return { out, err: "", code };
  }
  return fail("Usage: rpm [OPTION...]\n", 1);
}

export function runDnf(state: MachineState, args: string[], cmd = "dnf"): Result {
  const flags = args.filter((arg) => arg.startsWith("-"));
  const rest = args.filter((arg) => !arg.startsWith("-"));
  if (flags.includes("--version")) return ok("4.14.0\n  Installed: dnf-0:4.14.0-17.el9.noarch at Mon 21 Dec 2026 03:12:06 AM UTC\n");
  const verb = rest[0];
  if (!verb) return ok(`usage: ${cmd} [options] COMMAND\n\nList of Main Commands:\n\ninstall                   install a package or packages on your system\nlist                      list a package or groups of packages\n`);
  const yes = flags.includes("-y") || flags.includes("--assumeyes");
  const root = state.user === "root";
  if (verb === "install") {
    if (!root) return fail(ROOT_ONLY, 1);
    const wanted = rest.slice(1);
    if (!wanted.length) return fail("Error: Need a package name or a file name\n", 1);
    const missing = wanted.filter((name) => name !== "httpd");
    if (missing.length) return { out: METADATA + missing.map((name) => `No match for argument: ${name}\n`).join(""), err: `Error: Unable to find a match: ${missing.join(" ")}\n`, code: 1 };
    const have = installedLines(state);
    const todo = WEB.filter((p) => !have.includes(full(p)));
    if (!todo.length) return ok(`${METADATA}Package httpd-2.4.62-4.el9.x86_64 is already installed.\nDependencies resolved.\nNothing to do.\nComplete!\n`);
    const row = (p: Pkg) => ` ${p.name.padEnd(17)} ${p.arch.padEnd(6)} ${p.version.padEnd(16)} ${p.repo.padEnd(10)} ${p.size.padStart(5)}\n`;
    const bar = `${"=".repeat(64)}\n`;
    let out = `${METADATA}Dependencies resolved.\n${bar} Package           Arch   Version          Repository   Size\n${bar}Installing:\n`;
    out += row(todo[0]);
    if (todo.length > 1) out += `Installing dependencies:\n${todo.slice(1).map(row).join("")}`;
    out += `\nTransaction Summary\n${bar}Install  ${todo.length} Packages\n\n`;
    out += `Total download size: ${(todo.reduce((n, p) => n + p.kb, 0) / 1024).toFixed(1)} M\nInstalled size: ${(todo.reduce((n, p) => n + p.installedKb, 0) / 1024).toFixed(1)} M\n`;
    // The simulator does not stop to ask: it answers the question for the learner.
    out += `${yes ? "" : "Is this ok [y/N]: y\n"}Downloading Packages:\n`;
    todo.forEach((p, i) => {
      out += `(${i + 1}/${todo.length}): ${full(p)}.rpm   ${p.size.padStart(6)}\n`;
    });
    out += `${"-".repeat(64)}\nTotal                           2.4 MB/s | 2.1 MB  00:00\nRunning transaction check\nTransaction check succeeded.\nRunning transaction test\nTransaction test succeeded.\nRunning transaction\n${"  Preparing        :".padEnd(54)}1/1\n`;
    todo.forEach((p, i) => {
      const label = `  Installing       : ${full(p)}`;
      out += `${label}${" ".repeat(Math.max(1, 58 - label.length))}${i + 1}/${todo.length}\n`;
    });
    out += `\nInstalled:\n${todo.map((p) => `  ${full(p)}`).join("\n")}\n\nComplete!\n`;
    writeDb(state, [...have, ...todo.map(full)]);
    put(state, "/etc/httpd/conf/httpd.conf", HTTPD_CONF);
    put(state, "/usr/sbin/httpd", "\u007fELF", 0o755);
    put(state, "/usr/lib/systemd/system/httpd.service", "[Unit]\nDescription=The Apache HTTP Server\n\n[Service]\nExecStart=/usr/sbin/httpd $OPTIONS -DFOREGROUND\n\n[Install]\nWantedBy=multi-user.target\n");
    return ok(out);
  }
  if (verb === "list" && rest[1] === "installed") return ok(`Installed Packages\n${installedLines(state).map((line) => `${line}\n`).join("")}`);
  if (["search", "info", "list", "remove", "update", "upgrade"].includes(verb)) return fail(`Error: ${cmd} ${verb} is not part of this lab; use install, list installed or rpm -q.\n`, 1);
  return fail(`No such command: ${verb}. Please use ${cmd} --help\nIt could be a ${cmd} plugin command, try: "${cmd} install 'dnf-command(${verb})'"\n`, 1);
}
