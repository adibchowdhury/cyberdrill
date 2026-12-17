import { runBuiltinOrProgram, findProgram, writeFile } from "./commands";
import type { Result } from "./commands";
import { createNodes } from "./fs";
import { LINUX_STATE_VERSION } from "./types";
import type { MachineState } from "./types";

export function createMachine(): MachineState {
  const user = "student";
  const hostname = "lab01";
  const home = `/home/${user}`;
  const exported = (value: string) => ({ value, exported: true });
  return {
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
  };
}

export const prompt = (state: MachineState) => {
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
        current += ch;
        continue;
      }
      let op = ch;
      if ((ch === "|" || ch === "&") && line[i + 1] === ch) {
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
function words(text: string): { words: string[]; redirects: { append: boolean; target: string; fd: 1 | 2 }[]; mergeErr: boolean } | string {
  const raw: string[] = [];
  const redirects: { append: boolean; target: string; fd: 1 | 2 }[] = [];
  let mergeErr = false;
  let pendingFd: 1 | 2 = 1;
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
      current = "";
      has = false;
      i += 2;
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
  return { words: raw, redirects, mergeErr };
}

/** Expands quotes, $VAR, ${VAR}, $?, $0, $(...) and ~ in one raw word. Unquoted results are split on whitespace. */
function expand(state: MachineState, rawWord: string, run: (line: string) => string): string[] {
  const fields: string[] = [];
  let current = "";
  let has = false;
  const home = state.vars.HOME?.value ?? "";
  const lookupVar = (name: string) => {
    if (name === "?") return String(state.status);
    if (name === "0") return "bash";
    return state.vars[name]?.value ?? "";
  };
  const addUnquoted = (value: string) => {
    const parts = value.split(/\s+/);
    parts.forEach((part, index) => {
      if (index > 0) {
        if (has) fields.push(current);
        current = "";
        has = false;
      }
      if (part) {
        current += part;
        has = true;
      }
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
    } else if (next === "?" || next === "0") {
      value = lookupVar(next);
      end = at + 1;
    } else if (next && /[A-Za-z_]/.test(next)) {
      let j = at + 1;
      while (j < rawWord.length && /[A-Za-z0-9_]/.test(rawWord[j])) j += 1;
      value = lookupVar(rawWord.slice(at + 1, j));
      end = j - 1;
    } else {
      current += "$";
      has = true;
      return at;
    }
    if (quoted) {
      current += value;
      has = true;
    } else addUnquoted(value);
    return end;
  };
  for (let i = 0; i < rawWord.length; i += 1) {
    const ch = rawWord[i];
    if (ch === "'") {
      const close = rawWord.indexOf("'", i + 1);
      current += rawWord.slice(i + 1, close === -1 ? rawWord.length : close);
      has = true;
      i = close === -1 ? rawWord.length : close;
    } else if (ch === '"') {
      has = true;
      i += 1;
      while (i < rawWord.length && rawWord[i] !== '"') {
        if (rawWord[i] === "\\" && '"\\$`'.includes(rawWord[i + 1] ?? "")) {
          current += rawWord[i + 1];
          i += 2;
        } else if (rawWord[i] === "$") i = variable(i, true) + 1;
        else current += rawWord[i++];
      }
    } else if (ch === "\\") {
      current += rawWord[++i] ?? "";
      has = true;
    } else if (ch === "$") i = variable(i, false);
    else if (ch === "~" && i === 0 && (rawWord.length === 1 || rawWord[1] === "/")) {
      current += home;
      has = true;
    } else {
      current += ch;
      has = true;
    }
  }
  if (has) fields.push(current);
  return fields;
}

// ---- execution -----------------------------------------------------------------------------

function simple(state: MachineState, text: string, stdin: string | null, piped = false): Result {
  const parsed = words(text);
  if (typeof parsed === "string") return { out: "", err: `bash: ${parsed}\n`, code: 2 };
  const runSub = (line: string) => {
    const sub = JSON.parse(JSON.stringify(state)) as MachineState;
    const before = sub.log.length;
    const result = execute(sub, line);
    state.log.push(...sub.log.slice(before));
    return result.out;
  };
  const argv = parsed.words.flatMap((w) => expand(state, w, runSub));
  const targets = parsed.redirects.flatMap((r) => expand(state, r.target, runSub).map((target) => ({ ...r, target })));
  const mergeErr = parsed.mergeErr;

  // Plain assignments: NAME=value with no command.
  let rest = argv;
  const assignments: [string, string][] = [];
  while (rest.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(rest[0]) && !parsed.words[argv.length - rest.length]?.startsWith("'")) {
    const eq = rest[0].indexOf("=");
    assignments.push([rest[0].slice(0, eq), rest[0].slice(eq + 1)]);
    rest = rest.slice(1);
  }
  let result: Result;
  if (!rest.length) {
    for (const [key, value] of assignments) state.vars[key] = { value, exported: state.vars[key]?.exported ?? false };
    result = { out: "", err: "", code: 0 };
  } else {
    let name = rest[0];
    let args = rest.slice(1);
    const alias = state.aliases[name];
    if (alias !== undefined) {
      const aliasWords = alias.split(/\s+/).filter(Boolean);
      name = aliasWords[0] ?? name;
      args = [...aliasWords.slice(1), ...args];
    }
    result = dispatch(state, name, args, stdin, piped || parsed.redirects.some((r) => r.fd === 1));
    state.log.push({ line: [name, ...args].join(" "), code: result.code });
  }
  let out = result.out;
  let err = result.err;
  if (mergeErr) {
    out += err;
    err = "";
  }
  for (const target of targets) {
    const problem = writeFile(state, target.target, target.fd === 2 ? err : out, target.append);
    if (target.fd === 2) err = "";
    else out = "";
    if (problem) {
      err += problem;
      result = { ...result, code: 1 };
    }
  }
  return { out, err, code: result.code };
}

const BUILTIN_ONLY = new Set(["cd", "export", "alias", "unalias", "history", "type", "command", "true", "false", "exit", "source", "clear", "echo", "pwd"]);

function dispatch(state: MachineState, name: string, args: string[], stdin: string | null, piped: boolean): Result {
  const child = (target: MachineState, line: string) => runLine(target, line);
  const isBuiltin = BUILTIN_ONLY.has(name);
  if (!isBuiltin && !name.includes("/") && !findProgram(state, name)) {
    return { out: "", err: `${name}: command not found\n`, code: 127 };
  }
  if (name.includes("/")) {
    const found = state.nodes[name.startsWith("/") ? name : `${state.cwd}/${name}`.replace(/\/\.\//g, "/")];
    return { out: "", err: `bash: ${name}: ${found ? "Permission denied" : "No such file or directory"}\n`, code: found ? 126 : 127 };
  }
  const ctx = { state, stdin, piped, runChild: child };
  const result = runBuiltinOrProgram(ctx, name, args);
  return result ?? { out: "", err: `${name}: command not found\n`, code: 127 };
}

function runLine(state: MachineState, line: string): Result {
  return execute(state, line);
}

function execute(state: MachineState, line: string): Result {
  const pieces = split(line);
  if (typeof pieces === "string") return { out: "", err: `bash: ${pieces}\n`, code: 2 };
  let out = "";
  let err = "";
  let code = 0;
  let lastOp = ";";
  let pipeIn: string | null = null;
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
        if (nextOp === "|" || lastOp === "|") {
          return { out, err: err + "bash: syntax error near unexpected token `|'\n", code: 2 };
        }
      } else {
        const result = simple(state, piece.text, pipeIn, nextOp === "|");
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
  const result = execute(state, text);
  state.status = result.code;
  return { state, output: notice + result.out + result.err, code: result.code };
}
