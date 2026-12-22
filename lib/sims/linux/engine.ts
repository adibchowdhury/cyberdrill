import { runBuiltinOrProgram, findProgram, writeFile } from "./commands";
import type { Result } from "./commands";
import { EDITOR_COMMANDS, editorKey, openEditor } from "./editor";
import { baseName, children, createNodes, lookup, permits, resolve } from "./fs";
import { createDisks, sessionLine, sessionPrompt, syncDev } from "./disks";
import { settleCrontab } from "./schedule";
import { seedSystemd, settleSystemdEdit } from "./systemd";
import { SHELL_PID, jobNotices, procsOf, startBackground } from "./procs";
import { LINUX_STATE_VERSION } from "./types";
import type { MachineState } from "./types";
import { hangOnMount } from "./nfs";
import { refreshRaid } from "./raid";

export function createMachine(): MachineState {
  const user = "student";
  const hostname = "lab01";
  const home = `/home/${user}`;
  const exported = (value: string) => ({ value, exported: true });
  const machine: MachineState = {
    version: LINUX_STATE_VERSION,
    hostname,
    user,
    cwd: home,
    nodes: createNodes(user, hostname),
    vars: {
      HOME: exported(home),
      USER: exported(user),
      LOGNAME: exported(user),
      SHELL: exported("/bin/bash"),
      PWD: exported(home),
      LANG: exported("C.UTF-8"),
      PATH: exported("/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/snap/bin"),
      HISTSIZE: { value: "1000", exported: false },
      HISTFILESIZE: { value: "2000", exported: false },
      HISTCONTROL: { value: "ignoreboth", exported: false },
    },
    aliases: {
      egrep: "egrep --color=auto",
      fgrep: "fgrep --color=auto",
      grep: "grep --color=auto",
      l: "ls -CF",
      la: "ls -A",
      ll: "ls -alF",
      ls: "ls --color=auto",
    },
    history: [],
    log: [],
    status: 0,
    ticket: { collapsed: false },
    disks: createDisks(),
  };
  syncDev(machine);
  seedSystemd(machine);
  return machine;
}

export const prompt = (state: MachineState) => {
  if (state.session) return sessionPrompt(state);
  const home = state.vars.HOME?.value ?? "";
  const where = state.cwd === home ? "~" : state.cwd.startsWith(`${home}/`) ? `~${state.cwd.slice(home.length)}` : state.cwd;
  return `${state.user}@${state.hostname}:${where}${state.user === "root" ? "#" : "$"}`;
};

// ---- parsing -------------------------------------------------------------------------------

type Piece = { kind: "text"; text: string } | { kind: "op"; op: string };

/** Splits a line on ; && || | outside quotes and $( ). */
function split(line: string): Piece[] | string {
  const pieces: Piece[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  const flush = () => {
    pieces.push({ kind: "text", text: current });
    current = "";
  };
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"') current += line[++i] ?? "";
      continue;
    }
    if (ch === "\\") {
      current += ch + (line[++i] ?? "");
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
    } else if (ch === "$" && line[i + 1] === "(") {
      depth += 1;
      current += "$(";
      i += 1;
    } else if (ch === ")" && depth > 0) {
      depth -= 1;
      current += ch;
    } else if (depth === 0 && ch === "#" && (current === "" || /\s$/.test(current))) {
      break;
    } else if (depth === 0 && (ch === ";" || ch === "|" || ch === "&")) {
      if (ch === "&" && line[i + 1] !== "&") {
        // 2>&1 and &> are redirections. A lone & ends the command and runs it in the background.
        if (current.endsWith(">") || line[i + 1] === ">") {
          current += ch;
          continue;
        }
        flush();
        pieces.push({ kind: "op", op: "&" });
        continue;
      }
      let op = ch;
      if (ch === "|" && line[i + 1] === "&") {
        // `a |& b` is short for `a 2>&1 | b`.
        current += " 2>&1";
        i += 1;
      } else if ((ch === "|" || ch === "&") && line[i + 1] === ch) {
        op = ch + ch;
        i += 1;
      }
      flush();
      pieces.push({ kind: "op", op });
    } else current += ch;
  }
  if (quote) return "unexpected EOF while looking for matching `" + quote + "'";
  if (depth > 0) return "unexpected EOF while looking for matching `)'";
  flush();
  return pieces;
}

type Word = { raw: string };

/** Splits one simple command into words and redirections, respecting quotes. */
type Redirect = { append: boolean; target: string; /** 0 is input, 1 is stdout, 2 is stderr and 3 is both (&>). */ fd: 0 | 1 | 2 | 3 };

function words(text: string): { words: string[]; redirects: Redirect[]; mergeErr: boolean; mergeFirst: boolean } | string {
  const raw: string[] = [];
  const redirects: Redirect[] = [];
  let mergeErr = false;
  let mergeAt = -1;
  let pendingFd: 0 | 1 | 2 | 3 = 1;
  let current = "";
  let has = false;
  let quote: string | null = null;
  let depth = 0;
  let pendingRedirect: boolean | null = null;
  const push = () => {
    if (!has) return;
    if (pendingRedirect !== null) {
      redirects.push({ append: pendingRedirect, target: current, fd: pendingFd });
      pendingFd = 1;
      pendingRedirect = null;
    } else raw.push(current);
    current = "";
    has = false;
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"') current += text[++i] ?? "";
      continue;
    }
    if (ch === "\\") {
      current += ch + (text[++i] ?? "");
      has = true;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
      has = true;
    } else if (ch === "$" && text[i + 1] === "(") {
      depth += 1;
      current += "$(";
      i += 1;
      has = true;
    } else if (ch === ")" && depth > 0) {
      depth -= 1;
      current += ch;
    } else if (depth === 0 && /\s/.test(ch)) push();
    else if (depth === 0 && ch === ">" && current === "2" && has && text[i + 1] === "&" && text[i + 2] === "1") {
      mergeErr = true;
      // 2>&1 before a stdout redirection sends stderr to where stdout pointed at that moment: the terminal.
      mergeAt = redirects.length;
      current = "";
      has = false;
      i += 2;
    } else if (depth === 0 && ch === "<") {
      push();
      pendingFd = 0;
      pendingRedirect = false;
    } else if (depth === 0 && ch === "&" && text[i + 1] === ">" && !has) {
      i += 1;
      pendingFd = 3;
      const append = text[i + 1] === ">";
      if (append) i += 1;
      pendingRedirect = append;
    } else if (depth === 0 && ch === ">") {
      const toStderr = current === "2" && has;
      if (toStderr) {
        current = "";
        has = false;
      }
      push();
      if (toStderr) pendingFd = 2;
      const append = text[i + 1] === ">";
      if (append) i += 1;
      pendingRedirect = append;
    } else {
      current += ch;
      has = true;
    }
  }
  push();
  if (pendingRedirect !== null) return "syntax error near unexpected token `newline'";
  void ({} as Word);
  void procsOf;
  const mergeFirst = mergeAt >= 0 && redirects.slice(mergeAt).some((r) => r.fd === 1 || r.fd === 3);
  return { words: raw, redirects, mergeErr, mergeFirst };
}

/** Expands quotes, $VAR, ${VAR}, $?, $0, $(...) and ~ in one raw word. Unquoted results are split on whitespace. */
type Field = { text: string; /** The word as a glob: characters that were quoted are escaped with a backslash. */ pat: string; wild: boolean };

/** Splits a glob into its pieces: the text before the first `[`-class or `*`, and a RegExp for one path component. */
function componentRegExp(comp: string) {
  let source = "";
  for (let i = 0; i < comp.length; i += 1) {
    const ch = comp[i];
    if (ch === "\\") source += (comp[++i] ?? "").replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
    else if (ch === "*") source += "[^/]*";
    else if (ch === "?") source += "[^/]";
    else if (ch === "[") {
      let end = i + 1;
      if (comp[end] === "!" || comp[end] === "^") end += 1;
      if (comp[end] === "]") end += 1;
      while (end < comp.length && comp[end] !== "]") end += 1;
      if (end >= comp.length) source += "\\[";
      else {
        let body = comp.slice(i + 1, end);
        const negate = body[0] === "!" || body[0] === "^";
        if (negate) body = body.slice(1);
        source += `[${negate ? "^" : ""}${body.replace(/\\(.)/g, "$1").replace(/[\\\]^]/g, "\\$&")}]`;
        i = end;
      }
    } else source += ch.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  }
  return new RegExp(`^${source}$`);
}

const hasWild = (comp: string) => /(^|[^\\])[*?[]/.test(comp.replace(/\\\\/g, ""));
const unescape = (comp: string) => comp.replace(/\\(.)/g, "$1");

/** Replaces a word that has an unquoted * ? or [ with the file names it matches. A pattern with no match stays as typed. */
function globField(state: MachineState, field: Field): string[] {
  if (!field.wild) return [field.text];
  const parts = field.pat.split("/");
  let found: string[] = [field.pat.startsWith("/") ? "/" : ""];
  parts.forEach((part, index) => {
    if (index === 0 && part === "" && field.pat.startsWith("/")) return;
    const next: string[] = [];
    for (const base of found) {
      const dir = lookup(state, resolve(state, base || "."));
      const joinName = (name: string) => (base === "" ? name : base.endsWith("/") ? `${base}${name}` : `${base}/${name}`);
      if (part === "") {
        next.push(base.endsWith("/") || base === "" ? base : `${base}/`);
      } else if (!hasWild(part)) next.push(joinName(unescape(part)));
      else if (dir?.node.type === "dir") {
        const expression = componentRegExp(part);
        const dotted = unescape(part).startsWith(".");
        for (const child of children(state, dir.path)) {
          const name = baseName(child);
          if (name.startsWith(".") && !dotted) continue;
          if (expression.test(name)) next.push(joinName(name));
        }
      }
    }
    found = next;
  });
  const matches = found.filter((path) => {
    const real = state.nodes[resolve(state, path.replace(/(.)\/+$/, "$1") || ".")];
    return real && (!path.endsWith("/") || lookup(state, resolve(state, path.replace(/(.)\/+$/, "$1")))?.node.type === "dir");
  });
  return matches.length ? matches : [field.text];
}

/** Brace expansion: {a,b} and {1..5}. It only produces text and never looks at the file system. */
function braceExpand(word: string): string[] {
  let quote: string | null = null;
  for (let i = 0; i < word.length; i += 1) {
    const ch = word[i];
    if (quote) {
      if (ch === "\\" && quote === '"') i += 1;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "\\") i += 1;
    else if (ch === "'" || ch === '"') quote = ch;
    else if (ch === "$" && (word[i + 1] === "{" || word[i + 1] === "(")) {
      const open = word[i + 1];
      const close = open === "{" ? "}" : ")";
      let depth = 0;
      for (let j = i + 1; j < word.length; j += 1) {
        if (word[j] === open) depth += 1;
        else if (word[j] === close && --depth === 0) {
          i = j;
          break;
        }
      }
    } else if (ch === "{") {
      let depth = 0;
      let inner: string | null = null;
      const commas: number[] = [];
      let end = -1;
      for (let j = i; j < word.length; j += 1) {
        const c = word[j];
        if (c === "\\") j += 1;
        else if (c === "'" || c === '"') {
          const close = word.indexOf(c, j + 1);
          if (close === -1) break;
          j = close;
        } else if (c === "{") depth += 1;
        else if (c === "}" && --depth === 0) {
          end = j;
          break;
        } else if (c === "," && depth === 1) commas.push(j);
      }
      if (end === -1) continue;
      inner = word.slice(i + 1, end);
      const prefix = word.slice(0, i);
      const suffix = word.slice(end + 1);
      let alternatives: string[] | null = null;
      if (commas.length) {
        alternatives = [];
        let from = i + 1;
        for (const comma of commas) {
          alternatives.push(word.slice(from, comma));
          from = comma + 1;
        }
        alternatives.push(word.slice(from, end));
      } else {
        const numeric = /^(-?\d+)\.\.(-?\d+)(?:\.\.(-?\d+))?$/.exec(inner);
        const letters = /^([A-Za-z])\.\.([A-Za-z])(?:\.\.(-?\d+))?$/.exec(inner);
        if (numeric || letters) {
          const startText = (numeric ?? letters)![1];
          const endText = (numeric ?? letters)![2];
          const start = numeric ? Number(startText) : startText.charCodeAt(0);
          const stop = numeric ? Number(endText) : endText.charCodeAt(0);
          const step = Math.abs(Number((numeric ?? letters)![3] ?? 1)) || 1;
          const width = numeric && (/^-?0\d/.test(startText) || /^-?0\d/.test(endText)) ? Math.max(startText.length, endText.length) : 0;
          alternatives = [];
          for (let n = start; start <= stop ? n <= stop : n >= stop; n += start <= stop ? step : -step) {
            alternatives.push(numeric ? (width ? (n < 0 ? "-" : "") + String(Math.abs(n)).padStart(width - (n < 0 ? 1 : 0), "0") : String(n)) : String.fromCharCode(n));
          }
        }
      }
      if (alternatives) return alternatives.flatMap((alternative) => braceExpand(prefix + alternative + suffix));
      i = end;
    }
  }
  return [word];
}

function expand(state: MachineState, rawWord: string, run: (line: string) => string): string[] {
  const fields: Field[] = [];
  let current = "";
  let pat = "";
  let wild = false;
  let has = false;
  const lit = (text: string) => {
    current += text;
    pat += text.replace(/[\\*?[\]]/g, "\\$&");
    has = true;
  };
  const raw = (text: string) => {
    current += text;
    pat += text;
    if (/[*?[]/.test(text)) wild = true;
    has = true;
  };
  const pushField = () => {
    fields.push({ text: current, pat, wild });
    current = "";
    pat = "";
    wild = false;
    has = false;
  };
  const home = state.vars.HOME?.value ?? "";
  const lookupVar = (name: string) => {
    if (name === "?") return String(state.status);
    if (name === "$") return String(SHELL_PID);
    if (name === "!") return state.lastBackground === undefined ? "" : String(state.lastBackground);
    if (name === "0") return "bash";
    return state.vars[name]?.value ?? "";
  };
  const addUnquoted = (value: string) => {
    const parts = value.split(/\s+/);
    parts.forEach((part, index) => {
      if (index > 0 && has) pushField();
      if (part) raw(part);
    });
  };
  const variable = (at: number, quoted: boolean): number => {
    // returns the new index (pointing at the last consumed character)
    const next = rawWord[at + 1];
    let value: string;
    let end = at;
    if (next === "(") {
      let depth = 1;
      let j = at + 2;
      while (j < rawWord.length && depth > 0) {
        if (rawWord[j] === "(") depth += 1;
        else if (rawWord[j] === ")") depth -= 1;
        j += 1;
      }
      value = run(rawWord.slice(at + 2, j - 1)).replace(/\n+$/, "");
      end = j - 1;
    } else if (next === "{") {
      const close = rawWord.indexOf("}", at);
      value = lookupVar(rawWord.slice(at + 2, close === -1 ? rawWord.length : close));
      end = close === -1 ? rawWord.length - 1 : close;
    } else if (next === "?" || next === "0" || next === "$" || next === "!") {
      value = lookupVar(next);
      end = at + 1;
    } else if (next && /[A-Za-z_]/.test(next)) {
      let j = at + 1;
      while (j < rawWord.length && /[A-Za-z0-9_]/.test(rawWord[j])) j += 1;
      value = lookupVar(rawWord.slice(at + 1, j));
      end = j - 1;
    } else {
      lit("$");
      return at;
    }
    if (quoted) lit(value);
    else addUnquoted(value);
    return end;
  };
  for (let i = 0; i < rawWord.length; i += 1) {
    const ch = rawWord[i];
    if (ch === "'") {
      const close = rawWord.indexOf("'", i + 1);
      lit(rawWord.slice(i + 1, close === -1 ? rawWord.length : close));
      has = true;
      i = close === -1 ? rawWord.length : close;
    } else if (ch === '"') {
      has = true;
      i += 1;
      while (i < rawWord.length && rawWord[i] !== '"') {
        if (rawWord[i] === "\\" && '"\\$`'.includes(rawWord[i + 1] ?? "")) {
          lit(rawWord[i + 1]);
          i += 2;
        } else if (rawWord[i] === "$") i = variable(i, true) + 1;
        else lit(rawWord[i++]);
      }
    } else if (ch === "\\") {
      lit(rawWord[++i] ?? "");
    } else if (ch === "$") i = variable(i, false);
    else if (ch === "~" && i === 0 && (rawWord.length === 1 || rawWord[1] === "/")) {
      lit(home);
    } else raw(ch);
  }
  if (has) pushField();
  return fields.flatMap((field) => globField(state, field));
}

// ---- execution -----------------------------------------------------------------------------

function simple(state: MachineState, text: string, stdin: string | null, piped = false, background = false): Result {
  const parsed = words(text);
  if (typeof parsed === "string") return { out: "", err: `bash: ${parsed}\n`, code: 2 };
  const runSub = (line: string) => {
    const sub = JSON.parse(JSON.stringify(state)) as MachineState;
    const before = sub.log.length;
    const result = execute(sub, line);
    state.log.push(...sub.log.slice(before));
    return result.out;
  };
  const argv = parsed.words.flatMap((w) => braceExpand(w).flatMap((piece) => expand(state, piece, runSub)));
  const targets = parsed.redirects.flatMap((r) => expand(state, r.target, runSub).map((target) => ({ ...r, target })));
  const mergeErr = parsed.mergeErr && !parsed.mergeFirst;

  // Plain assignments: NAME=value with no command.
  let rest = argv;
  const assignments: [string, string][] = [];
  while (rest.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(rest[0]) && !parsed.words[argv.length - rest.length]?.startsWith("'")) {
    const eq = rest[0].indexOf("=");
    assignments.push([rest[0].slice(0, eq), rest[0].slice(eq + 1)]);
    rest = rest.slice(1);
  }
  // Redirections are set up before the command starts: input is read, and each output file is created or emptied.
  let input = stdin;
  let setup = "";
  const failed = new Set<object>();
  for (const target of targets) {
    if (target.fd === 0) {
      const found = lookup(state, resolve(state, target.target));
      if (!found) setup += `bash: ${target.target}: No such file or directory\n`;
      else if (found.node.type === "dir") setup += `bash: ${target.target}: Is a directory\n`;
      else if (found.node.type === "file") input = found.node.content;
    } else {
      const problem = writeFile(state, target.target, "", target.append);
      if (problem) {
        setup += problem;
        failed.add(target);
      }
    }
  }
  let result: Result;
  if (!rest.length) {
    for (const [key, value] of assignments) state.vars[key] = { value, exported: state.vars[key]?.exported ?? false };
    result = setup ? { out: "", err: setup, code: 1 } : { out: "", err: "", code: 0 };
  } else {
    let name = rest[0];
    let args = rest.slice(1);
    const alias = state.aliases[name];
    if (alias !== undefined) {
      const aliasWords = alias.split(/\s+/).filter(Boolean);
      name = aliasWords[0] ?? name;
      args = [...aliasWords.slice(1), ...args];
    }
    const sends = piped || targets.some((r) => r.fd === 1 || r.fd === 3);
    result = setup
      ? { out: "", err: setup, code: 1 }
      : background
        ? startBackground(state, name, args, (n, a) => dispatch(state, n, a, input, sends))
        : dispatch(state, name, args, input, sends);
    if (!setup) state.log.push({ line: [name, ...args].join(" "), code: result.code });
  }
  let out = result.out;
  let err = result.err;
  if (mergeErr) {
    out += err;
    err = "";
  }
  // The files were emptied (or created) before the command ran, so what it printed is appended now.
  for (const target of targets) {
    if (target.fd === 0 || failed.has(target)) continue;
    const text = target.fd === 2 ? err : target.fd === 3 ? out + err : out;
    if (target.fd === 2) err = "";
    else if (target.fd === 3) {
      out = "";
      err = "";
    } else out = "";
    const problem = writeFile(state, target.target, text, true);
    if (problem) {
      err += problem;
      result = { ...result, code: 1 };
    }
  }
  return { out, err, code: result.code };
}

const BUILTIN_ONLY = new Set(["umask", "cd", "export", "alias", "unalias", "history", "type", "command", "true", "false", "exit", "source", "clear", "echo", "pwd", "kill", "jobs", "fg", "bg", "disown"]);

const SBIN_NAMES = ["useradd", "usermod", "userdel", "groupadd", "groupdel", "visudo", "logrotate", "blkid", "wipefs", "fdisk", "parted", "partprobe", "nfsstat", "rpcinfo", "showmount", "adduser", "dpkg-reconfigure", "modprobe", "insmod", "rmmod", "update-initramfs", "dracut", "mdadm", "sgdisk", "sysctl", "kdump-config", "exportfs"];

/** Runs a command typed with a slash: a program by its full path, or a script the user may execute. */
function runPath(state: MachineState, name: string, args: string[], stdin: string | null, piped: boolean): Result {
  const shell = state.shellName === "sh";
  const label = shell ? "sh: 1: " : "bash: ";
  const path = resolve(state, name);
  const dir = path.slice(0, path.lastIndexOf("/")) || "/";
  const base = path.slice(path.lastIndexOf("/") + 1);
  const usrBin = dir === "/usr/bin" && (["echo", "pwd", "true", "false"].includes(base) || findProgram({ ...state, vars: { ...state.vars, PATH: { value: "/usr/bin", exported: true } } }, base) !== null);
  if (usrBin || (dir === "/usr/sbin" && SBIN_NAMES.includes(base))) return dispatch(state, base, args, stdin, piped);
  const found = lookup(state, path);
  if (!found) return { out: "", err: `${label}${name}: ${shell ? "not found" : "No such file or directory"}\n`, code: 127 };
  if (found.node.type === "dir") return { out: "", err: `${label}${name}: ${shell ? "Permission denied" : "Is a directory"}\n`, code: 126 };
  if (found.node.type !== "file" || !permits(state, found.node, 1)) return { out: "", err: `${label}${name}: Permission denied\n`, code: 126 };
  // A script: each line runs in a child shell that only gets the exported variables.
  const child: MachineState = JSON.parse(JSON.stringify(state));
  child.vars = Object.fromEntries(Object.entries(state.vars).filter(([, v]) => v.exported));
  child.aliases = {};
  child.shellName = "sh";
  const lines = found.node.content.split("\n").filter((line) => line.trim() && !line.trim().startsWith("#"));
  return lines.length ? execute(child, lines.join("; ")) : { out: "", err: "", code: 0 };
}

function dispatch(state: MachineState, name: string, args: string[], stdin: string | null, piped: boolean): Result {
  const child = (target: MachineState, line: string, input: string | null = null) => execute(target, line, input);
  const isBuiltin = BUILTIN_ONLY.has(name);
  if (name.includes("/")) return runPath(state, name, args, stdin, piped);
  if (!isBuiltin && !findProgram(state, name)) {
    return { out: "", err: state.shellName === "sh" ? `sh: 1: ${name}: not found\n` : `${name}: command not found\n`, code: 127 };
  }
  if (EDITOR_COMMANDS.includes(name)) return openEditor(state, name, args);
  const ctx = { state, stdin, piped, runChild: child };
  refreshRaid(state);
  const stuck = hangOnMount(state, name, args);
  if (stuck) return stuck;
  const result = runBuiltinOrProgram(ctx, name, args);
  if (name === "crontab" && result?.code === 0 && state.schedule?.edit && !state.editor) {
    const opened = openEditor(state, "nano", [state.schedule.edit.tmp]);
    return { ...opened, out: result.out + opened.out };
  }
  if (name === "systemctl" && result?.code === 0 && state.systemd?.edit && !state.editor) {
    const opened = openEditor(state, "nano", ["+3", state.systemd.edit.tmp]);
    return { ...opened, out: result.out + opened.out };
  }
  return result ?? { out: "", err: `${name}: command not found\n`, code: 127 };
}

function execute(state: MachineState, line: string, stdin: string | null = null): Result {
  const pieces = split(line);
  if (typeof pieces === "string") return { out: "", err: `bash: ${pieces}\n`, code: 2 };
  let out = "";
  let err = "";
  let code = 0;
  let lastOp = ";";
  let pipeIn: string | null = stdin;
  let index = 0;
  while (index < pieces.length) {
    const piece = pieces[index];
    if (piece.kind === "op") {
      index += 1;
      continue;
    }
    const nextOp = pieces[index + 1]?.kind === "op" ? (pieces[index + 1] as { op: string }).op : ";";
    const skip = (lastOp === "&&" && code !== 0) || (lastOp === "||" && code === 0);
    if (!skip) {
      if (piece.text.trim() === "") {
        if (nextOp === "&") return { out, err: err + "bash: syntax error near unexpected token `&'\n", code: 2 };
        if (nextOp === "|" || lastOp === "|") {
          return { out, err: err + "bash: syntax error near unexpected token `|'\n", code: 2 };
        }
      } else {
        const result = simple(state, piece.text, pipeIn, nextOp === "|", nextOp === "&" && lastOp !== "|");
        err += result.err;
        code = result.code;
        state.status = code;
        if (nextOp === "|") pipeIn = result.out;
        else {
          out += result.out;
          pipeIn = null;
        }
      }
    } else if (nextOp !== "|") pipeIn = null;
    lastOp = nextOp;
    index += 2;
  }
  return { out, err, code };
}

export type RunOutput = { state: MachineState; output: string; code: number };

/** Applies one line typed at the prompt and returns the new machine state with what the terminal shows. */
export function runCommand(previous: MachineState, line: string): RunOutput {
  const state = JSON.parse(JSON.stringify(previous)) as MachineState;
  if (state.session) {
    // Inside fdisk or parted every line goes to that program, not to the shell.
    const result = sessionLine(state, line);
    return { state, output: result.out + result.err, code: result.code };
  }
  const trimmed = line.trim();
  if (!trimmed) return { state, output: "", code: state.status };
  let text = trimmed;
  let notice = "";
  if (/^!!$/.test(text)) {
    const last = state.history[state.history.length - 1];
    if (last === undefined) return { state, output: "bash: !!: event not found\n", code: 1 };
    text = last;
    notice = `${text}\n`;
  }
  const control = state.vars.HISTCONTROL?.value ?? "";
  const dup = state.history[state.history.length - 1] === trimmed;
  if (!(control.includes("ignoreboth") && (dup || line.startsWith(" ")))) state.history.push(text);
  const pending = state.schedule?.notice ?? "";
  if (pending) delete state.schedule!.notice;
  const result = execute(state, text);
  state.status = result.code;
  const finished = state.jobs?.length ? jobNotices(state) : "";
  return { state, output: pending + notice + result.out + result.err + finished, code: result.code };
}

/** Applies one key typed inside the open editor and returns the new machine state. */
export function pressKey(previous: MachineState, key: string): MachineState {
  const state = JSON.parse(JSON.stringify(previous)) as MachineState;
  editorKey(state, key);
  const notice = settleCrontab(state);
  if (notice && state.schedule) state.schedule.notice = notice;
  const edited = settleSystemdEdit(state);
  if (edited) state.schedule = { ...(state.schedule ?? { at: [], nextAt: 1 }), notice: edited };
  return state;
}
