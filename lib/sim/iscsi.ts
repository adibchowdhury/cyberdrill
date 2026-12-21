import { missingParam, padRight } from "./format";
import { parseCommand, tokenize } from "./parse";
import { findService } from "./services";
import type { IscsiSession, IscsiState, MachineState, SimDisk } from "./types";

// iSCSI and Multipath I/O on one server: the iSCSI initiator cmdlets, the MPIO cmdlets and mpclaim, and taking a storage
// network card down and up. The array (target) is simulated: it offers one target with one LUN on two portals, one per
// storage network, and it already allows this server's IQN. There is no iSCSI Initiator app, no CHAP and no restart
// prompt. Only machines with state.iscsi use it.

export type IscsiResult = { state: MachineState; lines: string[]; restart?: boolean };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const isTrue = (value: string | undefined) => /^\$?true$|^1$/i.test(value ?? "");
const subnetOf = (ip: string) => ip.split(".").slice(0, 3).join(".");

export const MPIO_FEATURE = "Multipath-IO";

const LABELS: Record<string, string> = {
  "get-initiatorport": "Get-InitiatorPort",
  "new-iscsitargetportal": "New-IscsiTargetPortal",
  "get-iscsitargetportal": "Get-IscsiTargetPortal",
  "get-iscsitarget": "Get-IscsiTarget",
  "connect-iscsitarget": "Connect-IscsiTarget",
  "disconnect-iscsitarget": "Disconnect-IscsiTarget",
  "get-iscsisession": "Get-IscsiSession",
  "update-hoststoragecache": "Update-HostStorageCache",
  "enable-msdsmautomaticclaim": "Enable-MSDSMAutomaticClaim",
  "get-msdsmautomaticclaimsettings": "Get-MSDSMAutomaticClaimSettings",
  "set-msdsmglobaldefaultloadbalancepolicy": "Set-MSDSMGlobalDefaultLoadBalancePolicy",
  "get-msdsmglobaldefaultloadbalancepolicy": "Get-MSDSMGlobalDefaultLoadBalancePolicy",
  mpclaim: "mpclaim",
  "disable-netadapter": "Disable-NetAdapter",
  "enable-netadapter": "Enable-NetAdapter",
  "get-volume": "Get-Volume",
};

const MPIO_ONLY = new Set(["enable-msdsmautomaticclaim", "get-msdsmautomaticclaimsettings", "set-msdsmglobaldefaultloadbalancepolicy", "get-msdsmglobaldefaultloadbalancepolicy", "mpclaim"]);
const NEEDS_SERVICE = new Set(["get-initiatorport", "new-iscsitargetportal", "get-iscsitargetportal", "get-iscsitarget", "connect-iscsitarget", "disconnect-iscsitarget", "get-iscsisession"]);

export function defaultIscsi(): IscsiState {
  return {
    initiatorIqn: "iqn.1991-05.com.microsoft:hq-fs01.corp.example",
    targetIqn: "iqn.2008-05.com.stormline:hq-san01.fileservers",
    arrayPortals: ["10.20.50.10", "10.20.51.10"],
    portals: [],
    sessions: [],
    targetVars: [],
    mpio: { claimIscsi: false, active: false, policy: "None" },
    failedOver: [],
    lunDisk: 2,
    duplicateDisk: 3,
  };
}

// ---- what the initiator can see, worked out from the service and the network cards ----

export function serviceRunning(state: MachineState) {
  return findService(state, "MSiSCSI")?.status === "Running";
}

export function mpioInstalled(state: MachineState) {
  return state.features.some((feature) => eq(feature.name, MPIO_FEATURE) && feature.installed);
}

function nicOf(state: MachineState, address: string) {
  return state.adapters.find((adapter) => adapter.ipv4 === address);
}

export function sessionConnected(state: MachineState, session: IscsiSession) {
  const nic = nicOf(state, session.initiatorPortal);
  return serviceRunning(state) && Boolean(nic) && !nic!.disabled;
}

export function connectedSessions(state: MachineState) {
  return (state.iscsi?.sessions ?? []).filter((session) => sessionConnected(state, session));
}

// How many disks the LUN shows up as: once with MPIO active, otherwise once for every connected path.
export function lunDiskCount(state: MachineState) {
  const connected = connectedSessions(state).length;
  if (connected === 0) return 0;
  return state.iscsi!.mpio.active ? 1 : Math.min(connected, 2);
}

export function lunDisks(state: MachineState): SimDisk[] {
  const iscsi = state.iscsi;
  return iscsi ? (state.storage?.disks ?? []).filter((disk) => disk.number === iscsi.lunDisk || disk.number === iscsi.duplicateDisk) : [];
}

// Show or hide the LUN's disks to match the paths that are connected. Returns the same state when nothing changes.
export function syncIscsi(state: MachineState): MachineState {
  const iscsi = state.iscsi;
  if (!iscsi || !state.storage) return state;
  const count = lunDiskCount(state);
  const wanted = new Map<number, boolean>([[iscsi.lunDisk, count < 1], [iscsi.duplicateDisk, count < 2]]);
  const stale = state.storage.disks.some((disk) => wanted.has(disk.number) && Boolean(disk.hidden) !== wanted.get(disk.number));
  if (!stale) return state;
  const next = structuredClone(state);
  for (const disk of next.storage!.disks) if (wanted.has(disk.number)) disk.hidden = wanted.get(disk.number);
  return next;
}

// A restart: MPIO starts claiming iSCSI disks if the feature is installed and automatic claiming is on, and only the
// persistent sessions come back (and only while the iSCSI service starts by itself).
export function restartIscsi(state: MachineState) {
  const iscsi = state.iscsi;
  if (!iscsi) return;
  iscsi.mpio.active = mpioInstalled(state) && iscsi.mpio.claimIscsi;
  iscsi.sessions = iscsi.sessions.filter((session) => session.persistent);
}

// ---- output ----

type Row = Record<string, string>;

function view(rows: Row[], defaults: string[], pipe: string | null, listByDefault = false): string[] {
  let columns = defaults;
  let asList = listByDefault;
  if (pipe) {
    const parts = tokenize(pipe.trim());
    const verb = (parts[0] ?? "").toLowerCase();
    const wanted = parts.slice(1).filter((part) => part !== "," && !part.startsWith("-")).join(",").split(",").map((item) => item.trim()).filter(Boolean);
    const known = Object.keys(rows[0] ?? defaults.reduce<Row>((all, name) => ({ ...all, [name]: "" }), {}));
    const pick = (names: string[]) => names.map((name) => known.find((column) => eq(column, name)) ?? name);
    if (["select-object", "select", "format-table", "ft"].includes(verb)) {
      columns = wanted.length && !wanted.includes("*") ? pick(wanted) : defaults;
      asList = false;
    } else if (["format-list", "fl"].includes(verb)) {
      columns = wanted.length && !wanted.includes("*") ? pick(wanted) : wanted.includes("*") ? known : defaults;
      asList = true;
    }
  }
  if (rows.length === 0) return [];
  if (asList) {
    const width = Math.max(...columns.map((column) => column.length));
    return rows.flatMap((row) => ["", ...columns.map((column) => `${column.padEnd(width)} : ${row[column] ?? ""}`)]).concat("");
  }
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 1);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function sessionRow(state: MachineState, session: IscsiSession): Row {
  return {
    SessionIdentifier: session.id,
    InitiatorNodeAddress: state.iscsi!.initiatorIqn,
    TargetNodeAddress: state.iscsi!.targetIqn,
    InitiatorPortalAddress: session.initiatorPortal,
    TargetPortalAddress: session.targetPortal,
    IsConnected: sessionConnected(state, session) ? "True" : "False",
    IsPersistent: session.persistent ? "True" : "False",
    IsMultipathEnabled: session.multipath ? "True" : "False",
    NumberOfConnections: "1",
  };
}

const POLICY_NAMES: Record<string, string> = { None: "None", FOO: "Fail Over Only", RR: "Round Robin", LQD: "Least Queue Depth", LB: "Least Blocks" };

function mpclaimDisks(state: MachineState, number: string | null): string[] {
  const iscsi = state.iscsi!;
  const paths = connectedSessions(state);
  if (!iscsi.mpio.active || paths.length === 0) return ["No MPIO disks are present."];
  const policy = iscsi.mpio.policy === "None" ? "FOO" : iscsi.mpio.policy;
  if (number === null) {
    return [
      "",
      "For more information about a particular disk, use 'mpclaim.exe -s -d #' where # is the MPIO disk number.",
      "",
      "MPIO Disk    System Disk  LB Policy    DSM Name",
      "-------------------------------------------------------------------------------",
      `MPIO Disk0   Disk ${iscsi.lunDisk}       ${policy.padEnd(12)} Microsoft DSM`,
    ];
  }
  if (number !== "0") return [`Disk ${number} is not an MPIO disk.`];
  const lines = ["", `MPIO Disk0: ${String(paths.length).padStart(2, "0")} Paths, ${POLICY_NAMES[policy]}, Symmetric Access`, "    Controlling DSM: Microsoft DSM", "    Supported Load Balance Policies: FOO RR RRWS LQD WP LB", "", "    Path ID          State              SCSI Address      Weight", "    ---------------------------------------------------------------------------"];
  paths.forEach((session, index) => lines.push(`    ${session.id.slice(-16)} Active/Optimized   00${index + 3}|000|00${iscsi.lunDisk}|000   0`));
  lines.push("");
  return lines;
}

// ---- the commands ----

export function isIscsiStatement(state: MachineState, statement: string) {
  if (!state.iscsi) return false;
  const text = statement.trim();
  const word = (tokenize(text)[0] ?? "").toLowerCase();
  if (word === "get-volume") return true;
  return word in LABELS || /^\(\s*get-initiatorport\s*\)\.nodeaddress$/i.test(text) || /^\$\w+\s*=\s*get-iscsitarget\s*$/i.test(text);
}

export function iscsiStatement(state: MachineState, statement: string): IscsiResult | null {
  if (!isIscsiStatement(state, statement)) return null;
  const text = statement.trim();
  const iscsi = state.iscsi!;

  if (/^\(\s*get-initiatorport\s*\)\.nodeaddress$/i.test(text)) {
    return serviceRunning(state) ? { state, lines: [iscsi.initiatorIqn] } : { state, lines: ["Get-InitiatorPort : The Microsoft iSCSI initiator service has not been started."] };
  }
  const assign = /^\$(\w+)\s*=\s*get-iscsitarget\s*$/i.exec(text);
  if (assign) {
    const result = iscsiStatement(state, "Get-IscsiTarget");
    if (!result || result.lines.some((line) => /:\s*The Microsoft/.test(line)) || iscsi.portals.length === 0) return result;
    const next = structuredClone(state);
    if (!next.iscsi!.targetVars.includes(assign[1].toLowerCase())) next.iscsi!.targetVars.push(assign[1].toLowerCase());
    return { state: next, lines: [] };
  }

  const [head, ...stages] = text.split(/\s*\|\s*/);
  // Get-IscsiTarget | Connect-IscsiTarget ... hands the target's name to the second cmdlet.
  const handoff = /^get-iscsitarget$/i.test(head.trim()) && stages.length === 1 ? /^(connect|disconnect)-iscsitarget\b(.*)$/i.exec(stages[0].trim()) : null;
  if (handoff) {
    if (!serviceRunning(state)) return { state, lines: ["Get-IscsiTarget : The Microsoft iSCSI initiator service has not been started."] };
    if (iscsi.portals.length === 0) return { state, lines: [] };
    return iscsiStatement(state, `${handoff[1]}-IscsiTarget -NodeAddress ${iscsi.targetIqn}${handoff[2]}`);
  }
  const parsed = parseCommand(head);
  if (!parsed) return null;
  const command = parsed.command;
  const label = LABELS[command];
  const fail = (message: string): IscsiResult => ({ state, lines: [`${label} : ${message}`] });
  const one = (names: string[], position?: number) => {
    for (const name of names) {
      const value = parsed.named[name]?.[0];
      if (value !== undefined) return value;
    }
    return position === undefined ? undefined : parsed.positional[position];
  };

  if (command === "get-volume") {
    // A volume on the LUN is gone while no path is connected.
    const letter = one(["driveletter"], 0)?.replace(/:$/, "").toUpperCase();
    const onLun = lunDisks(state).some((disk) => disk.partitions.some((partition) => partition.letter?.toUpperCase() === letter));
    if (letter && onLun && lunDiskCount(state) === 0) return fail(`No MSFT_Volume objects found with property 'DriveLetter' equal to '${letter}'.  Verify the value of the property and retry.`);
    return null;
  }
  if (MPIO_ONLY.has(command) && !mpioInstalled(state)) {
    return { state, lines: [`${label} : The term '${label}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again. (Install the feature first: Install-WindowsFeature Multipath-IO.)`] };
  }
  if (NEEDS_SERVICE.has(command) && !serviceRunning(state)) return fail("The Microsoft iSCSI initiator service has not been started.");

  const next = structuredClone(state);
  const nis = next.iscsi!;
  const done = (lines: string[] = [], extra: Partial<IscsiResult> = {}): IscsiResult => ({ state: syncIscsi(next), lines, ...extra });
  const pipe = stages.length === 1 ? stages[0] : null;
  const target = () => [{ IsConnected: connectedSessions(state).length > 0 ? "True" : "False", NodeAddress: iscsi.targetIqn, PSComputerName: "" }];

  switch (command) {
    case "get-initiatorport":
      return { state, lines: view([{ NodeAddress: iscsi.initiatorIqn, ConnectionType: "iSCSI", IsDataDigest: "False", IsHeaderDigest: "False", PSComputerName: "" }], ["NodeAddress", "ConnectionType"], pipe) };

    case "update-hoststoragecache":
      return { state, lines: [] };

    case "new-iscsitargetportal": {
      const address = one(["targetportaladdress"], 0);
      if (!address) return { state, lines: [missingParam(label, "TargetPortalAddress")] };
      if (!iscsi.arrayPortals.includes(address)) return fail("The connection to the specified target has failed. Check the portal address, the network path and TCP port 3260.");
      if (!nis.portals.includes(address)) nis.portals.push(address);
      return done(view([{ InitiatorInstanceName: "", InitiatorPortalAddress: "", IsDataDigest: "False", IsHeaderDigest: "False", TargetPortalAddress: address, TargetPortalPortNumber: "3260", PSComputerName: "" }], ["InitiatorInstanceName", "InitiatorPortalAddress", "IsDataDigest", "IsHeaderDigest", "TargetPortalAddress", "TargetPortalPortNumber", "PSComputerName"], null, true));
    }

    case "get-iscsitargetportal":
      return { state, lines: view(iscsi.portals.map((address) => ({ InitiatorInstanceName: "", InitiatorPortalAddress: "", TargetPortalAddress: address, TargetPortalPortNumber: "3260" })), ["InitiatorInstanceName", "InitiatorPortalAddress", "TargetPortalAddress", "TargetPortalPortNumber"], pipe, true) };

    case "get-iscsitarget":
      if (iscsi.portals.length === 0) return { state, lines: [] };
      return { state, lines: view(target(), ["IsConnected", "NodeAddress", "PSComputerName"], pipe) };

    case "get-iscsisession":
      return { state, lines: view(iscsi.sessions.map((session) => sessionRow(state, session)), ["SessionIdentifier", "InitiatorNodeAddress", "TargetNodeAddress", "IsConnected", "IsPersistent"], pipe, true) };

    case "connect-iscsitarget": {
      let node = one(["nodeaddress"]);
      const variable = /^\$(\w+)\.nodeaddress$/i.exec(node ?? "");
      if (variable) node = iscsi.targetVars.includes(variable[1].toLowerCase()) ? iscsi.targetIqn : undefined;
      if (!node) return { state, lines: [missingParam(label, "NodeAddress")] };
      if (iscsi.portals.length === 0) return fail("The target could not be found. Add the target portal with New-IscsiTargetPortal first.");
      if (!eq(node, iscsi.targetIqn)) return fail("The target could not be found. Check the NodeAddress against Get-IscsiTarget.");
      const targetPortal = one(["targetportaladdress"]) ?? iscsi.portals[0];
      if (!iscsi.arrayPortals.includes(targetPortal)) return fail("The connection to the specified target has failed. Check the portal address, the network path and TCP port 3260.");
      // With no initiator address, Windows uses the network card that is on the target portal's subnet.
      const initiatorPortal = one(["initiatorportaladdress"]) ?? state.adapters.find((adapter) => subnetOf(adapter.ipv4) === subnetOf(targetPortal))?.ipv4 ?? state.adapters[0].ipv4;
      const nic = nicOf(state, initiatorPortal);
      if (!nic) return fail(`The initiator portal address ${initiatorPortal} does not belong to a network card on this server.`);
      if (nic.disabled) return fail(`The network adapter ${nic.alias} is disabled.`);
      if (subnetOf(initiatorPortal) !== subnetOf(targetPortal)) return fail(`The connection to the specified target has failed. ${nic.alias} (${initiatorPortal}) has no route to ${targetPortal}: the storage networks are separate.`);
      const multipath = isTrue(one(["ismultipathenabled"]));
      const persistent = isTrue(one(["ispersistent"]));
      if (nis.sessions.some((session) => session.initiatorPortal === initiatorPortal && session.targetPortal === targetPortal)) return fail("The target has already been logged in via an iSCSI session.");
      if (nis.sessions.length > 0 && (!multipath || nis.sessions.some((session) => !session.multipath))) return fail("The target has already been logged in via an iSCSI session. To add a path, every session to the target must use -IsMultipathEnabled $true.");
      const session: IscsiSession = { id: `ffffa90a1c2b${String(4000 + nis.sessions.length).padStart(4, "0")}-4000013700000${String(nis.sessions.length + 1).padStart(3, "0")}`, initiatorPortal, targetPortal, persistent, multipath };
      nis.sessions.push(session);
      return done(view([sessionRow(next, session)], ["SessionIdentifier", "InitiatorNodeAddress", "TargetNodeAddress", "InitiatorPortalAddress", "TargetPortalAddress", "IsConnected", "IsPersistent", "NumberOfConnections"], null, true));
    }

    case "disconnect-iscsitarget": {
      const node = one(["nodeaddress"]);
      if (!node && stages.length === 0 && !/get-iscsitarget/i.test(text)) return { state, lines: [missingParam(label, "NodeAddress")] };
      if (nis.sessions.length === 0) return fail("The target is not connected.");
      nis.sessions = [];
      return done();
    }

    case "enable-msdsmautomaticclaim": {
      const bus = one(["bustype"]);
      if (!bus) return { state, lines: [missingParam(label, "BusType")] };
      if (!eq(bus, "iSCSI")) return fail(`This project only claims iSCSI disks. The bus type '${bus}' is not used here.`);
      nis.mpio.claimIscsi = true;
      return done(["Warning: a restart is needed before MPIO claims the iSCSI disks."]);
    }

    case "get-msdsmautomaticclaimsettings":
      return { state, lines: ["", "Key    Value", "---    -----", `iSCSI  ${iscsi.mpio.claimIscsi ? "True" : "False"}`, "SAS    False", "SBP2   False", ""] };

    case "set-msdsmglobaldefaultloadbalancepolicy": {
      const policy = one(["policy"], 0);
      if (!policy) return { state, lines: [missingParam(label, "Policy")] };
      const known = (["None", "FOO", "RR", "LQD", "LB"] as const).find((item) => eq(item, policy));
      if (!known) return fail(`Cannot validate argument on parameter 'Policy'. The argument "${policy}" does not belong to the set "None,FOO,RR,LQD,LB".`);
      nis.mpio.policy = known;
      return done();
    }

    case "get-msdsmglobaldefaultloadbalancepolicy":
      return { state, lines: [iscsi.mpio.policy] };

    case "mpclaim": {
      const switches = parsed.args.map((arg) => arg.toLowerCase().replace(/^\//, "-"));
      if (!switches.includes("-s") || !switches.includes("-d")) return { state, lines: ["This simulation supports 'mpclaim -s -d' and 'mpclaim -s -d <number>' only."] };
      const number = parsed.args.find((arg) => /^\d+$/.test(arg)) ?? null;
      return { state, lines: mpclaimDisks(state, number) };
    }

    case "disable-netadapter":
    case "enable-netadapter": {
      const name = one(["name"], 0);
      if (!name) return { state, lines: [missingParam(label, "Name")] };
      const adapter = next.adapters.find((item) => eq(item.alias, name));
      if (!adapter) return fail(`No MSFT_NetAdapter objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`);
      if (adapter === next.adapters[0]) return fail("This simulation only lets you take the storage network cards down and up. HQ-FS01 keeps its office network connection.");
      const disabling = command === "disable-netadapter";
      adapter.disabled = disabling || undefined;
      if (disabling) {
        // The volume has to be in use already, and the path that is left has to keep it online, for the test to count.
        const after = syncIscsi(next);
        const volumeOnline = lunDisks(after).some((disk) => !disk.hidden && disk.partitions.some((partition) => partition.formatted && partition.letter));
        const wasConnected = connectedSessions(state).some((session) => session.initiatorPortal === adapter.ipv4);
        if (wasConnected && volumeOnline && connectedSessions(after).length > 0 && !nis.failedOver.includes(adapter.alias)) nis.failedOver.push(adapter.alias);
      }
      return done();
    }

    default:
      return null;
  }
}
