import type { CommandResult } from "./az";
import { parseCidr } from "./ops";
import { tokenize } from "./shell";
import type { CloudState, CloudVm } from "./types";

/** The address the sim's terminal connects from: the home connection of the person asking for help. */
export const HOME_ADDRESS = "198.51.100.7";

function ipNumber(address: string) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address);
  if (!match) return null;
  const octets = match.slice(1).map(Number);
  if (octets.some((n) => n > 255)) return null;
  return ((octets[0] * 256 + octets[1]) * 256 + octets[2]) * 256 + octets[3];
}

function sourceMatches(source: string, address: string) {
  const text = source.trim();
  if (text === "*" || /^(any|internet)$/i.test(text)) return true;
  const value = ipNumber(address);
  if (value === null) return false;
  const cidr = parseCidr(text.includes("/") ? text : `${text}/32`);
  return Boolean(cidr && value >= cidr.start && value <= cidr.end);
}

function portMatches(range: string, port: number) {
  const text = range.trim();
  if (text === "*") return true;
  const [low, high] = text.split("-").map(Number);
  return port >= low && port <= (high ?? low);
}

/** Does the NSG on the VM's subnet let `address` reach `port`? Rules are read in priority order; the default is deny. */
export function nsgAllows(state: CloudState, vm: CloudVm, port: number, address: string) {
  const vnet = state.vnets.find((item) => item.subscriptionId === vm.subscriptionId && item.name === vm.vnet);
  const subnet = vnet?.subnets.find((item) => item.name === vm.subnet);
  const nsg = subnet?.nsg ? state.nsgs.find((item) => item.subscriptionId === vm.subscriptionId && item.name === subnet.nsg) : undefined;
  if (!nsg) return false;
  const rules = nsg.rules.filter((rule) => rule.direction === "Inbound" && (rule.protocol === "Tcp" || rule.protocol === "*")).sort((a, b) => a.priority - b.priority);
  for (const rule of rules) {
    if (portMatches(rule.destinationPort, port) && sourceMatches(rule.source, address)) return rule.access === "Allow";
  }
  return false;
}

/** The VM whose public address is `host`. Private addresses do not answer from the internet. */
function vmAtPublicAddress(state: CloudState, host: string) {
  return state.vms.find((vm) => vm.publicIp === host);
}

export type PortResult = "open" | "timeout" | "refused";

export function probe(state: CloudState, host: string, port: number): PortResult {
  const vm = vmAtPublicAddress(state, host);
  if (!vm || vm.powerState !== "running") return "timeout";
  if (!nsgAllows(state, vm, port, HOME_ADDRESS)) return "timeout";
  const listening = vm.os === "Linux" ? port === 22 : port === 3389;
  return listening ? "open" : "refused";
}

function keyPath(path: string) {
  return path.replace(/^~\//, "").replace(/^\.\//, "");
}

export function runSshKeygen(state: CloudState, line: string): CommandResult {
  const { words } = tokenize(line);
  let file = ".ssh/id_ed25519";
  let type = "ed25519";
  for (let index = 1; index < words.length; index += 1) {
    if (words[index] === "-f" && words[index + 1]) file = keyPath(words[++index]);
    else if (words[index] === "-t" && words[index + 1]) type = words[++index];
  }
  if (!["ed25519", "rsa", "ecdsa"].includes(type)) return { state, output: `unknown key type ${type}`, ok: false };
  if (file in state.files) return { state, output: `${file} already exists.\nOverwrite (y/n)? The sim cannot answer prompts: choose another file name with -f.`, ok: false };
  const body = `${type}-${file.replace(/\W/g, "").slice(0, 12)}`;
  const files = { ...state.files, [file]: `-----BEGIN OPENSSH PRIVATE KEY-----\n(simulated ${type} key)\n-----END OPENSSH PRIVATE KEY-----\n`, [`${file}.pub`]: `ssh-${type} AAAA${body} alex@laptop\n` };
  const output = `Generating public/private ${type} key pair.\nYour identification has been saved in ${file}\nYour public key has been saved in ${file}.pub\nThe key fingerprint is:\nSHA256:4kYb1xQe0m3Zr7vN2uHcT9aLwPjD8sRfG5oXiE6nVtA alex@laptop`;
  return { state: { ...state, files }, output, ok: true };
}

export function runSsh(state: CloudState, line: string): CommandResult {
  const { words } = tokenize(line);
  let identity: string | null = null;
  let target: string | null = null;
  for (let index = 1; index < words.length; index += 1) {
    if (words[index] === "-i" && words[index + 1]) identity = keyPath(words[++index]);
    else if (!words[index].startsWith("-")) target = words[index];
  }
  if (!target) return { state, output: "usage: ssh [-i identity_file] [user@]hostname", ok: false };
  const [user, host] = target.includes("@") ? target.split("@") : ["alex", target];
  const warn = identity && !(identity in state.files) ? `Warning: Identity file ${identity} not accessible: No such file or directory.\n` : "";
  const result = probe(state, host, 22);
  if (result === "timeout") return { state, output: `ssh: connect to host ${host} port 22: Connection timed out`, ok: false };
  if (result === "refused") return { state, output: `ssh: connect to host ${host} port 22: Connection refused`, ok: false };
  const vm = vmAtPublicAddress(state, host)!;
  if (!identity || !(identity in state.files) || user !== vm.adminUser) {
    return { state, output: `${warn}${user}@${host}: Permission denied (publickey).`, ok: false };
  }
  return { state, output: `Welcome to Ubuntu 22.04.4 LTS (GNU/Linux 6.5.0-1018-azure x86_64)\n\n${user}@${vm.name}:~$ exit\nlogout\nConnection to ${host} closed.`, ok: true };
}

export function runTestNetConnection(state: CloudState, line: string): CommandResult {
  const { words } = tokenize(line);
  let host: string | null = null;
  let port: number | null = null;
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index].toLowerCase();
    if ((word === "-computername" || word === "-computer") && words[index + 1]) host = words[++index];
    else if (word === "-port" && words[index + 1]) port = Number(words[++index]);
    else if (!words[index].startsWith("-") && !host) host = words[index];
  }
  if (!host) return { state, output: "Test-NetConnection: Cannot bind argument to parameter 'ComputerName'.", ok: false };
  if (port === null) return { state, output: `ComputerName           : ${host}\nRemoteAddress          : ${host}\nPingSucceeded          : False`, ok: true };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { state, output: `Test-NetConnection: Cannot validate argument on parameter 'Port'. The ${words.join(" ")} argument is not a valid port.`, ok: false };
  const result = probe(state, host, port);
  const open = result === "open";
  const warning = open ? "" : `WARNING: TCP connect to (${host} : ${port}) failed\n`;
  return {
    state,
    output: `${warning}ComputerName     : ${host}\nRemoteAddress    : ${host}\nRemotePort       : ${port}\nInterfaceAlias   : Wi-Fi\nSourceAddress    : 192.168.1.20\nTcpTestSucceeded : ${open ? "True" : "False"}`,
    ok: true,
  };
}
