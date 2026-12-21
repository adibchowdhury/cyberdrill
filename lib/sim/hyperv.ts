import { missingParam, padRight, wildMatch } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { HyperVDisk, HyperVMachine, HyperVState, HyperVSwitch, MachineState } from "./types";

// Hyper-V on one host: the Hyper-V PowerShell module (hosts, virtual switches, virtual machines, memory and processors,
// virtual disks, checkpoints). There is no Hyper-V Manager, no guest operating system and no restart after the role is
// installed: the simulation checks how the host is set up, not what runs inside the VMs. The VM and disk files are not
// created in the file system, so Get-ChildItem will not list them. Only machines with state.hyperv use it.

export type HyperVResult = { state: MachineState; lines: string[] };

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
const TIB = 1024 ** 4;
const HOST_OWN_MEMORY = 4 * GIB;
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const LABELS: Record<string, string> = {
  "get-vmhost": "Get-VMHost",
  "set-vmhost": "Set-VMHost",
  "get-vmswitch": "Get-VMSwitch",
  "new-vmswitch": "New-VMSwitch",
  "remove-vmswitch": "Remove-VMSwitch",
  "get-vmnetworkadapter": "Get-VMNetworkAdapter",
  "connect-vmnetworkadapter": "Connect-VMNetworkAdapter",
  "get-vm": "Get-VM",
  "new-vm": "New-VM",
  "set-vm": "Set-VM",
  "remove-vm": "Remove-VM",
  "start-vm": "Start-VM",
  "stop-vm": "Stop-VM",
  "get-vmmemory": "Get-VMMemory",
  "set-vmmemory": "Set-VMMemory",
  "get-vmprocessor": "Get-VMProcessor",
  "set-vmprocessor": "Set-VMProcessor",
  "new-vhd": "New-VHD",
  "get-vhd": "Get-VHD",
  "add-vmharddiskdrive": "Add-VMHardDiskDrive",
  "get-vmharddiskdrive": "Get-VMHardDiskDrive",
  "checkpoint-vm": "Checkpoint-VM",
  "get-vmcheckpoint": "Get-VMCheckpoint",
  "restore-vmcheckpoint": "Restore-VMCheckpoint",
  "remove-vmcheckpoint": "Remove-VMCheckpoint",
  "set-vmreplicationserver": "Set-VMReplicationServer",
  "enable-vmreplication": "Enable-VMReplication",
  "start-vminitialreplication": "Start-VMInitialReplication",
  "get-vmreplication": "Get-VMReplication",
  "start-vmfailover": "Start-VMFailover",
  "stop-vmfailover": "Stop-VMFailover",
  "enable-netfirewallrule": "Enable-NetFirewallRule",
};

const REPLICA_RULE = "Hyper-V Replica HTTP Listener (TCP-In)";
const REPLICA_RULE_ALIAS = "VIRT-HVRHTTPL-In-TCP-NoScope";
const eqName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function hyperVInstalled(state: MachineState) {
  return ["Hyper-V", "Hyper-V-PowerShell"].every((name) => state.features.some((feature) => eq(feature.name, name) && feature.installed));
}

export function defaultHyperV(): HyperVState {
  return {
    host: { logicalProcessors: 32, memoryCapacity: 128 * GIB, virtualMachinePath: "C:\\ProgramData\\Microsoft\\Windows\\Hyper-V", virtualHardDiskPath: "C:\\Users\\Public\\Documents\\Hyper-V\\Virtual Hard Disks" },
    physicalAdapters: ["Ethernet"],
    switches: [],
    vms: [],
    disks: [],
  };
}

export function isHyperVStatement(state: MachineState, statement: string) {
  if (!state.hyperv) return false;
  const word = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  return word in LABELS;
}

// "8GB", "512MB", "1.5TB" or a plain byte count.
export function parseSize(value: string | undefined) {
  const match = /^(\d+(?:\.\d+)?)\s*(KB|MB|GB|TB)?$/i.exec((value ?? "").trim());
  if (!match) return null;
  const unit = (match[2] ?? "").toUpperCase();
  const factor = unit === "KB" ? 1024 : unit === "MB" ? MIB : unit === "GB" ? GIB : unit === "TB" ? TIB : 1;
  return Math.round(Number(match[1]) * factor);
}

const isTrue = (value: string | undefined) => /^\$?true$|^1$/i.test(value ?? "");
const isFalse = (value: string | undefined) => /^\$?false$|^0$/i.test(value ?? "");
const driveOf = (path: string) => /^([A-Za-z]):\\/.exec(path)?.[1].toUpperCase() ?? null;
const join = (folder: string, name: string) => `${folder.replace(/\\+$/, "")}\\${name}`;

type Row = Record<string, string>;

function table(rows: Row[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 1);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function list(rows: Row[], columns: string[]) {
  const width = Math.max(...columns.map((column) => column.length));
  const out: string[] = [];
  for (const row of rows) {
    out.push("");
    for (const column of columns) out.push(`${padRight(column, width).trimEnd().padEnd(width)} : ${row[column] ?? ""}`);
  }
  if (rows.length) out.push("");
  return out;
}

// Only Select-Object, Format-Table and Format-List can follow a Hyper-V cmdlet here.
function render(rows: Row[], defaults: string[], pipe: string | null, listByDefault = false): string[] {
  let columns = defaults;
  let asList = listByDefault;
  if (pipe) {
    const parts = tokenize(pipe.trim());
    const verb = (parts[0] ?? "").toLowerCase();
    const wanted = parts.slice(1).filter((part) => part !== "," && !part.startsWith("-")).join(",").split(",").map((item) => item.trim()).filter(Boolean);
    const known = Object.keys(rows[0] ?? {});
    const pick = (names: string[]) => names.map((name) => known.find((column) => eq(column, name)) ?? name);
    if (["select-object", "select"].includes(verb)) {
      columns = wanted.length ? pick(wanted) : defaults;
      asList = false;
    } else if (["format-table", "ft"].includes(verb)) {
      columns = wanted.length && !wanted.includes("*") ? pick(wanted) : defaults;
      asList = false;
    } else if (["format-list", "fl"].includes(verb)) {
      columns = wanted.length && !wanted.includes("*") ? pick(wanted) : wanted.includes("*") ? known : defaults;
      asList = true;
    }
  }
  return asList ? list(rows, columns) : table(rows, columns);
}

function uptime(vm: HyperVMachine) {
  return vm.state === "Running" ? "00:02:41" : "00:00:00";
}

function vmRow(vm: HyperVMachine): Row {
  const running = vm.state === "Running";
  return {
    Name: vm.name,
    State: vm.state,
    "CPUUsage(%)": "0",
    "MemoryAssigned(M)": running ? String(Math.round(vm.memoryStartup / MIB)) : "0",
    Uptime: uptime(vm),
    Status: "Operating normally",
    Version: "12.0",
    Generation: String(vm.generation),
    ProcessorCount: String(vm.processorCount),
    MemoryStartup: String(vm.memoryStartup),
    MemoryAssigned: running ? String(vm.memoryStartup) : "0",
    DynamicMemoryEnabled: vm.dynamicMemory ? "True" : "False",
    CheckpointType: vm.checkpointType,
    Path: vm.path,
  };
}

function switchRow(item: HyperVSwitch): Row {
  return {
    Name: item.name,
    SwitchType: item.type,
    NetAdapterInterfaceDescription: item.netAdapter ? "Microsoft Hyper-V Network Adapter" : "",
    AllowManagementOS: item.allowManagementOS ? "True" : "False",
  };
}

function diskRow(disk: HyperVDisk, host: string): Row {
  return {
    ComputerName: host,
    Path: disk.path,
    VhdFormat: /\.vhdx$/i.test(disk.path) ? "VHDX" : "VHD",
    VhdType: disk.type,
    FileSize: String(disk.fileSize),
    Size: String(disk.size),
  };
}

export function hyperVStatement(state: MachineState, statement: string, now: string): HyperVResult | null {
  if (!isHyperVStatement(state, statement)) return null;
  const [head, ...stages] = statement.trim().split(/\s*\|\s*/);
  const parsed = parseCommand(head);
  if (!parsed) return null;
  const command = parsed.command;
  const label = LABELS[command];
  // Enable-NetFirewallRule is the normal cmdlet; only its -CimSession form (the replica host) is handled here.
  if (command === "enable-netfirewallrule" && !(parsed.named["cimsession"]?.length && state.hyperv?.replicaHost)) return null;
  if (!hyperVInstalled(state)) {
    return { state, lines: [`${label} : The term '${label}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again. (Install the Hyper-V role with its management tools: Install-WindowsFeature Hyper-V -IncludeManagementTools.)`] };
  }
  const fail = (text: string): HyperVResult => ({ state, lines: [`${label} : ${text}`] });
  const missing = (name: string): HyperVResult => ({ state, lines: [missingParam(label, name)] });
  if (stages.length > 1 || (stages[0] && !/^(select-object|select|format-table|ft|format-list|fl)\b/i.test(stages[0]))) {
    return fail("This simulation supports only Select-Object, Format-Table and Format-List after a Hyper-V cmdlet. Run the cmdlets one at a time.");
  }
  const pipe = stages[0] ?? null;
  const one = (names: string[], position?: number) => {
    for (const name of names) {
      const value = parsed.named[name]?.[0];
      if (value !== undefined) return value;
    }
    return position === undefined ? undefined : parsed.positional[position];
  };
  const hv = state.hyperv!;
  const next = structuredClone(state);
  const nhv = next.hyperv!;
  const done = (lines: string[] = []): HyperVResult => ({ state: next, lines });

  const vmByName = (name: string | undefined, source = hv) => source.vms.find((item) => eq(item.name, name ?? ""));
  const noVm = (name: string) => fail(`Hyper-V was unable to find a virtual machine with name "${name}".`);
  const volumeThere = (path: string) => {
    const letter = driveOf(path);
    return letter !== null && state.fs.volumes.some((volume) => volume.letter.toUpperCase() === letter);
  };

  // Resolve the VM for a command's own copy, and remember it for Get-style commands.
  const target = (names: string[], position = 0): { error: HyperVResult } | { vm: HyperVMachine } => {
    const name = one(names, position);
    if (!name) return { error: missing(names[0] === "vmname" ? "VMName" : "Name") };
    const vm = vmByName(name, nhv);
    if (!vm) return { error: noVm(name) };
    return { vm };
  };

  switch (command) {
    case "get-vmhost":
      return { state, lines: render([{ Name: state.hostname, LogicalProcessorCount: String(hv.host.logicalProcessors), MemoryCapacity: String(hv.host.memoryCapacity), VirtualHardDiskPath: hv.host.virtualHardDiskPath, VirtualMachinePath: hv.host.virtualMachinePath }], ["Name", "LogicalProcessorCount", "MemoryCapacity", "VirtualHardDiskPath", "VirtualMachinePath"], pipe) };

    case "set-vmhost": {
      const vmPath = one(["virtualmachinepath"]);
      const diskPath = one(["virtualharddiskpath"]);
      if (vmPath === undefined && diskPath === undefined) return done();
      for (const path of [vmPath, diskPath]) {
        if (path !== undefined && !volumeThere(path)) return fail(`The system cannot find the path specified: '${path}'. Use a full path on a volume this server has.`);
      }
      if (vmPath !== undefined) nhv.host.virtualMachinePath = vmPath;
      if (diskPath !== undefined) nhv.host.virtualHardDiskPath = diskPath;
      return done();
    }

    case "get-vmswitch": {
      const name = one(["name"], 0);
      const rows = hv.switches.filter((item) => !name || wildMatch(name, item.name)).map(switchRow);
      if (name && !name.includes("*") && rows.length === 0) return fail(`Hyper-V was unable to find a virtual switch with name "${name}".`);
      return { state, lines: render(rows, ["Name", "SwitchType", "NetAdapterInterfaceDescription"], pipe) };
    }

    case "new-vmswitch": {
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      if (hv.switches.some((item) => eq(item.name, name))) return fail(`A virtual switch with the name '${name}' already exists.`);
      const adapter = one(["netadaptername"]);
      const typeText = one(["switchtype"]);
      const type = (["External", "Internal", "Private"] as const).find((item) => eq(item, typeText ?? (adapter ? "External" : "")));
      if (!type) {
        if (typeText) return fail(`Cannot validate argument on parameter 'SwitchType'. The argument "${typeText}" does not belong to the set "Internal,Private,External".`);
        return fail("Parameter set cannot be resolved using the specified named parameters. Give -NetAdapterName for an external switch, or -SwitchType Internal or Private.");
      }
      if (type === "External") {
        if (!adapter) return fail("An external virtual switch must be bound to a physical network adapter. Give -NetAdapterName.");
        const physical = hv.physicalAdapters.find((item) => eq(item, adapter));
        if (!physical) return fail(`Hyper-V was unable to find a physical network adapter named "${adapter}". Check the name with Get-NetAdapter.`);
        if (hv.switches.some((item) => item.netAdapter && eq(item.netAdapter, physical))) return fail(`The network adapter '${physical}' is already bound to another external virtual switch.`);
        nhv.switches.push({ name, type, netAdapter: physical, allowManagementOS: isTrue(one(["allowmanagementos"])) });
      } else {
        if (adapter) return fail(`An ${type.toLowerCase()} virtual switch cannot be bound to a physical network adapter. Remove -NetAdapterName.`);
        nhv.switches.push({ name, type, netAdapter: null, allowManagementOS: type === "Internal" });
      }
      return done(render([switchRow(nhv.switches[nhv.switches.length - 1])], ["Name", "SwitchType", "NetAdapterInterfaceDescription"], null));
    }

    case "remove-vmswitch": {
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      if (!hv.switches.some((item) => eq(item.name, name))) return fail(`Hyper-V was unable to find a virtual switch with name "${name}".`);
      nhv.switches = nhv.switches.filter((item) => !eq(item.name, name));
      for (const vm of nhv.vms) if (vm.switchName && eq(vm.switchName, name)) vm.switchName = null;
      return done();
    }

    case "get-vmnetworkadapter": {
      const rows: Row[] = [];
      const wanted = one(["vmname"], 0);
      if (wanted && !hv.vms.some((vm) => eq(vm.name, wanted))) return noVm(wanted);
      for (const vm of hv.vms) {
        if (wanted && !eq(vm.name, wanted)) continue;
        rows.push({ Name: "Network Adapter", IsManagementOs: "False", VMName: vm.name, SwitchName: vm.switchName ?? "", MacAddress: "00155D0A14" + (10 + hv.vms.indexOf(vm)), Status: "{Ok}", IPAddresses: "{}" });
      }
      return { state, lines: render(rows, ["Name", "IsManagementOs", "VMName", "SwitchName", "MacAddress", "Status", "IPAddresses"], pipe) };
    }

    case "connect-vmnetworkadapter": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const switchName = one(["switchname"]);
      if (!switchName) return missing("SwitchName");
      const virtualSwitch = hv.switches.find((item) => eq(item.name, switchName));
      if (!virtualSwitch) return fail(`Hyper-V was unable to find a virtual switch with name "${switchName}".`);
      found.vm.switchName = virtualSwitch.name;
      return done();
    }

    case "get-vm": {
      const name = one(["name"], 0);
      const rows = hv.vms.filter((item) => !name || wildMatch(name, item.name)).map(vmRow);
      if (name && !name.includes("*") && rows.length === 0) return noVm(name);
      return { state, lines: render(rows, ["Name", "State", "CPUUsage(%)", "MemoryAssigned(M)", "Uptime", "Status", "Version"], pipe) };
    }

    case "new-vm": {
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      if (hv.vms.some((item) => eq(item.name, name))) return fail(`A virtual machine with the name '${name}' already exists on this server.`);
      const memory = one(["memorystartupbytes"]) === undefined ? GIB : parseSize(one(["memorystartupbytes"]));
      if (memory === null || memory < 32 * MIB) return fail("Cannot validate argument on parameter 'MemoryStartupBytes'. The value must be between 32MB and the memory of the host.");
      if (memory > hv.host.memoryCapacity) return fail("The startup memory is larger than the memory of this host.");
      const generationText = one(["generation"]) ?? "1";
      if (generationText !== "1" && generationText !== "2") return fail(`Cannot validate argument on parameter 'Generation'. The argument "${generationText}" does not belong to the set "1,2".`);
      const generation = Number(generationText) as 1 | 2;
      const switchName = one(["switchname"]);
      let attached: string | null = null;
      if (switchName) {
        const found = hv.switches.find((item) => eq(item.name, switchName));
        if (!found) return fail(`Hyper-V was unable to find a virtual switch with name "${switchName}".`);
        attached = found.name;
      }
      const folder = one(["path"]) ?? hv.host.virtualMachinePath;
      if (!volumeThere(folder)) return fail(`The system cannot find the path specified: '${folder}'.`);
      const disks: string[] = [];
      const newPath = one(["newvhdpath"]);
      const existing = one(["vhdpath"]);
      if (newPath && existing) return fail("Parameter set cannot be resolved: use either -NewVHDPath or -VHDPath, not both.");
      if (newPath) {
        const size = parseSize(one(["newvhdsizebytes"]));
        if (!one(["newvhdsizebytes"])) return fail("-NewVHDPath needs -NewVHDSizeBytes, the maximum size of the new disk.");
        if (size === null || size <= 0) return fail("Cannot validate argument on parameter 'NewVHDSizeBytes'.");
        const bad = diskPathProblem(nhv, newPath, size, volumeThere);
        if (bad) return fail(bad);
        if (generation === 2 && /\.vhd$/i.test(newPath)) return fail("Generation 2 virtual machines cannot use the .vhd format. Use a .vhdx file.");
        nhv.disks.push({ path: newPath, type: "Dynamic", size, fileSize: 4 * MIB });
        disks.push(newPath);
      } else if (existing) {
        const disk = hv.disks.find((item) => eq(item.path, existing));
        if (!disk) return fail(`The virtual hard disk '${existing}' does not exist.`);
        if (hv.vms.some((item) => item.disks.some((path) => eq(path, existing)))) return fail(`The virtual hard disk '${existing}' is already attached to another virtual machine.`);
        disks.push(disk.path);
      }
      nhv.vms.push({ name, generation, state: "Off", processorCount: 1, memoryStartup: memory, dynamicMemory: false, checkpointType: "Production", switchName: attached, path: join(folder, name), disks, checkpoints: [] });
      return done(render([vmRow(nhv.vms[nhv.vms.length - 1])], ["Name", "State", "CPUUsage(%)", "MemoryAssigned(M)", "Uptime", "Status", "Version"], null));
    }

    case "set-vm": {
      const found = target(["name"], 0);
      if ("error" in found) return found.error;
      const vm = found.vm;
      const processors = one(["processorcount"]);
      const startup = one(["memorystartupbytes"]);
      const type = one(["checkpointtype"]);
      if (type !== undefined) {
        const picked = (["Disabled", "Production", "ProductionOnly", "Standard"] as const).find((item) => eq(item, type));
        if (!picked) return fail(`Cannot validate argument on parameter 'CheckpointType'. The argument "${type}" does not belong to the set "Disabled,Production,ProductionOnly,Standard".`);
        vm.checkpointType = picked;
      }
      if (processors !== undefined || startup !== undefined) {
        if (vm.state === "Running") return fail(`The virtual machine '${vm.name}' must be turned off to change its processors or startup memory.`);
        if (processors !== undefined) {
          const count = Number(processors);
          if (!Number.isInteger(count) || count < 1 || count > hv.host.logicalProcessors) return fail(`Cannot validate argument on parameter 'ProcessorCount'. The value must be between 1 and ${hv.host.logicalProcessors}.`);
          vm.processorCount = count;
        }
        if (startup !== undefined) {
          const bytes = parseSize(startup);
          if (bytes === null || bytes < 32 * MIB || bytes > hv.host.memoryCapacity) return fail("Cannot validate argument on parameter 'MemoryStartupBytes'.");
          vm.memoryStartup = bytes;
        }
      }
      if (parsed.switches.has("dynamicmemory")) vm.dynamicMemory = true;
      if (parsed.switches.has("staticmemory")) vm.dynamicMemory = false;
      return done();
    }

    case "remove-vm": {
      const found = target(["name"], 0);
      if ("error" in found) return found.error;
      if (found.vm.state === "Running") return fail(`The virtual machine '${found.vm.name}' is running. Stop it before removing it.`);
      nhv.vms = nhv.vms.filter((item) => item !== found.vm);
      return done();
    }

    case "start-vm": {
      const found = target(["name"], 0);
      if ("error" in found) return found.error;
      const vm = found.vm;
      if (vm.state === "Running") return done();
      const used = nhv.vms.filter((item) => item.state === "Running").reduce((total, item) => total + item.memoryStartup, 0);
      if (used + vm.memoryStartup + HOST_OWN_MEMORY > hv.host.memoryCapacity) {
        return fail(`'${vm.name}' failed to start. Not enough memory in the system to start the virtual machine ${vm.name} with ram size ${Math.round(vm.memoryStartup / MIB)} MB.`);
      }
      vm.state = "Running";
      return done();
    }

    case "stop-vm": {
      const found = target(["name"], 0);
      if ("error" in found) return found.error;
      found.vm.state = "Off";
      return done();
    }

    case "get-vmmemory": {
      const wanted = one(["vmname"], 0);
      if (!wanted) return missing("VMName");
      const vm = vmByName(wanted);
      if (!vm) return noVm(wanted);
      return { state, lines: render([{ VMName: vm.name, DynamicMemoryEnabled: vm.dynamicMemory ? "True" : "False", "Minimum(M)": String(Math.round(vm.memoryStartup / MIB)), "Startup(M)": String(Math.round(vm.memoryStartup / MIB)), "Maximum(M)": vm.dynamicMemory ? "1048576" : String(Math.round(vm.memoryStartup / MIB)), Startup: String(vm.memoryStartup) }], ["VMName", "DynamicMemoryEnabled", "Minimum(M)", "Startup(M)", "Maximum(M)"], pipe) };
    }

    case "set-vmmemory": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const vm = found.vm;
      const dynamic = one(["dynamicmemoryenabled"]);
      const startup = one(["startupbytes"]);
      if (startup !== undefined) {
        if (vm.state === "Running") return fail(`The virtual machine '${vm.name}' must be turned off to change its startup memory.`);
        const bytes = parseSize(startup);
        if (bytes === null || bytes < 32 * MIB || bytes > hv.host.memoryCapacity) return fail("Cannot validate argument on parameter 'StartupBytes'.");
        vm.memoryStartup = bytes;
      }
      if (dynamic !== undefined) {
        if (!isTrue(dynamic) && !isFalse(dynamic)) return fail("Cannot process argument transformation on parameter 'DynamicMemoryEnabled'. Use $true or $false.");
        if (vm.state === "Running" && isTrue(dynamic) !== vm.dynamicMemory) return fail(`The virtual machine '${vm.name}' must be turned off to switch Dynamic Memory on or off.`);
        vm.dynamicMemory = isTrue(dynamic);
      }
      return done();
    }

    case "get-vmprocessor": {
      const wanted = one(["vmname"], 0);
      if (!wanted) return missing("VMName");
      const vm = vmByName(wanted);
      if (!vm) return noVm(wanted);
      return { state, lines: render([{ VMName: vm.name, Count: String(vm.processorCount) }], ["VMName", "Count"], pipe) };
    }

    case "set-vmprocessor": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const countText = one(["count"]);
      if (countText === undefined) return done();
      if (found.vm.state === "Running") return fail(`The virtual machine '${found.vm.name}' must be turned off to change its processor count.`);
      const count = Number(countText);
      if (!Number.isInteger(count) || count < 1 || count > hv.host.logicalProcessors) return fail(`Cannot validate argument on parameter 'Count'. The value must be between 1 and ${hv.host.logicalProcessors}.`);
      found.vm.processorCount = count;
      return done();
    }

    case "new-vhd": {
      const path = one(["path"], 0);
      if (!path) return missing("Path");
      const parent = one(["parentpath"]);
      const fixed = parsed.switches.has("fixed");
      const dynamic = parsed.switches.has("dynamic");
      const differencing = parsed.switches.has("differencing") || Boolean(parent);
      if ([fixed, dynamic, differencing].filter(Boolean).length !== 1) return fail("Parameter set cannot be resolved using the specified named parameters. Give exactly one of -Fixed, -Dynamic or -Differencing (with -ParentPath).");
      let size = parseSize(one(["sizebytes"]));
      let type: HyperVDisk["type"] = fixed ? "Fixed" : dynamic ? "Dynamic" : "Differencing";
      if (differencing) {
        const base = hv.disks.find((item) => eq(item.path, parent ?? ""));
        if (!base) return fail(`The parent virtual hard disk '${parent ?? ""}' does not exist.`);
        size = base.size;
        type = "Differencing";
      } else if (size === null) {
        return fail(one(["sizebytes"]) ? "Cannot validate argument on parameter 'SizeBytes'." : missing("SizeBytes").lines[0].replace(/^[^:]+ : /, ""));
      }
      const bad = diskPathProblem(nhv, path, size ?? 0, volumeThere);
      if (bad) return fail(bad);
      const disk: HyperVDisk = { path, type, size: size ?? 0, fileSize: type === "Fixed" ? size ?? 0 : type === "Dynamic" ? 4 * MIB : MIB };
      nhv.disks.push(disk);
      return done(list([diskRow(disk, state.hostname)], ["ComputerName", "Path", "VhdFormat", "VhdType", "FileSize", "Size"]));
    }

    case "get-vhd": {
      const path = one(["path"], 0);
      if (!path) return missing("Path");
      const disk = hv.disks.find((item) => eq(item.path, path));
      if (!disk) return fail(`Cannot get the virtual hard disk: the system cannot find the file specified: '${path}'.`);
      return { state, lines: render([diskRow(disk, state.hostname)], ["ComputerName", "Path", "VhdFormat", "VhdType", "FileSize", "Size"], pipe, true) };
    }

    case "add-vmharddiskdrive": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const path = one(["path"]);
      if (!path) return missing("Path");
      const disk = hv.disks.find((item) => eq(item.path, path));
      if (!disk) return fail(`The virtual hard disk '${path}' does not exist. Create it with New-VHD first.`);
      if (hv.vms.some((item) => item.disks.some((existing) => eq(existing, path)))) return fail(`The virtual hard disk '${path}' is already attached to a virtual machine.`);
      found.vm.disks.push(disk.path);
      return done();
    }

    case "get-vmharddiskdrive": {
      const wanted = one(["vmname"], 0);
      if (wanted && !hv.vms.some((vm) => eq(vm.name, wanted))) return noVm(wanted);
      const rows: Row[] = [];
      for (const vm of hv.vms) {
        if (wanted && !eq(vm.name, wanted)) continue;
        vm.disks.forEach((path, index) => rows.push({ VMName: vm.name, ControllerType: "SCSI", ControllerNumber: "0", ControllerLocation: String(index), DiskNumber: "", Path: path }));
      }
      return { state, lines: render(rows, ["VMName", "ControllerType", "ControllerNumber", "ControllerLocation", "DiskNumber", "Path"], pipe) };
    }

    case "checkpoint-vm": {
      const found = target(["name", "vmname"], 0);
      if ("error" in found) return found.error;
      const vm = found.vm;
      if (vm.checkpointType === "Disabled") return fail(`Checkpoints are disabled for the virtual machine '${vm.name}' (CheckpointType is Disabled). Use Set-VM -CheckpointType to change that.`);
      const name = one(["snapshotname"]) ?? `${vm.name} - (${now.slice(0, 10)})`;
      if (vm.checkpoints.some((item) => eq(item.name, name))) return fail(`A checkpoint named '${name}' already exists for '${vm.name}'.`);
      vm.checkpoints.push({ name, created: now });
      return done();
    }

    case "get-vmcheckpoint": {
      const wanted = one(["vmname"], 0);
      if (!wanted) return missing("VMName");
      const vm = vmByName(wanted);
      if (!vm) return noVm(wanted);
      const rows = vm.checkpoints.map((item, index) => ({ VMName: vm.name, Name: item.name, SnapshotType: vm.checkpointType === "Standard" ? "Standard" : "Production", CreationTime: item.created, ParentSnapshotName: index ? vm.checkpoints[index - 1].name : "" }));
      return { state, lines: render(rows, ["VMName", "Name", "SnapshotType", "CreationTime", "ParentSnapshotName"], pipe) };
    }

    case "enable-netfirewallrule": {
      const session = parsed.named["cimsession"]?.[0] ?? "";
      const partner = nhv.replicaHost;
      if (!partner || !eqName(partner.name, session)) return fail(`The WinRM client cannot process the request: no computer named '${session}' answered. Use the name of the replica host.`);
      const name = one(["displayname", "name"]) ?? "";
      if (!eqName(name, REPLICA_RULE) && !eqName(name, REPLICA_RULE_ALIAS)) return fail(`No MSFT_NetFirewallRule objects found with property 'DisplayName' equal to '${name}' on ${partner.name}. Verify the value of the property and retry.`);
      partner.firewallRuleEnabled = true;
      return done();
    }

    case "set-vmreplicationserver": {
      const computer = one(["computername"]);
      const partner = nhv.replicaHost;
      if (!computer || !partner || !eqName(partner.name, computer)) {
        if (!computer) return fail("This host is the primary. Run it against the replica host with -ComputerName HV-HOST02 so that host accepts replication.");
        return fail(`The WinRM client cannot process the request: no computer named '${computer}' answered.`);
      }
      const enabled = one(["replicationenabled"]);
      if (enabled !== undefined) {
        if (!isTrue(enabled) && !isFalse(enabled)) return fail("Cannot process argument transformation on parameter 'ReplicationEnabled'. Use $true or $false.");
        partner.receiving = isTrue(enabled);
      }
      const auth = one(["allowedauthenticationtype"]);
      if (auth !== undefined) {
        const picked = (["Kerberos", "Certificate"] as const).find((item) => eq(item, auth));
        if (!picked) return fail(`Cannot validate argument on parameter 'AllowedAuthenticationType'. The argument "${auth}" does not belong to the set "Kerberos,Certificate,CertificateAndKerberos".`);
        partner.auth = picked;
      }
      return done();
    }

    case "enable-vmreplication": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const vm = found.vm;
      const serverName = one(["replicaservername"], 1);
      if (!serverName) return missing("ReplicaServerName");
      const partner = hv.replicaHost;
      if (!partner || !eqName(partner.name, serverName)) return fail(`Hyper-V cannot reach the replica server '${serverName}'. Check the name and that the server is in the same domain.`);
      if (vm.replication) return fail(`Replication is already enabled for the virtual machine '${vm.name}'.`);
      const port = Number(one(["replicaserverport"]) ?? "");
      if (!Number.isInteger(port)) return missing("ReplicaServerPort");
      const authText = one(["authenticationtype"]);
      if (!authText) return missing("AuthenticationType");
      const auth = (["Kerberos", "Certificate"] as const).find((item) => eq(item, authText));
      if (!auth) return fail(`Cannot validate argument on parameter 'AuthenticationType'. The argument "${authText}" does not belong to the set "Kerberos,Certificate".`);
      if (auth === "Kerberos" && port !== 80) return fail("Kerberos authentication uses HTTP, so the replica server port must be 80.");
      if (auth === "Certificate") return fail("Certificate-based authentication needs a trusted certificate on both hosts (-CertificateThumbprint). This simulation has none; use Kerberos, as both hosts are in the same domain.");
      if (!partner.receiving) return fail(`Hyper-V cannot connect to the replica server '${partner.name}'. The server is not configured to receive replication. Run Set-VMReplicationServer -ComputerName ${partner.name} -ReplicationEnabled $true first.`);
      if (!partner.firewallRuleEnabled) return fail(`Hyper-V cannot connect to the replica server '${partner.name}' on port ${port}: the connection was refused. Enable the '${REPLICA_RULE}' firewall rule on ${partner.name}.`);
      if (partner.auth !== auth) return fail(`The replica server '${partner.name}' does not accept ${auth} authentication.`);
      const frequency = Number(one(["replicationfrequencysec"]) ?? "300");
      if (frequency !== 30 && frequency !== 300 && frequency !== 900) return fail(`Cannot validate argument on parameter 'ReplicationFrequencySec'. The value must be 30, 300 or 900 seconds.`);
      vm.replication = { replicaServer: partner.name, port, auth, frequencySec: frequency, state: "ReadyForInitialReplication", testActive: false, testsCompleted: 0 };
      return done();
    }

    case "start-vminitialreplication": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const replication = found.vm.replication;
      if (!replication) return fail(`Replication is not enabled for the virtual machine '${found.vm.name}'. Run Enable-VMReplication first.`);
      if (replication.state === "Replicating") return fail(`The initial replication of '${found.vm.name}' has already been sent.`);
      replication.state = "Replicating";
      return done();
    }

    case "get-vmreplication": {
      const wanted = one(["vmname"], 0);
      if (wanted && !hv.vms.some((vm) => eq(vm.name, wanted))) return noVm(wanted);
      const rows = hv.vms.filter((vm) => vm.replication && (!wanted || eq(vm.name, wanted))).map((vm) => ({
        VMName: vm.name,
        State: vm.replication!.state,
        Health: "Normal",
        Mode: "Primary",
        FrequencySec: String(vm.replication!.frequencySec),
        PrimaryServer: state.hostname,
        ReplicaServer: vm.replication!.replicaServer,
        ReplicaPort: String(vm.replication!.port),
        AuthType: vm.replication!.auth,
      }));
      if (wanted && rows.length === 0) return fail(`Replication is not enabled for the virtual machine '${wanted}'.`);
      return { state, lines: render(rows, ["VMName", "State", "Health", "Mode", "FrequencySec", "PrimaryServer", "ReplicaServer", "ReplicaPort", "AuthType"], pipe) };
    }

    case "start-vmfailover": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const replication = found.vm.replication;
      if (!replication) return fail(`Replication is not enabled for the virtual machine '${found.vm.name}'.`);
      if (!parsed.switches.has("astest")) return fail("This simulation runs test failovers only: add -AsTest. A planned or unplanned failover would move the live service.");
      if (replication.state !== "Replicating") return fail(`A test failover needs the initial replication of '${found.vm.name}' to be finished. Run Start-VMInitialReplication.`);
      if (replication.testActive) return fail(`A test failover for '${found.vm.name}' is already running. Remove it with Stop-VMFailover.`);
      replication.testActive = true;
      return done();
    }

    case "stop-vmfailover": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const replication = found.vm.replication;
      if (!replication?.testActive) return fail(`There is no test failover running for '${found.vm.name}'.`);
      replication.testActive = false;
      replication.testsCompleted += 1;
      return done();
    }

    case "restore-vmcheckpoint":
    case "remove-vmcheckpoint": {
      const found = target(["vmname"], 0);
      if ("error" in found) return found.error;
      const name = one(["name"]);
      if (!name) return missing("Name");
      const index = found.vm.checkpoints.findIndex((item) => eq(item.name, name));
      if (index < 0) return fail(`Hyper-V was unable to find a checkpoint named "${name}" for the virtual machine "${found.vm.name}".`);
      if (command === "remove-vmcheckpoint") found.vm.checkpoints.splice(index, 1);
      else if (found.vm.checkpointType !== "Standard") found.vm.state = "Off";
      return done();
    }
  }
  return null;
}

// A new virtual disk must be a new .vhd or .vhdx file on a volume this server has, within the format's size limit.
function diskPathProblem(hv: HyperVState, path: string, size: number, volumeThere: (path: string) => boolean) {
  if (!/\.vhdx?$/i.test(path)) return `The path '${path}' must end in .vhd or .vhdx.`;
  if (!volumeThere(path)) return `The system cannot find the path specified: '${path}'.`;
  if (hv.disks.some((item) => eq(item.path, path))) return `The file '${path}' already exists.`;
  if (/\.vhd$/i.test(path) && size > 2040 * GIB) return "The .vhd format cannot be larger than 2040 GB. Use .vhdx.";
  if (size > 64 * TIB) return "A .vhdx file cannot be larger than 64 TB.";
  return null;
}
