import { lookup, normalizePath } from "./fs";
import type { MachineState, ShellContext } from "./types";

// A small PowerShell script runner for machines that have `scripting` set. It reads a .ps1 file from the
// simulated file system and runs the parts of the language an administrator uses in a provisioning script:
// param blocks, functions with parameters, variables, if/else, foreach, ForEach-Object, try/catch/finally,
// throw, -ErrorAction, -WhatIf and $PSCmdlet.ShouldProcess. Every cmdlet is run by the normal PowerShell
// engine, so the script and the console behave the same way.

export const POLICIES = ["AllSigned", "Bypass", "Default", "RemoteSigned", "Restricted", "Undefined", "Unrestricted"];
export const LOCAL_SCRIPTS_RUN = ["remotesigned", "unrestricted", "bypass"];

type Runner = (state: MachineState, ctx: ShellContext, line: string) => { state: MachineState; lines: string[]; confirm?: { prompt: string; action: import("./types").Action } };

export type ScriptResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: import("./types").Action } };

type Rec = { kind: "rec"; props: Record<string, V> };
type Secure = { kind: "secure"; text: string };
type V = string | number | boolean | null | Date | Rec | Secure | V[];

type Param = { name: string; isSwitch: boolean; fallback?: string };
type Node =
  | { t: "cmd"; text: string }
  | { t: "assign"; name: string; op: string; rhs: string }
  | { t: "foreach"; v: string; list: string; body: Node[] }
  | { t: "each"; list: string; body: Node[] }
  | { t: "if"; branches: { cond: string; body: Node[] }[]; other?: Node[] }
  | { t: "try"; body: Node[]; caught?: Node[]; fin?: Node[] }
  | { t: "function"; name: string; params: Param[]; body: Node[] }
  | { t: "param"; params: Param[] }
  | { t: "throw"; expr: string }
  | { t: "return"; expr: string };

class Thrown {
  constructor(public message: string) {}
}
class Returned {
  constructor(public value: V) {}
}

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// ---------------------------------------------------------------- parsing

function skipQuoted(src: string, index: number) {
  const quote = src[index];
  let i = index + 1;
  while (i < src.length) {
    if (src[i] === "`" && quote === '"') i += 2;
    else if (src[i] === quote) {
      if (src[i + 1] === quote) i += 2;
      else return i + 1;
    } else i += 1;
  }
  return i;
}

function skipComment(src: string, index: number) {
  if (src.startsWith("<#", index)) {
    const end = src.indexOf("#>", index + 2);
    return end < 0 ? src.length : end + 2;
  }
  const end = src.indexOf("\n", index);
  return end < 0 ? src.length : end;
}

// The text inside a bracket pair that starts at `index`, and where it ends.
function balanced(src: string, index: number): { inner: string; end: number } | null {
  const pairs: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
  const open = src[index];
  const close = pairs[open];
  let depth = 0;
  let i = index;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") {
      i = skipQuoted(src, i);
      continue;
    }
    if (c === "#" && (i === 0 || /[\s;{(]/.test(src[i - 1]) || src.startsWith("<#", i))) {
      i = skipComment(src, i);
      continue;
    }
    if (c === "<" && src[i + 1] === "#") {
      i = skipComment(src, i);
      continue;
    }
    if (c === open) depth += 1;
    else if (c === close) {
      depth -= 1;
      if (depth === 0) return { inner: src.slice(index + 1, i), end: i + 1 };
    }
    i += 1;
  }
  return null;
}

function splitTop(text: string, separator: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"' || c === "'") {
      const end = skipQuoted(text, i);
      current += text.slice(i, end);
      i = end - 1;
      continue;
    }
    if ("([{".includes(c)) depth += 1;
    if (")]}".includes(c)) depth -= 1;
    if (c === separator && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += c;
  }
  parts.push(current);
  return parts;
}

function parseParams(text: string): Param[] {
  const params: Param[] = [];
  for (const piece of splitTop(text, ",")) {
    const match = piece.match(/\$(\w+)\s*(?:=\s*([\s\S]*))?$/);
    if (!match) continue;
    params.push({ name: match[1], isSwitch: /\[\s*switch\s*\]/i.test(piece), fallback: match[2]?.trim() || undefined });
  }
  return params;
}

export type Parsed = { nodes: Node[]; supportsShouldProcess: boolean };

class Parser {
  pos = 0;
  supportsShouldProcess = false;
  constructor(public src: string) {}

  skipSpace(newlines = true) {
    while (this.pos < this.src.length) {
      const c = this.src[this.pos];
      if (c === " " || c === "\t" || c === "\r" || (newlines && (c === "\n" || c === ";"))) this.pos += 1;
      else if (c === "#" || (c === "<" && this.src[this.pos + 1] === "#")) this.pos = skipComment(this.src, this.pos);
      else break;
    }
  }

  word() {
    return this.src.slice(this.pos).match(/^[A-Za-z]+/)?.[0] ?? "";
  }

  block(): Node[] {
    this.skipSpace();
    if (this.src[this.pos] !== "{") throw new Error("block");
    const found = balanced(this.src, this.pos);
    if (!found) throw new Error("block");
    this.pos = found.end;
    return new Parser(found.inner).run(this);
  }

  run(parent?: Parser): Node[] {
    const nodes: Node[] = [];
    for (;;) {
      this.skipSpace();
      if (this.pos >= this.src.length) break;
      nodes.push(...this.statement());
    }
    if (parent && this.supportsShouldProcess) parent.supportsShouldProcess = true;
    return nodes;
  }

  statement(): Node[] {
    const src = this.src;
    if (src[this.pos] === "[") {
      const found = balanced(src, this.pos);
      if (found && /^\s*(\[|param\b)/i.test(src.slice(found.end).replace(/^[\s]+/, "") + " ") && /^\s*$|^\s*[\r\n\[]|^\s*param/i.test(src.slice(found.end, found.end + 40))) {
        if (/SupportsShouldProcess/i.test(found.inner) && /^CmdletBinding/i.test(found.inner.trim())) this.supportsShouldProcess = true;
        this.pos = found.end;
        return [];
      }
    }
    const word = this.word().toLowerCase();
    const after = src.slice(this.pos + word.length);
    if (word === "param" && /^\s*\(/.test(after)) {
      this.pos += word.length;
      this.skipSpace(false);
      const found = balanced(src, this.pos);
      if (!found) throw new Error("param");
      this.pos = found.end;
      return [{ t: "param", params: parseParams(found.inner) }];
    }
    if (word === "function" || word === "filter") {
      const match = after.match(/^\s+([\w-]+)/);
      if (match) {
        this.pos += word.length + match[0].length;
        this.skipSpace();
        let params: Param[] = [];
        if (src[this.pos] === "(") {
          const found = balanced(src, this.pos);
          if (!found) throw new Error("function");
          params = parseParams(found.inner);
          this.pos = found.end;
        }
        const body = this.block();
        const inner = body.find((node) => node.t === "param");
        if (inner && inner.t === "param") params = inner.params;
        return [{ t: "function", name: match[1], params, body }];
      }
    }
    if (word === "foreach" && /^\s*\(/.test(after)) {
      this.pos += word.length;
      this.skipSpace(false);
      const head = balanced(src, this.pos);
      if (!head) throw new Error("foreach");
      this.pos = head.end;
      const parts = head.inner.match(/^\s*\$(\w+)\s+in\s+([\s\S]+)$/i);
      if (!parts) throw new Error("foreach");
      return [{ t: "foreach", v: parts[1], list: parts[2].trim(), body: this.block() }];
    }
    if (word === "if" && /^\s*\(/.test(after)) {
      this.pos += word.length;
      const branches: { cond: string; body: Node[] }[] = [];
      let other: Node[] | undefined;
      this.skipSpace(false);
      let head = balanced(src, this.pos);
      if (!head) throw new Error("if");
      this.pos = head.end;
      branches.push({ cond: head.inner.trim(), body: this.block() });
      for (;;) {
        const save = this.pos;
        this.skipSpace();
        const next = this.word().toLowerCase();
        if (next === "elseif") {
          this.pos += 6;
          this.skipSpace(false);
          head = balanced(src, this.pos);
          if (!head) throw new Error("elseif");
          this.pos = head.end;
          branches.push({ cond: head.inner.trim(), body: this.block() });
        } else if (next === "else") {
          this.pos += 4;
          other = this.block();
          break;
        } else {
          this.pos = save;
          break;
        }
      }
      return [{ t: "if", branches, other }];
    }
    if (word === "try" && /^\s*\{/.test(after)) {
      this.pos += 3;
      const body = this.block();
      let caught: Node[] | undefined;
      let fin: Node[] | undefined;
      for (;;) {
        const save = this.pos;
        this.skipSpace();
        const next = this.word().toLowerCase();
        if (next === "catch") {
          this.pos += 5;
          this.skipSpace(false);
          while (src[this.pos] === "[") {
            this.pos = balanced(src, this.pos)?.end ?? this.pos + 1;
            this.skipSpace(false);
          }
          caught = this.block();
        } else if (next === "finally") {
          this.pos += 7;
          fin = this.block();
        } else {
          this.pos = save;
          break;
        }
      }
      return [{ t: "try", body, caught, fin }];
    }
    const text = this.simple();
    if ((word === "throw" || word === "return") && /^\s|^$/.test(after.slice(0, 1) || " ")) {
      return [word === "throw" ? { t: "throw", expr: text.slice(5).trim() } : { t: "return", expr: text.slice(6).trim() }];
    }
    const assign = text.match(/^\$(\w+)\s*(\+?=)\s*([\s\S]*)$/);
    if (assign) return [{ t: "assign", name: assign[1], op: assign[2], rhs: assign[3].trim() }];
    const each = text.match(/^([\s\S]*?)\|\s*(?:ForEach-Object|foreach|%)\s*(?:-Process\s*)?\{([\s\S]*)\}\s*$/i);
    if (each) return [{ t: "each", list: each[1].trim(), body: new Parser(each[2]).run(this) }];
    return text ? [{ t: "cmd", text }] : [];
  }

  // One simple statement: up to a newline or semicolon outside quotes and brackets.
  simple() {
    const src = this.src;
    const start = this.pos;
    let depth = 0;
    let i = this.pos;
    while (i < src.length) {
      const c = src[i];
      if (c === '"' || c === "'") {
        i = skipQuoted(src, i);
        continue;
      }
      if (c === "#" && depth === 0 && (i === start || /\s/.test(src[i - 1]))) break;
      if ("([{".includes(c)) depth += 1;
      else if (")]}".includes(c)) depth -= 1;
      else if (c === "`" && src[i + 1] === "\n") i += 1;
      else if (c === "`" && src[i + 1] === "\r") i += 2;
      else if ((c === "\n" || c === ";") && depth <= 0) {
        // A line that ends with a pipe or comma carries on onto the next line.
        const soFar = src.slice(start, i).trimEnd();
        if (c === "\n" && /[|,]$/.test(soFar)) {
          i += 1;
          continue;
        }
        const nextLine = src.slice(i + 1).match(/^\s*(\|)/);
        if (c === "\n" && nextLine) {
          i += 1;
          continue;
        }
        break;
      }
      i += 1;
    }
    this.pos = i;
    return src.slice(start, i).replace(/`\r?\n/g, " ").trim();
  }
}

// Checks the brackets in a script the way PowerShell's parser would, before anything runs.
export function syntaxError(source: string): string | null {
  const stack: string[] = [];
  const pairs: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (c === '"' || c === "'") {
      const end = skipQuoted(source, i);
      if (end > source.length || (source[end - 1] !== c && end >= source.length)) return `The string is missing the terminator: ${c}.`;
      i = end;
      continue;
    }
    if (c === "#" || (c === "<" && source[i + 1] === "#")) {
      if (c === "#" && i > 0 && !/[\s;{(]/.test(source[i - 1])) {
        i += 1;
        continue;
      }
      i = skipComment(source, i);
      continue;
    }
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === ")" || c === "}" || c === "]") {
      const want = stack.pop();
      if (want !== c) return c === "}" ? "Unexpected token '}' in expression or statement." : `Unexpected token '${c}' in expression or statement.`;
    }
    i += 1;
  }
  const open = stack.pop();
  if (open === "}") return "Missing closing '}' in statement block or type definition.";
  if (open === ")") return "Missing closing ')' in expression.";
  if (open === "]") return "Missing ']' in expression.";
  return null;
}

export function parseScript(source: string): Parsed {
  const parser = new Parser(source.replace(/\r\n/g, "\n"));
  const nodes = parser.run();
  return { nodes, supportsShouldProcess: parser.supportsShouldProcess };
}

// ---------------------------------------------------------------- values

function isRec(value: V): value is Rec {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date) && (value as Rec).kind === "rec";
}
function isSecure(value: V): value is Secure {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date) && (value as Secure).kind === "secure";
}

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0");
}

function formatDate(date: Date, format: string) {
  return format
    .replace(/yyyy/g, String(date.getFullYear()))
    .replace(/MM/g, pad(date.getMonth() + 1))
    .replace(/dd/g, pad(date.getDate()))
    .replace(/HH/g, pad(date.getHours()))
    .replace(/mm/g, pad(date.getMinutes()))
    .replace(/ss/g, pad(date.getSeconds()));
}

function str(value: V): string {
  if (value === null) return "";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (value instanceof Date) return formatDate(value, "MM/dd/yyyy HH:mm:ss");
  if (Array.isArray(value)) return value.map(str).join(" ");
  if (isSecure(value)) return "System.Security.SecureString";
  if (isRec(value)) return "@{" + Object.entries(value.props).map(([key, item]) => `${key}=${str(item)}`).join("; ") + "}";
  return String(value);
}

function truthy(value: V): boolean {
  if (value === null) return false;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return value.length > 0;
  if (Array.isArray(value)) return value.length > 1 || (value.length === 1 && truthy(value[0]));
  return true;
}

function prop(value: V, name: string): V {
  if (Array.isArray(value)) {
    if (eq(name, "Count") || eq(name, "Length")) return value.length;
    return value.map((item) => prop(item, name));
  }
  if (isRec(value)) {
    const key = Object.keys(value.props).find((item) => eq(item, name));
    return key === undefined ? null : value.props[key];
  }
  if (typeof value === "string" && eq(name, "Length")) return value.length;
  if (value instanceof Date) {
    const parts: Record<string, number> = { year: value.getFullYear(), month: value.getMonth() + 1, day: value.getDate(), hour: value.getHours(), minute: value.getMinutes(), second: value.getSeconds() };
    return parts[name.toLowerCase()] ?? null;
  }
  return null;
}

function parseCsv(text: string): Rec[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length === 0) return [];
  const cells = (line: string) =>
    splitTop(line.replace(/"/g, '\u0001'), ",").map((cell) => cell.replace(/\u0001/g, "").trim());
  const header = cells(lines[0]);
  return lines.slice(1).map((line) => {
    const row = cells(line);
    return { kind: "rec" as const, props: Object.fromEntries(header.map((name, index) => [name, row[index] ?? ""])) };
  });
}

// ---------------------------------------------------------------- running

type Scope = Map<string, V>;

type Env = {
  state: MachineState;
  ctx: ShellContext;
  run: Runner;
  scopes: Scope[];
  funcs: Map<string, { params: Param[]; body: Node[] }>;
  out: string[];
  whatIf: boolean;
  shouldProcess: boolean;
  errorAction: string;
  scriptPath: string;
  budget: number;
  errorCount: number;
};

function lookupVar(env: Env, name: string): V {
  const key = name.toLowerCase();
  for (let i = env.scopes.length - 1; i >= 0; i -= 1) if (env.scopes[i].has(key)) return env.scopes[i].get(key) as V;
  if (key === "true") return true;
  if (key === "false") return false;
  if (key === "null") return null;
  if (key === "psitem") return lookupVar(env, "_");
  if (key === "whatifpreference") return env.whatIf;
  if (key === "erroractionpreference") return env.errorAction;
  if (key === "psscriptroot") return env.scriptPath.replace(/\\[^\\]*$/, "");
  if (key === "pscommandpath") return env.scriptPath;
  if (key === "pscmdlet") return { kind: "rec", props: {} };
  if (key.startsWith("env:")) return env.state.env[name.slice(4).toUpperCase()] ?? env.state.env[name.slice(4)] ?? null;
  return null;
}

function setVar(env: Env, name: string, value: V) {
  const key = name.toLowerCase();
  if (key === "null") return;
  if (key === "erroractionpreference") env.errorAction = str(value);
  else if (key === "whatifpreference") env.whatIf = truthy(value);
  env.scopes[env.scopes.length - 1].set(key, value);
}

// Text inside a double-quoted string, with variables and $( ) filled in.
function interpolate(text: string, env: Env): string {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === "`") {
      const next = text[i + 1];
      out += next === "n" ? "\n" : next === "t" ? "\t" : next ?? "";
      i += 1;
    } else if (c === '"' && text[i + 1] === '"') {
      out += '"';
      i += 1;
    } else if (c === "$" && text[i + 1] === "(") {
      const found = balanced(text, i + 1);
      if (found) {
        out += str(evalExpr(found.inner, env));
        i = found.end - 1;
      } else out += c;
    } else if (c === "$" && text[i + 1] === "{") {
      const end = text.indexOf("}", i);
      out += end < 0 ? c : str(lookupVar(env, text.slice(i + 2, end)));
      if (end >= 0) i = end;
    } else if (c === "$") {
      const match = text.slice(i).match(/^\$((?:env:)?[A-Za-z_]\w*)((?:\.[A-Za-z_]\w*)*)/);
      if (!match) {
        out += c;
        continue;
      }
      let value = lookupVar(env, match[1]);
      for (const part of match[2].split(".").filter(Boolean)) value = prop(value, part);
      out += str(value);
      i += match[0].length - 1;
    } else out += c;
  }
  return out;
}

// Variables replaced in the text of a command before the normal engine runs it.
function fill(text: string, env: Env): string {
  let out = "";
  let braces = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'") {
      const end = skipQuoted(text, i);
      out += text.slice(i, end);
      i = end - 1;
    } else if (c === '"') {
      const end = skipQuoted(text, i);
      out += '"' + interpolate(text.slice(i + 1, end - 1), env).replace(/"/g, '""') + '"';
      i = end - 1;
    } else if (c === "{") {
      braces += 1;
      out += c;
    } else if (c === "}") {
      braces -= 1;
      out += c;
    } else if (c === "$" && braces === 0 && /^\$(\(|[A-Za-z_])/.test(text.slice(i))) {
      let value: V;
      let length: number;
      if (text[i + 1] === "(") {
        const found = balanced(text, i + 1);
        if (!found) {
          out += c;
          continue;
        }
        value = evalExpr(found.inner, env);
        length = found.end - i;
      } else {
        const match = text.slice(i).match(/^\$((?:env:)?[A-Za-z_]\w*)((?:\.[A-Za-z_]\w*)*)/);
        if (!match || /^(true|false|null|_|env:.*)$/i.test(match[1]) && !/^_$/.test(match[1])) {
          if (match && /^(true|false|null)$/i.test(match[1])) {
            out += match[0];
            i += match[0].length - 1;
            continue;
          }
          out += c;
          continue;
        }
        value = lookupVar(env, match[1]);
        for (const part of match[2].split(".").filter(Boolean)) value = prop(value, part);
        length = match[0].length;
      }
      i += length - 1;
      out += literal(value);
    } else out += c;
  }
  return out;
}

function literal(value: V): string {
  if (isSecure(value)) return `(ConvertTo-SecureString "${value.text}" -AsPlainText -Force)`;
  if (typeof value === "boolean") return value ? "$true" : "$false";
  if (value === null) return "$null";
  if (typeof value === "number") return String(value);
  const text = str(value);
  return /^[^\s"',;|&(){}]+$/.test(text) ? text : `"${text.replace(/"/g, '""')}"`;
}

const WHATIF_CAPABLE = /^(new|set|add|remove|rename|enable|disable|copy|move|clear|stop|start|restart|install|uninstall)-[a-z]+$|^(out-file)$/i;
const NOT_CHANGING = /^(set-location|set-variable|new-object|set-strictmode|add-type|set-executionpolicy)$/i;

// What PowerShell prints for -WhatIf, per cmdlet.
export function whatIfText(statement: string): string | null {
  const first = statement.trim().match(/^([A-Za-z]+-[A-Za-z]+)\s*([\s\S]*)$/);
  if (!first || !WHATIF_CAPABLE.test(first[1]) || NOT_CHANGING.test(first[1])) return null;
  const cmdlet = first[1];
  const args = first[2];
  const named = (...names: string[]) => {
    for (const name of names) {
      const hit = args.match(new RegExp(`-${name}(?:\\s+|:)(?:"([^"]*)"|'([^']*)'|([^\\s"']+))`, "i"));
      if (hit) return hit[1] ?? hit[2] ?? hit[3];
    }
    return undefined;
  };
  const lower = cmdlet.toLowerCase();
  const positional = args.replace(/-\w+(?::\$\w+)?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)|[^\s-][^\s]*))?/g, "").trim().split(/\s+/)[0]?.replace(/^["']|["']$/g, "");
  if (lower === "new-item") {
    const path = named("Path") ?? positional ?? "";
    const type = (named("ItemType", "Type") ?? "").toLowerCase();
    return `What if: Performing the operation "Create ${type.startsWith("d") ? "Directory" : "File"}" on target "Destination: ${path}".`;
  }
  if (lower === "add-content" || lower === "set-content" || lower === "out-file") {
    const path = named("Path", "FilePath", "LiteralPath") ?? positional ?? "";
    return `What if: Performing the operation "${lower === "add-content" ? "Add Content" : lower === "set-content" ? "Set Content" : "Output to File"}" on target "Path: ${path}".`;
  }
  const target = named("Name", "Path", "Identity", "Group", "User") ?? positional ?? "";
  return `What if: Performing the operation "${cmdlet}" on target "${target}".`;
}

const ERROR_LINE = /^([A-Za-z]+-[A-Za-z]+) : (.*)$/;

function errorOf(lines: string[]): string | null {
  const first = lines[0];
  if (!first) return null;
  const match = first.match(ERROR_LINE);
  if (match) return match[2];
  if (/ : The term '/.test(first)) return first.replace(/^.* : /, "");
  return null;
}

function errorActionOf(text: string, env: Env) {
  const match = text.match(/-(?:ErrorAction|EA)(?:\s+|:)(\w+)/i);
  return (match ? match[1] : env.errorAction).toLowerCase();
}

function rec(props: Record<string, V>): Rec {
  return { kind: "rec", props };
}

function exception(message: string): Rec {
  return rec({ Exception: rec({ Message: message }), Message: message, ToString: message });
}

// Runs one command line through the normal engine. Returns the output lines.
function runLine(text: string, env: Env, options: { quiet?: boolean } = {}): string[] {
  if (/\|\s*Out-Null\s*$/i.test(text)) return runLine(text.replace(/\|\s*Out-Null\s*$/i, "").trim(), env, { quiet: true });
  const ea = errorActionOf(text, env);
  const forced = /-WhatIf(?!:\s*\$false)/i.test(text) && !/-WhatIf:\$false/i.test(text);
  const off = /-WhatIf:\$false/i.test(text);
  const want = forced || (env.whatIf && !off);
  const clean = text.replace(/\s-WhatIf:\$(?:true|false)/gi, (hit) => (/true/i.test(hit) ? " -WhatIf" : ""));
  if (want) {
    const said = whatIfText(clean.replace(/\s-WhatIf\b/gi, "").replace(/\s-(?:ErrorAction|EA)(?:\s+|:)\w+/gi, ""));
    if (said) return [said];
  }
  const result = env.run(env.state, env.ctx, clean.replace(/\s-WhatIf\b/gi, ""));
  env.state = result.state;
  const message = errorOf(result.lines);
  if (message !== null) {
    env.errorCount += 1;
    if (ea === "stop") throw new Thrown(message);
    if (ea === "silentlycontinue" || ea === "ignore") return [];
  }
  return options.quiet ? [] : result.lines;
}

function callFunction(name: string, argText: string, env: Env): V {
  const fn = env.funcs.get(name.toLowerCase());
  if (!fn) return null;
  const tokens = splitArgs(argText);
  const local: Scope = new Map();
  const positional: string[] = [];
  const named = new Map<string, string | true>();
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const colon = token.match(/^-(\w+):([\s\S]+)$/);
    if (colon) {
      named.set(colon[1].toLowerCase(), colon[2]);
      continue;
    }
    const flag = token.match(/^-(\w+)$/);
    if (flag) {
      const def = fn.params.find((item) => eq(item.name, flag[1]));
      if (def?.isSwitch || i + 1 >= tokens.length || /^-\w+$/.test(tokens[i + 1])) named.set(flag[1].toLowerCase(), true);
      else {
        named.set(flag[1].toLowerCase(), tokens[i + 1]);
        i += 1;
      }
      continue;
    }
    positional.push(token);
  }
  let next = 0;
  env.scopes.push(local);
  try {
    for (const def of fn.params) {
      const key = def.name.toLowerCase();
      let given = named.get(key);
      if (given === undefined && !def.isSwitch && next < positional.length) given = positional[next++];
      if (given === true) local.set(key, true);
      else if (given !== undefined) local.set(key, evalExpr(given, env));
      else local.set(key, def.isSwitch ? false : def.fallback ? evalExpr(def.fallback, env) : null);
    }
    try {
      execute(fn.body, env);
    } catch (error) {
      if (error instanceof Returned) return error.value;
      throw error;
    }
    return null;
  } finally {
    env.scopes.pop();
  }
}

function splitArgs(text: string): string[] {
  const out: string[] = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"' || c === "'") {
      const end = skipQuoted(text, i);
      current += text.slice(i, end);
      i = end - 1;
      continue;
    }
    if ("([{".includes(c)) depth += 1;
    if (")]}".includes(c)) depth -= 1;
    if (/\s/.test(c) && depth === 0) {
      if (current) out.push(current);
      current = "";
      continue;
    }
    current += c;
  }
  if (current) out.push(current);
  return out;
}

// A command used where a value is wanted: `$x = Import-Csv ...`, `if (Get-LocalUser ...)`.
function commandValue(text: string, env: Env): V {
  const first = text.match(/^([A-Za-z]+-[A-Za-z]+|[\w-]+)\b\s*([\s\S]*)$/);
  if (!first) return null;
  const name = first[1];
  const rest = first[2];
  if (env.funcs.has(name.toLowerCase())) return callFunction(name, rest, env);
  const lower = name.toLowerCase();
  const filled = fill(rest, env);
  if (lower === "import-csv") {
    const path = (filled.match(/-(?:Path|LiteralPath)\s+(?:"([^"]*)"|'([^']*)'|(\S+))/i) ?? filled.match(/^\s*(?:"([^"]*)"|'([^']*)'|([^\s-]\S*))/)) as RegExpMatchArray | null;
    const target = path ? (path[1] ?? path[2] ?? path[3]) : "";
    if (!target) throw new Thrown("Cannot bind argument to parameter 'Path' because it is null.");
    const found = lookup(env.state.fs, normalizePath(target, env.ctx.cwd));
    if (!found.node || found.node.type !== "file") {
      const message = `Cannot find path '${normalizePath(target, env.ctx.cwd)}' because it does not exist.`;
      if (errorActionOf(rest, env) === "stop") throw new Thrown(message);
      env.out.push(`Import-Csv : ${message}`);
      return null;
    }
    return parseCsv(found.node.content ?? "");
  }
  if (lower === "convertto-securestring") {
    const hit = filled.match(/^\s*(?:"([^"]*)"|'([^']*)'|(\S+))/);
    return { kind: "secure", text: hit ? (hit[1] ?? hit[2] ?? hit[3]) : "" };
  }
  if (lower === "get-date") {
    const format = filled.match(/-Format\s+(?:"([^"]*)"|'([^']*)'|(\S+))/i);
    if (format) return formatDate(env.ctx.now, format[1] ?? format[2] ?? format[3]);
    return env.ctx.now;
  }
  if (lower === "test-path") {
    const hit = filled.match(/-(?:Path|LiteralPath)\s+(?:"([^"]*)"|'([^']*)'|(\S+))/i) ?? filled.match(/^\s*(?:"([^"]*)"|'([^']*)'|([^\s-]\S*))/);
    const target = hit ? (hit[1] ?? hit[2] ?? hit[3]) : "";
    return Boolean(target) && Boolean(lookup(env.state.fs, normalizePath(target, env.ctx.cwd)).node);
  }
  if (lower === "get-localuser" || lower === "get-localgroup") {
    const lines = runLine(`${name} ${filled}`, env, {});
    if (errorOf(lines) !== null) return null;
    const who = filled.match(/-Name\s+(?:"([^"]*)"|'([^']*)'|(\S+))/i) ?? filled.match(/^\s*(?:"([^"]*)"|'([^']*)'|([^\s-]\S*))/);
    return lines.length === 0 ? null : rec({ Name: who ? (who[1] ?? who[2] ?? who[3]) : "" });
  }
  const lines = runLine(`${name} ${filled}`.trim(), env, {});
  return lines.length === 0 ? null : lines.length === 1 ? lines[0] : lines;
}

function isCommandText(text: string, env: Env) {
  const word = text.match(/^([A-Za-z][\w]*(?:-[A-Za-z]\w*)+)\b/);
  if (word) return true;
  const single = text.match(/^([A-Za-z_]\w*)\b/);
  return Boolean(single && env.funcs.has(single[1].toLowerCase()));
}

// ---------------------------------------------------------------- expressions

type Tok = { k: "str" | "num" | "var" | "op" | "sub" | "paren" | "comma" | "id" | "dot"; v: string; raw?: string };

function lex(text: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = skipQuoted(text, i);
      toks.push({ k: "str", v: text.slice(i + 1, end - 1), raw: c });
      i = end;
      continue;
    }
    if (c === "$" && text[i + 1] === "(") {
      const found = balanced(text, i + 1);
      if (!found) break;
      toks.push({ k: "sub", v: found.inner });
      i = found.end;
      continue;
    }
    if (c === "@" && text[i + 1] === "(") {
      const found = balanced(text, i + 1);
      if (!found) break;
      toks.push({ k: "sub", v: found.inner, raw: "@" });
      i = found.end;
      continue;
    }
    if (c === "(") {
      const found = balanced(text, i);
      if (!found) break;
      toks.push({ k: "paren", v: found.inner });
      i = found.end;
      continue;
    }
    if (c === "$") {
      const match = text.slice(i).match(/^\$(\{[^}]*\}|(?:env:)?[A-Za-z_]\w*)/);
      if (match) {
        toks.push({ k: "var", v: match[1].replace(/^\{|\}$/g, "") });
        i += match[0].length;
        continue;
      }
    }
    if (/\d/.test(c)) {
      const match = text.slice(i).match(/^\d+(?:\.\d+)?/) as RegExpMatchArray;
      toks.push({ k: "num", v: match[0] });
      i += match[0].length;
      continue;
    }
    if (c === "-" && /[A-Za-z]/.test(text[i + 1] ?? "")) {
      const match = text.slice(i).match(/^-[A-Za-z]+/) as RegExpMatchArray;
      toks.push({ k: "op", v: match[0].toLowerCase() });
      i += match[0].length;
      continue;
    }
    if (c === ",") {
      toks.push({ k: "comma", v: "," });
      i += 1;
      continue;
    }
    if (c === ".") {
      const match = text.slice(i).match(/^\.([A-Za-z_]\w*)/);
      if (match) {
        toks.push({ k: "dot", v: match[1] });
        i += match[0].length;
        continue;
      }
    }
    if (c === "[") {
      const found = balanced(text, i);
      if (found) {
        toks.push({ k: "id", v: "[" + found.inner + "]" });
        i = found.end;
        continue;
      }
    }
    if (c === "=" && text[i + 1] === "=") {
      toks.push({ k: "op", v: "-eq" });
      i += 2;
      continue;
    }
    if (c === "!" || c === "+" || c === "-" || c === "*" || c === "/" || c === "%") {
      toks.push({ k: "op", v: c === "!" ? "-not" : c });
      i += 1;
      continue;
    }
    const word = text.slice(i).match(/^[A-Za-z_][\w-]*/);
    if (word) {
      toks.push({ k: "id", v: word[0] });
      i += word[0].length;
      continue;
    }
    i += 1;
  }
  return toks;
}

function methodCall(target: V, name: string, argText: string, env: Env): V {
  const args = splitTop(argText, ",").map((item) => item.trim()).filter(Boolean).map((item) => evalExpr(item, env));
  const lower = name.toLowerCase();
  if (target instanceof Date && lower === "tostring") return args.length ? formatDate(target, str(args[0])) : str(target);
  if (isRec(target) && lower === "tostring") return str(prop(target, "Message"));
  if (typeof target === "string") {
    const text = target;
    if (lower === "trim") return text.trim();
    if (lower === "tolower") return text.toLowerCase();
    if (lower === "toupper") return text.toUpperCase();
    if (lower === "tostring") return text;
    if (lower === "contains") return text.includes(str(args[0]));
    if (lower === "startswith") return text.toLowerCase().startsWith(str(args[0]).toLowerCase());
    if (lower === "endswith") return text.toLowerCase().endsWith(str(args[0]).toLowerCase());
    if (lower === "replace") return text.split(str(args[0])).join(str(args[1]));
    if (lower === "substring") return text.substr(Number(args[0]), args[1] === undefined ? undefined : Number(args[1]));
    if (lower === "split") return text.split(str(args[0]));
  }
  if (typeof target === "number" && lower === "tostring") return String(target);
  return null;
}

class ExprParser {
  i = 0;
  constructor(public toks: Tok[], public env: Env) {}

  peek() {
    return this.toks[this.i];
  }

  or(): V {
    let left = this.and();
    while (this.peek()?.k === "op" && this.peek().v === "-or") {
      this.i += 1;
      const right = this.and();
      left = truthy(left) || truthy(right);
    }
    return left;
  }

  and(): V {
    let left = this.not();
    while (this.peek()?.k === "op" && this.peek().v === "-and") {
      this.i += 1;
      const right = this.not();
      left = truthy(left) && truthy(right);
    }
    return left;
  }

  not(): V {
    if (this.peek()?.k === "op" && this.peek().v === "-not") {
      this.i += 1;
      return !truthy(this.not());
    }
    return this.compare();
  }

  compare(): V {
    const left = this.add();
    const tok = this.peek();
    if (tok?.k === "op" && /^-(c?eq|c?ne|like|notlike|match|notmatch|gt|lt|ge|le|contains|notcontains|in|notin|f|join|split|replace)$/.test(tok.v)) {
      this.i += 1;
      const right = this.add();
      const op = tok.v.slice(1).replace(/^c/, "");
      const a = str(left);
      const b = str(right);
      const regexOf = (pattern: string) => new RegExp("^" + pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
      if (Array.isArray(left) && /^(eq|ne)$/.test(op)) return op === "eq" ? left.some((item) => eq(str(item), b)) : left.filter((item) => !eq(str(item), b)).length > 0;
      switch (op) {
        case "eq":
          return typeof left === "number" || typeof right === "number" ? Number(left) === Number(right) : eq(a, b);
        case "ne":
          return typeof left === "number" || typeof right === "number" ? Number(left) !== Number(right) : !eq(a, b);
        case "like":
          return regexOf(b).test(a);
        case "notlike":
          return !regexOf(b).test(a);
        case "match":
          return new RegExp(b, "i").test(a);
        case "notmatch":
          return !new RegExp(b, "i").test(a);
        case "gt":
          return Number(left) > Number(right);
        case "lt":
          return Number(left) < Number(right);
        case "ge":
          return Number(left) >= Number(right);
        case "le":
          return Number(left) <= Number(right);
        case "contains":
          return Array.isArray(left) ? left.some((item) => eq(str(item), b)) : eq(a, b);
        case "notcontains":
          return Array.isArray(left) ? !left.some((item) => eq(str(item), b)) : !eq(a, b);
        case "in":
          return Array.isArray(right) ? right.some((item) => eq(str(item), a)) : eq(a, b);
        case "notin":
          return Array.isArray(right) ? !right.some((item) => eq(str(item), a)) : !eq(a, b);
        case "f": {
          const values = Array.isArray(right) ? right : [right];
          return a.replace(/\{(\d+)(?::([^}]*))?\}/g, (_, index: string, format?: string) => {
            const value = values[Number(index)] ?? null;
            return format && value instanceof Date ? formatDate(value, format) : str(value);
          });
        }
        case "join":
          return (Array.isArray(left) ? left : [left]).map(str).join(b);
        case "split":
          return a.split(b);
        case "replace":
          return a.replace(new RegExp(b, "gi"), "");
      }
    }
    return left;
  }

  add(): V {
    let left = this.list();
    while (this.peek()?.k === "op" && ["+", "-", "*", "/", "%"].includes(this.peek().v)) {
      const op = this.peek().v;
      this.i += 1;
      const right = this.list();
      if (op === "+") left = typeof left === "number" && typeof right === "number" ? left + right : Array.isArray(left) ? [...left, ...(Array.isArray(right) ? right : [right])] : str(left) + str(right);
      else if (op === "-") left = Number(left) - Number(right);
      else if (op === "*") left = Number(left) * Number(right);
      else if (op === "/") left = Number(left) / Number(right);
      else left = Number(left) % Number(right);
    }
    return left;
  }

  list(): V {
    const first = this.unary();
    if (this.peek()?.k !== "comma") return first;
    const items: V[] = [first];
    while (this.peek()?.k === "comma") {
      this.i += 1;
      items.push(this.unary());
    }
    return items;
  }

  unary(): V {
    const tok = this.peek();
    if (tok?.k === "op" && tok.v === "-") {
      this.i += 1;
      return -Number(this.unary());
    }
    if (tok?.k === "op" && tok.v === "-not") {
      this.i += 1;
      return !truthy(this.unary());
    }
    return this.postfix(this.primary());
  }

  primary(): V {
    const tok = this.toks[this.i];
    if (!tok) return null;
    this.i += 1;
    if (tok.k === "str") return tok.raw === '"' ? interpolate(tok.v, this.env) : tok.v.replace(/''/g, "'");
    if (tok.k === "num") return Number(tok.v);
    if (tok.k === "var") return lookupVar(this.env, tok.v);
    if (tok.k === "paren") return evalExpr(tok.v, this.env);
    if (tok.k === "sub") {
      const value = evalExpr(tok.v, this.env);
      return tok.raw === "@" ? (Array.isArray(value) ? value : value === null ? [] : [value]) : value;
    }
    if (tok.k === "id" && tok.v.startsWith("[")) return this.unary();
    return tok.v;
  }

  postfix(base: V): V {
    let value = base;
    for (;;) {
      const tok = this.peek();
      if (tok?.k !== "dot") return value;
      this.i += 1;
      const next = this.peek();
      if (next?.k === "paren") {
        this.i += 1;
        const name = tok.v;
        if (this.toks[this.i - 3]?.k === "var" && eq(this.toks[this.i - 3].v, "PSCmdlet") && eq(name, "ShouldProcess")) {
          value = this.shouldProcess(next.v);
        } else value = methodCall(value, name, next.v, this.env);
      } else value = prop(value, tok.v);
    }
  }

  shouldProcess(argText: string): V {
    const args = splitTop(argText, ",").map((item) => evalExpr(item.trim(), this.env));
    if (!this.env.shouldProcess || !this.env.whatIf) return true;
    const target = str(args[0] ?? "");
    const action = args[1] === undefined ? this.env.scriptPath.replace(/^.*\\/, "") : str(args[1]);
    this.env.out.push(`What if: Performing the operation "${action}" on target "${target}".`);
    return false;
  }
}

function evalExpr(text: string, env: Env): V {
  const body = text.trim();
  if (!body) return null;
  if (isCommandText(body, env) && !/^(?:-not\b)/i.test(body)) return commandValue(body, env);
  const parser = new ExprParser(lex(body), env);
  const value = parser.or();
  return value;
}

// ---------------------------------------------------------------- statements

function execute(nodes: Node[], env: Env) {
  for (const node of nodes) {
    env.budget -= 1;
    if (env.budget < 0) throw new Thrown("The script ran for too many steps and was stopped.");
    switch (node.t) {
      case "param":
        break;
      case "function":
        env.funcs.set(node.name.toLowerCase(), { params: node.params, body: node.body });
        break;
      case "assign": {
        const value = evalExpr(node.rhs, env);
        setVar(env, node.name, node.op === "+=" ? addTo(lookupVar(env, node.name), value) : value);
        break;
      }
      case "foreach": {
        const list = evalExpr(node.list, env);
        for (const item of Array.isArray(list) ? list : list === null ? [] : [list]) {
          setVar(env, node.v, item);
          execute(node.body, env);
        }
        break;
      }
      case "each": {
        const list = evalExpr(node.list, env);
        for (const item of Array.isArray(list) ? list : list === null ? [] : [list]) {
          setVar(env, "_", item);
          execute(node.body, env);
        }
        break;
      }
      case "if": {
        const hit = node.branches.find((branch) => truthy(evalExpr(branch.cond, env)));
        if (hit) execute(hit.body, env);
        else if (node.other) execute(node.other, env);
        break;
      }
      case "try": {
        try {
          execute(node.body, env);
        } catch (error) {
          if (!(error instanceof Thrown) || !node.caught) throw error;
          setVar(env, "_", exception(error.message));
          execute(node.caught, env);
        } finally {
          if (node.fin) execute(node.fin, env);
        }
        break;
      }
      case "throw": {
        const value = node.expr ? evalExpr(node.expr, env) : "ScriptHalted";
        throw new Thrown(str(value));
      }
      case "return":
        throw new Returned(node.expr ? evalExpr(node.expr, env) : null);
      case "cmd":
        statement(node.text, env);
        break;
    }
  }
}

function addTo(current: V, value: V): V {
  if (Array.isArray(current)) return [...current, ...(Array.isArray(value) ? value : [value])];
  if (typeof current === "number" && typeof value === "number") return current + value;
  return str(current) + str(value);
}

function statement(text: string, env: Env) {
  const word = text.match(/^([\w-]+)\s*([\s\S]*)$/);
  if (!word) {
    env.out.push(...runLine(fill(text, env), env));
    return;
  }
  const name = word[1];
  const rest = word[2];
  const lower = name.toLowerCase();
  if (env.funcs.has(lower)) {
    callFunction(name, rest, env);
    return;
  }
  if (lower === "write-host" || lower === "write-output") {
    const piece = rest.replace(/\s-(?:ForegroundColor|BackgroundColor|Separator)\s+\S+/gi, "").replace(/\s-NoNewline\b/gi, "").replace(/^\s*-(?:Object|InputObject)\s+/i, "");
    env.out.push(str(evalExpr(piece, env)));
    return;
  }
  if (lower === "write-warning") {
    env.out.push(`WARNING: ${str(evalExpr(rest.replace(/^\s*-Message\s+/i, ""), env))}`);
    return;
  }
  if (lower === "write-error") {
    const message = str(evalExpr(rest.replace(/^\s*-Message\s+/i, "").replace(/\s-(?:ErrorAction|EA)(?:\s+|:)\w+/i, ""), env));
    if (errorActionOf(rest, env) === "stop") throw new Thrown(message);
    env.errorCount += 1;
    if (!["silentlycontinue", "ignore"].includes(errorActionOf(rest, env))) env.out.push(`${env.scriptPath.replace(/^.*\\/, "")} : ${message}`);
    return;
  }
  if (lower === "write-verbose" || lower === "write-debug" || lower === "start-sleep") return;
  if (["import-csv", "get-date", "test-path", "convertto-securestring"].includes(lower) && /\|/.test(rest) === false) {
    const value = commandValue(text, env);
    if (typeof value === "string") env.out.push(value);
    else if (value instanceof Date) env.out.push(str(value));
    else if (typeof value === "boolean") env.out.push(str(value));
    return;
  }
  if (/^(&|\.)$/.test(lower)) return;
  env.out.push(...runLine(fill(text, env), env));
}

// ---------------------------------------------------------------- entry points

const SCRIPT = /^(?:&\s*|\.\s+)?(?:"([^"]+\.ps1)"|'([^']+\.ps1)'|(\S+\.ps1))(?:\s+([\s\S]*))?$/i;

export function isScriptStatement(statementText: string) {
  return SCRIPT.test(statementText.trim());
}

export function executionPolicy(state: MachineState) {
  return state.scripting?.policy ?? "RemoteSigned";
}

// Get-ExecutionPolicy and Set-ExecutionPolicy.
export function policyStep(state: MachineState, statementText: string): ScriptResult | null {
  if (!state.scripting) return null;
  const text = statementText.trim();
  if (/^get-executionpolicy\b/i.test(text)) {
    if (/-list\b/i.test(text)) {
      const policy = state.scripting.policy;
      const rows = [
        ["MachinePolicy", "Undefined"],
        ["UserPolicy", "Undefined"],
        ["Process", "Undefined"],
        ["CurrentUser", "Undefined"],
        ["LocalMachine", policy],
      ];
      return { state, lines: ["", "        Scope ExecutionPolicy", "        ----- ---------------", ...rows.map(([scope, value]) => `${scope.padStart(13)} ${value}`), ""] };
    }
    return { state, lines: [state.scripting.policy] };
  }
  const set = text.match(/^set-executionpolicy\b\s*([\s\S]*)$/i);
  if (!set) return null;
  const args = splitArgs(set[1]);
  const flags = args.filter((item) => /^-/.test(item)).map((item) => item.toLowerCase());
  const values = args.filter((item, index) => !/^-/.test(item) && !(index > 0 && /^-(scope)$/i.test(args[index - 1])));
  const named = args.findIndex((item) => /^-(executionpolicy|policy)$/i.test(item));
  const raw = named >= 0 ? args[named + 1] : values[0];
  if (!raw) return { state, lines: ["cmdlet Set-ExecutionPolicy at command pipeline position 1", "Supply values for the following parameters:", "ExecutionPolicy: "] };
  const wanted = POLICIES.find((item) => eq(item, raw.replace(/^["']|["']$/g, "")));
  if (!wanted) {
    return {
      state,
      lines: [
        `Set-ExecutionPolicy : Cannot validate argument on parameter 'ExecutionPolicy'. The argument "${raw}" does not belong to the set "${POLICIES.join(",")}" specified by the ValidateSet attribute. Supply an argument that is in the set and then try the command again.`,
      ],
    };
  }
  const scopeAt = args.findIndex((item) => /^-scope$/i.test(item));
  const scope = scopeAt >= 0 ? (args[scopeAt + 1] ?? "").toLowerCase() : "localmachine";
  if (scope !== "localmachine" && scope !== "currentuser" && scope !== "process") {
    return { state, lines: [`Set-ExecutionPolicy : Cannot validate argument on parameter 'Scope'. The argument "${args[scopeAt + 1]}" does not belong to the set "CurrentUser,LocalMachine,MachinePolicy,Process,UserPolicy" specified by the ValidateSet attribute.`] };
  }
  const next = structuredClone(state);
  // Only the LocalMachine scope is modeled; a narrower scope is accepted but is not what script runs read.
  if (scope === "localmachine") next.scripting = { ...(next.scripting as NonNullable<MachineState["scripting"]>), policy: wanted };
  if (flags.includes("-force") || flags.includes("-confirm:$false")) return { state: next, lines: [] };
  return {
    state,
    lines: [
      "",
      "Execution Policy Change",
      "The execution policy helps protect you from scripts that you do not trust. Changing the execution policy might expose",
      "you to the security risks described in the about_Execution_Policies help topic. Do you want to change the execution policy?",
      "[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is \"N\"): ",
    ],
    confirm: { prompt: "Execution Policy Change", action: { type: "replace", state: next } },
  };
}

function bindScriptArgs(parsed: Parsed, argText: string, env: Env): string | null {
  const params = parsed.nodes.find((node) => node.t === "param");
  const defs = params && params.t === "param" ? params.params : [];
  const tokens = splitArgs(argText);
  const local = env.scopes[env.scopes.length - 1];
  const given = new Map<string, V>();
  const positional: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const colon = token.match(/^-(\w+):([\s\S]+)$/);
    const flag = token.match(/^-(\w+)$/);
    if (colon) {
      if (eq(colon[1], "WhatIf")) env.whatIf = truthy(evalExpr(colon[2], env));
      else given.set(colon[1].toLowerCase(), evalExpr(colon[2], env));
    } else if (flag) {
      if (eq(flag[1], "WhatIf")) {
        if (!parsed.supportsShouldProcess) return "A parameter cannot be found that matches parameter name 'WhatIf'.";
        env.whatIf = true;
        continue;
      }
      if (/^(Verbose|Debug|ErrorAction|EA|Confirm)$/i.test(flag[1])) {
        if (/^(ErrorAction|EA)$/i.test(flag[1])) {
          env.errorAction = tokens[i + 1] ?? "Continue";
          i += 1;
        }
        continue;
      }
      const def = defs.find((item) => eq(item.name, flag[1]));
      if (!def) return `A parameter cannot be found that matches parameter name '${flag[1]}'.`;
      if (def.isSwitch || i + 1 >= tokens.length) given.set(def.name.toLowerCase(), true);
      else {
        given.set(def.name.toLowerCase(), evalExpr(tokens[i + 1], env));
        i += 1;
      }
    } else positional.push(token);
  }
  let next = 0;
  for (const def of defs) {
    const key = def.name.toLowerCase();
    if (given.has(key)) local.set(key, given.get(key) as V);
    else if (!def.isSwitch && next < positional.length) local.set(key, evalExpr(positional[next++], env));
    else local.set(key, def.isSwitch ? false : def.fallback ? evalExpr(def.fallback, env) : null);
  }
  if (next < positional.length) return `A positional parameter cannot be found that accepts argument '${positional[next]}'.`;
  return null;
}

function parserErrorLines(path: string, message: string, id: string) {
  return [
    `At ${path}:1 char:1`,
    message,
    "    + CategoryInfo          : ParserError: (:) [], ParseException",
    `    + FullyQualifiedErrorId : ${id}`,
  ];
}

export function scriptStep(state: MachineState, ctx: ShellContext, statementText: string, run: Runner): ScriptResult | null {
  if (!state.scripting) return null;
  const match = statementText.trim().match(SCRIPT);
  if (!match) return null;
  const target = match[1] ?? match[2] ?? match[3];
  const absolute = normalizePath(target, ctx.cwd);
  const found = lookup(state.fs, absolute);
  if (!found.node || found.node.type !== "file") return null;
  const path = absolute;
  const policy = state.scripting.policy;
  const shown = statementText.trim();
  if (eq(policy, "Restricted") || eq(policy, "Default") || eq(policy, "Undefined")) {
    return {
      state,
      lines: [
        `${shown.split(/\s+/)[0]} : File ${path} cannot be loaded because running scripts is disabled on this system. For more information, see about_Execution_Policies at https:/go.microsoft.com/fwlink/?LinkID=135170.`,
        "At line:1 char:1",
        `+ ${shown.split(/\s+/)[0]}`,
        `+ ${"~".repeat(Math.max(1, shown.split(/\s+/)[0].length))}`,
        "    + CategoryInfo          : SecurityError: (:) [], PSSecurityException",
        "    + FullyQualifiedErrorId : UnauthorizedAccess",
      ],
    };
  }
  if (eq(policy, "AllSigned")) {
    return {
      state,
      lines: [
        `${shown.split(/\s+/)[0]} : File ${path} cannot be loaded. The file ${path} is not digitally signed. You cannot run this script on the current system. For more information about running scripts and setting execution policy, see about_Execution_Policies at https:/go.microsoft.com/fwlink/?LinkID=135170.`,
        "    + CategoryInfo          : SecurityError: (:) [], PSSecurityException",
        "    + FullyQualifiedErrorId : UnauthorizedAccess",
      ],
    };
  }
  const source = found.node.content ?? "";
  const broken = syntaxError(source);
  if (broken) {
    return { state, lines: [`At ${path}:${source.split(/\n/).length} char:1`, broken, "    + CategoryInfo          : ParserError: (:) [], ParseException", "    + FullyQualifiedErrorId : " + (broken.startsWith("Missing closing '}'") ? "MissingEndCurlyBrace" : "UnexpectedToken")] };
  }
  let parsed: Parsed;
  try {
    parsed = parseScript(source);
  } catch {
    return { state, lines: parserErrorLines(path, "The script has a statement block the parser could not read.", "ParseException") };
  }
  const env: Env = {
    state,
    ctx,
    run,
    scopes: [new Map(), new Map()],
    funcs: new Map(),
    out: [],
    whatIf: false,
    shouldProcess: parsed.supportsShouldProcess,
    errorAction: "Continue",
    scriptPath: path,
    budget: 20000,
    errorCount: 0,
  };
  const bad = bindScriptArgs(parsed, match[4] ?? "", env);
  if (bad) {
    const name = shown.split(/\s+/)[0];
    return {
      state,
      lines: [`${name} : ${bad}`, "At line:1 char:1", `+ ${shown}`, `+ ${"~".repeat(Math.max(1, shown.length))}`, `    + CategoryInfo          : InvalidArgument: (:) [${path.replace(/^.*\\/, "")}], ParameterBindingException`, "    + FullyQualifiedErrorId : NamedParameterNotFound,New-Hire.ps1".replace("New-Hire.ps1", path.replace(/^.*\\/, ""))],
    };
  }
  const ranWhatIf = env.whatIf;
  try {
    execute(parsed.nodes, env);
  } catch (error) {
    if (error instanceof Thrown) {
      env.out.push(error.message, `At ${path}:1 char:1`, "    + CategoryInfo          : OperationStopped: (:) [], RuntimeException", "    + FullyQualifiedErrorId : " + error.message);
    } else if (!(error instanceof Returned)) throw error;
  }
  const next = structuredClone(env.state);
  const record = next.scripting as NonNullable<MachineState["scripting"]>;
  record.runs += 1;
  if (ranWhatIf) record.whatIfRuns += 1;
  return { state: next, lines: env.out };
}

