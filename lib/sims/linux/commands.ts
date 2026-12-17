import { BOOT, CLOCK, baseName, children, lookup, modeString, parentOf, readFile, resolve, size } from "./fs";
import type { MachineState } from "./types";

export type Result = { out: string; err: string; code: number };
export type Ctx = { state: MachineState; stdin: string | null; runChild: (state: MachineState, line: string) => Result };

const ok = (out = ""): Result => ({ out, err: "", code: 0 });
const fail = (err: string, code = 1): Result => ({ out: "", err, code });

export const KERNEL = "6.8.0-45-generic";
const KERNEL_VERSION = "#45-Ubuntu SMP PREEMPT_DYNAMIC Fri Aug 30 12:02:04 UTC 2024";
const SEARCH_DIR = "/usr/bin";

export const BUILTINS = ["cd", "pwd", "echo", "type", "export", "alias", "history", "command", "true", "false", "exit", "unalias", "source", "clear"];
export const PROGRAMS = [
  "ls", "cat", "whoami", "id", "hostname", "hostnamectl", "date", "uname", "uptime", "who", "nproc", "which", "printenv", "env",
  "mkdir", "touch", "head", "tail", "wc", "grep", "egrep", "fgrep", "tr", "bash", "sh", "cp", "rm", "ssh", "man", "less", "tty",
];

export function findProgram(state: MachineState, name: string) {
  if (!PROGRAMS.includes(name)) return null;
  const dirs = (state.vars.PATH?.value ?? "").split(":");
  for (const dir of dirs) {
    if (dir === SEARCH_DIR) return `${SEARCH_DIR}/${name}`;
    if (dir === "/bin") return `/bin/${name}`;
  }
  return null;
}

function pad(value: string, width: number) {
  return value.padStart(width);
}

function uptimeParts() {
  const minutes = Math.floor((CLOCK.getTime() - BOOT.getTime()) / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), mins: minutes % 60 };
}

function dateString(utc: boolean) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const two = (n: number) => String(n).padStart(2, "0");
  void utc;
  return `${days[CLOCK.getUTCDay()]} ${months[CLOCK.getUTCMonth()]} ${pad(String(CLOCK.getUTCDate()), 2)} ${two(CLOCK.getUTCHours())}:${two(CLOCK.getUTCMinutes())}:${two(CLOCK.getUTCSeconds())} UTC ${CLOCK.getUTCFullYear()}`;
}

/** Splits arguments into short flags, long flags and operands. Everything after `--` is an operand. */
function parse(args: string[], shortWithValue = "") {
  const flags = new Set<string>();
  const values: Record<string, string> = {};
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--") {
      operands.push(...args.slice(i + 1));
      break;
    }
    if (arg.startsWith("--") && arg.length > 2) flags.add(arg.slice(2).split("=")[0]);
    else if (arg.startsWith("-") && arg.length > 1 && !/^-\d+$/.test(arg)) {
      for (let j = 1; j < arg.length; j += 1) {
        const letter = arg[j];
        if (shortWithValue.includes(letter)) {
          values[letter] = arg.slice(j + 1) || args[++i] || "";
          break;
        }
        flags.add(letter);
      }
    } else operands.push(arg);
  }
  return { flags, values, operands };
}

function invalid(cmd: string, flag: string): Result {
  const text = flag.length === 1 ? `invalid option -- '${flag}'` : `unrecognized option '--${flag}'`;
  return fail(`${cmd}: ${text}\nTry '${cmd} --help' for more information.\n`, 1);
}

function badFlag(cmd: string, flags: Set<string>, allowed: string[]): Result | null {
  for (const flag of flags) if (!allowed.includes(flag)) return invalid(cmd, flag);
  return null;
}

export function runUname(state: MachineState, args: string[]): Result {
  const { flags } = parse(args);
  const bad = badFlag("uname", flags, ["a", "all", "s", "kernel-name", "n", "nodename", "r", "kernel-release", "v", "kernel-version", "m", "machine", "p", "processor", "i", "hardware-platform", "o", "operating-system"]);
  if (bad) return bad;
  const dots = flags.has("a") || flags.has("all");
  const all = dots || flags.has("A");
  const parts: string[] = [];
  const pick = (short: string, long: string, value: string) => {
    if (all || flags.has(short) || flags.has(long)) parts.push(value);
  };
  pick("s", "kernel-name", "Linux");
  pick("n", "nodename", state.hostname);
  pick("r", "kernel-release", KERNEL);
  pick("v", "kernel-version", KERNEL_VERSION);
  pick("m", "machine", "x86_64");
  if (all) parts.push("x86_64", "x86_64");
  else {
    pick("p", "processor", "x86_64");
    pick("i", "hardware-platform", "x86_64");
  }
  pick("o", "operating-system", "GNU/Linux");
  return ok(`${parts.length ? parts.join(" ") : "Linux"}\n`);
}

function uptime(args: string[]): Result {
  const { flags } = parse(args);
  const bad = badFlag("uptime", flags, ["p", "pretty", "s", "since"]);
  if (bad) return bad;
  const { days, hours, mins } = uptimeParts();
  if (flags.has("s") || flags.has("since")) return ok("2026-12-13 04:18:00\n");
  if (flags.has("p") || flags.has("pretty")) {
    const bits = [];
    if (days) bits.push(`${days} day${days === 1 ? "" : "s"}`);
    if (hours) bits.push(`${hours} hour${hours === 1 ? "" : "s"}`);
    bits.push(`${mins} minute${mins === 1 ? "" : "s"}`);
    return ok(`up ${bits.join(", ")}\n`);
  }
  const clock = " 08:30:00";
  const up = `${days} day${days === 1 ? "" : "s"}, ${pad(String(hours), 2)}:${String(mins).padStart(2, "0")}`;
  return ok(`${clock} up ${up},  1 user,  load average: 0.08, 0.03, 0.01\n`);
}

function hostnamectl(state: MachineState): Result {
  const rows: [string, string][] = [
    [" Static hostname", state.hostname],
    ["       Icon name", "computer-vm"],
    ["         Chassis", "vm"],
    ["      Machine ID", "4f2c6d1e9a7b4c0e8d3f5a1b2c9e7d60"],
    ["         Boot ID", "b81d5c7a3e2f49a6a0c4d7e19f3b6a52"],
    ["  Virtualization", "kvm"],
    ["Operating System", "Ubuntu 24.04.1 LTS"],
    ["          Kernel", `Linux ${KERNEL}`],
    ["    Architecture", "x86-64"],
    [" Hardware Vendor", "QEMU"],
    ["  Hardware Model", "Standard PC _Q35 + ICH9, 2009_"],
  ];
  return ok(rows.map(([k, v]) => `${k}: ${v}`).join("\n") + "\n");
}

function id(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("id", flags, ["u", "g", "G", "n", "un"]);
  if (bad) return bad;
  const name = operands[0] ?? state.user;
  if (name !== state.user && name !== "root") return fail(`id: '${name}': no such user\n`);
  if (name === "root") return ok("uid=0(root) gid=0(root) groups=0(root)\n");
  if (flags.has("u")) return ok(flags.has("n") ? `${name}\n` : "1000\n");
  return ok(`uid=1000(${name}) gid=1000(${name}) groups=1000(${name}),4(adm),27(sudo),100(users)\n`);
}

function lsLine(node: ReturnType<typeof lookup> & object, name: string, long: boolean, classify: boolean) {
  const n = node.node;
  let label = name;
  if (classify) {
    if (n.type === "dir") label += "/";
    else if (n.type === "link") label += "@";
    else if (n.mode & 0o111) label += "*";
  }
  if (!long) return label;
  const d = new Date(n.mtime);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  const when = `${month} ${pad(String(d.getUTCDate()), 2)} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  const arrow = n.type === "link" ? ` -> ${n.target}` : "";
  return `${modeString(n)} 1 ${n.owner.padEnd(7)} ${n.group.padEnd(7)} ${pad(String(size(n)), 5)} ${when} ${label}${arrow}`;
}

function ls(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("ls", flags, ["l", "a", "all", "F", "C", "1", "h", "human-readable", "color", "d", "A", "R"]);
  if (bad) return bad;
  const long = flags.has("l");
  const dots = flags.has("a") || flags.has("all");
  const all = dots || flags.has("A");
  const classify = flags.has("F");
  const targets = operands.length ? operands : ["."];
  let out = "";
  let err = "";
  let code = 0;
  for (const target of targets) {
    const path = resolve(state, target);
    const raw = state.nodes[path];
    const found = lookup(state, path);
    if (!raw || !found) {
      err += `ls: cannot access '${target}': No such file or directory\n`;
      code = 2;
      continue;
    }
    if (targets.length > 1) out += `${target}:\n`;
    if (found.node.type !== "dir" || flags.has("d")) {
      out += `${lsLine({ path, node: raw }, target, long, classify)}\n`;
    } else {
      const names = children(state, found.path).map((p) => ({ path: p, name: baseName(p) }));
      const shown = names.filter((entry) => all || !entry.name.startsWith("."));
      const rows = shown.map((entry) => lsLine({ path: entry.path, node: state.nodes[entry.path] }, entry.name, long, classify));
      if (dots) {
        rows.unshift(...[".", ".."].map((n) => lsLine({ path: found.path, node: found.node }, n, long, classify)));
      }
      if (long) out += `total ${Math.max(0, Math.ceil(rows.length * 4))}\n`;
      out += rows.length ? (long || flags.has("1") ? rows.join("\n") : rows.join("  ")) + "\n" : "";
    }
    if (targets.length > 1) out += "\n";
  }
  return { out, err, code };
}

function cat(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("cat", flags, ["n"]);
  if (bad) return bad;
  if (!operands.length) return ok(stdin ?? "");
  let out = "";
  let err = "";
  let code = 0;
  for (const name of operands) {
    const found = lookup(state, resolve(state, name));
    if (!found) {
      err += `cat: ${name}: No such file or directory\n`;
      code = 1;
    } else if (found.node.type === "dir") {
      err += `cat: ${name}: Is a directory\n`;
      code = 1;
    } else if (found.node.type === "file") out += found.node.content;
  }
  return { out, err, code };
}

function lines(text: string) {
  return text === "" ? [] : text.replace(/\n$/, "").split("\n");
}

function headTail(state: MachineState, cmd: "head" | "tail", args: string[], stdin: string | null): Result {
  const { values, operands, flags } = parse(args.map((a) => (/^-\d+$/.test(a) ? `-n${a.slice(1)}` : a)), "n");
  void flags;
  const count = Number.parseInt(values.n ?? "10", 10);
  if (Number.isNaN(count)) return fail(`${cmd}: invalid number of lines: '${values.n}'\n`);
  const text = operands.length ? readFile(state, resolve(state, operands[0])) : stdin ?? "";
  if (text === null) return fail(`${cmd}: cannot open '${operands[0]}' for reading: No such file or directory\n`);
  const rows = lines(text);
  const picked = cmd === "head" ? rows.slice(0, count) : rows.slice(Math.max(0, rows.length - count));
  return ok(picked.length ? `${picked.join("\n")}\n` : "");
}

function wc(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const text = operands.length ? readFile(state, resolve(state, operands[0])) : stdin ?? "";
  if (text === null) return fail(`wc: ${operands[0]}: No such file or directory\n`);
  const l = text.split("\n").length - 1;
  const w = text.split(/\s+/).filter(Boolean).length;
  const c = new TextEncoder().encode(text).length;
  const parts = flags.has("l") ? [l] : flags.has("w") ? [w] : flags.has("c") ? [c] : [l, w, c];
  return ok(`${parts.join(" ")}${operands.length ? ` ${operands[0]}` : ""}\n`);
}

function grep(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const [pattern, file] = operands;
  if (pattern === undefined) return fail("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n", 2);
  const text = file ? readFile(state, resolve(state, file)) : stdin ?? "";
  if (text === null) return fail(`grep: ${file}: No such file or directory\n`, 2);
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags.has("i") ? "i" : "");
  } catch {
    return fail("grep: Invalid regular expression\n", 2);
  }
  const hits = lines(text).filter((line) => regex.test(line) !== flags.has("v"));
  return { out: hits.length ? `${hits.join("\n")}\n` : "", err: "", code: hits.length ? 0 : 1 };
}

function tr(args: string[], stdin: string | null): Result {
  const { operands } = parse(args);
  if (operands.length < 2) return fail("tr: missing operand\nTry 'tr --help' for more information.\n");
  const unescape = (s: string) => s.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
  const from = unescape(operands[0]);
  const to = unescape(operands[1]);
  let out = "";
  for (const ch of stdin ?? "") {
    const index = from.indexOf(ch);
    out += index === -1 ? ch : to[Math.min(index, to.length - 1)] ?? "";
  }
  return ok(out);
}

function make(state: MachineState, cmd: "mkdir" | "touch", args: string[]): Result {
  const { flags, operands } = parse(args);
  if (!operands.length) return fail(`${cmd}: missing operand\nTry '${cmd} --help' for more information.\n`);
  let err = "";
  for (const name of operands) {
    const path = resolve(state, name);
    const existing = state.nodes[path];
    const now = CLOCK.toISOString();
    if (cmd === "touch") {
      if (existing) continue;
      if (state.nodes[parentOf(path)]?.type !== "dir") {
        err += `touch: cannot touch '${name}': No such file or directory\n`;
        continue;
      }
      state.nodes[path] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: "" };
      continue;
    }
    if (existing && !flags.has("p")) {
      err += `mkdir: cannot create directory '${name}': File exists\n`;
      continue;
    }
    const chain: string[] = [];
    let walk = path;
    while (walk !== "/" && !state.nodes[walk]) {
      chain.unshift(walk);
      walk = parentOf(walk);
    }
    if (chain.length > 1 && !flags.has("p")) {
      err += `mkdir: cannot create directory '${name}': No such file or directory\n`;
      continue;
    }
    for (const dir of chain) state.nodes[dir] = { type: "dir", owner: state.user, group: state.user, mode: 0o755, mtime: now };
  }
  return { out: "", err, code: err ? 1 : 0 };
}

/** Writes `text` to a file the way `>` and `>>` do. Returns an error message when it cannot. */
export function writeFile(state: MachineState, name: string, text: string, append: boolean): string | null {
  const path = resolve(state, name);
  const found = lookup(state, path);
  if (found?.node.type === "dir") return `bash: ${name}: Is a directory\n`;
  if (!found && state.nodes[parentOf(path)]?.type !== "dir") return `bash: ${name}: No such file or directory\n`;
  const target = found?.path ?? path;
  const node = state.nodes[target];
  if (node && node.type === "file") {
    const mine = node.owner === state.user ? node.mode & 0o200 : node.mode & 0o002;
    if (!mine) return `bash: ${name}: Permission denied\n`;
    node.content = append ? node.content + text : text;
    node.mtime = CLOCK.toISOString();
  } else {
    const dir = state.nodes[parentOf(target)];
    const allowed = dir && (dir.owner === state.user ? dir.mode & 0o200 : dir.mode & 0o002);
    if (!allowed) return `bash: ${name}: Permission denied\n`;
    state.nodes[target] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: CLOCK.toISOString(), content: text };
  }
  return null;
}

function describe(state: MachineState, name: string): { text: string; code: number } {
  if (state.aliases[name] !== undefined) return { text: `${name} is aliased to \`${state.aliases[name]}'`, code: 0 };
  if (BUILTINS.includes(name)) return { text: `${name} is a shell builtin`, code: 0 };
  const path = findProgram(state, name);
  if (path) return { text: `${name} is ${path}`, code: 0 };
  return { text: `bash: type: ${name}: not found`, code: 1 };
}

function shellQuote(value: string) {
  return `'${value}'`;
}

export function runBuiltinOrProgram(ctx: Ctx, name: string, args: string[]): Result | null {
  const { state, stdin } = ctx;
  switch (name) {
    case "whoami":
      return ok(`${state.user}\n`);
    case "id":
      return id(state, args);
    case "hostname":
      return ok(`${state.hostname}\n`);
    case "hostnamectl":
      return args.length && args[0] !== "status" ? fail(`Unknown command verb '${args[0]}'.\n`) : hostnamectl(state);
    case "pwd":
      return ok(`${state.cwd}\n`);
    case "date": {
      const { flags, operands } = parse(args);
      if (operands.length) return fail(`date: invalid date '${operands[0].replace(/^\+/, "")}'\n`);
      return ok(`${dateString(flags.has("u"))}\n`);
    }
    case "uname":
      return runUname(state, args);
    case "uptime":
      return uptime(args);
    case "who":
      return ok("student  pts/0        2026-12-16 08:02 (192.0.2.50)\n");
    case "nproc":
      return ok("2\n");
    case "tty":
      return ok("/dev/pts/0\n");
    case "cat":
      return cat(state, args, stdin);
    case "ls":
      return ls(state, args);
    case "head":
    case "tail":
      return headTail(state, name, args, stdin);
    case "wc":
      return wc(state, args, stdin);
    case "grep":
    case "egrep":
    case "fgrep":
      return grep(state, args, stdin);
    case "tr":
      return tr(args, stdin);
    case "mkdir":
    case "touch":
      return make(state, name, args);
    case "echo": {
      let newline = true;
      const words = [...args];
      while (words[0] === "-n") {
        newline = false;
        words.shift();
      }
      return ok(words.join(" ") + (newline ? "\n" : ""));
    }
    case "cd": {
      const target = args[0] ?? "~";
      const path = target === "-" ? state.vars.OLDPWD?.value ?? state.cwd : resolve(state, target);
      const found = lookup(state, path);
      if (!found) return fail(`bash: cd: ${target}: No such file or directory\n`);
      if (found.node.type !== "dir") return fail(`bash: cd: ${target}: Not a directory\n`);
      state.vars.OLDPWD = { value: state.cwd, exported: true };
      state.cwd = found.path;
      state.vars.PWD = { value: found.path, exported: true };
      return ok();
    }
    case "export": {
      for (const arg of args) {
        const eq = arg.indexOf("=");
        const key = eq === -1 ? arg : arg.slice(0, eq);
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return fail(`bash: export: \`${arg}': not a valid identifier\n`);
        const previous = state.vars[key];
        state.vars[key] = { value: eq === -1 ? previous?.value ?? "" : arg.slice(eq + 1), exported: true };
      }
      return ok();
    }
    case "printenv": {
      const exported = Object.entries(state.vars).filter(([, v]) => v.exported);
      if (!args.length) return ok(exported.map(([k, v]) => `${k}=${v.value}`).join("\n") + "\n");
      const hit = state.vars[args[0]];
      return hit?.exported ? ok(`${hit.value}\n`) : { out: "", err: "", code: 1 };
    }
    case "env":
      return ok(Object.entries(state.vars).filter(([, v]) => v.exported).map(([k, v]) => `${k}=${v.value}`).join("\n") + "\n");
    case "type": {
      let out = "";
      let code = 0;
      let err = "";
      const { flags, operands } = parse(args);
      for (const arg of operands) {
        if (flags.has("a")) {
          const rows: string[] = [];
          if (state.aliases[arg] !== undefined) rows.push(`${arg} is aliased to \`${state.aliases[arg]}'`);
          if (BUILTINS.includes(arg)) rows.push(`${arg} is a shell builtin`);
          for (const dir of (state.vars.PATH?.value ?? "").split(":")) {
            if ((dir === SEARCH_DIR || dir === "/bin") && PROGRAMS.includes(arg)) rows.push(`${arg} is ${dir}/${arg}`);
          }
          if (!rows.length) {
            err += `bash: type: ${arg}: not found\n`;
            code = 1;
          } else out += rows.join("\n") + "\n";
          continue;
        }
        const d = describe(state, arg);
        if (d.code) {
          err += `${d.text}\n`;
          code = 1;
        } else out += `${d.text}\n`;
      }
      return { out, err, code };
    }
    case "which": {
      let out = "";
      let code = 0;
      for (const arg of args) {
        const path = findProgram(state, arg);
        if (path) out += `${path}\n`;
        else code = 1;
      }
      return { out, err: "", code };
    }
    case "command": {
      if (args[0] === "-v") {
        const name2 = args[1] ?? "";
        if (state.aliases[name2] !== undefined) return ok(`alias ${name2}=${shellQuote(state.aliases[name2])}\n`);
        if (BUILTINS.includes(name2)) return ok(`${name2}\n`);
        const path = findProgram(state, name2);
        return path ? ok(`${path}\n`) : { out: "", err: "", code: 1 };
      }
      return ctx.runChild(state, args.join(" "));
    }
    case "alias": {
      if (!args.length) {
        return ok(Object.entries(state.aliases).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `alias ${k}=${shellQuote(v)}`).join("\n") + "\n");
      }
      let err = "";
      for (const arg of args) {
        const eq = arg.indexOf("=");
        if (eq === -1) {
          if (state.aliases[arg] === undefined) err += `bash: alias: ${arg}: not found\n`;
        } else state.aliases[arg.slice(0, eq)] = arg.slice(eq + 1);
      }
      return { out: "", err, code: err ? 1 : 0 };
    }
    case "unalias":
      for (const arg of args) delete state.aliases[arg];
      return ok();
    case "history": {
      const count = args[0] ? Number.parseInt(args[0], 10) : state.history.length;
      if (Number.isNaN(count)) return fail(`bash: history: ${args[0]}: numeric argument required\n`);
      const start = Math.max(0, state.history.length - count);
      return ok(state.history.slice(start).map((line, i) => `${pad(String(start + i + 1), 5)}  ${line}`).join("\n") + "\n");
    }
    case "true":
      return ok();
    case "false":
      return { out: "", err: "", code: 1 };
    case "clear":
      return ok("\u001bc");
    case "source":
      return args[0] ? ok() : fail("bash: source: filename argument required\n", 2);
    case "exit":
      return ok("logout\n");
    case "bash":
    case "sh": {
      const at = args.indexOf("-c");
      if (at === -1 || !args[at + 1]) return ok();
      const child: MachineState = JSON.parse(JSON.stringify(state));
      child.vars = Object.fromEntries(Object.entries(state.vars).filter(([, v]) => v.exported));
      child.aliases = {};
      return ctx.runChild(child, args[at + 1]);
    }
    default:
      return null;
  }
}
