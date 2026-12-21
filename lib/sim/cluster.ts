import { isIpv4, missingParam } from "./format";
import { hasSwitch, parseCommand, tokenize } from "./parse";
import { render } from "./hyperv";
import type { ClusterState, MachineState } from "./types";

// A failover cluster on two nodes: the Failover Clustering feature on each node, cluster validation, New-Cluster, quorum and
// witnesses, cluster networks, shared disks, a clustered file server role and planned failover (move, drain, resume). It is
// managed from HQ-FS01; HQ-FS02 is reached with -ComputerName. There is no Failover Cluster Manager window, no real storage
// and no cluster log content: the simulation checks how the cluster is built and what was done, not what runs inside the roles.
// Only machines with state.cluster use it.

export type ClusterResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const LOCAL = "HQ-FS01";
const CLIENT_SUBNET = "192.168.10.";
const TAKEN = new Set(["192.168.10.1", "192.168.10.10", "192.168.10.21", "192.168.10.22"]);
const DISK_SIZES: Record<string, string> = { "Cluster Disk 1": "107374182400", "Cluster Disk 2": "536870912000" };
const ROLE_NAME: Record<number, string> = { 0: "None", 1: "ClusterOnly", 3: "ClusterAndClient" };

const LABELS: Record<string, string> = {
  "test-cluster": "Test-Cluster",
  "new-cluster": "New-Cluster",
  "get-cluster": "Get-Cluster",
  "get-clusternode": "Get-ClusterNode",
  "get-clusterquorum": "Get-ClusterQuorum",
  "set-clusterquorum": "Set-ClusterQuorum",
  "get-clusternetwork": "Get-ClusterNetwork",
  "get-clusteravailabledisk": "Get-ClusterAvailableDisk",
  "add-clusterdisk": "Add-ClusterDisk",
  "add-clustersharedvolume": "Add-ClusterSharedVolume",
  "add-clusterfileserverrole": "Add-ClusterFileServerRole",
  "get-clustergroup": "Get-ClusterGroup",
  "get-clusterresource": "Get-ClusterResource",
  "move-clustergroup": "Move-ClusterGroup",
  "suspend-clusternode": "Suspend-ClusterNode",
  "resume-clusternode": "Resume-ClusterNode",
  "get-clusterlog": "Get-ClusterLog",
};

export function defaultCluster(): ClusterState {
  return {
    peer: { name: "HQ-FS02", featureInstalled: false },
    availableDisks: ["Cluster Disk 1", "Cluster Disk 2"],
    witnessShares: ["\\\\HQ-DC01\\ClusterWitness", "\\\\HQ-FS01\\ClusterWitness"],
    validation: null,
    cluster: null,
  };
}

const localFeature = (state: MachineState, name: string) => state.features.some((feature) => eq(feature.name, name) && feature.installed);
const clusterModule = (state: MachineState) => localFeature(state, "Failover-Clustering") && localFeature(state, "RSAT-Clustering-PowerShell");

export function isClusterStatement(state: MachineState, statement: string) {
  if (!state.cluster) return false;
  const text = statement.trim();
  const word = (tokenize(text.split(/\s*\|\s*/)[0])[0] ?? "").toLowerCase();
  if (word in LABELS) return true;
  if (/^\(\s*get-clusternetwork\b/i.test(text)) return true;
  if (/^test-path\s+\\\\fs-cl\\/i.test(text)) return true;
  return word === "install-windowsfeature" && /-computername\b/i.test(text);
}

type Row = Record<string, string>;

export function clusterStatement(state: MachineState, statement: string, now: string): ClusterResult | null {
  if (!isClusterStatement(state, statement)) return null;
  const text = statement.trim();
  const cs = state.cluster!;

  // (Get-ClusterNetwork "Cluster Network 2").Role = 1
  const setRole = /^\(\s*get-clusternetwork\s+(?:-name\s+)?("[^"]+"|'[^']+'|[^\s)]+)\s*\)\.role\s*=\s*(\w+)\s*$/i.exec(text);
  if (setRole) {
    const fail = (message: string): ClusterResult => ({ state, lines: [message] });
    if (!cs.cluster) return fail("Get-ClusterNetwork : The cluster does not exist yet. Create it with New-Cluster first.");
    const name = setRole[1].replace(/^["']|["']$/g, "");
    const wanted = /^\d$/.test(setRole[2]) ? Number(setRole[2]) : ({ none: 0, clusteronly: 1, clusterandclient: 3 } as Record<string, number>)[setRole[2].toLowerCase()];
    if (wanted === undefined || ![0, 1, 3].includes(wanted)) return fail(`The value '${setRole[2]}' is not a valid network role. Use 0 (None), 1 (ClusterOnly) or 3 (ClusterAndClient).`);
    const next = structuredClone(state);
    const network = next.cluster!.cluster!.networks.find((item) => eq(item.name, name));
    if (!network) return fail(`Get-ClusterNetwork : Cluster network '${name}' was not found.`);
    network.role = wanted as 0 | 1 | 3;
    return { state: next, lines: [] };
  }

  // Test-Path \\FS-CL\Shared: what a client sees.
  if (/^test-path\s+\\\\fs-cl\\/i.test(text)) {
    const live = cs.cluster;
    const group = live?.groups.find((item) => eq(item.name, "FS-CL"));
    const owner = group ? live!.nodes.find((node) => eq(node.name, group.owner)) : undefined;
    const reachable = Boolean(group && group.state === "Online" && owner && owner.state !== "Down" && live!.networks.some((net) => net.role === 3 && group.address.startsWith(net.address.replace(/\.0$/, "."))));
    if (!reachable) return { state, lines: ["False"] };
    const next = structuredClone(state);
    next.cluster!.cluster!.clientChecks.push(group!.owner);
    return { state: next, lines: ["True"] };
  }

  const [head, ...stages] = text.split(/\s*\|\s*/);
  const parsed = parseCommand(head);
  if (!parsed) return null;
  const command = parsed.command;
  const label = LABELS[command] ?? "Install-WindowsFeature";
  const fail = (message: string): ClusterResult => ({ state, lines: [`${label} : ${message}`] });
  const missing = (name: string): ClusterResult => ({ state, lines: [missingParam(label, name)] });
  const one = (names: string[], position?: number) => {
    for (const name of names) {
      const value = parsed.named[name]?.[0];
      if (value !== undefined) return value;
    }
    return position === undefined ? undefined : parsed.positional[position];
  };
  const many = (names: string[], position?: number) => {
    for (const name of names) if (parsed.named[name]?.length) return parsed.named[name];
    return position !== undefined && parsed.positional[position] ? [parsed.positional[position]] : [];
  };

  // Install-WindowsFeature on the second node.
  if (command === "install-windowsfeature") {
    const computer = one(["computername"]);
    if (!computer) return null;
    if (!eq(computer, cs.peer.name)) return fail(`The network path was not found. The computer '${computer}' cannot be reached.`);
    const features = many(["name"], 0);
    if (features.length === 0) return missing("Name");
    if (!features.every((name) => eq(name, "Failover-Clustering"))) return fail(`ArgumentNotValid: The role, role service, or feature name is not valid: '${features.find((name) => !eq(name, "Failover-Clustering"))}'. This lab installs only Failover-Clustering on ${cs.peer.name}.`);
    const next = structuredClone(state);
    const changed = !cs.peer.featureInstalled;
    next.cluster!.peer.featureInstalled = true;
    return {
      state: next,
      lines: ["Installation progress: 100%", "", "Success  Restart Needed  Exit Code       Feature Result", "-------  --------------  ---------       --------------", `True     No              ${changed ? "Success         {Failover Clustering}" : "NoChangeNeeded   {}"}`],
    };
  }

  if (!clusterModule(state)) {
    return { state, lines: [`${label} : The term '${label}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again. (Install Failover Clustering with its tools: Install-WindowsFeature Failover-Clustering -IncludeManagementTools.)`] };
  }

  // Get-ClusterAvailableDisk | Add-ClusterDisk
  if (command === "get-clusteravailabledisk" && stages.length === 1 && /^add-clusterdisk\s*$/i.test(stages[0])) {
    if (!cs.cluster) return { state, lines: [`Add-ClusterDisk : The cluster does not exist yet. Create it with New-Cluster after validation passes.`] };
    const added = structuredClone(state);
    const target = added.cluster!;
    const rows: Row[] = [];
    for (const disk of target.availableDisks) {
      target.cluster!.disks.push({ name: disk, owner: LOCAL, csv: false, group: "Available Storage" });
      rows.push({ Name: disk, State: "Online", OwnerGroup: "Available Storage", ResourceType: "Physical Disk" });
    }
    target.availableDisks = [];
    return { state: added, lines: rows.length ? render(rows, ["Name", "State", "OwnerGroup", "ResourceType"], null) : ["No disks are available to add."] };
  }

  // After the cmdlet: optional Where-Object <Property> -eq|-ne <value>, then Select-Object, Format-Table or Format-List.
  let where: { column: string; equal: boolean; value: string } | null = null;
  let pipe: string | null = null;
  for (const stage of stages) {
    const filter = /^where-object\s+(\w+)\s+-(eq|ne)\s+["']?([^"']*)["']?\s*$/i.exec(stage);
    if (filter && !where && !pipe) where = { column: filter[1], equal: filter[2].toLowerCase() === "eq", value: filter[3] };
    else if (/^(select-object|select|format-table|ft|format-list|fl)\b/i.test(stage) && !pipe) pipe = stage;
    else return fail("This simulation supports only Where-Object (one -eq or -ne test), Select-Object, Format-Table and Format-List after a cluster cmdlet.");
  }
  const show = (rows: Row[], columns: string[], asList = false) => {
    const kept = where ? rows.filter((row) => (eq(row[Object.keys(row).find((key) => eq(key, where!.column)) ?? ""] ?? "", where!.value) ? where!.equal : !where!.equal)) : rows;
    return render(kept, columns, pipe, asList);
  };

  const live = cs.cluster;
  const noCluster = () => fail("The cluster does not exist yet. Create it with New-Cluster after validation passes.");
  const next = structuredClone(state);
  const nlive = next.cluster!.cluster;
  const peerName = cs.peer.name;
  const nodeNames = [LOCAL, peerName];

  const groupRow = (group: NonNullable<typeof live>["groups"][number]): Row => ({ Name: group.name, OwnerNode: group.owner, State: group.state });
  const nodeRow = (node: NonNullable<typeof live>["nodes"][number], index: number): Row => ({ Name: node.name, ID: String(index + 1), State: node.state, NodeWeight: "1", DynamicWeight: node.state === "Down" ? "0" : "1", DrainStatus: node.drained ? "Completed" : "NotInitiated" });
  const quorumResource = (type: string) => (type === "NodeAndFileShareMajority" ? "File Share Witness" : type === "NodeAndDiskMajority" ? "Cluster Disk" : "");

  switch (command) {
    case "test-cluster": {
      const nodes = many(["node"], 0);
      if (nodes.length === 0 && !live) return missing("Node");
      const wanted = nodes.length ? nodes : live!.nodes.map((node) => node.name);
      for (const name of wanted) if (!nodeNames.some((known) => eq(known, name))) return fail(`The node '${name}' could not be contacted. Check the name and that the computer is on the network.`);
      const missingFeature = wanted.find((name) => eq(name, peerName) && !cs.peer.featureInstalled);
      if (missingFeature) {
        const failed = structuredClone(state);
        failed.cluster!.validation = { passed: false };
        return { state: failed, lines: [`WARNING: Validate Inventory: the Failover Clustering feature is not installed on node ${missingFeature}.`, `${label} : Validation failed on ${missingFeature}. Install Failover-Clustering on every node and run Test-Cluster again.`] };
      }
      const both = nodeNames.every((name) => wanted.some((item) => eq(item, name)));
      const done = structuredClone(state);
      done.cluster!.validation = { passed: both };
      const stamp = now.slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
      const ignore = one(["ignore"]);
      const lines = [
        `Validating ${wanted.join(", ")}${ignore ? ` (skipping ${ignore} tests)` : ""}...`,
        "Inventory, System Configuration and Network tests completed.",
        ignore && /storage/i.test(ignore) ? "Storage tests skipped." : "Storage tests completed: both nodes see the same two shared disks.",
        "",
        `Report file location: C:\\Windows\\Cluster\\Reports\\Validation Report ${stamp}.htm`,
      ];
      if (!both) lines.splice(3, 0, "WARNING: Only one node was tested. A cluster needs both HQ-FS01 and HQ-FS02 validated together.");
      return { state: done, lines };
    }

    case "new-cluster": {
      if (live) return fail(`This computer is already a member of the cluster '${live.name}'.`);
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      const nodes = many(["node"]);
      if (nodes.length === 0) return missing("Node");
      for (const node of nodes) if (!nodeNames.some((known) => eq(known, node))) return fail(`The node '${node}' could not be contacted. Check the name and that the computer is on the network.`);
      if (nodes.some((node) => eq(node, peerName)) && !cs.peer.featureInstalled) return fail(`The Failover Clustering feature is not installed on node '${peerName}'. Install it on every node first.`);
      const address = one(["staticaddress"]);
      if (!address) return fail("No valid IP address was found for the cluster. The networks use static addresses, so give -StaticAddress.");
      if (!isIpv4(address) || !address.startsWith(CLIENT_SUBNET)) return fail(`The address '${address}' is not on a cluster network. Use a free address in 192.168.10.0/24.`);
      if (TAKEN.has(address) || address === "192.168.10.51") return fail(`The address '${address}' is already in use on the network. Choose a free address.`);
      const created = structuredClone(state);
      created.cluster!.cluster = {
        name: name.toUpperCase(),
        address,
        validatedFirst: Boolean(cs.validation?.passed),
        nodes: nodes.map((node) => ({ name: nodeNames.find((known) => eq(known, node))!, state: "Up" as const, drained: false })),
        quorum: { type: "NodeMajority", resource: "" },
        networks: [
          { name: "Cluster Network 1", address: "192.168.10.0", role: 3 },
          { name: "Cluster Network 2", address: "192.168.20.0", role: 3 },
        ],
        disks: [],
        groups: [],
        moves: [],
        resumed: 0,
        clientChecks: [],
      };
      return { state: created, lines: ["", "Name", "----", name.toUpperCase(), ""] };
    }

    case "get-cluster":
      if (!live) return noCluster();
      return { state, lines: show([{ Name: live.name }], ["Name"]) };

    case "get-clusternode":
      if (!live) return noCluster();
      return { state, lines: show(live.nodes.map(nodeRow), ["Name", "ID", "State"]) };

    case "get-clusterquorum":
      if (!live) return noCluster();
      return { state, lines: show([{ Cluster: live.name, QuorumResource: live.quorum.type === "NodeAndDiskMajority" ? live.quorum.resource : quorumResource(live.quorum.type), QuorumType: live.quorum.type }], ["Cluster", "QuorumResource", "QuorumType"]) };

    case "set-clusterquorum": {
      if (!nlive || !live) return noCluster();
      const share = one(["filesharewitness"]);
      const disk = one(["diskwitness"]);
      if (share !== undefined) {
        if (!/^\\\\[^\\]+\\[^\\]+/.test(share)) return fail(`Cannot validate argument on parameter 'FileShareWitness'. '${share}' is not a UNC path such as \\\\server\\share.`);
        const server = share.split("\\")[2];
        if (!nodeNames.some((known) => eq(known, server)) && !cs.witnessShares.some((known) => eq(known, share))) return fail(`The network path was not found: ${share}. The share must exist on a server the cluster can reach.`);
        if (nodeNames.some((known) => eq(known, server)) && !cs.witnessShares.some((known) => eq(known, share))) return fail(`Access is denied: ${share}. The share does not exist on ${server}; create it first.`);
        nlive.quorum = { type: "NodeAndFileShareMajority", resource: share };
        const onNode = nodeNames.some((known) => eq(known, server));
        return { state: next, lines: [...(onNode ? [`WARNING: ${server} is a cluster node. A witness on a node is lost when that node is down; use a server outside the cluster.`] : []), ...show([{ Cluster: nlive.name, QuorumResource: "File Share Witness", QuorumType: nlive.quorum.type }], ["Cluster", "QuorumResource", "QuorumType"])] };
      }
      if (disk !== undefined) {
        const found = live.disks.find((item) => eq(item.name, disk));
        if (!found) return fail(`Cluster disk '${disk}' was not found. Add the disk to the cluster first.`);
        if (found.csv || found.group !== "Available Storage") return fail(`The disk '${found.name}' is in use by '${found.group}' and cannot be the witness. Use a small disk that has no role.`);
        nlive.quorum = { type: "NodeAndDiskMajority", resource: found.name };
        return { state: next, lines: show([{ Cluster: nlive.name, QuorumResource: found.name, QuorumType: nlive.quorum.type }], ["Cluster", "QuorumResource", "QuorumType"]) };
      }
      if (hasSwitch(parsed, ["nodemajority"])) {
        nlive.quorum = { type: "NodeMajority", resource: "" };
        return { state: next, lines: show([{ Cluster: nlive.name, QuorumResource: "", QuorumType: "NodeMajority" }], ["Cluster", "QuorumResource", "QuorumType"]) };
      }
      if (hasSwitch(parsed, ["cloudwitness"]) || parsed.named.cloudwitness) return fail("A cloud witness needs a storage account name and access key from Azure (-AccountName and -AccessKey). This office has no Azure storage account, and the servers can reach the file share on HQ-DC01.");
      return fail("Specify a witness: -FileShareWitness, -DiskWitness, -CloudWitness or -NodeMajority.");
    }

    case "get-clusternetwork":
      if (!live) return noCluster();
      {
        const name = one(["name"], 0);
        const rows = live.networks.filter((net) => !name || eq(net.name, name)).map((net, index) => ({ Name: net.name, State: "Up", Metric: String(1000 + index * 100), Role: ROLE_NAME[net.role], Address: net.address, AddressMask: "255.255.255.0" }));
        if (name && rows.length === 0) return fail(`Cluster network '${name}' was not found.`);
        return { state, lines: show(rows, ["Name", "State", "Metric", "Role"]) };
      }

    case "get-clusteravailabledisk":
      if (!live) return noCluster();
      return { state, lines: show(cs.availableDisks.map((disk, index) => ({ Name: disk, Number: String(index + 1), Size: DISK_SIZES[disk] ?? "0", PartitionStyle: "GPT" })), ["Name", "Number", "Size"]) };

    case "add-clusterdisk":
      if (!nlive) return noCluster();
      return fail("Add-ClusterDisk takes the disks from the pipeline: Get-ClusterAvailableDisk | Add-ClusterDisk");

    case "add-clustersharedvolume": {
      if (!nlive || !live) return noCluster();
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      const disk = nlive.disks.find((item) => eq(item.name, name));
      if (!disk) return fail(`Cluster disk '${name}' was not found. Add the disk to the cluster first.`);
      if (disk.group !== "Available Storage") return fail(`The disk '${disk.name}' is in use by the role '${disk.group}'. Only a disk with no role can become a Cluster Shared Volume.`);
      disk.csv = true;
      disk.group = "Cluster Shared Volume";
      return { state: next, lines: show([{ Name: disk.name, Node: disk.owner, State: "Online" }], ["Name", "Node", "State"]) };
    }

    case "add-clusterfileserverrole": {
      if (!nlive || !live) return noCluster();
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      const storage = one(["storage"]);
      if (!storage) return missing("Storage");
      const address = one(["staticaddress"]);
      if (!address) return fail("No valid IP address was found for the role. Give -StaticAddress on the client network.");
      if (!isIpv4(address) || !address.startsWith(CLIENT_SUBNET)) return fail(`The address '${address}' is not on the client network. Use a free address in 192.168.10.0/24.`);
      if (TAKEN.has(address) || address === live.address || live.groups.some((group) => group.address === address)) return fail(`The address '${address}' is already in use on the network. Choose a free address.`);
      if (live.groups.some((group) => eq(group.name, name))) return fail(`A clustered role named '${name}' already exists.`);
      const disk = nlive.disks.find((item) => eq(item.name, storage));
      if (!disk) return fail(`Cluster disk '${storage}' was not found. Add the disk to the cluster first (Get-ClusterAvailableDisk | Add-ClusterDisk).`);
      if (disk.csv) return fail(`The disk '${disk.name}' is a Cluster Shared Volume. A classic clustered file server needs a disk owned by one node at a time, so use a disk that is not a CSV.`);
      if (disk.group !== "Available Storage") return fail(`The disk '${disk.name}' is already in use by the clustered role '${disk.group}'.`);
      if (nlive.quorum.type === "NodeAndDiskMajority" && eq(nlive.quorum.resource, disk.name)) return fail(`The disk '${disk.name}' is the disk witness and cannot hold a role.`);
      disk.group = name.toUpperCase();
      nlive.groups.push({ name: name.toUpperCase(), owner: disk.owner, preferred: disk.owner, state: "Online", address, disk: disk.name });
      return { state: next, lines: show([{ Name: name.toUpperCase(), OwnerNode: disk.owner, State: "Online" }], ["Name", "OwnerNode", "State"]) };
    }

    case "get-clustergroup": {
      if (!live) return noCluster();
      const name = one(["name"], 0);
      const rows = [{ Name: "Cluster Group", OwnerNode: live.nodes.find((node) => node.state !== "Down")?.name ?? LOCAL, State: "Online" }, ...live.groups.map(groupRow)].filter((row) => !name || eq(row.Name, name));
      if (name && rows.length === 0) return fail(`The group or resource '${name}' was not found.`);
      return { state, lines: show(rows, ["Name", "OwnerNode", "State"]) };
    }

    case "get-clusterresource": {
      if (!live) return noCluster();
      const rows: Row[] = [
        { Name: "Cluster IP Address", State: "Online", OwnerGroup: "Cluster Group", ResourceType: "IP Address" },
        { Name: "Cluster Name", State: "Online", OwnerGroup: "Cluster Group", ResourceType: "Network Name" },
      ];
      if (live.quorum.type === "NodeAndFileShareMajority") rows.push({ Name: "File Share Witness", State: "Online", OwnerGroup: "Cluster Group", ResourceType: "File Share Witness" });
      for (const disk of live.disks) {
        const group = live.groups.find((item) => eq(item.name, disk.group));
        rows.push({ Name: disk.name, State: group ? group.state : "Online", OwnerGroup: disk.group, ResourceType: "Physical Disk" });
      }
      for (const group of live.groups) {
        rows.push({ Name: `IP Address ${group.address}`, State: group.state, OwnerGroup: group.name, ResourceType: "IP Address" });
        rows.push({ Name: group.name, State: group.state, OwnerGroup: group.name, ResourceType: "Network Name" });
        rows.push({ Name: `File Server (\\\\${group.name})`, State: group.state, OwnerGroup: group.name, ResourceType: "File Server" });
      }
      return { state, lines: show(rows, ["Name", "State", "OwnerGroup", "ResourceType"]) };
    }

    case "move-clustergroup": {
      if (!nlive || !live) return noCluster();
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      const group = nlive.groups.find((item) => eq(item.name, name));
      if (!group) return fail(`The group or resource '${name}' was not found.`);
      const wanted = one(["node"], 1);
      const target = wanted ? live.nodes.find((node) => eq(node.name, wanted)) : live.nodes.find((node) => node.state === "Up" && !eq(node.name, group.owner));
      if (!target) return fail(wanted ? `The cluster node '${wanted}' was not found in this cluster.` : "No other node is available to take the role.");
      if (target.state !== "Up") return fail(`The cluster node '${target.name}' is ${target.state.toLowerCase()} and cannot take a role. Resume it first.`);
      if (eq(target.name, group.owner)) return fail(`The role '${group.name}' is already online on '${target.name}'.`);
      group.owner = target.name;
      nlive.moves.push({ group: group.name, to: target.name, kind: "Move" });
      for (const disk of nlive.disks) if (eq(disk.group, group.name)) disk.owner = target.name;
      return { state: next, lines: show([groupRow(group)], ["Name", "OwnerNode", "State"]) };
    }

    case "suspend-clusternode": {
      if (!nlive || !live) return noCluster();
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      const node = nlive.nodes.find((item) => eq(item.name, name));
      if (!node) return fail(`The cluster node '${name}' was not found in this cluster.`);
      if (node.state === "Paused") return fail(`The cluster node '${node.name}' is already paused.`);
      const drain = hasSwitch(parsed, ["drain"]) || isTrueValue(one(["drain"]));
      if (drain) {
        const owned = nlive.groups.filter((group) => eq(group.owner, node.name));
        const other = nlive.nodes.find((item) => item.state === "Up" && !eq(item.name, node.name));
        if (owned.length && !other) return fail(`The node '${node.name}' cannot be drained: no other node is Up to take its roles.`);
        for (const group of owned) {
          group.owner = other!.name;
          nlive.moves.push({ group: group.name, to: other!.name, kind: "Drain" });
          for (const disk of nlive.disks) if (eq(disk.group, group.name)) disk.owner = other!.name;
        }
      }
      node.state = "Paused";
      node.drained = drain;
      return { state: next, lines: show([nodeRow(node, nlive.nodes.indexOf(node))], ["Name", "State", "DrainStatus"]) };
    }

    case "resume-clusternode": {
      if (!nlive || !live) return noCluster();
      const name = one(["name"], 0);
      if (!name) return missing("Name");
      const node = nlive.nodes.find((item) => eq(item.name, name));
      if (!node) return fail(`The cluster node '${name}' was not found in this cluster.`);
      if (node.state !== "Paused") return fail(`The cluster node '${node.name}' is not paused.`);
      node.state = "Up";
      node.drained = false;
      nlive.resumed += 1;
      const failback = one(["failback"]);
      if (failback && !/^(immediate|nofailback|policy)$/i.test(failback)) return fail(`Cannot validate argument on parameter 'Failback'. The argument "${failback}" does not belong to the set "Immediate,NoFailback,Policy".`);
      if (failback && /^immediate$/i.test(failback)) {
        for (const group of nlive.groups) {
          if (eq(group.preferred, node.name) && !eq(group.owner, node.name)) {
            group.owner = node.name;
            nlive.moves.push({ group: group.name, to: node.name, kind: "Failback" });
            for (const disk of nlive.disks) if (eq(disk.group, group.name)) disk.owner = node.name;
          }
        }
      }
      return { state: next, lines: show([nodeRow(node, nlive.nodes.indexOf(node))], ["Name", "State", "DrainStatus"]) };
    }

    case "get-clusterlog": {
      if (!live) return noCluster();
      const destination = one(["destination"]) ?? "C:\\Windows\\Cluster\\Reports";
      return { state, lines: ["", "Name                    Length", "----                    ------", `${LOCAL}_cluster.log          52431`, "", `(written to ${destination})`] };
    }

    default:
      return null;
  }
}

function isTrueValue(value: string | undefined) {
  return /^\$?true$|^1$/i.test(value ?? "");
}
