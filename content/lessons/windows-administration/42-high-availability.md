# Module 42: High Availability

Module 41 covered shared storage. This module uses it to keep a service running when a server fails or needs patching. **High availability (HA)** means a service stays reachable even when one server is down. In Windows Server the main tool is a **failover cluster**: several servers (**nodes**) that work together so another node takes over a service when its node stops. You will build a cluster, protect it with quorum, set up its networks and storage, learn where load balancing fits, and prove failover works.

## Lesson 1: Failover clustering

A failover cluster is a group of servers that share the job of running **clustered roles**, such as a file server, a SQL Server instance or a virtual machine. Each role runs on one node at a time. If that node fails, the cluster restarts the role on another node, usually within seconds to a minute or so. Clients reconnect to the same name and address and carry on.

### Key ideas
- A node is a server that is a cluster member. Most clusters have two to sixteen nodes. All nodes should run the same Windows Server version and be as alike as you can make them.
- A **clustered role** is a service the cluster keeps running. It owns a **client access point**: a network name and IP address that moves with it, so clients never need to know which node is active.
- **Failover** moves a role to another node. It can be **planned** (you drain a node before patching) or **unplanned** (the node crashed).
- **Cluster validation** tests the servers, network and storage before you build. Run it first. Microsoft only supports a cluster whose validation report has no failures.
- The feature is called **Failover Clustering**. Install it on every node. Nodes must be in the same Active Directory domain (Windows Server also supports workgroup clusters, but they are limited).
- Failover clustering keeps a service available. It does not protect data from deletion or corruption, and it does not replace backup.

### In practice
- Install the feature and the management tools on each node:

```powershell
Install-WindowsFeature -Name Failover-Clustering -IncludeManagementTools
```

- Validate the nodes before creating the cluster:

```powershell
Test-Cluster -Node HQ-FS01, HQ-FS02
```

- Create the cluster with a name and a static address:

```powershell
New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 192.168.10.50
```

- Check the cluster and its nodes:

```powershell
Get-Cluster
Get-ClusterNode
```

Read the validation report in the warning and error sections first. A warning is acceptable if you understand it. A failure is not.

### Common mistakes
- Skipping validation, then finding a problem only when a node fails.
- Building nodes with different patch levels, drivers or hardware.
- Using a dynamic address for the cluster, or one already in use.
- Thinking a cluster is a backup. A deleted file is deleted on every node.

### Key terms
- **Node**: a server in the cluster.
- **Clustered role**: a service the cluster keeps running.
- **Client access point**: the name and IP address clients use for a role.
- **Failover**: moving a role to another node.
- **Cluster validation**: the test that checks nodes, network and storage.

## Lesson 2: Quorum

A cluster must never split into two halves that each think they are in charge, because both could write to the same data. **Quorum** is the rule that prevents it: the cluster only runs while more than half of its **votes** can talk to each other. The group with the majority keeps running. The rest stops.

{{visual:cluster-quorum-witness}}

### Key ideas
- Each node has one vote. With three nodes, the cluster survives one failure, because two of three is a majority. With two nodes, losing one leaves one of two, which is not a majority, so a two-node cluster needs a third vote.
- A **witness** supplies that extra vote. Common types are a **file share witness** (a small share on another server), a **disk witness** (a small shared disk) and a **cloud witness** (a blob in an Azure storage account). A cloud witness suits clusters with no third site.
- Keep the total number of votes odd. Add a witness to a cluster with an even number of nodes.
- **Dynamic quorum** is on by default. The cluster adjusts votes as nodes leave, so it can survive more than a simple majority count suggests, down to the last node in some cases.
- The witness must not be on the cluster itself. A file share witness on a cluster node defeats its purpose.
- If quorum is lost, the cluster stops its roles to protect data. You can force a start with `-ForceQuorum` only when you are sure the other side is really down.

### In practice
- See the current quorum setup:

```powershell
Get-ClusterQuorum
```

- Set a file share witness for the two-node cluster:

```powershell
Set-ClusterQuorum -FileShareWitness \\HQ-DC01\ClusterWitness
```

- Use a cloud witness instead (the storage account name and key come from Azure):

```powershell
Set-ClusterQuorum -CloudWitness -AccountName "<storage-account>" -AccessKey "<key>"
```

- Check which nodes hold a vote:

```powershell
Get-ClusterNode | Select-Object Name, State, NodeWeight, DynamicWeight
```

### Common mistakes
- Building a two-node cluster with no witness, so one failure takes the whole cluster down.
- Putting the witness share on one of the cluster nodes.
- Using an even number of votes with no witness.
- Forcing quorum while the other nodes are still running, which can corrupt data.

### Key terms
- **Quorum**: the majority rule that decides whether the cluster may run.
- **Vote**: what a node or witness contributes to the majority.
- **Witness**: an extra vote from a share, a disk or the cloud.
- **Dynamic quorum**: automatic adjustment of votes as nodes change.
- **Split brain**: two parts of a cluster both acting as the active one.

## Lesson 3: Cluster networks and storage

Cluster nodes talk to each other, to clients and to storage. A failure in any of those paths can look like a node failure, so the design matters.

### Key ideas
- Nodes need at least two network paths so one failed switch or cable does not look like a dead node. The cluster uses them for **heartbeats**, small messages that say "I am alive". Missed heartbeats make the cluster declare a node failed.
- Each cluster network has a role: **client and cluster**, **cluster only** (heartbeat and internal traffic) or **none** (for example a storage network the cluster should leave alone).
- A clustered file or database role needs storage every node can reach. Options are shared disks over **iSCSI**, Fibre Channel or shared SAS, and **Storage Spaces Direct**, which pools the nodes' local disks.
- A **Cluster Shared Volume (CSV)** lets all nodes read and write one NTFS or ReFS volume at the same time. Hyper-V VMs and Scale-Out File Servers use them. A classic clustered file server uses a disk owned by one node at a time.
- Storage must be formatted and visible to all nodes before you add it to the cluster. Use the same multipath settings on every node.
- A role depends on its resources. The disk comes online first, then the IP address, then the network name, then the file server. If a dependency fails, the role does not start.

### In practice
- List cluster networks and their roles:

```powershell
Get-ClusterNetwork | Select-Object Name, Role, Address
```

- Show the disks available to add to the cluster:

```powershell
Get-ClusterAvailableDisk
```

- Add them, then make one a Cluster Shared Volume if the workload needs it:

```powershell
Get-ClusterAvailableDisk | Add-ClusterDisk
Add-ClusterSharedVolume -Name "Cluster Disk 1"
```

- Create the clustered file server role on a disk:

```powershell
Add-ClusterFileServerRole -Name FS-CL -Storage "Cluster Disk 2" -StaticAddress 192.168.10.51
```

- Check the resources and their state:

```powershell
Get-ClusterResource
```

### Common mistakes
- Putting heartbeat and storage traffic on one overloaded network.
- Giving nodes different views of the storage.
- Adding a disk to the cluster before it is online and formatted on one node.
- Forgetting that a plain clustered disk is owned by one node at a time.

### Key terms
- **Heartbeat**: a regular message that tells the cluster a node is alive.
- **Cluster Shared Volume (CSV)**: a volume all nodes can use at once.
- **iSCSI**: storage presented to servers over an IP network.
- **Storage Spaces Direct**: pooled local disks that act as shared storage.
- **Resource dependency**: a resource that must be online before another starts.

## Lesson 4: Load balancing

Failover keeps one copy of a service running. **Load balancing** spreads requests over several servers that all run the service at once, which gives both capacity and availability. It suits services that keep no state on the server, such as web front ends. A cluster suits services with data on one server, such as a file share.

### Key ideas
- A **load balancer** shares incoming connections between servers and stops sending traffic to a server that fails its health check. Clients see one name or address.
- **Network Load Balancing (NLB)** is a Windows Server feature that spreads traffic across nodes with no extra hardware. Microsoft now lists it as deprecated, so new designs usually use a hardware or virtual appliance, a reverse proxy, or a cloud service such as Azure Load Balancer.
- **DNS round robin** returns several addresses for one name in turn. It is simple, but it has no health checks, so clients can still be sent to a dead server.
- A **Layer 4** balancer works with addresses and ports. A **Layer 7** balancer reads the request itself, for example the URL, and can route by it.
- Stateful applications need **affinity** (sticky sessions) so one user stays on one server, or a shared session store so any server can answer.
- Plan capacity so the remaining servers can carry the load when one fails (**N+1**).

### In practice
- Install and look at NLB in a lab:

```powershell
Install-WindowsFeature -Name NLB -IncludeManagementTools
Get-NlbCluster
```

- See what DNS round robin returns:

```powershell
Resolve-DnsName -Name app.corp.example -Type A
```

- Check that each web server answers its health URL, the way a balancer would:

```powershell
Invoke-WebRequest -Uri http://hq-web01/health -UseBasicParsing
```

### Common mistakes
- Using DNS round robin and expecting it to remove a failed server.
- Load balancing a service whose state lives on one server.
- Sizing for normal load, so one failure overloads the rest.
- Making the load balancer itself a single point of failure.

### Key terms
- **Load balancer**: a device or feature that shares requests across servers.
- **Health check**: a test that decides whether a server may receive traffic.
- **Affinity**: keeping one client on one server.
- **N+1**: enough servers to survive losing one.
- **Single point of failure**: one part whose failure stops the service.

## Lesson 5: Test failover

A cluster you have never failed over is a guess. Testing proves that clients stay connected, that the other node has enough capacity and that the team knows what to do.

### Key ideas
- A **planned failover** moves a role on purpose, for example before patching. Clients see a short pause or none.
- **Draining** a node moves all its roles away and stops new ones arriving. Do this before maintenance, then resume the node.
- An **unplanned failover** is what happens when a node loses power or crashes. Test it in a lab or a maintenance window by turning off a node.
- After a failover, check three things: the role is online on the new node, clients can still reach the name, and nothing logged errors.
- **Cluster-Aware Updating (CAU)** patches nodes one at a time, draining each, so the service stays up during patching.
- Write down the result: what you tested, how long clients waited and what you fixed. Repeat the test after any big change.

### In practice
- Move the role to another node on purpose:

```powershell
Move-ClusterGroup -Name FS-CL -Node HQ-FS02
Get-ClusterGroup -Name FS-CL
```

- Drain a node for patching, then bring it back:

```powershell
Suspend-ClusterNode -Name HQ-FS01 -Drain
Resume-ClusterNode -Name HQ-FS01 -Failback Immediate
```

- Check the client's view of the service from a workstation:

```powershell
Test-Path \\FS-CL\Shared
```

- Read the cluster log for recent events:

```powershell
Get-ClusterLog -Destination C:\Temp -TimeSpan 15
```

### Common mistakes
- Building the cluster and never testing it until the first real outage.
- Testing only planned failover and not a node being powered off.
- Patching all nodes at once and bringing the service down.
- Forgetting to resume a drained node, so the cluster runs with less capacity than planned.

### Key terms
- **Planned failover**: moving a role on purpose.
- **Unplanned failover**: automatic recovery after a failure.
- **Drain**: moving all roles off a node before maintenance.
- **Failback**: moving a role back to its preferred node.
- **Cluster-Aware Updating**: patching cluster nodes one at a time.

## Lesson 6: Cluster troubleshooting and witness choice

A cluster is meant to survive failures, so when one misbehaves the cause is usually in the pieces around it: the network, the storage, the quorum or a resource that will not start. This lesson gives you a routine for finding the fault, and a clear way to choose which witness a cluster should use.

### Key ideas
- Troubleshoot in the same order every time: **nodes**, then **networks**, then **storage**, then **resources and roles**, then **quorum**. Most problems show up in the first two.
- The cluster records its own events. In **Event Viewer**, look under the Failover Clustering log and in the System log. Three events worth knowing: **1135** (a node was removed from active membership, often a network loss), **1069** (a cluster resource failed) and **1177** (the cluster stopped because it lost quorum).
- The **cluster log** is a detailed record of what the cluster service did. You generate it on demand with `Get-ClusterLog`, and you read it around the time of the problem.
- **Test-Cluster** runs the validation tests. Run it after any hardware, driver, network or storage change, and keep the report. Microsoft support expects a passing validation for a supported cluster.
- A node that is "Up" but unhealthy is often a **network** problem: a wrong subnet, a disabled adapter, a firewall rule, or a driver bug that drops packets under load.
- A resource that keeps failing will eventually be **failed** and left offline. Its **failure policy** decides how many restarts are allowed in a period, and where it is then moved. A role flapping between nodes points to a dependency, such as a disk or a name.
- **Choosing a witness** matters most in clusters with an even number of nodes, where one extra vote decides the outcome of a split. The choice depends on what the cluster can reach:
  - **Disk witness**: a small shared disk. Good when all nodes already use shared storage in one site.
  - **File share witness**: a share on a server outside the cluster. Good when there is no shared disk, or in two sites with a third location holding the share.
  - **Cloud witness**: a small blob in an Azure storage account. Good for two-site or stretched clusters with no third site, because the nodes only need to reach Azure on HTTPS (TCP 443).
- Do not put a file share witness on a cluster node or on a clustered role itself. If the cluster is down, so is the witness.
- With **dynamic quorum**, the cluster adjusts votes as nodes leave, so it can survive more failures in a row. It is on by default.

### In practice
- Check the state of nodes, networks and resources:

```powershell
Get-ClusterNode
Get-ClusterNetwork
Get-ClusterResource | Where-Object State -ne "Online"
```

- Generate the cluster log for the last 30 minutes in local time, and write it to a folder:

```powershell
Get-ClusterLog -UseLocalTime -TimeSpan 30 -Destination C:\Temp\ClusterLogs
```

- Run validation without storage tests on a running cluster, to avoid taking disks offline:

```powershell
Test-Cluster -Ignore "Storage"
```

- See the current quorum and change the witness:

```powershell
Get-ClusterQuorum

# Disk witness
Set-ClusterQuorum -DiskWitness "Cluster Disk 3"

# File share witness on a server outside the cluster
Set-ClusterQuorum -FileShareWitness \\hq-fs01\ClusterWitness

# Cloud witness: the account name and access key come from the Azure storage account
Set-ClusterQuorum -CloudWitness -AccountName "harborlinewitness" -AccessKey $key
```

- Find the cause of a failed role by reading its events first, then check the resource dependency report in Failover Cluster Manager. Fix the cause (a missing disk, a name resource that cannot register in DNS) and then bring the role online.
- Write down what you found in the ticket, and rerun `Test-Cluster` when the fix touched hardware or networking.

### Common mistakes
- Restarting nodes before reading the events and the cluster log, and so losing the evidence.
- Putting the file share witness on one of the cluster's own nodes.
- Running the storage validation tests on a production cluster in working hours.
- Using a cloud witness from a datacentre that cannot reach Azure over the internet.
- Ignoring a repeating event 1135 on a node because the node always comes back on its own.

### Key terms
- **Witness**: an extra vote, such as a disk, a share or a cloud blob, that helps the cluster keep quorum.
- **Cloud witness**: a witness stored in an Azure storage account.
- **Cluster log**: the detailed log of the cluster service, produced with `Get-ClusterLog`.
- **Validation (Test-Cluster)**: the built-in tests of a cluster's configuration.
- **Failure policy**: the rules that decide how a failing resource is restarted or moved.
