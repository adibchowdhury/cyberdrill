import type { Result } from "./commands";
import { badFlag, fail, ok, parse, writeFile } from "./commands";
import { blockedAt, lookup, permits, resolve } from "./fs";
import type { MachineState } from "./types";

/** wc, grep, cut, sort, uniq and tee: the text filters, written to print what GNU coreutils and GNU grep print. */

const TRY = (cmd: string) => `Try '${cmd} --help' for more information.\n`;
const lines = (text: string) => (text === "" ? [] : text.replace(/\n$/, "").split("\n"));
const joinLines = (rows: string[]) => (rows.length ? `${rows.join("\n")}\n` : "");

type Input = { name: string; text: string };

/** The text of each file operand, or of stdin (named "-") when there are none. Missing files are reported and skipped. */
export function inputs(state: MachineState, cmd: string, operands: string[], stdin: string | null, recursive = false): { items: Input[]; err: string } {
  if (!operands.length) return { items: [{ name: "-", text: stdin ?? "" }], err: "" };
  const items: Input[] = [];
  let err = "";
  for (const name of operands) {
    if (name === "-") {
      items.push({ name: "-", text: stdin ?? "" });
      continue;
    }
    const found = lookup(state, resolve(state, name));
    if (found && (blockedAt(state, found.path) || (found.node.type === "file" && !permits(state, found.node, 4)))) err += `${cmd}: ${name}: Permission denied\n`;
    else if (!found) err += `${cmd}: ${name}: No such file or directory\n`;
    else if (found.node.type === "dir" && recursive) {
      // grep -r: every regular file below the folder, in name order, named as the learner wrote the folder.
      const base = found.path === "/" ? "" : found.path;
      const shown = name.endsWith("/") ? name.slice(0, -1) : name;
      for (const path of Object.keys(state.nodes).filter((p) => p.startsWith(`${base}/`)).sort()) {
        const node = state.nodes[path];
        if (node.type !== "file") continue;
        if (blockedAt(state, path) || !permits(state, node, 4)) err += `${cmd}: ${shown}${path.slice(base.length)}: Permission denied\n`;
        else items.push({ name: `${shown}${path.slice(base.length)}`, text: node.content });
      }
    } else if (found.node.type === "dir") err += `${cmd}: ${name}: Is a directory\n`;
    else if (found.node.type === "file") items.push({ name, text: found.node.content });
  }
  return { items, err };
}

// ---- wc ----------------------------------------------------------------------------------------

export function wc(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("wc", flags, ["l", "w", "c", "m", "lines", "words", "bytes", "chars"]);
  if (bad) return bad;
  const { items, err } = inputs(state, "wc", operands, stdin);
  const encoder = new TextEncoder();
  const want = {
    l: flags.has("l") || flags.has("lines"),
    w: flags.has("w") || flags.has("words"),
    m: flags.has("m") || flags.has("chars"),
    c: flags.has("c") || flags.has("bytes"),
  };
  if (!want.l && !want.w && !want.m && !want.c) Object.assign(want, { l: true, w: true, c: true });
  const rows = items.map((item) => ({
    name: item.name,
    counts: [
      want.l ? item.text.split("\n").length - 1 : null,
      want.w ? item.text.split(/\s+/).filter(Boolean).length : null,
      want.m ? [...item.text].length : null,
      want.c ? encoder.encode(item.text).length : null,
    ].filter((n): n is number => n !== null),
  }));
  if (items.length > 1) rows.push({ name: "total", counts: rows[0].counts.map((_, i) => rows.reduce((sum, row) => sum + row.counts[i], 0)) });
  // GNU wc pads every number to one width: 1 for a single number, 7 for standard input, otherwise the digits of the total size in bytes.
  const single = rows[0]?.counts.length === 1 && items.length <= 1;
  const fromStdin = operands.length === 0 || operands.every((name) => name === "-");
  const width = single ? 1 : fromStdin ? 7 : Math.max(1, String(items.reduce((sum, item) => sum + encoder.encode(item.text).length, 0)).length);
  const out = rows.map((row) => `${row.counts.map((n) => String(n).padStart(width)).join(" ")}${row.name === "-" && fromStdin ? "" : ` ${row.name}`}\n`).join("");
  return { out, err, code: err ? 1 : 0 };
}

// ---- grep --------------------------------------------------------------------------------------

/** Turns a basic regular expression (grep's default) into a JavaScript one: \| \+ \? \( \) \{ \} are the operators. */
function basicToJs(pattern: string) {
  let out = "";
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === "\\" && i + 1 < pattern.length) {
      const next = pattern[++i];
      out += "|+?(){}".includes(next) ? next : `\\${next}`;
    } else if ("|+?(){}".includes(ch)) out += `\\${ch}`;
    else out += ch;
  }
  return out;
}

/** The value of a number with a size suffix such as 4.0K or 2.4G, for sort -h. Text that does not start with a number counts as 0. */
function humanNumber(text: string) {
  const found = /^\s*([-+]?\d+(?:\.\d+)?)([KMGTPEZY]?)/i.exec(text);
  if (!found) return 0;
  const power = "KMGTPEZY".indexOf(found[2].toUpperCase()) + 1;
  return Number(found[1]) * 1024 ** power;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function grep(state: MachineState, args: string[], stdin: string | null, program = "grep"): Result {
  const { flags, values, operands } = parse(args, "e");
  const bad = badFlag("grep", flags, ["i", "v", "c", "n", "E", "F", "G", "w", "x", "h", "H", "r", "q", "s", "l", "o", "color", "colour", "ignore-case", "invert-match", "count", "line-number", "extended-regexp", "fixed-strings", "word-regexp", "line-regexp", "no-filename", "with-filename", "quiet", "silent", "files-with-matches"]);
  if (bad) return bad;
  const has = (...names: string[]) => names.some((name) => flags.has(name));
  const patternText = values.e ?? operands.shift();
  if (patternText === undefined) return fail(`Usage: grep [OPTION]... PATTERNS [FILE]...\n${TRY("grep")}`, 2);
  const fixed = has("F") || program === "fgrep";
  const extended = has("E") || program === "egrep";
  let source = fixed ? escapeRegExp(patternText) : extended ? patternText : basicToJs(patternText);
  if (has("x", "line-regexp")) source = `^(?:${source})$`;
  else if (has("w", "word-regexp")) source = `(?<![A-Za-z0-9_])(?:${source})(?![A-Za-z0-9_])`;
  let regex: RegExp;
  try {
    regex = new RegExp(source, has("i", "ignore-case") ? "i" : "");
  } catch {
    return fail(`grep: ${extended ? "Unmatched ( or \\(" : "Invalid regular expression"}\n`, 2);
  }
  const invert = has("v", "invert-match");
  const quiet = has("q", "quiet", "silent");
  const recursive = has("r") && operands.length > 0;
  const { items, err } = inputs(state, "grep", operands, stdin, recursive);
  const many = operands.length > 1 || recursive;
  const withName = has("H", "with-filename") || (many && !has("h", "no-filename"));
  let out = "";
  let matched = false;
  for (const item of items) {
    const rows = lines(item.text);
    const hits: string[] = [];
    const onlyMatching = has("o") && !invert;
    const each = new RegExp(regex.source, regex.flags + "g");
    rows.forEach((row, index) => {
      const prefix = `${withName ? `${item.name === "-" ? "(standard input)" : item.name}:` : ""}${has("n", "line-number") ? `${index + 1}:` : ""}`;
      if (onlyMatching && regex.test(row)) {
        for (const found of row.matchAll(each)) if (found[0] !== "") hits.push(`${prefix}${found[0]}`);
      } else if (!onlyMatching && regex.test(row) !== invert) hits.push(`${withName ? `${item.name === "-" ? "(standard input)" : item.name}:` : ""}${has("n", "line-number") ? `${index + 1}:` : ""}${row}`);
    });
    if (hits.length) matched = true;
    if (quiet) continue;
    if (has("c", "count")) out += `${withName ? `${item.name === "-" ? "(standard input)" : item.name}:` : ""}${hits.length}\n`;
    else if (has("l", "files-with-matches")) out += hits.length ? `${item.name === "-" ? "(standard input)" : item.name}\n` : "";
    else out += joinLines(hits);
  }
  // 0 when a line was selected, 1 when none was, 2 when a file could not be read (unless -q found a match).
  const code = quiet && matched ? 0 : err && !has("s") ? 2 : matched ? 0 : 1;
  return { out, err: has("s") ? "" : err, code };
}

// ---- cut ---------------------------------------------------------------------------------------

/** Parses a list such as 1,3 or 2-4 or 5- into inclusive ranges, or null when it is not valid. */
function ranges(list: string): [number, number][] | null {
  const result: [number, number][] = [];
  for (const part of list.split(",")) {
    const match = /^(\d*)-(\d*)$/.exec(part) ?? /^(\d+)()$/.exec(part);
    if (!match || (match[1] === "" && match[2] === "")) return null;
    const from = match[1] === "" ? 1 : Number(match[1]);
    const to = part.includes("-") ? (match[2] === "" ? Infinity : Number(match[2])) : from;
    if (from === 0 || to === 0) return null;
    result.push([from, to]);
  }
  return result;
}
const inRanges = (list: [number, number][], n: number) => list.some(([from, to]) => n >= from && n <= to);

export function cut(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, values, operands } = parse(args, "dfcb");
  const bad = badFlag("cut", flags, ["s", "only-delimited", "d", "f", "c", "b"]);
  if (bad) return bad;
  if (values.f === undefined && values.c === undefined && values.b === undefined) return fail(`cut: you must specify a list of bytes, characters, or fields\n${TRY("cut")}`);
  const list = ranges(values.f ?? values.c ?? values.b ?? "");
  if (!list) return fail(`cut: invalid byte, character or field list\n${TRY("cut")}`);
  if (values.f === undefined && values.d !== undefined) return fail(`cut: an input delimiter may be specified only when operating on fields\n${TRY("cut")}`);
  const delimiter = values.d ?? "\t";
  if (delimiter.length !== 1) return fail("cut: the delimiter must be a single character\n" + TRY("cut"));
  const { items, err } = inputs(state, "cut", operands, stdin);
  const onlyDelimited = flags.has("s") || flags.has("only-delimited");
  const out: string[] = [];
  for (const item of items) {
    for (const row of lines(item.text)) {
      if (values.f === undefined) {
        out.push([...row].filter((_, index) => inRanges(list, index + 1)).join(""));
      } else if (!row.includes(delimiter)) {
        if (!onlyDelimited) out.push(row);
      } else {
        out.push(row.split(delimiter).filter((_, index) => inRanges(list, index + 1)).join(delimiter));
      }
    }
  }
  return { out: joinLines(out), err, code: err ? 1 : 0 };
}

// ---- sort --------------------------------------------------------------------------------------

type SortKey = { from: number; fromChar: number; to: number | null; numeric: boolean; reverse: boolean; fold: boolean };

function parseKey(spec: string): SortKey | null {
  const match = /^(\d+)(?:\.(\d+))?(?:([bdfhMnrV]*))?(?:,(\d+)(?:\.\d+)?([bdfhMnrV]*))?$/.exec(spec);
  if (!match || Number(match[1]) === 0) return null;
  const mods = `${match[3] ?? ""}${match[5] ?? ""}`;
  return { from: Number(match[1]), fromChar: Number(match[2] ?? 1), to: match[4] ? Number(match[4]) : null, numeric: mods.includes("n"), reverse: mods.includes("r"), fold: mods.includes("f") };
}

/** The text of a key. Without -t, fields are a run of blanks followed by a run of non-blanks, so a field keeps its leading blanks. */
function keyText(row: string, key: SortKey, separator: string | null) {
  let fields: string[];
  if (separator === null) fields = row.match(/[ \t]*[^ \t]*/g)?.filter((f, i, all) => f !== "" || i === 0 || all.length === 1) ?? [row];
  else fields = row.split(separator);
  const join = separator ?? "";
  const start = key.from - 1;
  const end = key.to === null ? fields.length : key.to;
  const text = fields.slice(start, end).join(join);
  return key.fromChar > 1 ? text.slice(key.fromChar - 1) : text;
}

/** The numeric value GNU sort -n gives a string: optional blanks, optional minus sign, digits and a decimal part; anything else is 0. */
function numeric(text: string) {
  const match = /^[ \t]*(-?\d*\.?\d*)/.exec(text);
  const value = match ? Number.parseFloat(match[1]) : 0;
  return Number.isNaN(value) ? 0 : value;
}

const byteCompare = (a: string, b: string) => {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i += 1) {
    const d = x[i].codePointAt(0)! - y[i].codePointAt(0)!;
    if (d) return d;
  }
  return x.length - y.length;
};

export function sort(state: MachineState, args: string[], stdin: string | null): Result {
  const keyArgs: string[] = [];
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "-k" && i + 1 < args.length) keyArgs.push(args[++i]);
    else if (/^-k.+/.test(args[i])) keyArgs.push(args[i].slice(2));
    else if (args[i].startsWith("--key=")) keyArgs.push(args[i].slice(6));
    else rest.push(args[i]);
  }
  const { flags, values, operands } = parse(rest, "toS");
  const bad = badFlag("sort", flags, ["n", "r", "u", "f", "b", "s", "c", "h", "V", "human-numeric-sort", "numeric-sort", "reverse", "unique", "ignore-case", "stable", "check"]);
  if (bad) return bad;
  const has = (...names: string[]) => names.some((name) => flags.has(name));
  const keys: SortKey[] = [];
  for (const spec of keyArgs) {
    const key = parseKey(spec);
    if (!key) return fail(`sort: invalid number at field start: invalid count at start of '${spec}'\n`, 2);
    keys.push(key);
  }
  const separator = values.t ?? null;
  if (separator !== null && separator.length !== 1) return fail(`sort: multi-character tab '${separator}'\n`, 2);
  const globalNumeric = has("n", "numeric-sort");
  const globalReverse = has("r", "reverse");
  const globalFold = has("f", "ignore-case");
  const { items, err } = inputs(state, "sort", operands, stdin);
  const rows = items.flatMap((item) => lines(item.text));
  const human = has("h", "human-numeric-sort");
  const compareOne = (a: string, b: string, numericKey: boolean, fold: boolean) => {
    if (numericKey) return numeric(a) - numeric(b);
    if (human) return humanNumber(a) - humanNumber(b);
    return fold ? byteCompare(a.toUpperCase(), b.toUpperCase()) : byteCompare(a, b);
  };
  const compare = (a: string, b: string) => {
    if (keys.length) {
      for (const key of keys) {
        const useNumeric = key.numeric || (globalNumeric && !keys.some((k) => k.numeric));
        const d = compareOne(keyText(a, key, separator), keyText(b, key, separator), useNumeric, key.fold || globalFold);
        if (d) return key.reverse || (globalReverse && !keys.some((k) => k.reverse)) ? -d : d;
      }
    } else {
      const d = compareOne(a, b, globalNumeric, globalFold);
      if (d) return globalReverse ? -d : d;
    }
    // Last resort: the whole line, unless -s or -u asked for a stable order.
    if (has("s", "stable") || has("u", "unique")) return 0;
    const d = byteCompare(a, b);
    return globalReverse ? -d : d;
  };
  const indexed = rows.map((row, index) => ({ row, index }));
  indexed.sort((a, b) => compare(a.row, b.row) || a.index - b.index);
  let sorted = indexed.map((entry) => entry.row);
  if (has("c", "check")) {
    for (let i = 1; i < rows.length; i += 1) if (compare(rows[i - 1], rows[i]) > 0) return fail(`sort: -:${i + 1}: disorder: ${rows[i]}\n`, 1);
    return ok();
  }
  if (has("u", "unique")) sorted = sorted.filter((row, i) => i === 0 || compare(sorted[i - 1], row) !== 0);
  return { out: joinLines(sorted), err, code: err ? 2 : 0 };
}

// ---- uniq --------------------------------------------------------------------------------------

export function uniq(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("uniq", flags, ["c", "d", "u", "i", "count", "repeated", "unique", "ignore-case"]);
  if (bad) return bad;
  const has = (...names: string[]) => names.some((name) => flags.has(name));
  const { items, err } = inputs(state, "uniq", operands.slice(0, 1), stdin);
  if (err) return { out: "", err, code: 1 };
  const same = (a: string, b: string) => (has("i", "ignore-case") ? a.toLowerCase() === b.toLowerCase() : a === b);
  const groups: { line: string; count: number }[] = [];
  for (const row of lines(items[0]?.text ?? "")) {
    const last = groups[groups.length - 1];
    if (last && same(last.line, row)) last.count += 1;
    else groups.push({ line: row, count: 1 });
  }
  const shown = groups.filter((group) => (has("d", "repeated") ? group.count > 1 : has("u", "unique") ? group.count === 1 : true));
  return ok(joinLines(shown.map((group) => (has("c", "count") ? `${String(group.count).padStart(7)} ${group.line}` : group.line))));
}

// ---- tee ---------------------------------------------------------------------------------------

export function tee(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("tee", flags, ["a", "append", "i", "p"]);
  if (bad) return bad;
  const text = stdin ?? "";
  let err = "";
  for (const name of operands) {
    const problem = writeFile(state, name, text, flags.has("a") || flags.has("append"));
    if (problem) err += problem.replace(/^bash: /, "tee: ");
  }
  return { out: text, err, code: err ? 1 : 0 };
}
