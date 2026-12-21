import { INTERNET_IP, INTERNET_NAME, OFFICE_GATEWAY, OFFICE_SUBNET, OS_LABEL, RULE_CHOICES, SERVICES, subnetProblem } from "./scenario";
import { CLIPBOARDS, LAB_TABS, NET_MODES, OSES } from "./types";
import type { ConsoleLine, LabAction, LabProject, LabState, Network, Pkt, Vm } from "./types";

const MAX_NETWORKS = 6;
const MAX_VMS = 6;
const MAX_CONSOLE = 200;
const MAX_TRAFFIC = 400;
const MAX_JOURNAL = 4000;
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,23}$/;

const netById = (state: LabState, id: string) => state.networks.find((network) => network.id === id);
const prefix = (subnet: string) => subnet.slice(0, subnet.lastIndexOf("."));
const networkSubnet = (network: Network) => (network.mode === "bridged" ? OFFICE_SUBNET : network.subnet);

/** The machine's address on one of its adapters, or null when that adapter is not attached. */
export function adapterIp(state: LabState, vm: Vm, slot: 0 | 1): string | null {
  const network = vm.adapters[slot] ? netById(state, vm.adapters[slot]) : undefined;
  return network ? `${prefix(networkSubnet(network))}.${100 + vm.seq}` : null;
}

export function vmAddresses(state: LabState, vm: Vm) {
  return ([0, 1] as const).flatMap((slot) => {
    const ip = adapterIp(state, vm, slot);
    return ip ? [{ slot, ip, network: netById(state, vm.adapters[slot])! }] : [];
  });
}

const hasMode = (state: LabState, vm: Vm, ...modes: string[]) => vmAddresses(state, vm).some((item) => modes.includes(item.network.mode));

/** Which lab machine owns an address, on any of its adapters. */
function ownerOf(state: LabState, ip: string) {
  for (const vm of state.vms) {
    const hit = vmAddresses(state, vm).find((item) => item.ip === ip);
    if (hit) return { vm, network: hit.network };
  }
  return null;
}

export type Reach = { ok: boolean; network?: string };

/** Whether `from` gets an answer from `address` (an IP address or the internet name). */
export function reach(state: LabState, from: Vm, address: string): Reach {
  if (address === OFFICE_GATEWAY) return { ok: hasMode(state, from, "bridged") };
  if (address === INTERNET_NAME || address === INTERNET_IP) return { ok: hasMode(state, from, "nat", "bridged") };
  const owner = ownerOf(state, address);
  if (!owner || owner.vm.name === from.name) return { ok: false };
  const shared = vmAddresses(state, from).find((item) => item.network.id === owner.network.id);
  return shared ? { ok: true, network: shared.network.id } : { ok: false };
}

function tokens(input: string): string[] {
  return (input.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((part) => part.replace(/^["']|["']$/g, ""));
}

type Out = { lines: string[]; error?: boolean };
const err = (...lines: string[]): Out => ({ lines, error: true });

function uuidFor(vm: string, name: string) {
  let hash = 2166136261;
  for (const char of `${vm}/${name}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const hex = (hash.toString(16) + "0123456789abcdef").padEnd(32, "0").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function hostCommand(state: LabState, parts: string[]): { out: Out; state: LabState } {
  const [command, ...rest] = parts;
  if (command?.toLowerCase() === "help") return { state, out: { lines: ["Commands on your laptop:", '  VBoxManage list vms', '  VBoxManage snapshot "<vm>" take "<snapshot name>"', '  VBoxManage snapshot "<vm>" list', "Pick a virtual machine in the console list to run ping, nmap, tcpdump and tshark inside it."] } };
  if (command?.toLowerCase() !== "vboxmanage") return { state, out: err(`'${command}' is not available on the host in this simulation. Type help.`) };
  const [sub, a, b, c] = rest;
  if (sub === "list" && a === "vms") return { state, out: { lines: state.vms.map((vm) => `"${vm.name}" {${uuidFor(vm.name, "vm")}}`) } };
  if (sub === "snapshot") {
    const vm = state.vms.find((item) => item.name === a);
    if (!vm) return { state, out: err(`VBoxManage: error: Could not find a registered machine named '${a ?? ""}'`) };
    if (b === "list") {
      return { state, out: vm.snapshots.length ? { lines: vm.snapshots.map((name) => `   Name: ${name} (UUID: ${uuidFor(vm.name, name)})`) } : err("This machine does not have any snapshots") };
    }
    if (b === "take" && c) {
      if (vm.snapshots.includes(c)) return { state, out: err(`VBoxManage: error: Snapshot with the name '${c}' already exists`) };
      const vms = state.vms.map((item) => (item.name === vm.name ? { ...item, snapshots: [...item.snapshots, c.slice(0, 40)] } : item));
      return { state: { ...state, vms }, out: { lines: ["0%...10%...20%...30%...40%...50%...60%...70%...80%...90%...100%", `Snapshot taken. UUID: ${uuidFor(vm.name, c)}`] } };
    }
  }
  return { state, out: err("VBoxManage: error: Invalid command line. Try: VBoxManage snapshot \"<vm>\" take \"<name>\"") };
}

function pingCount(args: string[]): { count: number; host: string } | null {
  let count = 4;
  let host = "";
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "-c" || args[index] === "-n") {
      count = Number(args[index + 1]);
      index += 1;
    } else host = args[index];
  }
  return host && Number.isInteger(count) && count >= 1 && count <= 10 ? { count, host } : null;
}

const fmtPacket = (index: number, packet: Pkt) => `${String(index + 1).padStart(3)}  ${(index * 0.000412).toFixed(6)}  ${packet.src} → ${packet.dst}  ${packet.proto.toUpperCase()}  ${packet.info}`;

function vmCommand(state: LabState, vm: Vm, parts: string[]): { out: Out; state: LabState } {
  const [raw, ...args] = parts;
  const command = raw.toLowerCase();
  const windows = vm.os === "windows";
  const addresses = vmAddresses(state, vm);
  if (command === "help") {
    const lines = ["Commands in this machine:", "  ip addr   (ipconfig on Windows)", "  ping [-c count] <address or name>"];
    if (!windows) lines.push("  nmap -sV <address>   (only for machines in your lab)", "  tcpdump -i eth0 -c <count> -w <file.pcap>", "  tshark -r <file.pcap> -Y <filter>   (icmp, tcp, or ip.addr == <address>)", "  ls");
    return { state, out: { lines } };
  }
  if (command === "ip" || command === "ipconfig") {
    if (command === "ip" && args[0] !== "addr" && args[0] !== "a") return { state, out: err('Usage: ip addr') };
    if (!addresses.length) return { state, out: { lines: windows ? ["Windows IP Configuration", "", "Ethernet adapter Ethernet: Media disconnected"] : ["1: lo: <LOOPBACK,UP> inet 127.0.0.1/8", "2: eth0: <NO-CARRIER> state DOWN"] } };
    return { state, out: { lines: addresses.map((item, index) => (windows ? `Ethernet adapter Ethernet ${index + 1}: IPv4 Address. . . : ${item.ip}   (${item.network.name}, ${item.network.mode})` : `${index + 2}: eth${index}: inet ${item.ip}/24   (${item.network.name}, ${item.network.mode})`)) } };
  }
  if (command === "ping") {
    const parsed = pingCount(args);
    if (!parsed) return { state, out: err(windows ? "Usage: ping [-n count] <address or name>" : "Usage: ping [-c count] <address or name>") };
    const result = reach(state, vm, parsed.host);
    const pings = [...state.pings, { vm: vm.name, target: parsed.host, ok: result.ok }].slice(-60);
    if (!result.ok) {
      const named = !/^\d+\.\d+\.\d+\.\d+$/.test(parsed.host);
      return { state: { ...state, pings }, out: err(...(named ? [`ping: ${parsed.host}: Temporary failure in name resolution`] : [`PING ${parsed.host} (${parsed.host}) 56(84) bytes of data.`, `--- ${parsed.host} ping statistics ---`, `${parsed.count} packets transmitted, 0 received, 100% packet loss`])) };
    }
    const dst = INTERNET_NAME === parsed.host ? INTERNET_IP : parsed.host;
    const lines = [`PING ${parsed.host} (${dst}) 56(84) bytes of data.`];
    for (let index = 1; index <= parsed.count; index += 1) lines.push(`64 bytes from ${dst}: icmp_seq=${index} ttl=64 time=0.${400 + index * 7} ms`);
    lines.push(`--- ${parsed.host} ping statistics ---`, `${parsed.count} packets transmitted, ${parsed.count} received, 0% packet loss`);
    let traffic = state.traffic;
    if (result.network) {
      const src = addresses.find((item) => item.network.id === result.network)!.ip;
      const added: Pkt[] = [];
      for (let index = 1; index <= parsed.count; index += 1) {
        added.push({ network: result.network, src, dst, proto: "icmp", info: `Echo (ping) request  seq=${index}` }, { network: result.network, src: dst, dst: src, proto: "icmp", info: `Echo (ping) reply    seq=${index}` });
      }
      traffic = [...traffic, ...added].slice(-MAX_TRAFFIC);
    }
    return { state: { ...state, pings, traffic }, out: { lines } };
  }
  if (windows && ["nmap", "tcpdump", "tshark", "ls"].includes(command)) return { state, out: err(`'${raw}' is not recognized as an internal or external command. Use the Ubuntu or analyst machine for this tool.`) };
  if (command === "ls") return { state, out: { lines: Object.entries(state.pcaps).filter(([, pcap]) => pcap.vm === vm.name).map(([file]) => file) } };
  if (command === "nmap") {
    const target = args.filter((arg) => !arg.startsWith("-")).at(-1);
    if (!target) return { state, out: err("Usage: nmap -sV <address>") };
    const owner = /^\d+\.\d+\.\d+\.\d+$/.test(target) ? ownerOf(state, target) : null;
    if (!owner) {
      const scans = [...state.scans, { vm: vm.name, target, inScope: false }].slice(-40);
      return { state: { ...state, scans }, out: err(`Refused in the simulation: ${target} is not one of your lab machines.`, "A real scan of a network you do not own, without written permission, can be a crime. Scan only the machines you built.") };
    }
    const scans = [...state.scans, { vm: vm.name, target, inScope: true }].slice(-40);
    const result = reach(state, vm, target);
    if (!result.ok) return { state: { ...state, scans }, out: { lines: ["Starting Nmap 7.94 ( https://nmap.org )", "Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn", "Nmap done: 1 IP address (0 hosts up) scanned in 3.02 seconds"] } };
    const services = SERVICES[owner.vm.os];
    const src = vmAddresses(state, vm).find((item) => item.network.id === result.network)!.ip;
    const packets: Pkt[] = services.flatMap((service) => [
      { network: result.network!, src, dst: target, proto: "tcp" as const, info: `52114 → ${service.port} [SYN]` },
      { network: result.network!, src: target, dst: src, proto: "tcp" as const, info: `${service.port} → 52114 [SYN, ACK]` },
    ]);
    const lines = [
      "Starting Nmap 7.94 ( https://nmap.org )",
      `Nmap scan report for ${target}`,
      "Host is up (0.00045s latency).",
      `Not shown: ${1000 - services.length} closed tcp ports (reset)`,
      "PORT    STATE SERVICE       VERSION",
      ...services.map((service) => `${`${service.port}/tcp`.padEnd(7)} open  ${service.service.padEnd(13)} ${service.version}`.trimEnd()),
      "Nmap done: 1 IP address (1 host up) scanned in 6.51 seconds",
    ];
    return { state: { ...state, scans, traffic: [...state.traffic, ...packets].slice(-MAX_TRAFFIC) }, out: { lines } };
  }
  if (command === "tcpdump") {
    const value = (flag: string) => args[args.indexOf(flag) + 1];
    const file = value("-w");
    const count = Number(value("-c"));
    if (!file || !/^[\w.-]{1,40}\.pcap$/.test(file) || !Number.isInteger(count) || count < 1 || count > 1000) return { state, out: err("Usage: tcpdump -i eth0 -c <count> -w <file.pcap>") };
    if (value("-i") !== "eth0") return { state, out: err(`tcpdump: ${value("-i") ?? "(no interface)"}: No such device exists`, "Use -i eth0 on this machine.") };
    const mine = new Set(addresses.map((item) => item.network.id));
    const packets = state.traffic.filter((packet) => mine.has(packet.network)).slice(-count);
    return {
      state: { ...state, pcaps: { ...state.pcaps, [file]: { vm: vm.name, packets } } },
      out: { lines: ["tcpdump: listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes", `${packets.length} packets captured`, `${packets.length} packets received by filter`, "0 packets dropped by kernel"] },
    };
  }
  if (command === "tshark") {
    const file = args[args.indexOf("-r") + 1];
    const filter = (args[args.indexOf("-Y") + 1] ?? "").trim();
    const pcap = file ? state.pcaps[file] : undefined;
    if (!pcap || pcap.vm !== vm.name) return { state, out: err(`tshark: The file "${file ?? ""}" doesn't exist.`) };
    let shown = pcap.packets;
    if (filter === "icmp" || filter === "tcp") shown = shown.filter((packet) => packet.proto === filter);
    else if (/^ip\.addr == \d+\.\d+\.\d+\.\d+$/.test(filter)) shown = shown.filter((packet) => packet.src === filter.slice(11) || packet.dst === filter.slice(11));
    else if (filter) return { state, out: err(`tshark: "${filter}" isn't a filter this simulation understands. Try icmp, tcp or ip.addr == <address>.`) };
    return { state: { ...state, reads: [...state.reads, { file, filter, shown: shown.length }].slice(-40) }, out: { lines: shown.length ? shown.map((packet, index) => fmtPacket(index, packet)) : ["(no packets match)"] } };
  }
  return { state, out: err(windows ? `'${raw}' is not recognized as an internal or external command, operable program or batch file.` : `${raw}: command not found. Type help.`) };
}

function runConsole(state: LabState, input: string): LabState {
  const text = input.trim().slice(0, 200);
  if (!text) return state;
  const lines: ConsoleLine[] = [{ target: state.target, kind: "input", text }];
  if (text.toLowerCase() === "clear") return { ...state, console: [] };
  const parts = tokens(text);
  let next = state;
  let out: Out;
  if (state.target === "host") ({ state: next, out } = hostCommand(state, parts));
  else {
    const vm = state.vms.find((item) => item.name === state.target);
    ({ state: next, out } = vm ? vmCommand(state, vm, parts) : { state, out: err("That machine no longer exists. Pick another from the list.") });
  }
  for (const line of out.lines) lines.push({ target: state.target, kind: out.error ? "error" : "output", text: line });
  return { ...next, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
}

export function applyAction(project: LabProject, state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case "tab.open":
      if (!LAB_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "net.create": {
      const name = action.name.trim();
      if (!NAME.test(name)) return { ...state, message: "Give the network a short name using letters, numbers, dots, dashes or underscores." };
      if (!NET_MODES.includes(action.mode)) return state;
      if (state.networks.length >= MAX_NETWORKS) return { ...state, message: "That is enough networks for one lab." };
      if (state.networks.some((network) => network.name === name)) return { ...state, message: `A network named ${name} already exists.` };
      const bridged = action.mode === "bridged";
      const subnet = bridged ? OFFICE_SUBNET : action.subnet.trim();
      if (!bridged) {
        const problem = subnetProblem(subnet);
        if (problem) return { ...state, message: problem };
        if (subnet === OFFICE_SUBNET) return { ...state, message: "That is the office network (192.168.1.0/24). A lab range must not overlap it." };
        if (state.networks.some((network) => network.subnet === subnet && network.mode !== "bridged")) return { ...state, message: "Another lab network already uses that range." };
      }
      const network: Network = { id: `net${state.nextNetwork}`, name, mode: action.mode, subnet };
      return { ...state, networks: [...state.networks, network], nextNetwork: state.nextNetwork + 1, message: `Created ${action.mode} network ${name}${bridged ? " on the office network (bridged)." : ` (${subnet}).`}` };
    }
    case "net.delete": {
      if (!netById(state, action.id)) return state;
      const vms = state.vms.map((vm) => ({ ...vm, adapters: vm.adapters.map((id) => (id === action.id ? "" : id)) as [string, string] }));
      return { ...state, networks: state.networks.filter((network) => network.id !== action.id), vms, message: "Network deleted. Adapters on it are now unattached." };
    }
    case "vm.create": {
      const name = action.name.trim();
      if (!NAME.test(name)) return { ...state, message: "Give the machine a short name using letters, numbers, dots, dashes or underscores." };
      if (!OSES.includes(action.os)) return state;
      if (state.vms.length >= MAX_VMS) return { ...state, message: "That is enough machines for one lab." };
      if (state.vms.some((vm) => vm.name === name)) return { ...state, message: `A machine named ${name} already exists.` };
      // New machines start from the old template: shared folders and clipboard sharing on, no network.
      const vm: Vm = { name, os: action.os, seq: state.nextSeq, adapters: ["", ""], sharedFolders: true, clipboard: "bidirectional", snapshots: [] };
      return { ...state, vms: [...state.vms, vm], nextSeq: state.nextSeq + 1, message: `Created ${name} (${OS_LABEL[action.os]}) with no network adapter attached.` };
    }
    case "vm.delete": {
      if (!state.vms.some((vm) => vm.name === action.name)) return state;
      return { ...state, vms: state.vms.filter((vm) => vm.name !== action.name), target: state.target === action.name ? "host" : state.target, message: `Deleted ${action.name}.` };
    }
    case "vm.adapter": {
      if (![0, 1].includes(action.slot) || (action.network && !netById(state, action.network))) return state;
      if (!state.vms.some((vm) => vm.name === action.name)) return state;
      const vms = state.vms.map((vm) => {
        if (vm.name !== action.name) return vm;
        const adapters: [string, string] = [...vm.adapters];
        adapters[action.slot] = action.network;
        return { ...vm, adapters };
      });
      return { ...state, vms };
    }
    case "vm.sharing":
      if (!CLIPBOARDS.includes(action.clipboard) || !state.vms.some((vm) => vm.name === action.name)) return state;
      return { ...state, vms: state.vms.map((vm) => (vm.name === action.name ? { ...vm, sharedFolders: action.sharedFolders === true, clipboard: action.clipboard } : vm)) };
    case "console.target":
      return action.target === "host" || state.vms.some((vm) => vm.name === action.target) ? { ...state, target: action.target } : state;
    case "console.run":
      return runConsole(state, action.input);
    case "rule.toggle":
      if (!RULE_CHOICES.some((rule) => rule.id === action.id)) return state;
      return { ...state, rules: state.rules.includes(action.id) ? state.rules.filter((id) => id !== action.id) : [...state.rules, action.id] };
    case "journal.set":
      return { ...state, journal: action.value.slice(0, MAX_JOURNAL) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
