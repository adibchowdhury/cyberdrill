import type { Result } from "./commands";
import { badFlag, fail, ok, parse } from "./commands";
import { readDb } from "./accounts";
import { blockedAt, groupsOfUser, hasNamed, inodeOf, linkCount, lookup, modeString, normalize, permits, resolve, size, umaskOf } from "./fs";
import type { FsNode, MachineState } from "./types";

/** chmod, chown, chgrp, stat, namei, getfacl and umask: how the lessons on permissions and ownership use them. */

const TRY = (cmd: string) => `Try '${cmd} --help' for more information.\n`;
const UMASK = 0o022;

/** The numeric user or group id behind a name, or the name when it is unknown. */
export function idOf(state: MachineState, kind: "user" | "group", name: string) {
  const db = readDb(state);
  if (kind === "user") return db.passwd.find((u) => u.name === name)?.uid ?? name;
  return db.group.find((g) => g.name === name)?.gid ?? name;
}

/** The mode as GNU tools print it in -v messages: four octal digits and the symbolic form. */
const verboseMode = (mode: number) => `${(mode & 0o7777).toString(8).padStart(4, "0")} (${modeString({ type: "file", owner: "", group: "", mode, mtime: "", content: "" }).slice(1)})`;

/** The files a command works on: the operand, and with -R everything below it. A link met while descending is not followed. */
function targets(state: MachineState, path: string, recursive: boolean) {
  const first = lookup(state, path);
  const start = first ? first.path : path;
  if (!recursive || !first) return [start];
  return Object.keys(state.nodes)
    .filter((key) => key === start || key.startsWith(`${start}/`))
    .sort();
}

function mayChange(state: MachineState, node: FsNode) {
  return state.user === "root" || node.owner === state.user;
}

// ---- chmod ---------------------------------------------------------------------------------

/** Works out the new mode, or null when the mode text is not valid. */
export function newMode(text: string, node: FsNode): number | null {
  const isDir = node.type === "dir";
  if (/^[0-7]+$/.test(text)) {
    if (text.length > 5) return null;
    const value = Number.parseInt(text, 8);
    // Fewer than five digits leave a directory's setuid and setgid bits as they were.
    return isDir && text.length < 5 ? (value & 0o1777) | (node.mode & 0o6000) | (value & 0o6000) : value & 0o7777;
  }
  let mode = node.mode & 0o7777;
  for (const clause of text.split(",")) {
    const match = /^([ugoa]*)((?:[-+=][rwxXstugo]*)+)$/.exec(clause);
    if (!match) return null;
    const who = match[1];
    const classes = who === "" || who.includes("a") ? ["u", "g", "o"] : [...new Set(who.split(""))];
    for (const action of match[2].match(/[-+=][rwxXstugo]*/g) ?? []) {
      const op = action[0];
      const letters = action.slice(1);
      const shifts: Record<string, number> = { u: 6, g: 3, o: 0 };
      // The permission bits to apply to one class, taken from the letters.
      const bitsFor = (cls: string) => {
        let bits = 0;
        for (const letter of letters) {
          if (letter === "r") bits |= 4;
          else if (letter === "w") bits |= 2;
          else if (letter === "x") bits |= 1;
          else if (letter === "X" && (isDir || (mode & 0o111) !== 0)) bits |= 1;
          else if ("ugo".includes(letter)) bits |= (mode >> shifts[letter]) & 7;
        }
        // With no class named, the umask holds back some bits, as it does for new files.
        return who === "" ? bits & ~((UMASK >> shifts[cls]) & 7) : bits;
      };
      let special = 0;
      if (letters.includes("s")) special |= (classes.includes("u") ? 0o4000 : 0) | (classes.includes("g") ? 0o2000 : 0);
      if (letters.includes("t")) special |= 0o1000;
      for (const cls of classes) {
        const bits = bitsFor(cls) << shifts[cls];
        const field = 7 << shifts[cls];
        if (op === "+") mode |= bits;
        else if (op === "-") mode &= ~bits;
        else mode = (mode & ~field) | bits;
      }
      if (op === "+") mode |= special;
      else if (op === "-") mode &= ~special;
      else {
        // `=` clears setuid and setgid on files; a directory keeps them unless the clause names s.
        const keep = isDir && !letters.includes("s") ? 0o6000 & mode : 0;
        mode = (mode & ~((classes.includes("u") ? 0o4000 : 0) | (classes.includes("g") ? 0o2000 : 0))) | keep | special;
      }
    }
  }
  return mode;
}

export function runChmod(state: MachineState, args: string[]): Result {
  // A mode such as -w or -x starts with a dash: it is the mode, not an option, when no mode has been given yet.
  const optionArgs: string[] = [];
  let mode: string | null = null;
  const files: string[] = [];
  let ended = false;
  for (const arg of args) {
    if (!ended && arg === "--") ended = true;
    else if (!ended && /^-[rRvcf]+$/.test(arg) || (!ended && arg.startsWith("--"))) optionArgs.push(arg);
    else if (mode === null) mode = arg;
    else files.push(arg);
  }
  const parsed = parse(optionArgs);
  const bad = badFlag("chmod", parsed.flags, ["R", "recursive", "v", "verbose", "c", "changes", "f", "silent", "quiet"]);
  if (bad) return bad;
  if (mode === null) return fail(`chmod: missing operand\n${TRY("chmod")}`);
  if (!files.length) return fail(`chmod: missing operand after '${mode}'\n${TRY("chmod")}`);
  const recursive = parsed.flags.has("R") || parsed.flags.has("recursive");
  const verbose = parsed.flags.has("v") || parsed.flags.has("verbose");
  const changes = parsed.flags.has("c") || parsed.flags.has("changes");
  const quiet = parsed.flags.has("f") || parsed.flags.has("silent") || parsed.flags.has("quiet");
  let out = "";
  let err = "";
  for (const name of files) {
    const path = resolve(state, name);
    if (blockedAt(state, path)) {
      if (!quiet) err += `chmod: cannot access '${name}': Permission denied\n`;
      continue;
    }
    if (!lookup(state, path)) {
      if (!quiet) err += `chmod: cannot access '${name}': No such file or directory\n`;
      continue;
    }
    for (const target of targets(state, path, recursive)) {
      const node = state.nodes[target];
      if (!node || (node.type === "link" && target !== lookup(state, path)?.path)) continue;
      const shown = target === lookup(state, path)?.path ? name : `${name.replace(/\/+$/, "")}${target.slice(lookup(state, path)!.path.length)}`;
      const next = newMode(mode, node);
      if (next === null) return fail(`chmod: invalid mode: '${mode}'\n${TRY("chmod")}`);
      if (!mayChange(state, node)) {
        if (!quiet) err += `chmod: changing permissions of '${shown}': Operation not permitted\n`;
        continue;
      }
      const before = node.mode;
      node.mode = next;
      // With named ACL entries the group digit is the mask.
      if (node.type !== "link" && node.acl && hasNamed(node.acl)) node.acl.mask = (next >> 3) & 7;
      if (before !== next && (verbose || changes)) out += `mode of '${shown}' changed from ${verboseMode(before)} to ${verboseMode(next)}\n`;
      else if (verbose) out += `mode of '${shown}' retained as ${verboseMode(before)}\n`;
    }
  }
  return { out, err, code: err ? 1 : 0 };
}

// ---- chown and chgrp -----------------------------------------------------------------------

type Spec = { owner?: string; group?: string };

function parseSpec(state: MachineState, spec: string): Spec | null {
  const db = readDb(state);
  const user = (word: string) => db.passwd.find((u) => u.name === word) ?? (/^\d+$/.test(word) ? db.passwd.find((u) => String(u.uid) === word) : undefined);
  const group = (word: string) => db.group.find((g) => g.name === word) ?? (/^\d+$/.test(word) ? db.group.find((g) => String(g.gid) === word) : undefined);
  let separator = spec.indexOf(":");
  if (separator === -1 && spec.includes(".") && !user(spec)) separator = spec.indexOf(".");
  const ownerText = separator === -1 ? spec : spec.slice(0, separator);
  const groupText = separator === -1 ? undefined : spec.slice(separator + 1);
  const result: Spec = {};
  if (ownerText) {
    const found = user(ownerText);
    if (!found) return null;
    result.owner = found.name;
    // `user:` with nothing after the colon means the user's login group.
    if (groupText === "") result.group = db.group.find((g) => g.gid === found.gid)?.name ?? found.name;
  }
  if (groupText) {
    const found = group(groupText);
    if (!found) return null;
    result.group = found.name;
  }
  return result;
}

function changeOwnership(state: MachineState, cmd: "chown" | "chgrp", args: string[]): Result {
  const { flags, values, operands } = parse(args, "");
  const bad = badFlag(cmd, flags, ["R", "recursive", "v", "verbose", "c", "changes", "f", "silent", "quiet", "h", "no-dereference", "reference"]);
  if (bad) return bad;
  const reference = args.find((a) => a.startsWith("--reference="))?.slice("--reference=".length);
  void values;
  const rest = reference !== undefined ? operands : operands.slice(1);
  const specText = reference !== undefined ? "" : operands[0];
  if (reference === undefined && specText === undefined) return fail(`${cmd}: missing operand\n${TRY(cmd)}`);
  if (!rest.length) return fail(`${cmd}: missing operand${specText ? ` after '${specText}'` : ""}\n${TRY(cmd)}`);
  let spec: Spec | null;
  if (reference !== undefined) {
    const ref = lookup(state, resolve(state, reference));
    if (!ref) return fail(`${cmd}: failed to get attributes of '${reference}': No such file or directory\n`);
    spec = cmd === "chown" ? { owner: ref.node.owner, group: ref.node.group } : { group: ref.node.group };
  } else if (cmd === "chgrp") {
    spec = parseSpec(state, `:${specText}`);
    if (!spec) return fail(`chgrp: invalid group: '${specText}'\n`);
  } else {
    spec = parseSpec(state, specText);
    if (!spec) {
      const [ownerPart] = specText.split(/[:.]/);
      const unknownUser = ownerPart !== "" && !readDb(state).passwd.some((u) => u.name === ownerPart || String(u.uid) === ownerPart);
      return fail(`chown: invalid ${unknownUser ? "user" : "group"}: '${specText}'\n`);
    }
  }
  const recursive = flags.has("R") || flags.has("recursive");
  const verbose = flags.has("v") || flags.has("verbose");
  const changes = flags.has("c") || flags.has("changes");
  const quiet = flags.has("f") || flags.has("silent") || flags.has("quiet");
  const mine = new Set(groupsOfUser(state, state.user));
  let out = "";
  let err = "";
  for (const name of rest) {
    const path = resolve(state, name);
    if (blockedAt(state, path)) {
      if (!quiet) err += `${cmd}: cannot access '${name}': Permission denied\n`;
      continue;
    }
    const first = flags.has("h") || flags.has("no-dereference") ? (state.nodes[path] ? { path, node: state.nodes[path] } : null) : lookup(state, path);
    if (!first) {
      if (!quiet) err += `${cmd}: cannot access '${name}': No such file or directory\n`;
      continue;
    }
    for (const target of targets(state, first.path, recursive)) {
      const node = state.nodes[target];
      if (!node) continue;
      const shown = target === first.path ? name : `${name.replace(/\/+$/, "")}${target.slice(first.path.length)}`;
      const newOwner = spec.owner ?? node.owner;
      const newGroup = spec.group ?? node.group;
      const ownerChanges = newOwner !== node.owner;
      const groupChanges = newGroup !== node.group;
      // Only root gives a file away. The owner may hand it to a group they belong to.
      const allowed = state.user === "root" || (!ownerChanges && node.owner === state.user && (!groupChanges || mine.has(newGroup))) || (!ownerChanges && !groupChanges && node.owner === state.user);
      if (!allowed) {
        if (!quiet) err += `${cmd}: changing ${cmd === "chown" ? "ownership" : "group"} of '${shown}': Operation not permitted\n`;
        continue;
      }
      const was = `${node.owner}:${node.group}`;
      node.owner = newOwner;
      node.group = newGroup;
      // Giving a file to someone else clears its setuid and setgid bits, as the kernel does.
      if ((ownerChanges || groupChanges) && node.type === "file") node.mode &= ~0o6000;
      const changed = ownerChanges || groupChanges;
      if (cmd === "chown") {
        if (changed && (verbose || changes)) out += `changed ownership of '${shown}' from ${was} to ${newOwner}:${newGroup}\n`;
        else if (verbose && !changed) out += `ownership of '${shown}' retained as ${newOwner}:${newGroup}\n`;
      } else if (changed && (verbose || changes)) out += `changed group of '${shown}' from ${was.split(":")[1]} to ${newGroup}\n`;
      else if (verbose && !changed) out += `group of '${shown}' retained as ${newGroup}\n`;
    }
  }
  return { out, err, code: err ? 1 : 0 };
}

export const runChown = (state: MachineState, args: string[]) => changeOwnership(state, "chown", args);
export const runChgrp = (state: MachineState, args: string[]) => changeOwnership(state, "chgrp", args);

// ---- stat ----------------------------------------------------------------------------------

const KINDS = { dir: "directory", link: "symbolic link", file: "regular file" } as const;

function kindOf(node: FsNode) {
  return node.type === "file" && size(node) === 0 ? "regular empty file" : KINDS[node.type];
}

function stamp(node: FsNode) {
  return `${new Date(node.mtime).toISOString().replace("T", " ").replace("Z", "").replace(/\.\d+$/, "")}.000000000 +0000`;
}

export function runStat(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "c");
  const bad = badFlag("stat", flags, ["L", "dereference", "c"]);
  if (bad) return bad;
  if (!operands.length) return fail(`stat: missing operand\n${TRY("stat")}`);
  const format = args.find((a) => a.startsWith("--format="))?.slice("--format=".length) ?? values.c;
  let out = "";
  let err = "";
  for (const name of operands) {
    const path = resolve(state, name);
    const blocked = blockedAt(state, path);
    const node = flags.has("L") || flags.has("dereference") ? lookup(state, path)?.node : state.nodes[path];
    if (blocked || !node) {
      err += `stat: cannot statx '${name}': ${blocked ? "Permission denied" : "No such file or directory"}\n`;
      continue;
    }
    const uid = idOf(state, "user", node.owner);
    const gid = idOf(state, "group", node.group);
    const octal = (node.mode & 0o7777).toString(8);
    const symbolic = modeString(node);
    const blocks = node.type === "dir" ? 8 : Math.max(0, Math.ceil(size(node) / 4096) * 8);
    if (format !== undefined) {
      out += `${format.replace(/%([%AaUGugnsFhiNbyYZ])/g, (_, code: string) => {
        switch (code) {
          case "%": return "%";
          case "A": return symbolic;
          case "a": return octal;
          case "U": return node.owner;
          case "G": return node.group;
          case "u": return String(uid);
          case "g": return String(gid);
          case "n": return name;
          case "s": return String(size(node));
          case "F": return kindOf(node);
          case "h": return String(linkCount(state, path, node));
          case "i": return String(inodeOf(path, node));
          case "N": return node.type === "link" ? `'${name}' -> '${node.target}'` : `'${name}'`;
          case "b": return String(blocks);
          case "y": return stamp(node);
          case "Y": return String(Math.floor(new Date(node.mtime).getTime() / 1000));
          default: return "";
        }
      })}\n`;
      continue;
    }
    const title = node.type === "link" ? `'${name}' -> '${node.target}'` : name;
    out += `  File: ${title}\n`;
    out += `  Size: ${String(size(node)).padEnd(10)}\tBlocks: ${String(blocks).padEnd(10)} IO Block: 4096   ${kindOf(node)}\n`;
    out += `Device: 8,1\tInode: ${String(inodeOf(path, node)).padEnd(10)} Links: ${linkCount(state, path, node)}\n`;
    out += `Access: (${(node.mode & 0o7777).toString(8).padStart(4, "0")}/${symbolic})  Uid: (${String(uid).padStart(5)}/${node.owner.padStart(8)})   Gid: (${String(gid).padStart(5)}/${node.group.padStart(8)})\n`;
    out += `Access: ${stamp(node)}\nModify: ${stamp(node)}\nChange: ${stamp(node)}\n Birth: -\n`;
  }
  return { out, err, code: err ? 1 : 0 };
}

// ---- namei, getfacl, umask ---------------------------------------------------------------

export function runNamei(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("namei", flags, ["l", "long", "m", "modes", "o", "owners", "x", "mountpoints", "v", "vertical"]);
  if (bad) return bad;
  if (!operands.length) return fail("namei: pathname argument is missing\n");
  const long = flags.has("l") || flags.has("long");
  let out = "";
  let err = "";
  for (const name of operands) {
    out += `f: ${name}\n`;
    const absolute = name.startsWith("/") ? normalize(name) : normalize(`${state.cwd}/${name}`);
    const parts = absolute.split("/").filter(Boolean);
    const rows: { node: FsNode; label: string }[] = [{ node: state.nodes["/"], label: "/" }];
    let current = "";
    let denied: string | null = null;
    let missing: string | null = null;
    for (const part of parts) {
      const parent = state.nodes[current || "/"];
      if (parent && state.user !== "root" && !canEnter(state, parent)) {
        denied = part;
        break;
      }
      current += `/${part}`;
      const node = state.nodes[current];
      if (!node) {
        missing = part;
        break;
      }
      rows.push({ node, label: node.type === "link" ? `${part} -> ${node.target}` : part });
    }
    const width = (pick: (n: FsNode) => string) => Math.max(...rows.map((r) => pick(r.node).length));
    const ownerWidth = width((n) => n.owner);
    const groupWidth = width((n) => n.group);
    for (const row of rows) {
      out += long ? `${modeString(row.node)} ${row.node.owner.padEnd(ownerWidth)} ${row.node.group.padEnd(groupWidth)} ${row.label}\n` : ` ${row.node.type === "dir" ? "d" : row.node.type === "link" ? "l" : "-"} ${row.label}\n`;
    }
    const indent = long ? 10 + 1 + ownerWidth + 1 + groupWidth + 1 : 3;
    if (denied) out += `${" ".repeat(indent)}${denied} - Permission denied\n`;
    if (missing) {
      out += `${" ".repeat(indent)}${missing} - No such file or directory\n`;
      err = "";
    }
  }
  return { out, err, code: out.includes(" - ") ? 1 : 0 };
}

/** Whether the current user may enter a directory (execute permission), for namei. */
function canEnter(state: MachineState, node: FsNode) {
  return permits(state, node, 1);
}

const symbolicMask = (mask: number) => {
  const bits = (shift: number) => `${(mask >> shift) & 4 ? "" : "r"}${(mask >> shift) & 2 ? "" : "w"}${(mask >> shift) & 1 ? "" : "x"}`;
  return `u=${bits(6)},g=${bits(3)},o=${bits(0)}`;
};

/** umask: shows or sets the shell's file creation mask, in octal or symbolic form. */
export function runUmask(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("umask", flags, ["S", "p"]);
  if (bad) return fail(`bash: umask: -${[...flags][0]}: invalid option\numask: usage: umask [-p] [-S] [mode]\n`, 2);
  const current = umaskOf(state);
  if (operands.length) {
    const text = operands[0];
    if (/^[0-9]+$/.test(text)) {
      if (!/^[0-7]+$/.test(text) || Number.parseInt(text, 8) > 0o777) return fail(`bash: umask: ${text}: octal number out of range\n`, 1);
      state.umask = Number.parseInt(text, 8);
      return ok();
    }
    // Symbolic modes name the permissions that stay, so they work on the inverse of the mask.
    let perms = ~current & 0o777;
    for (const clause of text.split(",")) {
      const match = /^([ugoa]*)([-+=])([rwx]*)$/.exec(clause);
      if (!match) return fail(`bash: umask: ${text}: ${/[-+=]/.test(clause) ? "invalid symbolic mode character" : "invalid symbolic mode operator"}\n`, 1);
      const classes = match[1] === "" || match[1].includes("a") ? ["u", "g", "o"] : [...new Set(match[1].split(""))];
      const bits = (match[3].includes("r") ? 4 : 0) | (match[3].includes("w") ? 2 : 0) | (match[3].includes("x") ? 1 : 0);
      for (const cls of classes) {
        const shift = cls === "u" ? 6 : cls === "g" ? 3 : 0;
        if (match[2] === "+") perms |= bits << shift;
        else if (match[2] === "-") perms &= ~(bits << shift);
        else perms = (perms & ~(7 << shift)) | (bits << shift);
      }
    }
    state.umask = ~perms & 0o777;
    return ok();
  }
  if (flags.has("S")) return ok(`${flags.has("p") ? "umask -S " : ""}${symbolicMask(current)}\n`);
  const octal = current.toString(8).padStart(4, "0");
  return ok(flags.has("p") ? `umask ${octal}\n` : `${octal}\n`);
}
