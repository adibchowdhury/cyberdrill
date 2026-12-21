import { missingParam, padRight } from "./format";
import { parseCommand, tokenize } from "./parse";
import type { ClusterState, MachineState } from "./types";

// A two-node Windows failover cluster with Storage Spaces Direct, seen from one node: the FailoverClusters and Storage
// cmdlets the lessons teach (quorum and witness, node state, the cluster shared volume, the storage repair after a
// restart, draining a node). Votes are simple majority: each node that is not Down has one vote and a witness has one.
// The storage repair advances each time Get-StorageJob or Get-VirtualDisk is run, so there is no clock to wait for.
// There is no cluster validation, no Cluster-Aware Updating run and no network. Only machines with state.cluster use it.

export type ClusterResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const REPAIR_STEP = 35;

const LABELS: Record<string, string> = {
  "get-cluster": "Get-Cluster",
  "get-clusternode": "Get-ClusterNode",
  "get-clusterquorum": "Get-ClusterQuorum",
  "set-clusterquorum": "Set-ClusterQuorum",
  "start-clusternode": "Start-ClusterNode",
  "stop-clusternode": "Stop-ClusterNode",
  "suspend-clusternode": "Suspend-ClusterNode",
  "resume-clusternode": "Resume-ClusterNode",
  "get-clustergroup": "Get-ClusterGroup",
  "get-clustersharedvolume": "Get-ClusterSharedVolume",
  "get-clustersharedvolumestate": "Get-ClusterSharedVolumeState",
  "get-virtualdisk": "Get-VirtualDisk",
  "get-storagejob": "Get-StorageJob",
};

export function isClusterStatement(state: MachineState, statement: string) {
  if (!state.cluster) return false;
  return (tokenize(statement.trim())[0] ?? "").toLowerCase() in LABELS;
}

export function totalVotes(cluster: ClusterState) {
  return cluster.nodes.length + (cluster.witness.type === "None" ? 0 : 1);
}

// A node that is Down has no vote; Paused and Joining nodes still vote. The witness has one vote.
function hasQuorum(cluster: ClusterState) {
  const votes = cluster.nodes.filter((node) => node.state !== "Down").length + (cluster.witness.type === "None" ? 0 : 1);
  return votes * 2 > totalVotes(cluster);
}

export function nodesUp(cluster: ClusterState) {
  return cluster.running && cluster.nodes.every((node) => node.state === "Up");
}

export function repairDone(cluster: ClusterState) {
  return cluster.repair >= 100;
}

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
    for (const column of columns) out.push(`${column.padEnd(width)} : ${row[column] ?? ""}`);
  }
  if (rows.length) out.push("");
  return out;
}

// Only Select-Object, Format-Table and Format-List can follow a cluster cmdlet here.
function render(rows: Row[], defaults: string[], pipe: string | null): string[] {
  let columns = defaults;
  let asList = false;
  if (pipe) {
    const parts = tokenize(pipe.trim());
    const verb = (parts[0] ?? "").toLowerCase();
    const wanted = parts.slice(1).filter((part) => part !== "," && !part.startsWith("-")).join(",").split(",").map((item) => item.trim()).filter(Boolean);
    const known = Object.keys(rows[0] ?? {});
    const pick = (names: string[]) => names.map((name) => known.find((column) => eq(column, name)) ?? name);
    if (["select-object", "select"].includes(verb)) columns = wanted.length ? pick(wanted) : defaults;
    else if (["format-table", "ft"].includes(verb)) columns = wanted.length && !wanted.includes("*") ? pick(wanted) : defaults;
    else if (["format-list", "fl"].includes(verb)) {
      columns = wanted.length && !wanted.includes("*") ? pick(wanted) : wanted.includes("*") ? known : defaults;
      asList = true;
    }
  }
  return asList ? list(rows, columns) : table(rows, columns);
}

// The cluster forms: the storage starts repairing its mirror copies and the roles come up on a node that is up.
function form(cluster: ClusterState, forced: boolean) {
  cluster.running = true;
  cluster.forced = forced;
  cluster.repair = 0;
  for (const node of cluster.nodes) if (node.state === "Joining") node.state = "Up";
  const home = cluster.nodes.find((node) => node.state === "Up");
  for (const group of cluster.groups) if (!cluster.nodes.some((node) => node.name === group.owner && node.state === "Up") && home) group.owner = home.name;
  if (!cluster.nodes.some((node) => node.name === cluster.volume.owner && node.state === "Up") && home) cluster.volume.owner = home.name;
}

// Quorum lost: the cluster service shuts down on every node.
function collapse(cluster: ClusterState) {
  cluster.running = false;
  for (const node of cluster.nodes) node.state = "Down";
}

// One step of the storage repair: it only moves while both nodes are up.
function advance(cluster: ClusterState) {
  if (cluster.running && cluster.repair < 100 && cluster.nodes.every((node) => node.state === "Up")) cluster.repair = Math.min(100, cluster.repair + REPAIR_STEP);
}

export function clusterStatement(state: MachineState, statement: string): ClusterResult | null {
  if (!isClusterStatement(state, statement)) return null;
  const [head, ...stages] = statement.trim().split(/\s*\|\s*/);
  const parsed = parseCommand(head);
  if (!parsed) return null;
  const command = parsed.command;
  const label = LABELS[command];
  const fail = (text: string): ClusterResult => ({ state, lines: [`${label} : ${text}`] });
  if (stages.length > 1 || (stages[0] && !/^(select-object|select|format-table|ft|format-list|fl)\b/i.test(stages[0]))) {
    return fail("This simulation supports only Select-Object, Format-Table and Format-List after a cluster cmdlet. Run the cmdlets one at a time.");
  }
  const pipe = stages[0] ?? null;

  // A switch such as -Drain or -FixQuorum may be followed by another value on this parser; treat it as a switch.
  const flag = (name: string) => parsed.switches.has(name) || name in parsed.named;
  const extraPositional = (name: string) => (parsed.named[name]?.[0] !== undefined && !/^\$?(true|false)$/i.test(parsed.named[name][0]) ? [parsed.named[name][0]] : []);
  const one = (names: string[], position?: number) => {
    for (const name of names) {
      if (name in parsed.named && !["fixquorum", "drain", "forcequorum"].includes(name)) return parsed.named[name][0];
    }
    const positional = [...parsed.positional, ...extraPositional("fixquorum"), ...extraPositional("drain"), ...extraPositional("forcequorum")];
    return position === undefined ? undefined : positional[position];
  };

  const cluster = state.cluster!;
  const down = "The Cluster service is not running. Make sure that the service is running on all nodes in the cluster.";
  const next = structuredClone(state);
  const nc = next.cluster!;
  const done = (lines: string[] = []): ClusterResult => ({ state: next, lines });
  const nodeOf = (c: ClusterState, name: string | undefined) => c.nodes.find((node) => eq(node.name, name ?? ""));
  const missingNode = (name: string) => fail(`The cluster node '${name}' was not found.`);

  const readOnly = ["get-cluster", "get-clusternode", "get-clusterquorum", "get-clustergroup", "get-clustersharedvolume", "get-clustersharedvolumestate"];
  if (readOnly.includes(command) && !cluster.running) return fail(down);
  if (["set-clusterquorum", "stop-clusternode", "suspend-clusternode", "resume-clusternode"].includes(command) && !cluster.running) return fail(down);

  switch (command) {
    case "get-cluster":
      return { state, lines: render([{ Name: cluster.name }], ["Name"], pipe) };

    case "get-clusternode": {
      const name = one(["name"], 0);
      const rows = cluster.nodes.filter((node) => !name || eq(node.name, name)).map((node) => ({ Name: node.name, ID: String(cluster.nodes.indexOf(node) + 1), State: node.state, Type: "Node", NodeWeight: "1" }));
      if (name && rows.length === 0) return missingNode(name);
      return { state, lines: render(rows, ["Name", "ID", "State", "Type"], pipe) };
    }

    case "get-clusterquorum": {
      const type = cluster.witness.type === "None" ? "NodeMajority" : cluster.witness.type === "CloudWitness" ? "NodeAndCloudMajority" : "NodeAndFileShareMajority";
      const resource = cluster.witness.type === "None" ? "" : cluster.witness.type === "CloudWitness" ? "Cloud Witness" : "File Share Witness";
      return { state, lines: render([{ Cluster: cluster.name, QuorumResource: resource, QuorumType: type }], ["Cluster", "QuorumResource"], pipe) };
    }

    case "set-clusterquorum": {
      if (flag("cloudwitness")) {
        const account = one(["accountname"]);
        const key = one(["accesskey"]);
        if (!account) return { state, lines: [missingParam(label, "AccountName")] };
        if (!key) return { state, lines: [missingParam(label, "AccessKey")] };
        if (!/^[a-z0-9]{3,24}$/.test(account)) return fail(`The storage account name '${account}' is not valid. Use 3 to 24 lowercase letters and numbers.`);
        if (!/^[A-Za-z0-9+/]{40,}={0,2}$/.test(key)) return fail("The access key was rejected by Azure: it is not a valid storage account key. Copy the full key from the storage account in the Azure portal.");
        nc.witness = { type: "CloudWitness", detail: account };
      } else if (flag("fileSharewitness".toLowerCase())) {
        const share = one(["filesharewitness"]);
        if (!share || !/^\\\\[^\\]+\\[^\\]+/.test(share)) return fail("A file share witness needs a UNC path such as \\\\HQ-FS01\\Witness.");
        nc.witness = { type: "FileShareWitness", detail: share };
      } else if (flag("nodemajority")) {
        nc.witness = { type: "None", detail: "" };
        if (!hasQuorum(nc)) {
          collapse(nc);
          return { state: next, lines: [`${label} : The cluster lost quorum while its witness was removed, so the Cluster service stopped on every node.`] };
        }
      } else {
        return fail("Choose a quorum type: -CloudWitness with -AccountName and -AccessKey, -FileShareWitness with a UNC path, or -NodeMajority.");
      }
      return done(table([{ Cluster: nc.name, QuorumResource: nc.witness.type === "CloudWitness" ? "Cloud Witness" : nc.witness.type === "FileShareWitness" ? "File Share Witness" : "" }], ["Cluster", "QuorumResource"]));
    }

    case "start-clusternode": {
      const name = one(["name"], 0) ?? cluster.local;
      const node = nodeOf(nc, name);
      if (!node) return missingNode(name);
      if (node.state === "Up" || node.state === "Paused") return done();
      if (nc.running) {
        node.state = "Up";
        return done(table([{ Name: node.name, ID: String(nc.nodes.indexOf(node) + 1), State: "Up" }], ["Name", "ID", "State"]));
      }
      node.state = "Joining";
      const forced = flag("fixquorum") || flag("forcequorum");
      const natural = hasQuorum(nc);
      if (forced || natural) {
        form(nc, forced && !natural);
        return done(table([{ Name: node.name, ID: String(nc.nodes.indexOf(node) + 1), State: "Up" }], ["Name", "ID", "State"]));
      }
      const have = nc.nodes.filter((item) => item.state !== "Down").length;
      return done([`WARNING: The Cluster service on ${node.name} is running but the cluster has not formed: it has ${have} of ${totalVotes(nc)} votes and needs a majority. Start the other node, or force this one with -FixQuorum (only when the other node really is gone).`]);
    }

    case "stop-clusternode": {
      const name = one(["name"], 0) ?? cluster.local;
      const node = nodeOf(nc, name);
      if (!node) return missingNode(name);
      if (node.state === "Down") return done();
      if (nc.repair < 100) return fail(`The node cannot be stopped: virtual disk '${nc.volume.friendly}' is still repairing its mirror copies. Wait for Get-StorageJob to finish, then try again.`);
      node.state = "Down";
      for (const group of nc.groups) if (eq(group.owner, node.name)) group.owner = nc.nodes.find((item) => item.state === "Up")?.name ?? group.owner;
      if (eq(nc.volume.owner, node.name)) nc.volume.owner = nc.nodes.find((item) => item.state === "Up")?.name ?? nc.volume.owner;
      if (hasQuorum(nc)) {
        if (nc.witness.type !== "None") nc.survivedNodeLoss = true;
      } else {
        collapse(nc);
        return { state: next, lines: [`WARNING: ${node.name} was stopped and the cluster lost quorum. With one of two votes left, the Cluster service shut down on every node.`] };
      }
      return done();
    }

    case "suspend-clusternode": {
      const name = one(["name"], 0) ?? cluster.local;
      const node = nodeOf(nc, name);
      if (!node) return missingNode(name);
      if (node.state !== "Up") return fail(`The node '${node.name}' is not running, so it cannot be paused.`);
      const drain = flag("drain");
      if (drain && nc.repair < 100) return fail(`The node cannot be drained: virtual disk '${nc.volume.friendly}' is still repairing its mirror copies. Wait for Get-StorageJob to finish before taking another node out of service.`);
      const other = nc.nodes.find((item) => item !== node && item.state === "Up");
      if (drain && !other) return fail("There is no other node to move the roles to.");
      node.state = "Paused";
      if (drain && other) {
        for (const group of nc.groups) if (eq(group.owner, node.name)) group.owner = other.name;
        if (eq(nc.volume.owner, node.name)) nc.volume.owner = other.name;
        if (nc.witness.type !== "None") nc.survivedNodeLoss = true;
      }
      return done(table([{ Name: node.name, ID: String(nc.nodes.indexOf(node) + 1), State: "Paused" }], ["Name", "ID", "State"]));
    }

    case "resume-clusternode": {
      const name = one(["name"], 0) ?? cluster.local;
      const node = nodeOf(nc, name);
      if (!node) return missingNode(name);
      if (node.state !== "Paused") return done();
      node.state = "Up";
      return done(table([{ Name: node.name, ID: String(nc.nodes.indexOf(node) + 1), State: "Up" }], ["Name", "ID", "State"]));
    }

    case "get-clustergroup": {
      const rows = cluster.groups.map((group) => ({ Name: group.name, OwnerNode: group.owner, State: "Online" }));
      return { state, lines: render(rows, ["Name", "OwnerNode", "State"], pipe) };
    }

    case "get-clustersharedvolume": {
      return { state, lines: render([{ Name: cluster.volume.name, State: "Online", Node: cluster.volume.owner }], ["Name", "State", "Node"], pipe) };
    }

    case "get-clustersharedvolumestate": {
      const rows = cluster.nodes
        .filter((node) => node.state !== "Down")
        .map((node) => ({
          Name: cluster.volume.name,
          Node: node.name,
          StateInfo: eq(node.name, cluster.volume.owner) || cluster.repair >= 100 ? "Direct" : "FileSystemRedirected",
          VolumeFriendlyName: cluster.volume.friendly,
        }));
      return { state, lines: render(rows, ["Name", "Node", "StateInfo", "VolumeFriendlyName"], pipe) };
    }

    case "get-virtualdisk": {
      if (!cluster.running) return fail("No MSFT_VirtualDisk objects found: the cluster is not running, so the storage pool is offline.");
      advance(nc);
      const healthy = nc.repair >= 100;
      const rows = [{ FriendlyName: nc.volume.friendly, ResiliencySettingName: "Mirror", OperationalStatus: healthy ? "OK" : "InService", HealthStatus: healthy ? "Healthy" : "Warning", IsManualAttach: "True", Size: "1 TB" }];
      return { state: next, lines: render(rows, ["FriendlyName", "ResiliencySettingName", "OperationalStatus", "HealthStatus", "IsManualAttach", "Size"], pipe) };
    }

    case "get-storagejob": {
      if (!cluster.running) return fail("No storage jobs found: the cluster is not running.");
      advance(nc);
      if (nc.repair >= 100) return { state: next, lines: [] };
      const both = nc.nodes.every((node) => node.state === "Up");
      const rows = [{ Name: "Repair", IsBackgroundTask: "True", ElapsedTime: "00:00:" + String(10 + nc.repair).padStart(2, "0"), JobState: both ? "Running" : "Suspended", PercentComplete: String(nc.repair), BytesProcessed: `${Math.round(nc.repair * 10.24)} GB`, BytesTotal: "1 TB" }];
      return { state: next, lines: render(rows, ["Name", "IsBackgroundTask", "ElapsedTime", "JobState", "PercentComplete", "BytesProcessed", "BytesTotal"], pipe) };
    }
  }
  return null;
}
