# Module 43: Software-Defined Datacenter: S2D and Azure Local

Module 41 used a SAN or NAS for shared storage, and module 42 used a cluster to keep roles running. A **software-defined datacenter** removes the separate storage array: ordinary servers with their own local drives pool that storage in software, and the same servers run the workloads. This module covers **Storage Spaces Direct (S2D)**, the volume technology that sits on top of it, replicating storage between sites, Microsoft's **Azure Local** platform, and how to patch such a cluster without downtime.

## Lesson 1: Storage Spaces Direct architecture and resiliency

A company needs a pair of Hyper-V servers that keep running virtual machines even when one server dies. The traditional answer, which Module 41 described, is a SAN: a separate storage array that both servers connect to. A SAN works well but it is an extra device to buy, cable, update and pay support for. **Storage Spaces Direct**, or **S2D**, takes a different route. Each server keeps its own local drives, and software joins them into one pool that every server in the cluster can use. By the end of this lesson you should be able to describe how S2D is built, explain the resiliency options and how much usable space each gives, and say what you must have in place before enabling it. Our running example is a four-node cluster named `HQ-CL01` with servers `HQ-HV01` to `HQ-HV04`.

### The idea: local drives that behave like shared storage

In a normal server, a drive belongs to that server. If the server fails, the data on its drives is out of reach until the server is repaired. For a cluster that is a problem, because the point of a cluster (Module 42) is that another node takes over when one fails, and the other node needs the same data.

S2D solves this in two steps. First, a layer called the **Software Storage Bus** lets every node see every other node's drives over the network. Second, Storage Spaces combines all those drives into a single **storage pool** and keeps several copies of each piece of data on different servers. When `HQ-HV02` fails, copies of its data still exist on `HQ-HV01`, `HQ-HV03` and `HQ-HV04`, so volumes stay online. Microsoft's documentation describes this as clustering two to sixteen servers with internal storage into a software-defined pool, where cache, tiers and resiliency are configured and managed automatically.

You need the right edition and drives. S2D is part of **Windows Server Datacenter edition**, and Standard edition does not include it. The drives, SATA, SAS or NVMe, must be directly attached to one server each, with nothing hiding them. If a hardware RAID controller sits between the operating system and the drives, S2D cannot see them properly, so the drives must be presented in pass-through mode through a host bus adapter (HBA). Microsoft's hardware requirements call for at least two solid-state drives and at least four more drives in each server when a cache is used. An all-flash cluster that uses no cache needs at least four drives per server. Every server should also have the same number and types of drives.

### Cache and capacity

A pool can mix fast and slow drives, and S2D uses that mix without you telling it how. When the pool has more than one type of drive, it automatically uses all drives of the fastest type, such as NVMe or SSD, as a **cache** for the slower drives, which provide **capacity**. You do not assign cache drives by hand, and cache drives add no usable capacity of their own. What the cache does depends on what it sits in front of. When it caches for hard disks, it caches both reads and writes, so hot data is served from the fast drives. When it caches for flash (for example NVMe in front of SSD), it caches only writes. When all drives are the same type, no cache is set up automatically. The cache is also why the drive minimum includes solid-state drives: a cluster made only of hard disks is not supported, because there would be nothing fast to put in front of them, and virtual machines would feel every random read and write.

### The network is part of the storage

A SAN has its own cables and switches. S2D has none, so the ordinary network between the servers carries storage traffic. Nodes talk using **SMB 3**, the file-sharing protocol, together with **SMB Multichannel**, which spreads traffic across several network links, and **SMB Direct**, which uses **RDMA** (remote direct memory access) network cards to move data between servers with very little processor use. Microsoft strongly recommends 10 Gbps or faster network cards with RDMA. A slow or shared network does not just make file copies slow here. It slows every virtual machine disk in the cluster, and a network fault can look like a storage fault.

### Hyperconverged and converged

There are two ways to use the cluster. In a **hyperconverged** design, the same servers hold the storage and run the virtual machines. The VM files sit on volumes in the pool, and the servers that hold the disks also provide the processor and memory. This needs the fewest machines and suits small and medium companies and branch offices. In a **converged** (also called disaggregated) design, one S2D cluster provides storage through a Scale-Out File Server, and a separate Hyper-V cluster runs the VMs and reaches its disks over SMB. Converged lets you grow storage and compute independently, at the cost of more servers.

### Resiliency: how many copies, and what it costs

**Resiliency** is the choice of how S2D protects the data on a volume. The more protection, the less of the raw drive space you can use, so this is a decision about money against safety.

| Type | How it protects | Failures survived | Usable space | Nodes needed |
| --- | --- | --- | --- | --- |
| Two-way mirror | Two copies on different servers | One | About 50% | 2 or more |
| Three-way mirror | Three copies on different servers | Two at the same time | About 33% | 3 or more |
| Dual parity | Data plus parity, like RAID 6 spread across servers | Two at the same time | 50% to 80% | 4 or more |
| Mirror-accelerated parity | Mirror for new data, parity for old | Depends on the parts | Between the two | 4 or more |

With a **mirror**, the cluster simply stores whole copies. It is the fastest for writes and the simplest to repair, and three-way mirror is the usual choice for virtual machine volumes. **Parity** stores data and calculated check information and uses less space, but each write costs more work, so it suits data that is written once and read often, such as backups and archives. **Mirror-accelerated parity** combines them in one volume: recent, busy data lives in a mirror tier, and older data is moved to a parity tier. A two-node cluster is a special case. A plain two-way mirror survives only one failure, which is risky when one node is already down for maintenance. **Nested resiliency**, available for clusters of exactly two servers on Windows Server 2019 or later, keeps extra copies inside each node as well, so a two-node cluster can survive a drive failing in one node while the other node is offline. The cost in space is higher: about 25% usable for nested two-way mirror and roughly 35% to 40% for nested mirror-accelerated parity.

### Quorum still applies

S2D sits on a failover cluster, so the cluster still needs **quorum**, the majority vote that decides the cluster may keep running. With two nodes, losing one leaves no majority, so a two-node cluster needs a **witness**: a file share, a disk or a **cloud witness** in Azure that acts as a tie-breaker vote. Forgetting the witness is one of the commonest design mistakes. Larger clusters benefit too. With four nodes you can lose one node and still have a majority of three out of four votes, but a witness adds one more vote, which lets the cluster survive losing two nodes in some layouts. For a site with a good internet link, a cloud witness is the cheapest choice, because it needs only a small Azure storage account and no third server.

### In practice

- Before enabling S2D, check that drives are eligible. They must be empty, with no partitions, and visible to the operating system. `CanPool` should say `True` for the drives you want to use:

```powershell
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size, CanPool
```

- After the cluster has passed validation, enable S2D. This builds the pool and the cache automatically:

```powershell
Enable-ClusterStorageSpacesDirect
```

- Create a volume from the pool. `CSVFS_ReFS` formats it with ReFS and makes it a cluster shared volume, which the next lesson explains. Adapt the name and size:

```powershell
New-Volume -FriendlyName "Vol1" -FileSystem CSVFS_ReFS -StoragePoolFriendlyName "S2D*" -Size 1TB
```

- Check the health of the pool, the volumes and the drives. Anything other than `Healthy` and `OK` needs attention:

```powershell
Get-StoragePool -IsPrimordial $false
Get-VirtualDisk
Get-PhysicalDisk
```

- Give a two-node cluster a cloud witness. Use the storage account name and key from your own Azure account:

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

### Key ideas

- S2D pools the local drives of two to sixteen cluster nodes into shared, resilient storage with no SAN.
- It needs Datacenter edition, directly attached drives, and a fast network, ideally 10 Gbps with RDMA.
- Fast drives are used automatically as cache for slower ones.
- Hyperconverged runs storage and VMs on the same cluster. Converged separates them.
- Mirrors are fast and simple, parity saves space, and nested resiliency protects two-node clusters.
- Quorum still applies, so a two-node cluster needs a witness.

### Key terms

- **Storage Spaces Direct (S2D)**: software that pools local drives across cluster nodes into shared storage.
- **Storage pool**: the combined capacity of the drives.
- **Resiliency**: how data is copied or protected so it survives failures.
- **Hyperconverged**: storage and compute run on the same cluster.
- **RDMA**: a network feature that moves data between servers with very low CPU use.
- **Witness**: an extra vote that lets a cluster keep quorum when half of its nodes are down.

## Lesson 2: Cluster Shared Volumes and ReFS

Once the S2D pool exists, you create volumes from it for virtual machines to live on. A volume in a cluster has an unusual requirement. A virtual machine can run on `HQ-HV01` in the morning and restart on `HQ-HV03` after a failure, and it must find its files at the same place without waiting for a disk to be handed over. This lesson explains the two technologies that make that work: **Cluster Shared Volumes**, which let all nodes use one volume at once, and **ReFS**, the file system S2D prefers underneath.

### The problem with ordinary clustered disks

In a classic failover cluster, a disk belongs to one node at a time. Only that node can read and write it, and the other nodes cannot touch it. If a clustered virtual machine has to move to another node, the disk must first be released by the old owner and mounted by the new one. That takes time, and it causes a problem: if several VMs share one disk, they all have to move together. In practice, administrators gave each VM its own disk, which is wasteful and awkward to manage.

### How a Cluster Shared Volume works

A **Cluster Shared Volume (CSV)** removes the restriction. It is a volume that every node in the cluster can read and write at the same time. Each node sees it under the same path on its own system drive, `C:\ClusterStorage\Volume1`, then `Volume2`, and so on, as if the volume were mounted locally on every server. A VM's files can sit in `C:\ClusterStorage\Volume1\app01`, and any node can start the machine from there. A moving VM therefore does not need its disk to move at all, which makes live migration and failover quick.

The layer that makes this possible is **CSVFS**, the cluster file system layer that appears on top of the real file system, NTFS or ReFS. It coordinates access so that many nodes can use the same volume without damaging it.

### The coordinator node and redirected I/O

One node acts as the **coordinator**, also called the owner, of each CSV. It handles changes to metadata, the information about files such as creating, deleting or growing them. Reading and writing the data inside the files is done by each node directly over its storage path, so ordinary VM disk traffic does not pass through the coordinator.

Sometimes a node cannot reach the storage directly. A failed path or a maintenance task such as a backup can cause it. Then its reads and writes are sent across the network through the coordinator. This is **redirected I/O**. It keeps the VMs running, but slower and with more network load. Redirected I/O is therefore a warning sign. If virtual machines suddenly become slow, check whether a CSV has fallen back to it before you blame the network.

### ReFS: the file system S2D prefers

**ReFS**, the Resilient File System, is the file system Microsoft recommends for S2D volumes that hold virtual machines. It is designed around the problems of large volumes and large virtual disk files. It stores **checksums** for metadata, and optionally for data through integrity streams, so corruption is detected instead of silently passed on. On a mirrored or parity volume, S2D can then read a good copy and repair the bad one automatically. ReFS performs these repairs online, without taking the volume offline, apart from rare cases it cannot fix.

For virtual machines, ReFS adds **block cloning** and **sparse VDL**. They make operations on virtual hard disk files, such as creating a fixed-size disk or merging a checkpoint, far faster, because ReFS can copy or skip work at the level of metadata. NTFS is still a good general choice and supports a few features ReFS does not, so check Microsoft's current feature comparison for the one you need. For VMs on S2D, ReFS is the usual answer, and choosing NTFS by habit gives up the self-healing. The advice reverses on a classic SAN: Microsoft says to format SAN volumes with NTFS before adding them as CSVs, because ReFS on a SAN runs in redirected I/O mode instead of direct I/O.

### Designing volumes

You do not need one giant volume. A common design creates one CSV for each node, or a few of them, so that metadata work is spread across the coordinators instead of landing on one node. S2D follows the same idea when it creates volumes: it spreads their ownership across the nodes so that no server carries all of it. On the other hand, do not split volumes too finely either. Every volume is something to monitor and size, so create enough to share the work and no more. Keep the CSV folder for the cluster's own files only. Do not put anything the cluster does not manage in `C:\ClusterStorage`, and ask your antivirus vendor for the exclusions it recommends for those paths.

### In practice

- List the CSVs and see which node owns each:

```powershell
Get-ClusterSharedVolume
```

- Turn an available cluster disk into a CSV. The name comes from the cluster's disk list:

```powershell
Add-ClusterSharedVolume -Name "Cluster Disk 2"
```

- Check whether each CSV is in direct or redirected mode on each node. Anything other than direct deserves a look:

```powershell
Get-ClusterSharedVolumeState
```

- Move ownership of a CSV to another node, for example before maintenance on its current owner:

```powershell
Move-ClusterSharedVolume -Name "Cluster Disk 2" -Node HQ-HV02
```

- Look in `C:\ClusterStorage` on two different nodes. The same folders are on both.

### Common mistakes

- Putting files on `C:\ClusterStorage` that the cluster does not manage, such as a backup agent's cache.
- Ignoring redirected I/O, then blaming the network when VM performance drops.
- Formatting S2D volumes as NTFS by habit, losing the self-healing benefits of ReFS.
- Running antivirus on CSV paths without the exclusions the vendor documents.
- Making one huge volume, so a single node coordinates all the metadata.

### Key ideas

- A CSV is a volume that all nodes read and write at once, under `C:\ClusterStorage`.
- Because the disk does not move, VMs fail over and live-migrate quickly.
- One coordinator node handles metadata, and each node normally reads and writes data directly.
- Redirected I/O sends data over the network through the coordinator, and signals a fault or maintenance.
- ReFS adds checksums, online repair and fast virtual disk operations, and is recommended for S2D VM volumes.

### Key terms

- **Cluster Shared Volume (CSV)**: a volume accessed by all cluster nodes at once.
- **CSVFS**: the layer that lets multiple nodes use the file system underneath.
- **Coordinator node**: the node that owns a CSV and handles its metadata.
- **Redirected I/O**: I/O routed over the network through the coordinator node instead of directly to storage.
- **ReFS**: Resilient File System, with checksums, online repair and fast virtual disk operations.

## Lesson 3: Storage Replica and stretch clusters

S2D keeps data safe when a drive or a server fails. It does nothing when the whole room is lost. If the server room at headquarters floods or loses power for a day, every copy S2D made is in the same room. **Storage Replica** is the Windows Server feature that copies a volume to a second location, so the data survives the loss of a site. In this lesson you will see how it works, the difference between synchronous and asynchronous replication, the three ways to arrange it, and why it is not a backup. Our example replicates a file server's `D:` volume from `HQ-FS01` at headquarters to `DR-FS01` at a disaster recovery site.

### What Storage Replica does

Storage Replica copies a volume at the **block level**. A block is a small fixed-size chunk of a disk. The feature works below the file system, so it does not look at files at all and does not care what is on the volume. It sees only that some blocks changed and sends those blocks to the other side. This avoids the weaknesses of file-based tools such as DFS Replication, which cannot copy files that are open and which deliberately throttle themselves, so the newest and busiest files are the last to arrive.

Each replicated volume needs a second volume on the same server called the **log volume**, which records changes before they are sent. Microsoft recommends fast storage for the log, faster than the data volume, and never using it for anything else. Replication between servers uses SMB 3 and requires an Active Directory domain.

### Synchronous and asynchronous replication

The most important decision is when the application is told that a write is complete.

With **synchronous** replication, the application writes a block, the block is written to the local log and sent to the other site, the other site writes it and acknowledges it, and only then does the application receive its "done". If the first site is lost a moment later, nothing is missing at the second site. That is zero data loss. The price is time: every write waits for a round trip to the other site, so the sites must be close and well connected. Microsoft's guideline is an average round-trip time of five milliseconds or less.

With **asynchronous** replication, the application is told "done" as soon as the local write is safe, and the data is sent to the other site afterwards. The application is not slowed down, and the sites can be far apart. If the first site is destroyed, though, the most recent writes that had not left the building are lost. How much you can afford to lose is your **recovery point objective (RPO)**: zero for synchronous, and "a little" for asynchronous.

### Three ways to arrange it

Storage Replica supports three layouts. In **server-to-server** replication, two standalone servers replicate a volume, as with `HQ-FS01` and `DR-FS01`. In **cluster-to-cluster** replication, one cluster replicates to another cluster, which suits two S2D clusters in two cities. In both, failover is a manual decision, because nothing can safely guess whether a site has failed or only the link between them.

A **stretch cluster** is one failover cluster whose nodes sit in two sites. Each site has its own storage, and Storage Replica keeps the two in step. If a site goes down, the cluster restarts its roles in the other site automatically, so a stretch cluster gives automatic failover where the other layouts do not. Microsoft does not support Storage Spaces Direct inside a stretch cluster in Windows Server, so a stretch cluster uses shared SAS, SAN or iSCSI storage at each site. Two S2D clusters in two cities use cluster-to-cluster replication instead.

### What you can and cannot do with the copy

While replication runs, the destination volume is not available. It is dismounted, and neither users nor programs can read it, because a file system cannot work properly while blocks change underneath it. From Windows Server 2019, the test failover feature mounts a temporary read-write snapshot of the destination for testing or backup without breaking replication. It is run with `Mount-SRDestination` and removed with `Dismount-SRDestination`, and it needs a spare volume that is not replicating to hold the temporary data. Use it only for short, temporary jobs. The volume is mounted for ordinary use only after a failover.

Storage Replica is included in Datacenter edition. Standard edition, from Windows Server 2019 onwards, can use it with limits: one replicated volume of up to 2 TB. Check the current limits on Microsoft Learn before designing.

### Replication is not a backup

Storage Replica copies every change, including the harmful ones. If someone deletes a folder, or ransomware encrypts a volume, the deletion or encryption is copied to the second site within moments, and both copies are gone. Replication protects against losing a site. A backup, as Module 44 describes, protects against losing data and lets you go back to a point before the damage. A good design uses both. Ask a simple question of any plan: if a user deletes the wrong folder on Monday and nobody notices until Wednesday, where do you get it back from? If the only answer is the replica, the plan has a hole.

### Planning failover

Replication is only half of a disaster plan. When `DR-FS01` becomes the source, the clients still have to find it. Plan the DNS names or DFS namespace they use, firewall rules, and the order of services. Then rehearse. A first failover test should never be during a real disaster. Write down who decides to fail over, how clients are redirected, how you would switch the direction of replication afterwards so the original site can take over again, and what you check once the second site is serving users. Run the rehearsal in a quiet window with the application owners present, and fix what it shows before the real event.

### In practice

- Before building anything, test the design. This checks the requirements, runs a measurement for about ten minutes in total, and writes an HTML report to the result path that shows whether the network and the disks can carry the write load:

```powershell
Test-SRTopology -SourceComputerName HQ-FS01 -SourceVolumeName D: -SourceLogVolumeName E: `
  -DestinationComputerName DR-FS01 -DestinationVolumeName D: -DestinationLogVolumeName E: `
  -DurationInMinutes 10 -ResultPath C:\Temp
```

- Create the partnership. Synchronous is the default, and `-ReplicationMode Asynchronous` selects asynchronous for long distances:

```powershell
New-SRPartnership -SourceComputerName HQ-FS01 -SourceRGName rg01 `
  -SourceVolumeName D: -SourceLogVolumeName E: `
  -DestinationComputerName DR-FS01 -DestinationRGName rg02 `
  -DestinationVolumeName D: -DestinationLogVolumeName E:
```

- Check the state of replication and watch the initial copy finish:

```powershell
Get-SRGroup
Get-SRPartnership
```

- To fail over by hand, reverse the direction so the old destination becomes the source. Do not do this while the initial copy is still running, because data can be lost. With asynchronous replication, first make sure users and applications have stopped writing:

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

### Key ideas

- Storage Replica copies blocks of a volume to another server, cluster or site, below the file system.
- Synchronous replication gives zero data loss and needs a low-latency link of about five milliseconds or less.
- Asynchronous replication works over distance but can lose the latest writes.
- Server-to-server and cluster-to-cluster failover is manual, and a stretch cluster fails over automatically.
- The destination is not usable until failover, and each volume needs a log volume.
- Replication copies deletions and ransomware too, so it never replaces backup.

### Key terms

- **Storage Replica**: block-level replication of volumes between servers, clusters or sites.
- **Synchronous / asynchronous replication**: waiting for the second copy before confirming a write, or not.
- **Stretch cluster**: a cluster whose nodes sit in two sites, with replicated storage.
- **Log volume**: the volume that records writes in transit for replication.
- **Recovery point objective (RPO)**: how much data you can afford to lose.

## Lesson 4: Azure Local overview

A retail chain has a small server room in each of two hundred shops. The tills must keep working when the internet link is down, but head office wants one place to see the health of every site, apply policy and deploy new applications. **Azure Local** is Microsoft's answer to that situation. It runs virtual machines and containers on hardware in your own building, and it is managed through Azure. You already know most of what is inside it, because it is built on a failover cluster, S2D and CSV. This lesson explains what Azure Local adds, how it is bought and connected, and when you would choose it or not. Microsoft previously called the product Azure Stack HCI, and you will still meet that name in older articles and in some commands.

### What Azure Local is

Azure Local is not an edition of Windows Server. It is a separate operating system. You download it from the Azure portal, with a free 60-day trial, or buy validated hardware with it already installed. It is built on Hyper-V, Storage Spaces Direct and Failover Clustering, and a hyperconverged deployment is one machine or a cluster of up to 16 machines. Software-defined networking is an option you can switch on. Microsoft's documentation describes the product as extending Azure to customer-owned locations, with **Azure Arc** as the common control plane. Microsoft's S2D article states that Azure Local supports only the hyperconverged option of S2D, not the converged layout you met in lesson 1. Newer Azure Local documentation also describes other deployment types, such as multi-rack deployments with SAN storage, priced at a different tier, so check what your version offers. In the ordinary S2D-based design, every node contributes drives and runs virtual machines, and you add capacity by adding nodes. Because the operating system, the clustering and the storage are tested together on validated hardware, there is less to assemble and fewer unsupported combinations than when you build an S2D cluster out of parts yourself.

### How it is bought

Two things are bought separately. The hardware comes from Microsoft partners and must be **validated**: servers, drives and network adapters that the partner and Microsoft have tested together, often sold as a pre-built system or as a list of approved parts. The software is billed as an Azure service, at a flat rate per physical processor core on your servers, plus consumption charges for any extra Azure services you attach. The number of virtual cores your VMs use does not change the price. Everything is billed to your Azure subscription, and Azure Local needs no traditional on-premises software license, although guest virtual machines may need their own operating system licences. This differs from Windows Server, which you license once. When you compare costs, include the charge for every physical core and check the current price on Microsoft's pricing page.

### How it connects to Azure

Azure Local also changes how you update. Rather than choosing and installing each monthly update yourself, you install solution updates, which Microsoft bundles and validates as one set: the operating system, the Azure agents and services, and, where the hardware vendor supports it, drivers and firmware. They are applied from PowerShell or from the Azure portal with Azure Update Manager, with health checks before and during the update. Microsoft says not to use Windows Admin Center, SConfig or manual Cluster-Aware Updating runs to install updates on Azure Local, because that installs out-of-band updates outside the supported lifecycle. The ideas in the next lesson still explain what happens underneath, but on Azure Local you follow Azure's update process instead. The machines are registered with Azure through **Azure Arc** as part of deployment, before you deploy the cluster from the Azure portal or a template. The cluster then appears in the Azure portal as a resource. From there you see its health, apply Azure Policy, monitor it with Azure Monitor, manage updates and create virtual machines, using the same tools and access controls as for any Azure resource. Day-to-day work can also use Windows Admin Center, PowerShell, Hyper-V Manager and Failover Cluster Manager.

The cluster has to stay in touch with Azure. For hyperconverged deployments, Microsoft says it must sync with Azure at least once every 30 days. If it does not, its status shows **Out of policy** and it enters a reduced functionality mode: the hosts and the VMs that are already running keep working, but you cannot create new VMs until it syncs again. Design the site's internet link accordingly. Microsoft also offers disconnected operations, which bring the control plane on premises for sites that must run permanently disconnected, so check what your version supports before you rely on either.

### What it runs

Azure Local runs ordinary virtual machines, including Windows Server and Linux guests, so you can move existing workloads over. It also runs Arc-enabled workloads, containers and Kubernetes, and Azure services such as Azure Virtual Desktop on your own site. Microsoft's examples include local processing where data must be handled at the source, factories and shops that must keep running through a network outage, workloads with very low latency needs, and organisations required to keep data in a particular place. In our retail example, the tills' software runs in virtual machines on the local cluster, so a shop trades normally when the internet link fails and catches up with Azure when it returns.

### When to use it, and when not

Choose Azure Local when work must stay on premises for legal, latency or resilience reasons, but you still want cloud-style management, or when you are moving to the cloud gradually and need local capacity for years. Do not choose it by default. A small company with two servers is better served by plain Windows Server with Hyper-V, which is simpler and has no per-core subscription. If the workload can live in the cloud, an Azure virtual machine (Module 69) means owning no hardware at all.

Whichever you pick, the skills carry over. Clustering, networking, storage and updates on Azure Local work much as they do in Windows Server, with Azure added as the management layer. Features and names in this area change often, so confirm what you rely on in Microsoft's current documentation.

### In practice

- In the Azure portal, find the **Azure Local** section to see registered clusters, their status and when they last connected.
- On a node, list the cluster members and read the Azure registration status. `Get-AzureStackHCI` keeps the product's old name. Its output includes fields such as `ClusterStatus`, `RegistrationStatus` and `ConnectionStatus`, and `RegistrationStatus` reads `Registered` when the machine is registered:

```powershell
Get-ClusterNode
Get-AzureStackHCI
```

- Before buying, list what the design needs: the validated hardware list, the price per core, and the network with its switches, RDMA and VLANs. Many Azure Local problems begin with a network that was too small.
- For day-to-day management use Windows Admin Center or the Azure portal. Because of Arc, policy and tags apply as for other Azure resources.

### Common mistakes

- Treating Azure Local as "Windows Server in the cloud". It runs on your hardware, in your site.
- Buying hardware that is not on the validated list.
- Underestimating the network requirements.
- Forgetting the subscription cost when comparing to licensing Windows Server.
- Letting the cluster go more than 30 days without syncing with Azure.
- Installing updates on Azure Local with Windows Admin Center, SConfig or a manual Cluster-Aware Updating run.

### Key ideas

- Azure Local is a separate operating system billed as an Azure service, not a Windows Server edition.
- It builds a hyperconverged cluster from S2D and failover clustering on validated hardware.
- Pricing is per physical core, billed through an Azure subscription.
- Azure Arc registration lets you manage it from the Azure portal, and it must sync with Azure at least once every 30 days.
- Updates come as validated solution updates from PowerShell or Azure Update Manager.
- It suits local, low-latency or regulated workloads, and a small server room is usually better served by Windows Server.

### Key terms

- **Azure Local**: Microsoft's on-premises hybrid platform for running workloads on validated hardware, managed from Azure (formerly Azure Stack HCI).
- **Azure Arc**: the service that connects on-premises machines to Azure management.
- **Validated hardware**: servers and parts Microsoft partners have tested for the platform.
- **Hybrid**: a mix of on-premises and cloud resources managed together.

## Lesson 5: Cluster-Aware Updating

Every month Microsoft publishes security updates, and every one of them has to be installed on every node of your cluster. On a single server that means a restart and a few minutes of downtime. On a cluster you can avoid the downtime, but only if you patch carefully: one node at a time, moving its work away first, waiting for it to come back, and making sure the storage has repaired itself before you touch the next. Doing that by hand across a dozen nodes is slow and easy to get wrong. **Cluster-Aware Updating (CAU)** does it for you. This lesson explains the sequence it follows, the two modes, and how to run it safely on `HQ-CL01`.

### The problem: patching without breaking the cluster

Imagine updating a four-node S2D cluster by hand. You pause `HQ-HV01` and drain it, which means moving its virtual machines to the other nodes. You install updates, restart and wait. While the node was away, its drives missed changes, so S2D must copy the missing data back. This **resync** takes time. If you restart `HQ-HV02` before the resync is done, some data has fewer copies than intended, and with two nodes down at once you may lose quorum or access to a volume. The right order is strict: one node at a time, and only when everything is healthy again.

### What CAU does

CAU automates exactly that loop. Microsoft's documentation lists its steps for each node in turn: put the node in maintenance mode, move the clustered roles off it, install the updates and anything they depend on, restart if needed, bring the node out of maintenance mode, restore its roles, and move to the next node. For workloads that survive being moved, such as Hyper-V virtual machines with live migration, this can happen with no downtime for users. For S2D clusters Microsoft recommends CAU, and it waits for storage repair to finish before it moves on.

### Self-updating and remote-updating modes

CAU can run in two modes. In **self-updating mode**, a CAU role is added to the cluster itself, with a schedule such as the second Sunday of the month. The cluster then patches itself with no extra machine, and the CAU role moves between nodes as each is updated. This suits branch offices with little IT support. In **remote-updating mode**, a separate computer, the **update coordinator**, which is not a member of the cluster, starts the run on demand and shows its progress. Microsoft says this mode suits clusters on Server Core installations and times when you want to watch progress in real time. A cluster set up for self-updating can also be updated on demand this way, as long as no run is already in progress.

Updates come from Windows Update or from WSUS (Module 48) by default, and plug-ins can add other sources, such as driver and firmware updates. **Run profiles** hold the settings for a run, such as how many times to retry a node, and can be reused across clusters.

### Preparing for a run

CAU does not make a sick cluster healthy. Before the first run, validate the cluster, check that all nodes are online and that storage is healthy, and run the CAU readiness test. Choose a window when the load is low. This lesson is about S2D clusters on Windows Server. On Azure Local (lesson 4), follow Azure's update process instead of running CAU yourself. Patching takes a node out for a while, so on a two-node cluster the other node and the witness are all that stand between you and an outage. Setting `-RequireAllNodesOnline` makes CAU refuse to start when a node is already down, and `-MaxFailedNodes` limits how many failures it tolerates before it stops.

### Reading the result

After a run, read the report. It shows which updates were installed on which node, whether any node failed and why, and how long the run took. A CAU role that fails silently month after month is a common reason clusters fall behind on patches, so make the report part of your routine. Read it for three things: nodes that were skipped or failed, updates that installed but need another restart, and a run that took much longer than usual, which can point to a slow storage resync. If a node failed, find out why before the next scheduled run, because the same cause will return and the node will be unpatched in the meantime. Keep the reports as evidence for audits.

### Patching one node by hand

Sometimes you must work on a single node, for example to replace a part. The manual equivalent of what CAU does is to drain the node, do the work, and resume it. Always check storage health between nodes. On an S2D cluster that means running `Get-StorageJob` and waiting until no repair jobs remain, and checking that `Get-VirtualDisk` shows every volume as healthy, before you drain the next node. The drain step matters as much as the restart: it moves running virtual machines away with live migration instead of stopping them, which is what keeps users unaware of the work. Resuming with failback brings the roles home when the node is ready. On Windows Server 2019 and Azure Stack HCI 20H2 you must also put the server's disks into storage maintenance mode yourself before shutting it down, and take them out again before resuming it. On Windows Server 2022 and later this happens automatically when you pause and drain the node.

### In practice

- Check that the cluster is ready for CAU. The test lists anything missing, such as a firewall rule or a service:

```powershell
Test-CauSetup -ClusterName HQ-CL01
```

- Add the self-updating role on a schedule. This example runs on the second Sunday of each month, stops if more than one node fails, and refuses to start unless all nodes are online:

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

- To patch one node by hand, drain it, do the work, then resume it and let roles return:

```powershell
Suspend-ClusterNode -Name HQ-HV01 -Drain
Resume-ClusterNode -Name HQ-HV01 -Failback Immediate
```

### Common mistakes

- Patching by hand and rebooting two nodes of a two-node cluster at the same time.
- Starting an update while the storage is still resyncing or a node is already down.
- Leaving out `-RequireAllNodesOnline`, so CAU proceeds when the cluster is already weakened.
- Not setting a maintenance window, so a restart lands in business hours.
- Never reading the CAU report.

### Key ideas

- CAU patches a cluster one node at a time: drain, update, restart, return, then the next.
- On S2D clusters it waits for storage to resync before the next node, which prevents lost redundancy.
- Self-updating mode patches on a schedule, and remote-updating mode is started from a separate coordinator.
- A healthy, validated cluster and a quiet window are prerequisites.
- Read the report after every run.

### Key terms

- **Cluster-Aware Updating (CAU)**: automated, node-by-node patching of a failover cluster.
- **Drain**: move roles off a node before taking it down.
- **Self-updating / remote-updating**: the cluster patches itself on a schedule, or an update coordinator starts the run.
- **Update coordinator**: the computer that coordinates a CAU run. In remote-updating mode it is a separate computer that is not a cluster member.
- **Resync**: the repair of storage copies after a node returns.
