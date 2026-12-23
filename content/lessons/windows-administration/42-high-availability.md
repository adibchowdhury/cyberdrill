# Module 42: High Availability

Module 41 covered shared storage. This module uses it to keep a service running when a server fails or needs patching. **High availability (HA)** means a service stays reachable even when one server is down. In Windows Server the main tool is a **failover cluster**: several servers (**nodes**) that work together so another node takes over a service when its node stops. You will build a cluster, protect it with quorum, set up its networks and storage, learn where load balancing fits, and prove failover works.

## Lesson 1: Failover clustering

Harbor Accounting keeps its client files on a single file server, HQ-FS01. When its power supply failed last month, forty people could not open a file for three hours, and again whenever the server is patched at night someone has to stay late to bring it back. The owner asks for a setup in which the files stay available when one server stops. This lesson introduces the tool Windows Server provides for that: the failover cluster. By the end you should be able to explain what a cluster is and what it is not, describe what happens to a service when a server fails, and build a small cluster of two nodes.

### The problem: one server is one point of failure

Any service that runs on a single server stops when that server stops. Disks fail, power supplies fail, the operating system needs a restart for an update, and until the server is back the service is gone. The part whose failure stops everything is called a **single point of failure**. The usual cure is to have a second server ready to take over, and the difficulty is making the takeover automatic and safe, so that clients do not have to be told to connect somewhere else and two servers never both think they own the same data.

### What a failover cluster is

A **failover cluster** is a group of independent servers, called **nodes**, that work together to keep services running. The services are called **clustered roles**: a file server, a SQL Server instance, a virtual machine and similar. At any moment, each role runs on one node. The cluster watches the health of the nodes and of each role. If a node stops, or a role fails on it, the cluster restarts the role on another node. This is **failover**. It is usually complete within seconds to a minute or so, depending on the role, and no administrator has to act.

Clients do not need to know which node is active, because a role owns a **client access point**: a network name and IP address that belong to the role, not to a server. When the role moves, the name and address move with it. In the Harbor example, staff open `\\FS-CL\Shared`. Whether HQ-FS01 or HQ-FS02 currently serves that share, the path is the same. After a failover, clients lose their connections briefly and reconnect to the same name, and many programs recover without the user noticing.

Failover can be **planned** or **unplanned**. A planned failover is one you start, for example to move the role off a node you are about to patch, and it is clean. An unplanned failover is what happens when a node crashes or loses power, and the cluster has to notice the failure first.

### What a cluster needs

A cluster is more than two servers with the same software. The nodes must be joined to the same Active Directory domain, because the cluster uses computer accounts in the domain for its own name and for each client access point. Windows Server also supports clusters outside a domain, but they are limited, so most clusters are domain clusters. Install the **Failover Clustering** feature on every node. The nodes should be as alike as you can make them, with the same Windows Server version, patches, drivers and network and storage settings. A difference in a driver on one node is the kind of thing that works until the day a role moves there. Microsoft documents clusters of up to 64 nodes, but a pair or a handful of nodes is typical.

Roles that keep data, such as a file server, also need storage that every node can reach, because the new node must see the same data as the old one. The next lessons deal with storage and networks. Before you build anything, run **cluster validation**, a built-in set of tests that checks the servers, the network and the storage together. Microsoft supports a cluster that passes validation, and the report finds problems such as a missing network or a storage disk visible to one node only while they are still cheap to fix.

### What a cluster does not do

A cluster keeps a service available. It does not protect the data. If someone deletes a folder or ransomware encrypts the files, that happens on the shared storage and every node sees it. The cluster will happily and quickly serve the damaged data. Backup is still required, and so is Hyper-V Replica or another copy of data for a disaster that takes out the whole site. The same limit applies to the building: two nodes in one rack share the same power feed, the same room and the same fire. A cluster handles the failure of a server, and surviving the loss of a site needs the design to put nodes or copies somewhere else.

### In practice

On both HQ-FS01 and HQ-FS02, install the feature and the management tools from an elevated PowerShell window:

```powershell
Install-WindowsFeature -Name Failover-Clustering -IncludeManagementTools
```

From one of them, run validation. This takes some minutes, tests both nodes, and writes an HTML report you can open:

```powershell
Test-Cluster -Node HQ-FS01, HQ-FS02
```

Read the report's warnings and errors first. A warning is acceptable if you understand it, for example a note that the network has only one path in a lab. A failure is not acceptable. Then create the cluster with a name and a static address on your network, which must be unused:

```powershell
New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 192.168.10.50
```

Check that the cluster and its nodes are up:

```powershell
Get-Cluster
Get-ClusterNode
```

Each node should show `Up`. A node reported as `Down` or `Joining` for a long time points to network or name resolution trouble between the nodes.

### Common mistakes

- Skipping validation, then finding a problem only when a node fails.
- Building nodes with different patch levels, drivers or hardware.
- Using a dynamic address for the cluster, or one already in use.
- Thinking a cluster is a backup. A deleted file is deleted on every node.

### Key ideas

- A failover cluster is a group of nodes that restart a clustered role on another node when its node fails, so the service is reachable again within moments.
- A role owns a client access point, a name and address that move with it, so clients keep using the same path.
- Failover can be planned (you move the role) or unplanned (a node failed).
- Nodes need the Failover Clustering feature, the same domain and as-similar-as-possible configuration. Run cluster validation first.
- A cluster protects availability, not data. It does not replace backup.

### Key terms

- **Node**: a server in the cluster.
- **Clustered role**: a service the cluster keeps running.
- **Client access point**: the name and IP address clients use for a role.
- **Failover**: moving a role to another node.
- **Cluster validation**: the test that checks nodes, network and storage.
- **Single point of failure**: one part whose failure stops the service.

## Lesson 2: Quorum

Harbor's two-node cluster HQ-CL01 now exists, and a worrying question comes up. Suppose the network cable between HQ-FS01 and HQ-FS02 is cut. Each node still works, but each can no longer hear the other, and each concludes that the other has died. If both decide to take over the file share and write to the same disk, the data is destroyed. This lesson explains the rule that prevents this, called quorum, and the extra vote called a witness that a two-node cluster needs. By the end you should be able to calculate how many failures a cluster survives and choose where a witness belongs.

### The split-brain problem

When the nodes of a cluster lose contact with each other, there are two possible explanations. The other nodes may really have failed, or the network between them may have failed while they keep running. From the inside of one node these look exactly the same. If both halves carry on as if they were in charge, you get **split brain**: two parts of a cluster both acting as the active one, both writing to the same storage, and nothing to reconcile the two sets of changes.

Clusters avoid this with a voting rule. Every node has one **vote**, and a part of the cluster may keep running only if it can see **more than half** of all the votes. That rule is **quorum**. It works because two groups cannot both hold a majority. The group with the majority keeps running its roles. The group without it stops them, which is safe, because it knows it may be the one that is cut off.

{{visual:cluster-quorum-witness}}

### Counting votes

Follow the numbers in the diagram. A three-node cluster has three votes. If one node fails or is cut off, two of three remain, which is a majority, so the cluster runs on. If two fail, one of three is left, which is not a majority, so the cluster stops. A three-node cluster therefore survives one failure.

Now take Harbor's two nodes. Each has one vote, two in total. If the link is cut, each node sees one of two votes, not more than half. Neither has a majority, and the whole cluster stops, even though both servers are healthy. Worse, if one node genuinely fails, the survivor holds only one of two votes and also stops. Two nodes with no other vote cannot survive any failure. That is why a cluster with an even number of nodes needs a tie-breaker.

### Witnesses

A **witness** is an extra vote that does not run any roles. With a witness, Harbor's cluster has three votes. If the nodes lose contact with each other, the one that can still reach the witness has two of three and keeps the file share, and the other stops. If one node fails, the other plus the witness still hold a majority. Microsoft recommends configuring a witness on every cluster of current Windows Server, and it adjusts the witness's vote automatically, so the total stays odd.

There are three kinds. A **disk witness** is a small shared disk in the cluster's storage. A **file share witness** is a small shared folder on a server outside the cluster. A **cloud witness** is a small file stored in an Azure storage account, which the nodes reach over HTTPS. The last lesson of this module compares them. One rule applies to all of them: the witness must not depend on the cluster. A file share witness placed on a cluster node, or on a clustered role, is gone exactly when you need it.

### Dynamic quorum and losing quorum

Modern clusters use **dynamic quorum**, which is on by default. When a node leaves cleanly, the cluster removes that node's vote, so the number of votes needed changes with it. A cluster can therefore survive a series of failures one after another, down to a single node in some cases, as long as each loss does not happen at the same instant as another.

If a cluster does lose quorum, it stops its roles to protect the data, and Event ID 1177 is logged. The way out is to restore the missing nodes or witness. You can force the cluster to start without quorum, but only after you are completely sure that the other nodes are down, never merely unreachable, because a forced start while they are still running recreates the split brain you were avoiding.

### In practice

See the current setup:

```powershell
Get-ClusterQuorum
```

Give Harbor's two-node cluster a file share witness on the domain controller, which is not a node of the cluster:

```powershell
Set-ClusterQuorum -FileShareWitness \\HQ-DC01\ClusterWitness
```

Or use a cloud witness. The storage account name and access key come from the Azure portal, and the account must be a standard general-purpose v2 account:

```powershell
Set-ClusterQuorum -CloudWitness -AccountName "<storage-account>" -AccessKey "<key>"
```

Check which nodes hold a vote and how the cluster currently counts it. `NodeWeight` is the vote you configured, and `DynamicWeight` is the vote the cluster is using now:

```powershell
Get-ClusterNode | Select-Object Name, State, NodeWeight, DynamicWeight
```

### Common mistakes

- Building a two-node cluster with no witness, so one failure takes the whole cluster down.
- Putting the witness share on one of the cluster nodes.
- Using an even number of votes with no witness.
- Forcing quorum while the other nodes are still running, which can corrupt data.

### Key ideas

- Quorum is the rule that a part of the cluster may run only if it holds more than half of the votes. It prevents split brain.
- Each node has one vote. A three-node cluster survives one failure, and a two-node cluster with no extra vote survives none.
- A witness adds a vote that runs no roles. It can be a disk, a file share or a cloud witness, and must not depend on the cluster.
- Dynamic quorum adjusts votes as nodes leave. A cluster that loses quorum stops its roles to protect data.
- Force quorum only when you are sure the other side is really down.

### Key terms

- **Quorum**: the majority rule that decides whether the cluster may run.
- **Vote**: what a node or witness contributes to the majority.
- **Witness**: an extra vote from a share, a disk or the cloud.
- **Dynamic quorum**: automatic adjustment of votes as nodes change.
- **Split brain**: two parts of a cluster both acting as the active one.

## Lesson 3: Cluster networks and storage

Harbor's cluster has a witness, and now the administrator has to connect it properly. A cluster depends on two things working that are easy to overlook: the network the nodes use to talk to each other, and the storage they share. A failure in either can look like a node failure and trigger a failover that did not need to happen, or worse, fail to trigger one. This lesson explains how nodes detect each other's failure, how cluster networks are set up, and how shared storage, including the Cluster Shared Volume, is attached. By the end you should be able to describe how a file server role is built from its parts, and add disks to a cluster in the right order.

### How nodes know that another node is alive

Nodes constantly send each other small messages called **heartbeats**: "I am alive". Each node listens for the others. If heartbeats from a node stop arriving for long enough, the rest of the cluster declares it failed and begins failover. This is the weakness of the design: the cluster cannot see why the messages stopped. A crashed server and a failed switch look identical. If all heartbeats travel on a single cable and switch, one failure can make a healthy node look dead, and the cluster fails the roles over for no reason, or cuts nodes off from each other.

The remedy is more than one network path between nodes. Give every node at least two network adapters on separate switches, so a single broken cable or switch leaves another path open. Cluster traffic, such as heartbeats, does not need much bandwidth, but it needs to arrive reliably, so a heartbeat network should not be shared with a busy storage or backup network.

### Cluster network roles

The cluster looks at each network and assigns it a role. A network can be used for **client and cluster** traffic, which means the nodes use it to talk to each other and clients use it to reach the roles. It can be **cluster only**, for heartbeat and internal traffic with no client access, or **none**, which tells the cluster to leave it alone. The last choice suits a network dedicated to storage traffic such as iSCSI, which the cluster should not use for its own communication.

### Storage the nodes share

A role that keeps data needs storage that whichever node runs it can reach. There are several ways to provide it. Shared disks can be presented to all the nodes over **iSCSI**, which carries storage commands over an ordinary IP network, over Fibre Channel, or through shared SAS storage. Or **Storage Spaces Direct** pools the local disks inside the nodes into shared storage with no separate storage box, as covered in module 41.

How the disk is used matters. A normal clustered disk is owned by **one node at a time**. The node that owns it mounts it, and when the role fails over, ownership moves to the next node. That is fine for a classic file server role. A **Cluster Shared Volume (CSV)** is different: all nodes can read and write the same NTFS or ReFS volume at the same time, each node reaching it through the same path. CSVs are what Hyper-V clusters and Scale-Out File Servers use, because they let VMs on different nodes live on one volume and move between nodes without moving their storage.

### Resources and dependencies

A clustered role is built from smaller parts called **resources**: a disk, an IP address, a network name and the file server service itself. The resources depend on each other. The disk must come online first, then the IP address, then the network name, then the file server that publishes the share. This is called a **resource dependency**. It explains a common symptom: if a role will not start, one resource under it has failed, and everything above it in the chain waits. Reading the state of each resource, in order, finds the cause.

Remember that heartbeats are only one of the things that travel between nodes. Clients reach the roles through the same adapters, and the nodes also exchange the state of the cluster database, so a network that is slow or lossy hurts all of it together.

Prepare storage before you hand it to the cluster. The disk must be visible to all nodes, initialized and formatted (on one node), and it should use the same multipath settings on every node. A disk that one node can see and another cannot will pass or fail validation in confusing ways.

### In practice

List the cluster networks and their roles, to confirm the heartbeat and client networks are used the way you intended:

```powershell
Get-ClusterNetwork | Select-Object Name, Role, Address
```

Show the disks that are visible to all nodes and not yet in the cluster. A disk missing from this list is usually not visible to every node:

```powershell
Get-ClusterAvailableDisk
```

Add them to the cluster, then, if the workload needs it, make one a Cluster Shared Volume:

```powershell
Get-ClusterAvailableDisk | Add-ClusterDisk
Add-ClusterSharedVolume -Name "Cluster Disk 1"
```

Create the clustered file server role on another disk. This builds the chain described above: the disk, an IP address, a network name and the file server:

```powershell
Add-ClusterFileServerRole -Name FS-CL -Storage "Cluster Disk 2" -StaticAddress 192.168.10.51
```

Check every resource and its state. Anything not `Online` is where you start looking:

```powershell
Get-ClusterResource
```

### Common mistakes

- Putting heartbeat and storage traffic on one overloaded network.
- Giving nodes different views of the storage.
- Adding a disk to the cluster before it is online and formatted on one node.
- Forgetting that a plain clustered disk is owned by one node at a time.

### Key ideas

- Nodes send heartbeats. Missed heartbeats make the cluster declare a node failed, so give nodes at least two network paths.
- A cluster network can carry client and cluster traffic, cluster traffic only, or nothing.
- Shared storage comes from iSCSI, Fibre Channel, shared SAS or Storage Spaces Direct.
- A plain clustered disk belongs to one node at a time. A Cluster Shared Volume can be used by all nodes at once, for Hyper-V and Scale-Out File Servers.
- A role is a chain of dependent resources. Disk, address, name and service start in that order.

### Key terms

- **Heartbeat**: a regular message that tells the cluster a node is alive.
- **Cluster Shared Volume (CSV)**: a volume all nodes can use at once.
- **iSCSI**: storage presented to servers over an IP network.
- **Storage Spaces Direct**: pooled local disks that act as shared storage.
- **Resource dependency**: a resource that must be online before another starts.

## Lesson 4: Load balancing

Harbor Accounting also runs a client portal on a web server, HQ-WEB01. The portal keeps no files of its own: it reads from a database and shows pages. The cluster you have built would work for it, but a cluster keeps one copy of the service running and moves it when it fails. For a web front end there is a better design: run the same portal on two or more servers at once, and spread the visitors across them. That is load balancing. This lesson explains what a load balancer does, which services suit it, how the main kinds differ, and how to plan capacity. By the end you should be able to choose between a failover cluster and a load balancer for a given service.

### Two different ways to stay available

The two designs answer different questions. A failover cluster runs **one active copy** of a service and moves it to another node when its node fails. It suits services whose data is in one place, such as a file share or a database. **Load balancing** runs **several identical copies** at once and shares incoming requests among them. It gives two benefits together: more capacity, because several servers serve at the same time, and availability, because the others carry on if one fails.

The catch is that every copy must be able to answer any request. That works for **stateless** services, which keep nothing about the visitor on the server between requests, such as a web front end that reads everything from a shared database. It does not work for a service that stores its data on one particular server, because the other copies do not have it.

### What a load balancer does

A **load balancer** is the piece, hardware or software, that clients actually connect to. It presents one name or address to the clients. For each connection it chooses one of the servers behind it and passes the request on. It also performs a **health check**: it asks each server regularly whether it is working, for example by requesting a special web address and expecting a normal answer, and stops sending traffic to a server that fails the check. When the server recovers, traffic resumes.

Load balancers work at different layers. A **Layer 4** balancer looks only at addresses and ports, so it can balance almost any TCP or UDP service quickly. A **Layer 7** balancer reads the content of the request, such as the URL or a cookie, so it can send `/images` to one group of servers and `/api` to another, and can end the HTTPS connection itself. Layer 7 does more but needs more processing.

### The options on Windows and around it

Windows Server has a built-in feature, **Network Load Balancing (NLB)**, which spreads traffic over up to 32 servers using the servers themselves, with no extra device. Microsoft lists NLB as no longer in active development and deprecated in Windows Server 2025, and points to the Software Load Balancer used with Software Defined Networking. You will still find NLB on older networks, but new designs normally use a hardware or virtual appliance, a reverse proxy such as IIS with Application Request Routing or another product, or a cloud service such as Azure Load Balancer.

The simplest method is **DNS round robin**: the DNS server holds several addresses for one name and hands them out in turn. It costs nothing, but DNS knows nothing about health. If one web server dies, DNS keeps handing out its address, and a share of the visitors get errors until someone edits the records. Clients may also cache an address for a long time. Round robin spreads load but does not provide availability.

### Sessions, capacity and the balancer itself

If a user logs in on one server and the next request goes to another that does not know the login, the user is thrown back to the sign-in page. There are two answers. **Affinity**, also called sticky sessions, makes the balancer send one client to the same server each time. Or the application keeps its session data in a place that every server shares, such as a database, so any server can answer. The second is more robust, because affinity breaks when that one server fails.

Plan capacity for a failure. If two servers each run at 70 percent load, then when one fails the other has to carry 140 percent, and the portal collapses. The rule is **N+1**: provide enough servers that the remaining ones can carry the full load after losing one. Finally, remember that the balancer is itself a server or device, and if there is only one, it is a new single point of failure. Production designs run balancers in pairs.

### In practice

In a lab, install NLB and see what it reports. On a server that is not part of an NLB cluster, `Get-NlbCluster` shows nothing, which is expected.

```powershell
Install-WindowsFeature -Name NLB -IncludeManagementTools
Get-NlbCluster
```

See what DNS round robin returns. Run the query several times: with round robin, the order of addresses changes, and a client normally uses the first one.

```powershell
Resolve-DnsName -Name app.corp.example -Type A
```

Check that each web server answers its health address, the way a load balancer would. A status code of 200 means healthy. An exception or an error status means the balancer would take the server out of rotation:

```powershell
Invoke-WebRequest -Uri http://hq-web01/health -UseBasicParsing
```

### Common mistakes

- Using DNS round robin and expecting it to remove a failed server.
- Load balancing a service whose state lives on one server.
- Sizing for normal load, so one failure overloads the rest.
- Making the load balancer itself a single point of failure.

### Key ideas

- A failover cluster runs one active copy of a service and moves it. Load balancing runs several copies at once and shares the requests.
- Load balancing suits stateless services such as web front ends. Services with data on one server suit a cluster.
- A load balancer presents one address, health-checks the servers and stops sending traffic to failed ones. Layer 4 uses addresses and ports, Layer 7 reads the request.
- NLB is deprecated. Appliances, reverse proxies and cloud load balancers are used for new designs. DNS round robin has no health checks.
- Use affinity or shared session storage for stateful applications, plan N+1 capacity, and make the balancer redundant.

### Key terms

- **Load balancer**: a device or feature that shares requests across servers.
- **Health check**: a test that decides whether a server may receive traffic.
- **Affinity**: keeping one client on one server.
- **N+1**: enough servers to survive losing one.
- **Stateless**: a service that keeps nothing about a visitor on the server between requests.

## Lesson 5: Test failover

Harbor's cluster is built, validated and has a witness, and the owner asks the question that matters: will it work when a server really fails? Nobody knows, because nobody has tried. A cluster you have never failed over is only a hope. Testing proves three things: that the clients stay connected, that the remaining node has the capacity to carry the load, and that the people on call know what to do. This lesson covers the kinds of failover, how to drain a node for maintenance, how to test a real failure, and how Cluster-Aware Updating patches nodes without a service outage.

### Planned failover and draining

A **planned failover** moves a role on purpose. The cluster stops the role cleanly on the old node and starts it on the new one. Clients see a short pause, or none for roles built to move without interruption. You do this to test, or to prepare for maintenance.

For maintenance you move everything off a node at once by **draining** it. Draining puts the node into a paused state in which it hosts no roles and receives no new ones, and moves its current roles to other nodes. You can then patch and restart it safely. After the work, you **resume** the node, and you choose whether the roles that prefer it return immediately, called **failback**, or stay where they are. Do not forget this last step. A node that is left paused means the cluster is running with less capacity than you planned, and nobody notices until another node fails.

### Unplanned failover: the real test

A planned failover tests only part of the design, because everything is working during it. The test that matters is the unplanned one, where a node disappears without warning. In a lab or a maintenance window, turn a node off by pulling its power or powering off its virtual machine, rather than shutting it down properly, since a clean shutdown tells the cluster what is happening. Then watch. The surviving nodes stop receiving heartbeats, wait a few seconds, declare the node failed, and start its roles. If the cluster has quorum, which is why the previous lesson matters, the roles come online elsewhere.

After any failover, check three things. First, the role is online on the new node. Second, a client can really reach it by name: open the share from a workstation, or load the web page. Third, nothing was logged as an error. A role can be reported online while its client access point cannot register its name in DNS, and only a client test shows it. Time how long clients had to wait and write it down.

### Patching without an outage

Patching is the most frequent reason a node goes down, so it is worth automating. **Cluster-Aware Updating (CAU)** does it for you. In an updating run it takes one node at a time: it puts the node into maintenance mode, moves its roles away, installs the updates, restarts if needed, brings the node back, moves the roles back and goes on to the next node. At no point are all nodes down, so the service stays available. Microsoft notes that for many roles the planned failover causes a brief interruption to connected clients, and that continuously available workloads, such as Hyper-V with Live Migration, are updated with no impact.

### What clients experience

It helps to know what to expect, so you can tell a normal failover from a problem. During an unplanned failover the cluster first has to notice the failure, which takes the time of the missed heartbeats, then bring the role online, which for a file server means mounting the disk, registering the name and starting the share. People copying a file see the transfer stall, and then either resume or fail with an error they have to retry. Applications that reconnect by themselves recover without the user doing anything. A pause of several seconds up to a minute is normal. A pause of many minutes means something in the chain of resources is slow, most often DNS registration of the name or the disk coming online, and the cluster log shows which step took the time.

If the role does not move at all, do not assume the cluster is broken. Check that the other node is up, that it is allowed to own the role (each role has a list of possible owners), and that the cluster has quorum. A failover that cannot happen because the second node is itself unhealthy is exactly the kind of fault a test is meant to find before a real outage does.

### Making testing a habit

Failover tests are not a one-time ceremony. Repeat the test after any large change: new hardware, new storage, a network change, a new Windows Server version. Keep a short record of what you tested, what happened, how long the pause was and what you changed. When a real failure happens at two in the morning, that record is what the person on call reads. A test that is never repeated slowly stops describing the cluster you actually run, because nodes get patched, disks get added and names change.

### In practice

Move the file server role to the other node on purpose, then confirm where it runs:

```powershell
Move-ClusterGroup -Name FS-CL -Node HQ-FS02
Get-ClusterGroup -Name FS-CL
```

`OwnerNode` in the output should now read HQ-FS02, and `State` should be `Online`. Drain HQ-FS01 for patching, then bring it back. `-Failback Immediate` sends back the roles that prefer it as soon as it resumes:

```powershell
Suspend-ClusterNode -Name HQ-FS01 -Drain
Resume-ClusterNode -Name HQ-FS01 -Failback Immediate
```

From a workstation, check what the user sees. `True` means the share answered:

```powershell
Test-Path \\FS-CL\Shared
```

Read the cluster log for the last 15 minutes, and look for what the cluster did and when. The command writes one file per node into the folder:

```powershell
Get-ClusterLog -Destination C:\Temp -TimeSpan 15
```

### Common mistakes

- Building the cluster and never testing it until the first real outage.
- Testing only planned failover and not a node being powered off.
- Patching all nodes at once and bringing the service down.
- Forgetting to resume a drained node, so the cluster runs with less capacity than planned.

### Key ideas

- A planned failover moves a role on purpose. Draining moves all roles off a node before maintenance, and resuming brings the node back.
- Unplanned failover happens when a node fails. Test it by powering a node off in a lab, not by a clean shutdown.
- After a failover check that the role is online, that a client can reach it by name, and that no errors were logged.
- Cluster-Aware Updating patches nodes one at a time so the service stays up.
- Record each test and repeat it after big changes.

### Key terms

- **Planned failover**: moving a role on purpose.
- **Unplanned failover**: automatic recovery after a failure.
- **Drain**: moving all roles off a node before maintenance.
- **Failback**: moving a role back to its preferred node.
- **Cluster-Aware Updating**: patching cluster nodes one at a time.

## Lesson 6: Cluster troubleshooting and witness choice

At six in the morning the portal for Harbor Accounting reports that the file share is down. The cluster should have handled a failure, so something around it has gone wrong: the network, the storage, the quorum, or a resource that will not start. This lesson gives you a fixed routine for finding the cause, tells you what the cluster's own events and logs say, and then closes a question left open earlier: which witness a given cluster should use. By the end you should be able to work through a failing cluster in order and justify a witness choice.

### A routine, not guesswork

Clusters fail in a limited number of ways, and most problems can be found by checking the same things in the same order. Start with the **nodes**: are they all up and joined? Then the **networks**: can the nodes reach each other and the clients on every path? Then the **storage**: is every disk online and visible where it should be? Then the **resources and roles**: which one is failed, and what does it depend on? Finally the **quorum**: does the cluster have enough votes? Most faults show up in the first two steps, and the order also stops you from fixing a symptom, such as a role that will not start, before the cause underneath it.

A node that shows as `Up` but behaves badly is usually a network problem: the wrong subnet, a disabled adapter, a firewall rule, or a driver that drops packets under load. Heartbeats are small, so a network that looks fine for ordinary traffic can still lose enough of them to make the cluster think a node died.

### What the cluster tells you

The cluster records its own events, and reading them before changing anything is the most useful habit. In Event Viewer, look at the Failover Clustering log and the System log. A few event numbers are worth remembering. **Event 1135** says a node was removed from active cluster membership, which usually means the others stopped hearing it: look at the network. **Event 1069** says a cluster resource failed, and its text names the resource. **Event 1177** says the cluster service stopped because it lost quorum, so look at votes and the witness.

For more detail there is the **cluster log**, a record of everything the cluster service did, which you produce on demand with `Get-ClusterLog` and read around the time of the problem. Restarting nodes before you have read the events and saved the log destroys the evidence. Also run **validation**, `Test-Cluster`, after any change to hardware, drivers, networking or storage, and keep the report.

### Failing resources

When a resource fails, the cluster tries to restart it. Its **failure policy** says how many restarts are allowed within a period, and whether the role then moves to another node. If the limit is reached, the resource is left failed and offline. A role that moves from node to node repeatedly, called flapping, points to something it depends on that is broken everywhere: a disk that cannot be mounted, or a network name that cannot register itself in DNS. Look at the dependency report in Failover Cluster Manager, fix the lowest failed resource, and then bring the role online.

### Choosing a witness

The witness decides the outcome of a split in a cluster with an even number of nodes, so the choice should fit what the cluster can reach. A **disk witness** is a small shared disk, which suits a cluster at one site that already has shared storage, because it needs no other server. It should not hold any other data. A **file share witness** is a share on a server outside the cluster. It suits a cluster that has no shared disk, or two sites with a third location that can hold the share, and the share's server must be reachable by all nodes. A **cloud witness** is a small blob in an Azure storage account, and Microsoft lists it for stretched multi-site clusters, clusters without shared storage and small branch-office two-node clusters, because the nodes need only reach Azure over HTTPS on port 443. It needs an Azure general-purpose v2 storage account.

Whatever you choose, do not place it on a cluster node or on a clustered role. If the cluster is down, the witness would be down with it. The cloud witness also needs internet access from every node: in a datacenter that cannot reach Azure, it is not an option.

### In practice

Check the state of the nodes, networks and any resource that is not online. The last command shows only trouble:

```powershell
Get-ClusterNode
Get-ClusterNetwork
Get-ClusterResource | Where-Object State -ne "Online"
```

Generate the cluster log for the last 30 minutes in local time, into a folder, before you restart anything:

```powershell
Get-ClusterLog -UseLocalTime -TimeSpan 30 -Destination C:\Temp\ClusterLogs
```

Run validation on a running cluster without the storage tests, which can take disks offline:

```powershell
Test-Cluster -Ignore "Storage"
```

See the current quorum, and change the witness to the type you chose:

```powershell
Get-ClusterQuorum

# Disk witness
Set-ClusterQuorum -DiskWitness "Cluster Disk 3"

# File share witness on a server outside the cluster
Set-ClusterQuorum -FileShareWitness \\hq-dc01\ClusterWitness

# Cloud witness: the account name and access key come from the Azure storage account
Set-ClusterQuorum -CloudWitness -AccountName "harborwitness" -AccessKey $key
```

In the file share example, the share sits on the domain controller HQ-DC01 because the nodes HQ-FS01 and HQ-FS02 must not hold it. After a fix, write down what you found in the ticket and rerun `Test-Cluster` if you touched hardware or networking.

### Common mistakes

- Restarting nodes before reading the events and the cluster log, and so losing the evidence.
- Putting the file share witness on one of the cluster's own nodes.
- Running the storage validation tests on a production cluster in working hours.
- Using a cloud witness from a datacenter that cannot reach Azure over the internet.
- Ignoring a repeating event 1135 on a node because the node always comes back on its own.

### Key ideas

- Troubleshoot in a fixed order: nodes, networks, storage, resources and roles, then quorum. Network faults are the most common.
- Read the Failover Clustering and System event logs first. Event 1135 is a node removed, 1069 a failed resource, 1177 lost quorum.
- Produce the cluster log with `Get-ClusterLog` before restarting anything, and rerun `Test-Cluster` after changes.
- A failure policy limits restarts. A flapping role points to a broken dependency.
- Disk witness fits one site with shared storage, file share witness fits a third location, and cloud witness fits sites with no third location. Never put a witness on the cluster itself.

### Key terms

- **Witness**: an extra vote, such as a disk, a share or a cloud blob, that helps the cluster keep quorum.
- **Cloud witness**: a witness stored in an Azure storage account.
- **Cluster log**: the detailed log of the cluster service, produced with `Get-ClusterLog`.
- **Validation (Test-Cluster)**: the built-in tests of a cluster's configuration.
- **Failure policy**: the rules that decide how a failing resource is restarted or moved.
