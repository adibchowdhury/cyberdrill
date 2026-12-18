/**
 * The terminal text editors the Linux lessons teach: nano and vim (also started as `vi` and `view`).
 * An editor session is plain data kept in `MachineState.editor`; keys change it through `editorKey`.
 */
import { writeFile } from "./commands";
import type { Result } from "./commands";
import { visudoProblem } from "./admin";
import { canRead, lookup, resolve } from "./fs";
import type { EditorSession, MachineState } from "./types";

export const EDITOR_COMMANDS = ["nano", "vim", "vi", "view"];
export const NANO_VERSION = "7.2";

const ROWS = 20;
const WIDTH = 80;

const textOf = (lines: string[]) => (lines.length === 1 && lines[0] === "" ? "" : `${lines.join("\n")}\n`);
const linesOf = (content: string) => {
  if (content === "") return [""];
  const lines = content.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
};
const lineCount = (content: string) => (content === "" ? 0 : linesOf(content).length);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---- starting an editor ----------------------------------------------------------------------

/** Handles `nano`, `vim`, `vi` and `view`. The session starts in `state.editor`; the screen shows it. */
export function openEditor(state: MachineState, name: string, args: string[]): Result {
  const nano = name === "nano";
  let numbers = false;
  let readOnly = name === "view";
  let startLine = 1;
  let target: string | undefined;
  for (const arg of args) {
    if (/^\+\d+$/.test(arg)) startLine = Math.max(1, parseInt(arg.slice(1), 10));
    else if (arg === "--linenumbers" && nano) numbers = true;
    else if (arg.startsWith("-") && arg.length > 1 && !arg.startsWith("--")) {
      for (const letter of arg.slice(1)) {
        if (nano && letter === "l") numbers = true;
        else if (nano && "wcimBESRFAdUWqx".includes(letter)) continue;
        else if (!nano && letter === "R") readOnly = true;
        else if (nano) return { out: "", err: `nano: invalid option -- '${letter}'\nTry 'nano --help' for more information.\n`, code: 1 };
        else return { out: "", err: `Unknown option argument: "${arg}"\nMore info with: "${name} -h"\n`, code: 1 };
      }
    } else if (target === undefined) target = arg;
  }
  const path = target ? resolve(state, target) : "";
  let lines = [""];
  let content = "";
  let isNew = false;
  let message = "";
  if (path) {
    const found = lookup(state, path);
    if (found?.node.type === "dir") {
      return { out: "", err: nano ? `Error reading ${target}: Is a directory\n` : `"${target}" is a directory\n`, code: 1 };
    }
    if (found?.node.type === "file") {
      if (canRead(state, found.node)) {
        content = found.node.content;
        lines = linesOf(content);
        message = nano ? `[ Read ${plural(lineCount(content), "line")} ]` : `"${target}" ${lineCount(content)}L, ${content.length}B`;
      } else message = nano ? `[ Error reading ${target}: Permission denied ]` : `"${target}" [Permission Denied]`;
    } else {
      isNew = true;
      message = nano ? "[ New File ]" : `"${target}" [New]`;
    }
  }
  const row = Math.min(startLine - 1, lines.length - 1);
  state.editor = {
    kind: nano ? "nano" : "vim",
    path: canonical(state, path),
    shown: target ?? "",
    lines,
    saved: textOf(lines),
    row,
    col: 0,
    want: 0,
    dirty: false,
    isNew,
    readOnly,
    mode: nano ? "edit" : "normal",
    input: "",
    pending: "",
    message,
    clip: { text: "", line: false },
    undo: [],
    redo: [],
    numbers,
    ignoreCase: false,
    search: "",
    backward: false,
  };
  return { out: "", err: "", code: 0 };
}

const canonical = (state: MachineState, path: string) => (path ? (lookup(state, path)?.path ?? path) : "");

// ---- shared helpers --------------------------------------------------------------------------

function snapshot(s: EditorSession) {
  s.undo.push({ lines: [...s.lines], row: s.row, col: s.col });
  if (s.undo.length > 100) s.undo.shift();
  s.redo = [];
}

const clampNormal = (s: EditorSession) => {
  s.row = Math.max(0, Math.min(s.row, s.lines.length - 1));
  s.col = Math.max(0, Math.min(s.col, Math.max(0, s.lines[s.row].length - 1)));
};
const clampInsert = (s: EditorSession) => {
  s.row = Math.max(0, Math.min(s.row, s.lines.length - 1));
  s.col = Math.max(0, Math.min(s.col, s.lines[s.row].length));
};
const clamp = (s: EditorSession) => (s.kind === "vim" && s.mode !== "insert" ? clampNormal(s) : clampInsert(s));

function moveVertical(s: EditorSession, delta: number) {
  s.row = Math.max(0, Math.min(s.lines.length - 1, s.row + delta));
  s.col = s.want;
  clamp(s);
}

function moveHorizontal(s: EditorSession, delta: number) {
  s.col += delta;
  clamp(s);
  s.want = s.col;
}

function insertText(s: EditorSession, text: string) {
  const line = s.lines[s.row];
  s.lines[s.row] = line.slice(0, s.col) + text + line.slice(s.col);
  s.col += text.length;
  s.want = s.col;
}

function splitLine(s: EditorSession) {
  const line = s.lines[s.row];
  s.lines.splice(s.row, 1, line.slice(0, s.col), line.slice(s.col));
  s.row += 1;
  s.col = 0;
  s.want = 0;
}

function backspace(s: EditorSession) {
  if (s.col > 0) {
    const line = s.lines[s.row];
    s.lines[s.row] = line.slice(0, s.col - 1) + line.slice(s.col);
    s.col -= 1;
  } else if (s.row > 0) {
    const previous = s.lines[s.row - 1];
    s.lines.splice(s.row - 1, 2, previous + s.lines[s.row]);
    s.row -= 1;
    s.col = previous.length;
  }
  s.want = s.col;
}

function deleteForward(s: EditorSession) {
  const line = s.lines[s.row];
  if (s.col < line.length) s.lines[s.row] = line.slice(0, s.col) + line.slice(s.col + 1);
  else if (s.row < s.lines.length - 1) s.lines.splice(s.row, 2, line + s.lines[s.row + 1]);
}

/** Writes the buffer to its file. Returns an error such as "Permission denied", or null. */
function save(state: MachineState, s: EditorSession): string | null {
  if (!s.path) return "No file name";
  if (s.visudo) {
    // visudo installs nothing that sudo could not parse: a broken file would lock every admin out.
    const bad = visudoProblem(s.path, textOf(s.lines));
    if (bad) return `${bad}; not installed`;
  }
  const problem = writeFile(state, s.path, textOf(s.lines), false);
  if (!problem && s.visudo && s.isNew) {
    const node = state.nodes[s.path];
    if (node?.type === "file") Object.assign(node, { owner: "root", group: "root", mode: 0o440 });
  }
  if (problem) return problem.trim().replace(/^.*: /, "");
  s.saved = textOf(s.lines);
  s.dirty = false;
  s.isNew = false;
  return null;
}

function regexOf(s: EditorSession, pattern: string, global = true) {
  try {
    return new RegExp(pattern, `${global ? "g" : ""}${s.ignoreCase ? "i" : ""}`);
  } catch {
    return null;
  }
}

type Spot = { row: number; col: number; wrapped: boolean };

/** Finds the next (or previous) match of `pattern` after the cursor, wrapping around the file. */
function findMatch(s: EditorSession, pattern: string, backward: boolean): Spot | "invalid" | null {
  const re = regexOf(s, pattern);
  if (!re) return "invalid";
  const all: { row: number; col: number }[] = [];
  s.lines.forEach((line, row) => {
    for (const m of line.matchAll(re)) {
      if (m[0] === "") continue;
      all.push({ row, col: m.index ?? 0 });
    }
  });
  if (!all.length) return null;
  const here = (m: { row: number; col: number }) => m.row * 1e6 + m.col;
  const at = s.row * 1e6 + s.col;
  if (!backward) {
    const next = all.find((m) => here(m) > at);
    return next ? { ...next, wrapped: false } : { ...all[0], wrapped: true };
  }
  const before = [...all].reverse().find((m) => here(m) < at);
  return before ? { ...before, wrapped: false } : { ...all[all.length - 1], wrapped: true };
}

// ---- nano ------------------------------------------------------------------------------------

function nanoWrite(state: MachineState, s: EditorSession, exitAfter: boolean) {
  const name = s.input.trim();
  if (!name) {
    s.mode = "edit";
    s.message = "[ Cancelled ]";
    return;
  }
  const path = resolve(state, name);
  const before = { path: s.path, shown: s.shown };
  s.path = path;
  s.shown = name;
  const problem = save(state, s);
  s.mode = "edit";
  if (problem) {
    s.message = `[ Error writing ${name}: ${problem} ]`;
    s.path = before.path;
    s.shown = before.shown;
    return;
  }
  s.message = `[ Wrote ${plural(s.lines.length === 1 && s.lines[0] === "" ? 0 : s.lines.length, "line")} ]`;
  if (exitAfter) state.editor = undefined;
}

function nanoKey(state: MachineState, s: EditorSession, key: string) {
  s.message = s.mode === "edit" ? "" : s.message;
  if (s.mode === "writeout" || s.mode === "find") {
    if (key === "Enter") {
      if (s.mode === "writeout") return nanoWrite(state, s, s.exitAfter === true);
      s.mode = "edit";
      const pattern = s.input || s.search;
      if (!pattern) return void (s.message = "[ Cancelled ]");
      s.search = pattern;
      const hit = findMatch(s, pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), false);
      if (hit === "invalid" || hit === null) return void (s.message = `"${pattern}" not found`);
      s.row = hit.row;
      s.col = hit.col;
      s.want = hit.col;
      s.message = hit.wrapped ? "Search Wrapped" : "";
      return;
    }
    if (key === "Escape" || key === "C-c") {
      s.mode = "edit";
      s.exitAfter = false;
      s.message = "[ Cancelled ]";
    } else if (key === "Backspace") s.input = s.input.slice(0, -1);
    else if (key.length === 1) s.input += key;
    return;
  }
  if (s.mode === "exitask") {
    if (key === "y" || key === "Y") {
      s.mode = "writeout";
      s.input = s.shown;
      s.exitAfter = true;
    } else if (key === "n" || key === "N") state.editor = undefined;
    else if (key === "C-c" || key === "Escape") s.mode = "edit";
    return;
  }
  switch (key) {
    case "C-o":
      s.mode = "writeout";
      s.input = s.shown;
      s.exitAfter = false;
      return;
    case "C-x":
      if (!s.dirty) state.editor = undefined;
      else s.mode = "exitask";
      return;
    case "C-w":
      s.mode = "find";
      s.input = "";
      return;
    case "C-k": {
      s.clip = { text: s.lines[s.row], line: true };
      s.dirty = true;
      if (s.lines.length === 1) s.lines[0] = "";
      else s.lines.splice(s.row, 1);
      clampInsert(s);
      s.col = 0;
      return;
    }
    case "C-u":
      if (!s.clip.line) return void (s.message = "[ Cutbuffer is empty ]");
      s.lines.splice(s.row, 0, s.clip.text);
      s.row += 1;
      s.dirty = true;
      return;
    case "C-c": {
      const total = s.lines.length;
      const chars = textOf(s.lines).length;
      const before = s.lines.slice(0, s.row).reduce((sum, line) => sum + line.length + 1, 0) + s.col;
      const pct = (a: number, b: number) => Math.floor((a * 100) / Math.max(b, 1));
      s.message = `[ line ${s.row + 1}/${total} (${pct(s.row + 1, total)}%), col ${s.col + 1}/${s.lines[s.row].length + 1} (${pct(s.col + 1, s.lines[s.row].length + 1)}%), char ${before + 1}/${chars} (${pct(before + 1, chars)}%) ]`;
      return;
    }
    case "C-g":
      s.message = "[ Help: ^O Write Out, ^X Exit, ^W Where Is, ^K Cut, ^U Paste, ^C Location ]";
      return;
    case "C-a":
    case "Home":
      s.col = 0;
      s.want = 0;
      return;
    case "C-e":
    case "End":
      s.col = s.lines[s.row].length;
      s.want = s.col;
      return;
    case "ArrowLeft":
      if (s.col > 0) s.col -= 1;
      else if (s.row > 0) {
        s.row -= 1;
        s.col = s.lines[s.row].length;
      }
      s.want = s.col;
      return;
    case "ArrowRight":
      if (s.col < s.lines[s.row].length) s.col += 1;
      else if (s.row < s.lines.length - 1) {
        s.row += 1;
        s.col = 0;
      }
      s.want = s.col;
      return;
    case "ArrowUp":
      return moveVertical(s, -1);
    case "ArrowDown":
      return moveVertical(s, 1);
    case "PageUp":
      return moveVertical(s, -ROWS);
    case "PageDown":
      return moveVertical(s, ROWS);
    case "Enter":
      splitLine(s);
      s.dirty = true;
      return;
    case "Backspace":
      if (s.col === 0 && s.row === 0) return;
      backspace(s);
      s.dirty = true;
      return;
    case "Delete":
    case "C-d":
      deleteForward(s);
      s.dirty = true;
      return;
    case "Tab":
      insertText(s, "\t");
      s.dirty = true;
      return;
    default:
      if (key.length === 1) {
        insertText(s, key);
        s.dirty = true;
      }
  }
}

// ---- vim -------------------------------------------------------------------------------------

const wordClass = (ch: string | undefined) => (ch === undefined || /\s/.test(ch) ? 0 : /\w/.test(ch) ? 1 : 2);

function wordForward(s: EditorSession) {
  let { row, col } = s;
  const klass = wordClass(s.lines[row][col]);
  if (klass !== 0) while (col < s.lines[row].length && wordClass(s.lines[row][col]) === klass) col += 1;
  for (;;) {
    while (col < s.lines[row].length && wordClass(s.lines[row][col]) === 0) col += 1;
    if (col < s.lines[row].length) break;
    if (row >= s.lines.length - 1) return void ((s.col = Math.max(0, s.lines[row].length - 1)), (s.row = row));
    row += 1;
    col = 0;
    if (s.lines[row] === "") break;
  }
  s.row = row;
  s.col = col;
}

function wordBackward(s: EditorSession) {
  let { row, col } = s;
  for (;;) {
    col -= 1;
    if (col < 0) {
      if (row === 0) return void ((s.row = 0), (s.col = 0));
      row -= 1;
      col = s.lines[row].length;
      continue;
    }
    if (wordClass(s.lines[row][col]) !== 0) break;
  }
  const klass = wordClass(s.lines[row][col]);
  while (col > 0 && wordClass(s.lines[row][col - 1]) === klass) col -= 1;
  s.row = row;
  s.col = col;
}

const firstNonBlank = (line: string) => Math.max(0, line.search(/\S/));

function vimWrite(state: MachineState, s: EditorSession, force: boolean, name?: string): boolean {
  if (name) {
    s.path = resolve(state, name);
    s.shown = name;
  }
  if (!s.path) {
    s.message = "E32: No file name";
    return false;
  }
  if (s.readOnly && !force) {
    s.message = "E45: 'readonly' option is set (add ! to override)";
    return false;
  }
  const wasNew = s.isNew;
  const problem = save(state, s);
  if (problem) {
    s.message = `E212: Can't open file for writing`;
    return false;
  }
  const count = s.lines.length === 1 && s.lines[0] === "" ? 0 : s.lines.length;
  s.message = `"${s.shown}" ${wasNew ? "[New] " : ""}${count}L, ${textOf(s.lines).length}B written`;
  return true;
}

/** Turns vim's `&`, `\1` and `\/` in a replacement into JavaScript's. */
function replacement(text: string) {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < text.length) {
      const next = text[++i];
      out += /\d/.test(next) ? `$${next}` : next === "&" ? "&" : next === "n" ? "\n" : next;
    } else if (ch === "&") out += "$&";
    else if (ch === "$") out += "$$";
    else out += ch;
  }
  return out;
}

/** Splits `:s/old/new/flags` on its separator, keeping a backslash-escaped separator inside a part. */
function substituteParts(rest: string): { pattern: string; replace: string; flags: string } | null {
  const sep = rest[0];
  if (!sep || /[\w\s"|\\]/.test(sep)) return null;
  const parts: string[] = [];
  let current = "";
  for (let i = 1; i < rest.length; i += 1) {
    if (rest[i] === "\\" && rest[i + 1] === sep) {
      current += sep;
      i += 1;
    } else if (rest[i] === "\\" && i + 1 < rest.length) {
      current += rest[i] + rest[++i];
    } else if (rest[i] === sep && parts.length < 2) {
      parts.push(current);
      current = "";
    } else current += rest[i];
  }
  parts.push(current);
  if (parts.length < 2) parts.push("");
  return { pattern: parts[0], replace: parts[1], flags: parts[2] ?? "" };
}

function vimSubstitute(s: EditorSession, whole: boolean, rest: string) {
  const parts = substituteParts(rest);
  if (!parts) return void (s.message = "E492: Not an editor command");
  const { pattern, flags } = parts;
  const replace = parts.replace;
  const global = flags.includes("g");
  const first = whole ? 0 : s.row;
  const last = whole ? s.lines.length - 1 : s.row;
  const re = regexOf(s, pattern, true);
  if (!re) return void (s.message = `E486: Pattern not found: ${pattern}`);
  let total = 0;
  for (let row = first; row <= last; row += 1) {
    const hits = [...s.lines[row].matchAll(re)].filter((m) => m[0] !== "").length;
    total += global ? hits : Math.min(hits, 1);
  }
  if (!total) return void (s.message = `E486: Pattern not found: ${pattern}`);
  snapshot(s);
  if (flags.includes("c")) {
    s.mode = "confirm";
    s.sub = { pattern, replace, global, last, row: first, col: 0, done: 0, rows: 0, lastRow: -1 };
    s.row = first;
    s.col = 0;
    return vimConfirmFind(s);
  }
  const rep = replacement(replace);
  let changedRows = 0;
  for (let row = first; row <= last; row += 1) {
    const line = s.lines[row];
    const next = line.replace(regexOf(s, pattern, global)!, rep);
    if (next !== line) {
      s.lines[row] = next;
      changedRows += 1;
      s.row = row;
    }
  }
  s.col = firstNonBlank(s.lines[s.row]);
  s.want = s.col;
  s.message = total > 2 ? `${total} substitutions on ${plural(changedRows, "line")}` : "";
}

/** Moves to the next match the confirm prompt asks about, or ends the substitute. */
function vimConfirmFind(s: EditorSession) {
  const sub = s.sub!;
  const re = regexOf(s, sub.pattern, true)!;
  for (let row = sub.row; row <= sub.last; row += 1) {
    const from = row === sub.row ? sub.col : 0;
    for (const m of s.lines[row].matchAll(re)) {
      if (m[0] === "" || (m.index ?? 0) < from) continue;
      s.row = row;
      s.col = m.index ?? 0;
      sub.row = row;
      sub.col = s.col;
      sub.length = m[0].length;
      return;
    }
  }
  vimConfirmEnd(s);
}

function vimConfirmEnd(s: EditorSession) {
  const sub = s.sub;
  s.mode = "normal";
  s.sub = undefined;
  if (sub && sub.done > 2) s.message = `${sub.done} substitutions on ${plural(sub.rows, "line")}`;
  else s.message = "";
  clampNormal(s);
}

function vimConfirm(s: EditorSession, key: string) {
  const sub = s.sub;
  if (!sub) return void (s.mode = "normal");
  const length = sub.length ?? 0;
  const replaceHere = () => {
    const line = s.lines[s.row];
    const found = line.slice(s.col, s.col + length);
    const text = found.replace(regexOf(s, sub.pattern, false)!, replacement(sub.replace));
    s.lines[s.row] = line.slice(0, s.col) + text + line.slice(s.col + length);
    sub.done += 1;
    if (sub.lastRow !== s.row) sub.rows += 1;
    sub.lastRow = s.row;
    return text.length;
  };
  const advance = (size: number) => {
    if (sub.global) sub.col = s.col + size;
    else {
      sub.row = s.row + 1;
      sub.col = 0;
    }
  };
  if (key === "y") advance(replaceHere());
  else if (key === "n") advance(length);
  else if (key === "l") {
    replaceHere();
    return vimConfirmEnd(s);
  } else if (key === "a") {
    for (;;) {
      advance(replaceHere());
      vimConfirmFind(s);
      if (s.mode !== "confirm") return;
    }
  } else if (key === "q" || key === "Escape" || key === "C-c") return vimConfirmEnd(s);
  else return;
  vimConfirmFind(s);
}

function vimEx(state: MachineState, s: EditorSession, text: string) {
  const command = text.trim();
  s.mode = "normal";
  s.message = "";
  if (command === "") return;
  if (/^\d+$/.test(command)) {
    s.row = Math.min(parseInt(command, 10), s.lines.length) - 1;
    s.col = firstNonBlank(s.lines[Math.max(0, s.row)]);
    s.row = Math.max(0, s.row);
    return;
  }
  const sub = /^(%?)s(.*)$/.exec(command);
  if (sub && sub[2] && !/^[a-z]/i.test(sub[2][0])) return vimSubstitute(s, sub[1] === "%", sub[2]);
  const [verb, ...rest] = command.split(/\s+/);
  const bang = verb.endsWith("!");
  const name = verb.replace(/!$/, "");
  switch (name) {
    case "w":
    case "write":
      return void vimWrite(state, s, bang, rest[0]);
    case "wq":
    case "x":
    case "xit":
    case "exit":
      if (name !== "wq" && textOf(s.lines) === s.saved && !s.isNew) return void (state.editor = undefined);
      if (vimWrite(state, s, bang, rest[0])) state.editor = undefined;
      return;
    case "q":
    case "quit":
    case "qa":
    case "qall":
      if (!bang && textOf(s.lines) !== s.saved) return void (s.message = "E37: No write since last change (add ! to override)");
      state.editor = undefined;
      return;
    case "e":
    case "edit": {
      if (!bang) return void (s.message = textOf(s.lines) !== s.saved ? "E37: No write since last change (add ! to override)" : "");
      const file = s.path ? lookup(state, s.path) : null;
      const content = file?.node.type === "file" ? file.node.content : "";
      s.lines = linesOf(content);
      s.saved = textOf(s.lines);
      s.row = Math.min(s.row, s.lines.length - 1);
      s.undo = [];
      s.redo = [];
      clampNormal(s);
      s.message = `"${s.shown}" ${lineCount(content)}L, ${content.length}B`;
      return;
    }
    case "set":
    case "se": {
      for (const option of rest) {
        if (option === "number" || option === "nu") s.numbers = true;
        else if (option === "nonumber" || option === "nonu") s.numbers = false;
        else if (option === "ignorecase" || option === "ic") s.ignoreCase = true;
        else if (option === "noignorecase" || option === "noic") s.ignoreCase = false;
        else s.message = `E518: Unknown option: ${option}`;
      }
      return;
    }
    case "noh":
    case "nohlsearch":
      return;
    default:
      s.message = `E492: Not an editor command: ${command}`;
  }
}

function vimSearch(s: EditorSession, backward: boolean, pattern: string) {
  const hit = findMatch(s, pattern, backward);
  if (hit === "invalid" || hit === null) return void (s.message = `E486: Pattern not found: ${pattern}`);
  s.row = hit.row;
  s.col = hit.col;
  s.want = hit.col;
  s.message = hit.wrapped ? (backward ? "search hit TOP, continuing at BOTTOM" : "search hit BOTTOM, continuing at TOP") : `${backward ? "?" : "/"}${pattern}`;
}

function enterInsert(s: EditorSession) {
  snapshot(s);
  s.mode = "insert";
  s.message = "";
}

function vimNormal(state: MachineState, s: EditorSession, key: string) {
  if (key === "Escape" || key === "C-c") {
    s.pending = "";
    s.message = "";
    return;
  }
  const arrows: Record<string, string> = { ArrowLeft: "h", ArrowRight: "l", ArrowUp: "k", ArrowDown: "j", Home: "0", End: "$", Delete: "x" };
  const named = arrows[key];
  if (key.length !== 1 && !named && key !== "C-r") return;
  const typed = named ?? key;
  const joined = key === "C-r" ? "C-r" : s.pending + typed;
  const match = /^([1-9]\d*)?(.*)$/.exec(joined)!;
  const hasCount = match[1] !== undefined;
  const count = hasCount ? parseInt(match[1], 10) : 1;
  const cmd = match[2];
  if (cmd === "") return void (s.pending = joined);
  if (cmd === "g" || cmd === "d" || cmd === "y" || cmd === "Z") return void (s.pending = joined);
  s.pending = "";
  s.message = "";
  const last = s.lines.length - 1;
  switch (cmd) {
    case "h":
      return moveHorizontal(s, -count);
    case "l":
      return moveHorizontal(s, count);
    case "j":
      return moveVertical(s, count);
    case "k":
      return moveVertical(s, -count);
    case "0":
      s.col = 0;
      s.want = 0;
      return;
    case "^":
      s.col = firstNonBlank(s.lines[s.row]);
      s.want = s.col;
      return;
    case "$":
      s.col = Math.max(0, s.lines[s.row].length - 1);
      s.want = 1e9;
      return;
    case "w":
      for (let i = 0; i < count; i += 1) wordForward(s);
      s.want = s.col;
      return;
    case "b":
      for (let i = 0; i < count; i += 1) wordBackward(s);
      s.want = s.col;
      return;
    case "gg":
    case "G": {
      s.row = hasCount ? Math.min(count, s.lines.length) - 1 : cmd === "gg" ? 0 : last;
      s.col = firstNonBlank(s.lines[s.row]);
      s.want = s.col;
      return;
    }
    case "i":
      enterInsert(s);
      return;
    case "a":
      enterInsert(s);
      if (s.lines[s.row].length) s.col += 1;
      return;
    case "I":
      enterInsert(s);
      s.col = firstNonBlank(s.lines[s.row]);
      return;
    case "A":
      enterInsert(s);
      s.col = s.lines[s.row].length;
      return;
    case "o":
    case "O":
      enterInsert(s);
      s.lines.splice(cmd === "o" ? s.row + 1 : s.row, 0, "");
      if (cmd === "o") s.row += 1;
      s.col = 0;
      s.want = 0;
      return;
    case "x": {
      const line = s.lines[s.row];
      if (!line.length) return;
      snapshot(s);
      s.clip = { text: line.slice(s.col, s.col + count), line: false };
      s.lines[s.row] = line.slice(0, s.col) + line.slice(s.col + count);
      clampNormal(s);
      return;
    }
    case "dd": {
      snapshot(s);
      const removed = s.lines.splice(s.row, count);
      s.clip = { text: removed.join("\n"), line: true };
      if (!s.lines.length) s.lines = [""];
      clampNormal(s);
      s.col = firstNonBlank(s.lines[s.row]);
      s.want = s.col;
      if (removed.length > 2) s.message = `${removed.length} fewer lines`;
      return;
    }
    case "yy": {
      const taken = s.lines.slice(s.row, s.row + count);
      s.clip = { text: taken.join("\n"), line: true };
      if (taken.length > 2) s.message = `${taken.length} lines yanked`;
      return;
    }
    case "p":
    case "P": {
      if (!s.clip.text && !s.clip.line) return;
      snapshot(s);
      if (s.clip.line) {
        const pasted = Array.from({ length: count }, () => s.clip.text.split("\n")).flat();
        const at = cmd === "p" ? s.row + 1 : s.row;
        s.lines.splice(at, 0, ...pasted);
        s.row = at;
        s.col = firstNonBlank(s.lines[s.row]);
      } else {
        const line = s.lines[s.row];
        const at = cmd === "p" && line.length ? s.col + 1 : s.col;
        const text = s.clip.text.repeat(count);
        s.lines[s.row] = line.slice(0, at) + text + line.slice(at);
        s.col = at + text.length - 1;
      }
      s.want = s.col;
      return;
    }
    case "u": {
      const before = s.undo.pop();
      if (!before) return void (s.message = "Already at oldest change");
      s.redo.push({ lines: [...s.lines], row: s.row, col: s.col });
      s.lines = before.lines;
      s.row = before.row;
      s.col = before.col;
      clampNormal(s);
      return;
    }
    case "C-r": {
      const after = s.redo.pop();
      if (!after) return void (s.message = "Already at newest change");
      s.undo.push({ lines: [...s.lines], row: s.row, col: s.col });
      s.lines = after.lines;
      s.row = after.row;
      s.col = after.col;
      clampNormal(s);
      return;
    }
    case ":":
      s.mode = "command";
      s.input = "";
      return;
    case "/":
    case "?":
      s.mode = "search";
      s.backward = cmd === "?";
      s.input = "";
      return;
    case "n":
    case "N": {
      if (!s.search) return void (s.message = "E35: No previous regular expression");
      vimSearch(s, cmd === "N" ? !s.backward : s.backward, s.search);
      return;
    }
    case "ZZ":
      if (textOf(s.lines) === s.saved || vimWrite(state, s, false)) state.editor = undefined;
      return;
    case "ZQ":
      state.editor = undefined;
      return;
    default:
  }
}

function vimKey(state: MachineState, s: EditorSession, key: string) {
  if (s.mode === "confirm") return vimConfirm(s, key);
  if (s.mode === "command" || s.mode === "search") {
    if (key === "Enter") {
      const text = s.input;
      if (s.mode === "command") return vimEx(state, s, text);
      s.mode = "normal";
      s.search = text || s.search;
      if (!s.search) return void (s.message = "E35: No previous regular expression");
      return vimSearch(s, s.backward, s.search);
    }
    if (key === "Escape" || key === "C-c") {
      s.mode = "normal";
      s.message = "";
    } else if (key === "Backspace") {
      if (s.input === "") s.mode = "normal";
      else s.input = s.input.slice(0, -1);
    } else if (key.length === 1) s.input += key;
    return;
  }
  if (s.mode === "insert") {
    switch (key) {
      case "Escape":
      case "C-c":
        s.mode = "normal";
        s.col -= 1;
        clampNormal(s);
        s.want = s.col;
        return;
      case "Enter":
        return splitLine(s);
      case "Backspace":
        return backspace(s);
      case "Delete":
        return deleteForward(s);
      case "Tab":
        return insertText(s, "\t");
      case "ArrowLeft":
        return moveHorizontal(s, -1);
      case "ArrowRight":
        return moveHorizontal(s, 1);
      case "ArrowUp":
        return moveVertical(s, -1);
      case "ArrowDown":
        return moveVertical(s, 1);
      case "Home":
        s.col = 0;
        return;
      case "End":
        s.col = s.lines[s.row].length;
        return;
      default:
        if (key.length === 1) insertText(s, key);
    }
    return;
  }
  vimNormal(state, s, key);
}

// ---- keys and screens ------------------------------------------------------------------------

/** Applies one key to the open editor. Keys are a single character, a name such as `Enter` or `Escape`, or `C-x` for Ctrl+x. */
export function editorKey(state: MachineState, key: string): void {
  const s = state.editor;
  if (!s) return;
  const caller = state.user;
  if (s.asUser) state.user = s.asUser;
  try {
    if (s.kind === "nano") nanoKey(state, s, key);
    else {
      vimKey(state, s, key);
      if (state.editor) state.editor.dirty = textOf(state.editor.lines) !== state.editor.saved;
    }
  } finally {
    state.user = caller;
  }
  if (state.editor) clamp(state.editor);
}

export type HelpItem = { key: string; label: string; shortcut: string };
export type EditorScreen = {
  /** A short description for screen readers: the editor, the mode and the cursor. */
  summary: string;
  title: string;
  body: string[];
  cursor: { row: number; col: number };
  status: string;
  /** The line the learner is typing into, or null. */
  prompting: boolean;
  help: HelpItem[];
};

const pad = (text: string, width: number) => (text.length >= width ? text : text + " ".repeat(width - text.length));
const center = (left: string, middle: string, right: string) => {
  const gap = WIDTH - left.length - right.length;
  const start = Math.max(left.length + 1, Math.floor((WIDTH - middle.length) / 2));
  return (left + " ".repeat(Math.max(1, start - left.length)) + middle + " ".repeat(Math.max(1, gap - (start - left.length) - middle.length + left.length)) + right).slice(0, WIDTH);
};

function expandTabs(text: string) {
  let out = "";
  for (const ch of text) out += ch === "\t" ? " ".repeat(8 - (out.length % 8)) : ch;
  return out;
}

const NANO_HELP: HelpItem[] = [
  { key: "C-g", shortcut: "^G", label: "Help" },
  { key: "C-o", shortcut: "^O", label: "Write Out" },
  { key: "C-w", shortcut: "^W", label: "Where Is" },
  { key: "C-k", shortcut: "^K", label: "Cut" },
  { key: "C-c", shortcut: "^C", label: "Location" },
  { key: "C-x", shortcut: "^X", label: "Exit" },
  { key: "C-u", shortcut: "^U", label: "Paste" },
];

/** What the editor shows right now, as plain text rows the screen draws. */
export function renderEditor(s: EditorSession): EditorScreen {
  const top = Math.max(0, s.row - (ROWS - 1));
  const width = s.kind === "nano" ? String(s.lines.length).length : Math.max(3, String(s.lines.length).length);
  const gutter = (row: number) => (s.numbers ? `${String(row + 1).padStart(width)} ` : "");
  const body: string[] = [];
  for (let i = 0; i < ROWS; i += 1) {
    const row = top + i;
    if (row < s.lines.length) body.push(gutter(row) + expandTabs(s.lines[row]));
    else body.push(s.kind === "vim" ? "~" : "");
  }
  const prefix = s.numbers ? width + 1 : 0;
  const cursorCol = prefix + expandTabs(s.lines[s.row].slice(0, s.col)).length;
  const base = { body, help: [] as HelpItem[], prompting: false };
  if (s.kind === "nano") {
    const name = s.shown || "New Buffer";
    const title = center(`  GNU nano ${NANO_VERSION}`, name, s.dirty ? "Modified  " : "");
    let status = s.message;
    let help = NANO_HELP;
    let prompting = false;
    if (s.mode === "writeout") {
      status = `File Name to Write: ${s.input}`;
      prompting = true;
      help = [{ key: "C-c", shortcut: "^C", label: "Cancel" }];
    } else if (s.mode === "find") {
      status = `Search: ${s.input}`;
      prompting = true;
      help = [{ key: "C-c", shortcut: "^C", label: "Cancel" }];
    } else if (s.mode === "exitask") {
      status = "Save modified buffer?";
      prompting = true;
      help = [
        { key: "y", shortcut: " Y", label: "Yes" },
        { key: "n", shortcut: " N", label: "No" },
        { key: "C-c", shortcut: "^C", label: "Cancel" },
      ];
    }
    const cursor = prompting ? { row: -1, col: status.length } : { row: s.row - top, col: cursorCol };
    return {
      ...base,
      summary: `nano editing ${name}, line ${s.row + 1}, column ${s.col + 1}${s.dirty ? ", modified" : ""}. ${status}`,
      title,
      cursor,
      status,
      help,
      prompting,
    };
  }
  let status: string;
  let prompting = false;
  if (s.mode === "command" || s.mode === "search" || s.mode === "confirm") {
    prompting = true;
    if (s.mode === "command") status = `:${s.input}`;
    else if (s.mode === "search") status = `${s.backward ? "?" : "/"}${s.input}`;
    else status = `replace with ${s.sub?.replace ?? ""} (y/n/a/q/l/^E/^Y)?`;
  } else if (s.mode === "insert") status = s.message || "-- INSERT --";
  else status = s.message || (s.pending ? s.pending : "");
  const ruler = s.lines[s.row] === "" ? `${s.row + 1},0-1` : `${s.row + 1},${s.col + 1}`;
  const where = s.lines.length <= ROWS ? "All" : top === 0 ? "Top" : top + ROWS >= s.lines.length ? "Bot" : `${Math.floor((top * 100) / (s.lines.length - ROWS + 1))}%`;
  const full = prompting ? status : `${pad(status, 62)}${pad(ruler, 14)}${where}`;
  const cursor = prompting ? { row: -1, col: status.length } : { row: s.row - top, col: cursorCol };
  const modeWord = s.mode === "insert" ? "insert mode" : s.mode === "command" ? "command line" : s.mode === "search" ? "search line" : s.mode === "confirm" ? "confirming a replacement" : "normal mode";
  return {
    ...base,
    summary: `vim editing ${s.shown || "[No Name]"}, ${modeWord}, line ${s.row + 1}, column ${s.col + 1}${s.dirty ? ", modified" : ""}. ${status}`,
    title: "",
    cursor,
    status: full,
    prompting,
  };
}
