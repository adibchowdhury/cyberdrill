import type { Result } from "./commands";
import { badFlag, fail, parse } from "./commands";
import { readDb } from "./accounts";
import { blockedAt, hasNamed, lookup, resolve } from "./fs";
import type { Acl, DefaultAcl, FsNode, MachineState } from "./types";

/** getfacl and setfacl: POSIX access control lists, as the lesson on ACLs uses them. */

const rwx = (bits: number) => `${bits & 4 ? "r" : "-"}${bits & 2 ? "w" : "-"}${bits & 1 ? "x" : "-"}`;

/** Every entry at or below a path, in path order, for -R. */
function tree(state: MachineState, start: string, recursive: boolean) {
  if (!recursive) return [start];
  return Object.keys(state.nodes)
    .filter((key) => key === start || key.startsWith(`${start}/`))
    .sort();
}

// ---- getfacl -------------------------------------------------------------------------------

/** One ACL line, with the #effective comment the mask causes. The comment starts at column 32, padded with tabs. */
function line(text: string, perms: number, mask: number | null) {
  if (mask === null || (perms & mask) === perms) return `${text}\n`;
  const tabs = Math.max(1, Math.ceil((32 - text.length) / 8));
  return `${text}${"\t".repeat(tabs)}#effective:${rwx(perms & mask)}\n`;
}

function defaultLines(def: DefaultAcl) {
  const named = Object.keys(def.users).length + Object.keys(def.groups).length > 0;
  const mask = named ? (def.mask ?? 0) : null;
  let out = `default:user::${rwx(def.user)}\n`;
  for (const [name, perms] of Object.entries(def.users)) out += line(`default:user:${name}:${rwx(perms)}`, perms, mask);
  out += line(`default:group::${rwx(def.group)}`, def.group, mask);
  for (const [name, perms] of Object.entries(def.groups)) out += line(`default:group:${name}:${rwx(perms)}`, perms, mask);
  if (named) out += `default:mask::${rwx(def.mask ?? 0)}\n`;
  return `${out}default:other::${rwx(def.other)}\n`;
}

export function runGetfacl(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("getfacl", flags, ["p", "absolute-names", "R", "recursive", "d", "default", "a", "access"]);
  if (bad) return bad;
  if (!operands.length) return fail("Usage: getfacl [-aceEsRLPtpndvh] file ...\n", 1);
  const onlyDefault = flags.has("d") || flags.has("default");
  const onlyAccess = flags.has("a") || flags.has("access");
  const recursive = flags.has("R") || flags.has("recursive");
  let out = "";
  let err = "";
  let stripped = false;
  for (const name of operands) {
    const path = resolve(state, name);
    const found = blockedAt(state, path) ? null : lookup(state, path);
    if (!found) {
      err += `getfacl: ${name}: ${blockedAt(state, path) ? "Permission denied" : "No such file or directory"}\n`;
      continue;
    }
    for (const target of tree(state, found.path, recursive)) {
      const node = state.nodes[target];
      if (!node) continue;
      const shownName = target === found.path ? name : `${name.replace(/\/+$/, "")}${target.slice(found.path.length)}`;
      const shown = flags.has("p") || flags.has("absolute-names") ? shownName : shownName.replace(/^\/+/, "");
      if (shown !== shownName) stripped = true;
      out += `# file: ${shown}\n# owner: ${node.owner}\n# group: ${node.group}\n`;
      const flagsLine = `${node.mode & 0o4000 ? "s" : "-"}${node.mode & 0o2000 ? "s" : "-"}${node.mode & 0o1000 ? "t" : "-"}`;
      if (flagsLine !== "---") out += `# flags: ${flagsLine}\n`;
      const acl = node.type === "link" ? undefined : node.acl;
      if (!onlyDefault) {
        if (acl && hasNamed(acl)) {
          out += `user::${rwx(node.mode >> 6)}\n`;
          for (const [user, perms] of Object.entries(acl.users)) out += line(`user:${user}:${rwx(perms)}`, perms, acl.mask);
          out += line(`group::${rwx(acl.groupObj)}`, acl.groupObj, acl.mask);
          for (const [group, perms] of Object.entries(acl.groups)) out += line(`group:${group}:${rwx(perms)}`, perms, acl.mask);
          out += `mask::${rwx(acl.mask)}\nother::${rwx(node.mode)}\n`;
        } else out += `user::${rwx(node.mode >> 6)}\ngroup::${rwx(node.mode >> 3)}\nother::${rwx(node.mode)}\n`;
      }
      if (!onlyAccess && acl?.def) out += defaultLines(acl.def);
      out += "\n";
    }
  }
  return { out, err: stripped ? `getfacl: Removing leading '/' from absolute path names\n${err}` : err, code: err ? 1 : 0 };
}

// ---- setfacl -------------------------------------------------------------------------------

type Entry = { def: boolean; tag: "u" | "g" | "m" | "o"; name: string; perms: number | null; cond: boolean };

const TAGS: Record<string, Entry["tag"]> = { u: "u", user: "u", g: "g", group: "g", m: "m", mask: "m", o: "o", other: "o" };

class SpecError extends Error {}

/** Parses the text after -m or -x: comma-separated entries like g:finance:rwx or d:u:alice:r. */
function parseSpec(state: MachineState, option: string, text: string, needPerms: boolean): Entry[] {
  const db = readDb(state);
  const entries: Entry[] = [];
  let offset = 0;
  const bad = (at: number): never => {
    throw new SpecError(`setfacl: Option -${option}: Invalid argument near character ${at + 1}\n`);
  };
  for (const piece of text.split(",")) {
    const parts = piece.split(":");
    let cursor = offset;
    let def = false;
    if (parts.length > 1 && ["d", "default"].includes(parts[0]) && parts.length >= 3) {
      def = true;
      cursor += parts[0].length + 1;
      parts.shift();
    }
    const tag = TAGS[parts[0]];
    if (!tag) bad(cursor);
    cursor += parts[0].length + 1;
    if (parts.length < 2) bad(cursor - 1);
    const name = parts[1];
    const permText = parts[2];
    if (name !== "" && (tag === "m" || tag === "o")) bad(cursor);
    if (name !== "") {
      const known = tag === "u" ? db.passwd.some((u) => u.name === name) : db.group.some((g) => g.name === name);
      if (!known) bad(cursor);
    }
    cursor += name.length + 1;
    let perms: number | null = null;
    let cond = false;
    if (permText === undefined || (permText === "" && !needPerms)) {
      if (needPerms) bad(cursor - 1);
    } else if (/^[0-7]$/.test(permText)) perms = Number(permText);
    else if (/^[rwxX-]{1,3}$/.test(permText)) {
      perms = 0;
      for (const ch of permText) {
        if (ch === "r") perms |= 4;
        else if (ch === "w") perms |= 2;
        else if (ch === "x") perms |= 1;
        else if (ch === "X") cond = true;
      }
    } else bad(cursor);
    if (parts.length > 3) bad(cursor + (permText?.length ?? 0));
    entries.push({ def, tag, name, perms, cond });
    offset += piece.length + 1;
  }
  return entries;
}

const unionOf = (groupObj: number, users: Record<string, number>, groups: Record<string, number>) =>
  [groupObj, ...Object.values(users), ...Object.values(groups)].reduce((all, one) => all | one, 0);

/** Applies entries to one node. `remove` is true for -x. */
function applyEntries(node: FsNode, entries: Entry[], remove: boolean, forceDefault: boolean, noMask: boolean) {
  if (node.type === "link") return;
  const isDir = node.type === "dir";
  const access = entries.filter((e) => !(e.def || forceDefault));
  const defaults = entries.filter((e) => e.def || forceDefault);
  // A condition such as X gives execute only on directories and on files that already have an execute bit.
  const wanted = (entry: Entry) => (entry.perms ?? 0) | (entry.cond && (isDir || (node.mode & 0o111) !== 0) ? 1 : 0);

  if (access.length) {
    const acl: Acl = node.acl ?? { groupObj: (node.mode >> 3) & 7, users: {}, groups: {}, mask: (node.mode >> 3) & 7 };
    if (!hasNamed(acl)) {
      acl.groupObj = (node.mode >> 3) & 7;
      acl.mask = acl.groupObj;
    }
    let explicitMask: number | null = null;
    for (const entry of access) {
      if (entry.tag === "u" && entry.name !== "") {
        if (remove) delete acl.users[entry.name];
        else acl.users[entry.name] = wanted(entry);
      } else if (entry.tag === "g" && entry.name !== "") {
        if (remove) delete acl.groups[entry.name];
        else acl.groups[entry.name] = wanted(entry);
      } else if (remove) {
        // The basic entries and the mask are not removed one by one.
      } else if (entry.tag === "u") node.mode = (node.mode & ~0o700) | (wanted(entry) << 6);
      else if (entry.tag === "o") node.mode = (node.mode & ~0o007) | wanted(entry);
      else if (entry.tag === "g") {
        acl.groupObj = wanted(entry);
        if (!hasNamed(acl)) node.mode = (node.mode & ~0o070) | (acl.groupObj << 3);
      } else explicitMask = wanted(entry);
    }
    if (hasNamed(acl)) {
      acl.mask = explicitMask ?? (noMask ? acl.mask : unionOf(acl.groupObj, acl.users, acl.groups));
      node.mode = (node.mode & ~0o070) | (acl.mask << 3);
    } else {
      node.mode = (node.mode & ~0o070) | (acl.groupObj << 3);
      acl.mask = acl.groupObj;
    }
    node.acl = acl;
  }

  if (defaults.length && isDir) {
    const acl: Acl = node.acl ?? { groupObj: (node.mode >> 3) & 7, users: {}, groups: {}, mask: (node.mode >> 3) & 7 };
    const baseGroup = hasNamed(acl) ? acl.groupObj : (node.mode >> 3) & 7;
    // The first default entry copies the owner, group and other entries from the access ACL.
    const def: DefaultAcl = acl.def ?? { user: (node.mode >> 6) & 7, group: baseGroup, other: node.mode & 7, users: {}, groups: {} };
    let explicitMask: number | null = null;
    for (const entry of defaults) {
      if (entry.tag === "u" && entry.name !== "") {
        if (remove) delete def.users[entry.name];
        else def.users[entry.name] = wanted(entry);
      } else if (entry.tag === "g" && entry.name !== "") {
        if (remove) delete def.groups[entry.name];
        else def.groups[entry.name] = wanted(entry);
      } else if (remove) {
        // Not removed one by one.
      } else if (entry.tag === "u") def.user = wanted(entry);
      else if (entry.tag === "g") def.group = wanted(entry);
      else if (entry.tag === "o") def.other = wanted(entry);
      else explicitMask = wanted(entry);
    }
    if (Object.keys(def.users).length + Object.keys(def.groups).length > 0) def.mask = explicitMask ?? unionOf(def.group, def.users, def.groups);
    else delete def.mask;
    acl.def = def;
    node.acl = acl;
  }
  // An ACL with nothing in it beyond the mode bits is dropped.
  if (node.acl && !hasNamed(node.acl) && !node.acl.def) delete node.acl;
}

function strip(node: FsNode, keepAccess: boolean, keepDefault: boolean) {
  if (node.type === "link" || !node.acl) return;
  if (!keepAccess && hasNamed(node.acl)) {
    node.mode = (node.mode & ~0o070) | (node.acl.groupObj << 3);
    node.acl.users = {};
    node.acl.groups = {};
    node.acl.mask = node.acl.groupObj;
  }
  if (!keepDefault) delete node.acl.def;
  if (!hasNamed(node.acl) && !node.acl.def) delete node.acl;
}

const SETFACL_USAGE = "Usage: setfacl [-bkndRLP] { -m|-M|-x|-X ... } file ...\nTry `setfacl --help' for more information.\n";

export function runSetfacl(state: MachineState, args: string[]): Result {
  type Action = { kind: "m" | "x"; text: string };
  const actions: Action[] = [];
  const operands: string[] = [];
  let recursive = false;
  let removeAll = false;
  let removeDefault = false;
  let forceDefault = false;
  let noMask = false;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--") {
      operands.push(...args.slice(i + 1));
      break;
    }
    if (arg === "--modify" || arg === "--remove") {
      const text = args[++i];
      if (text === undefined) return fail(`setfacl: Option --${arg.slice(2)} requires an argument\n${SETFACL_USAGE}`, 1);
      actions.push({ kind: arg === "--modify" ? "m" : "x", text });
    } else if (arg.startsWith("--")) {
      const word = arg.slice(2);
      if (word === "recursive") recursive = true;
      else if (word === "remove-all") removeAll = true;
      else if (word === "remove-default") removeDefault = true;
      else if (word === "default") forceDefault = true;
      else if (word === "no-mask") noMask = true;
      else return fail(`setfacl: unrecognized option '${arg}'\n${SETFACL_USAGE}`, 1);
    } else if (arg.startsWith("-") && arg.length > 1) {
      for (let j = 1; j < arg.length; j += 1) {
        const letter = arg[j];
        if (letter === "m" || letter === "x") {
          const text = arg.slice(j + 1) || args[++i];
          if (text === undefined) return fail(`setfacl: option requires an argument -- '${letter}'\n${SETFACL_USAGE}`, 1);
          actions.push({ kind: letter, text });
          break;
        }
        if (letter === "R") recursive = true;
        else if (letter === "b") removeAll = true;
        else if (letter === "k") removeDefault = true;
        else if (letter === "d") forceDefault = true;
        else if (letter === "n") noMask = true;
        else return fail(`setfacl: invalid option -- '${letter}'\n${SETFACL_USAGE}`, 1);
      }
    } else operands.push(arg);
  }
  if (!actions.length && !removeAll && !removeDefault) return fail(SETFACL_USAGE, 1);
  if (!operands.length) return fail(SETFACL_USAGE, 1);
  const parsed: { kind: "m" | "x"; entries: Entry[] }[] = [];
  try {
    for (const action of actions) parsed.push({ kind: action.kind, entries: parseSpec(state, action.kind, action.text, action.kind === "m") });
  } catch (error) {
    if (error instanceof SpecError) return fail(error.message, 1);
    throw error;
  }
  let err = "";
  for (const name of operands) {
    const path = resolve(state, name);
    if (blockedAt(state, path)) {
      err += `setfacl: ${name}: Permission denied\n`;
      continue;
    }
    const found = lookup(state, path);
    if (!found) {
      err += `setfacl: ${name}: No such file or directory\n`;
      continue;
    }
    for (const target of tree(state, found.path, recursive)) {
      const node = state.nodes[target];
      if (!node || node.type === "link") continue;
      const shown = target === found.path ? name : `${name.replace(/\/+$/, "")}${target.slice(found.path.length)}`;
      if (state.user !== "root" && node.owner !== state.user) {
        err += `setfacl: ${shown}: Operation not permitted\n`;
        continue;
      }
      if (node.type !== "dir" && target === found.path && parsed.some((p) => p.entries.some((e) => e.def || forceDefault))) {
        err += `setfacl: ${shown}: Invalid argument\n`;
        continue;
      }
      if (removeAll) strip(node, false, false);
      else if (removeDefault) strip(node, true, false);
      for (const action of parsed) applyEntries(node, action.entries, action.kind === "x", forceDefault, noMask);
    }
  }
  return { out: "", err, code: err ? 1 : 0 };
}
