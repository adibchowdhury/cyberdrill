import { CLOCK, canRead, lookup } from "./fs";
import { parse, badFlag } from "./commands";
import type { Result } from "./commands";
import type { MachineState } from "./types";

/**
 * Users and groups. The account database is the three plain-text files the lessons teach
 * (/etc/passwd, /etc/shadow, /etc/group), so everything a learner reads with cat, grep or getent
 * is the same data the commands change. Nothing else holds account state.
 */

export type PasswdEntry = { name: string; uid: number; gid: number; gecos: string; home: string; shell: string };
export type GroupEntry = { name: string; gid: number; members: string[] };
export type ShadowEntry = { name: string; hash: string; lastchg: string; min: string; max: string; warn: string; inactive: string; expire: string };

export type Db = { passwd: PasswdEntry[]; group: GroupEntry[]; shadow: ShadowEntry[] };

const PASSWD = "/etc/passwd";
const GROUP = "/etc/group";
const SHADOW = "/etc/shadow";
const SKEL = "/etc/skel";

const ok = (out = ""): Result => ({ out, err: "", code: 0 });
const fail = (err: string, code = 1): Result => ({ out: "", err, code });

const contentOf = (state: MachineState, path: string) => {
  const node = state.nodes[path];
  return node?.type === "file" ? node.content : "";
};
const rows = (text: string) => text.split("\n").filter((line) => line.trim() !== "");

export function readDb(state: MachineState): Db {
  const passwd = rows(contentOf(state, PASSWD)).map((line) => {
    const f = line.split(":");
    return { name: f[0], uid: Number(f[2]), gid: Number(f[3]), gecos: f[4] ?? "", home: f[5] ?? "", shell: f[6] ?? "" };
  });
  const group = rows(contentOf(state, GROUP)).map((line) => {
    const f = line.split(":");
    return { name: f[0], gid: Number(f[2]), members: (f[3] ?? "").split(",").filter(Boolean) };
  });
  const shadow = rows(contentOf(state, SHADOW)).map((line) => {
    const f = line.split(":");
    return { name: f[0], hash: f[1] ?? "", lastchg: f[2] ?? "", min: f[3] ?? "", max: f[4] ?? "", warn: f[5] ?? "", inactive: f[6] ?? "", expire: f[7] ?? "" };
  });
  return { passwd, group, shadow };
}

function put(state: MachineState, path: string, text: string, mode: number, group: string) {
  const old = state.nodes[path];
  state.nodes[path] = { type: "file", owner: "root", group, mode: old?.mode ?? mode, mtime: CLOCK.toISOString(), content: text };
}

export function writeDb(state: MachineState, db: Db) {
  put(state, PASSWD, db.passwd.map((e) => `${e.name}:x:${e.uid}:${e.gid}:${e.gecos}:${e.home}:${e.shell}\n`).join(""), 0o644, "root");
  put(state, GROUP, db.group.map((e) => `${e.name}:x:${e.gid}:${e.members.join(",")}\n`).join(""), 0o644, "root");
  put(state, SHADOW, db.shadow.map((e) => `${e.name}:${e.hash}:${e.lastchg}:${e.min}:${e.max}:${e.warn}:${e.inactive}:${e.expire}:\n`).join(""), 0o640, "shadow");
}

export const todayInDays = () => Math.floor(CLOCK.getTime() / 86_400_000);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");
const longDate = (days: number) => {
  const d = new Date(days * 86_400_000);
  return `${MONTHS[d.getUTCMonth()]} ${two(d.getUTCDate())}, ${d.getUTCFullYear()}`;
};
const shortDate = (days: number) => {
  const d = new Date(days * 86_400_000);
  return `${two(d.getUTCMonth() + 1)}/${two(d.getUTCDate())}/${d.getUTCFullYear()}`;
};

/** A date (YYYY-MM-DD) or a plain number of days since 1 January 1970. Returns null when it is neither. */
function parseDays(text: string): number | null {
  if (/^-?\d+$/.test(text)) return Number(text);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(time) ? null : Math.floor(time / 86_400_000);
}

/** System accounts take the highest free id up to 999 (SYS_UID_MAX), going down. */
const freeSystemId = (ids: number[]) => {
  let id = 999;
  while (ids.includes(id) && id > 100) id -= 1;
  return id;
};

const nextId = (ids: number[]) => Math.max(999, ...ids.filter((n) => n >= 1000 && n <= 60000)) + 1;

// ---- creating users and groups ---------------------------------------------------------------

export type NewUser = { system?: boolean; name: string; uid?: number; primary?: string; groups?: string[]; comment?: string; home?: string; shell?: string; createHome?: boolean };

/** Creates an account the way useradd does. Returns an error result when it must stop. */
export function createUser(state: MachineState, spec: NewUser): Result {
  const db = readDb(state);
  const name = spec.name;
  if (!/^[a-z_][a-z0-9_-]*\$?$/.test(name) || name.length > 32) return fail(`useradd: invalid user name '${name}'\n`, 3);
  if (db.passwd.some((u) => u.name === name)) return fail(`useradd: user '${name}' already exists\n`, 9);
  let uid = spec.system ? freeSystemId(db.passwd.map((u) => u.uid)) : nextId(db.passwd.map((u) => u.uid));
  if (spec.uid !== undefined) {
    if (db.passwd.some((u) => u.uid === spec.uid)) return fail(`useradd: UID ${spec.uid} is not unique\n`, 4);
    uid = spec.uid;
  }
  const extra: GroupEntry[] = [];
  for (const g of spec.groups ?? []) {
    const found = db.group.find((e) => e.name === g || String(e.gid) === g);
    if (!found) return fail(`useradd: group '${g}' does not exist\n`, 6);
    extra.push(found);
  }
  let gid: number;
  if (spec.primary !== undefined) {
    const found = db.group.find((e) => e.name === spec.primary || String(e.gid) === spec.primary);
    if (!found) return fail(`useradd: group '${spec.primary}' does not exist\n`, 6);
    gid = found.gid;
  } else {
    if (db.group.some((e) => e.name === name)) return fail(`useradd: group ${name} exists - if you want to add this user to that group, use -g.\n`, 9);
    const gids = db.group.map((e) => e.gid);
    gid = gids.includes(uid) ? (spec.system ? freeSystemId(gids) : nextId(gids)) : uid;
    db.group.push({ name, gid, members: [] });
  }
  for (const g of extra) {
    const entry = db.group.find((e) => e.name === g.name)!;
    if (!entry.members.includes(name)) entry.members.push(name);
  }
  const home = spec.home ?? `/home/${name}`;
  db.passwd.push({ name, uid, gid, gecos: spec.comment ?? "", home, shell: spec.shell ?? "/bin/sh" });
  db.shadow.push({ name, hash: "!", lastchg: String(todayInDays()), min: "0", max: "99999", warn: "7", inactive: "", expire: "" });
  writeDb(state, db);

  let err = "";
  if (spec.createHome) {
    const groupName = db.group.find((e) => e.gid === gid)?.name ?? name;
    const now = CLOCK.toISOString();
    if (state.nodes[home]) {
      err = `useradd: warning: the home directory ${home} already exists.\nuseradd: Not copying any file from skel directory into it.\n`;
    } else {
      state.nodes[home] = { type: "dir", owner: name, group: groupName, mode: 0o750, mtime: now };
      for (const [path, node] of Object.entries(state.nodes)) {
        if (!path.startsWith(`${SKEL}/`) || path.slice(SKEL.length + 1).includes("/")) continue;
        state.nodes[`${home}/${path.slice(SKEL.length + 1)}`] = { ...node, owner: name, group: groupName, mtime: now } as typeof node;
      }
    }
  }
  return { out: "", err, code: 0 };
}

// ---- helpers shared by the commands ----------------------------------------------------------

const needRoot = (state: MachineState, cmd: string, file = "/etc/passwd"): Result | null =>
  state.user === "root" ? null : fail(`${cmd}: Permission denied.\n${cmd}: cannot lock ${file}; try again later.\n`, 1);

/** Group ids and names a user belongs to: the primary group first, then the others in /etc/group order. */
export function groupsOf(db: Db, user: PasswdEntry) {
  const primary = db.group.find((g) => g.gid === user.gid);
  const list = [primary ?? { name: String(user.gid), gid: user.gid, members: [] }];
  for (const g of db.group) if (g.members.includes(user.name) && g.gid !== user.gid) list.push(g);
  return list;
}

function lockedHash(hash: string) {
  return hash.startsWith("!") || hash.startsWith("*");
}

// ---- commands --------------------------------------------------------------------------------

export function runId(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("id", flags, ["u", "g", "G", "n"]);
  if (bad) return bad;
  const db = readDb(state);
  const name = operands[0] ?? state.user;
  const user = db.passwd.find((u) => u.name === name || (/^\d+$/.test(name) && String(u.uid) === name));
  if (!user) return fail(`id: '${name}': no such user\n`);
  const groups = groupsOf(db, user);
  const label = (g: GroupEntry) => (flags.has("n") ? g.name : String(g.gid));
  if (flags.has("u")) return ok(`${flags.has("n") ? user.name : user.uid}\n`);
  if (flags.has("g")) return ok(`${label(groups[0])}\n`);
  if (flags.has("G")) return ok(`${groups.map(label).join(" ")}\n`);
  return ok(`uid=${user.uid}(${user.name}) gid=${groups[0].gid}(${groups[0].name}) groups=${groups.map((g) => `${g.gid}(${g.name})`).join(",")}\n`);
}

export function runGroups(state: MachineState, args: string[]): Result {
  const db = readDb(state);
  const names = args.length ? args : [state.user];
  let out = "";
  let err = "";
  for (const name of names) {
    const user = db.passwd.find((u) => u.name === name);
    if (!user) {
      err += `groups: '${name}': no such user\n`;
      continue;
    }
    const list = groupsOf(db, user).map((g) => g.name).join(" ");
    out += args.length ? `${name} : ${list}\n` : `${list}\n`;
  }
  return { out, err, code: err ? 1 : 0 };
}

export function runGetent(state: MachineState, args: string[]): Result {
  const [database, ...keys] = args;
  if (!database) return fail("Usage: getent [OPTION...] database [key ...]\n", 1);
  if (!["passwd", "group", "shadow"].includes(database)) return fail(`Unknown database: ${database}\n`, 1);
  if (database === "shadow" && state.user !== "root") return { out: "", err: "", code: 2 };
  const file = database === "passwd" ? PASSWD : database === "group" ? GROUP : SHADOW;
  const lines = rows(contentOf(state, file));
  const field = (line: string, at: number) => line.split(":")[at];
  if (!keys.length) return ok(lines.map((l) => `${l}\n`).join(""));
  let out = "";
  let missing = false;
  for (const key of keys) {
    const hit = lines.find((l) => field(l, 0) === key || (database !== "shadow" && field(l, 2) === key));
    if (hit) out += `${hit}\n`;
    else missing = true;
  }
  return { out, err: "", code: missing ? 2 : 0 };
}

export function runUseradd(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(longUseraddOptions(args), "scgGud");
  const bad = badFlag("useradd", flags, ["m", "M", "U", "r"]);
  if (bad) return bad;
  const denied = needRoot(state, "useradd");
  if (denied) return denied;
  if (operands.length !== 1) return fail("Usage: useradd [options] LOGIN\n       useradd -D\n       useradd -D [options]\n", 2);
  if (values.u !== undefined && !/^\d+$/.test(values.u)) return fail(`useradd: invalid user ID '${values.u}'\n`, 3);
  return createUser(state, {
    name: operands[0],
    uid: values.u === undefined ? undefined : Number(values.u),
    primary: values.g,
    groups: values.G ? values.G.split(",").filter(Boolean) : [],
    comment: values.c,
    home: values.d,
    shell: values.s,
    createHome: flags.has("m") && !flags.has("M"),
    system: flags.has("r"),
  });
}

/** Turns useradd's long options into the short ones: --system, --shell /bin/false, --home-dir=/opt/app. */
function longUseraddOptions(args: string[]) {
  const names: Record<string, string> = { system: "-r", shell: "-s", "home-dir": "-d", uid: "-u", gid: "-g", groups: "-G", comment: "-c", "create-home": "-m", "no-create-home": "-M", "user-group": "-U" };
  const out: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const match = /^--([a-z-]+)(?:=(.*))?$/.exec(args[i]);
    const short = match ? names[match[1]] : undefined;
    if (!match || !short) out.push(args[i]);
    else if (match[2] !== undefined) out.push(short, match[2]);
    else out.push(short);
  }
  return out;
}

export function runUsermod(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "scgGuedl");
  const bad = badFlag("usermod", flags, ["a", "L", "U", "m"]);
  if (bad) return bad;
  const denied = needRoot(state, "usermod");
  if (denied) return denied;
  if (operands.length !== 1) return fail("Usage: usermod [options] LOGIN\n", 2);
  if (flags.has("a") && values.G === undefined) return fail("usermod: -a flag is only allowed with the -G flag\n", 2);
  if (flags.has("L") && flags.has("U")) return fail("usermod: the -L and -U options are incompatible\n", 2);
  const name = operands[0];
  const db = readDb(state);
  const user = db.passwd.find((u) => u.name === name);
  if (!user) return fail(`usermod: user '${name}' does not exist\n`, 6);
  const shadow = db.shadow.find((s) => s.name === name);
  if (values.s !== undefined) user.shell = values.s;
  if (values.c !== undefined) user.gecos = values.c;
  if (values.d !== undefined) user.home = values.d;
  if (values.u !== undefined) {
    if (!/^\d+$/.test(values.u)) return fail(`usermod: invalid user ID '${values.u}'\n`, 3);
    if (db.passwd.some((u) => u.uid === Number(values.u) && u.name !== name)) return fail(`usermod: UID '${values.u}' already exists\n`, 4);
    user.uid = Number(values.u);
  }
  if (values.g !== undefined) {
    const group = db.group.find((g) => g.name === values.g || String(g.gid) === values.g);
    if (!group) return fail(`usermod: group '${values.g}' does not exist\n`, 6);
    user.gid = group.gid;
  }
  if (values.G !== undefined) {
    const wanted: GroupEntry[] = [];
    for (const g of values.G.split(",").filter(Boolean)) {
      const found = db.group.find((e) => e.name === g || String(e.gid) === g);
      if (!found) return fail(`usermod: group '${g}' does not exist\n`, 6);
      wanted.push(found);
    }
    // Without -a the list is replaced: the user leaves every supplementary group not named.
    if (!flags.has("a")) for (const g of db.group) g.members = g.members.filter((m) => m !== name);
    for (const g of wanted) if (!g.members.includes(name)) g.members.push(name);
  }
  if (shadow && values.e !== undefined) {
    if (values.e === "" || values.e === "-1") shadow.expire = "";
    else {
      const days = parseDays(values.e);
      if (days === null) return fail(`usermod: invalid date '${values.e}'\n`, 3);
      shadow.expire = String(days);
    }
  }
  if (shadow && flags.has("L") && !shadow.hash.startsWith("!")) shadow.hash = `!${shadow.hash}`;
  if (shadow && flags.has("U") && shadow.hash.startsWith("!")) {
    if (shadow.hash.slice(1) === "") {
      return fail("usermod: unlocking the user's password would result in a passwordless account.\nYou should set a password with usermod -p to unlock this user's password.\n", 8);
    }
    shadow.hash = shadow.hash.slice(1);
  }
  if (values.l !== undefined) {
    if (db.passwd.some((u) => u.name === values.l)) return fail(`usermod: user '${values.l}' already exists\n`, 9);
    user.name = values.l;
    if (shadow) shadow.name = values.l;
    for (const g of db.group) g.members = g.members.map((m) => (m === name ? values.l! : m));
  }
  writeDb(state, db);
  return ok();
}

export function runUserdel(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("userdel", flags, ["r", "f"]);
  if (bad) return bad;
  const denied = needRoot(state, "userdel");
  if (denied) return denied;
  if (operands.length !== 1) return fail("Usage: userdel [options] LOGIN\n", 2);
  const name = operands[0];
  const db = readDb(state);
  const user = db.passwd.find((u) => u.name === name);
  if (!user) return fail(`userdel: user '${name}' does not exist\n`, 6);
  if (name === "student" && !flags.has("f")) return fail("userdel: user student is currently used by process 2301\n", 8);
  db.passwd = db.passwd.filter((u) => u.name !== name);
  db.shadow = db.shadow.filter((s) => s.name !== name);
  for (const g of db.group) g.members = g.members.filter((m) => m !== name);
  // The user private group goes with the account when nobody else has it as their primary group.
  const stillPrimary = db.passwd.some((u) => u.gid === user.gid);
  db.group = db.group.filter((g) => !(g.name === name && g.gid === user.gid && !stillPrimary && g.members.length === 0));
  writeDb(state, db);
  let err = "";
  if (flags.has("r")) {
    err += `userdel: ${name} mail spool (/var/mail/${name}) not found\n`;
    if (state.nodes[user.home]) {
      for (const path of Object.keys(state.nodes)) if (path === user.home || path.startsWith(`${user.home}/`)) delete state.nodes[path];
    } else err += `userdel: ${name} home directory (${user.home}) not found\n`;
  }
  return { out: "", err, code: 0 };
}

export function runGroupadd(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "g");
  const bad = badFlag("groupadd", flags, []);
  if (bad) return bad;
  const denied = needRoot(state, "groupadd", "/etc/group");
  if (denied) return denied;
  if (operands.length !== 1) return fail("Usage: groupadd [options] GROUP\n", 2);
  const name = operands[0];
  if (!/^[a-z_][a-z0-9_-]*\$?$/.test(name) || name.length > 32) return fail(`groupadd: '${name}' is not a valid group name\n`, 3);
  const db = readDb(state);
  if (db.group.some((g) => g.name === name)) return fail(`groupadd: group '${name}' already exists\n`, 9);
  let gid = nextId(db.group.map((g) => g.gid));
  if (values.g !== undefined) {
    if (!/^\d+$/.test(values.g)) return fail(`groupadd: invalid group ID '${values.g}'\n`, 3);
    if (db.group.some((g) => g.gid === Number(values.g))) return fail(`groupadd: GID '${values.g}' already exists\n`, 4);
    gid = Number(values.g);
  }
  db.group.push({ name, gid, members: [] });
  writeDb(state, db);
  return ok();
}

export function runGroupdel(state: MachineState, args: string[]): Result {
  const denied = needRoot(state, "groupdel", "/etc/group");
  if (denied) return denied;
  if (args.length !== 1) return fail("Usage: groupdel [options] GROUP\n", 2);
  const db = readDb(state);
  const group = db.group.find((g) => g.name === args[0]);
  if (!group) return fail(`groupdel: group '${args[0]}' does not exist\n`, 6);
  const primaryOf = db.passwd.find((u) => u.gid === group.gid);
  if (primaryOf) return fail(`groupdel: cannot remove the primary group of user '${primaryOf.name}'\n`, 8);
  db.group = db.group.filter((g) => g.name !== group.name);
  writeDb(state, db);
  return ok();
}

export function runGpasswd(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "ad");
  const bad = badFlag("gpasswd", flags, []);
  if (bad) return bad;
  const adding = values.a !== undefined;
  const removing = values.d !== undefined;
  if (adding === removing || operands.length !== 1) return fail("Usage: gpasswd [option] GROUP\n", 2);
  if (state.user !== "root") return fail("gpasswd: Permission denied.\n", 1);
  const db = readDb(state);
  const userName = (adding ? values.a : values.d)!;
  const group = db.group.find((g) => g.name === operands[0]);
  if (!db.passwd.some((u) => u.name === userName)) return fail(`gpasswd: user '${userName}' does not exist\n`, 3);
  if (!group) return fail(`gpasswd: group '${operands[0]}' does not exist in /etc/group\n`, 3);
  const member = group.members.includes(userName);
  if (adding) {
    if (member) return fail(`gpasswd: user '${userName}' is already a member of '${group.name}'\n`, 3);
    group.members.push(userName);
  } else {
    if (!member) return fail(`gpasswd: user '${userName}' is not a member of '${group.name}'\n`, 3);
    group.members = group.members.filter((m) => m !== userName);
  }
  writeDb(state, db);
  return ok(adding ? `Adding user ${userName} to group ${group.name}\n` : `Removing user ${userName} from group ${group.name}\n`);
}

export function runPasswd(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  const bad = badFlag("passwd", flags, ["l", "u", "e", "S"]);
  if (bad) return bad;
  const name = operands[0] ?? state.user;
  const db = readDb(state);
  const user = db.passwd.find((u) => u.name === name);
  if (!user) return fail(`passwd: user '${name}' does not exist\n`, 1);
  const shadow = db.shadow.find((s) => s.name === name);
  if (!shadow) return fail(`passwd: user '${name}' does not exist\n`, 1);
  if (flags.has("S")) {
    if (state.user !== "root" && name !== state.user) return fail(`passwd: You may not view or modify password information for ${name}.\n`, 1);
    const status = shadow.hash === "" ? "NP" : lockedHash(shadow.hash) ? "L" : "P";
    return ok(`${name} ${status} ${shortDate(Number(shadow.lastchg))} ${shadow.min || -1} ${shadow.max || -1} ${shadow.warn || -1} ${shadow.inactive || -1}\n`);
  }
  if (!flags.has("l") && !flags.has("u") && !flags.has("e")) {
    return fail("passwd: this simulator cannot show the hidden password prompt. Use -S, -l, -u or -e here.\n", 1);
  }
  if (state.user !== "root") return fail(`passwd: You may not view or modify password information for ${name}.\n`, 1);
  if (flags.has("l") && !shadow.hash.startsWith("!")) shadow.hash = `!${shadow.hash}`;
  if (flags.has("u")) {
    if (shadow.hash.startsWith("!") && shadow.hash.length === 1) {
      return fail("passwd: unlocking the password would result in a passwordless account.\nYou should set a password with usermod -p to unlock the password of this account.\n", 1);
    }
    if (shadow.hash.startsWith("!")) shadow.hash = shadow.hash.slice(1);
  }
  if (flags.has("e")) shadow.lastchg = "0";
  writeDb(state, db);
  return ok("passwd: password expiry information changed.\n");
}

export function runChage(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "dEMmWI");
  const bad = badFlag("chage", flags, ["l"]);
  if (bad) return bad;
  if (operands.length !== 1) return fail("Usage: chage [options] LOGIN\n", 2);
  const name = operands[0];
  const listing = flags.has("l");
  if (state.user !== "root" && !(listing && name === state.user)) return fail("chage: Permission denied.\n", 1);
  const db = readDb(state);
  const shadow = db.shadow.find((s) => s.name === name);
  if (!db.passwd.some((u) => u.name === name) || !shadow) return fail(`chage: user '${name}' does not exist\n`, 1);
  if (listing) {
    const last = Number(shadow.lastchg);
    const max = shadow.max === "" ? 99999 : Number(shadow.max);
    const must = "password must be changed";
    const expires = last === 0 ? must : max >= 99999 ? "never" : longDate(last + max);
    const inactive = last === 0 ? must : shadow.inactive === "" || shadow.inactive === "-1" ? "never" : longDate(last + max + Number(shadow.inactive));
    const account = shadow.expire === "" ? "never" : longDate(Number(shadow.expire));
    const lines = [
      ["Last password change\t\t\t\t\t", last === 0 ? must : longDate(last)],
      ["Password expires\t\t\t\t\t", expires],
      ["Password inactive\t\t\t\t\t", inactive],
      ["Account expires\t\t\t\t\t\t", account],
      ["Minimum number of days between password change\t\t", shadow.min || "0"],
      ["Maximum number of days between password change\t\t", shadow.max || "99999"],
      ["Number of days of warning before password expires\t", shadow.warn || "7"],
    ];
    return ok(lines.map(([label, value]) => `${label}: ${value}\n`).join(""));
  }
  const setDays = (letter: "d" | "E", key: "lastchg" | "expire") => {
    const text = values[letter];
    if (text === undefined) return null;
    if (text === "-1" && letter === "E") {
      shadow[key] = "";
      return null;
    }
    const days = parseDays(text);
    if (days === null) return fail(`chage: invalid date '${text}'\n`, 1);
    shadow[key] = String(days);
    return null;
  };
  const problem = setDays("d", "lastchg") ?? setDays("E", "expire");
  if (problem) return problem;
  const numeric = { M: "max", m: "min", W: "warn", I: "inactive" } as const;
  for (const [letter, key] of Object.entries(numeric)) {
    const text = values[letter];
    if (text === undefined) continue;
    if (!/^-?\d+$/.test(text)) return fail(`chage: invalid numeric argument '${text}'\n`, 1);
    shadow[key as "max" | "min" | "warn" | "inactive"] = text === "-1" && letter === "I" ? "" : text;
  }
  if (!Object.keys(values).length) return fail("Usage: chage [options] LOGIN\n", 2);
  writeDb(state, db);
  return ok();
}

/** Whether the current user may use sudo: members of the sudo group (and root). */
export function maySudo(state: MachineState) {
  if (state.user === "root") return true;
  const db = readDb(state);
  const user = db.passwd.find((u) => u.name === state.user);
  return !!user && groupsOf(db, user).some((g) => g.name === "sudo" || g.name === "admin");
}

/** A file the current user cannot read, for `cat` and friends. */
export function unreadable(state: MachineState, path: string) {
  const found = lookup(state, path);
  return !!found && found.node.type === "file" && !canRead(state, found.node);
}
