import { CLOCK, resolve } from "./fs";
import type { Ctx, Result } from "./commands";
import { procsOf, spawn } from "./procs";
import { inputs } from "./text";
import type { MachineState, NfsMount, NfsState } from "./types";

/**
 * An NFS client: mount, umount, nfsstat -m, rpcinfo, showmount and a ping to the server, plus the way a hard mount
 * behaves when the server stops answering (a command that touches it never returns and the process sits in state D).
 * The state is plain data (`state.nfs`), so it saves and reloads like everything else.
 */

const ok = (out = ""): Result => ({ out, err: "", code: 0 });
const fail = (err: string, code = 1): Result => ({ out: "", err, code });

export const NFS_COMMANDS = ["mount", "umount", "nfsstat", "rpcinfo", "showmount", "ping", "awk"];

export const NFS_SERVER = "nfs1.example.com";
const SERVER_ADDR = "192.0.2.10";
const CLIENT_ADDR = "192.0.2.21";
const EXPORT = "/export/reports";
export const WAIT = "nfs_wait_bit_killable";

/** What the server offers once it is mounted: file name, and contents for a file. */
const SHARE_FILES: Record<string, string | null> = {
  "2026": null,
  "month-end-totals.csv": "account,total\n4000,118204.50\n4100,92211.00\n5000,-30411.75\n",
  "README.txt": "Finance month-end reports. Written by the export job on fin-app1 and fin-app2.\n",
};

const stateOf = (state: MachineState): NfsState => (state.nfs ??= { serverUp: true, mounts: [], released: false });

/** Whether the server answers right now. A server held back by clients that keep retrying comes up once they let go. */
export function serverIsUp(state: MachineState) {
  const nfs = stateOf(state);
  return nfs.serverUp || (nfs.released && !procsOf(state).some((p) => p.state === "D"));
}

const underMount = (path: string, target: string) => path === target || path.startsWith(`${target}/`);

function attach(state: MachineState, mount: NfsMount) {
  const now = CLOCK.toISOString();
  stateOf(state).mounts.push(mount);
  for (const [name, content] of Object.entries(SHARE_FILES)) {
    const path = `${mount.target}/${name}`;
    state.nodes[path] = content === null ? { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now } : { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content };
  }
}

function detach(state: MachineState, mount: NfsMount) {
  const nfs = stateOf(state);
  nfs.mounts = nfs.mounts.filter((m) => m !== mount);
  for (const path of Object.keys(state.nodes)) if (path !== mount.target && underMount(path, mount.target)) delete state.nodes[path];
}

/** The mount flags nfsstat -m and mount list. Options the learner gave override the defaults. */
function flagsFor(given: string[]): string[] {
  const value = (...keys: string[]) => {
    for (const option of given) {
      const [key, v] = option.split("=");
      if (keys.includes(key) && v !== undefined) return v;
    }
    return undefined;
  };
  const soft = given.includes("soft") && !given.includes("hard");
  return [
    given.includes("ro") ? "ro" : "rw",
    "relatime",
    `vers=${value("vers", "nfsvers") ?? "4.2"}`,
    "rsize=1048576",
    "wsize=1048576",
    "namlen=255",
    soft ? "soft" : "hard",
    "proto=tcp",
    `timeo=${value("timeo") ?? "600"}`,
    `retrans=${value("retrans") ?? "2"}`,
    `sec=${value("sec") ?? "sys"}`,
    `clientaddr=${CLIENT_ADDR}`,
    "local_lock=none",
    `addr=${SERVER_ADDR}`,
  ];
}

/** The machine for the NFS project: a hard-mounted share whose server has gone, and three processes stuck on it. */
export function seedNfs(state: MachineState, target: string, waiters: { pid: number; user: string; cmd: string; start: string }[]) {
  const now = CLOCK.toISOString();
  state.nodes["/mnt"] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nodes[target] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nfs = { serverUp: false, mounts: [], released: false };
  attach(state, { source: `${NFS_SERVER}:${EXPORT}`, target, opts: flagsFor(["hard"]) });
  procsOf(state);
  for (const w of waiters) {
    state.procs!.push({ pid: w.pid, ppid: w.user === "root" ? 1 : 2201, user: w.user, nice: 0, state: "D", wchan: WAIT, flags: "", cpu: 0, rss: 3200, vsz: 11000, tty: w.user === "root" ? "?" : "pts/0", start: w.start, secs: 0, cmd: w.cmd });
  }
  state.nextPid = Math.max(state.nextPid ?? 3400, 4500);
}

// ---- a command that touches a mount whose server is gone ---------------------------------------

const TOUCHING = ["ls", "cat", "find", "du", "stat", "head", "tail", "cp", "diff", "wc", "grep", "tree"];

/** Commands that touch a hung mount never return. The process is left in state D and the terminal is released. */
export function hangOnMount(state: MachineState, name: string, args: string[]): Result | null {
  const nfs = state.nfs;
  if (!nfs || !nfs.mounts.length || serverIsUp(state)) return null;
  const operands = args.filter((a) => !a.startsWith("-"));
  const paths = operands.map((a) => resolve(state, a));
  let touches = false;
  if (name === "df") touches = !operands.length || paths.some((p) => nfs.mounts.some((m) => underMount(p, m.target)));
  else if (TOUCHING.includes(name)) {
    const probe = paths.length ? paths : name === "ls" || name === "find" || name === "du" || name === "tree" ? [state.cwd] : [];
    touches = probe.some((p) => nfs.mounts.some((m) => underMount(p, m.target)));
  }
  if (!touches) return null;
  spawn(state, { cmd: [name, ...args].join(" "), state: "D", wchan: WAIT });
  return { out: "", err: "^C\n(HackLynx simulation: the server does not answer, so this command never returns. The simulator released your prompt; the process is still waiting, in state D.)\n", code: 130 };
}

// ---- commands ----------------------------------------------------------------------------------

/** The NFS lines `mount` adds to its listing. */
export function nfsMountLines(state: MachineState) {
  return stateOf(state).mounts.map(mountLine).join("");
}

function mountLine(m: NfsMount) {
  return `${m.source} on ${m.target} type nfs4 (${m.opts.join(",")})\n`;
}

function runMount(state: MachineState, args: string[]): Result | null {
  let type = "";
  let given: string[] = [];
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-t") type = args[++i] ?? "";
    else if (arg === "-o") given = (args[++i] ?? "").split(",").filter(Boolean);
    else if (arg.startsWith("-o") && arg.length > 2) given = arg.slice(2).split(",").filter(Boolean);
    else if (arg.startsWith("-t") && arg.length > 2) type = arg.slice(2);
    else if (arg.startsWith("-")) continue;
    else operands.push(arg);
  }
  const nfs = stateOf(state);
  const wantsNfs = type.startsWith("nfs") || operands.some((o) => o.includes(":"));
  if (!wantsNfs) return null;
  if (!operands.length) return ok(nfs.mounts.map(mountLine).join(""));
  const prefix = type === "nfs" ? "mount.nfs" : "mount.nfs4";
  if (operands.length !== 2 || !operands[0].includes(":") || !(type === "" || type === "nfs" || type === "nfs4")) {
    return fail("mount: this simulator mounts only NFS shares: mount -t nfs4 -o options server:/export /mount/point\n", 32);
  }
  if (state.user !== "root") return fail(`mount: ${operands[1]}: must be superuser to use mount.\n`, 1);
  const [source, where] = operands;
  const target = resolve(state, where);
  const [host, path] = [source.slice(0, source.indexOf(":")), source.slice(source.indexOf(":") + 1)];
  const node = state.nodes[target];
  if (host !== NFS_SERVER) return fail(`${prefix}: Failed to resolve server ${host}: Name or service not known\n`, 32);
  if (!node || node.type !== "dir") return fail(`${prefix}: mount point ${where} does not exist\n`, 32);
  if (nfs.mounts.some((m) => m.target === target)) return fail(`${prefix}: ${where} is busy or already mounted\n`, 32);
  if (!serverIsUp(state)) return fail(`${prefix}: Connection refused\n`, 32);
  if (path !== EXPORT) return fail(`${prefix}: access denied by server while mounting ${source}\n`, 32);
  attach(state, { source, target, opts: flagsFor(given) });
  return ok();
}

function runUmount(state: MachineState, args: string[]): Result | null {
  const nfs = state.nfs;
  const flags = args.filter((a) => /^-[a-zA-Z]+$/.test(a)).join("");
  const operand = args.find((a) => !a.startsWith("-"));
  if (!nfs || !operand) return null;
  const target = resolve(state, operand);
  const mount = nfs.mounts.find((m) => m.target === target || m.source === operand);
  if (!mount) return null;
  if (state.user !== "root") return fail(`umount: ${mount.target}: must be superuser to unmount.\n`, 1);
  const stuck = procsOf(state).filter((p) => p.state === "D");
  if (!serverIsUp(state)) {
    if (flags.includes("l")) {
      detach(state, mount);
      nfs.released = true;
      return ok();
    }
    if (stuck.length && !flags.includes("f")) return fail(`umount.nfs4: ${mount.target}: device is busy\n`, 32);
    // A forced unmount abandons the waiting requests, so the stuck commands end with an I/O error.
    state.procs = procsOf(state).filter((p) => p.state !== "D");
    detach(state, mount);
    nfs.released = true;
    return ok();
  }
  detach(state, mount);
  return ok();
}

function runNfsstat(state: MachineState, args: string[]): Result {
  if (!args.includes("-m")) return fail("nfsstat: this simulator supports only nfsstat -m, which lists the NFS mounts and their options\n", 1);
  const mounts = stateOf(state).mounts;
  return ok(mounts.map((m) => `${m.target} from ${m.source}\n Flags:\t${m.opts.join(",")}\n`).join("\n"));
}

const RPC_TABLE = [
  "   program vers proto   port  service",
  "    100000    4   tcp    111  portmapper",
  "    100000    3   tcp    111  portmapper",
  "    100000    2   tcp    111  portmapper",
  "    100000    4   udp    111  portmapper",
  "    100000    3   udp    111  portmapper",
  "    100000    2   udp    111  portmapper",
  "    100003    3   tcp   2049  nfs",
  "    100003    4   tcp   2049  nfs",
  "    100005    3   udp  20048  mountd",
  "    100005    3   tcp  20048  mountd",
];

function runRpcinfo(state: MachineState, args: string[]): Result {
  const host = args.find((a) => !a.startsWith("-")) ?? "localhost";
  if (host !== NFS_SERVER && host !== SERVER_ADDR && host !== "localhost") return fail(`rpcinfo: ${host}: Name or service not known\n`, 1);
  if (host === "localhost") return ok(RPC_TABLE.slice(0, 7).join("\n") + "\n");
  if (!serverIsUp(state)) return fail("rpcinfo: can't contact portmapper: RPC: Remote system error - Connection refused\n", 1);
  return ok(RPC_TABLE.join("\n") + "\n");
}

function runShowmount(state: MachineState, args: string[]): Result {
  const host = args.find((a) => !a.startsWith("-"));
  if (!args.includes("-e") && !args.includes("--exports")) return fail("showmount: this simulator supports showmount -e server\n", 1);
  if (!host || host !== NFS_SERVER) {
    if (host && host !== SERVER_ADDR) return fail(`clnt_create: RPC: Unknown host\n`, 1);
  }
  if (!serverIsUp(state)) return fail("clnt_create: RPC: Port mapper failure - Unable to receive: errno 111 (Connection refused)\n", 1);
  return ok(`Export list for ${host ?? NFS_SERVER}:\n${EXPORT} 192.0.2.0/24\n`);
}

function runPing(args: string[]): Result {
  const at = args.indexOf("-c");
  const count = at >= 0 ? Number(args[at + 1]) : NaN;
  const host = args.filter((a, i) => !a.startsWith("-") && !(at >= 0 && i === at + 1))[0];
  if (!host) return fail("ping: usage error: Destination address required\n", 2);
  if (!Number.isInteger(count) || count < 1) return fail("ping: in this simulator give a packet count, for example: ping -c 2 nfs1.example.com\n", 2);
  if (host !== NFS_SERVER && host !== SERVER_ADDR) return fail(`ping: ${host}: Name or service not known\n`, 2);
  const n = Math.min(count, 5);
  const lines = [`PING ${NFS_SERVER} (${SERVER_ADDR}) 56(84) bytes of data.`];
  for (let i = 1; i <= n; i += 1) lines.push(`64 bytes from ${NFS_SERVER} (${SERVER_ADDR}): icmp_seq=${i} ttl=64 time=0.${40 - i} ms`);
  lines.push("", `--- ${NFS_SERVER} ping statistics ---`, `${n} packets transmitted, ${n} received, 0% packet loss, time ${(n - 1) * 1001}ms`, "rtt min/avg/max/mdev = 0.350/0.380/0.390/0.015 ms");
  return ok(lines.join("\n") + "\n");
}

const AWK_HELP = "awk: this simulator reads standard input or files and supports a program like '$2 ~ /D/', '$3 == 0 {print $1}', '{print $1, $4}' or both together, with -F SEP\n";

function runAwk(ctx: Ctx, args: string[]): Result {
  // Options: -F SEP or -FSEP. The first other word is the program; any words after it are files (or standard input when there are none).
  let separator: string | null = null;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-F") separator = args[(i += 1)] ?? "";
    else if (arg.startsWith("-F")) separator = arg.slice(2);
    else rest.push(arg);
  }
  const program = rest[0];
  if (program === undefined) return fail("usage: awk [POSIX or GNU style options] -f progfile [--] file ...\n", 2);
  const files = rest.slice(1);
  if (ctx.stdin === null && !files.length) return fail(AWK_HELP, 2);
  const match = /^\s*(?:\$(\d+)\s*(==|!=|>=|<=|>|<|!~|~)\s*(?:\/(.*?)\/|"([^"]*)"|(-?\d+(?:\.\d+)?))\s*)?(?:\{\s*print\s*([^}]*)\})?\s*$/.exec(program);
  if (!match || (match[1] === undefined && match[6] === undefined)) return fail(AWK_HELP, 2);
  const [, column, op, regexText, quoted, number, printed] = match;
  let pattern: RegExp | null = null;
  if (regexText !== undefined) {
    try {
      pattern = new RegExp(regexText);
    } catch {
      return fail(`awk: ${regexText}: invalid regular expression\n`, 2);
    }
  }
  const columns = printed?.split(",").map((c) => c.trim()).filter(Boolean);
  if (columns?.some((c) => !/^\$\d+$/.test(c))) return fail(AWK_HELP, 2);
  const split = (line: string) => (separator === null || separator === " " ? line.trim().split(/\s+/) : separator.length === 1 ? line.split(separator) : line.split(new RegExp(separator)));
  const selected = (field: string) => {
    if (op === undefined) return true;
    if (pattern) return op === "!~" ? !pattern.test(field) : pattern.test(field);
    const wanted = quoted ?? number ?? "";
    const numeric = number !== undefined && field.trim() !== "" && !Number.isNaN(Number(field));
    const left = numeric ? Number(field) : field;
    const right = numeric ? Number(wanted) : wanted;
    switch (op) {
      case "==": return left === right;
      case "!=": return left !== right;
      case ">": return left > right;
      case "<": return left < right;
      case ">=": return left >= right;
      case "<=": return left <= right;
      default: return false;
    }
  };
  let text = ctx.stdin ?? "";
  let err = "";
  if (files.length) {
    const read = inputs(ctx.state, "awk", files, ctx.stdin);
    text = read.items.map((i) => i.text).join("");
    err = read.err.replace(/^awk: (.*): No such file or directory$/gm, "awk: fatal: cannot open file `$1' for reading: No such file or directory");
  }
  let out = "";
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const fields = split(line);
    if (column !== undefined && !selected(fields[Number(column) - 1] ?? "")) continue;
    out += columns?.length ? columns.map((c) => (c === "$0" ? line : (fields[Number(c.slice(1)) - 1] ?? ""))).join(" ") + "\n" : line + "\n";
  }
  return { out, err, code: err ? 2 : 0 };
}

/** Runs one of the NFS commands, or returns null when `umount` was not about an NFS mount. */
export function runNfsCommand(ctx: Ctx, name: string, args: string[]): Result | null {
  const { state } = ctx;
  switch (name) {
    case "mount":
      return runMount(state, args);
    case "umount":
      return runUmount(state, args);
    case "nfsstat":
      return runNfsstat(state, args);
    case "rpcinfo":
      return runRpcinfo(state, args);
    case "showmount":
      return runShowmount(state, args);
    case "ping":
      return runPing(args);
    case "awk":
      return runAwk(ctx, args);
    default:
      return null;
  }
}
