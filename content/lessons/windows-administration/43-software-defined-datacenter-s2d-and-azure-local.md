# Module 43: Software-Defined Datacenter: S2D and Azure Local

Module 41 used a SAN or NAS for shared storage, and module 42 used a cluster to keep roles running. A **software-defined datacenter** removes the separate storage array: ordinary servers with their own local drives pool that storage in software, and the same servers run the workloads. This module covers **Storage Spaces Direct (S2D)**, the volume technology that sits on top of it, replicating storage between sites, Microsoft's **Azure Local** platform, and how to patch such a cluster without downtime.

## Lesson 1: Storage Spaces Direct architecture and resiliency

**Storage Spaces Direct** turns the local drives in a group of cluster nodes into one shared pool. Volumes are carved from the pool and their data is copied across nodes, so the loss of a drive or a whole server does not lose data. There is no SAN to buy.

### Key ideas
- S2D is a feature of **Windows Server Datacenter edition** (Standard edition does not include it). It runs on a failover cluster of 2 to 16 nodes (module 42).
- Each node contributes its **local drives**: NVMe, SSD and HDD. S2D uses the fastest drives as a **cache** for slower capacity drives automatically, and you do not configure the binding by hand.
- Nodes talk to each other over the network using **SMB 3**, so the network is part of the storage system. Use fast links (at least 10 Gbps) and **RDMA**-capable adapters for good performance, with **SMB Multichannel** spreading traffic over several links.
- **Hyperconverged** means the same cluster runs both storage and virtual machines. **Converged** (or disaggregated) means one cluster provides storage and a separate one runs the workloads.
- **Resiliency** decides how many copies of data exist:
  - **Two-way mirror**: two copies, survives one failure, about 50 percent usable capacity. Needs 2 or more nodes.
  - **Three-way mirror**: three copies, survives two simultaneous failures, about 33 percent usable. Needs 3 or more nodes.
  - **Parity**: data and parity information, more space-efficient but slower for writes. Needs 4 nodes for dual parity.
  - **Mirror-accelerated parity** combines a mirror tier for hot data with a parity tier for cold data.
  - **Nested resiliency** lets a **two-node** cluster survive two failures at once (for example, a drive in one node while the other node is down), at the cost of more space.
- The cluster still needs **quorum**. A two-node cluster needs a witness, such as a file share or a cloud witness, or it stops when one node fails.

### In practice
- Check that the drives are eligible. They must be empty and visible to the OS, with no partitions:

```powershell
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size, CanPool
```

- After the cluster passes validation, enable S2D (this builds the pool and the cache):

```powershell
Enable-ClusterStorageSpacesDirect
```

- Create a mirrored volume from the pool, ready for use by the cluster (adapt the name and size):

```powershell
New-Volume -FriendlyName "Vol1" -FileSystem CSVFS_ReFS -StoragePoolFriendlyName "S2D*" -Size 1TB
```

- Check the health of the pool and its drives:

```powershell
Get-StoragePool -IsPrimordial $false
Get-VirtualDisk
Get-PhysicalDisk
```

- Check whether the cluster has quorum and which witness it uses. When the Cluster service has stopped, these cmdlets report that the service is not running:

```powershell
Get-ClusterNode
Get-ClusterQuorum
```

- Bring back a cluster that lost quorum. Once the network is healthy, start the nodes. Use `-FixQuorum` on one node only when the other node really is gone, because it forces the cluster up without a majority:

```powershell
Start-ClusterNode -Name HQ-HV01
Start-ClusterNode -Name HQ-HV02
```

- After a restart, the storage repairs its mirror copies in the background. Wait for it to finish before taking another node out of service:

```powershell
Get-StorageJob
Get-VirtualDisk
```

- Give a two-node cluster a cloud witness:

```powershell
Set-ClusterQuorum -CloudWitness -AccountName "<storage account>" -AccessKey "<key>"
```

### Common mistakes
- Using Standard edition and finding that S2D is not available.
- Using drives behind a RAID controller. S2D needs direct access to the drives, in pass-through (HBA) mode.
- Putting storage traffic on a slow or shared network.
- Choosing a resiliency level the node count cannot support.
- Forgetting the witness on a two-node cluster.
- Treating S2D as a backup. It protects against hardware failure, not against deletion or ransomware.

### Key terms
- **Storage Spaces Direct (S2D)**: software that pools local drives across cluster nodes into shared storage.
- **Storage pool**: the combined capacity of the drives.
- **Resiliency**: how data is copied or protected so it survives failures.
- **Hyperconverged**: storage and compute run on the same cluster.
- **RDMA**: a network feature that moves data between servers with very low CPU use.

## Lesson 2: Cluster Shared Volumes and ReFS

A volume in a cluster has to be usable by several nodes at once, because virtual machines can run, and restart, on any of them. **Cluster Shared Volumes (CSV)** make this possible, and **ReFS** is the file system S2D prefers for them.

### Key ideas
- A **Cluster Shared Volume** is a volume that every node can read and write at the same time. Without CSV, only one node owns a disk at a time, and a role moving to another node has to wait for the disk to move too.
- Every node sees the volume under the same path: `C:\ClusterStorage\Volume1`, `Volume2` and so on. Virtual machine files on it can be started on any node.
- One node is the **coordinator** (owner) of each CSV and handles metadata changes. Other nodes read and write data directly when they can. If a node cannot reach the storage directly, its I/O goes over the network through the coordinator, which is called **redirected I/O** and is slower. Redirected I/O is a sign something is wrong or that maintenance is underway.
- The CSV file system layer appears as **CSVFS**. Underneath it is NTFS or ReFS.
- **ReFS (Resilient File System)** is designed for large volumes and virtual machines:
  - **Checksums** on metadata and, optionally, data (integrity streams), so corruption is detected. On a mirrored or parity volume, S2D uses a good copy to repair it.
  - **Block cloning** and **sparse VDL**, which make operations on virtual hard disk files such as creating fixed disks and merging checkpoints much faster.
  - It does not need a long `chkdsk`: it repairs online.
- Microsoft recommends **ReFS** for S2D volumes holding virtual machines. NTFS remains common for general purposes and for features ReFS does not support, so check the current feature comparison before choosing.

### In practice
- List the CSVs and see which node owns each:

```powershell
Get-ClusterSharedVolume
```

- Turn an available cluster disk into a CSV:

```powershell
Add-ClusterSharedVolume -Name "Cluster Disk 2"
```

- Check whether a CSV is running in direct or redirected mode:

```powershell
Get-ClusterSharedVolumeState
```

- Move ownership of a CSV to another node, for example before maintenance:

```powershell
Move-ClusterSharedVolume -Name "Cluster Disk 2" -Node HQ-HV02
```

- Look in `C:\ClusterStorage` on any node: the same folders are there.

### Common mistakes
- Putting files on `C:\ClusterStorage` that the cluster does not manage, such as a backup agent's cache.
- Ignoring redirected I/O, then blaming the network when VM performance drops.
- Formatting S2D volumes as NTFS by habit, losing the self-healing benefits of ReFS.
- Running antivirus on CSV paths without the exclusions the vendor documents.
- Making one huge volume, so a single node coordinates all the metadata.

### Key terms
- **Cluster Shared Volume (CSV)**: a volume accessed by all cluster nodes at once.
- **CSVFS**: the layer that lets multiple nodes use the file system underneath.
- **Coordinator node**: the node that owns a CSV and handles its metadata.
- **Redirected I/O**: I/O routed over the network through the coordinator node instead of directly to storage.
- **ReFS**: Resilient File System, with checksums, online repair and fast virtual disk operations.

## Lesson 3: Storage Replica and stretch clusters

S2D keeps data safe inside one site. If the whole site is lost, in a fire or a power failure, the data goes with it. **Storage Replica** copies volumes to another server, cluster or site at the block level, so a second site holds a current copy.

### Key ideas
- **Storage Replica** replicates a volume at the **block level**, below the file system. It does not care which files are on it. It works between two servers, between two clusters, or inside a **stretch cluster**.
- **Synchronous replication** writes to both sites before telling the application the write is done. There is no data loss if the first site fails, but the writes wait for the second site, so the sites must be close and well connected (a round trip of 5 milliseconds or less is the usual guideline).
- **Asynchronous replication** confirms the write first and sends it to the second site afterwards. It works over longer distances but can lose the most recent writes in a failure.
- The destination volume is **not available for use** while replication runs. It is only mounted after a failover.
- A **stretch cluster** is one failover cluster with nodes in two sites. Storage Replica keeps each site's volume in step, and if one site goes down the cluster restarts the roles at the other. This gives automatic failover. Server-to-server and cluster-to-cluster replication usually need a manual or scripted failover.
- Each replicated volume needs a separate **log volume** on fast storage.
- Storage Replica is included in Datacenter edition. Standard edition supports it with limits (one partnership, and a size limit on the volume), so check the current limits on Microsoft Learn.
- Replication is not a backup. Deleted files and ransomware replicate too.

### In practice
- Test the design before you build it. This measures the network and the expected performance:

```powershell
Test-SRTopology -SourceComputerName HQ-FS01 -SourceVolumeName D: -SourceLogVolumeName E: `
  -DestinationComputerName DR-FS01 -DestinationVolumeName D: -DestinationLogVolumeName E: `
  -DurationInMinutes 10 -ResultPath C:\Temp
```

- Create a partnership (synchronous is the default; use `-ReplicationMode Asynchronous` for long distances):

```powershell
New-SRPartnership -SourceComputerName HQ-FS01 -SourceRGName rg01 `
  -SourceVolumeName D: -SourceLogVolumeName E: `
  -DestinationComputerName DR-FS01 -DestinationRGName rg02 `
  -DestinationVolumeName D: -DestinationLogVolumeName E:
```

- Check replication status:

```powershell
Get-SRGroup
Get-SRPartnership
```

- To fail over manually, switch the direction of replication:

```powershell
Set-SRPartnership -NewSourceComputerName DR-FS01 -SourceRGName rg02 -DestinationComputerName HQ-FS01 -DestinationRGName rg01
```

### Common mistakes
- Choosing synchronous replication over a link with too much latency, so applications slow down.
- Putting the log on slow disks.
- Expecting to open the destination volume while replication is running.
- Calling replication a backup.
- Not testing the failover. The first attempt should not be during a real disaster.
- Forgetting that clients need to find the new site: DNS, names and firewall rules need planning.

### Key terms
- **Storage Replica**: block-level replication of volumes between servers, clusters or sites.
- **Synchronous / asynchronous replication**: waiting for the second copy before confirming a write, or not.
- **Stretch cluster**: a cluster whose nodes sit in two sites, with replicated storage.
- **Log volume**: the volume that records writes in transit for replication.
- **Recovery point objective (RPO)**: how much data you can afford to lose.

## Lesson 4: Azure Local overview

**Azure Local** is Microsoft's platform for running virtual machines and containers on your own hardware, in your own building, while managing it from Azure. It was previously called **Azure Stack HCI**. Under the hood it is the same ideas you just met: a cluster, S2D and CSV.

### Key ideas
- Azure Local is delivered as a **separate operating system** and a **subscription service**, not a Windows Server edition. It is **billed per physical core, per month**, through an Azure subscription.
- It runs on **validated hardware** from Microsoft partners, usually as a pre-built solution or as validated nodes you assemble to a specification.
- The cluster is **registered with Azure** using **Azure Arc**. From the Azure portal you see its health, monitor it, update it and create virtual machines on it.
- It must **connect to Azure periodically** to stay in good standing. If it stays offline too long, some features stop working. Check the current limit in Microsoft's documentation, because it has changed between releases.
- It runs **virtual machines**, Arc-enabled workloads, containers and Azure services such as **Azure Virtual Desktop** and Kubernetes on your own site.
- Reasons to use it: data that must stay on-premises for legal or latency reasons, a branch office or factory with poor internet, or a gradual move towards the cloud while keeping local capacity.
- Reasons not to: for a small company with a few servers, plain Windows Server with Hyper-V is simpler and cheaper. For workloads that can live in the cloud, Azure virtual machines (module 69) avoid owning hardware.
- You still need Windows Server skills: clustering, networking, storage and updates all work much as before, with Azure adding a management layer.
- Features and names change often. Confirm anything you rely on in the current documentation.

### In practice
- Look at the Azure portal's **Azure Local** section to see registered clusters, their status and the last time they synced.
- See the cluster's nodes and the Azure registration status from PowerShell on a node:

```powershell
Get-ClusterNode
Get-AzureStackHCI
```

- Review what you would buy: validated hardware list, the per-core price, and the network (switches, RDMA, VLANs) that the design requires.
- Use the **Windows Admin Center** or the Azure portal for day-to-day management. The Arc connection also allows policies and tags to apply as for any Azure resource.

### Common mistakes
- Treating Azure Local as "Windows Server in the cloud". It runs on your hardware, in your site.
- Buying hardware that is not on the validated list.
- Underestimating the network requirements.
- Forgetting the subscription cost when comparing to licensing Windows Server.
- Letting the cluster go offline from Azure for a long time.

### Key terms
- **Azure Local**: Microsoft's on-premises hybrid platform for running workloads on validated hardware, managed from Azure (formerly Azure Stack HCI).
- **Azure Arc**: the service that connects on-premises machines to Azure management.
- **Validated hardware**: servers and parts Microsoft partners have tested for the platform.
- **Hybrid**: a mix of on-premises and cloud resources managed together.

## Lesson 5: Cluster-Aware Updating

Patching a cluster by hand means draining each node, installing, rebooting, checking and moving on, one node at a time, without letting the cluster lose quorum or storage resilience. **Cluster-Aware Updating (CAU)** automates that sequence.

### Key ideas
- CAU installs updates on each node in turn, keeping the clustered roles available. For each node it: puts the node into **maintenance mode** (pausing it and **draining** its roles to other nodes), installs updates, restarts if needed, brings the node back, and then moves to the next.
- It works on **S2D** clusters too: before moving on, it waits until the storage has finished **resynchronizing**, so the next node is not taken down while data is still being rebuilt.
- **Self-updating mode**: the cluster runs a CAU role on a schedule and patches itself. No separate machine is needed.
- **Remote-updating mode**: another computer (the **orchestrator**) starts the run on demand.
- CAU uses Windows Update or WSUS (module 48) by default, and plug-ins can be used for other update sources.
- **Run profiles** set behavior, such as how many times a node may retry and how long to wait.
- Before the first run, check that the cluster is healthy and passes validation. Updating an unhealthy cluster makes it worse.
- Patching a node reduces redundancy while it is out. On a two-node cluster, the remaining node and the witness are all that stand between you and an outage, so patch at a quiet time.

### In practice
- Check that the cluster is ready for CAU:

```powershell
Test-CauSetup -ClusterName HQ-CL01
```

- Add the self-updating role with a weekly schedule (adjust names and times):

```powershell
Add-CauClusterRole -ClusterName HQ-CL01 -DaysOfWeek Sunday -WeeksOfMonth 2 `
  -MaxFailedNodes 1 -RequireAllNodesOnline -EnableFirewallRules -Force
```

- Run an update on demand from a management computer:

```powershell
Invoke-CauRun -ClusterName HQ-CL01 -MaxFailedNodes 1 -RequireAllNodesOnline -Force
```

- Review the last run and what it installed:

```powershell
Get-CauReport -ClusterName HQ-CL01 -Last -Detailed
```

- To patch one node by hand, drain it first, then resume it:

```powershell
Suspend-ClusterNode -Name HQ-HV01 -Drain
Resume-ClusterNode -Name HQ-HV01 -Failback Immediate
```

### Common mistakes
- Patching by hand and rebooting two nodes of a two-node cluster at the same time.
- Starting an update while the storage is still resyncing or a node is already down.
- Using `-RequireAllNodesOnline` off, so CAU proceeds when the cluster is already weakened.
- Not setting a maintenance window, so a restart lands in business hours.
- Never reading the CAU report.

### Key terms
- **Cluster-Aware Updating (CAU)**: automated, node-by-node patching of a failover cluster.
- **Drain**: move roles off a node before taking it down.
- **Self-updating / remote-updating**: the cluster patches itself on a schedule, or an orchestrator starts the run.
- **Orchestrator**: the computer that coordinates a CAU run in remote-updating mode.
- **Resync**: the repair of storage copies after a node returns.
