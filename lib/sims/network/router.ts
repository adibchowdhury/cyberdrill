/**
 * Module 14's lab: one inherited, undocumented Cisco IOS router (R1), reached at its console.
 * Everything is plain, serializable data; commands change it only through `runRouter`.
 * Config is kept as structured settings and rendered to text, so `show running-config`,
 * `show startup-config` and backups are always the real result of what the learner typed.
 */

export type LoginMode = "none" | "password" | "local";
export type TransportInput = "all" | "ssh" | "telnet";
export type LineConfig = { login: LoginMode; password: string | null; transport: TransportInput };

export type RouterConfig = {
  hostname: string;
  enableSecret: boolean;
  /** Clear-text legacy enable password, or null. */
  enablePassword: string | null;
  users: string[];
  domain: string | null;
  sshV2: boolean;
  banner: string | null;
  descriptions: Record<string, string>;
  console: LineConfig;
  vty: LineConfig & { range: string };
};

export type RouterMode = "user" | "privileged" | "config" | "config-if" | "config-line";

export type Backup = { protocol: string; host: string; file: string; text: string };

/** What the learner writes into the device record beside the ticket. */
export type DeviceRecord = { model: string; version: string; flashFree: string };

export type RouterState = {
  mode: RouterMode;
  /** Interface or line being configured. */
  target: string | null;
  running: RouterConfig;
  /** The saved configuration, or null when the router has none. */
  startup: RouterConfig | null;
  rsaKey: boolean;
  backups: Backup[];
  record: DeviceRecord;
};

export const BACKUP_HOST = "192.0.2.10";
export const MODEL = "CISCO2911/K9";
export const IOS_VERSION = "15.4(3)M2";
export const IMAGE_FILE = "c2900-universalk9-mz.SPA.154-3.M2.bin";
export const FLASH_TOTAL = 255537152;
export const IMAGE_BYTES = 84402176;
export const FLASH_FREE = FLASH_TOTAL - IMAGE_BYTES;
const IFACES = ["GigabitEthernet0/0", "GigabitEthernet0/1"];
const HASH = "$9$labsim$notarealhash";

/** What the previous administrator saved. */
function savedConfig(): RouterConfig {
  return {
    hostname: "Router",
    enableSecret: false,
    enablePassword: "cisco",
    users: [],
    domain: null,
    sshV2: false,
    banner: null,
    descriptions: {},
    console: { login: "none", password: null, transport: "all" },
    vty: { login: "password", password: "cisco", transport: "all", range: "0 4" },
  };
}

/** What the router is doing now: one change was made after the last save. */
export function initialRunning(): RouterConfig {
  return { ...savedConfig(), descriptions: { "GigabitEthernet0/0": "LAN uplink" } };
}

export function createRouter(): RouterState {
  return { mode: "user", target: null, running: initialRunning(), startup: savedConfig(), rsaKey: false, backups: [], record: { model: "", version: "", flashFree: "" } };
}

export function routerPrompt(state: RouterState) {
  const name = state.running.hostname;
  switch (state.mode) {
    case "user":
      return `${name}>`;
    case "privileged":
      return `${name}#`;
    case "config":
      return `${name}(config)#`;
    case "config-if":
      return `${name}(config-if)#`;
    default:
      return `${name}(config-line)#`;
  }
}

// ---------------------------------------------------------------- rendering

function lineBlock(title: string, line: LineConfig) {
  const out = [title];
  if (line.password) out.push(` password ${line.password}`);
  if (line.login === "password") out.push(" login");
  if (line.login === "local") out.push(" login local");
  if (line.transport !== "all") out.push(` transport input ${line.transport}`);
  return out;
}

export function configText(config: RouterConfig) {
  const out = ["version 15.4", "!", `hostname ${config.hostname}`, "!"];
  if (config.enableSecret) out.push(`enable secret 9 ${HASH}`);
  if (config.enablePassword) out.push(`enable password ${config.enablePassword}`);
  out.push("!");
  for (const user of config.users) out.push(`username ${user} secret 9 ${HASH}`);
  if (config.users.length) out.push("!");
  if (config.domain) out.push(`ip domain name ${config.domain}`);
  if (config.sshV2) out.push("ip ssh version 2");
  if (config.domain || config.sshV2) out.push("!");
  for (const name of IFACES) {
    out.push(`interface ${name}`);
    if (config.descriptions[name]) out.push(` description ${config.descriptions[name]}`);
    if (name === IFACES[0]) out.push(" ip address 10.20.0.2 255.255.255.0");
    else out.push(" no ip address", " shutdown");
    out.push(" duplex auto", " speed auto", "!");
  }
  if (config.banner) out.push(`banner motd ^C${config.banner}^C`, "!");
  out.push(...lineBlock("line con 0", config.console), ...lineBlock(`line vty ${config.vty.range}`, config.vty), "!", "end");
  return out.join("\n");
}

function sizeOf(config: RouterConfig) {
  return configText(config).length;
}

export function sshReady(state: RouterState) {
  const config = state.running;
  return state.rsaKey && config.sshV2 && Boolean(config.domain) && config.hostname !== "Router";
}

// ---------------------------------------------------------------- commands

type Out = { state: RouterState; output: string; code: number };
type Word = string | RegExp;
type Spec = {
  words: Word[];
  modes: RouterMode[];
  /** Global commands also work from a sub-mode and return to global configuration. */
  global?: boolean;
  /** Commands that open a sub-mode keep it; other global commands drop back to global configuration. */
  enter?: boolean;
  run: (state: RouterState, args: string[]) => Out;
};

const SHOW: RouterMode[] = ["user", "privileged"];
const CONFIG: RouterMode[] = ["config", "config-if", "config-line"];

const URL = /^(scp|tftp|ftp):\/\/(?:([^@/]+)@)?([^/]+)\/(.+)$/i;
const ANY = /^\S+$/;
const SECRET = "<secret>";

function ok(state: RouterState, output = ""): Out {
  return { state, output, code: 0 };
}
function fail(state: RouterState, output: string): Out {
  return { state, output, code: 1 };
}
function setRunning(state: RouterState, change: Partial<RouterConfig>): RouterState {
  return { ...state, running: { ...state.running, ...change } };
}
function setLine(state: RouterState, change: Partial<LineConfig>): RouterState {
  const key = state.target === "console" ? "console" : "vty";
  return setRunning(state, { [key]: { ...state.running[key], ...change } } as Partial<RouterConfig>);
}

function showVersion(state: RouterState) {
  return `Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version ${IOS_VERSION}, RELEASE SOFTWARE (fc2)
Technical Support: http://www.cisco.com/techsupport

ROM: System Bootstrap, Version 15.0(1r)M16, RELEASE SOFTWARE (fc1)

${state.running.hostname} uptime is 41 weeks, 2 days, 3 hours, 12 minutes
System image file is "flash0:${IMAGE_FILE}"

${MODEL} (revision 1.0) with 487424K/36864K bytes of memory.
Processor board ID FTX0000LAB1
2 Gigabit Ethernet interfaces
255488K bytes of ATA System CompactFlash 0 (Read/Write)

Configuration register is 0x2102
`;
}

function ipBrief() {
  return `Interface                  IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0         10.20.0.2       YES NVRAM  up                    up
GigabitEthernet0/1         unassigned      YES NVRAM  administratively down down
`;
}

function dirFlash() {
  return `Directory of flash0:/

    1  -rw-    ${IMAGE_BYTES}  ${IMAGE_FILE}

${FLASH_TOTAL} bytes total (${FLASH_FREE} bytes free)
`;
}

function showRunning(state: RouterState) {
  return `Building configuration...\n\nCurrent configuration : ${sizeOf(state.running)} bytes\n!\n${configText(state.running)}\n`;
}

function showStartup(state: RouterState) {
  if (!state.startup) return "startup-config is not present\n";
  return `Using ${sizeOf(state.startup)} out of 262136 bytes\n!\n${configText(state.startup)}\n`;
}

function save(state: RouterState): Out {
  return ok({ ...state, startup: structuredClone(state.running) }, "Building configuration...\n[OK]\n");
}

function copyOut(state: RouterState, args: string[]): Out {
  const match = URL.exec(args[0]);
  if (!match) return fail(state, "% Invalid input detected at '^' marker.\n");
  const [, protocol, , host, file] = match;
  if (host !== BACKUP_HOST) return fail(state, `Address or name of remote host [${host}]?\nDestination filename [${file}]?\n%Error opening ${args[0]} (Timed out)\n`);
  const text = configText(state.running);
  const backups = [...state.backups.filter((backup) => !(backup.host === host && backup.file === file)), { protocol: protocol.toLowerCase(), host, file, text }];
  const bytes = text.length;
  return ok({ ...state, backups }, `Address or name of remote host [${host}]?\nDestination filename [${file}]?\nWriting ${file} !!\n${bytes} bytes copied in 1.108 secs (${Math.round(bytes / 1.108)} bytes/sec)\n`);
}

const SPECS: Spec[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ok({ ...state, mode: "privileged" }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ok({ ...state, mode: "user" }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ok(state) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (state) => ok({ ...state, mode: "config" }, "Enter configuration commands, one per line.  End with CNTL/Z.\n") },
  { words: ["exit"], modes: ["config"], run: (state) => ok({ ...state, mode: "privileged", target: null }) },
  { words: ["exit"], modes: ["config-if", "config-line"], run: (state) => ok({ ...state, mode: "config", target: null }) },
  { words: ["end"], modes: CONFIG, run: (state) => ok({ ...state, mode: "privileged", target: null }) },
  { words: ["show", "version"], modes: SHOW, run: (state) => ok(state, showVersion(state)) },
  { words: ["show", "ip", "interface", "brief"], modes: SHOW, run: (state) => ok(state, ipBrief()) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (state) => ok(state, showRunning(state)) },
  { words: ["show", "startup-config"], modes: ["privileged"], run: (state) => ok(state, showStartup(state)) },
  { words: ["show", "flash:"], modes: SHOW, run: (state) => ok(state, dirFlash()) },
  { words: ["dir", "flash:"], modes: ["privileged"], run: (state) => ok(state, dirFlash()) },
  {
    words: ["show", "ip", "ssh"],
    modes: ["privileged"],
    run: (state) =>
      ok(state, sshReady(state) ? "SSH Enabled - version 2.0\nAuthentication timeout: 120 secs; Authentication retries: 3\n" : "SSH Disabled - version 2.0\n%Please create RSA keys to enable SSH (of at least 768 bits size) to enable SSH v2.\nAuthentication timeout: 120 secs; Authentication retries: 3\n"),
  },
  { words: ["copy", "running-config", "startup-config"], modes: ["privileged"], run: (state) => saveWithPrompt(state) },
  { words: ["write", "memory"], modes: ["privileged"], run: (state) => save(state) },
  { words: ["copy", "running-config", URL], modes: ["privileged"], run: (state, args) => copyOut(state, args) },
  // global configuration
  { words: ["hostname", ANY], modes: CONFIG, global: true, run: (state, args) => ok(setRunning(state, { hostname: args[0] })) },
  { words: ["enable", "secret", SECRET], modes: CONFIG, global: true, run: (state) => ok(setRunning(state, { enableSecret: true })) },
  { words: ["enable", "password", SECRET], modes: CONFIG, global: true, run: (state, args) => ok(setRunning(state, { enablePassword: args[0] })) },
  { words: ["no", "enable", "password"], modes: CONFIG, global: true, run: (state) => ok(setRunning(state, { enablePassword: null })) },
  { words: ["username", ANY, "secret", SECRET], modes: CONFIG, global: true, run: (state, args) => ok(setRunning(state, { users: state.running.users.includes(args[0]) ? state.running.users : [...state.running.users, args[0]] })) },
  { words: ["ip", "domain-name", ANY], modes: CONFIG, global: true, run: (state, args) => ok(setRunning(state, { domain: args[0].toLowerCase() })) },
  { words: ["ip", "domain", "name", ANY], modes: CONFIG, global: true, run: (state, args) => ok(setRunning(state, { domain: args[0].toLowerCase() })) },
  {
    words: ["crypto", "key", "generate", "rsa", "modulus", /^\d+$/],
    modes: CONFIG,
    global: true,
    run: (state, args) => {
      const bits = Number(args[0]);
      if (state.running.hostname === "Router") return fail(state, "% Please define a hostname other than Router.\n");
      if (!state.running.domain) return fail(state, "% Please define a domain-name first.\n");
      if (bits < 360 || bits > 4096) return fail(state, "% Invalid input detected at '^' marker.\n");
      return ok({ ...state, rsaKey: true }, `The name for the keys will be: ${state.running.hostname}.${state.running.domain}\n\n% The key modulus size is ${bits} bits\n% Generating ${bits} bit RSA keys, keys will be non-exportable...\n[OK] (elapsed time was 1 seconds)\n`);
    },
  },
  {
    words: ["ip", "ssh", "version", /^[12]$/],
    modes: CONFIG,
    global: true,
    run: (state, args) => {
      if (args[0] === "2" && !state.rsaKey) return fail(state, "Please create RSA keys (of at least 768 bits size) to enable SSH v2.\n");
      return ok(setRunning(state, { sshV2: args[0] === "2" }));
    },
  },
  { words: ["line", "console", "0"], modes: CONFIG, global: true, enter: true, run: (state) => ok({ ...state, mode: "config-line", target: "console" }) },
  { words: ["line", "vty", /^0$/, /^(4|15)$/], modes: CONFIG, global: true, enter: true, run: (state, args) => ok({ ...setRunning(state, { vty: { ...state.running.vty, range: `0 ${args[1]}` } }), mode: "config-line", target: "vty" }) },
  { words: ["interface", /^(?:g|gi|gig|gigabit|gigabitethernet)0\/[01]$/i], modes: CONFIG, global: true, enter: true, run: (state, args) => ok({ ...state, mode: "config-if", target: `GigabitEthernet0/${args[0].slice(-1)}` }) },
  // interface and line configuration
  { words: ["login"], modes: ["config-line"], run: (state) => ok(setLine(state, { login: "password" })) },
  {
    words: ["login", "local"],
    modes: ["config-line"],
    run: (state) => ok(setLine(state, { login: "local" })),
  },
  { words: ["no", "login"], modes: ["config-line"], run: (state) => ok(setLine(state, { login: "none" })) },
  { words: ["password", SECRET], modes: ["config-line"], run: (state, args) => ok(setLine(state, { password: args[0] })) },
  { words: ["transport", "input", /^(ssh|telnet|all)$/], modes: ["config-line"], run: (state, args) => ok(setLine(state, { transport: args[0] as TransportInput })) },
];

// `copy` to the startup-config prints IOS's prompt line first.
function saveWithPrompt(state: RouterState): Out {
  const saved = save(state);
  return { ...saved, output: `Destination filename [startup-config]?\n${saved.output}` };
}

type Match = { canon: string; value: string | null };

function matchWord(word: Word, lower: string, raw: string): Match | null {
  if (typeof word === "string") {
    if (word === SECRET) return ANY.test(raw) ? { canon: "<secret>", value: raw } : null;
    if (word === lower) return { canon: word, value: null };
    if (/^\d+$/.test(lower)) return null;
    return word.startsWith(lower) && !word.startsWith("<") ? { canon: word, value: null } : null;
  }
  if (word === ANY) return ANY.test(raw) ? { canon: "<name>", value: raw } : null;
  return word.test(raw) ? { canon: word === URL ? "<url>" : raw.toLowerCase(), value: raw } : null;
}

const SECTION = /^(.*?)\s+\|\s+(section|include)\s+(.+)$/i;

/** Apply `| section <text>` or `| include <text>` to command output, as IOS does. */
function filterOutput(output: string, mode: string, text: string) {
  const lines = output.replace(/\n$/, "").split("\n");
  const needle = text.toLowerCase();
  if (mode.toLowerCase() === "include") return lines.filter((item) => item.toLowerCase().includes(needle)).join("\n") + "\n";
  const kept: string[] = [];
  let inSection = false;
  for (const item of lines) {
    if (item.length > 0 && item[0] !== " " && item[0] !== "!") inSection = item.toLowerCase().includes(needle);
    else if (item[0] === "!") inSection = false;
    if (inSection) kept.push(item);
  }
  return kept.length ? `${kept.join("\n")}\n` : "";
}

export type RouterResult = { state: RouterState; output: string; code: number; canonical?: string };

export function runRouter(state: RouterState, rawLine: string): RouterResult {
  let text = rawLine.trim();
  let pipe: { mode: string; text: string } | null = null;
  const filtered = SECTION.exec(text);
  if (filtered) {
    text = filtered[1];
    pipe = { mode: filtered[2], text: filtered[3].trim() };
  }
  const prompt = routerPrompt(state);

  if (state.mode !== "user" && state.mode !== "privileged" && /^ban/i.test(text)) {
    const banner = /^banner\s+motd\s+(\S)(.*)\1\s*$/i.exec(text);
    if (/^banner\s+motd\s*$/i.test(text)) return fail(state, "% Incomplete command.\n");
    if (banner && banner[2]) return { ...ok({ ...setRunning(state, { banner: banner[2] }), mode: "config", target: null }), canonical: "banner motd" };
    return { ...fail(state, "% In this simulation a banner is one line: banner motd #text#\n") };
  }

  const described = /^description\s+(.+)$/i.exec(text);
  if (state.mode === "config-if" && described) {
    return { ...ok(setRunning(state, { descriptions: { ...state.running.descriptions, [state.target ?? ""]: described[1] } })), canonical: "description" };
  }

  const tokens = text.split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());
  const candidates = SPECS.filter((spec) => spec.modes.includes(state.mode));
  const starts: number[] = [];
  let cursor = 0;
  for (const token of tokens) {
    cursor = text.indexOf(token, cursor);
    starts.push(cursor);
    cursor += token.length;
  }

  let alive = candidates;
  const picked: Match[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const fits = (spec: Spec) => index < spec.words.length && matchWord(spec.words[index], lower[index], tokens[index]) !== null;
    const fitting = alive.filter(fits);
    if (fitting.length === 0) return { state, output: `${" ".repeat(prompt.length + (starts[index] ?? 0))}^\n% Invalid input detected at '^' marker.\n`, code: 1 };
    const exact = fitting.filter((spec) => spec.words[index] === lower[index] || typeof spec.words[index] !== "string" || spec.words[index] === SECRET);
    const pool = exact.length > 0 ? exact : fitting;
    const first = pool[0];
    const match = matchWord(first.words[index], lower[index], tokens[index])!;
    const names = new Set(pool.map((spec) => matchWord(spec.words[index], lower[index], tokens[index])!.canon));
    if (names.size > 1 && exact.length === 0) return fail(state, `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`);
    picked.push(match);
    alive = pool;
  }
  const full = alive.filter((spec) => spec.words.length === tokens.length);
  if (full.length === 0) return fail(state, "% Incomplete command.\n");
  const spec = full[0];
  const args = picked.map((match) => match.value).filter((value): value is string => value !== null);
  const result = spec.run(state, args);
  let next = result.state;
  if (spec.global && !spec.enter && result.code === 0) next = { ...next, mode: "config", target: null };
  const output = pipe && result.code === 0 ? filterOutput(result.output, pipe.mode, pipe.text) : result.output;
  return { state: next, output, code: result.code, canonical: picked.map((match) => match.canon).join(" ") };
}

export function setRecord(state: RouterState, field: keyof DeviceRecord, value: string): RouterState {
  return { ...state, record: { ...state.record, [field]: value } };
}

const norm = (value: string) => value.replace(/[\s,]/g, "").toLowerCase();

export function recordCorrect(state: RouterState) {
  const { model, version, flashFree } = state.record;
  return norm(model) === norm(MODEL) && norm(version) === norm(IOS_VERSION) && norm(flashFree) === String(FLASH_FREE);
}
