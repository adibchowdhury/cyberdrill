import { formatIp, parseIp } from "./addressing";
import type { DeviceId, MachineState } from "./types";

/**
 * The "take over an undocumented router" lab for module 14. R1 is a Cisco IOS-style router nobody
 * documented: it still has the default hostname, no enable secret, a clear-text VTY password with Telnet
 * allowed, no SSH, and a default route that was typed but never saved, so the running configuration
 * differs from the startup configuration. Every command changes the running configuration at once, and
 * only `copy running-config startup-config` (or `write memory`) changes the startup configuration, as the
 * lessons teach. A backup server answers at 192.0.2.10.
 */

export const BACKUP_IP = "192.0.2.10";
export const IMAGE = "c2900-universalk9-mz.SPA.151-4.M10.bin";
const FLASH_TOTAL = 256655360;
const IMAGE_SIZE = 68831808;

/** The parts of the configuration the project works with. Plain and serializable. */
export type Cfg = {
  hostname: string;
  enableSecret: boolean;
  domain: string | null;
  users: string[];
  keys: boolean;
  sshV2: boolean;
  vtyLogin: "password" | "local";
  vtyTransport: "all" | "ssh";
  banner: string | null;
  defaultRoute: boolean;
};

export type Backup = { method: "scp" | "tftp"; server: string; file: string; cfg: Cfg };

export type DeviceState = {
  running: Cfg;
  startup: Cfg;
  backups: Backup[];
  /** Evidence the engine recorded while the right configuration was in place (see the project tasks). */
  checks: string[];
};

/** What R1 is running when the ticket is opened. */
export const INITIAL_RUNNING: Cfg = {
  hostname: "Router",
  enableSecret: false,
  domain: null,
  users: [],
  keys: false,
  sshV2: false,
  vtyLogin: "password",
  vtyTransport: "all",
  banner: null,
  defaultRoute: true,
};

export function emptyDevice(): DeviceState {
  return { running: { ...INITIAL_RUNNING, users: [] }, startup: { ...INITIAL_RUNNING, users: [], defaultRoute: false }, backups: [], checks: [] };
}

const sameCfg = (a: Cfg, b: Cfg) => JSON.stringify(a) === JSON.stringify(b);

function deviceOf(state: MachineState): DeviceState {
  return state.device ?? emptyDevice();
}

const withDevice = (state: MachineState, device: DeviceState): MachineState => ({ ...state, device });

function mark(device: DeviceState, check: string): DeviceState {
  return device.checks.includes(check) ? device : { ...device, checks: [...device.checks, check] };
}

export function devicePrompt(state: MachineState) {
  const name = deviceOf(state).running.hostname;
  const { mode, iface } = state.switchSession;
  switch (mode) {
    case "user":
      return `${name}>`;
    case "privileged":
      return `${name}#`;
    case "config":
      return `${name}(config)#`;
    default:
      return iface ? `${name}(config-line)#` : `${name}(config)#`;
  }
}

// ---------------------------------------------------------------- rendering configurations

const HASH = (label: string) => `5 $1$${label}$kZ3hTr.0Gv1Zt2l3LQ9nR1`;

export function renderConfig(cfg: Cfg): string {
  const lines = ["!", "version 15.1", cfg.users.length || cfg.enableSecret ? "service password-encryption" : "no service password-encryption", "!", `hostname ${cfg.hostname}`, "!"];
  if (cfg.enableSecret) lines.push(`enable secret ${HASH("enbl")}`, "!");
  for (const user of cfg.users) lines.push(`username ${user} secret ${HASH(user.slice(0, 4))}`);
  if (cfg.users.length) lines.push("!");
  if (cfg.domain) lines.push(`ip domain-name ${cfg.domain}`);
  if (cfg.sshV2) lines.push("ip ssh version 2");
  lines.push("!", "interface GigabitEthernet0/0", " ip address 192.168.1.1 255.255.255.0", " duplex auto", " speed auto", "!", "interface GigabitEthernet0/1", " ip address 192.0.2.2 255.255.255.0", " duplex auto", " speed auto", "!");
  if (cfg.defaultRoute) lines.push("ip route 0.0.0.0 0.0.0.0 192.0.2.1", "!");
  if (cfg.banner) lines.push(`banner motd ^C${cfg.banner}^C`, "!");
  lines.push("line con 0", " logging synchronous", "line vty 0 4");
  if (cfg.vtyLogin === "password") lines.push(" password 7 0822455D0A16", " login");
  else lines.push(" login local");
  lines.push(` transport input ${cfg.vtyTransport}`, "!", "end");
  return lines.join("\n");
}

function showConfig(cfg: Cfg) {
  const body = renderConfig(cfg);
  return `Building configuration...\n\nCurrent configuration : ${body.length} bytes\n${body}\n`;
}

// ---------------------------------------------------------------- output of the show commands

function showVersion() {
  return `Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M10, RELEASE SOFTWARE (fc2)
Technical Support: http://www.cisco.com/techsupport
Copyright (c) 1986-2016 by Cisco Systems, Inc.

ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)

Router uptime is 11 weeks, 2 days, 4 hours, 17 minutes
System returned to ROM by power-on
System image file is "flash0:${IMAGE}"

Cisco CISCO2911/K9 (revision 1.0) with 483328K/40960K bytes of memory.
2 Gigabit Ethernet interfaces
255K bytes of non-volatile configuration memory.
250880K bytes of ATA System CompactFlash 0 (Read/Write)

Configuration register is 0x2102
`;
}

function showIpInterfaceBrief() {
  return `Interface                  IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0         192.168.1.1     YES NVRAM  up                    up
GigabitEthernet0/1         192.0.2.2       YES NVRAM  up                    up
`;
}

function dirFlash() {
  return `Directory of flash0:/

    1  -rw-    ${String(IMAGE_SIZE).padStart(8)}  Jan 12 2023 04:10:46 +00:00  ${IMAGE}

${FLASH_TOTAL} bytes total (${FLASH_TOTAL - IMAGE_SIZE} bytes free)
`;
}

function showIpSsh(cfg: Cfg) {
  if (!cfg.keys) return "SSH Disabled - version 2.0\n%Please create RSA keys to enable SSH (of at least 768 bits size) to enable SSH v2.\nAuthentication timeout: 120 secs; Authentication retries: 3\n";
  return `SSH Enabled - version ${cfg.sshV2 ? "2.0" : "1.99"}\nAuthentication timeout: 120 secs; Authentication retries: 3\n`;
}

// ---------------------------------------------------------------- command line

type Inner = { state: MachineState; output: string; code: number; canonical?: string };
type Mode = MachineState["switchSession"]["mode"];
type Run = (state: MachineState, args: string[]) => Omit<Inner, "canonical">;
type Pattern = { words: string[]; modes: Mode[]; run: Run };

const SHOW_MODES: Mode[] = ["user", "privileged"];
const COPY_SOURCES = ["running-config", "startup-config"];

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<name>": (token) => (/^[A-Za-z][A-Za-z0-9-]{0,62}$/.test(token) ? token : null),
  "<word>": (token) => (/^\S{1,64}$/.test(token) ? token : null),
  "<domain>": (token) => (/^[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}$/.test(token) ? token : null),
  "<file>": (token) => (/^flash0?:[\w.-]+$/i.test(token) ? token : null),
  "<url>": (token) => (/^(scp|tftp|ftp):\/\/\S+$/i.test(token) ? token : null),
};

function setMode(state: MachineState, mode: Mode, iface: string | null = null): MachineState {
  return { ...state, switchSession: { mode, iface } };
}

function edit(state: MachineState, change: (cfg: Cfg) => Cfg): Omit<Inner, "canonical"> {
  const device = deviceOf(state);
  return { state: withDevice(state, { ...device, running: change(device.running) }), output: "", code: 0 };
}

function save(state: MachineState): Omit<Inner, "canonical"> {
  const device = deviceOf(state);
  const startup = { ...device.running, users: [...device.running.users] };
  return { state: withDevice(state, { ...device, startup }), output: "Destination filename [startup-config]? \nBuilding configuration...\n[OK]\n", code: 0 };
}

function copyTo(state: MachineState, source: string, url: string): Omit<Inner, "canonical"> {
  const device = deviceOf(state);
  const match = /^(scp|tftp|ftp):\/\/(?:([^@/]+)@)?([^/]+)\/(.+)$/i.exec(url);
  if (!match) return { state, output: "%Error parsing URL\n", code: 1 };
  const method = match[1].toLowerCase();
  const server = match[3];
  const file = match[4];
  if (parseIp(server) === null || formatIp(parseIp(server)!) !== BACKUP_IP || (method !== "scp" && method !== "tftp")) {
    return { state, output: `%Error opening ${method}://${server}/${file} (Timed out)\n`, code: 1 };
  }
  const cfg = source === "startup-config" ? device.startup : device.running;
  const size = renderConfig(cfg).length;
  const next = { ...device, backups: [...device.backups, { method: method as "scp" | "tftp", server, file, cfg: { ...cfg, users: [...cfg.users] } }] };
  return { state: withDevice(state, next), output: `${method === "scp" ? `Writing ${file} ` : ""}!!\n${size} bytes copied in 0.516 secs (${Math.round(size / 0.516)} bytes/sec)\n`, code: 0 };
}

function showWith(state: MachineState, check: string, output: string): Omit<Inner, "canonical"> {
  return { state: withDevice(state, mark(deviceOf(state), check)), output, code: 0 };
}

function generateKeys(state: MachineState): Omit<Inner, "canonical"> {
  const cfg = deviceOf(state).running;
  if (cfg.hostname === "Router") return { state, output: "% Please define a hostname other than Router.\n", code: 1 };
  if (!cfg.domain) return { state, output: "% Please define a domain-name first.\n", code: 1 };
  const result = edit(state, (current) => ({ ...current, keys: true }));
  return { ...result, output: `The name for the keys will be: ${cfg.hostname}.${cfg.domain}\n% The key modulus size is 2048 bits\n% Generating 2048 bit RSA keys, keys will be non-exportable...\n[OK] (elapsed time was 1 seconds)\n` };
}

const PATTERNS: Pattern[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "user"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ({ state, output: "", code: 0 }) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "config"), output: "Enter configuration commands, one per line.  End with CNTL/Z.\n", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["config-if"], run: (state) => ({ state: setMode(state, "config"), output: "", code: 0 }) },
  { words: ["end"], modes: ["config", "config-if"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["hostname", "<name>"], modes: ["config"], run: (state, args) => edit(state, (cfg) => ({ ...cfg, hostname: args[0] })) },
  { words: ["enable", "secret", "<word>"], modes: ["config"], run: (state) => edit(state, (cfg) => ({ ...cfg, enableSecret: true })) },
  { words: ["no", "enable", "secret"], modes: ["config"], run: (state) => edit(state, (cfg) => ({ ...cfg, enableSecret: false })) },
  { words: ["username", "<name>", "secret", "<word>"], modes: ["config"], run: (state, args) => edit(state, (cfg) => (cfg.users.includes(args[0]) ? cfg : { ...cfg, users: [...cfg.users, args[0]] })) },
  { words: ["ip", "domain-name", "<domain>"], modes: ["config"], run: (state, args) => edit(state, (cfg) => ({ ...cfg, domain: args[0] })) },
  { words: ["crypto", "key", "generate", "rsa", "modulus", "2048"], modes: ["config"], run: (state) => generateKeys(state) },
  { words: ["ip", "ssh", "version", "2"], modes: ["config"], run: (state) => edit(state, (cfg) => ({ ...cfg, sshV2: true })) },
  { words: ["line", "vty", "0", "4"], modes: ["config"], run: (state) => ({ state: setMode(state, "config-if", "line vty 0 4"), output: "", code: 0 }) },
  { words: ["login", "local"], modes: ["config-if"], run: (state) => edit(state, (cfg) => ({ ...cfg, vtyLogin: "local" })) },
  { words: ["transport", "input", "ssh"], modes: ["config-if"], run: (state) => edit(state, (cfg) => ({ ...cfg, vtyTransport: "ssh" })) },
  { words: ["transport", "input", "all"], modes: ["config-if"], run: (state) => edit(state, (cfg) => ({ ...cfg, vtyTransport: "all" })) },
  { words: ["show", "version"], modes: SHOW_MODES, run: (state) => showWith(state, "show:version", showVersion()) },
  { words: ["show", "ip", "interface", "brief"], modes: SHOW_MODES, run: (state) => showWith(state, "show:interfaces", showIpInterfaceBrief()) },
  { words: ["show", "ip", "ssh"], modes: SHOW_MODES, run: (state) => showWith(state, deviceOf(state).running.keys ? "show:ssh-on" : "show:ssh-off", showIpSsh(deviceOf(state).running)) },
  { words: ["show", "flash:"], modes: SHOW_MODES, run: (state) => showWith(state, "show:flash", dirFlash()) },
  { words: ["dir", "flash:"], modes: SHOW_MODES, run: (state) => showWith(state, "show:flash", dirFlash()) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (state) => showWith(state, "show:running", showConfig(deviceOf(state).running)) },
  { words: ["show", "startup-config"], modes: ["privileged"], run: (state) => showWith(state, "show:startup", showConfig(deviceOf(state).startup)) },
  { words: ["copy", "running-config", "startup-config"], modes: ["privileged"], run: (state) => save(state) },
  { words: ["write", "memory"], modes: ["privileged"], run: (state) => save(state) },
  ...COPY_SOURCES.map((source): Pattern => ({ words: ["copy", source, "<url>"], modes: ["privileged"], run: (state, args) => copyTo(state, source, args[0]) })),
];

/** `banner motd #text#` takes free text between delimiters, so it is handled before the word-by-word matcher. */
function banner(state: MachineState, line: string): Inner | null {
  const match = /^banner\s+motd\s+(\S)(.*)\1\s*$/i.exec(line);
  if (!match || state.switchSession.mode !== "config") return null;
  const text = match[2].trim();
  if (!text) return { state, output: "% Please provide a banner message.\n", code: 1, canonical: "banner motd" };
  return { ...edit(state, (cfg) => ({ ...cfg, banner: text })), canonical: "banner motd" };
}

function matchWord(patternWord: string | undefined, lowerToken: string, rawToken: string): string | null {
  if (patternWord === undefined) return null;
  const placeholder = PLACEHOLDERS[patternWord];
  if (placeholder) return placeholder(rawToken);
  if (patternWord === lowerToken) return patternWord;
  if (/^\d+$/.test(lowerToken) || patternWord.includes("/") || /^[a-z]+:\/\//.test(lowerToken)) return null;
  return patternWord.startsWith(lowerToken) ? patternWord : null;
}

/** Applies `| include`, `| begin` or `| section` to a show command's output. */
function pipeOutput(output: string, operation: string, text: string) {
  const lines = output.replace(/\n$/, "").split("\n");
  if (operation === "include") return lines.filter((line) => line.includes(text));
  if (operation === "begin") {
    const start = lines.findIndex((line) => line.includes(text));
    return start < 0 ? [] : lines.slice(start);
  }
  // section: the matching line, and the indented lines that follow it.
  const kept: string[] = [];
  let inside = false;
  for (const line of lines) {
    if (line.includes(text) && !line.startsWith(" ")) inside = true;
    else if (!line.startsWith(" ")) inside = false;
    if (inside) kept.push(line);
  }
  return kept;
}

export function runDevice(state: MachineState, _device: DeviceId, line: string): Inner {
  const currentPrompt = devicePrompt(state);
  const banned = banner(state, line);
  if (banned) return banned;
  const mode = state.switchSession.mode;
  const pipe = /^(.*?)\s*\|\s*(\S+)\s*(.*)$/.exec(line);
  const command = pipe ? pipe[1] : line;
  const tokens = command.split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());

  let alive = PATTERNS.filter((pattern) => pattern.modes.includes(mode));
  const starts: number[] = [];
  let cursor = command.indexOf(tokens[0]);
  for (const token of tokens) {
    starts.push(cursor);
    cursor = command.indexOf(token, cursor) + token.length;
    while (command[cursor] === " " || command[cursor] === "\t") cursor += 1;
  }
  const chosen: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const fitting = alive.filter((pattern) => pattern.words.length > index && matchWord(pattern.words[index], lower[index], tokens[index]) !== null);
    if (fitting.length === 0) {
      const caret = " ".repeat(currentPrompt.length + (starts[index] ?? 0)) + "^";
      return { state, output: `${caret}\n% Invalid input detected at '^' marker.\n`, code: 1 };
    }
    const exact = fitting.filter((pattern) => pattern.words[index] === lower[index] || PLACEHOLDERS[pattern.words[index]]);
    const pool = exact.length > 0 ? exact : fitting;
    const keywords = new Set(pool.map((pattern) => pattern.words[index]));
    if (keywords.size > 1 && exact.length === 0) return { state, output: `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`, code: 1 };
    chosen.push(matchWord(pool[0].words[index], lower[index], tokens[index])!);
    alive = pool;
  }
  const full = alive.filter((pattern) => pattern.words.length === tokens.length);
  if (full.length === 0) return { state, output: "% Incomplete command.\n", code: 1 };
  const pattern = full[0];
  const args = chosen.filter((_, index) => PLACEHOLDERS[pattern.words[index]]);
  const result = pattern.run(state, args);
  const canonical = chosen.join(" ").replace(/^(copy \S+) (?:scp|tftp|ftp):.*$/, "$1 <backup>");
  if (!pipe) return { ...result, canonical };
  if (chosen[0] !== "show") return { state, output: `${" ".repeat(currentPrompt.length + command.length + 1)}^\n% Invalid input detected at '^' marker.\n`, code: 1 };
  const operation = ["include", "begin", "section"].find((word) => word.startsWith(pipe[2].toLowerCase()));
  if (!operation) return { state, output: "% Invalid input detected at '^' marker.\n", code: 1 };
  if (!pipe[3]) return { state, output: "% Incomplete command.\n", code: 1 };
  const kept = pipeOutput(result.output, operation, pipe[3]);
  return { ...result, output: kept.length ? `${kept.join("\n")}\n` : "", canonical: `${canonical} | ${operation} ${pipe[3]}` };
}

// ---------------------------------------------------------------- what the project checks

const initialFirst = (backup: Backup) => sameCfg(backup.cfg, INITIAL_RUNNING);

export const deviceChecks = {
  seen: (state: MachineState, check: string) => deviceOf(state).checks.includes(check),
  /** An encrypted backup of the configuration exactly as it was found, taken before any change. */
  backedUp: (state: MachineState) => deviceOf(state).backups.some((backup) => backup.method === "scp" && backup.server === BACKUP_IP && initialFirst(backup)),
  /** Backed up over TFTP only: the file is readable by anyone on the path. */
  tftpOnly: (state: MachineState) => deviceOf(state).backups.length > 0 && !deviceChecks.backedUp(state) && deviceOf(state).backups.some((backup) => backup.method === "tftp"),
  hostname: (state: MachineState) => deviceOf(state).running.hostname === "R1",
  secrets: (state: MachineState) => deviceOf(state).running.enableSecret && deviceOf(state).running.users.length > 0,
  ssh: (state: MachineState) => {
    const cfg = deviceOf(state).running;
    return cfg.keys && cfg.sshV2 && cfg.vtyLogin === "local" && cfg.vtyTransport === "ssh" && cfg.users.length > 0;
  },
  banner: (state: MachineState) => Boolean(deviceOf(state).running.banner),
  /** The startup configuration holds the finished baseline and the default route that was only ever in RAM. */
  saved: (state: MachineState) => {
    const device = deviceOf(state);
    return sameCfg(device.startup, device.running) && device.startup.defaultRoute && device.startup.hostname === "R1" && device.startup.enableSecret;
  },
  differs: (state: MachineState) => !sameCfg(deviceOf(state).running, deviceOf(state).startup),
};
