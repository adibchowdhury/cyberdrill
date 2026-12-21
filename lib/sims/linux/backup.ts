import { CLOCK, baseName, canRead, canWriteDir, createNodes, lookup, newEntry, normalize, parentOf, resolve, size } from "./fs";
import type { Ctx, Result } from "./commands";
import type { BackupState, FsNode, MachineState } from "./types";

/**
 * Backup tools: tar (create, list, extract), rsync (local and over SSH to the backup server), ssh-keygen,
 * ssh-copy-id, flock and a one-command ssh to backup01. The backup server is a second, plain file system kept in
 * `state.backup.remote`, so everything saves and reloads with the machine. Nothing here leaves the browser.
 */

const ok = (out = ""): Result => ({ out, err: "", code: 0 });
const fail = (err: string, code = 1, out = ""): Result => ({ out, err, code });

export const BACKUP_COMMANDS = ["tar", "rsync", "ssh-keygen", "ssh-copy-id", "flock", "ssh"];
export const BACKUP_HOST = "backup01";
export const BACKUP_USER = "backup";
const REMOTE_HOME = `/home/${BACKUP_USER}`;
const AUTH_FILE = `${REMOTE_HOME}/.ssh/authorized_keys`;

type Nodes = Record<string, FsNode>;

const stateOf = (state: MachineState): BackupState => (state.backup ??= { remote: createRemote(), nextInode: 5_000_001, keys: 0 });

/** The backup server's file system: an Ubuntu tree with the backup account, its home and the backup folder. */
export function createRemote(): Nodes {
  const now = CLOCK.toISOString();
  const nodes = createNodes(BACKUP_USER, BACKUP_HOST);
  for (const path of Object.keys(nodes)) if (path.startsWith("/home/")) delete nodes[path];
  const dir = (mode = 0o755, owner = BACKUP_USER): FsNode => ({ type: "dir", owner, group: owner, mode, mtime: now });
  nodes["/home"] = dir(0o755, "root");
  nodes[REMOTE_HOME] = dir(0o750);
  nodes[`${REMOTE_HOME}/.ssh`] = dir(0o700);
  nodes[AUTH_FILE] = { type: "file", owner: BACKUP_USER, group: BACKUP_USER, mode: 0o600, mtime: now, content: "" };
  nodes["/srv"] = dir(0o755, "root");
  nodes["/srv/backups"] = dir(0o755);
  nodes["/srv/backups/web01"] = dir(0o755);
  return nodes;
}

const hash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
};
const b64 = (seed: string, length: number) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  let h = hash(seed) || 1;
  while (out.length < length) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    out += alphabet[(h >>> 8) % alphabet.length];
  }
  return out;
};

const homeOf = (state: MachineState) => (state.user === "root" ? "/root" : `/home/${state.user}`);

/** Whether a shell word is a glob such as *.tmp or .cache, matched against a path or file name. */
function globMatch(pattern: string, path: string) {
  const clean = pattern.replace(/\/+$/, "");
  const source = clean.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  const re = new RegExp(`(^|/)${source}$`);
  return re.test(path);
}

const groupDigits = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** Every path at or below `root` in a node map, parents first. */
const treeOf = (nodes: Nodes, root: string) =>
  Object.keys(nodes)
    .filter((key) => key === root || key.startsWith(root === "/" ? "/" : `${root}/`))
    .sort();

const typeChar = (node: FsNode) => (node.type === "dir" ? "d" : node.type === "link" ? "l" : "-");
const modeText = (node: FsNode) => {
  const bits = "rwxrwxrwx";
  let out = typeChar(node);
  for (let i = 0; i < 9; i += 1) out += node.mode & (1 << (8 - i)) ? bits[i] : "-";
  return out;
};

// ---- tar --------------------------------------------------------------------------------------

export type Member = { name: string; type: "dir" | "file" | "link"; mode: number; owner: string; group: string; mtime: string; content?: string; bulk?: number; target?: string };
type Compression = "none" | "gz" | "xz" | "bz2";

const MAGIC: Record<Compression, string> = {
  none: "ustar tar archive (simulated)",
  gz: "\u001f\u008b\b gzip-compressed tar archive (simulated)",
  xz: "\u00fd7zXZ xz-compressed tar archive (simulated)",
  bz2: "BZh bzip2-compressed tar archive (simulated)",
};
const SHRINK: Record<Compression, number> = { none: 1, gz: 0.4, xz: 0.28, bz2: 0.33 };

export function readArchive(node: FsNode): { comp: Compression; members: Member[] } | null {
  if (node.type !== "file") return null;
  const at = node.content.indexOf("\n");
  if (at < 0) return null;
  const comp = (Object.keys(MAGIC) as Compression[]).find((key) => MAGIC[key] === node.content.slice(0, at));
  if (!comp) return null;
  try {
    return { comp, members: JSON.parse(node.content.slice(at + 1)) as Member[] };
  } catch {
    return null;
  }
}

const COMP_TOOL: Record<Exclude<Compression, "none">, { tool: string }> = { gz: { tool: "gzip" }, xz: { tool: "xz" }, bz2: { tool: "bzip2" } };

const TAR_HELP = "Try 'tar --help' or 'tar --usage' for more information.\n";

function tarOptions(args: string[]) {
  const o = { c: false, t: false, x: false, v: false, p: false, comp: null as Compression | null, file: null as string | null, dir: null as string | null, excludes: [] as string[], names: [] as string[], bad: "" };
  const list = [...args];
  // The old style: the first word may be a bundle of letters without a dash.
  if (list[0] && !list[0].startsWith("-") && /^[ctxvfzJjpC]+$/.test(list[0])) list[0] = `-${list[0]}`;
  for (let i = 0; i < list.length; i += 1) {
    const word = list[i];
    if (word === "--") {
      o.names.push(...list.slice(i + 1));
      break;
    }
    if (word.startsWith("--")) {
      const [key, value] = word.slice(2).split("=");
      if (key === "create") o.c = true;
      else if (key === "list") o.t = true;
      else if (key === "extract" || key === "get") o.x = true;
      else if (key === "verbose") o.v = true;
      else if (key === "gzip" || key === "gunzip" || key === "ungzip") o.comp = "gz";
      else if (key === "xz") o.comp = "xz";
      else if (key === "bzip2") o.comp = "bz2";
      else if (key === "file") o.file = value ?? list[++i] ?? null;
      else if (key === "directory") o.dir = value ?? list[++i] ?? null;
      else if (key === "exclude") o.excludes.push(value ?? list[++i] ?? "");
      else if (["preserve-permissions", "same-permissions", "numeric-owner", "one-file-system"].includes(key)) {
        if (key !== "numeric-owner" && key !== "one-file-system") o.p = true;
      } else if (!o.bad) o.bad = `tar: unrecognized option '${word}'\n${TAR_HELP}`;
      continue;
    }
    if (word.startsWith("-") && word.length > 1) {
      for (let j = 1; j < word.length; j += 1) {
        const letter = word[j];
        const rest = word.slice(j + 1);
        if (letter === "f") {
          o.file = rest || list[++i] || null;
          break;
        }
        if (letter === "C") {
          o.dir = rest || list[++i] || null;
          break;
        }
        if (letter === "c") o.c = true;
        else if (letter === "t") o.t = true;
        else if (letter === "x") o.x = true;
        else if (letter === "v") o.v = true;
        else if (letter === "p") o.p = true;
        else if (letter === "z") o.comp = "gz";
        else if (letter === "J") o.comp = "xz";
        else if (letter === "j") o.comp = "bz2";
        else if (!o.bad) o.bad = `tar: invalid option -- '${letter}'\n${TAR_HELP}`;
      }
      continue;
    }
    o.names.push(word);
  }
  return o;
}

function runTar(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const o = tarOptions(args);
  if (o.bad) return fail(o.bad, 64);
  const modes = [o.c, o.t, o.x].filter(Boolean).length;
  if (modes === 0) return fail(`tar: You must specify one of the '-Acdtrux', '--delete' or '--test-label' options\n${TAR_HELP}`, 2);
  if (modes > 1) return fail(`tar: You may not specify more than one '-Acdtrux', '--delete' or '--test-label' option\n${TAR_HELP}`, 2);
  const base = o.dir ? resolve(state, o.dir) : state.cwd;
  if (o.dir && lookup(state, base)?.node.type !== "dir") return fail(`tar: ${o.dir}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, 2);

  if (o.c) {
    if (o.file === null || o.file === "-") return fail("tar: Refusing to write archive contents to terminal (missing -f option?)\ntar: Error is not recoverable: exiting now\n", 2);
    if (!o.names.length) return fail("tar: Cowardly refusing to create an empty archive\n" + TAR_HELP, 2);
    const archivePath = resolve(state, o.file);
    const members: Member[] = [];
    let out = "";
    let err = "";
    let removed = false;
    let failed = false;
    const add = (path: string, name: string) => {
      const node = state.nodes[path];
      if (!node) return;
      if (o.excludes.some((pattern) => globMatch(pattern, name))) return;
      if (path === archivePath) {
        err += "tar: " + name + ": file is the archive; not dumped\n";
        return;
      }
      if (node.type !== "link" && !canRead(state, node)) {
        err += `tar: ${name}: Cannot open: Permission denied\n`;
        failed = true;
        return;
      }
      const member: Member = { name: node.type === "dir" ? `${name}/` : name, type: node.type, mode: node.mode, owner: node.owner, group: node.group, mtime: node.mtime };
      if (node.type === "file") {
        member.content = node.content;
        if (node.bulk) member.bulk = node.bulk;
      } else if (node.type === "link") member.target = node.target;
      members.push(member);
      if (o.v) out += `${member.name}\n`;
      if (node.type === "dir") {
        const prefix = path === "/" ? "/" : `${path}/`;
        for (const child of Object.keys(state.nodes).filter((key) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/")).sort()) {
          add(child, `${name}/${baseName(child)}`);
        }
      }
    };
    for (const given of o.names) {
      const path = given.startsWith("/") ? normalize(given) : resolve({ ...state, cwd: base }, given);
      if (!state.nodes[path] && !lookup(state, path)) {
        err += `tar: ${given}: Cannot stat: No such file or directory\n`;
        failed = true;
        continue;
      }
      let name = given.replace(/\/+$/, "") || "/";
      if (name.startsWith("/")) {
        removed = true;
        name = name.replace(/^\/+/, "") || ".";
      }
      add(path, name);
    }
    if (removed) err = "tar: Removing leading `/' from member names\n" + err;
    if (!members.length && failed) return { out, err: err + "tar: Exiting with failure status due to previous errors\n", code: 2 };
    const comp = o.comp ?? "none";
    const body = `${MAGIC[comp]}\n${JSON.stringify(members)}`;
    const raw = members.reduce((sum, m) => sum + 512 + (m.content?.length ?? 0) + (m.bulk ?? 0), 1024);
    const parent = state.nodes[parentOf(archivePath)];
    if (!parent || parent.type !== "dir") return fail(`tar: ${o.file}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, 2);
    const existing = state.nodes[archivePath];
    if ((existing && existing.type === "file" && state.user !== "root" && !(existing.owner === state.user && (existing.mode & 0o200))) || (!existing && !canWriteDir(state, parent))) {
      return fail(`tar: ${o.file}: Cannot open: Permission denied\ntar: Error is not recoverable: exiting now\n`, 2);
    }
    const entry = newEntry(state, parent, "other");
    state.nodes[archivePath] = { type: "file", owner: existing?.owner ?? entry.owner, group: existing?.group ?? entry.group, mode: existing?.mode ?? entry.mode, mtime: CLOCK.toISOString(), content: body, bulk: Math.max(0, Math.ceil(raw * SHRINK[comp]) - body.length) };
    if (failed) err += "tar: Exiting with failure status due to previous errors\n";
    return { out, err, code: failed ? 2 : 0 };
  }

  // -t and -x read an archive.
  if (o.file === null || o.file === "-") return fail("tar: Refusing to read archive contents from terminal (missing -f option?)\ntar: Error is not recoverable: exiting now\n", 2);
  const found = lookup(state, resolve(state, o.file));
  if (!found) return fail(`tar: ${o.file}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, 2);
  if (found.node.type === "file" && !canRead(state, found.node)) return fail(`tar: ${o.file}: Cannot open: Permission denied\ntar: Error is not recoverable: exiting now\n`, 2);
  const archive = readArchive(found.node);
  if (!archive) return fail("tar: This does not look like a tar archive\ntar: Skipping to next header\ntar: Exiting with failure status due to previous errors\n", 2);
  if (o.comp && o.comp !== "none" && o.comp !== archive.comp) {
    const { tool } = COMP_TOOL[o.comp];
    return fail(`\n${tool}: stdin: not in ${tool} format\ntar: Child returned status 1\ntar: Error is not recoverable: exiting now\n`, 2);
  }
  const wanted = (name: string) => !o.names.length || o.names.some((given) => name === given || name === `${given}/` || name.startsWith(`${given.replace(/\/+$/, "")}/`));
  const picked = archive.members.filter((m) => wanted(m.name) && !o.excludes.some((pattern) => globMatch(pattern, m.name.replace(/\/$/, ""))));
  let err = "";
  let failed = false;
  for (const given of o.names) {
    if (!archive.members.some((m) => m.name === given || m.name === `${given}/` || m.name.startsWith(`${given.replace(/\/+$/, "")}/`))) {
      err += `tar: ${given}: Not found in archive\n`;
      failed = true;
    }
  }
  if (failed) err += "tar: Exiting with failure status due to previous errors\n";
  if (o.t) {
    let out = "";
    for (const m of picked) {
      if (o.v) {
        const length = m.type === "file" ? (m.content?.length ?? 0) + (m.bulk ?? 0) : 0;
        const stamp = m.mtime.slice(0, 16).replace("T", " ");
        out += `${modeText({ type: m.type, mode: m.mode } as FsNode)} ${m.owner}/${m.group} ${String(length).padStart(8)} ${stamp} ${m.name}\n`;
      } else out += `${m.name}\n`;
    }
    return { out, err, code: failed ? 2 : 0 };
  }
  // -x: members land under the chosen directory, as the user's own files unless root keeps the stored owners.
  let out = "";
  const keepOwner = state.user === "root";
  for (const m of picked) {
    const path = normalize(`${base}/${m.name}`);
    // Missing folders on the way are created, as tar does when only some members are extracted.
    const missing: string[] = [];
    for (let up = parentOf(path); up !== base && up.startsWith(`${base}/`) && !state.nodes[up]; up = parentOf(up)) missing.unshift(up);
    for (const folder of missing) {
      const above = state.nodes[parentOf(folder)];
      if (above?.type === "dir" && canWriteDir(state, above)) state.nodes[folder] = { type: "dir", owner: state.user, group: state.user, mode: 0o755 & ~(state.umask ?? 0o022), mtime: CLOCK.toISOString() };
    }
    const parent = state.nodes[parentOf(path)];
    if (!parent || parent.type !== "dir") {
      err += `tar: ${m.name}: Cannot open: No such file or directory\n`;
      failed = true;
      continue;
    }
    const existing = state.nodes[path];
    if (!existing && !canWriteDir(state, parent)) {
      err += `tar: ${m.name}: Cannot open: Permission denied\n`;
      failed = true;
      continue;
    }
    const owner = keepOwner ? m.owner : state.user;
    const group = keepOwner ? m.group : state.user;
    const mode = keepOwner || o.p ? m.mode : m.mode & ~(state.umask ?? 0o022);
    if (m.type === "dir") {
      if (!existing) state.nodes[path] = { type: "dir", owner, group, mode, mtime: m.mtime };
    } else if (m.type === "file") {
      state.nodes[path] = { type: "file", owner, group, mode, mtime: m.mtime, content: m.content ?? "", ...(m.bulk ? { bulk: m.bulk } : {}) };
    } else state.nodes[path] = { type: "link", owner, group, mode, mtime: m.mtime, target: m.target ?? "" };
    if (o.v) out += `${m.name}\n`;
  }
  return { out, err, code: failed ? 2 : 0 };
}

// ---- ssh --------------------------------------------------------------------------------------

type Login = { ok: true } | { ok: false; err: string };

/** The private key file named by `-i`, or the default keys of the current user. */
function keyCandidates(state: MachineState, identity: string | null) {
  if (identity) return [resolve(state, identity)];
  const dir = `${homeOf(state)}/.ssh`;
  return ["id_ed25519", "id_ecdsa", "id_rsa"].map((name) => `${dir}/${name}`);
}

/** Tries to log in to backup01 with the key files the client would offer. Mirrors the messages OpenSSH prints. */
function login(state: MachineState, user: string, host: string, identity: string | null): Login {
  if (host !== BACKUP_HOST) return { ok: false, err: `ssh: Could not resolve hostname ${host}: Name or service not known\n` };
  let err = "";
  const remote = stateOf(state).remote;
  const authorised = remote[AUTH_FILE]?.type === "file" ? (remote[AUTH_FILE] as { content: string }).content : "";
  for (const path of keyCandidates(state, identity)) {
    const priv = state.nodes[path];
    if (!priv || priv.type !== "file") {
      if (identity) err += `Warning: Identity file ${identity} not accessible: No such file or directory.\n`;
      continue;
    }
    if (priv.mode & 0o077) {
      err += `@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nPermissions 0${(priv.mode & 0o777).toString(8)} for '${identity ?? path}' are too open.\nIt is required that your private key files are NOT accessible by others.\nThis private key will be ignored.\nLoad key "${identity ?? path}": bad permissions\n`;
      continue;
    }
    const pub = state.nodes[`${path}.pub`];
    if (!pub || pub.type !== "file") continue;
    const key = pub.content.trim().split(/\s+/).slice(0, 2).join(" ");
    if (key && authorised.split("\n").some((line) => line.trim().split(/\s+/).slice(0, 2).join(" ") === key)) return { ok: true };
  }
  if (user !== BACKUP_USER) return { ok: false, err: err + `${user}@${host}: Permission denied (publickey,password).\n` };
  return { ok: false, err: err + `${user}@${host}: Permission denied (publickey,password).\n` };
}

/** Pulls `-i KEY` out of an ssh command line such as `ssh -i /root/.ssh/backup_key`. */
function identityOf(command: string | null) {
  if (!command) return { identity: null as string | null, ok: true };
  const words = command.trim().split(/\s+/);
  if (words[0] !== "ssh") return { identity: null, ok: false };
  const at = words.indexOf("-i");
  return { identity: at >= 0 ? (words[at + 1] ?? null) : null, ok: true };
}

const quoteWord = (word: string) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`);

function runSsh(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  let identity: string | null = null;
  const rest = [...args];
  while (rest.length && rest[0].startsWith("-")) {
    const flag = rest.shift() as string;
    if (flag === "-i") identity = rest.shift() ?? null;
    else if (["-o", "-p", "-l", "-F"].includes(flag)) rest.shift();
  }
  const target = rest.shift();
  if (!target) return fail("usage: ssh [-i identity_file] [user@]hostname [command]\n", 255);
  const at = target.indexOf("@");
  const user = at >= 0 ? target.slice(0, at) : state.user;
  const host = at >= 0 ? target.slice(at + 1) : target;
  const result = login(state, user, host, identity);
  if (!result.ok) return fail(result.err, 255);
  if (!rest.length) return fail("This simulation runs one command per ssh call. Give a command, for example: ssh backup@backup01 ls /srv/backups\n", 1);
  const backup = stateOf(state);
  const child: MachineState = JSON.parse(JSON.stringify(state));
  child.backup = undefined;
  child.nodes = backup.remote;
  child.hostname = BACKUP_HOST;
  child.user = BACKUP_USER;
  child.cwd = REMOTE_HOME;
  child.vars = { HOME: { value: REMOTE_HOME, exported: true }, USER: { value: BACKUP_USER, exported: true }, PATH: state.vars.PATH ?? { value: "/usr/bin:/bin", exported: true } };
  child.aliases = {};
  child.umask = undefined;
  child.shells = undefined;
  child.nfs = undefined;
  child.disks = undefined;
  const result2 = ctx.runChild(child, rest.map(quoteWord).join(" "), ctx.stdin);
  backup.remote = child.nodes;
  return result2;
}

// ---- ssh-keygen and ssh-copy-id --------------------------------------------------------------

function runKeygen(state: MachineState, args: string[]): Result {
  let type = "ed25519";
  let file: string | null = null;
  let passphrase: string | null = null;
  let comment = `${state.user}@${state.hostname}`;
  for (let i = 0; i < args.length; i += 1) {
    const word = args[i];
    if (word === "-t") type = args[++i] ?? type;
    else if (word === "-f") file = args[++i] ?? null;
    else if (word === "-N") passphrase = args[++i] ?? "";
    else if (word === "-C") comment = args[++i] ?? comment;
    else if (word === "-b") i += 1;
    else if (word === "-q") continue;
    else return fail(`ssh-keygen: unknown option -- ${word.replace(/^-+/, "")}\nusage: ssh-keygen [-q] [-b bits] [-C comment] [-f output_keyfile] [-N new_passphrase]\n                  [-t dsa | ecdsa | ecdsa-sk | ed25519 | ed25519-sk | rsa]\n`, 1);
  }
  if (!["ed25519", "rsa", "ecdsa"].includes(type)) return fail(`unknown key type ${type}\n`, 1);
  if (file === null || passphrase === null) return fail("ssh-keygen: this simulation cannot answer prompts. Give the key file and an empty passphrase on the command line: ssh-keygen -t ed25519 -f <file> -N ''\n", 1);
  const path = resolve(state, file);
  const parent = parentOf(path);
  if (state.nodes[path]) return fail("", 1, `${file} already exists.\nOverwrite (y/n)? `);
  const dir = state.nodes[parent];
  const now = CLOCK.toISOString();
  if (!dir && baseName(parent) === ".ssh" && state.nodes[parentOf(parent)]?.type === "dir") state.nodes[parent] = { type: "dir", owner: state.user, group: state.user, mode: 0o700, mtime: now };
  else if (!dir || dir.type !== "dir") return fail(`Saving key "${file}" failed: No such file or directory\n`, 255, `Generating public/private ${type} key pair.\n`);
  const backup = stateOf(state);
  backup.keys += 1;
  const seed = `${path}:${backup.keys}`;
  const body = type === "ed25519" ? `AAAAC3NzaC1lZDI1NTE5AAAAI${b64(seed, 43)}` : `AAAAB3NzaC1yc2EAAAADAQABAAABgQ${b64(seed, 90)}`;
  const label = type === "ed25519" ? "ssh-ed25519" : type === "rsa" ? "ssh-rsa" : "ecdsa-sha2-nistp256";
  const fingerprint = b64(`${seed}:fp`, 43);
  state.nodes[path] = { type: "file", owner: state.user, group: state.user, mode: 0o600, mtime: now, content: `-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\n${b64(seed + "a", 70)}\n${b64(seed + "b", 70)}\n-----END OPENSSH PRIVATE KEY-----\n` };
  state.nodes[`${path}.pub`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: `${label} ${body} ${comment}\n` };
  const bar = type === "ed25519" ? "[ED25519 256]" : "[RSA 3072]";
  const top = `+--${bar}--+`;
  const out =
    `Generating public/private ${type} key pair.\nYour identification has been saved in ${file}\nYour public key has been saved in ${file}.pub\nThe key fingerprint is:\nSHA256:${fingerprint} ${comment}\nThe key's randomart image is:\n${top}\n|        .o+*B=.  |\n|       . .+*oo+  |\n|        o .o.= . |\n|       . o  o+ . |\n|        S  .o.o  |\n|         .  .*   |\n|          . =.o  |\n|           ..E+  |\n|           .o=oo |\n+----[SHA256]-----+\n`;
  return ok(out);
}

function runCopyId(state: MachineState, args: string[]): Result {
  let identity: string | null = null;
  let target: string | null = null;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "-i") identity = args[++i] ?? null;
    else if (args[i].startsWith("-")) continue;
    else target = args[i];
  }
  if (!target) return fail("Usage: /usr/bin/ssh-copy-id [-h|-?|-f|-n|-s] [-i [identity_file]] [-p port] [-F alternative ssh_config_file] [[-o <ssh -o options>] ...] [user@]hostname\n", 1);
  const at = target.indexOf("@");
  const user = at >= 0 ? target.slice(0, at) : state.user;
  const host = at >= 0 ? target.slice(at + 1) : target;
  if (host !== BACKUP_HOST) return fail(`ssh: Could not resolve hostname ${host}: Name or service not known\n`, 255);
  const candidates = identity ? [resolve(state, identity.endsWith(".pub") ? identity : `${identity}.pub`)] : keyCandidates(state, null).map((p) => `${p}.pub`);
  const pubPath = candidates.find((p) => state.nodes[p]?.type === "file");
  if (!pubPath) return fail(`/usr/bin/ssh-copy-id: ERROR: No identities found\n`, 1, "");
  const pub = (state.nodes[pubPath] as { content: string }).content.trim();
  const shown = identity ? identity : pubPath;
  const head = `/usr/bin/ssh-copy-id: INFO: Source of key(s) to be installed: "${shown}"\n`;
  if (user !== BACKUP_USER) return fail(`${user}@${host}: Permission denied (publickey,password).\n`, 1, head);
  const remote = stateOf(state).remote;
  const file = remote[AUTH_FILE] as { type: "file"; content: string };
  const key = pub.split(/\s+/).slice(0, 2).join(" ");
  const already = file.content.split("\n").some((line) => line.trim().split(/\s+/).slice(0, 2).join(" ") === key);
  const probe = `/usr/bin/ssh-copy-id: INFO: attempting to log in with the new key(s), to filter out any that are already installed\n`;
  if (already) return ok(`${head}${probe}\n/usr/bin/ssh-copy-id: WARNING: All keys were skipped because they already exist on the remote system.\n\t\t(if you think this is a mistake, you may want to use -f option)\n\n`);
  file.content += `${pub}\n`;
  const ssh = identity ? `ssh -i ${identity.replace(/\.pub$/, "")} '${user}@${host}'` : `ssh '${user}@${host}'`;
  return ok(`${head}${probe}/usr/bin/ssh-copy-id: INFO: 1 key(s) remain to be installed -- if you are prompted now it is to install the new keys\n\nNumber of key(s) added: 1\n\nNow try logging into the machine, with:   "${ssh}"\nand check to make sure that only the key(s) you wanted were added.\n\n`);
}

// ---- flock ------------------------------------------------------------------------------------

function runFlock(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const rest = [...args];
  while (rest.length && rest[0].startsWith("-") && rest[0] !== "--") {
    const flag = rest.shift() as string;
    if (flag === "-w" || flag === "-E" || flag === "-c") rest.shift();
    else if (!["-n", "--nonblock", "-x", "--exclusive", "-s", "--shared", "-u", "-o", "--close"].includes(flag) && !flag.startsWith("--timeout") && !flag.startsWith("--conflict-exit-code")) {
      return fail(`flock: unrecognized option '${flag}'\nTry 'flock --help' for more information.\n`, 64);
    }
  }
  const lock = rest.shift();
  if (!lock) return fail("flock: requires file descriptor, file or directory\nTry 'flock --help' for more information.\n", 64);
  if (!rest.length) return fail("flock: the command is missing\nTry 'flock --help' for more information.\n", 64);
  const path = resolve(state, lock);
  if (!state.nodes[path]) {
    const parent = state.nodes[parentOf(path)];
    if (!parent || parent.type !== "dir") return fail(`flock: cannot open lock file ${lock}: No such file or directory\n`, 1);
    if (!canWriteDir(state, parent)) return fail(`flock: cannot open lock file ${lock}: Permission denied\n`, 1);
    state.nodes[path] = { type: "file", owner: state.user, group: state.user, mode: 0o644 & ~(state.umask ?? 0o022), mtime: CLOCK.toISOString(), content: "" };
  }
  return ctx.runChild(state, rest.map(quoteWord).join(" "), ctx.stdin);
}

// ---- rsync ------------------------------------------------------------------------------------

type Place = { remote: boolean; path: string; slash: boolean; raw: string; host?: string; user?: string };

function place(state: MachineState, text: string): Place {
  const colon = text.indexOf(":");
  if (colon > 0 && !text.slice(0, colon).includes("/")) {
    const spec = text.slice(0, colon);
    const at = spec.indexOf("@");
    const host = at >= 0 ? spec.slice(at + 1) : spec;
    const user = at >= 0 ? spec.slice(0, at) : state.user;
    const path = text.slice(colon + 1);
    return { remote: true, path: normalize(path.startsWith("/") ? path : `${REMOTE_HOME}/${path}`), slash: path.endsWith("/"), raw: text, host, user };
  }
  return { remote: false, path: resolve(state, text.replace(/\/+$/, "") || "/"), slash: text.endsWith("/"), raw: text };
}

const RSYNC_VERSION = "3.2.7";

function runRsync(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  const o = { a: false, v: false, n: false, r: false, t: false, c: false, del: false, z: false, h: false, progress: false, e: null as string | null, linkDest: null as string | null, excludes: [] as string[], operands: [] as string[], bad: "" };
  for (let i = 0; i < args.length; i += 1) {
    const word = args[i];
    if (word.startsWith("--")) {
      const [key, value] = word.slice(2).split("=");
      if (key === "delete" || key === "delete-after" || key === "delete-before" || key === "delete-delay") o.del = true;
      else if (key === "dry-run") o.n = true;
      else if (key === "archive") o.a = true;
      else if (key === "verbose") o.v = true;
      else if (key === "recursive") o.r = true;
      else if (key === "times") o.t = true;
      else if (key === "checksum") o.c = true;
      else if (key === "compress") o.z = true;
      else if (key === "human-readable") o.h = true;
      else if (key === "progress" || key === "info" || key === "stats") o.progress = true;
      else if (key === "link-dest") o.linkDest = value ?? args[++i] ?? null;
      else if (key === "exclude") o.excludes.push(value ?? args[++i] ?? "");
      else if (key === "rsh") o.e = value ?? args[++i] ?? null;
      else if (key === "bwlimit") {
        if (value === undefined) i += 0;
      } else if (["partial", "numeric-ids", "hard-links", "acls", "xattrs", "perms", "owner", "group", "links", "one-file-system", "backup", "quiet", "itemize-changes"].includes(key)) continue;
      else if (key === "backup-dir") continue;
      else if (!o.bad) o.bad = `rsync: [client] unrecognized option '${word}'\nrsync error: syntax or usage error (code 1) at main.c(1794) [client=${RSYNC_VERSION}]\n`;
      continue;
    }
    if (word.startsWith("-") && word.length > 1) {
      for (let j = 1; j < word.length; j += 1) {
        const letter = word[j];
        if (letter === "e") {
          o.e = word.slice(j + 1) || args[++i] || null;
          break;
        }
        if (letter === "a") o.a = true;
        else if (letter === "v") o.v = true;
        else if (letter === "n") o.n = true;
        else if (letter === "r") o.r = true;
        else if (letter === "t") o.t = true;
        else if (letter === "c") o.c = true;
        else if (letter === "z") o.z = true;
        else if (letter === "h") o.h = true;
        else if ("pgoDlHAXuiPWxqS".includes(letter)) continue;
        else if (!o.bad) o.bad = `rsync: [client] unknown option -- ${letter}\nrsync error: syntax or usage error (code 1) at main.c(1794) [client=${RSYNC_VERSION}]\n`;
      }
      continue;
    }
    o.operands.push(word);
  }
  if (o.bad) return fail(o.bad, 1);
  if (o.operands.length < 2) {
    return fail(o.operands.length ? "rsync: [client] requires a destination as well as a source (or the --list-only option)\n" : "Usage: rsync [OPTION]... SRC [SRC]... DEST\n  or   rsync [OPTION]... SRC [SRC]... [USER@]HOST:DEST\n  or   rsync [OPTION]... [USER@]HOST:SRC [DEST]\nThe ':' usages connect via remote shell, while '::' & 'rsync://' usages connect to an rsync daemon.\n", 1);
  }
  const recursive = o.a || o.r;
  const preserveTime = o.a || o.t;
  const dest = place(state, o.operands[o.operands.length - 1]);
  const sources = o.operands.slice(0, -1).map((text) => place(state, text));
  if (sources.some((s) => s.remote) && dest.remote) return fail("The source and destination cannot both be remote.\nrsync error: syntax or usage error (code 1) at main.c(1409) [client=" + RSYNC_VERSION + "]\n", 1);
  const backup = stateOf(state);
  const remotePlace = [dest, ...sources].find((p) => p.remote);
  if (remotePlace) {
    const shell = identityOf(o.e);
    if (!shell.ok) return fail(`rsync: remote shell "${o.e}" is not available in this simulation; use ssh\n`, 1);
    const result = login(state, remotePlace.user ?? state.user, remotePlace.host ?? "", shell.identity);
    if (!result.ok) return fail(`${result.err}rsync: connection unexpectedly closed (0 bytes received so far) [${dest.remote ? "sender" : "Receiver"}]\nrsync error: unexplained error (code 255) at io.c(231) [${dest.remote ? "sender" : "Receiver"}=${RSYNC_VERSION}]\n`, 255);
  }
  const sideOf = (p: Place): Nodes => (p.remote ? backup.remote : state.nodes);
  const dnodes = sideOf(dest);

  let out = "";
  let err = "";
  let problems = 0;
  let total = 0;
  let sent = 0;
  const listed: string[] = [];
  const linkBase = o.linkDest ? normalize(o.linkDest.startsWith("/") ? o.linkDest : `${dest.path}/${o.linkDest}`) : null;
  const destIsDir = dnodes[dest.path]?.type === "dir";
  if (sources.length > 1 && !destIsDir && !dest.slash) return fail("ERROR: destination must be a directory when copying more than 1 file\nrsync error: errors selecting input/output files, dirs (code 3) at main.c(814) [Receiver=" + RSYNC_VERSION + "]\n", 3);

  for (const source of sources) {
    const snodes = sideOf(source);
    const lookupIn = (nodes: Nodes, path: string) => {
      let current = path;
      for (let hops = 0; hops < 8; hops += 1) {
        const node = nodes[current];
        if (!node) return null;
        if (node.type !== "link") return { path: current, node };
        current = node.target.startsWith("/") ? normalize(node.target) : normalize(`${parentOf(current)}/${node.target}`);
      }
      return null;
    };
    const start = lookupIn(snodes, source.path);
    if (!start) {
      err += `rsync: [sender] link_stat "${source.path}" failed: No such file or directory (2)\n`;
      problems += 1;
      continue;
    }
    const isDir = start.node.type === "dir";
    if (isDir && !recursive) {
      out += `skipping directory ${source.slash ? "." : baseName(source.path)}\n`;
      continue;
    }
    // Where this source lands: its contents go straight into dest with a trailing slash, otherwise a folder of its own name.
    let root: string;
    let rel: string;
    if (isDir && source.slash) {
      root = dest.path;
      rel = "";
    } else if (isDir) {
      root = destIsDir || dest.slash || sources.length > 1 ? normalize(`${dest.path}/${baseName(source.path)}`) : dest.path;
      rel = `${baseName(source.path)}/`;
    } else {
      root = destIsDir || dest.slash ? normalize(`${dest.path}/${baseName(source.path)}`) : dest.path;
      rel = baseName(source.path);
    }
    // Create the destination directory (only the last component, as rsync does).
    const makeDir = (path: string, from: FsNode | null) => {
      if (dnodes[path]) return null;
      const parent = dnodes[parentOf(path)];
      if (o.n) return null;
      if (!parent || parent.type !== "dir") return `rsync: [Receiver] mkdir "${path}" failed: No such file or directory (2)\n`;
      if (!dest.remote && !canWriteDir(state, parent)) return `rsync: [Receiver] mkdir "${path}" failed: Permission denied (13)\n`;
      if (!o.n) {
        const mine = dest.remote ? BACKUP_USER : state.user;
        const keep = !dest.remote && state.user === "root" && o.a && from;
        dnodes[path] = { type: "dir", owner: keep ? from.owner : mine, group: keep ? from.group : mine, mode: from ? from.mode : 0o755, mtime: from && preserveTime ? from.mtime : CLOCK.toISOString() };
      }
      return null;
    };
    if (root !== dest.path && !dnodes[dest.path] && (dest.slash || sources.length > 1)) {
      const problem = makeDir(dest.path, null);
      if (problem) {
        err += problem + `rsync error: error in file IO (code 11) at main.c(804) [Receiver=${RSYNC_VERSION}]\n`;
        return { out, err, code: 11 };
      }
    }
    if (isDir) {
      const problem = makeDir(root, start.node);
      if (problem) {
        err += problem + `rsync error: error in file IO (code 11) at main.c(804) [Receiver=${RSYNC_VERSION}]\n`;
        return { out, err, code: 11 };
      }
    }
    const items: { from: string; to: string; name: string }[] = [];
    if (isDir) {
      items.push({ from: start.path, to: root, name: source.slash ? "./" : rel });
      for (const path of treeOf(snodes, start.path)) {
        if (path === start.path) continue;
        const sub = path.slice(start.path.length + 1);
        if (o.excludes.some((pattern) => globMatch(pattern, sub) || globMatch(pattern, baseName(path)))) continue;
        // An excluded folder hides everything below it.
        const parts = sub.split("/");
        if (parts.slice(0, -1).some((_, index) => o.excludes.some((pattern) => globMatch(pattern, parts.slice(0, index + 1).join("/")) || globMatch(pattern, parts[index])))) continue;
        items.push({ from: path, to: `${root}/${sub}`, name: `${rel}${sub}` });
      }
    } else items.push({ from: start.path, to: root, name: rel });

    for (const item of items) {
      const node = snodes[item.from];
      if (!node) continue;
      if (!source.remote && node.type !== "link" && !canRead(state, node)) {
        err += node.type === "dir" ? `rsync: [sender] opendir "${item.from}" failed: Permission denied (13)\n` : `rsync: [sender] send_files failed to open "${item.from}": Permission denied (13)\n`;
        problems += 1;
        continue;
      }
      if (node.type === "dir") {
        if (item.to !== root) {
          if (!dnodes[item.to]) {
            const problem = makeDir(item.to, node);
            if (problem) {
              err += problem;
              problems += 1;
              continue;
            }
            listed.push(`${item.name}/`);
          }
        } else if (!dnodes[item.to] || item.name === "./") {
          if (dnodes[item.to]?.type === "dir" && preserveTime && !o.n) (dnodes[item.to] as FsNode).mtime = node.mtime;
          listed.push(item.name);
        }
        continue;
      }
      const parent = dnodes[parentOf(item.to)];
      if (!o.n && (!parent || parent.type !== "dir")) {
        err += `rsync: [Receiver] mkstemp "${item.to}" failed: No such file or directory (2)\n`;
        problems += 1;
        continue;
      }
      if (!o.n && parent && !dest.remote && !canWriteDir(state, parent)) {
        err += `rsync: [Receiver] mkstemp "${parentOf(item.to)}/.${baseName(item.to)}.XXXXXX" failed: Permission denied (13)\n`;
        problems += 1;
        continue;
      }
      const length = node.type === "file" ? size(node) : node.target.length;
      total += length;
      const existing = dnodes[item.to];
      const same = (a: FsNode | undefined, b: FsNode) => !!a && a.type === b.type && (a.type !== "file" || (b.type === "file" && a.content === b.content && (a.bulk ?? 0) === (b.bulk ?? 0))) && (a.type !== "link" || (b.type === "link" && a.target === b.target)) && (!preserveTime || a.mtime === b.mtime) && a.mode === b.mode;
      if (same(existing, node)) continue;
      // A copy in the --link-dest folder that matches becomes a hard link and is not sent.
      if (linkBase && node.type === "file") {
        const sub = item.to.slice(root.length + 1);
        const prior = dnodes[`${linkBase}/${sub}`];
        if (prior && prior.type === "file" && same(prior, node)) {
          if (!o.n) {
            if (prior.inode === undefined) prior.inode = backup.nextInode++;
            dnodes[item.to] = { ...prior, inode: prior.inode };
          }
          continue;
        }
      }
      sent += length;
      listed.push(item.name);
      if (o.n) continue;
      const mine = dest.remote ? BACKUP_USER : state.user;
      const keep = !dest.remote && state.user === "root" && o.a;
      const base = { owner: keep ? node.owner : mine, group: keep ? node.group : mine, mtime: preserveTime ? node.mtime : CLOCK.toISOString(), mode: node.mode };
      if (node.type === "file") dnodes[item.to] = { type: "file", ...base, content: node.content, ...(node.bulk ? { bulk: node.bulk } : {}) };
      else dnodes[item.to] = { type: "link", ...base, target: (node as { target: string }).target };
    }

    // --delete removes what the source no longer has.
    if (o.del && isDir && recursive) {
      const kept = new Set(items.map((i) => i.to));
      for (const path of treeOf(dnodes, root).reverse()) {
        if (path === root || kept.has(path)) continue;
        const sub = path.slice(root.length + 1);
        if (o.excludes.some((pattern) => globMatch(pattern, sub) || globMatch(pattern, baseName(path)))) continue;
        listed.push(`deleting ${rel}${sub}${dnodes[path].type === "dir" ? "/" : ""}`);
        if (!o.n) delete dnodes[path];
      }
    }
  }

  if (o.v || o.progress) {
    out += (o.n && !o.v ? "" : "sending incremental file list\n") + listed.map((line) => `${line}\n`).join("");
    const wire = Math.ceil(sent * (o.z ? 0.5 : 1)) + 36 + listed.length * 24;
    const rate = Math.max(1, Math.floor(wire * 1.1));
    out += `\nsent ${groupDigits(wire)} bytes  received ${groupDigits(19 + listed.length * 6)} bytes  ${groupDigits(rate)}.00 bytes/sec\ntotal size is ${groupDigits(total)}  speedup is ${(total / Math.max(1, wire)).toFixed(2)}${o.n ? " (DRY RUN)" : ""}\n`;
  }
  if (problems) {
    err += `rsync error: some files/attrs were not transferred (see previous errors) (code 23) at main.c(1338) [${remotePlace && sources.some((s) => s.remote) ? "Receiver" : "sender"}=${RSYNC_VERSION}]\n`;
    return { out, err, code: 23 };
  }
  return { out, err, code: 0 };
}

export function runBackupCommand(ctx: Ctx, name: string, args: string[]): Result | null {
  switch (name) {
    case "tar":
      return runTar(ctx, args);
    case "rsync":
      return runRsync(ctx, args);
    case "ssh-keygen":
      return runKeygen(ctx.state, args);
    case "ssh-copy-id":
      return runCopyId(ctx.state, args);
    case "flock":
      return runFlock(ctx, args);
    case "ssh":
      return runSsh(ctx, args);
    default:
      return null;
  }
}

/** The backup server's file system, created on first use. Used by the project's seed and checks. */
export function remoteNodes(state: MachineState): Nodes {
  return stateOf(state).remote;
}
