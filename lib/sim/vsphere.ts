import { reduce } from "./engine";
import { isIpv4, wildMatch } from "./format";
import { lookup, normalizePath, parentPath } from "./fs";
import type { MachineState, VsHost, VsRef, VsSnapshot, VsphereState } from "./types";

// VMware PowerCLI against a small simulated vSphere environment (module 40): connect to vCenter or an
// ESXi host, read hosts, datastores, VMs and snapshots, fix a host's management network, remove
// snapshots, consolidate disks and move a VM to another datastore. Nothing leaves the simulation.

export type VsphereResult = { state: MachineState; lines: string[] };

const DAY = 86_400_000;
const lower = (text: string) => text.toLowerCase();

export const VCENTER = "vcenter.example.com";

class VsError extends Error {}
const fail = (command: string, message: string): never => {
  throw new VsError(`${command} : ${message}`);
};

type Row = Record<string, unknown>;
type Out = { refs?: VsRef[]; rows?: Row[]; cols?: string[]; text?: string[]; errors?: string[] };

type Context = { state: MachineState; vs: VsphereState; now: number; cwd: string; iso: string };

// ---------------------------------------------------------------- the inventory

export function freeSpaceGB(vs: VsphereState, datastore: string) {
  const store = vs.datastores.find((item) => item.name === datastore);
  if (!store) return 0;
  const onStore = vs.vms.filter((vm) => vm.datastore === datastore);
  const used = store.otherGB + onStore.reduce((total, vm) => total + vm.usedGB, 0) + vs.snapshots.filter((snap) => onStore.some((vm) => vm.name === snap.vm)).reduce((total, snap) => total + snap.sizeGB, 0);
  return store.capacityGB - used;
}

const snapshotKey = (snap: VsSnapshot) => `${snap.vm}|${snap.name}`;
const snapshotsOf = (vs: VsphereState, vm: string) => vs.snapshots.filter((snap) => snap.vm === vm);

function visibleHosts(vs: VsphereState) {
  if (vs.connected === null || lower(vs.connected) === VCENTER) return vs.hosts;
  return vs.hosts.filter((host) => lower(host.name) === lower(vs.connected ?? "") || host.ip === vs.connected);
}

function connectedHost(vs: VsphereState) {
  return vs.connected && lower(vs.connected) !== VCENTER ? visibleHosts(vs)[0] : undefined;
}

const hostOf = (vs: VsphereState, key: string) => vs.hosts.find((host) => host.name === key);
const vmOf = (vs: VsphereState, key: string) => vs.vms.find((vm) => vm.name === key);
const storeOf = (vs: VsphereState, key: string) => vs.datastores.find((store) => store.name === key);

function macOf(host: VsHost) {
  const tail = host.name.replace(/\D/g, "").padStart(2, "0");
  return `00:50:56:6a:3c:${tail}`;
}

function formatCreated(ms: number) {
  const date = new Date(ms);
  let hour = date.getUTCHours();
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${hour}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())} ${suffix}`;
}

// A property of an inventory object, or undefined when it has no such property.
function property(ctx: Context, ref: VsRef, name: string): unknown {
  const key = lower(name);
  const { vs } = ctx;
  if (ref.kind === "host") {
    const host = hostOf(vs, ref.key);
    if (!host) return undefined;
    const table: Row = { name: host.name, connectionstate: host.state, powerstate: "PoweredOn", numcpu: 16, memorytotalgb: 128, version: "8.0.2" };
    return table[key];
  }
  if (ref.kind === "datastore") {
    const store = storeOf(vs, ref.key);
    if (!store) return undefined;
    const table: Row = { name: store.name, type: store.type, capacitygb: store.capacityGB, freespacegb: freeSpaceGB(vs, store.name), state: "Available" };
    return table[key];
  }
  if (ref.kind === "vm") {
    const vm = vmOf(vs, ref.key);
    if (!vm) return undefined;
    const table: Row = {
      name: vm.name,
      powerstate: vm.power,
      numcpu: vm.numCpu,
      memorygb: vm.memoryGB,
      vmhost: vm.host,
      datastore: vm.datastore,
      usedspacegb: vm.usedGB + snapshotsOf(vs, vm.name).reduce((total, snap) => total + snap.sizeGB, 0),
      provisionedspacegb: vm.provisionedGB,
      "extensiondata.runtime.consolidationneeded": vm.consolidationNeeded,
    };
    return table[key];
  }
  if (ref.kind === "snapshot") {
    const snap = vs.snapshots.find((item) => snapshotKey(item) === ref.key);
    if (!snap) return undefined;
    const table: Row = { name: snap.name, vm: snap.vm, description: snap.description, created: ctx.now - snap.ageDays * DAY, sizegb: snap.sizeGB, powerstate: "PoweredOff" };
    return table[key];
  }
  if (ref.kind === "nic") {
    const host = hostOf(vs, ref.key);
    if (!host) return undefined;
    const table: Row = { name: "vmk0", mac: macOf(host), dhcpenabled: host.dhcp, ip: host.ip, subnetmask: host.mask, devicename: "vmk0", portgroupname: "Management Network", vmhost: host.name };
    return table[key];
  }
  const cluster: Row = { name: "Prod", haenabled: true, hafailoverlevel: 1, drsenabled: true, drsautomationlevel: "FullyAutomated" };
  return cluster[key];
}

const DEFAULT_COLUMNS: Record<VsRef["kind"], string[]> = {
  host: ["Name", "ConnectionState", "PowerState", "NumCpu", "MemoryTotalGB", "Version"],
  datastore: ["Name", "FreeSpaceGB", "CapacityGB"],
  vm: ["Name", "PowerState", "NumCpu", "MemoryGB"],
  snapshot: ["Name", "Description", "PowerState"],
  nic: ["Name", "Mac", "DhcpEnabled", "IP", "SubnetMask", "DeviceName"],
  cluster: ["Name", "HAEnabled", "HAFailoverLevel", "DrsEnabled", "DrsAutomationLevel"],
};

const CANONICAL = new Set(Object.values(DEFAULT_COLUMNS).flat().concat(["VMHost", "UsedSpaceGB", "ProvisionedSpaceGB", "Datastore", "VM", "Created", "SizeGB", "PortGroupName", "State", "Type"]).map(lower));

function display(value: unknown, created = false) {
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "number") return created ? formatCreated(value) : String(Math.round(value * 100) / 100);
  return value === undefined || value === null ? "" : String(value);
}

function table(cols: string[], rows: string[][], numeric: boolean[]) {
  const widths = cols.map((col, index) => Math.max(col.length, ...rows.map((row) => row[index].length)));
  const cell = (text: string, index: number) => (numeric[index] ? text.padStart(widths[index]) : text.padEnd(widths[index]));
  const line = (items: string[]) => items.map((text, index) => cell(text, index)).join(" ").trimEnd();
  return ["", line(cols), line(cols.map((col) => "-".repeat(col.length))), ...rows.map(line), ""];
}

function render(ctx: Context, out: Out): string[] {
  const lines: string[] = [];
  if (out.refs && out.refs.length > 0) {
    const kind = out.refs[0].kind;
    const cols = DEFAULT_COLUMNS[kind];
    const rows = out.refs.map((ref) => cols.map((col) => display(property(ctx, ref, col), lower(col) === "created")));
    lines.push(...table(cols, rows, cols.map((col) => out.refs!.every((ref) => typeof property(ctx, ref, col) === "number"))));
  } else if (out.rows && out.cols && out.rows.length > 0) {
    const cols = out.cols;
    const rows = out.rows.map((row) => cols.map((col) => display(row[lower(col)], lower(col) === "created")));
    lines.push(...table(cols, rows, cols.map((col) => out.rows!.every((row) => typeof row[lower(col)] === "number" && lower(col) !== "created"))));
  } else if (out.text) lines.push(...out.text);
  if (out.errors) lines.push(...out.errors);
  return lines;
}

// ---------------------------------------------------------------- argument parsing

function words(text: string) {
  const items: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  const flush = () => {
    if (current !== "") items.push(current);
    current = "";
  };
  for (const char of text) {
    if (quote) {
      if (char === quote && depth === 0) quote = null;
      else current += char;
      continue;
    }
    if ((char === '"' || char === "'") && depth === 0) {
      quote = char;
      continue;
    }
    if (char === "(" || char === "{") depth += 1;
    if (char === ")" || char === "}") depth -= 1;
    if (/\s/.test(char) && depth === 0) flush();
    else current += char;
  }
  flush();
  return items;
}

function splitPipes(text: string) {
  const stages: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = null;
      current += char;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    if (char === "(" || char === "{") depth += 1;
    if (char === ")" || char === "}") depth -= 1;
    if (char === "|" && depth === 0) {
      stages.push(current.trim());
      current = "";
    } else current += char;
  }
  stages.push(current.trim());
  return stages;
}

type Args = { positional: string[]; named: Record<string, string>; switches: Record<string, boolean> };

const SWITCHES = new Set(["descending", "vmkernel", "runasync", "force", "autosize", "wrap"]);

function parseArgs(tokens: string[]): Args {
  const args: Args = { positional: [], named: {}, switches: {} };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const flag = /^-([A-Za-z]+)(?::(.*))?$/.exec(token);
    if (!flag) {
      args.positional.push(token);
      continue;
    }
    const name = lower(flag[1]);
    if (flag[2] !== undefined) args.switches[name] = !/^\$?(false|0)$/i.test(flag[2]);
    else if (SWITCHES.has(name)) args.switches[name] = true;
    else if (index + 1 < tokens.length) {
      args.named[name] = tokens[index + 1];
      index += 1;
    } else args.switches[name] = true;
  }
  return args;
}

const arg = (args: Args, ...names: string[]) => names.map((name) => args.named[name]).find((value) => value !== undefined);

// A name or a parenthesised / variable expression that stands for inventory objects.
function refsOf(ctx: Context, token: string | undefined): VsRef[] | null {
  if (!token) return null;
  const text = token.trim();
  if (text.startsWith("$")) return ctx.vs.variables[lower(text.slice(1))] ?? [];
  if (text.startsWith("(") && text.endsWith(")")) return runPipeline(ctx, text.slice(1, -1)).refs ?? [];
  return null;
}

function nameOf(ctx: Context, token: string | undefined) {
  const refs = refsOf(ctx, token);
  return refs ? refs[0]?.key : token;
}

// ---------------------------------------------------------------- cmdlets

function needConnection(ctx: Context, command: string) {
  if (!ctx.vs.connected) fail(command, "You are not currently connected to any servers. Please connect first using a Connect-VIServer or Connect-CIServer cmdlet.");
}

function nameFilter<T extends { name: string }>(items: T[], pattern: string | undefined) {
  return pattern ? items.filter((item) => wildMatch(lower(pattern), lower(item.name))) : items;
}

function connect(ctx: Context, args: Args): Out {
  const server = arg(args, "server") ?? args.positional[0];
  if (!server) return fail("Connect-VIServer", "Cannot bind argument to parameter 'Server' because it is null.");
  const { vs } = ctx;
  let target: string | null = null;
  if (lower(server) === VCENTER) target = VCENTER;
  else {
    const host = vs.hosts.find((item) => lower(item.name) === lower(server) || item.ip === server);
    if (!host) fail("Connect-VIServer", `${server}: Could not resolve the server name or reach that address.`);
    else if (lower(host.name) === lower(server) && host.ip !== host.dnsIp) {
      fail("Connect-VIServer", `${server}: A connection could not be made because the host did not respond. The DNS name resolves to ${host.dnsIp}, but the host answers on another address.`);
    } else target = host!.name;
  }
  vs.connected = target;
  if (target === VCENTER) vs.usedVCenter = true;
  return { cols: ["Name", "Port", "User"], rows: [{ name: target === VCENTER ? VCENTER : server, port: 443, user: target === VCENTER ? "EXAMPLE\\Administrator" : "root" }] };
}

function getHosts(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Get-VMHost");
  const { vs } = ctx;
  const pattern = arg(args, "name") ?? args.positional[0];
  const named = nameOf(ctx, pattern);
  let hosts = visibleHosts(vs);
  if (input?.refs?.length && input.refs[0].kind === "vm") hosts = hosts.filter((host) => input.refs!.some((ref) => vmOf(vs, ref.key)?.host === host.name));
  const found = nameFilter(hosts, named);
  if (named && found.length === 0 && !/[*?]/.test(named)) fail("Get-VMHost", `VMHost with name '${named}' was not found using the specified filter(s).`);
  return { refs: found.map((host) => ({ kind: "host", key: host.name })) };
}

function getDatastores(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Get-Datastore");
  const { vs } = ctx;
  const named = nameOf(ctx, arg(args, "name") ?? args.positional[0]);
  let stores = vs.datastores;
  const vmToken = arg(args, "vm");
  const vmRefs = input?.refs?.[0]?.kind === "vm" ? input.refs : (refsOf(ctx, vmToken) ?? (vmToken ? [{ kind: "vm" as const, key: vmToken }] : null));
  if (vmRefs) stores = stores.filter((store) => vmRefs.some((ref) => vmOf(vs, ref.key)?.datastore === store.name));
  const found = nameFilter(stores, named);
  if (named && found.length === 0 && !/[*?]/.test(named)) fail("Get-Datastore", `Datastore with name '${named}' was not found using the specified filter(s).`);
  vs.viewedDatastores = true;
  return { refs: found.map((store) => ({ kind: "datastore", key: store.name })) };
}

function getVms(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Get-VM");
  const { vs } = ctx;
  const named = nameOf(ctx, arg(args, "name") ?? args.positional[0]);
  const visible = new Set(visibleHosts(vs).map((host) => host.name));
  let vms = vs.vms.filter((vm) => visible.has(vm.host));
  const sources = [...(input?.refs ?? []), ...(refsOf(ctx, arg(args, "datastore")) ?? []), ...(refsOf(ctx, arg(args, "vmhost", "location")) ?? [])];
  const storeName = arg(args, "datastore");
  if (storeName && !storeName.startsWith("$") && !storeName.startsWith("(")) sources.push({ kind: "datastore", key: storeOf(vs, storeName)?.name ?? storeName });
  const hostName = arg(args, "vmhost");
  if (hostName && !hostName.startsWith("$") && !hostName.startsWith("(")) sources.push({ kind: "host", key: hostName });
  if (sources.length > 0) {
    vms = vms.filter((vm) => sources.some((ref) => (ref.kind === "datastore" && vm.datastore === ref.key) || (ref.kind === "host" && lower(vm.host) === lower(ref.key)) || (ref.kind === "vm" && vm.name === ref.key)));
    if (sources.some((ref) => ref.kind === "datastore")) vs.viewedVmSpace = true;
  }
  const found = nameFilter(vms, named);
  if (named && found.length === 0 && !/[*?]/.test(named)) fail("Get-VM", `VM with name '${named}' was not found using the specified filter(s).`);
  vs.viewedVmSpace = vs.viewedVmSpace || sources.some((ref) => ref.kind === "datastore");
  return { refs: found.map((vm) => ({ kind: "vm", key: vm.name })) };
}

function getSnapshots(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Get-Snapshot");
  const { vs } = ctx;
  const vmToken = arg(args, "vm");
  let vmNames: string[] | null = null;
  if (input?.refs?.length) vmNames = input.refs.filter((ref) => ref.kind === "vm").map((ref) => ref.key);
  else if (vmToken) vmNames = (refsOf(ctx, vmToken) ?? [{ kind: "vm" as const, key: vmToken }]).map((ref) => ref.key);
  if (vmNames) {
    for (const name of vmNames) if (!vmOf(vs, name)) fail("Get-Snapshot", `VM with name '${name}' was not found using the specified filter(s).`);
  }
  const named = arg(args, "name");
  const found = nameFilter(vs.snapshots.filter((snap) => (vmNames ? vmNames.includes(snap.vm) : true)), named);
  vs.viewedSnapshots = true;
  return { refs: found.map((snap) => ({ kind: "snapshot", key: snapshotKey(snap) })) };
}

function getCluster(ctx: Context): Out {
  needConnection(ctx, "Get-Cluster");
  if (connectedHost(ctx.vs)) fail("Get-Cluster", "This operation needs vCenter Server. You are connected to a single ESXi host.");
  return { refs: [{ kind: "cluster", key: "Prod" }] };
}

function getNics(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Get-VMHostNetworkAdapter");
  const { vs } = ctx;
  const direct = connectedHost(vs);
  const hostToken = arg(args, "vmhost");
  let hosts: string[];
  if (input?.refs?.length) hosts = input.refs.filter((ref) => ref.kind === "host").map((ref) => ref.key);
  else if (hostToken) hosts = (refsOf(ctx, hostToken) ?? [{ kind: "host" as const, key: hostToken }]).map((ref) => ref.key);
  else hosts = visibleHosts(vs).map((host) => host.name);
  const refs: VsRef[] = [];
  for (const name of hosts) {
    const host = vs.hosts.find((item) => lower(item.name) === lower(name));
    if (!host) fail("Get-VMHostNetworkAdapter", `VMHost with name '${name}' was not found using the specified filter(s).`);
    else if (!direct && host.state === "NotResponding") fail("Get-VMHostNetworkAdapter", `The host '${host.name}' is not responding, so vCenter cannot read its network adapters.`);
    else if (direct && direct.name !== host.name) fail("Get-VMHostNetworkAdapter", `VMHost with name '${name}' was not found using the specified filter(s).`);
    else refs.push({ kind: "nic", key: host!.name });
  }
  const named = arg(args, "name");
  return { refs: named && lower(named) !== "vmk0" ? [] : refs };
}

function settle(vs: VsphereState) {
  for (const host of vs.hosts) if (host.state === "NotResponding" && host.ip === host.dnsIp) host.state = "Connected";
}

function setNic(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Set-VMHostNetworkAdapter");
  const { vs } = ctx;
  const nics = input?.refs?.filter((ref) => ref.kind === "nic") ?? refsOf(ctx, arg(args, "virtualnic"))?.filter((ref) => ref.kind === "nic") ?? [];
  if (nics.length === 0) fail("Set-VMHostNetworkAdapter", "Cannot bind argument to parameter 'VirtualNic' because it is null. Pass the adapter from Get-VMHostNetworkAdapter.");
  const ip = arg(args, "ip");
  const mask = arg(args, "subnetmask");
  const dhcp = args.switches.dhcp;
  if (ip && !isIpv4(ip)) fail("Set-VMHostNetworkAdapter", `'${ip}' is not a valid IP address.`);
  if (ip && !mask) fail("Set-VMHostNetworkAdapter", "A static address needs -SubnetMask as well.");
  if (mask && !isIpv4(mask)) fail("Set-VMHostNetworkAdapter", `'${mask}' is not a valid subnet mask.`);
  if (!ip && dhcp === undefined) fail("Set-VMHostNetworkAdapter", "Nothing to change: pass -IP and -SubnetMask, or -Dhcp.");
  const direct = connectedHost(vs);
  for (const ref of nics) {
    const host = hostOf(vs, ref.key)!;
    if (!direct && host.state === "NotResponding") fail("Set-VMHostNetworkAdapter", `The host '${host.name}' is not responding.`);
    if (ip) {
      host.ip = ip;
      host.mask = mask!;
      host.dhcp = false;
    } else if (dhcp) host.dhcp = true;
    else host.dhcp = false;
    // The host answers on a new address, so the session that was talking to the old one is gone.
    if (direct && direct.name === host.name && ip) vs.connected = null;
  }
  settle(vs);
  return { refs: nics };
}

function setHost(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Set-VMHost");
  const { vs } = ctx;
  const refs = input?.refs?.filter((ref) => ref.kind === "host") ?? refsOf(ctx, arg(args, "vmhost") ?? args.positional[0]) ?? [];
  const typed = arg(args, "vmhost") ?? args.positional[0];
  const keys = refs.length > 0 ? refs.map((ref) => ref.key) : typed ? [typed] : [];
  const state = arg(args, "state");
  if (keys.length === 0) fail("Set-VMHost", "Cannot bind argument to parameter 'VMHost' because it is null.");
  if (!state || !["maintenance", "connected"].includes(lower(state))) fail("Set-VMHost", "Set -State to Connected or Maintenance.");
  const found: VsRef[] = [];
  for (const key of keys) {
    const host = vs.hosts.find((item) => lower(item.name) === lower(key));
    if (!host) fail("Set-VMHost", `VMHost with name '${key}' was not found using the specified filter(s).`);
    else if (host.state === "NotResponding") fail("Set-VMHost", `The host '${host.name}' is not responding to vCenter.`);
    else if (lower(state!) === "maintenance") {
      const running = vs.vms.filter((vm) => vm.host === host.name && vm.power === "PoweredOn");
      if (running.length > 0) fail("Set-VMHost", `The operation is waiting on '${host.name}': ${running.length} virtual machine(s) are still running on it (${running.map((vm) => vm.name).join(", ")}). Move them to another host or shut them down first.`);
      host.state = "Maintenance";
    } else host.state = "Connected";
    found.push({ kind: "host", key: host!.name });
  }
  return { refs: found };
}

function removeSnapshots(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Remove-Snapshot");
  const { vs } = ctx;
  const refs = input?.refs?.filter((ref) => ref.kind === "snapshot") ?? refsOf(ctx, arg(args, "snapshot") ?? args.positional[0])?.filter((ref) => ref.kind === "snapshot") ?? [];
  if (refs.length === 0) fail("Remove-Snapshot", "Cannot bind argument to parameter 'Snapshot' because it is null. Pipe the snapshots from Get-Snapshot.");
  const errors: string[] = [];
  for (const ref of refs) {
    const snap = vs.snapshots.find((item) => snapshotKey(item) === ref.key);
    if (!snap) continue;
    const vm = vmOf(vs, snap.vm)!;
    const free = freeSpaceGB(vs, vm.datastore);
    // Deleting a snapshot merges its delta disk into the parent first, which needs room on the datastore.
    if (snap.sizeGB > free) {
      errors.push(`Remove-Snapshot : Insufficient space on datastore '${vm.datastore}' to merge snapshot '${snap.name}' of VM '${vm.name}': ${snap.sizeGB} GB needed, ${free} GB free. Free some space first, for example by moving another VM with Move-VM.`);
      continue;
    }
    vs.snapshots = vs.snapshots.filter((item) => snapshotKey(item) !== ref.key);
  }
  return { errors };
}

function newSnapshot(ctx: Context, args: Args): Out {
  needConnection(ctx, "New-Snapshot");
  const { vs } = ctx;
  const vmName = nameOf(ctx, arg(args, "vm"));
  const name = arg(args, "name");
  if (!vmName || !vmOf(vs, vmName)) fail("New-Snapshot", `VM with name '${vmName ?? ""}' was not found using the specified filter(s).`);
  if (!name) fail("New-Snapshot", "Cannot bind argument to parameter 'Name' because it is null.");
  const vm = vmOf(vs, vmName!)!;
  if (freeSpaceGB(vs, vm.datastore) < 5) fail("New-Snapshot", `Datastore '${vm.datastore}' has under 5 GB free, so the snapshot cannot be created.`);
  vs.snapshots.push({ vm: vm.name, name: name!, description: arg(args, "description") ?? "", ageDays: 0, sizeGB: 0 });
  return { refs: [{ kind: "snapshot", key: `${vm.name}|${name}` }] };
}

function moveVm(ctx: Context, args: Args, input?: Out): Out {
  needConnection(ctx, "Move-VM");
  const { vs } = ctx;
  const refs = input?.refs?.filter((ref) => ref.kind === "vm") ?? refsOf(ctx, arg(args, "vm") ?? args.positional[0])?.filter((ref) => ref.kind === "vm") ?? [];
  const typed = arg(args, "vm") ?? args.positional[0];
  const names = refs.length > 0 ? refs.map((ref) => ref.key) : typed && !typed.startsWith("(") && !typed.startsWith("$") ? [typed] : [];
  if (names.length === 0) fail("Move-VM", "Cannot bind argument to parameter 'VM' because it is null.");
  const storeToken = arg(args, "datastore");
  const destinationToken = arg(args, "destination");
  if (!storeToken && !destinationToken) fail("Move-VM", "Give -Datastore (Storage vMotion) or -Destination (vMotion to another host).");
  const done: VsRef[] = [];
  for (const name of names) {
    const vm = vs.vms.find((item) => lower(item.name) === lower(name));
    if (!vm) fail("Move-VM", `VM with name '${name}' was not found using the specified filter(s).`);
    if (storeToken) {
      const storeName = nameOf(ctx, storeToken) ?? "";
      const store = vs.datastores.find((item) => lower(item.name) === lower(storeName));
      if (!store) fail("Move-VM", `Datastore with name '${storeName}' was not found using the specified filter(s).`);
      if (vm!.datastore === store!.name) fail("Move-VM", `VM '${vm!.name}' is already on datastore '${store!.name}'.`);
      const needed = vm!.usedGB + snapshotsOf(vs, vm!.name).reduce((total, snap) => total + snap.sizeGB, 0);
      const free = freeSpaceGB(vs, store!.name);
      if (needed > free) fail("Move-VM", `Insufficient space on datastore '${store!.name}' to relocate '${vm!.name}': ${needed} GB needed, ${free} GB free.`);
      vm!.datastore = store!.name;
      if (!vs.movedVms.includes(vm!.name)) vs.movedVms.push(vm!.name);
    }
    if (destinationToken) {
      const hostName = nameOf(ctx, destinationToken) ?? "";
      const host = vs.hosts.find((item) => lower(item.name) === lower(hostName));
      if (!host) fail("Move-VM", `VMHost with name '${hostName}' was not found using the specified filter(s).`);
      if (host!.state !== "Connected") fail("Move-VM", `The host '${host!.name}' is ${host!.state === "Maintenance" ? "in maintenance mode" : "not responding"}, so it cannot take a running VM.`);
      vm!.host = host!.name;
    }
    done.push({ kind: "vm", key: vm!.name });
  }
  return { refs: done };
}

function power(ctx: Context, command: string, args: Args, input?: Out): Out {
  needConnection(ctx, command);
  const { vs } = ctx;
  const refs = input?.refs?.filter((ref) => ref.kind === "vm") ?? refsOf(ctx, arg(args, "vm") ?? args.positional[0])?.filter((ref) => ref.kind === "vm") ?? [];
  const typed = arg(args, "vm") ?? args.positional[0];
  const names = refs.length > 0 ? refs.map((ref) => ref.key) : typed ? [typed] : [];
  if (names.length === 0) fail(command, "Cannot bind argument to parameter 'VM' because it is null.");
  const found: VsRef[] = [];
  for (const name of names) {
    const vm = vs.vms.find((item) => lower(item.name) === lower(name));
    if (!vm) fail(command, `VM with name '${name}' was not found using the specified filter(s).`);
    if (command === "Start-VM") {
      if (vm!.power === "PoweredOn") continue;
      const host = hostOf(vs, vm!.host);
      if (host?.state !== "Connected") fail(command, `The host '${vm!.host}' cannot run VMs right now.`);
      vm!.power = "PoweredOn";
    } else vm!.power = "PoweredOff";
    found.push({ kind: "vm", key: vm!.name });
  }
  return command === "Start-VM" ? { refs: found } : {};
}

// ---------------------------------------------------------------- pipeline helpers

type Literal = string | number | boolean;

function literal(ctx: Context, token: string): Literal {
  const text = token.trim();
  const days = /^\(Get-Date\)\.AddDays\(\s*(-?\d+(?:\.\d+)?)\s*\)$/i.exec(text);
  if (days) return ctx.now + Number(days[1]) * DAY;
  if (/^\(?Get-Date\)?$/i.test(text)) return ctx.now;
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  if (/^\$true$/i.test(text)) return true;
  if (/^\$false$/i.test(text)) return false;
  return text.replace(/^(["'])(.*)\1$/, "$2");
}

function valueOf(ctx: Context, item: VsRef | Row, prop: string): unknown {
  if ("kind" in item && "key" in item && typeof (item as VsRef).kind === "string" && typeof (item as VsRef).key === "string") return property(ctx, item as VsRef, prop);
  return (item as Row)[lower(prop)];
}

function whereObject(ctx: Context, args: string[], input: Out): Out {
  let text = args.join(" ").trim();
  if (text.startsWith("{") && text.endsWith("}")) text = text.slice(1, -1).trim();
  text = text.replace(/^-FilterScript\s+/i, "");
  const operator = /^\$_\.([\w.]+)\s+-(eq|ne|lt|gt|le|ge|like|notlike|match|notmatch)\s+(.+)$/i.exec(text) ?? /^([\w.]+)\s+-(eq|ne|lt|gt|le|ge|like|notlike|match|notmatch)\s+(.+)$/i.exec(text);
  const truthy = /^\$_\.([\w.]+)$/i.exec(text);
  if (!operator && !truthy) fail("Where-Object", "This simulation understands one comparison, for example { $_.Created -lt (Get-Date).AddDays(-7) } or Name -like 'DS*'.");
  const items: (VsRef | Row)[] = input.refs ?? input.rows ?? [];
  const keep = items.filter((item) => {
    if (truthy) return Boolean(valueOf(ctx, item, truthy[1]));
    const [, prop, op, rawRight] = operator!;
    const left = valueOf(ctx, item, prop);
    const right = literal(ctx, rawRight);
    const both = typeof left === "number" && typeof right === "number";
    const a = both ? left : lower(String(left ?? ""));
    const b = both ? right : lower(String(right));
    switch (lower(op)) {
      case "eq": return a === b;
      case "ne": return a !== b;
      case "lt": return a < b;
      case "gt": return a > b;
      case "le": return a <= b;
      case "ge": return a >= b;
      case "like": return wildMatch(String(b), String(a));
      case "notlike": return !wildMatch(String(b), String(a));
      case "match": return new RegExp(String(b), "i").test(String(a));
      default: return !new RegExp(String(b), "i").test(String(a));
    }
  });
  return input.refs ? { refs: keep as VsRef[] } : { rows: keep as Row[], cols: input.cols };
}

function canonicalName(prop: string) {
  const known = [...Object.values(DEFAULT_COLUMNS).flat(), "VMHost", "UsedSpaceGB", "ProvisionedSpaceGB", "Datastore", "VM", "Created", "SizeGB", "PortGroupName", "State", "Type"];
  return known.find((item) => lower(item) === lower(prop)) ?? prop;
}

function selectObject(ctx: Context, args: Args, input: Out): Out {
  const raw = args.positional.join(" ");
  if (/@\{/.test(raw)) fail("Select-Object", "Calculated properties (@{N=...;E=...}) are not supported in this simulation. Select plain property names.");
  const props = (arg(args, "property") ? [arg(args, "property")!] : [raw]).join(",").split(",").map((item) => item.trim()).filter(Boolean);
  const items: (VsRef | Row)[] = input.refs ?? input.rows ?? [];
  const first = arg(args, "first");
  const limited = first ? items.slice(0, Number(first)) : items;
  if (props.length === 0) return input.refs ? { refs: limited as VsRef[] } : { rows: limited as Row[], cols: input.cols };
  for (const prop of props) {
    if (!CANONICAL.has(lower(prop)) && !input.rows) fail("Select-Object", `The property "${prop}" cannot be found on this object. Verify that the property exists.`);
  }
  const cols = props.map(canonicalName);
  return { cols, rows: limited.map((item) => Object.fromEntries(cols.map((col) => [lower(col), valueOf(ctx, item, col)]))) };
}

function sortObject(ctx: Context, args: Args, input: Out): Out {
  const prop = arg(args, "property") ?? args.positional[0];
  if (!prop) return input;
  const items: (VsRef | Row)[] = input.refs ?? input.rows ?? [];
  const direction = args.switches.descending ? -1 : 1;
  const sorted = [...items].sort((left, right) => {
    const a = valueOf(ctx, left, prop);
    const b = valueOf(ctx, right, prop);
    if (typeof a === "number" && typeof b === "number") return (a - b) * direction;
    return lower(String(a ?? "")).localeCompare(lower(String(b ?? ""))) * direction;
  });
  return input.refs ? { refs: sorted as VsRef[] } : { rows: sorted as Row[], cols: input.cols };
}

function formatList(ctx: Context, input: Out): Out {
  const cols = input.cols ?? (input.refs?.[0] ? DEFAULT_COLUMNS[input.refs[0].kind] : []);
  const width = Math.max(0, ...cols.map((col) => col.length));
  const text: string[] = [];
  const items: (VsRef | Row)[] = input.refs ?? input.rows ?? [];
  for (const item of items) {
    text.push("");
    for (const col of cols) text.push(`${col.padEnd(width)} : ${display(valueOf(ctx, item, col), lower(col) === "created")}`);
  }
  return { text: [...text, ""] };
}

function outFile(ctx: Context, args: Args, input: Out): Out {
  const path = arg(args, "filepath", "path") ?? args.positional[0];
  if (!path) fail("Out-File", "Cannot bind argument to parameter 'FilePath' because it is null.");
  const place = parentPath(normalizePath(path!, ctx.cwd))?.path;
  if (place && !lookup(ctx.state.fs, place).node) fail("Out-File", `Could not find a part of the path '${normalizePath(path!, ctx.cwd)}'.`);
  const content = render(ctx, input).join("\r\n").replace(/^(\r\n)+/, "");
  // The file is written by the caller after the pipeline finishes, through the file system reducer.
  ctx.state = reduce(ctx.state, { type: "fs.create", path: path!, cwd: ctx.cwd, item: "file", content: content + "\r\n", force: true }, ctx.iso);
  return {};
}

// ---------------------------------------------------------------- the pipeline

const KNOWN = new Set([
  "connect-viserver",
  "disconnect-viserver",
  "get-cluster",
  "get-vmhost",
  "get-datastore",
  "get-vm",
  "get-snapshot",
  "get-vmhostnetworkadapter",
  "set-vmhostnetworkadapter",
  "set-vmhost",
  "new-snapshot",
  "remove-snapshot",
  "move-vm",
  "start-vm",
  "stop-vm",
  "shutdown-vmguest",
]);

function runStage(ctx: Context, stage: string, input?: Out): Out {
  const tokens = words(stage);
  const name = lower(tokens[0] ?? "");
  const rest = tokens.slice(1);
  const args = parseArgs(rest);
  if (name.startsWith("$")) {
    const refs = ctx.vs.variables[name.slice(1)];
    if (!refs) fail(tokens[0], "The variable has no PowerCLI objects stored in it.");
    return { refs };
  }
  switch (name) {
    case "connect-viserver": return connect(ctx, args);
    case "disconnect-viserver":
      ctx.vs.connected = null;
      return {};
    case "get-cluster": return getCluster(ctx);
    case "get-vmhost": return getHosts(ctx, args, input);
    case "get-datastore": return getDatastores(ctx, args, input);
    case "get-vm": return getVms(ctx, args, input);
    case "get-snapshot": return getSnapshots(ctx, args, input);
    case "get-vmhostnetworkadapter": return getNics(ctx, args, input);
    case "set-vmhostnetworkadapter": return setNic(ctx, args, input);
    case "set-vmhost": return setHost(ctx, args, input);
    case "new-snapshot": return newSnapshot(ctx, args);
    case "remove-snapshot": return removeSnapshots(ctx, args, input);
    case "move-vm": return moveVm(ctx, args, input);
    case "start-vm": return power(ctx, "Start-VM", args, input);
    case "stop-vm": return power(ctx, "Stop-VM", args, input);
    case "shutdown-vmguest": return power(ctx, "Shutdown-VMGuest", args, input);
    case "where-object": return whereObject(ctx, rest, input ?? {});
    case "select-object": return selectObject(ctx, args, input ?? {});
    case "sort-object": return sortObject(ctx, args, input ?? {});
    case "format-list": return formatList(ctx, input ?? {});
    case "out-file": return outFile(ctx, args, input ?? {});
    default: return input ?? {};
  }
}

function runPipeline(ctx: Context, text: string): Out {
  let out: Out | undefined;
  for (const stage of splitPipes(text)) {
    out = runStage(ctx, stage, out);
    if (!out.refs && !out.rows && !out.text && !out.errors) out = { ...out };
  }
  return out ?? {};
}

function isOurs(vs: VsphereState, text: string) {
  const first = lower(words(splitPipes(text)[0] ?? "")[0] ?? "");
  if (KNOWN.has(first)) return true;
  if (first.startsWith("$") && Object.hasOwn(vs.variables, first.slice(1))) return true;
  return false;
}

const CONSOLIDATION_STATE = /^\(\s*Get-VM\s+(?:-Name\s+)?(\S+?)\s*\)\.ExtensionData\.Runtime\.ConsolidationNeeded$/i;
const CONSOLIDATE = /^\(\s*Get-VM\s+(?:-Name\s+)?(\S+?)\s*\)\.ExtensionData\.ConsolidateVMDisks\(\s*\)$/i;

export function vsphereStep(state: MachineState, statement: string, cwd: string, iso: string): VsphereResult | null {
  if (!state.vsphere) return null;
  const text = statement.trim();
  const consolidationState = CONSOLIDATION_STATE.exec(text);
  const consolidate = CONSOLIDATE.exec(text);
  const assign = /^\$(\w+)\s*=\s*([\s\S]+)$/.exec(text);
  const body = assign ? assign[2].trim() : text;
  if (!consolidationState && !consolidate && !isOurs(state.vsphere, body)) return null;
  const next = structuredClone(state);
  const ctx: Context = { state: next, vs: next.vsphere!, now: new Date(iso).getTime(), cwd, iso };
  try {
    if (consolidationState || consolidate) {
      needConnection(ctx, "Get-VM");
      const name = (consolidationState ?? consolidate)![1].replace(/^["']|["']$/g, "");
      const vm = ctx.vs.vms.find((item) => lower(item.name) === lower(name));
      if (!vm) return { state, lines: [`Get-VM : VM with name '${name}' was not found using the specified filter(s).`] };
      if (consolidationState) return { state, lines: [vm.consolidationNeeded ? "True" : "False"] };
      vm.consolidationNeeded = false;
      return { state: ctx.state, lines: [] };
    }
    const out = runPipeline(ctx, body);
    if (assign) {
      if (out.refs) ctx.vs.variables[lower(assign[1])] = out.refs;
      return { state: ctx.state, lines: out.errors ?? [] };
    }
    return { state: ctx.state, lines: render(ctx, out) };
  } catch (error) {
    if (error instanceof VsError) return { state, lines: [error.message] };
    throw error;
  }
}
