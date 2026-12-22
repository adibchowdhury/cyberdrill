import { fail, ok } from "./commands";
import type { Ctx, Result } from "./commands";
import type { FwRule, FwState, MachineState } from "./types";

/**
 * Host firewall work on an Ubuntu server: ufw (status, default, allow, deny, reject, limit, delete, enable, disable),
 * ss -tlnp, and nc -zv as a port test. The two lab machines the learner tests from (a laptop outside the company and a
 * PC on the admin network) answer `ssh <machine> nc -zv ...` so a rule can be proved from outside, not from the loopback.
 * Rules are plain data in `state.fw`, matched top to bottom with the default policy last, as ufw's chains do.
 */

export const FW_COMMANDS = ["ufw", "ss", "nc"];
/** The server's own address, and the machines the learner tests from. */
export const SERVER_IP = "192.168.10.30";
export const MACHINES: Record<string, { ip: string; where: string }> = {
  laptop: { ip: "198.51.100.17", where: "outside the company" },
  "admin-pc": { ip: "192.168.10.5", where: "the admin network" },
};
/** The address the learner's own SSH session comes from. */
const SESSION_FROM = "192.168.10.5";

const SERVICES: Record<string, string> = { "22": "ssh", "80": "http", "443": "https", "3306": "mysql", "8080": "http-alt", "5432": "postgresql", "53": "domain" };
const BY_NAME: Record<string, string> = { OpenSSH: "22", ssh: "22", http: "80", https: "443", mysql: "3306", domain: "53", postgresql: "5432", "http-alt": "8080" };

const LISTENERS: FwState["listeners"] = [
  { proto: "tcp", addr: "0.0.0.0", port: 22, proc: "sshd", pid: 702 },
  { proto: "tcp", addr: "[::]", port: 22, proc: "sshd", pid: 702 },
  { proto: "tcp", addr: "0.0.0.0", port: 80, proc: "nginx", pid: 931 },
  { proto: "tcp", addr: "[::]", port: 80, proc: "nginx", pid: 931 },
  { proto: "tcp", addr: "0.0.0.0", port: 443, proc: "nginx", pid: 931 },
  { proto: "tcp", addr: "[::]", port: 443, proc: "nginx", pid: 931 },
  { proto: "tcp", addr: "0.0.0.0", port: 3306, proc: "mysqld", pid: 1187 },
  { proto: "tcp", addr: "0.0.0.0", port: 8080, proc: "node", pid: 1342 },
  { proto: "tcp", addr: "127.0.0.1", port: 5432, proc: "postgres", pid: 1066 },
  { proto: "udp", addr: "127.0.0.53%lo", port: 53, proc: "systemd-resolve", pid: 655 },
];

export function fwOf(state: MachineState): FwState {
  return (state.fw ??= { active: false, defaultIn: "allow", defaultOut: "allow", rules: [], listeners: LISTENERS.map((l) => ({ ...l })), enables: [], tests: [], boots: 0, logging: "off" });
}

// ---- rule matching ---------------------------------------------------------------------------

const toInt = (ip: string) => ip.split(".").reduce((n, p) => n * 256 + Number(p), 0);
const isIp = (text: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(text) && text.split(".").every((p) => Number(p) <= 255);
const isCidr = (text: string) => {
  const [ip, len] = text.split("/");
  return isIp(ip) && (len === undefined || (/^\d{1,2}$/.test(len) && Number(len) <= 32));
};
export const inNet = (ip: string, net: string) => {
  const [base, len] = net.split("/");
  const bits = len === undefined ? 32 : Number(len);
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return ((toInt(ip) & mask) >>> 0) === ((toInt(base) & mask) >>> 0);
};

/** What the firewall does with a TCP connection to `port` from `source`: allow, drop or reject. */
export function verdict(fw: FwState, source: string, port: number, proto: "tcp" | "udp" = "tcp"): "allow" | "drop" | "reject" {
  if (!fw.active) return "allow";
  for (const rule of fw.rules) {
    if (rule.v6 || rule.out) continue;
    if (rule.port !== undefined && rule.port !== port) continue;
    if (rule.proto !== "any" && rule.proto !== proto) continue;
    if (rule.from && !inNet(source, rule.from)) continue;
    return rule.action === "allow" || rule.action === "limit" ? "allow" : rule.action === "reject" ? "reject" : "drop";
  }
  return fw.defaultIn === "allow" ? "allow" : fw.defaultIn === "reject" ? "reject" : "drop";
}

/** What the firewall does with an outgoing connection to `dest` on `port`: the outgoing rules top to bottom, then the default outgoing policy. */
export function outVerdict(fw: FwState, dest: string, port: number, proto: "tcp" | "udp"): "allow" | "drop" | "reject" {
  if (!fw.active) return "allow";
  for (const rule of fw.rules) {
    if (rule.v6 || !rule.out) continue;
    if (rule.port !== undefined && rule.port !== port) continue;
    if (rule.proto !== "any" && rule.proto !== proto) continue;
    if (rule.to && !inNet(dest, rule.to)) continue;
    return rule.action === "allow" || rule.action === "limit" ? "allow" : rule.action === "reject" ? "reject" : "drop";
  }
  return fw.defaultOut === "allow" ? "allow" : fw.defaultOut === "reject" ? "reject" : "drop";
}

/** Whether the firewall, once active, still lets the learner's own SSH session in. */
export const sshStillAllowed = (fw: FwState) => verdict({ ...fw, active: true }, SESSION_FROM, 22) === "allow";

// ---- ufw -------------------------------------------------------------------------------------

const USAGE = "ERROR: Invalid syntax\n\nUsage: ufw COMMAND\n\nCommands:\n enable                         enables the firewall\n disable                        disables the firewall\n default ARG                    set default policy\n status                         show firewall status\n status numbered                show firewall status as numbered list of RULES\n status verbose                 show verbose firewall status\n allow ARGS                     add allow rule\n deny ARGS                      add deny rule\n reject ARGS                    add reject rule\n limit ARGS                     add limit rule\n delete RULE|NUM                delete RULE\n";

type Spec = { port?: number; proto: FwRule["proto"]; from?: string; to?: string };

/** Reads the target of a rule: `80/tcp`, `ssh`, or `from NET [to any] [port N] [proto tcp]`. Returns an error line when it makes no sense. */
function parseSpec(words: string[]): Spec | string {
  if (!words.length) return "";
  if (words[0] !== "from" && words[0] !== "to" && !words.includes("from")) {
    if (words.length > 1) return "";
    const [target, proto] = words[0].split("/");
    if (proto !== undefined && proto !== "tcp" && proto !== "udp") return `ERROR: Invalid protocol '${proto}'\n`;
    const num = /^\d+$/.test(target) ? target : BY_NAME[target];
    if (num === undefined) return `ERROR: Could not find a profile matching '${words[0]}'\n`;
    if (Number(num) < 1 || Number(num) > 65535) return `ERROR: Bad port '${target}'\n`;
    return { port: Number(num), proto: (proto as Spec["proto"]) ?? (BY_NAME[target] ? "tcp" : "any") };
  }
  const spec: Spec = { proto: "any" };
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const next = words[i + 1];
    if (word === "from" && next !== undefined) {
      if (next !== "any" && !isCidr(next)) return `ERROR: Bad source address\n`;
      if (next !== "any") spec.from = next;
      i += 1;
    } else if (word === "to" && next !== undefined) {
      if (next !== "any" && !isCidr(next)) return `ERROR: Bad destination address\n`;
      if (next !== "any") spec.to = next;
      i += 1;
    } else if ((word === "port") && next !== undefined) {
      if (!/^\d+$/.test(next) || Number(next) < 1 || Number(next) > 65535) return `ERROR: Bad port '${next}'\n`;
      spec.port = Number(next);
      i += 1;
    } else if (word === "proto" && next !== undefined) {
      if (next !== "tcp" && next !== "udp") return `ERROR: Unsupported protocol '${next}'\n`;
      spec.proto = next;
      i += 1;
    } else return "";
  }
  return spec;
}

const sameRule = (a: FwRule, b: FwRule) => a.action === b.action && a.port === b.port && a.proto === b.proto && (a.from ?? "") === (b.from ?? "") && a.v6 === b.v6 && !!a.out === !!b.out && (a.to ?? "") === (b.to ?? "");

function ruleTo(rule: FwRule) {
  const port = rule.port === undefined ? "" : rule.proto === "any" ? String(rule.port) : `${rule.port}/${rule.proto}`;
  const base = rule.to ? (port ? `${rule.to} ${port}` : rule.to) : port || "Anywhere";
  return rule.v6 ? `${base} (v6)` : base;
}
const ruleFrom = (rule: FwRule) => {
  const text = rule.from ? rule.from : rule.v6 ? "Anywhere (v6)" : "Anywhere";
  return rule.out ? `${text.padEnd(26)} (out)` : text;
};

function table(fw: FwState, numbered: boolean, direction: boolean) {
  const rows = fw.rules.map((rule, i) => {
    const action = `${rule.action.toUpperCase()}${rule.out ? " OUT" : direction ? " IN" : ""}`;
    const label = numbered ? `[${String(i + 1).padStart(2)}] ` : "";
    return `${label}${ruleTo(rule).padEnd(26)} ${action.padEnd(11)} ${ruleFrom(rule)}`;
  });
  const pad = numbered ? "     " : "";
  return `\n${pad}${"To".padEnd(26)} ${"Action".padEnd(11)} From\n${pad}${"--".padEnd(26)} ${"------".padEnd(11)} ----\n${rows.join("\n")}${rows.length ? "\n" : ""}`;
}

function status(fw: FwState, mode: "plain" | "numbered" | "verbose") {
  if (!fw.active) return "Status: inactive\n";
  const head = "Status: active\n";
  const policy = `Default: ${fw.defaultIn} (incoming), ${fw.defaultOut} (outgoing), disabled (routed)`;
  const verbose = mode === "verbose" ? `Logging: ${fw.logging === "off" ? "off" : `on (${fw.logging})`}\n${policy}\nNew profiles: skip\n` : "";
  if (!fw.rules.length && mode !== "verbose") return head;
  return head + verbose + table(fw, mode === "numbered", mode !== "plain");
}

function runUfw(ctx: Ctx, args: string[]): Result {
  const { state } = ctx;
  if (state.user !== "root") return fail("ERROR: You need to be root to run this script\n", 1);
  const fw = fwOf(state);
  const words: string[] = [];
  let force = false;
  for (const arg of args) {
    if (arg === "--force") force = true;
    else if (arg === "--dry-run" || arg === "-q" || arg === "--quiet") continue;
    else words.push(arg);
  }
  const cmd = words.shift();
  // `ufw allow out ...` and `ufw allow in ...`: the direction comes right after the action.
  let out = false;
  if (["allow", "deny", "reject", "limit"].includes(cmd ?? "") && (words[0] === "out" || words[0] === "in")) out = words.shift() === "out";
  const confirmed = force || /^\s*y/i.test(ctx.stdin ?? "");

  switch (cmd) {
    case "status": {
      const mode = words[0];
      if (mode && mode !== "verbose" && mode !== "numbered") return fail(USAGE, 1);
      return ok(status(fw, (mode as "verbose" | "numbered" | undefined) ?? "plain"));
    }
    case "enable": {
      if (!fw.active && !confirmed) return ok("Command may disrupt existing ssh connections. Proceed with operation (y|n)? Aborted\n");
      const safe = sshStillAllowed(fw);
      const net = !!state.schedule?.at.some((job) => /ufw\s+disable/.test(job.command));
      fw.active = true;
      fw.enables.push({ safe, net });
      const warning = safe ? "" : `\n[HackLynx simulation] Your SSH session stopped answering. Nothing allows port 22 from your address (${SESSION_FROM}), so the default policy blocked it.\nThe data centre would need an hour to reach the console. Run sudo ufw disable, add the SSH rule, then enable again.\n`;
      return ok(`Firewall is active and enabled on system startup\n${warning}`);
    }
    case "disable":
      fw.active = false;
      return ok("Firewall stopped and disabled on system startup\n");
    case "reload":
      return ok(fw.active ? "Firewall reloaded\n" : "Firewall not enabled (skipping reload)\n");
    case "logging": {
      if (!["on", "off", "low", "medium", "high"].includes(words[0] ?? "")) return fail(USAGE, 1);
      fw.logging = words[0] === "on" ? "low" : (words[0] as FwState["logging"]);
      return ok(fw.logging === "off" ? "Logging disabled\n" : "Logging enabled\n");
    }
    case "default": {
      const [policy, direction] = words;
      if (!["allow", "deny", "reject"].includes(policy ?? "") || !["incoming", "outgoing", "routed"].includes(direction ?? "")) return fail(USAGE, 1);
      if (direction === "routed") return ok(`Default routed policy changed to '${policy}'\n(be sure to update your rules accordingly)\n`);
      if (direction === "incoming") fw.defaultIn = policy as FwState["defaultIn"];
      else fw.defaultOut = policy as FwState["defaultOut"];
      return ok(`Default ${direction} policy changed to '${policy}'\n(be sure to update your rules accordingly)\n`);
    }
    case "allow":
    case "deny":
    case "reject":
    case "limit": {
      const spec = parseSpec(words);
      if (typeof spec === "string") return fail(spec || USAGE, 1);
      if (spec.port === undefined && !spec.from && !spec.to) return fail(USAGE, 1);
      if (!out && spec.to) return fail("ERROR: Unsupported destination address in this simulation. Use: to any\n", 1);
      if (out && spec.from) return fail("ERROR: Unsupported source address for an outgoing rule in this simulation. Use: ufw allow out to ADDRESS port N proto udp\n", 1);
      const made: FwRule[] = [{ action: cmd, port: spec.port, proto: spec.proto, from: spec.from, v6: false, ...(out ? { out: true, to: spec.to } : {}) }];
      // A rule with no address applies to IPv6 too, as a second line.
      if (!spec.from && !spec.to) made.push({ action: cmd, port: spec.port, proto: spec.proto, v6: true, ...(out ? { out: true } : {}) });
      let text = "";
      for (const rule of made) {
        if (fw.rules.some((r) => sameRule(r, rule))) text += `Skipping adding existing rule${rule.v6 ? " (v6)" : ""}\n`;
        else {
          fw.rules.push(rule);
          text += `Rule added${rule.v6 ? " (v6)" : ""}\n`;
        }
      }
      return ok(text);
    }
    case "delete": {
      const target = words[0];
      if (target === undefined) return fail(USAGE, 1);
      if (/^\d+$/.test(target)) {
        const rule = fw.rules[Number(target) - 1];
        if (!rule) return fail(`ERROR: Could not find rule '${target}'\n`, 1);
        const shown = `Deleting:\n ${rule.action} ${rule.from ? `from ${rule.from} to any port ${rule.port} proto ${rule.proto}` : ruleTo({ ...rule, v6: false })}\n`;
        if (!confirmed) return ok(`${shown}Proceed with operation (y|n)? Aborted\n`);
        fw.rules.splice(Number(target) - 1, 1);
        return ok(`${shown}Rule deleted${rule.v6 ? " (v6)" : ""}\n`);
      }
      const action = target as FwRule["action"];
      if (!["allow", "deny", "reject", "limit"].includes(action)) return fail(USAGE, 1);
      const rest = words.slice(1);
      const delOut = rest[0] === "out";
      if (rest[0] === "out" || rest[0] === "in") rest.shift();
      const spec = parseSpec(rest);
      if (typeof spec === "string") return fail(spec || USAGE, 1);
      const hit = (r: FwRule) => r.action === action && r.port === spec.port && r.proto === spec.proto && (r.from ?? "") === (spec.from ?? "") && !!r.out === delOut && (r.to ?? "") === (spec.to ?? "");
      const gone = fw.rules.filter(hit);
      if (!gone.length) return ok("Could not delete non-existent rule\n" + (spec.from || spec.to ? "" : "Could not delete non-existent rule (v6)\n"));
      fw.rules = fw.rules.filter((r) => !hit(r));
      return ok(gone.map((r) => `Rule deleted${r.v6 ? " (v6)" : ""}\n`).join(""));
    }
    default:
      return fail(USAGE, 1);
  }
}

// ---- ss ------------------------------------------------------------------------------------------

function runSs(state: MachineState, args: string[]): Result {
  const fw = fwOf(state);
  let letters = "";
  for (const arg of args) {
    if (!/^-[a-zA-Z]+$/.test(arg)) return fail(`Usage: ss [ OPTIONS ]\n       ss [ OPTIONS ] [ FILTER ]\n`, 1);
    letters += arg.slice(1);
  }
  for (const letter of letters) if (!"tulnpa4H".includes(letter)) return fail(`ss: invalid option -- '${letter}'\nUsage: ss [ OPTIONS ]\n       ss [ OPTIONS ] [ FILTER ]\n`, 1);
  const wantTcp = letters.includes("t");
  const wantUdp = letters.includes("u");
  if (!letters.includes("l") && !letters.includes("a")) return ok("");
  const showProc = letters.includes("p");
  const rows = fw.listeners.filter((l) => (wantTcp && l.proto === "tcp") || (wantUdp && l.proto === "udp") || (!wantTcp && !wantUdp && l.proto === "tcp"));
  const withNetid = wantTcp && wantUdp;
  const head = `${withNetid ? "Netid  " : ""}${"State".padEnd(8)}${"Recv-Q".padEnd(8)}${"Send-Q".padEnd(8)}${"Local Address:Port".padEnd(25)}${"Peer Address:Port".padEnd(20)}${showProc ? "Process" : ""}`.trimEnd();
  const lines = rows.map((l) => {
    const local = `${l.addr}:${l.port}`;
    const peer = l.addr.startsWith("[") ? "[::]:*" : "0.0.0.0:*";
    const proc = showProc && state.user === "root" ? `users:(("${l.proc}",pid=${l.pid},fd=${l.port === 22 ? 3 : 6}))` : "";
    const queue = l.proto === "udp" ? ["UNCONN", "0", "0"] : ["LISTEN", "0", l.port === 22 || l.port === 80 || l.port === 443 ? "511" : "128"];
    const base = `${withNetid ? `${l.proto}`.padEnd(7) : ""}${queue[0].padEnd(8)}${queue[1].padEnd(8)}${queue[2].padEnd(8)}${local.padEnd(25)}${peer.padEnd(20)}${proc}`;
    return base.trimEnd();
  });
  return ok(letters.includes("H") ? lines.join("\n") + (lines.length ? "\n" : "") : `${head}\n${lines.join("\n")}${lines.length ? "\n" : ""}`);
}

// ---- nc and the lab machines ----------------------------------------------------------------

/** Runs `nc -z[v] [-w N] HOST PORT` as if from a machine at address `from` ("local" is the server itself, over the loopback). */
function runNc(state: MachineState, args: string[], from: string | "local"): Result {
  const fw = fwOf(state);
  let verbose = false;
  let zero = false;
  const operands: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-w" || arg === "-W") i += 1;
    else if (arg.startsWith("-") && arg.length > 1) {
      for (const letter of arg.slice(1)) {
        if (letter === "v") verbose = true;
        else if (letter === "z") zero = true;
        else if (letter === "w") continue;
        else if (!"4nu6".includes(letter)) return fail(`nc: invalid option -- '${letter}'\nusage: nc [-46CDdFhklNnrStUuvZz] [-I length] [-i interval] [-M ttl]\n`, 1);
      }
    } else operands.push(arg);
  }
  if (!zero) return fail("nc: this simulation tests ports only; use -z, for example: nc -zv -w 3 192.168.10.30 80\n", 1);
  const [host, portText] = operands;
  if (!host || !portText) return fail("usage: nc [-46CDdFhklNnrStUuvZz] [-I length] [-i interval] [-M ttl] [-m minttl] [-O length]\n          [-P proxy_username] [-p source_port] [-q seconds] [-s sourceaddr]\n          [-T keyword] [-V rtable] [-W recvlimit] [-w timeout]\n          [-X proxy_protocol] [-x proxy_address[:port]] [destination] [port]\n", 1);
  if (!/^\d+$/.test(portText)) return fail(`nc: port number invalid: ${portText}\n`, 1);
  const port = Number(portText);
  const toServer = host === SERVER_IP || host === "web02" || host === "127.0.0.1" || host === "localhost";
  if (!toServer) return { out: "", err: `nc: connect to ${host} port ${port} (tcp) failed: No route to host\n`, code: 1 };
  const source = from === "local" ? "127.0.0.1" : from;
  const local = from === "local";
  const decision = local ? "allow" : verdict(fw, source, port);
  const open = fw.listeners.some((l) => l.proto === "tcp" && l.port === port && (l.addr === "0.0.0.0" || l.addr === "[::]" || (local && l.addr === "127.0.0.1")));
  const name = SERVICES[String(port)] ?? "unknown";
  const target = host === "localhost" ? "localhost" : host;
  let result: "succeeded" | "refused" | "timeout";
  if (decision === "drop") result = "timeout";
  else if (decision === "reject" || !open) result = "refused";
  else result = "succeeded";
  fw.tests.push({ from: local ? "local" : source, port, result, at: state.log.length });
  if (result === "succeeded") return ok(verbose ? `Connection to ${target} ${port} port [tcp/${name}] succeeded!\n` : "");
  const err = result === "timeout" ? `nc: connect to ${target} port ${port} (tcp) timed out: Operation now in progress\n` : `nc: connect to ${target} port ${port} (tcp) failed: Connection refused\n`;
  return { out: "", err, code: 1 };
}

/** `ssh [user@]laptop|admin-pc nc ...`: the lab machines the learner tests from. Returns null for any other host. */
export function runLabSsh(state: MachineState, args: string[]): Result | null {
  const rest = args.filter((a, i) => !(a === "-o" || args[i - 1] === "-o"));
  const target = rest.find((a) => !a.startsWith("-"));
  if (!target) return null;
  const host = target.includes("@") ? target.slice(target.indexOf("@") + 1) : target;
  const machine = MACHINES[host];
  if (!machine) return null;
  const command = rest.slice(rest.indexOf(target) + 1);
  if (!command.length) return fail("This simulation runs one command per ssh call. Give a command, for example: ssh laptop nc -zv -w 3 192.168.10.30 80\n", 1);
  if (command[0] !== "nc") return fail(`bash: ${command[0]}: command not found\n`, 127);
  return runNc(state, command.slice(1), machine.ip);
}

export function runFwCommand(ctx: Ctx, name: string, args: string[]): Result | null {
  switch (name) {
    case "ufw":
      return runUfw(ctx, args);
    case "ss":
      return runSs(ctx.state, args);
    case "nc":
      return runNc(ctx.state, args, "local");
    default:
      return null;
  }
}

/** A reboot: ufw's saved rules and policy load again. Nothing the learner did with the firewall is lost, and nothing unsaved is invented. */
export function rebootFw(state: MachineState) {
  if (state.fw) state.fw.boots += 1;
}
