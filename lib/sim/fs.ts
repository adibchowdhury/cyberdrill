import { defenderSweep } from "./defender";
import { byteLength, wildMatch } from "./format";
import { allows, inheritAces, parseAceSpec, resolvePrincipal } from "./security";
import type { Ace, Action, FileAttributes, FileSystem, FsChannel, FsFailure, FsNode, MachineState, Volume } from "./types";
import { MAX_PATH } from "./types";

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]/;

export function volumeOf(fs: FileSystem, letter: string) {
  return fs.volumes.find((volume) => volume.letter.toLowerCase() === letter.toLowerCase()) ?? null;
}

export function driveOf(state: MachineState, letter = "C") {
  return volumeOf(state.fs, letter);
}

export function longPathsEnabled(state: MachineState) {
  const key = Object.keys(state.registry).find((item) => item.toLowerCase() === "hklm:\\system\\currentcontrolset\\control\\filesystem");
  return key ? state.registry[key].LongPathsEnabled === 1 : false;
}

export function normalizePath(input: string, cwd: string) {
  const current = cwd.replace(/\//g, "\\");
  const raw = input.replace(/\//g, "\\").trim();
  if (!raw) return current;
  if (raw.startsWith("\\\\")) return raw;
  if (/^[a-zA-Z]:[^\\]/.test(raw)) {
    const drive = raw.slice(0, 2).toUpperCase();
    const rest = raw.slice(2);
    const base = current.toLowerCase().startsWith(drive.toLowerCase()) ? current : `${drive}\\`;
    return joinPath(base, rest);
  }
  if (/^[a-zA-Z]:$/.test(raw)) {
    return current.toLowerCase().startsWith(raw.toLowerCase()) ? current : `${raw.toUpperCase()}\\`;
  }
  let full: string;
  if (/^[a-zA-Z]:\\/.test(raw)) full = `${raw.slice(0, 1).toUpperCase()}${raw.slice(1)}`;
  else if (raw.startsWith("\\")) full = `${current.slice(0, 2)}${raw}`;
  else full = joinPath(current, raw);
  return collapse(full);
}

/** Where Notepad's Save As box saves: a typed full path is used as typed, a plain name goes in the shown folder. */
export function saveAsTarget(fileName: string, folder: string) {
  const name = fileName.trim().replace(/^"(.*)"$/, "$1");
  if (!name || /[\\/]$/.test(name)) return null;
  return normalizePath(name, folder);
}

function joinPath(base: string, rest: string) {
  const root = base.endsWith("\\") ? base.slice(0, -1) : base;
  return collapse(`${root}\\${rest}`);
}

function collapse(full: string) {
  const drive = `${full.slice(0, 1).toUpperCase()}:`;
  const parts: string[] = [];
  for (const part of full.slice(3).split("\\")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      parts.pop();
      continue;
    }
    parts.push(stripTrailing(part));
  }
  return parts.length === 0 ? `${drive}\\` : `${drive}\\${parts.join("\\")}`;
}

function stripTrailing(name: string) {
  return name.replace(/[ .]+$/g, "");
}

export function parentPath(absolute: string) {
  if (/^[a-zA-Z]:\\$/.test(absolute)) return null;
  const index = absolute.lastIndexOf("\\");
  const parent = absolute.slice(0, index);
  return { path: /^[a-zA-Z]:$/.test(parent) ? `${parent}\\` : parent, name: absolute.slice(index + 1) };
}

export function pathOf(fs: FileSystem, id: string): string {
  const node = fs.nodes[id];
  if (!node?.parentId) {
    const volume = fs.volumes.find((item) => item.rootId === id);
    return `${volume?.letter ?? "C"}:\\`;
  }
  const parent = pathOf(fs, node.parentId);
  return parent.endsWith("\\") ? `${parent}${node.name}` : `${parent}\\${node.name}`;
}

export function childrenOf(fs: FileSystem, node: FsNode) {
  return Object.values(fs.nodes)
    .filter((child) => child.parentId === node.id)
    .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));
}

export function lookup(fs: FileSystem, absolute: string) {
  if (absolute.startsWith("\\\\")) return { node: null as FsNode | null, parent: null as FsNode | null, path: absolute, error: fail("network", absolute) };
  const normalized = collapse(absolute.includes("\\") || /^[a-zA-Z]:/.test(absolute) ? absolute : `C:\\${absolute}`);
  const volume = volumeOf(fs, normalized.slice(0, 1));
  if (!volume) return { node: null, parent: null, path: normalized, error: fail("not-found", normalized) };
  const indexed = fs.index[normalized.toLowerCase()];
  if (indexed && fs.nodes[indexed]) {
    const node = fs.nodes[indexed];
    const parent = node.parentId ? fs.nodes[node.parentId] ?? null : null;
    return { node, parent, path: pathOf(fs, node.id), error: null as FsFailure | null };
  }
  const parts = normalized.slice(3).split("\\").filter(Boolean);
  let node = fs.nodes[volume.rootId];
  let parent: FsNode | null = null;
  for (const part of parts) {
    if (node.type === "junction") {
      const target = lookup(fs, node.target ?? "");
      if (!target.node) return { node: null, parent, path: normalized, error: fail("not-found", normalized) };
      node = target.node;
    }
    if (node.type === "file") return { node: null, parent, path: normalized, error: fail("not-found", normalized) };
    const child = childrenOf(fs, node).find((item) => item.name.toLowerCase() === part.toLowerCase());
    if (!child) return { node: null, parent: node, path: normalized, error: fail("not-found", normalized) };
    parent = node;
    node = child;
  }
  return { node, parent, path: normalized, error: null as FsFailure | null };
}

function fail(code: FsFailure["code"], path: string): FsFailure {
  return { code, path };
}

function validateLeaf(name: string, path: string): FsFailure | null {
  if (!name || name === "." || name === "..") return fail("invalid-name", path);
  if (ILLEGAL.test(name) || RESERVED.test(name)) return fail("invalid-name", path);
  return null;
}

function tooLong(path: string, state: MachineState, channel: FsChannel) {
  if (path.length < MAX_PATH) return false;
  if (channel === "explorer") return true;
  return !longPathsEnabled(state);
}

function guardPath(state: MachineState, input: string, cwd: string, channel: FsChannel) {
  const path = normalizePath(input, cwd);
  if (path.startsWith("\\\\")) return { path, error: fail("network", path) };
  if (tooLong(path, state, channel)) return { path, error: fail("too-long", path) };
  const place = parentPath(path);
  if (place) {
    const invalid = validateLeaf(place.name, path);
    if (invalid) return { path, error: invalid };
  }
  return { path, error: null as FsFailure | null };
}

export function fileTypeName(node: FsNode) {
  if (node.type === "directory" || node.type === "junction") return "File folder";
  const extension = node.name.includes(".") ? node.name.slice(node.name.lastIndexOf(".") + 1).toLowerCase() : "";
  if (extension === "txt" || extension === "log") return "Text Document";
  if (extension === "exe" || extension === "com") return "Application";
  if (extension === "dll") return "Application extension";
  if (extension === "lnk") return "Shortcut";
  if (extension === "sys" || extension === "evtx" || extension === "dat" || node.attributes.system) return "System file";
  return "File";
}

export function sizeOnDisk(size: number) {
  if (size <= 0) return 0;
  return Math.ceil(size / 4096) * 4096;
}

export function folderBytes(fs: FileSystem, node: FsNode): number {
  if (node.type === "file") return node.size;
  return childrenOf(fs, node).reduce((total, child) => total + folderBytes(fs, child), 0);
}

export function modeOf(node: FsNode) {
  return `${node.type === "file" ? "-" : "d"}${node.attributes.archive ? "a" : "-"}${node.attributes.readOnly ? "r" : "-"}${node.attributes.hidden ? "h" : "-"}${node.attributes.system ? "s" : "-"}${node.type === "junction" ? "l" : "-"}`;
}

export function binaryPreview(node: FsNode) {
  const alphabet = "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßÿ";
  let text = "MZ";
  for (let index = 0; index < 160; index += 1) text += alphabet[(node.size + index * 17) % alphabet.length];
  return text;
}

export function readContent(node: FsNode) {
  if (node.type !== "file") return null;
  if (node.content === null) return [binaryPreview(node)];
  if (!node.content) return [];
  return node.content.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
}

export function visibleInExplorer(node: FsNode, showHidden: boolean, showSystem: boolean) {
  const protectedFile = node.attributes.hidden && node.attributes.system;
  if (protectedFile) return showSystem;
  if (node.attributes.hidden || node.attributes.system) return showHidden;
  return true;
}

export function listChildren(fs: FileSystem, node: FsNode, force = false) {
  return childrenOf(fs, node).filter((child) => force || (!child.attributes.hidden && !child.attributes.system));
}

export function uniqueName(fs: FileSystem, parent: FsNode, base: string, extension = "") {
  const names = new Set(childrenOf(fs, parent).map((child) => child.name.toLowerCase()));
  if (!names.has(`${base}${extension}`.toLowerCase())) return `${base}${extension}`;
  let count = 2;
  while (names.has(`${base} (${count})${extension}`.toLowerCase())) count += 1;
  return `${base} (${count})${extension}`;
}

export function copyName(fs: FileSystem, parent: FsNode, name: string) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  const names = new Set(childrenOf(fs, parent).map((child) => child.name.toLowerCase()));
  const first = `${base} - Copy${extension}`;
  if (!names.has(first.toLowerCase())) return first;
  let count = 2;
  while (names.has(`${base} - Copy (${count})${extension}`.toLowerCase())) count += 1;
  return `${base} - Copy (${count})${extension}`;
}

function indexNode(fs: FileSystem, node: FsNode) {
  fs.index[pathOf(fs, node.id).toLowerCase()] = node.id;
}

function moveIndex(fs: FileSystem, oldPath: string, newPath: string) {
  const from = oldPath.toLowerCase();
  const keys = Object.keys(fs.index).filter((key) => key === from || key.startsWith(`${from}\\`));
  const updates = keys.map((key) => [newPath.toLowerCase() + key.slice(from.length), fs.index[key]] as const);
  for (const key of keys) delete fs.index[key];
  for (const [key, id] of updates) fs.index[key] = id;
}

function allocate(fs: FileSystem, parent: FsNode | null, name: string, type: FsNode["type"]): FsNode {
  const id = `n${fs.nextId}`;
  fs.nextId += 1;
  const node: FsNode = {
    id,
    name,
    type,
    parentId: parent?.id ?? null,
    size: 0,
    content: type === "file" ? "" : null,
    created: "",
    modified: "",
    accessed: "",
    attributes: { readOnly: false, hidden: false, system: false, archive: type === "file" },
    owner: parent?.owner ?? "NT AUTHORITY\\SYSTEM",
    group: "BUILTIN\\Administrators",
    acl: [],
    inherit: true,
    lockedBy: null,
  };
  fs.nodes[id] = node;
  return node;
}

function user(state: MachineState) {
  return state.currentUser;
}

function check(state: MachineState, node: FsNode, right: Parameters<typeof allows>[3], path: string) {
  return allows(state.fs, node, user(state), right) ? null : fail("denied", path);
}

function blocked(node: FsNode, path: string, force: boolean, writing: boolean): FsFailure | null {
  if (node.lockedBy) return fail("in-use", path);
  if (writing && node.attributes.readOnly && !force) return fail("readonly", path);
  return null;
}

function freeBytes(volume: Volume) {
  return volume.total - volume.used;
}

function charge(volume: Volume, delta: number, path: string): FsFailure | null {
  if (delta > freeBytes(volume)) return fail("disk-full", path);
  volume.used += delta;
  return null;
}

function descendant(fs: FileSystem, node: FsNode, maybeChild: FsNode): boolean {
  let cursor: FsNode | undefined = maybeChild;
  while (cursor) {
    if (cursor.id === node.id) return true;
    cursor = cursor.parentId ? fs.nodes[cursor.parentId] : undefined;
  }
  return false;
}

function junctionDenied(state: MachineState, path: string) {
  const parts = path.slice(3).split("\\").filter(Boolean);
  let current = `${path.slice(0, 2)}\\`;
  for (let index = 0; index < parts.length - 1; index += 1) {
    current = current.endsWith("\\") ? `${current}${parts[index]}` : `${current}\\${parts[index]}`;
    const node = state.fs.nodes[state.fs.index[current.toLowerCase()]];
    if (node?.type === "junction") {
      const denied = check(state, node, "ListDirectory", current);
      if (denied) return denied;
    }
  }
  return null;
}

function resolveExisting(state: MachineState, input: string, cwd: string, channel: FsChannel) {
  const guarded = guardPath(state, input, cwd, channel);
  if (guarded.error) return { path: guarded.path, node: null, parent: null, error: guarded.error };
  const blockedJunction = junctionDenied(state, guarded.path);
  if (blockedJunction) return { path: guarded.path, node: null, parent: null, error: blockedJunction };
  const found = lookup(state.fs, guarded.path);
  if (!found.node) return { ...found, error: fail("not-found", guarded.path) };
  return found;
}

function matches(pattern: string, name: string) {
  return wildMatch(pattern, name);
}

function expand(state: MachineState, input: string, cwd: string, channel: FsChannel, force: boolean) {
  const path = normalizePath(input, cwd);
  const place = parentPath(path);
  if (!place || ![...place.name].some((char) => char === "*" || char === "?")) {
    const found = resolveExisting(state, input, cwd, channel);
    return { nodes: found.node ? [found.node] : [], path, error: found.error };
  }
  const parent = lookup(state.fs, place.path);
  if (!parent.node || parent.node.type === "file") return { nodes: [], path, error: fail("not-found", path) };
  const denied = check(state, parent.node, "ListDirectory", place.path);
  if (denied) return { nodes: [], path, error: denied };
  const nodes = childrenOf(state.fs, parent.node).filter((child) => {
    if (!matches(place.name, child.name)) return false;
    if (!force && (child.attributes.hidden || child.attributes.system)) return false;
    return true;
  });
  if (nodes.length === 0) return { nodes, path, error: fail("not-found", path) };
  return { nodes, path, error: null as FsFailure | null };
}

function canRemove(state: MachineState, node: FsNode, force: boolean): FsFailure | null {
  const path = pathOf(state.fs, node.id);
  const denied = check(state, node, "Delete", path);
  if (denied) return denied;
  const lock = blocked(node, path, force, true);
  if (lock) return lock;
  if ((node.attributes.hidden || node.attributes.system) && !force) return fail("hidden", path);
  if (node.type !== "file") {
    for (const child of childrenOf(state.fs, node)) {
      const error = canRemove(state, child, force);
      if (error) return error;
    }
  }
  return null;
}

function erase(state: MachineState, node: FsNode) {
  const path = pathOf(state.fs, node.id);
  if (node.type !== "file") {
    for (const child of childrenOf(state.fs, node)) erase(state, child);
  } else {
    const volume = volumeOf(state.fs, path.slice(0, 1));
    if (volume) volume.used = Math.max(0, volume.used - node.size);
  }
  delete state.fs.index[path.toLowerCase()];
  delete state.fs.nodes[node.id];
  state.fs.recycle = state.fs.recycle.filter((entry) => entry.nodeId !== node.id);
}

function stampCreate(node: FsNode, now: string, owner: string) {
  node.created = now;
  node.modified = now;
  node.accessed = now;
  node.owner = owner;
  node.group = "BUILTIN\\Administrators";
}

function createNode(state: MachineState, parent: FsNode, name: string, type: FsNode["type"], now: string, content = "") {
  const node = allocate(state.fs, parent, name, type);
  stampCreate(node, now, user(state));
  node.inherit = true;
  node.acl = inheritAces(parent, type === "junction" ? "directory" : type, user(state));
  if (type === "file") {
    node.content = content;
    node.size = byteLength(content);
    node.attributes.archive = true;
    const volume = volumeOf(state.fs, pathOf(state.fs, parent.id).slice(0, 1));
    if (volume) volume.used += node.size;
  }
  indexNode(state.fs, node);
  parent.modified = now;
  return node;
}

function mutate(state: MachineState, action: Action, now: string): FsFailure | null {
  switch (action.type) {
    case "fs.create":
      return createItem(state, action.path, action.cwd, action.item, action.content ?? "", action.force ?? false, action.channel ?? "shell", now, action.target);
    case "fs.write":
      return writeFile(state, action.path, action.cwd, action.content, action.append ?? false, action.channel ?? "shell", now);
    case "fs.remove":
      return removePath(state, action.path, action.cwd, action.recurse ?? false, action.force ?? false, action.channel ?? "shell");
    case "fs.copy":
      return transfer(state, action.from, action.to, action.cwd, false, action.recurse ?? false, action.force ?? false, action.channel ?? "shell", now);
    case "fs.move":
      return transfer(state, action.from, action.to, action.cwd, true, action.recurse ?? true, action.force ?? false, action.channel ?? "shell", now);
    case "fs.rename":
      return renameItem(state, action.path, action.cwd, action.newName, action.channel ?? "shell");
    case "fs.recycle":
      return recycleItem(state, action.path, action.cwd, now);
    case "fs.restore":
      return restoreItem(state, action.id);
    case "fs.purge":
      return purgeItem(state, action.id);
    case "fs.attributes":
      return setAttributes(state, action.path, action.cwd, action, action.channel ?? "shell", action.recurse ?? false);
    case "fs.acl":
      return setSecurity(state, action, now);
    default:
      return null;
  }
}

function createItem(state: MachineState, input: string, cwd: string, item: "file" | "directory" | "junction", content: string, force: boolean, channel: FsChannel, now: string, target?: string): FsFailure | null {
  const guarded = guardPath(state, input, cwd, channel);
  if (guarded.error) return guarded.error;
  const blockedJunction = junctionDenied(state, guarded.path);
  if (blockedJunction) return blockedJunction;
  const place = parentPath(guarded.path);
  if (!place) return fail("invalid-name", guarded.path);
  let parent = lookup(state.fs, place.path);
  // PowerShell's New-Item builds the missing folders on the way when it makes a directory, or anything with -Force.
  if (!parent.node && channel === "shell" && (item === "directory" || force) && parentPath(place.path)) {
    const made = createItem(state, place.path, cwd, "directory", "", true, channel, now);
    if (made) return made;
    parent = lookup(state.fs, place.path);
  }
  if (!parent.node || parent.node.type === "file") return fail("not-found", place.path);
  const existing = childrenOf(state.fs, parent.node).find((child) => child.name.toLowerCase() === place.name.toLowerCase());
  if (existing) {
    if (!force) return fail("exists", guarded.path);
    if (existing.type === "file" && item === "file") return writeFile(state, guarded.path, cwd, content, false, channel, now);
    return null;
  }
  const denied = check(state, parent.node, "Write", place.path);
  if (denied) return denied;
  const volume = volumeOf(state.fs, guarded.path.slice(0, 1));
  const bytes = item === "file" ? byteLength(content) : 0;
  if (volume && bytes > freeBytes(volume)) return fail("disk-full", guarded.path);
  const created = createNode(state, parent.node, place.name, item, now, content);
  if (item === "junction") created.target = target ?? "";
  return null;
}

function writeFile(state: MachineState, input: string, cwd: string, content: string, append: boolean, channel: FsChannel, now: string): FsFailure | null {
  const guarded = guardPath(state, input, cwd, channel);
  if (guarded.error) return guarded.error;
  const blockedJunction = junctionDenied(state, guarded.path);
  if (blockedJunction) return blockedJunction;
  const found = lookup(state.fs, guarded.path);
  if (found.node?.type === "directory" || found.node?.type === "junction") return fail("denied", guarded.path);
  if (found.node?.type === "file") {
    const denied = check(state, found.node, "Write", guarded.path);
    if (denied) return denied;
    const lock = blocked(found.node, guarded.path, false, true);
    if (lock) return lock;
    const next = append ? joinContent(found.node.content ?? "", content) : content;
    const delta = byteLength(next) - found.node.size;
    const volume = volumeOf(state.fs, guarded.path.slice(0, 1));
    if (volume && charge(volume, delta, guarded.path)) return fail("disk-full", guarded.path);
    found.node.content = next;
    found.node.size = byteLength(next);
    found.node.modified = now;
    found.node.accessed = now;
    found.node.attributes.archive = true;
    return null;
  }
  return createItem(state, guarded.path, cwd, "file", content, false, channel, now);
}

function joinContent(existing: string, addition: string) {
  if (!existing) return addition;
  return existing.endsWith("\n") ? existing + addition : `${existing}\n${addition}`;
}

function removePath(state: MachineState, input: string, cwd: string, recurse: boolean, force: boolean, channel: FsChannel) {
  const expanded = expand(state, input, cwd, channel, force);
  if (expanded.error) return expanded.error;
  for (const node of expanded.nodes) {
    if (node.type !== "file" && childrenOf(state.fs, node).length > 0 && !recurse) return fail("not-empty", pathOf(state.fs, node.id));
    const error = canRemove(state, node, force);
    if (error) return error;
  }
  for (const node of expanded.nodes) erase(state, node);
  return null;
}

function transfer(state: MachineState, from: string, to: string, cwd: string, move: boolean, recurse: boolean, force: boolean, channel: FsChannel, now: string) {
  const source = resolveExisting(state, from, cwd, channel);
  if (!source.node || source.error) return source.error ?? fail("not-found", from);
  if (source.node.type !== "file" && !recurse && !move) return fail("directory", source.path);
  const read = check(state, source.node, "Read", source.path);
  if (read) return read;
  const destination = guardPath(state, to, cwd, channel);
  if (destination.error) return destination.error;
  let targetPath = destination.path;
  const existing = lookup(state.fs, destination.path);
  if (existing.node?.type === "directory" || existing.node?.type === "junction") {
    targetPath = destination.path.endsWith("\\") ? `${destination.path}${source.node.name}` : `${destination.path}\\${source.node.name}`;
  }
  if (move && (targetPath.toLowerCase() === source.path.toLowerCase() || targetPath.toLowerCase().startsWith(`${source.path.toLowerCase()}\\`))) {
    return fail("invalid-name", targetPath);
  }
  const place = parentPath(targetPath);
  if (!place) return fail("invalid-name", targetPath);
  const invalid = validateLeaf(place.name, targetPath);
  if (invalid) return invalid;
  if (tooLong(targetPath, state, channel)) return fail("too-long", targetPath);
  const parent = lookup(state.fs, place.path);
  if (!parent.node || parent.node.type === "file") return fail("not-found", place.path);
  const write = check(state, parent.node, "Write", place.path);
  if (write) return write;
  const collision = childrenOf(state.fs, parent.node).find((child) => child.name.toLowerCase() === place.name.toLowerCase());
  if (collision && !force) return fail("exists", targetPath);
  if (collision?.type !== "file" && collision) return fail("exists", targetPath);
  if (move) {
    const denied = check(state, source.node, "Delete", source.path);
    if (denied) return denied;
    const lock = blocked(source.node, source.path, force, false);
    if (lock && source.node.type === "file") return lock;
    // Moving between volumes copies the data and deletes the original, so the space moves with it.
    const fromVolume = volumeOf(state.fs, source.path.slice(0, 1));
    const toVolume = volumeOf(state.fs, targetPath.slice(0, 1));
    const moved = source.node.type === "file" ? source.node.size : folderBytes(state.fs, source.node);
    const crossing = Boolean(fromVolume && toVolume && fromVolume !== toVolume);
    if (crossing && toVolume && moved - (collision?.size ?? 0) > freeBytes(toVolume)) return fail("disk-full", targetPath);
    if (collision) erase(state, collision);
    if (crossing && fromVolume && toVolume) {
      fromVolume.used = Math.max(0, fromVolume.used - moved);
      toVolume.used += moved;
    }
    const oldPath = source.path;
    source.node.name = place.name;
    source.node.parentId = parent.node.id;
    moveIndex(state.fs, oldPath, pathOf(state.fs, source.node.id));
    return null;
  }
  const bytes = source.node.type === "file" ? source.node.size : folderBytes(state.fs, source.node);
  const volume = volumeOf(state.fs, targetPath.slice(0, 1));
  if (volume && bytes - (collision?.size ?? 0) > freeBytes(volume)) return fail("disk-full", targetPath);
  if (collision) erase(state, collision);
  copyTree(state, source.node, parent.node, place.name, now);
  return null;
}

function copyTree(state: MachineState, source: FsNode, parent: FsNode, name: string, now: string) {
  const type = source.type === "junction" ? "junction" : source.type;
  const node = allocate(state.fs, parent, name, type);
  stampCreate(node, now, user(state));
  node.modified = source.modified;
  node.attributes = { ...source.attributes, archive: source.type === "file" ? true : source.attributes.archive };
  node.inherit = true;
  node.acl = inheritAces(parent, type === "junction" ? "directory" : type, user(state));
  node.content = source.content;
  node.size = source.size;
  node.target = source.target;
  node.lockedBy = null;
  if (node.type === "file") {
    const volume = volumeOf(state.fs, pathOf(state.fs, parent.id).slice(0, 1));
    if (volume) volume.used += node.size;
  }
  indexNode(state.fs, node);
  if (source.type !== "file") {
    for (const child of childrenOf(state.fs, source)) copyTree(state, child, node, child.name, now);
  }
  return node;
}

function renameItem(state: MachineState, input: string, cwd: string, newName: string, channel: FsChannel) {
  const found = resolveExisting(state, input, cwd, channel);
  if (!found.node || !found.parent || found.error) return found.error ?? fail("not-found", input);
  const leaf = stripTrailing(newName.split(/[\\/]/).pop() || newName);
  const invalid = validateLeaf(leaf, pathOf(state.fs, found.parent.id) + "\\" + leaf);
  if (invalid) return invalid;
  if (childrenOf(state.fs, found.parent).some((child) => child !== found.node && child.name.toLowerCase() === leaf.toLowerCase())) {
    return fail("exists", `${pathOf(state.fs, found.parent.id)}\\${leaf}`);
  }
  const denied = check(state, found.node, "Delete", found.path);
  if (denied) return denied;
  const write = check(state, found.parent, "Write", pathOf(state.fs, found.parent.id));
  if (write) return write;
  const oldPath = found.path;
  found.node.name = leaf;
  moveIndex(state.fs, oldPath, pathOf(state.fs, found.node.id));
  return null;
}

function recycleRoot(state: MachineState) {
  return lookup(state.fs, "C:\\$Recycle.Bin").node;
}

function recycleItem(state: MachineState, input: string, cwd: string, now: string) {
  const found = resolveExisting(state, input, cwd, "explorer");
  if (!found.node || !found.parent || found.error) return found.error ?? fail("not-found", input);
  const denied = check(state, found.node, "Delete", found.path);
  if (denied) return denied;
  if (found.node.lockedBy) return fail("in-use", found.path);
  const bin = recycleRoot(state);
  if (!bin) return fail("not-found", "C:\\$Recycle.Bin");
  const write = check(state, bin, "Write", "C:\\$Recycle.Bin");
  if (write) return write;
  const name = uniqueName(state.fs, bin, found.node.name);
  const oldPath = found.path;
  found.node.name = name;
  found.node.parentId = bin.id;
  moveIndex(state.fs, oldPath, pathOf(state.fs, found.node.id));
  state.fs.recycle.push({ nodeId: found.node.id, originalPath: oldPath, deleted: now });
  return null;
}

function restoreItem(state: MachineState, id: string) {
  const entry = state.fs.recycle.find((item) => item.nodeId === id);
  const node = state.fs.nodes[id];
  if (!entry || !node) return fail("not-found", id);
  const place = parentPath(entry.originalPath);
  if (!place) return fail("not-found", entry.originalPath);
  const parent = lookup(state.fs, place.path);
  if (!parent.node || parent.node.type === "file") return fail("not-found", place.path);
  if (childrenOf(state.fs, parent.node).some((child) => child.name.toLowerCase() === place.name.toLowerCase())) return fail("exists", entry.originalPath);
  const oldPath = pathOf(state.fs, node.id);
  node.name = place.name;
  node.parentId = parent.node.id;
  moveIndex(state.fs, oldPath, pathOf(state.fs, node.id));
  state.fs.recycle = state.fs.recycle.filter((item) => item.nodeId !== id);
  return null;
}

function purgeItem(state: MachineState, id?: string) {
  const entries = id ? state.fs.recycle.filter((item) => item.nodeId === id) : [...state.fs.recycle];
  for (const entry of entries) {
    const node = state.fs.nodes[entry.nodeId];
    if (!node) continue;
    const error = canRemove(state, node, true);
    if (error) return error;
    erase(state, node);
  }
  return null;
}

function setAttributes(state: MachineState, input: string, cwd: string, flags: Partial<FileAttributes>, channel: FsChannel, recurse = false) {
  const found = resolveExisting(state, input, cwd, channel);
  if (!found.node || found.error) return found.error ?? fail("not-found", input);
  const denied = check(state, found.node, "Write", found.path);
  if (denied) return denied;
  if (flags.readOnly !== undefined) found.node.attributes.readOnly = flags.readOnly;
  if (flags.hidden !== undefined) found.node.attributes.hidden = flags.hidden;
  if (flags.system !== undefined) found.node.attributes.system = flags.system;
  if (flags.archive !== undefined) found.node.attributes.archive = flags.archive;
  if (flags.compressed !== undefined) {
    const nodes = found.node.type !== "directory" ? [found.node] : recurse ? walk(state.fs, found.node) : [found.node, ...childrenOf(state.fs, found.node).filter((child) => child.type === "file")];
    for (const node of nodes) node.attributes.compressed = flags.compressed;
  }
  return null;
}

function setSecurity(state: MachineState, action: Extract<Action, { type: "fs.acl" }>, now: string): FsFailure | null {
  const found = resolveExisting(state, action.path, action.cwd, action.channel ?? "shell");
  if (!found.node || found.error) return found.error ?? fail("not-found", action.path);
  const nodes = action.recurse ? walk(state.fs, found.node) : [found.node];
  let first: FsFailure | null = null;
  for (const node of nodes) {
    const path = pathOf(state.fs, node.id);
    const error = secureOne(state, node, path, action, now);
    if (error && !first) first = error;
  }
  return first;
}

function walk(fs: FileSystem, node: FsNode): FsNode[] {
  if (node.type === "file") return [node];
  return [node, ...childrenOf(fs, node).flatMap((child) => walk(fs, child))];
}

function propagate(state: MachineState, parent: FsNode) {
  if (parent.type === "file") return;
  for (const child of childrenOf(state.fs, parent)) {
    if (!child.inherit) continue;
    const inherited = inheritAces(parent, child.type, child.owner).filter((ace) => ace.inherited);
    child.acl = [...child.acl.filter((ace) => !ace.inherited), ...inherited];
    propagate(state, child);
  }
}

function secureOne(state: MachineState, node: FsNode, path: string, action: Extract<Action, { type: "fs.acl" }>, now: string) {
  if (action.setOwner) {
    const owner = resolvePrincipal(state.fs, action.setOwner) ?? (action.setOwner.toLowerCase() === user(state).toLowerCase() ? user(state) : null);
    if (!owner) return fail("not-found", action.setOwner);
    if (!allows(state.fs, node, user(state), "TakeOwnership")) return fail("denied", path);
    node.owner = owner;
    node.accessed = now;
    return null;
  }
  if (!allows(state.fs, node, user(state), "ChangePermissions")) return fail("denied", path);
  const error = changeAcl(state, node, action);
  if (!error) propagate(state, node);
  return error;
}

function changeAcl(state: MachineState, node: FsNode, action: Extract<Action, { type: "fs.acl" }>) {
  if (action.reset) {
    const parent = node.parentId ? state.fs.nodes[node.parentId] : null;
    node.inherit = true;
    node.acl = parent ? inheritAces(parent, node.type, node.owner) : node.acl.filter((ace) => !ace.inherited);
    return null;
  }
  if (action.inheritance === "r") {
    node.inherit = false;
    node.acl = node.acl.filter((ace) => !ace.inherited);
    return null;
  }
  if (action.inheritance === "d") {
    node.inherit = false;
    node.acl = node.acl.map((ace) => ({ ...ace, inherited: false }));
    return null;
  }
  if (action.inheritance === "e") {
    const parent = node.parentId ? state.fs.nodes[node.parentId] : null;
    node.inherit = true;
    if (parent) node.acl = [...node.acl.filter((ace) => !ace.inherited), ...inheritAces(parent, node.type, node.owner).filter((ace) => ace.inherited)];
    return null;
  }
  if (action.removePrincipal) {
    const principal = resolvePrincipal(state.fs, action.removePrincipal);
    if (!principal) return fail("not-found", action.removePrincipal);
    node.acl = node.acl.filter((ace) => ace.inherited || ace.principal.toLowerCase() !== principal.toLowerCase());
    return null;
  }
  const spec = action.grant ?? action.deny;
  if (!spec) return null;
  const parsed = parseAceSpec(spec);
  if (!parsed) return fail("invalid-name", spec);
  const principal = resolvePrincipal(state.fs, parsed.principal);
  if (!principal) return fail("not-found", parsed.principal);
  const access = action.deny ? "Deny" : "Allow";
  const same = (ace: Ace) => !ace.inherited && ace.access === access && ace.principal.toLowerCase() === principal.toLowerCase();
  if (action.replace) node.acl = node.acl.filter((ace) => !same(ace));
  const twin = node.acl.find((ace) => same(ace) && ace.thisFolder === parsed.ace.thisFolder && ace.subfolders === parsed.ace.subfolders && ace.files === parsed.ace.files && ace.inheritOnly === parsed.ace.inheritOnly);
  if (twin) twin.rights = [...new Set([...twin.rights, ...parsed.ace.rights])];
  else node.acl.push({ principal, access, inherited: false, ...parsed.ace });
  return null;
}

export function applyFs(state: MachineState, action: Action, now: string) {
  if (!action.type.startsWith("fs.")) return { state, error: null as FsFailure | null };
  const next = structuredClone(state);
  const error = mutate(next, action, now);
  // Real-time antivirus looks at every file that was just written (only machines with Defender state).
  return { state: error ? state : next.defender ? defenderSweep(next, now) : next, error };
}

export function explorerMessage(error: FsFailure) {
  if (error.code === "denied") return "You need permission to perform this action.";
  if (error.code === "readonly") return "This file is read-only.";
  if (error.code === "in-use") return "The process cannot access the file because it is being used by another process.";
  if (error.code === "disk-full") return "There is not enough space on the disk.";
  if (error.code === "invalid-name") return "The file name is not valid.";
  if (error.code === "exists") return "A file or folder with that name already exists.";
  if (error.code === "too-long") return "The specified path, file name, or both are too long. The fully qualified file name must be less than 260 characters.";
  if (error.code === "network") return "The network path was not found.";
  if (error.code === "not-found") return `Windows can't find '${error.path}'. Check the spelling and try again.`;
  return "You need permission to perform this action.";
}

export function notepadMessage(error: FsFailure) {
  if (error.code === "denied" || error.code === "readonly") return error.code === "readonly" ? "Cannot save this file. It is set to read-only." : "Access is denied.";
  if (error.code === "in-use") return "The process cannot access the file because it is being used by another process.";
  if (error.code === "disk-full") return "There is not enough space on the disk.";
  if (error.code === "too-long") return "The specified path, file name, or both are too long.";
  if (error.code === "network") return "The network path was not found.";
  return explorerMessage(error);
}

export function psFsError(command: string, error: FsFailure) {
  if (error.code === "not-found") return `${command} : Cannot find path '${error.path}' because it does not exist.`;
  if (error.code === "network") return `${command} : Cannot find path '${error.path}' because it does not exist. The network path was not found.`;
  if (error.code === "readonly") {
    return `${command} : Access to the path '${error.path}' is denied. The item is read-only.\n    + CategoryInfo          : PermissionDenied: (${error.path}:String) [${command}], UnauthorizedAccessException\n    + FullyQualifiedErrorId : UnauthorizedAccessException,${command}`;
  }
  if (error.code === "hidden") return `${command} : Cannot remove item ${error.path} because it is hidden or a system file. Use the Force parameter.`;
  if (error.code === "in-use") return `${command} : The process cannot access the file '${error.path}' because it is being used by another process.`;
  if (error.code === "disk-full") return `${command} : There is not enough space on the disk.`;
  if (error.code === "invalid-name") return `${command} : The filename, directory name, or volume label syntax is incorrect.`;
  if (error.code === "exists") return `${command} : An item with the specified name ${error.path} already exists.`;
  if (error.code === "not-empty") return `${command} : Cannot remove item ${error.path}: The directory is not empty.`;
  if (error.code === "too-long") return `${command} : The specified path, file name, or both are too long. The fully qualified file name must be less than 260 characters, and the directory name must be less than 248 characters.`;
  if (error.code === "not-directory") return `${command} : Cannot find path '${error.path}' because it is not a directory.`;
  return `${command} : Access to the path '${error.path}' is denied.\n    + CategoryInfo          : PermissionDenied: (${error.path}:String) [${command}], UnauthorizedAccessException\n    + FullyQualifiedErrorId : UnauthorizedAccessException,${command}`;
}

export function cmdFsError(error: FsFailure) {
  if (error.code === "not-found") return "The system cannot find the path specified.";
  if (error.code === "network") return "The network path was not found.";
  if (error.code === "in-use") return "The process cannot access the file because it is being used by another process.";
  if (error.code === "disk-full") return "There is not enough space on the disk.";
  if (error.code === "invalid-name") return "The filename, directory name, or volume label syntax is incorrect.";
  if (error.code === "exists") return "A subdirectory or file already exists.";
  if (error.code === "not-empty") return "The directory is not empty.";
  if (error.code === "too-long") return "The filename or extension is too long.";
  return "Access is denied.";
}

export function canRead(state: MachineState, node: FsNode) {
  return allows(state.fs, node, state.currentUser, node.type === "file" ? "Read" : "ListDirectory");
}

export function listingError(state: MachineState, node: FsNode) {
  const path = pathOf(state.fs, node.id);
  if (node.type === "junction" || node.type === "directory") {
    const target = node.type === "junction" ? lookup(state.fs, node.target ?? "").node ?? node : node;
    return check(state, node, "ListDirectory", path) ?? (target !== node ? check(state, target, "ListDirectory", path) : null);
  }
  return check(state, node, "Read", path);
}

export { descendant };
