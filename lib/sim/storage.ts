import { createNode } from "./machines/file-server";
import { hasSwitch, parseCommand, takeOne, tokenize } from "./parse";
import { volumeOf } from "./fs";
import { aclTemplate, P } from "./security";
import type { Action, MachineState, SimDisk, StorageState, VirtualDisk } from "./types";

export const GIB = 1024 ** 3;
const SIZE_UNITS: Record<string, number> = { kb: 1024, mb: 1024 ** 2, gb: GIB, tb: 1024 ** 4 };

export type StorageResult = { state: MachineState; lines: string[]; confirm?: { prompt: string; action: Action } };

const COMMANDS = new Set([
  "get-disk",
  "set-disk",
  "initialize-disk",
  "get-physicaldisk",
  "get-storagepool",
  "new-storagepool",
  "get-virtualdisk",
  "new-virtualdisk",
  "get-volume",
  "new-partition",
  "format-volume",
  "new-volume",
]);

export function isStorageStatement(statement: string) {
  const first = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  return COMMANDS.has(first);
}

function parseSize(text: string | undefined) {
  const match = /^(\d+(?:\.\d+)?)\s*(kb|mb|gb|tb)$/i.exec((text ?? "").trim());
  return match ? Math.round(Number(match[1]) * SIZE_UNITS[match[2].toLowerCase()]) : null;
}

function sizeText(bytes: number) {
  if (bytes >= 1024 ** 4) return `${Number((bytes / 1024 ** 4).toFixed(2))} TB`;
  return `${Number((bytes / GIB).toFixed(bytes % GIB === 0 ? 0 : 2))} GB`;
}

function truthy(value: string | undefined) {
  return /^\$?true$|^1$/i.test((value ?? "").replace(/\)$/, ""));
}

function falsy(value: string | undefined) {
  return /^\$?false$|^0$/i.test((value ?? "").replace(/\)$/, ""));
}

export function table(headers: string[], rows: string[][]) {
  if (rows.length === 0) return [];
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => (row[index] ?? "").length)));
  const line = (cells: string[]) => cells.map((cell, index) => cell.padEnd(widths[index])).join("  ").trimEnd();
  return ["", line(headers), line(widths.map((width) => "-".repeat(width))), ...rows.map(line), ""];
}

function ensure(state: MachineState): StorageState {
  if (!state.storage) state.storage = { disks: [], pools: [], virtualDisks: [] };
  return state.storage;
}

export function visibleDisks(storage: StorageState) {
  return storage.disks.filter((disk) => !disk.pool && !disk.hidden);
}

function diskStatus(disk: SimDisk) {
  return disk.online ? "Online" : "Offline";
}

function canPool(disk: SimDisk) {
  return !disk.pool && !disk.virtualOf && !disk.boot && disk.partitions.length === 0;
}

function failLine(label: string, message: string): StorageResult["lines"] {
  return [`${label} : ${message}`];
}

// ---- pipeline selection (a small subset: Get-Disk / Get-PhysicalDisk, optional Where-Object, then one cmdlet) ----

function splitPipe(statement: string) {
  const segments: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of statement) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(" || char === "{") depth += 1;
    else if (char === ")" || char === "}") depth -= 1;
    if (char === "|" && depth <= 0) {
      segments.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  segments.push(current.trim());
  return segments;
}

function whereFilter(segment: string): ((disk: SimDisk) => boolean) | null {
  const body = segment.replace(/^(where-object|where|\?)\s*/i, "").replace(/^\{|\}$/g, "").trim();
  const match = /^(?:\$_\.)?(\w+)\s+-eq\s+\$?['"]?(\w+)['"]?$/i.exec(body);
  if (!match) return null;
  const property = match[1].toLowerCase();
  const wanted = match[2].toLowerCase();
  if (property === "partitionstyle") return (disk) => disk.style.toLowerCase() === wanted;
  if (property === "number") return (disk) => String(disk.number) === wanted;
  if (property === "isoffline") return (disk) => (!disk.online) === (wanted === "true");
  if (property === "bustype") return (disk) => (disk.bus ?? "SAS").toLowerCase() === wanted;
  if (property === "canpool") return (disk) => canPool(disk) === (wanted === "true");
  return null;
}

export function storageCommand(state: MachineState, statement: string): StorageResult | null {
  if (!isStorageStatement(statement)) return null;
  const segments = splitPipe(statement);
  if (segments.length === 1) return runOne(state, segments[0], null);
  const first = (tokenize(segments[0])[0] ?? "").toLowerCase();
  if (first !== "get-disk" && first !== "get-physicaldisk") return { state, lines: failLine(tokenize(segments[0])[0] ?? statement, "Piping this command is not supported in the simulator. Run it on its own.") };
  const storage = state.storage;
  if (!storage) return null;
  const parsed = parseCommand(segments[0]);
  let selected = first === "get-disk" ? visibleDisks(storage) : storage.disks.filter((disk) => !disk.virtualOf && !disk.hidden);
  const number = parsed ? takeOne(parsed, ["number"], 0) : undefined;
  if (number !== undefined) selected = selected.filter((disk) => String(disk.number) === number);
  if (parsed && takeOne(parsed, ["canpool"])) selected = selected.filter((disk) => canPool(disk) === truthy(takeOne(parsed, ["canpool"])));
  for (const middle of segments.slice(1, -1)) {
    const filter = whereFilter(middle);
    if (!filter) return { state, lines: failLine("Where-Object", "Only simple filters such as PartitionStyle -eq 'RAW' are supported in the simulator.") };
    selected = selected.filter(filter);
  }
  const last = segments[segments.length - 1];
  const lastName = (tokenize(last)[0] ?? "").toLowerCase();
  if (lastName === "where-object" || lastName === "where" || lastName === "?") {
    const filter = whereFilter(last);
    if (!filter) return { state, lines: failLine("Where-Object", "Only simple filters such as PartitionStyle -eq 'RAW' are supported in the simulator.") };
    return runOne(state, first === "get-disk" ? "Get-Disk" : "Get-PhysicalDisk", selected.filter(filter).map((disk) => disk.number));
  }
  if (lastName === "format-table" || lastName === "ft") {
    const asked = tokenize(last).slice(1).filter((part) => part !== "," && !part.startsWith("-")).join(",").split(",").map((item) => item.trim()).filter(Boolean);
    const columns: Record<string, (disk: SimDisk) => string> = {
      number: (disk) => String(disk.number),
      friendlyname: (disk) => disk.friendlyName,
      bustype: (disk) => disk.bus ?? "SAS",
      size: (disk) => sizeText(disk.size),
      operationalstatus: (disk) => diskStatus(disk),
      partitionstyle: (disk) => disk.style,
      healthstatus: () => "Healthy",
    };
    const names = (asked.length ? asked : ["Number", "FriendlyName", "OperationalStatus", "Size"]).filter((name) => columns[name.toLowerCase()]);
    return { state, lines: table(names, selected.map((disk) => names.map((name) => columns[name.toLowerCase()](disk)))) };
  }
  if (selected.length === 0) return { state, lines: [] };
  if (lastName === "new-storagepool") return runOne(state, last, selected.map((disk) => disk.number));
  let current = state;
  const lines: string[] = [];
  for (const disk of selected) {
    const result = runOne(current, `${last} -Number ${disk.number}`, null);
    if (!result) return null;
    current = result.state;
    lines.push(...result.lines);
  }
  return { state: current, lines };
}

// ---- cmdlets ----

function runOne(state: MachineState, statement: string, piped: number[] | null): StorageResult | null {
  const parsed = parseCommand(statement);
  if (!parsed) return null;
  const name = parsed.command;
  const label = LABELS[name];
  if (!label) return null;
  const next = structuredClone(state);
  const storage = ensure(next);
  const get = (names: string[], index?: number) => takeOne(parsed, names, index);
  const fail = (message: string): StorageResult => ({ state, lines: failLine(label, message) });
  const diskByNumber = (text: string | undefined) => (text === undefined || !/^\d+$/.test(text) ? undefined : storage.disks.find((disk) => disk.number === Number(text) && !disk.pool && !disk.hidden));

  switch (name) {
    case "get-disk": {
      const wanted = get(["number"], 0);
      let disks = visibleDisks(storage);
      if (piped) disks = disks.filter((disk) => piped.includes(disk.number));
      if (wanted !== undefined) {
        disks = disks.filter((disk) => String(disk.number) === wanted);
        if (disks.length === 0) return fail(`No MSFT_Disk objects found with property 'Number' equal to '${wanted}'.  Verify the value of the property and retry.`);
      }
      if (storage.disks.some((disk) => disk.bus)) {
        return {
          state,
          lines: table(
            ["Number", "Friendly Name", "Serial Number", "HealthStatus", "OperationalStatus", "Total Size", "Partition Style", "BusType"],
            disks.map((disk) => [String(disk.number), disk.friendlyName, serialOf(disk), "Healthy", diskStatus(disk), sizeText(disk.size), disk.style, disk.bus ?? "SAS"]),
          ),
        };
      }
      return {
        state,
        lines: table(
          ["Number", "Friendly Name", "Serial Number", "HealthStatus", "OperationalStatus", "Total Size", "Partition Style"],
          disks.map((disk) => [String(disk.number), disk.friendlyName, serialOf(disk), "Healthy", diskStatus(disk), sizeText(disk.size), disk.style]),
        ),
      };
    }
    case "set-disk": {
      const disk = diskByNumber(get(["number"], 0));
      if (!disk) return fail(`No MSFT_Disk objects found with property 'Number' equal to '${get(["number"], 0) ?? ""}'.  Verify the value of the property and retry.`);
      if (disk.boot) return fail("The operation is not supported on the boot or system disk.");
      const offline = get(["isoffline"]);
      const readOnly = get(["isreadonly"]);
      if (offline === undefined && readOnly === undefined) return fail("Cannot process command because of one or more missing mandatory parameters: IsOffline.");
      if (offline !== undefined) disk.online = falsy(offline);
      if (readOnly !== undefined) disk.readOnly = truthy(readOnly);
      return { state: next, lines: [] };
    }
    case "initialize-disk": {
      const disk = diskByNumber(get(["number", "disknumber"], 0));
      if (!disk) return fail(`No MSFT_Disk objects found with property 'Number' equal to '${get(["number", "disknumber"], 0) ?? ""}'.  Verify the value of the property and retry.`);
      const style = (get(["partitionstyle"]) ?? "GPT").toUpperCase();
      if (style !== "GPT" && style !== "MBR") return { state, lines: [`${label} : Cannot bind parameter 'PartitionStyle'. Cannot convert value "${get(["partitionstyle"])}" to type "Microsoft.Management.Infrastructure.CimInstance#ROOT/Microsoft/Windows/Storage/MSFT_Disk". Supported values are GPT, MBR.`] };
      if (disk.boot || disk.style !== "RAW") return fail("The disk has already been initialized.");
      if (!disk.online) return fail("The disk is offline. Bring the disk online and try again.");
      if (disk.readOnly) return fail("The media is write protected.");
      disk.style = style;
      return { state: next, lines: [] };
    }
    case "get-physicaldisk": {
      const wanted = get(["canpool"]);
      let disks = storage.disks.filter((disk) => !disk.virtualOf && !disk.hidden);
      if (piped) disks = disks.filter((disk) => piped.includes(disk.number));
      if (wanted !== undefined) disks = disks.filter((disk) => canPool(disk) === truthy(wanted));
      return {
        state,
        lines: table(
          ["Number", "FriendlyName", "SerialNumber", "MediaType", "CanPool", "OperationalStatus", "HealthStatus", "Usage", "Size"],
          disks.map((disk) => [String(disk.number), `PhysicalDisk${disk.number}`, serialOf(disk), "Unspecified", canPool(disk) ? "True" : "False", diskStatus(disk) === "Online" ? "OK" : "Offline", "Healthy", disk.pool ? "Auto-Select" : disk.boot ? "Auto-Select" : "Auto-Select", sizeText(disk.size)]),
        ),
      };
    }
    case "get-storagepool": {
      const rows = [["Primordial", "OK", "Healthy", "True", "False"], ...storage.pools.map((pool) => [pool.name, "OK", "Healthy", "False", "False"])];
      const wanted = get(["friendlyname"], 0);
      const filtered = wanted ? rows.filter((row) => row[0].toLowerCase() === wanted.toLowerCase()) : rows;
      if (wanted && filtered.length === 0) return fail(`No MSFT_StoragePool objects found with property 'FriendlyName' equal to '${wanted}'.  Verify the value of the property and retry.`);
      return { state, lines: table(["FriendlyName", "OperationalStatus", "HealthStatus", "IsPrimordial", "IsReadOnly"], filtered) };
    }
    case "new-storagepool": {
      const poolName = get(["friendlyname"], 0);
      if (!poolName) return fail("Cannot process command because of one or more missing mandatory parameters: FriendlyName.");
      if (!get(["storagesubsystemfriendlyname", "storagesubsystemuniqueid", "storagesubsystemid"])) return fail("Cannot process command because of one or more missing mandatory parameters: StorageSubsystemFriendlyName.");
      if (storage.pools.some((pool) => pool.name.toLowerCase() === poolName.toLowerCase())) return fail("The storage pool name is already in use.");
      let numbers = piped;
      if (!numbers) {
        const listed = parsed.named["physicaldisks"] ?? [];
        const byName = listed.map((item) => /^\(?physicaldisk(\d+)\)?$/i.exec(item)?.[1]).filter((item): item is string => Boolean(item)).map(Number);
        if (byName.length > 0) numbers = byName;
        else if (/\(\s*get-physicaldisk/i.test(statement)) numbers = storage.disks.filter(canPool).map((disk) => disk.number);
      }
      if (!numbers || numbers.length === 0) return fail("Cannot process command because of one or more missing mandatory parameters: PhysicalDisks.");
      const chosen: SimDisk[] = [];
      for (const number of numbers) {
        const disk = storage.disks.find((item) => item.number === number && !item.virtualOf);
        if (!disk) return fail(`No MSFT_PhysicalDisk objects found with property 'FriendlyName' equal to 'PhysicalDisk${number}'.  Verify the value of the property and retry.`);
        if (!canPool(disk)) return fail(disk.pool ? "One of the physical disks specified is already in a storage pool." : "One or more of the physical disks specified cannot be pooled. Disks that hold volumes or the operating system cannot be added to a storage pool.");
        if (!disk.online) return fail("One or more of the physical disks specified is offline. Bring the disks online first.");
        chosen.push(disk);
      }
      for (const disk of chosen) disk.pool = poolName;
      storage.pools.push({ name: poolName, diskNumbers: chosen.map((disk) => disk.number) });
      return { state: next, lines: table(["FriendlyName", "OperationalStatus", "HealthStatus", "IsPrimordial", "IsReadOnly"], [[poolName, "OK", "Healthy", "False", "False"]]) };
    }
    case "get-virtualdisk": {
      const wanted = get(["friendlyname"], 0);
      const disks = storage.virtualDisks.filter((disk) => !wanted || disk.name.toLowerCase() === wanted.toLowerCase());
      if (wanted && disks.length === 0) return fail(`No MSFT_VirtualDisk objects found with property 'FriendlyName' equal to '${wanted}'.  Verify the value of the property and retry.`);
      return { state, lines: table(["FriendlyName", "ResiliencySettingName", "OperationalStatus", "HealthStatus", "IsManualAttach", "Size"], disks.map((disk) => [disk.name, disk.resiliency, "OK", "Healthy", "False", sizeText(disk.size)])) };
    }
    case "new-virtualdisk": {
      const created = makeVirtualDisk(storage, get(["storagepoolfriendlyname"]), get(["friendlyname"], 0), get(["resiliencysettingname"]), get(["size"]), hasSwitch(parsed, ["usemaximumsize"]));
      if (typeof created === "string") return fail(created);
      return { state: next, lines: table(["FriendlyName", "ResiliencySettingName", "OperationalStatus", "HealthStatus", "IsManualAttach", "Size"], [[created.name, created.resiliency, "OK", "Healthy", "False", sizeText(created.size)]]) };
    }
    case "new-partition": {
      const disk = diskByNumber(get(["disknumber", "number"]));
      if (!disk) return fail(`No MSFT_Disk objects found with property 'Number' equal to '${get(["disknumber", "number"]) ?? ""}'.  Verify the value of the property and retry.`);
      const created = makePartition(next, disk, get(["driveletter"]), get(["size"]), hasSwitch(parsed, ["usemaximumsize"]), hasSwitch(parsed, ["assigndriveletter"]));
      if (typeof created === "string") return fail(created);
      return { state: next, lines: table(["DiskPath", "PartitionNumber", "DriveLetter", "Offset", "Size", "Type"], [[`\\\\?\\storage#disk#{${disk.number}}`, String(created.number), created.letter ?? "", "1048576", sizeText(created.size), "Basic"]]) };
    }
    case "format-volume":
      return formatVolume(state, next, label, get, hasSwitch(parsed, ["confirm"]) ? false : /-confirm:\s*\$?false/i.test(statement));
    case "new-volume": {
      const pool = get(["storagepoolfriendlyname"]);
      const letter = get(["driveletter"])?.replace(/:$/, "").toUpperCase();
      const fileSystem = (get(["filesystem"]) ?? "NTFS").toUpperCase();
      const volumeLabel = get(["friendlyname", "filesystemlabel"], 0) ?? "";
      if (fileSystem !== "NTFS") return fail(`The ${get(["filesystem"])} file system is not supported in this simulator. Use NTFS.`);
      let disk: SimDisk | undefined;
      if (pool) {
        const created = makeVirtualDisk(storage, pool, volumeLabel || "Virtual Disk", get(["resiliencysettingname"]), get(["size"]), !get(["size"]));
        if (typeof created === "string") return fail(created);
        disk = storage.disks.find((item) => item.number === created.diskNumber);
        if (disk) {
          disk.online = true;
          disk.style = "GPT";
        }
      } else {
        disk = diskByNumber(get(["disknumber", "number"]));
        if (!disk) return fail("Cannot process command because of one or more missing mandatory parameters: DiskNumber or StoragePoolFriendlyName.");
        if (disk.style === "RAW") disk.style = "GPT";
      }
      if (!disk) return fail("The disk could not be found.");
      if (!disk.online) return fail("The disk is offline. Bring the disk online and try again.");
      const partition = makePartition(next, disk, letter, get(["size"]), !get(["size"]), !letter);
      if (typeof partition === "string") return fail(partition);
      const formatted = formatPartition(next, disk, partition.number, volumeLabel);
      if (formatted) return fail(formatted);
      return { state: next, lines: volumeRows(next, partition.letter ? [partition.letter] : []) };
    }
    case "get-volume": {
      const letter = get(["driveletter"], 0)?.replace(/:$/, "").toUpperCase();
      return { state, lines: volumeRows(state, letter ? [letter] : null) };
    }
    default:
      return null;
  }
}

const LABELS: Record<string, string> = {
  "get-disk": "Get-Disk",
  "set-disk": "Set-Disk",
  "initialize-disk": "Initialize-Disk",
  "get-physicaldisk": "Get-PhysicalDisk",
  "get-storagepool": "Get-StoragePool",
  "new-storagepool": "New-StoragePool",
  "get-virtualdisk": "Get-VirtualDisk",
  "new-virtualdisk": "New-VirtualDisk",
  "get-volume": "Get-Volume",
  "new-partition": "New-Partition",
  "format-volume": "Format-Volume",
  "new-volume": "New-Volume",
};

function serialOf(disk: SimDisk) {
  return `VHD-${String(1000 + disk.number * 37).padStart(6, "0")}`;
}

function makeVirtualDisk(storage: StorageState, poolName: string | undefined, name: string | undefined, resiliencyText: string | undefined, sizeText_: string | undefined, maximum: boolean): VirtualDisk | string {
  if (!name) return "Cannot process command because of one or more missing mandatory parameters: FriendlyName.";
  if (!poolName) return "Cannot process command because of one or more missing mandatory parameters: StoragePoolFriendlyName.";
  const pool = storage.pools.find((item) => item.name.toLowerCase() === poolName.toLowerCase());
  if (!pool) return `No MSFT_StoragePool objects found with property 'FriendlyName' equal to '${poolName}'.  Verify the value of the property and retry.`;
  const wanted = (resiliencyText ?? "Simple").toLowerCase();
  const resiliency = wanted === "mirror" ? "Mirror" : wanted === "parity" ? "Parity" : wanted === "simple" ? "Simple" : null;
  if (!resiliency) return `Cannot bind parameter 'ResiliencySettingName'. The value "${resiliencyText}" is not one of Simple, Mirror, Parity.`;
  const members = storage.disks.filter((disk) => pool.diskNumbers.includes(disk.number));
  if (resiliency === "Mirror" && members.length < 2) return "The storage pool does not have enough physical disks to create a mirrored virtual disk. A two-way mirror needs at least two disks.";
  if (resiliency === "Parity" && members.length < 3) return "The storage pool does not have enough physical disks to create a parity virtual disk. Parity needs at least three disks.";
  if (storage.virtualDisks.some((disk) => disk.name.toLowerCase() === name.toLowerCase())) return "A virtual disk with that name already exists.";
  const raw = members.reduce((sum, disk) => sum + disk.size, 0);
  const used = storage.virtualDisks.filter((disk) => disk.pool === pool.name).reduce((sum, disk) => sum + footprint(disk.size, disk.resiliency), 0);
  const free = raw - used;
  const factor = resiliency === "Mirror" ? 2 : resiliency === "Parity" ? 1.5 : 1;
  const ceiling = Math.floor(free / factor / GIB) * GIB;
  let size = ceiling;
  if (!maximum) {
    const parsed = parseSize(sizeText_);
    if (!parsed) return "Cannot process command because of one or more missing mandatory parameters: Size or UseMaximumSize.";
    size = parsed;
    if (size > ceiling) return `There is not enough free space in the storage pool. The largest ${resiliency.toLowerCase()} virtual disk that fits is ${sizeText(ceiling)}.`;
  }
  const number = Math.max(...storage.disks.map((disk) => disk.number)) + 1;
  const virtual: VirtualDisk = { name, pool: pool.name, resiliency, size, diskNumber: number };
  storage.virtualDisks.push(virtual);
  storage.disks.push({ number, friendlyName: name, size, online: true, readOnly: false, style: "RAW", boot: false, partitions: [], virtualOf: pool.name });
  return virtual;
}

function footprint(size: number, resiliency: string) {
  return resiliency === "Mirror" ? size * 2 : resiliency === "Parity" ? size * 1.5 : size;
}

function makePartition(state: MachineState, disk: SimDisk, letterText: string | undefined, sizeInput: string | undefined, maximum: boolean, assign: boolean) {
  if (!disk.online) return "The disk is offline. Bring the disk online and try again.";
  if (disk.readOnly) return "The media is write protected.";
  if (disk.style === "RAW") return "The disk has not been initialized. Run Initialize-Disk first.";
  if (disk.boot) return "The disk is the system disk.";
  const used = disk.partitions.reduce((sum, item) => sum + item.size, 0);
  const free = disk.size - used - (disk.virtualOf ? 0 : GIB / 8);
  let size = free;
  if (!maximum) {
    const parsed = parseSize(sizeInput);
    if (!parsed) return "Cannot process command because of one or more missing mandatory parameters: Size or UseMaximumSize.";
    size = parsed;
  }
  if (size > free || size <= 0) return "Not enough available capacity.";
  let letter = letterText?.replace(/:$/, "").toUpperCase();
  if (letter !== undefined && !/^[A-Z]$/.test(letter)) return `Cannot bind parameter 'DriveLetter'. Cannot convert value "${letterText}" to type "System.Char". Error: "String must be exactly one character long."`;
  if (letter && lettersInUse(state).has(letter)) return "The requested access path is already in use.";
  if (!letter && assign) {
    const taken = lettersInUse(state);
    letter = "EFGHIJKLMNOPQRSTUVWXYZ".split("").find((candidate) => !taken.has(candidate));
  }
  const partition = { number: disk.partitions.length + 1, letter, size, formatted: false };
  disk.partitions.push(partition);
  return partition;
}

function lettersInUse(state: MachineState) {
  const used = new Set<string>();
  for (const volume of state.fs.volumes) used.add(volume.letter.toUpperCase());
  for (const disk of state.storage?.disks ?? []) for (const partition of disk.partitions) if (partition.letter) used.add(partition.letter.toUpperCase());
  return used;
}

function formatPartition(state: MachineState, disk: SimDisk, partitionNumber: number, label: string) {
  const partition = disk.partitions.find((item) => item.number === partitionNumber);
  if (!partition) return "The partition could not be found.";
  if (label.length > 32) return "The specified label is too long. NTFS labels are limited to 32 characters.";
  partition.formatted = true;
  if (!partition.letter) return null;
  const existing = volumeOf(state.fs, partition.letter);
  if (existing) {
    wipe(state, partition.letter);
    existing.label = label;
    existing.total = partition.size;
    existing.used = 0;
    return null;
  }
  const root = createNode(state, null, `${partition.letter}:\\`, "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: partition.letter, fileSystem: "NTFS", label, total: partition.size, used: 0, rootId: root.id });
  return null;
}

function wipe(state: MachineState, letter: string) {
  const prefix = `${letter.toLowerCase()}:\\`;
  for (const [path, id] of Object.entries(state.fs.index)) {
    if (path.startsWith(prefix) && path !== prefix) {
      delete state.fs.nodes[id];
      delete state.fs.index[path];
    }
  }
}

function formatVolume(
  state: MachineState,
  next: MachineState,
  label: string,
  get: (names: string[], index?: number) => string | undefined,
  skipConfirm: boolean,
): StorageResult {
  const fail = (message: string): StorageResult => ({ state, lines: failLine(label, message) });
  const letter = get(["driveletter"])?.replace(/:$/, "").toUpperCase();
  const fileSystem = (get(["filesystem"]) ?? "NTFS").toUpperCase();
  const volumeLabel = get(["newfilesystemlabel", "filesystemlabel"]) ?? "";
  if (!letter) return fail("Cannot process command because of one or more missing mandatory parameters: DriveLetter, FileSystemLabel, or Path.");
  if (fileSystem !== "NTFS") return fail(`The ${get(["filesystem"])} file system is not supported in this simulator. Use NTFS.`);
  const storage = ensure(next);
  const disk = storage.disks.find((item) => item.partitions.some((partition) => partition.letter?.toUpperCase() === letter));
  if (!disk) return fail(`No MSFT_Volume objects found with property 'DriveLetter' equal to '${letter}'.  Verify the value of the property and retry.`);
  if (disk.boot && letter === "C") return fail("The volume contains the operating system and cannot be formatted.");
  if (!disk.online) return fail("The disk is offline. Bring the disk online and try again.");
  const partition = disk.partitions.find((item) => item.letter?.toUpperCase() === letter);
  if (!partition) return fail("The partition could not be found.");
  const message = formatPartition(next, disk, partition.number, volumeLabel);
  if (message) return fail(message);
  const existing = volumeOf(state.fs, letter);
  const hasData = Boolean(existing && existing.used > 0);
  if (hasData && !skipConfirm) {
    return {
      state,
      lines: [
        "Confirm",
        `Are you sure you want to perform this action?`,
        `Warning, all data on the volume will be lost! Formatting volume ${letter}: erases everything on it.`,
        '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):',
      ],
      confirm: { prompt: "confirm", action: { type: "replace", state: next } },
    };
  }
  return { state: next, lines: volumeRows(next, [letter]) };
}

export function volumeRows(state: MachineState, only: string[] | null) {
  const rows: string[][] = [];
  const seen = new Set<string>();
  for (const volume of state.fs.volumes) {
    seen.add(volume.letter.toUpperCase());
    rows.push([volume.letter, volume.label, volume.fileSystem, "Fixed", "Healthy", "OK", sizeText(volume.total - volume.used), sizeText(volume.total)]);
  }
  for (const disk of state.storage?.disks ?? []) {
    for (const partition of disk.partitions) {
      if (partition.letter && !seen.has(partition.letter.toUpperCase())) rows.push([partition.letter, "", "", "Fixed", "Healthy", "OK", sizeText(partition.size), sizeText(partition.size)]);
    }
  }
  const chosen = (only ? rows.filter((row) => only.includes(row[0].toUpperCase())) : rows).sort((a, b) => a[0].localeCompare(b[0]));
  return table(["DriveLetter", "FriendlyName", "FileSystemType", "DriveType", "HealthStatus", "OperationalStatus", "SizeRemaining", "Size"], chosen);
}
