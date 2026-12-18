/**
 * The sudo policy: /etc/sudoers and the drop-in files in /etc/sudoers.d, as the Linux lessons teach them
 * (rules, aliases, tags, last match wins), and the sudo log lines written to /var/log/auth.log.
 * Everything is plain text in the simulated file system, so a learner reads what the engine reads.
 */
import { groupsOf, readDb } from "./accounts";
import { CLOCK, lookup } from "./fs";
import type { MachineState } from "./types";

export const SUDOERS = "/etc/sudoers";
export const SUDOERS_DIR = "/etc/sudoers.d";
export const AUTH_LOG = "/var/log/auth.log";

export const DEFAULT_SUDOERS = `#
# This file MUST be edited with the 'visudo' command as root.
#
# Please consider adding local content in /etc/sudoers.d/ instead of
# directly modifying this file.
#
# See the man page for details on how to write a sudoers file.
#
Defaults\tenv_reset
Defaults\tmail_badpass
Defaults\tsecure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin"
Defaults\tuse_pty

# This preserves proxy settings from user environments of root
# equivalent users (group sudo)
#Defaults:%sudo env_keep += "http_proxy https_proxy ftp_proxy all_proxy no_proxy"

# This allows running arbitrary commands, but so does ALL, and it means
# different sudoers have their login time, not the session time, shown...
# User privilege specification
root\tALL=(ALL:ALL) ALL

# Members of the admin group may gain root privileges
%admin ALL=(ALL) ALL

# Allow members of group sudo to execute any command
%sudo\tALL=(ALL:ALL) ALL

# See sudoers(5) for more information on "@include" directives:

@includedir /etc/sudoers.d
`;

export const SUDOERS_README = `#
# As of Debian version 1.7.2p1-1, the default /etc/sudoers file created on
# installation of the package now includes the directive:
#
# \t@includedir /etc/sudoers.d
#
# This will cause sudo to read and parse any files in the /etc/sudoers.d
# directory that do not end in '~' or contain a '.' character.
#
# Note that there must be at least one file in the sudoers.d directory (this
# one will do), and that the files in it must be mode 0440 and owned by root.
#
# Edit the files in /etc/sudoers.d with the 'visudo -f' command.
`;

export type RunAs = { users: string[]; groups: string[] };
export type Entry = { runas: RunAs; tags: string[]; command: string; negated: boolean; display: string };
export type Rule = { file: string; line: number; who: string[]; host: string; entries: Entry[] };
export type Parsed = { rules: Rule[]; aliases: Record<string, Record<string, string[]>>; errors: SyntaxProblem[]; files: string[] };
export type SyntaxProblem = { file: string; line: number; message: string };

const ALIAS_KINDS = ["User_Alias", "Runas_Alias", "Host_Alias", "Cmnd_Alias"] as const;
const KNOWN_TAGS = ["PASSWD", "NOPASSWD", "EXEC", "NOEXEC", "SETENV", "NOSETENV", "LOG_INPUT", "NOLOG_INPUT", "LOG_OUTPUT", "NOLOG_OUTPUT", "MAIL", "NOMAIL", "FOLLOW", "NOFOLLOW", "INTERCEPT", "NOINTERCEPT"];

const contentOf = (state: MachineState, path: string) => {
  const found = lookup(state, path);
  return found?.node.type === "file" ? found.node.content : null;
};

/** Joins lines ending in a backslash and drops comments. Each logical line keeps the number of its first line. */
function logicalLines(text: string) {
  const rows = text.split("\n");
  const out: { line: number; text: string }[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    let current = rows[i];
    const line = i + 1;
    while (current.endsWith("\\") && i + 1 < rows.length) {
      current = `${current.slice(0, -1)} ${rows[i + 1].trim()}`;
      i += 1;
    }
    out.push({ line, text: current });
  }
  return out;
}

/** Splits on commas that are not escaped with a backslash. */
function splitList(text: string) {
  const parts: string[] = [];
  let current = "";
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\\" && i + 1 < text.length) {
      current += text[i] + text[i + 1];
      i += 1;
    } else if (text[i] === ",") {
      parts.push(current.trim());
      current = "";
    } else current += text[i];
  }
  parts.push(current.trim());
  return parts;
}

const unescape = (text: string) => text.replace(/\\(.)/g, "$1");

/** The names in /etc/sudoers.d that sudo reads: no dot, no trailing tilde. */
export function dropIns(state: MachineState) {
  return Object.keys(state.nodes)
    .filter((path) => path.startsWith(`${SUDOERS_DIR}/`) && !path.slice(SUDOERS_DIR.length + 1).includes("/"))
    .filter((path) => state.nodes[path].type === "file")
    .map((path) => path.slice(SUDOERS_DIR.length + 1))
    .filter((name) => !name.includes(".") && !name.endsWith("~"))
    .sort()
    .map((name) => `${SUDOERS_DIR}/${name}`);
}

/** Parses one file's text into `into`. Problems are collected, not thrown. */
function parseText(text: string, file: string, into: Parsed, includes: string[]) {
  const problem = (line: number, message: string) => into.errors.push({ file, line, message });
  for (const { line, text: raw } of logicalLines(text)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (/^#\s*include(dir)?\b/.test(trimmed) || trimmed.startsWith("@include")) {
      const target = trimmed.split(/\s+/)[1];
      if (target) includes.push(target);
      continue;
    }
    if (trimmed.startsWith("#")) continue;
    const bare = trimmed.replace(/\s+#.*$/, "");
    if (/^Defaults\b/.test(bare)) continue;
    const alias = ALIAS_KINDS.find((kind) => bare.startsWith(`${kind} `) || bare.startsWith(`${kind}\t`));
    if (alias) {
      for (const group of bare.slice(alias.length).split(/\s*:\s*(?=[A-Z][A-Z0-9_]*\s*=)/)) {
        const eq = group.indexOf("=");
        const name = group.slice(0, eq).trim();
        if (eq === -1 || !/^[A-Z][A-Z0-9_]*$/.test(name)) {
          problem(line, "syntax error");
          continue;
        }
        const items = splitList(group.slice(eq + 1)).filter(Boolean);
        if (!items.length) problem(line, "syntax error");
        (into.aliases[alias] ??= {})[name] = items;
      }
      continue;
    }
    parseRule(bare, line, file, into, problem);
  }
}

function parseRule(text: string, line: number, file: string, into: Parsed, problem: (line: number, message: string) => void) {
  const eq = text.indexOf("=");
  if (eq === -1) return void problem(line, "syntax error");
  const left = text.slice(0, eq).trim().split(/\s+/);
  if (left.length < 2) return void problem(line, "syntax error");
  const host = left[left.length - 1];
  const who = splitList(left.slice(0, -1).join(" ")).filter(Boolean);
  if (!who.length || who.some((name) => !/^(%?[A-Za-z_][\w.-]*|%?:?[A-Za-z_][\w.-]*|#\d+|%#\d+|!?[A-Z][A-Z0-9_]*)$/.test(name))) return void problem(line, "syntax error");
  const entries: Entry[] = [];
  let runas: RunAs = { users: ["root"], groups: [] };
  let tags: string[] = [];
  for (let piece of splitList(text.slice(eq + 1))) {
    if (!piece) return void problem(line, "syntax error");
    const paren = /^\(([^)]*)\)\s*/.exec(piece);
    if (paren) {
      const [users, groups] = paren[1].split(":");
      runas = { users: splitList(users ?? "").filter(Boolean), groups: splitList(groups ?? "").filter(Boolean) };
      if (!runas.users.length && !runas.groups.length) return void problem(line, "syntax error");
      piece = piece.slice(paren[0].length);
      tags = [];
    }
    for (;;) {
      const tag = /^([A-Z_]+):\s*/.exec(piece);
      if (!tag) break;
      if (!KNOWN_TAGS.includes(tag[1])) return void problem(line, "syntax error");
      tags = [...tags.filter((t) => !t.startsWith("NO") || t.slice(2) !== tag[1]), tag[1]];
      piece = piece.slice(tag[0].length);
    }
    const negated = piece.startsWith("!");
    const command = (negated ? piece.slice(1) : piece).trim();
    const first = command.split(/\s+/)[0] ?? "";
    const valid = first === "ALL" || first === "sudoedit" || first.startsWith("/") || /^[A-Z][A-Z0-9_]*$/.test(first);
    if (!command || !valid) return void problem(line, "syntax error");
    entries.push({ runas, tags: [...tags], command, negated, display: command });
  }
  into.rules.push({ file, line, who, host, entries });
}

/** Reads /etc/sudoers and every drop-in file, in order. */
export function parseSudoers(state: MachineState): Parsed {
  const into: Parsed = { rules: [], aliases: {}, errors: [], files: [] };
  const main = contentOf(state, SUDOERS);
  if (main === null) return into;
  const includes: string[] = [];
  into.files.push(SUDOERS);
  parseText(main, SUDOERS, into, includes);
  const dirs = includes.filter((path) => state.nodes[path]?.type === "dir");
  for (const dir of dirs) {
    const files = dir === SUDOERS_DIR ? dropIns(state) : [];
    for (const file of files) {
      const text = contentOf(state, file);
      if (text === null) continue;
      into.files.push(file);
      parseText(text, file, into, []);
    }
  }
  return into;
}

/** Problems in one file's own text: syntax, and aliases used but never defined (as visudo -f checks). */
export function checkText(text: string, file: string): SyntaxProblem[] {
  const into: Parsed = { rules: [], aliases: {}, errors: [], files: [file] };
  parseText(text, file, into, []);
  if (!into.errors.length) {
    for (const rule of into.rules) {
      for (const entry of rule.entries) {
        const first = entry.command.split(/\s+/)[0];
        if (/^[A-Z][A-Z0-9_]*$/.test(first) && first !== "ALL" && !into.aliases.Cmnd_Alias?.[first]) {
          into.errors.push({ file, line: rule.line, message: `Alias "${first}" referenced but not defined` });
        }
      }
    }
  }
  return into.errors;
}

// ---- matching -------------------------------------------------------------------------------

function matchesName(parsed: Parsed, kind: "User_Alias" | "Runas_Alias" | "Host_Alias", item: string, test: (name: string) => boolean): boolean {
  const negate = item.startsWith("!");
  const name = negate ? item.slice(1) : item;
  let hit: boolean;
  if (name === "ALL") hit = true;
  else if (/^[A-Z][A-Z0-9_]*$/.test(name) && parsed.aliases[kind]?.[name]) hit = parsed.aliases[kind][name].some((sub) => matchesName(parsed, kind, sub, test));
  else hit = test(name);
  return negate ? !hit : hit;
}

function userMatches(state: MachineState, parsed: Parsed, who: string, user: string, groups: string[]) {
  return matchesName(parsed, "User_Alias", who, (name) => {
    if (name.startsWith("%#")) return false;
    if (name.startsWith("%")) return groups.includes(name.slice(1));
    if (name.startsWith("#")) {
      const account = readDb(state).passwd.find((u) => u.name === user);
      return !!account && `#${account.uid}` === name;
    }
    return name === user;
  });
}

function runasMatches(parsed: Parsed, runas: RunAs, target: string) {
  return runas.users.some((item) => matchesName(parsed, "Runas_Alias", item, (name) => name === target));
}

const wildcard = (pattern: string) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);

/** Whether one command specification allows this exact command line (full path first, then arguments). */
function commandMatches(spec: string, line: string): boolean {
  const text = unescape(spec.trim());
  if (text === "ALL") return true;
  const [specPath, ...specArgs] = text.split(/\s+/);
  const [path, ...args] = line.split(/\s+/);
  if (!wildcard(specPath).test(path)) return false;
  if (!specArgs.length) return true;
  if (specArgs.length === 1 && specArgs[0] === '""') return args.length === 0;
  return wildcard(specArgs.join(" ")).test(args.join(" "));
}

function expandCommand(parsed: Parsed, entry: Entry): { spec: string; negated: boolean }[] {
  const walk = (command: string, negated: boolean, depth: number): { spec: string; negated: boolean }[] => {
    const first = command.split(/\s+/)[0];
    const list = first !== "ALL" && depth < 8 && /^[A-Z][A-Z0-9_]*$/.test(first) ? parsed.aliases.Cmnd_Alias?.[first] : undefined;
    if (!list) return [{ spec: command, negated }];
    return list.flatMap((item) => (item.startsWith("!") ? walk(item.slice(1).trim(), !negated, depth + 1) : walk(item, negated, depth + 1)));
  };
  return walk(entry.command, entry.negated, 0);
}

export type Decision = { allowed: boolean; listed: boolean; tags: string[] };

/** The sudoers verdict for `user` running `commandLine` (full path first) as `target`. The last matching rule wins. */
export function decide(state: MachineState, parsed: Parsed, user: string, target: string, commandLine: string): Decision {
  const db = readDb(state);
  const account = db.passwd.find((u) => u.name === user);
  const groups = account ? groupsOf(db, account).map((g) => g.name) : [];
  let decision: Decision = { allowed: false, listed: false, tags: [] };
  for (const rule of parsed.rules) {
    if (!rule.who.some((who) => userMatches(state, parsed, who, user, groups))) continue;
    if (!matchesName(parsed, "Host_Alias", rule.host, (name) => name === state.hostname)) continue;
    for (const entry of rule.entries) {
      if (!runasMatches(parsed, entry.runas, target)) continue;
      for (const { spec, negated } of expandCommand(parsed, entry)) {
        if (commandMatches(spec, commandLine)) decision = { allowed: !negated, listed: true, tags: entry.tags };
      }
    }
  }
  return decision;
}

/** Whether the user has any sudo rule at all (so `sudo -l` has something to list). */
export function rulesFor(state: MachineState, parsed: Parsed, user: string): { rule: Rule; entries: Entry[] }[] {
  const db = readDb(state);
  const account = db.passwd.find((u) => u.name === user);
  const groups = account ? groupsOf(db, account).map((g) => g.name) : [];
  const out: { rule: Rule; entries: Entry[] }[] = [];
  for (const rule of parsed.rules) {
    if (!rule.who.some((who) => userMatches(state, parsed, who, user, groups))) continue;
    if (!matchesName(parsed, "Host_Alias", rule.host, (name) => name === state.hostname)) continue;
    out.push({ rule, entries: rule.entries });
  }
  return out;
}

const runasText = (runas: RunAs) => (runas.groups.length ? `${runas.users.join(", ")} : ${runas.groups.join(", ")}` : runas.users.join(", "));

/** The listing `sudo -l` prints for a user. */
export function listing(state: MachineState, user: string): string {
  const parsed = parseSudoers(state);
  const mine = rulesFor(state, parsed, user);
  const defaults = 'env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin\\:/snap/bin, use_pty';
  if (!mine.length) return `User ${user} is not allowed to run sudo on ${state.hostname}.\n`;
  const lines: string[] = [];
  for (const { entries } of mine) {
    let last = "";
    let group: string[] = [];
    const flush = () => {
      if (group.length) lines.push(`    ${last}${group.join(", ")}`);
      group = [];
    };
    for (const entry of entries) {
      const head = `(${runasText(entry.runas)}) ${entry.tags.length ? `${entry.tags.join(": ")}: ` : ""}`;
      if (head !== last) flush();
      last = head;
      const expanded = expandCommand(parsed, entry).map((c) => (c.negated ? `!${c.spec}` : c.spec));
      group.push(...expanded);
    }
    flush();
  }
  return `Matching Defaults entries for ${user} on ${state.hostname}:\n    ${defaults}\n\nUser ${user} may run the following commands on ${state.hostname}:\n${lines.join("\n")}\n`;
}

// ---- the log --------------------------------------------------------------------------------

/** Appends lines to /var/log/auth.log, in the rsyslog format of Ubuntu 24.04. Only the system writes here. */
export function logAuth(state: MachineState, program: string, message: string) {
  const node = state.nodes[AUTH_LOG];
  if (!node || node.type !== "file") return;
  const count = node.content ? node.content.split("\n").length - 1 : 0;
  const at = new Date(CLOCK.getTime() + count * 4_000);
  const stamp = `${at.toISOString().slice(0, 19)}.${String(120000 + count * 731).padStart(6, "0").slice(0, 6)}+00:00`;
  node.content += `${stamp} ${state.hostname} ${program}: ${message}\n`;
  node.mtime = at.toISOString();
}

/** One sudo log line for a command. `status` is the part before the first semicolon. */
export function logSudo(state: MachineState, caller: string, status: string, target: string, commandLine: string) {
  const where = `TTY=pts/0 ; PWD=${state.cwd} ; USER=${target} ; COMMAND=${commandLine}`;
  const head = status ? `${caller} : ${status} ; ` : `${caller} : `;
  logAuth(state, "sudo", `    ${head}${where}`);
}
