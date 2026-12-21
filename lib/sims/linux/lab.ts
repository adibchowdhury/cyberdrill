import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { createUser, readDb, runUsermod } from "./accounts";
import { CLOCK, lookup, parentOf, resolve } from "./fs";
import type { FsNode, MachineState } from "./types";

/**
 * Lab-building commands: sha256sum, ip (address), adduser, hostnamectl set-hostname and dpkg-reconfigure openssh-server.
 * They cover what the "Build a Linux Lab" module teaches: checking an installer image, writing the build note, creating
 * an administrator account and giving a cloned machine its own identity.
 */

export const LAB_COMMANDS = ["sha256sum", "ip", "adduser", "dpkg-reconfigure"];

const isRoot = (state: MachineState) => state.user === "root";

// ---- SHA-256 -------------------------------------------------------------------------------

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

/** The SHA-256 digest of a text (as UTF-8 bytes), in lowercase hex. */
export function sha256Hex(text: string): string {
  const data = new TextEncoder().encode(text);
  const length = data.length;
  const padded = new Uint8Array(((length + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 0x100000000));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Array<number>(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  return h.map((n) => n.toString(16).padStart(8, "0")).join("");
}

function readable(state: MachineState, name: string): { text: string } | { err: string } {
  const found = lookup(state, resolve(state, name));
  if (!found) return { err: "No such file or directory" };
  if (found.node.type === "dir") return { err: "Is a directory" };
  if (found.node.type !== "file") return { err: "No such file or directory" };
  return { text: found.node.content };
}

export function runSha256sum(state: MachineState, args: string[], stdin: string | null): Result {
  const { flags, operands } = parse(args);
  for (const flag of flags) {
    if (!["c", "check", "ignore-missing", "quiet", "status", "b", "binary", "t", "text", "w", "warn"].includes(flag)) {
      return fail(`sha256sum: invalid option -- '${flag}'\nTry 'sha256sum --help' for more information.\n`);
    }
  }
  const check = flags.has("c") || flags.has("check");
  if (!check) {
    let out = "";
    let err = "";
    const names = operands.length ? operands : ["-"];
    for (const name of names) {
      if (name === "-") {
        out += `${sha256Hex(stdin ?? "")}  -\n`;
        continue;
      }
      const got = readable(state, name);
      if ("err" in got) err += `sha256sum: ${name}: ${got.err}\n`;
      else out += `${sha256Hex(got.text)}  ${name}\n`;
    }
    return { out, err, code: err ? 1 : 0 };
  }
  const listName = operands[0] ?? "-";
  const source = listName === "-" ? { text: stdin ?? "" } : readable(state, listName);
  if ("err" in source) return fail(`sha256sum: ${listName}: ${source.err}\n`);
  const ignoreMissing = flags.has("ignore-missing");
  const quiet = flags.has("quiet");
  const silent = flags.has("status");
  let out = "";
  let err = "";
  let proper = 0;
  let verified = 0;
  let mismatched = 0;
  let unreadable = 0;
  let malformed = 0;
  for (const line of source.text.split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const match = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(line);
    if (!match) {
      malformed += 1;
      continue;
    }
    proper += 1;
    const [, expected, name] = match;
    const got = readable(state, name);
    if ("err" in got) {
      if (ignoreMissing && got.err === "No such file or directory") continue;
      err += `sha256sum: ${name}: ${got.err}\n`;
      if (!silent) out += `${name}: FAILED open or read\n`;
      unreadable += 1;
      continue;
    }
    verified += 1;
    if (sha256Hex(got.text) === expected.toLowerCase()) {
      if (!quiet && !silent) out += `${name}: OK\n`;
    } else {
      mismatched += 1;
      if (!silent) out += `${name}: FAILED\n`;
    }
  }
  if (!proper) return { out, err: `sha256sum: ${listName}: no properly formatted checksum lines found\n`, code: 1 };
  if (malformed && !silent) err += `sha256sum: WARNING: ${malformed} line${malformed === 1 ? " is" : "s are"} improperly formatted\n`;
  if (unreadable && !silent) err += `sha256sum: WARNING: ${unreadable} listed file${unreadable === 1 ? "" : "s"} could not be read\n`;
  if (mismatched && !silent) err += `sha256sum: WARNING: ${mismatched} computed checksum${mismatched === 1 ? "" : "s"} did NOT match\n`;
  if (ignoreMissing && !verified && !unreadable) {
    return { out, err: `sha256sum: ${listName}: no file was verified\n`, code: 1 };
  }
  return { out, err, code: mismatched || unreadable ? 1 : 0 };
}

// ---- ip ------------------------------------------------------------------------------------

const NIC = "enp0s3";
const ADDRESS = "192.0.2.10/24";

export function runIp(state: MachineState, args: string[]): Result {
  const brief = args.some((a) => a === "-br" || a === "-brief" || a === "--brief" || a === "-b");
  const rest = args.filter((a) => !a.startsWith("-"));
  const object = rest[0];
  if (!object) return fail("Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n", 255);
  if (!["a", "addr", "address"].includes(object)) return fail(`Object "${object}" is unknown, try "ip help".\n`, 1);
  if (rest[1] && !["show", "list", "lst", "sh", "ls", "l"].includes(rest[1])) return fail(`Command "${rest[1]}" is unknown, try "ip address help".\n`, 255);
  if (brief) {
    return ok(`lo               UNKNOWN        127.0.0.1/8 ::1/128 \n${NIC.padEnd(16)} UP             ${ADDRESS} fe80::a00:27ff:fe4e:66a1/64 \n`);
  }
  return ok(
    [
      "1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000",
      "    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00",
      "    inet 127.0.0.1/8 scope host lo",
      "       valid_lft forever preferred_lft forever",
      "    inet6 ::1/128 scope host noprefixroute ",
      "       valid_lft forever preferred_lft forever",
      `2: ${NIC}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000`,
      "    link/ether 08:00:27:4e:66:a1 brd ff:ff:ff:ff:ff:ff",
      `    inet ${ADDRESS} metric 100 brd 192.0.2.255 scope global dynamic ${NIC}`,
      "       valid_lft 86212sec preferred_lft 86212sec",
      "    inet6 fe80::a00:27ff:fe4e:66a1/64 scope link ",
      "       valid_lft forever preferred_lft forever",
      "",
    ].join("\n"),
  );
}

// ---- adduser -------------------------------------------------------------------------------

/**
 * adduser NAME, adduser --disabled-password --gecos "" NAME and adduser NAME GROUP. The real command asks for a
 * password and the person's details on the terminal; the simulator does not stop to ask, creates the account with the
 * password locked and says so.
 */
export function runAdduser(state: MachineState, args: string[]): Result {
  const { flags, values, operands } = parse(args, "");
  void values;
  if (!isRoot(state)) return fail("adduser: Only root may add a user or group to the system.\n", 1);
  const names = operands.filter((o) => o !== "");
  if (names.length === 2) {
    const [user, group] = names;
    const db = readDb(state);
    if (!db.passwd.some((u) => u.name === user)) return fail(`fatal: The user '${user}' does not exist.\n`, 1);
    if (!db.group.some((g) => g.name === group)) return fail(`fatal: The group '${group}' does not exist.\n`, 1);
    const result = runUsermod(state, ["-a", "-G", group, user]);
    if (result.code) return result;
    return ok(`info: Adding user \`${user}' to group \`${group}' ...\n`);
  }
  if (names.length !== 1) return fail("adduser: Only one or two names allowed.\n", 1);
  const name = names[0];
  const made = createUser(state, { name, shell: "/bin/bash", createHome: true });
  if (made.code) return fail(made.err.replace(/^useradd:/, "fatal:"), 1);
  const entry = readDb(state).passwd.find((u) => u.name === name)!;
  const lines = [
    `info: Adding user \`${name}' ...`,
    "info: Selecting UID/GID from range 1000 to 59999 ...",
    `info: Adding new group \`${name}' (${entry.gid}) ...`,
    `info: Adding new user \`${name}' (${entry.uid}) with group \`${name} (${entry.gid})' ...`,
    `info: Creating home directory \`${entry.home}' ...`,
    "info: Copying files from `/etc/skel' ...",
  ];
  if (!flags.has("disabled-password")) lines.push("Simulator note: adduser would now ask for a password and the person's details. Here the password stays locked; set one with sudo passwd.");
  const out = `${lines.join("\n")}\n`;
  return ok(out);
}

// ---- hostnamectl set-hostname --------------------------------------------------------------

export function runSetHostname(state: MachineState, args: string[]): Result {
  const name = args[0];
  if (!name) return fail("hostnamectl: Missing argument. Try 'hostnamectl --help'.\n", 1);
  if (args.length > 1) return fail("hostnamectl: Too many arguments.\n", 1);
  if (!isRoot(state)) return fail("Could not set static hostname: Interactive authentication required.\n", 1);
  if (!/^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9-]+)*$/.test(name)) return fail(`Could not set property: Invalid static hostname '${name}'\n`, 1);
  const old = state.hostname;
  state.hostname = name;
  const stamp = CLOCK.toISOString();
  const write = (path: string, content: string) => {
    const node = state.nodes[path];
    if (node && node.type === "file") {
      node.content = content;
      node.mtime = stamp;
    } else state.nodes[path] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: stamp, content };
  };
  write("/etc/hostname", `${name}\n`);
  const hosts = (lookup(state, "/etc/hosts")?.node as Extract<FsNode, { type: "file" }> | undefined)?.content ?? "127.0.0.1 localhost\n";
  write("/etc/hosts", hosts.includes(old) ? hosts.split(old).join(name) : `${hosts}127.0.1.1 ${name}\n`);
  return ok();
}

// ---- dpkg-reconfigure openssh-server -------------------------------------------------------

export const HOST_KEY_TYPES = ["rsa", "ecdsa", "ed25519"] as const;
const KEY_LABEL: Record<(typeof HOST_KEY_TYPES)[number], string> = { rsa: "RSA", ecdsa: "ECDSA", ed25519: "ED25519" };

/** The key texts for one set of host keys. The same seed always gives the same keys, a different seed different ones. */
export function hostKeyFiles(type: (typeof HOST_KEY_TYPES)[number], host: string, seed: string): { priv: string; pub: string; fingerprint: string } {
  const id = sha256Hex(`${seed}:${type}`);
  const body = `${id}${sha256Hex(id)}`;
  return {
    priv: `-----BEGIN OPENSSH PRIVATE KEY-----\n${body.slice(0, 64)}\n${body.slice(64, 128)}\n-----END OPENSSH PRIVATE KEY-----\n`,
    pub: `ssh-${type === "ecdsa" ? "ecdsa-sha2-nistp256" : type} AAAA${body.slice(0, 60)} root@${host}\n`,
    fingerprint: `SHA256:${body.slice(0, 43)}`,
  };
}

export function runDpkgReconfigure(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  if (!operands.length) return fail("dpkg-reconfigure: please specify a package to reconfigure\n", 2);
  if (!isRoot(state)) return fail("dpkg-reconfigure: you must be root\n", 1);
  const pkg = operands[0];
  if (pkg !== "openssh-server") return fail(`dpkg-reconfigure: ${pkg} is not installed\n`, 1);
  let out = "";
  const stamp = CLOCK.toISOString();
  for (const type of HOST_KEY_TYPES) {
    const keys = hostKeyFiles(type, state.hostname, `${state.hostname}:${state.history.length}`);
    const make = (path: string, content: string, mode: number) => {
      if (!state.nodes[parentOf(path)]) state.nodes[parentOf(path)] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: stamp };
      state.nodes[path] = { type: "file", owner: "root", group: "root", mode, mtime: stamp, content };
    };
    make(`/etc/ssh/ssh_host_${type}_key`, keys.priv, 0o600);
    make(`/etc/ssh/ssh_host_${type}_key.pub`, keys.pub, 0o644);
    out += `Creating SSH2 ${KEY_LABEL[type]} key; this may take some time ...\n${type === "rsa" ? 3072 : 256} ${keys.fingerprint} root@${state.hostname} (${KEY_LABEL[type]})\n`;
  }
  out += "rescue-ssh.target is a disabled or a static unit not running, not starting it.\n";
  if (state.systemd) state.systemd.active["ssh.service"] = "active";
  return ok(out);
}

export function runLabCommand(state: MachineState, name: string, args: string[], stdin: string | null): Result | null {
  switch (name) {
    case "sha256sum":
      return runSha256sum(state, args, stdin);
    case "ip":
      return runIp(state, args);
    case "adduser":
      return runAdduser(state, args);
    case "dpkg-reconfigure":
      return runDpkgReconfigure(state, args);
    default:
      return null;
  }
}
