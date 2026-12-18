import type { Result } from "./commands";
import { badFlag, fail, parse } from "./commands";
import { CLOCK, baseName, canRead, canWriteDir, children, lookup, newEntry, normalize, parentOf, permits, resolve, stickyBlocks } from "./fs";
import type { FsNode, MachineState } from "./types";

/** cp, mv, rmdir and diff. Interactive prompts (-i) cannot be answered in this terminal, so they behave as if the answer was no. */

const TRY = (cmd: string) => `Try '${cmd} --help' for more information.\n`;
const stripSlashes = (name: string) => (name.replace(/\/+$/, "") === "" ? name : name.replace(/\/+$/, ""));
const join = (dir: string, name: string) => (dir.endsWith("/") ? `${dir}${name}` : `${dir}/${name}`);
const canReadNode = (state: MachineState, node: FsNode) => canRead(state, node);

/** Every node at or below a path, parents before children. */
function subtree(state: MachineState, path: string) {
  return Object.keys(state.nodes)
    .filter((key) => key === path || key.startsWith(`${path}/`))
    .sort();
}

type CopyOptions = { recursive: boolean; preserve: boolean; keepLinks: boolean; verbose: boolean; noClobber: boolean; interactive: boolean };

function copyTree(state: MachineState, src: string, srcName: string, dst: string, dstName: string, opts: CopyOptions): { out: string; err: string; bad: boolean } {
  let out = "";
  let err = "";
  let bad = false;
  let source = state.nodes[src];
  let from = src;
  if (source.type === "link" && !opts.keepLinks) {
    const found = lookup(state, src);
    if (found) {
      source = found.node;
      from = found.path;
    }
  }
  if (!canReadNode(state, source)) {
    return { out, err: source.type === "dir" ? `cp: cannot open directory '${srcName}': Permission denied\n` : `cp: cannot open '${srcName}' for reading: Permission denied\n`, bad: true };
  }
  const parent = state.nodes[parentOf(dst)];
  if (!parent || parent.type !== "dir") return { out, err: `cp: cannot create ${source.type === "dir" ? "directory" : "regular file"} '${dstName}': No such file or directory\n`, bad: true };
  const existing = state.nodes[dst];
  const owner = state.user === "root" && opts.preserve ? source.owner : state.user;
  const group = state.user === "root" && opts.preserve ? source.group : newEntry(state, parent, "other").group;
  const mtime = opts.preserve ? source.mtime : CLOCK.toISOString();
  const entry = newEntry(state, parent, source.type === "dir" ? "dir" : "other", source.mode & 0o777);
  const mode = opts.preserve ? source.mode : entry.mode;
  const acl = opts.preserve ? (source.type !== "link" && source.acl ? structuredClone(source.acl) : undefined) : entry.acl;
  if (existing) {
    if (source.type === "dir" && existing.type !== "dir") return { out, err: `cp: cannot overwrite non-directory '${dstName}' with directory '${srcName}'\n`, bad: true };
    if (source.type !== "dir" && existing.type === "dir") return { out, err: `cp: cannot overwrite directory '${dstName}' with non-directory\n`, bad: true };
    if (source.type !== "dir") {
      if (opts.noClobber) return { out, err, bad };
      if (opts.interactive) return { out, err: `cp: overwrite '${dstName}'? \n`, bad: false };
    }
  }
  if (!existing && !canWriteDir(state, parent)) {
    return { out, err: `cp: cannot create ${source.type === "dir" ? "directory" : "regular file"} '${dstName}': Permission denied\n`, bad: true };
  }
  if (existing && source.type !== "dir" && existing.type === "file" && !permits(state, existing, 2)) {
    return { out, err: `cp: cannot create regular file '${dstName}': Permission denied\n`, bad: true };
  }
  if (source.type === "dir") {
    if (!existing) state.nodes[dst] = { type: "dir", owner, group, mode, mtime, ...(acl ? { acl } : {}) };
  } else if (source.type === "file") {
    if (existing && existing.type === "file") {
      existing.content = source.content;
      existing.bulk = source.bulk;
      existing.mtime = mtime;
      if (opts.preserve) existing.mode = source.mode;
    } else state.nodes[dst] = { type: "file", owner, group, mode, mtime, content: source.content, ...(source.bulk ? { bulk: source.bulk } : {}), ...(acl ? { acl } : {}) };
  } else state.nodes[dst] = { type: "link", owner, group, mode: source.mode, mtime, target: source.target };
  if (opts.verbose) out += `'${srcName}' -> '${dstName}'\n`;
  if (source.type === "dir") {
    for (const child of children(state, from)) {
      const name = baseName(child);
      const result = copyTree(state, child, join(srcName, name), join(dst, name), join(dstName, name), opts);
      out += result.out;
      err += result.err;
      bad = bad || result.bad;
    }
  }
  return { out, err, bad };
}

export function cp(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("cp", flags, ["r", "R", "recursive", "a", "archive", "p", "preserve", "v", "verbose", "i", "interactive", "n", "no-clobber", "f", "force"]);
  if (bad) return bad;
  if (!operands.length) return fail(`cp: missing file operand\n${TRY("cp")}`);
  if (operands.length === 1) return fail(`cp: missing destination file operand after '${operands[0]}'\n${TRY("cp")}`);
  const archive = flags.has("a") || flags.has("archive");
  const opts: CopyOptions = {
    recursive: archive || flags.has("r") || flags.has("R") || flags.has("recursive"),
    preserve: archive || flags.has("p") || flags.has("preserve"),
    keepLinks: archive || flags.has("r") || flags.has("R") || flags.has("recursive"),
    verbose: flags.has("v") || flags.has("verbose"),
    noClobber: flags.has("n") || flags.has("no-clobber"),
    interactive: (flags.has("i") || flags.has("interactive")) && !flags.has("n"),
  };
  const dest = operands[operands.length - 1];
  const sources = operands.slice(0, -1);
  const destPath = resolve(state, stripSlashes(dest));
  const destFound = lookup(state, destPath);
  const destIsDir = destFound?.node.type === "dir";
  if (sources.length > 1 && !destIsDir) return fail(`cp: target '${dest}' is not a directory\n`);
  let out = "";
  let err = "";
  let failed = false;
  for (const name of sources) {
    const srcPath = resolve(state, stripSlashes(name));
    const raw = state.nodes[srcPath];
    if (!raw) {
      err += `cp: cannot stat '${name}': No such file or directory\n`;
      failed = true;
      continue;
    }
    const isDir = lookup(state, srcPath)?.node.type === "dir" && (raw.type === "dir" || !opts.keepLinks);
    if (isDir && !opts.recursive) {
      err += `cp: -r not specified; omitting directory '${name}'\n`;
      failed = true;
      continue;
    }
    const target = destIsDir && destFound ? join(destFound.path, baseName(srcPath)) : destPath;
    const targetName = destIsDir ? join(stripSlashes(dest), baseName(srcPath)) : dest;
    if (!destIsDir && dest.endsWith("/") && !isDir) {
      err += `cp: cannot create regular file '${dest}': Not a directory\n`;
      failed = true;
      continue;
    }
    const sameFile = (state.nodes[target] && lookup(state, target)?.path === lookup(state, srcPath)?.path) || target === srcPath;
    if (isDir && (target === srcPath || target.startsWith(`${lookup(state, srcPath)?.path ?? srcPath}/`))) {
      err += `cp: cannot copy a directory, '${name}', into itself, '${targetName}'\n`;
      failed = true;
      continue;
    }
    if (sameFile) {
      err += `cp: '${name}' and '${targetName}' are the same file\n`;
      failed = true;
      continue;
    }
    const result = copyTree(state, srcPath, name, target, targetName, opts);
    out += result.out;
    err += result.err;
    failed = failed || result.bad;
  }
  return { out, err, code: failed ? 1 : 0 };
}

export function mv(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("mv", flags, ["v", "verbose", "i", "interactive", "n", "no-clobber", "f", "force"]);
  if (bad) return bad;
  if (!operands.length) return fail(`mv: missing file operand\n${TRY("mv")}`);
  if (operands.length === 1) return fail(`mv: missing destination file operand after '${operands[0]}'\n${TRY("mv")}`);
  const verbose = flags.has("v") || flags.has("verbose");
  const noClobber = flags.has("n") || flags.has("no-clobber");
  const interactive = (flags.has("i") || flags.has("interactive")) && !noClobber && !flags.has("f");
  const dest = operands[operands.length - 1];
  const sources = operands.slice(0, -1);
  const destPath = resolve(state, stripSlashes(dest));
  const destFound = lookup(state, destPath);
  const destIsDir = destFound?.node.type === "dir";
  if (sources.length > 1 && !destIsDir) return fail(`mv: target '${dest}' is not a directory\n`);
  let out = "";
  let err = "";
  let code = 0;
  for (const name of sources) {
    // The last component is the thing being moved, so a symbolic link is moved, not followed.
    const srcPath = resolve(state, `${stripSlashes(name)}`);
    const raw = state.nodes[srcPath] ?? state.nodes[normalize(`${state.cwd}/${stripSlashes(name)}`)];
    if (!raw || !state.nodes[srcPath]) {
      err += `mv: cannot stat '${name}': No such file or directory\n`;
      code = 1;
      continue;
    }
    const target = destIsDir && destFound ? join(destFound.path, baseName(srcPath)) : destPath;
    const targetName = destIsDir ? join(stripSlashes(dest), baseName(srcPath)) : dest;
    if (!destIsDir && dest.endsWith("/") && raw.type !== "dir") {
      err += `mv: cannot move '${name}' to '${dest}': Not a directory\n`;
      code = 1;
      continue;
    }
    if (target === srcPath || (state.nodes[target] && lookup(state, target)?.path === lookup(state, srcPath)?.path && raw.type !== "link")) {
      err += `mv: '${name}' and '${targetName}' are the same file\n`;
      code = 1;
      continue;
    }
    if (raw.type === "dir" && target.startsWith(`${srcPath}/`)) {
      err += `mv: cannot move '${name}' to a subdirectory of itself, '${targetName}'\n`;
      code = 1;
      continue;
    }
    const targetParent = state.nodes[parentOf(target)];
    if (!targetParent || targetParent.type !== "dir") {
      err += `mv: cannot move '${name}' to '${targetName}': No such file or directory\n`;
      code = 1;
      continue;
    }
    const sourceParent = state.nodes[parentOf(srcPath)];
    if (!canWriteDir(state, targetParent) || (sourceParent && !canWriteDir(state, sourceParent))) {
      err += `mv: cannot move '${name}' to '${targetName}': Permission denied\n`;
      code = 1;
      continue;
    }
    if (sourceParent && stickyBlocks(state, sourceParent, raw)) {
      err += `mv: cannot move '${name}' to '${targetName}': Operation not permitted\n`;
      code = 1;
      continue;
    }
    const existing = state.nodes[target];
    if (existing) {
      if (noClobber) continue;
      if (interactive) {
        err += `mv: overwrite '${targetName}'? \n`;
        continue;
      }
      if (raw.type === "dir" && existing.type !== "dir") {
        err += `mv: cannot overwrite non-directory '${targetName}' with directory '${name}'\n`;
        code = 1;
        continue;
      }
      if (raw.type !== "dir" && existing.type === "dir") {
        err += `mv: cannot overwrite directory '${targetName}' with non-directory\n`;
        code = 1;
        continue;
      }
      if (existing.type === "dir" && children(state, target).length) {
        err += `mv: cannot move '${name}' to '${targetName}': Directory not empty\n`;
        code = 1;
        continue;
      }
      for (const key of subtree(state, target)) delete state.nodes[key];
    }
    const moved: [string, FsNode][] = subtree(state, srcPath).map((key) => [key, state.nodes[key]]);
    for (const [key] of moved) delete state.nodes[key];
    for (const [key, node] of moved) state.nodes[`${target}${key.slice(srcPath.length)}`] = node;
    if (state.cwd === srcPath || state.cwd.startsWith(`${srcPath}/`)) state.cwd = `${target}${state.cwd.slice(srcPath.length)}`;
    if (verbose) out += `renamed '${name}' -> '${targetName}'\n`;
  }
  return { out, err, code };
}

export function rmdir(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("rmdir", flags, ["p", "parents", "v", "verbose"]);
  if (bad) return bad;
  if (!operands.length) return fail(`rmdir: missing operand\n${TRY("rmdir")}`);
  const parents = flags.has("p") || flags.has("parents");
  const verbose = flags.has("v") || flags.has("verbose");
  let out = "";
  let err = "";
  for (const name of operands) {
    let display = stripSlashes(name);
    for (;;) {
      const path = resolve(state, display);
      const node = state.nodes[path];
      const reason = !node
        ? "No such file or directory"
        : node.type !== "dir"
          ? "Not a directory"
          : children(state, path).length
            ? "Directory not empty"
            : !canWriteDir(state, state.nodes[parentOf(path)] ?? node) || path === "/"
              ? "Permission denied"
              : null;
      if (reason) {
        err += `rmdir: failed to remove '${display}': ${reason}\n`;
        break;
      }
      delete state.nodes[path];
      if (verbose) out += `rmdir: removing directory, '${display}'\n`;
      if (!parents || !display.includes("/")) break;
      display = display.slice(0, display.lastIndexOf("/"));
      if (!display) break;
    }
  }
  return { out, err, code: err ? 1 : 0 };
}

// ---- diff ----------------------------------------------------------------------------------

function textLines(text: string) {
  return text === "" ? [] : text.replace(/\n$/, "").split("\n");
}

const range = (from: number, to: number) => (from === to ? String(from) : `${from},${to}`);

/** Normal-format diff between two texts, as `diff a b` prints it. */
function hunks(left: string[], right: string[]) {
  const table = Array.from({ length: left.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  let out = "";
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      i += 1;
      j += 1;
      continue;
    }
    const startI = i;
    const startJ = j;
    while ((i < left.length || j < right.length) && !(i < left.length && j < right.length && left[i] === right[j])) {
      if (j >= right.length || (i < left.length && table[i + 1][j] >= table[i][j + 1])) i += 1;
      else j += 1;
    }
    const removed = left.slice(startI, i);
    const added = right.slice(startJ, j);
    if (removed.length && added.length) out += `${range(startI + 1, i)}c${range(startJ + 1, j)}\n`;
    else if (removed.length) out += `${range(startI + 1, i)}d${startJ}\n`;
    else out += `${startI}a${range(startJ + 1, j)}\n`;
    out += removed.map((line) => `< ${line}\n`).join("");
    if (removed.length && added.length) out += "---\n";
    out += added.map((line) => `> ${line}\n`).join("");
  }
  return out;
}

export function diff(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("diff", flags, ["r", "recursive", "q", "brief"]);
  if (bad) return bad;
  if (operands.length < 2) return fail(`diff: missing operand after '${operands[operands.length - 1] ?? "diff"}'\n${TRY("diff")}`, 2);
  if (operands.length > 2) return fail(`diff: extra operand '${operands[2]}'\n${TRY("diff")}`, 2);
  const recursive = flags.has("r") || flags.has("recursive");
  const brief = flags.has("q") || flags.has("brief");
  let out = "";
  let err = "";
  let differs = false;

  const compare = (aName: string, aPath: string, bName: string, bPath: string, top: boolean) => {
    const a = lookup(state, aPath)?.node;
    const b = lookup(state, bPath)?.node;
    if (!a || !b) {
      err += `diff: ${!a ? aName : bName}: No such file or directory\n`;
      return;
    }
    if (a.type === "dir" && b.type === "dir") {
      const names = new Set([...children(state, lookup(state, aPath)!.path), ...children(state, lookup(state, bPath)!.path)].map(baseName));
      for (const name of [...names].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0))) {
        const inA = state.nodes[join(aPath, name)];
        const inB = state.nodes[join(bPath, name)];
        if (!inA || !inB) {
          out += `Only in ${!inA ? bName : aName}: ${name}\n`;
          differs = true;
          continue;
        }
        const left = lookup(state, join(aPath, name))?.node;
        const right = lookup(state, join(bPath, name))?.node;
        if (left?.type === "dir" && right?.type === "dir" && !recursive) {
          out += `Common subdirectories: ${join(aName, name)} and ${join(bName, name)}\n`;
          continue;
        }
        compare(join(aName, name), join(aPath, name), join(bName, name), join(bPath, name), false);
      }
      return;
    }
    if (a.type === "dir" || b.type === "dir") {
      out += `File '${aName}' is a ${a.type === "dir" ? "directory" : "regular file"} while file '${bName}' is a ${b.type === "dir" ? "directory" : "regular file"}\n`;
      differs = true;
      return;
    }
    const left = a.type === "file" ? a.content : "";
    const right = b.type === "file" ? b.content : "";
    if (left === right) return;
    differs = true;
    if (brief) out += `Files ${aName} and ${bName} differ\n`;
    else out += `${recursive && !top ? `diff -r ${aName} ${bName}\n` : ""}${hunks(textLines(left), textLines(right))}`;
  };
  compare(operands[0], resolve(state, operands[0]), operands[1], resolve(state, operands[1]), true);
  return { out, err, code: err ? 2 : differs ? 1 : 0 };
}

