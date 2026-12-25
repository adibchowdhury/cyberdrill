# Module 41: Enterprise Storage

Until now the disks in this path were inside the server or attached to it. In a larger company, servers often share storage that lives in its own device on the network: a **SAN** or a **NAS**. This module explains the difference, shows how a Windows server connects to a SAN over **iSCSI**, how **Multipath I/O (MPIO)** keeps the connection alive when a cable or switch fails, and how a **LUN** becomes a usable volume. The last lesson pulls it together and tests a failover. The commands are real PowerShell from the iSCSI, MPIO and Storage modules, so you can try them in a lab with two virtual machines.

## Lesson 1: SAN vs NAS

Imagine a company called Northwind Accounting with two file servers, a few database servers and a pair of Hyper-V hosts. At first every server has its own disks. That works until one server runs out of space while the server next to it has half its disks empty, or until a server dies and the data on its disks is stuck inside a broken machine. The usual answer is to move the storage out of the servers into a device of its own, which all the servers reach over a network. This lesson explains the two ways of doing that, **SAN** and **NAS**, and how to choose between them. By the end you should be able to say which one a given workload needs and recognise each from a Windows server.

### Two ways to share storage

The difference comes down to what the server receives. A **SAN (storage area network)** hands the server a **raw disk**. The server sees a blank disk, just as if it had been plugged in, and its own operating system partitions it, formats it with NTFS and decides what to put on it. Because the storage is delivered in raw blocks, this is called **block storage**.

A **NAS (network attached storage)** hands the server a **shared folder**. The NAS device runs its own file system and decides how files are laid out on its disks. Clients never see those disks. They ask for files by name over a file-sharing protocol: **SMB** for Windows computers (you met it in Module 18) and **NFS** for Linux. This is called **file storage**.

A good way to remember it: with a SAN, the server owns the file system and the array only provides space. With a NAS, the device owns the file system and the server only asks for files. A Windows server can play either role. A server with the File Server role and some SMB shares is a simple NAS. A server with the iSCSI Target Server role, which you meet in the next lesson, can offer disks and behave like a small SAN.

### Choosing between them

Start from what the workload needs. Some programs insist on a disk. SQL Server databases, virtual machine files for Hyper-V and the disks of a failover cluster all expect to sit on a volume that the server controls, so they need block storage. Other uses just need files that many people open. Department shares, home folders and a shared scanner folder are examples. A NAS is simpler and cheaper for these, and Linux and Windows computers can both use it.

Back at Northwind, the two Hyper-V hosts must both reach the same virtual machine disks so that a VM can restart on the other host when one fails. That needs shared block storage, so Northwind buys a SAN. The accounting department's shared documents are a different problem. People open them from Windows laptops and a few Linux workstations. A NAS share, such as `\\nas01\finance`, is the natural fit.

The two are not rivals. Many companies run both, and some storage arrays can offer block and file storage from the same box.

### What the array adds

Shared storage is more than a big disk. A storage array gathers many physical disks into groups with built-in redundancy, so one failed disk loses no data. It keeps **snapshots**, which are saved points in time you can return to quickly. It can copy data to a second array at another site (**replication**). And it grows by adding more shelves of disks, without opening any server.

These services come with a cost. The array becomes a **shared dependency**: if it fails, every server that depends on it is affected at once. That is why the array itself is built with two controllers, two power supplies and more than one network connection, and why Lesson 3 shows how the server side uses more than one path.

### The storage network

How does block storage travel from the array to the server? In a traditional SAN it travels over **Fibre Channel**, a network technology designed for storage, with its own cards and switches. The other common choice is **iSCSI**, which sends the same disk commands over ordinary Ethernet and IP. The next lesson covers it in detail.

Either way, good design keeps storage traffic apart from the normal user network. Storage uses separate switches or VLANs, separate network cards in the server and separate subnets. Two things follow. Heavy disk traffic cannot slow down people browsing the web or opening email. And because only the servers and the array are on that network, nobody else can reach the disks.

A last point: shared storage is not a backup. The array holds the live copy of the data. If someone deletes a folder, or ransomware encrypts it, the array faithfully stores the damage. Backups are covered in Module 44.

### In practice

- Northwind needs a home for shared documents that Windows and Linux computers both open: choose NAS, which is file storage.
- Two Hyper-V hosts in a cluster must reach the same VM disks: choose SAN, which is block storage, because a cluster needs shared disks.
- Ask a Windows server which disks it can see. A SAN disk appears in the list like a local one, and its bus type tells you how it is attached:

```powershell
Get-Disk | Format-Table Number, FriendlyName, BusType, Size, OperationalStatus
```

A row with `BusType` of `iSCSI` or `Fibre Channel` is a SAN disk, while `SATA` or `RAID` is local. Seeing a disk here means the server can format and use it. Seeing nothing means the server is not connected to the storage yet.

- A NAS share is reached by name instead, such as `\\nas01\finance`, and never shows up in `Get-Disk`.

### Common mistakes

- Treating a NAS as if it could provide a raw disk for a database that needs one, or expecting a SAN to share folders without a server in front of it.
- Putting storage traffic on the same switches and subnets as user traffic.
- Buying or building shared storage with one controller, one switch and one cable, so a single failure takes it down.
- Assuming shared storage is a backup. It holds the live copy of the data, so it still needs backups (Module 44).

### Key ideas

- A SAN gives servers raw disks (block storage); a NAS gives them shared folders (file storage).
- Databases, virtual machines and clusters need block storage; shared documents suit a NAS.
- Arrays add redundancy, snapshots, replication and growth, but become a shared dependency.
- Storage traffic belongs on its own switches, cards and subnets.

### Key terms

- **SAN**: a dedicated network that provides block storage to servers.
- **NAS**: a device that shares files over the network.
- **Block storage**: storage presented as a raw disk.
- **File storage**: storage presented as shared folders.
- **Fibre Channel**: a fast network type built for storage.
- **Snapshot**: a saved point in time of the data that the array can restore quickly.

## Lesson 2: iSCSI

Northwind has bought a storage array and wants its file server, HQ-FS01, to use a 100 GB disk from it. The array sits in the server room, and HQ-FS01 has no cable running to it except the ordinary network. **iSCSI** (Internet Small Computer System Interface) solves this. It wraps the commands a computer normally sends to a local disk, such as "read these blocks" and "write these blocks", inside ordinary TCP/IP packets. The disk can then be anywhere on the network, and the server uses it as if it were plugged in. By the end of this lesson you will be able to connect a Windows server to an iSCSI disk, make the connection survive a restart, and explain how access to it is controlled.

### Targets, initiators and names

Every iSCSI conversation has two sides. The **target** is the storage side. It owns the disks and offers them to the network. The **initiator** is the server side. It starts the conversation, asks for a disk and then uses it. Windows Server includes an initiator in the box, so HQ-FS01 needs no extra software.

Each side has a name so that the other can recognise it. This name is the **iSCSI Qualified Name (IQN)**, which looks like `iqn.1991-05.com.microsoft:hq-fs01.corp.example`. The first part says the name follows the iSCSI naming rules, `1991-05` is a date, `com.microsoft` is the organisation that holds the name, and the rest identifies the machine. Windows builds the initiator's IQN from the computer name, so you never type one by hand.

The IQN matters for security. A target does not hand its disks to anyone who asks. The storage administrator lists which initiator IQNs may connect to each target, and the target refuses the rest. This is the first control to set up, so a new server's first job is to tell the storage administrator its IQN.

### How a connection is made

The initiator finds the target in three steps. First comes **discovery**. You give the initiator the **portal** of the storage device, which is its IP address and a TCP port. The default port is **3260**. The initiator contacts the portal and asks which targets it offers to this initiator. The answer is a list of target names.

Second, you **connect** to one of those targets. The initiator logs in, the target checks the initiator's IQN against its access list, and if it is allowed a **session** is created. Third, the target's disks appear in Windows as new disks, just like a USB drive that has been plugged in.

One setting deserves attention here. A connection made without the persistent option is forgotten when the server restarts, and the disk disappears with it. Marking the connection **persistent**, which Windows also calls a favourite target, tells the initiator to reconnect automatically at every start-up. For a file server this is almost always what you want. Also set the iSCSI service (named `MSiSCSI`) to start automatically, because it does the connecting. One more trap catches file servers: if the file-sharing service starts before `MSiSCSI` has reconnected the disk, the shares on that disk are missing after a restart. Microsoft's iSCSI troubleshooting guide fixes it by making the file-sharing service (`LanmanServer`) depend on `MSiSCSI` with `sc.exe config`. The `depend=` option replaces the whole list of dependencies, so look at the current list first with `sc.exe qc LanmanServer` and keep what is there. On a server that lists `SamSS` and `Srv2`, the command is `sc.exe config LanmanServer depend= SamSS/Srv2/MSiSCSI`. Restarting `LanmanServer` by hand brings the shares back in the meantime.

### Keeping iSCSI safe

iSCSI sends disk blocks over a network that may carry other traffic, so security is part of the design. Three controls work together. The target limits which IQNs may connect, as above. The initiator and target can also prove who they are with **CHAP**, the Challenge-Handshake Authentication Protocol. The target sends a random challenge, the initiator answers using a shared secret, and the target checks the answer. The secret itself never crosses the wire. Finally, iSCSI traffic is not encrypted by default, so anyone who can capture packets on the storage network could read the data. The usual defence is to keep iSCSI on its own isolated network, with separate cards, separate switches or VLANs and separate subnets.

Network design also affects speed. The storage vendor will advise on settings, such as **jumbo frames** (larger Ethernet frames that cut overhead). If you turn them on, they must be enabled on every card and switch in the path. One device left at the default breaks the connection in confusing ways.

### Windows as the target

A Windows server can also be the target. The **iSCSI Target Server** role, part of File and Storage Services, stores each disk as a `.vhdx` virtual disk file and maps it to a named target. It is common in labs and small sites, and it lets you practise everything in this module with two virtual machines. A real array does the same job with more speed and more redundancy. Seen from the initiator, the two look the same: you add a portal, you see a target and you connect. Only the administrator of the storage side needs to know which one is behind the portal. You would not choose a Windows target for a busy production database, because the server then becomes the single point of failure and its own disks, network cards and updates limit the speed.

### In practice

Begin on the target. This lab server installs the role, creates a 100 GB virtual disk, creates a target that only HQ-FS01 may use, and maps the disk to it:

```powershell
Install-WindowsFeature -Name FS-iSCSITarget-Server -IncludeManagementTools
New-IscsiVirtualDisk -Path "D:\iSCSIVirtualDisks\LUN1.vhdx" -SizeBytes 100GB
New-IscsiServerTarget -TargetName "FileServers" -InitiatorIds @("IQN:iqn.1991-05.com.microsoft:hq-fs01.corp.example")
Add-IscsiVirtualDiskTargetMapping -TargetName "FileServers" -Path "D:\iSCSIVirtualDisks\LUN1.vhdx"
```

The `-InitiatorIds` value is the access list. Only that IQN may reach the target.

Now move to HQ-FS01, the initiator. Start the service and make it automatic:

```powershell
Set-Service -Name MSiSCSI -StartupType Automatic
Start-Service -Name MSiSCSI
```

Read the server's own IQN, which you give to the storage administrator:

```powershell
(Get-InitiatorPort).NodeAddress
```

Add the portal, then list the targets it offers. If the list is empty, the target does not allow this initiator yet, or TCP 3260 is blocked:

```powershell
New-IscsiTargetPortal -TargetPortalAddress 10.20.50.10
Get-IscsiTarget
```

Connect, keep the connection across restarts, and confirm the session:

```powershell
Get-IscsiTarget | Connect-IscsiTarget -IsPersistent $true
Get-IscsiSession
```

`Get-IscsiSession` showing `IsConnected` as `True` means the login worked. The graphical equivalent is the **iSCSI Initiator** app (`iscsicpl.exe`), with its Discovery and Targets tabs.

### Common mistakes

- Forgetting to make the connection persistent, then finding the disk gone after a restart.
- Letting the target accept every initiator, so any server on the network can reach the disks.
- Running iSCSI on the user network, where traffic competes with everything else and can be read.
- Using a firewall or storage VLAN that blocks TCP port 3260, so discovery finds nothing.

### Key ideas

- The target owns and offers the disks; the initiator connects and uses them.
- IQNs name both sides, and the target uses them as an access list.
- The steps are discovery through a portal (port 3260), connect, session, then a new disk appears.
- Persistent connections and an automatic `MSiSCSI` service keep the disk after a restart.
- Isolate iSCSI on its own network and add CHAP; the traffic is not encrypted by default.

### Key terms

- **Target**: the storage side of an iSCSI connection.
- **Initiator**: the server side of an iSCSI connection.
- **IQN**: the unique name of an initiator or target.
- **Portal**: the IP address and port a target listens on.
- **CHAP**: a challenge-based way to prove the initiator is allowed.
- **Session**: the logged-in connection between an initiator and a target.

## Lesson 3: Multipath I/O

HQ-FS01 now reads and writes its Northwind data on a disk that lives in the array. That convenience brings a new risk. Between the server and the disk sit a network card, a cable, a switch and a port on the array. If any one of them fails, the disk vanishes from the server, and the file shares on it go with it. Each of those parts is a **single point of failure**: one part whose failure stops the whole service. The cure is the one used everywhere in IT, which is to build in a second route. **Multipath I/O (MPIO)** is the Windows feature that uses more than one route, called a **path**, to the same disk. After this lesson you should be able to explain how MPIO works, pick a load-balancing policy and set it up for iSCSI.

### Why two paths need MPIO

Suppose you simply connect the server to the array twice, once from each network card. Each connection is a separate iSCSI session, and each session brings the array's LUN into Windows. A **LUN** (logical unit number) is one disk-sized slice of storage that the array offers, and you will work with LUNs in the next lesson. With two sessions, Windows sees the same disk twice, as if two separate disks had been plugged in. It would let you format each one and write to both. Since both are really the same set of blocks, the two sets of writes overwrite each other and the data is corrupted.

MPIO prevents this. It sits between Windows and the storage drivers, notices that two paths end at the same LUN, and shows Windows **one** disk. Behind that single disk it keeps both paths alive. If one path fails, MPIO quietly sends the traffic down the other path, and the file server never notices.

The part of MPIO that handles the paths is called a **device-specific module (DSM)**. Windows includes the **Microsoft DSM**, which works with most storage arrays that follow the standard. Some storage vendors supply their own DSM to support special features, and then you install theirs instead.

{{visual:mpio-path-failover}}

Follow the diagram from left to right. The server has two network cards, one cabled to Switch A and one to Switch B, and both switches lead to the SAN, which offers one LUN. Watch the traffic flow along both paths, labelled A and B. Then the uplink from Switch A to the SAN breaks. Path B keeps carrying the traffic, and the label "Disk stays online" shows the server never lost its disk.

### What counts as a separate path

MPIO protects you only from the failures that the two paths do not share. A path is a whole chain: the card in the server, its cable, a switch, and the storage port. If both paths use the same switch, a switch failure still takes out both. Two cables into one switch protect only against a cable failure. To be truly redundant, each path should have its own network card, its own cable, its own switch and its own controller port on the array. Northwind uses two storage subnets, `10.20.50.0/24` and `10.20.51.0/24`, so that each path is clearly separate.

### Choosing a load-balancing policy

With two working paths, MPIO has to decide how to use them. The rule it follows is the **load-balancing policy**:

| Policy | How it behaves |
| --- | --- |
| Fail Over Only (FOO) | Uses one path. The others wait and take over only after a failure. |
| Round Robin (RR) | Spreads requests over all paths in turn. |
| Least Queue Depth (LQD) | Sends each request to the path with the fewest requests already waiting. |
| Least Blocks (LB) | Sends each request to the path with the least amount of data waiting. |

Round Robin is a common choice because it uses all the bandwidth that was paid for. Fail Over Only suits arrays where only one controller owns a LUN at a time (an **active/passive** array), because sending traffic through the other controller would be slower or would not work. The array's documentation says which policy it supports, and you should follow it over any general rule.

### Setting it up in the right order

Order matters in this job. MPIO must be installed and told to claim iSCSI disks **before** the second path is connected. Otherwise the second session briefly shows the same disk twice. First, install the Multipath-IO feature. Second, enable automatic claiming of iSCSI devices, which makes MPIO take control of any iSCSI disk that appears. Third, restart, because the feature does not work until then. Fourth, set the default policy. Only then do you connect to the target once from each storage network card, with multipath enabled on each connection, so that Windows knows the sessions belong together.

### In practice

Install the feature, claim iSCSI disks and restart:

```powershell
Install-WindowsFeature -Name Multipath-IO
Enable-MSDSMAutomaticClaim -BusType iSCSI
Restart-Computer
```

After the restart, set Round Robin as the default policy and confirm it:

```powershell
Set-MSDSMGlobalDefaultLoadBalancePolicy -Policy RR
Get-MSDSMGlobalDefaultLoadBalancePolicy
```

Connect to the target from each storage card. The `-InitiatorPortalAddress` is the server's own storage IP on that card, and `-TargetPortalAddress` is the array's address on the same subnet. The addresses here are examples:

```powershell
$target = Get-IscsiTarget
Connect-IscsiTarget -NodeAddress $target.NodeAddress -IsPersistent $true -IsMultipathEnabled $true `
  -InitiatorPortalAddress 10.20.50.21 -TargetPortalAddress 10.20.50.10
Connect-IscsiTarget -NodeAddress $target.NodeAddress -IsPersistent $true -IsMultipathEnabled $true `
  -InitiatorPortalAddress 10.20.51.21 -TargetPortalAddress 10.20.51.10
```

Check the result: two sessions, and one disk with two paths.

```powershell
Get-IscsiSession
mpclaim -s -d
```

`Get-IscsiSession` should list two sessions, one per card. `mpclaim -s -d` is the command-line MPIO tool, and it lists each MPIO disk with its policy. If it shows the disk once, the setup is right. If `Get-Disk` shows the same iSCSI disk twice, MPIO did not claim it, so recheck the feature, the claiming command and the restart.

### Common mistakes

- Connecting two paths before MPIO is installed, which shows the same disk twice.
- Forgetting `-IsMultipathEnabled $true` on the connection, so Windows treats the second session as a different connection.
- Putting both paths through the same switch or the same network card and calling it redundant.
- Choosing a policy the array does not support, which lowers performance or causes errors.

### Key ideas

- A single path is a single point of failure; MPIO adds more paths to one disk.
- Without MPIO, two paths show one LUN as two disks, which risks corruption.
- Paths must be truly separate: card, cable, switch and storage port.
- Policies decide how paths are used: Fail Over Only, Round Robin, Least Queue Depth, Least Blocks.
- Install MPIO, claim iSCSI disks and restart before connecting the second path.

### Key terms

- **MPIO**: Multipath I/O, using several paths to one disk.
- **DSM**: the module that manages the paths to a disk.
- **Path**: one route from a server network card to a storage port.
- **Round Robin**: a policy that spreads traffic across all paths.
- **Fail Over Only**: a policy that uses one path and keeps the rest in reserve.
- **Single point of failure**: one part whose failure stops a whole service.

## Lesson 4: LUNs

HQ-FS01 is connected to the array over two paths, and MPIO shows one disk. But where did that disk come from, and what do you do with it? Northwind's storage administrator carved it out of the array's disks, and the server sees it as a blank, unformatted disk. Nothing can be saved on it until you bring it online, initialise it and format it. This lesson explains what a LUN is, how a server is given access to one, and the Windows steps that turn it into a drive letter. You will also learn the rule that causes the worst storage accidents: never let two servers write to the same NTFS volume.

### What a LUN is

A storage array holds many physical disks, but it does not give those disks to servers one by one. It pools them, adds redundancy, and then carves the pool into pieces of the size you ask for. Each piece is a **LUN**, a logical unit number, so called because each unit is identified by a number. To the server, one LUN looks like one ordinary disk. Northwind's 100 GB LUN for HQ-FS01 might be spread over a dozen physical disks inside the array, but HQ-FS01 sees one 100 GB disk.

The array also decides who may see each LUN. This is **LUN masking**. For iSCSI the mask lists initiator IQNs, and for Fibre Channel it lists the server's **WWN** (a unique worldwide name for the card). A server that is not on the list never sees the LUN. This is what keeps HQ-FS01 away from the database server's LUN.

A LUN can be **thick provisioned**, which reserves all its space in the array at once, or **thin provisioned**, which promises the size but takes real space only as data is written. Thin provisioning saves space because few volumes are ever full. The danger is that several thin LUNs can promise more than the array has. If they all fill up, the array runs out of real space and writes fail. Someone has to watch the array's free space, not just the size each server sees.

### From new disk to usable volume

When a LUN first appears in Windows it is usually **offline**, or online but **not initialised**, with no partition table. Windows is careful here, since an unexpected disk might hold data. The steps are the same as for a local disk, which you learnt in Module 7.

1. Rescan so that Windows notices the new LUN.
2. Bring the disk **online** and make sure it is not read-only.
3. **Initialise** it. This writes a partition table, and for a disk this size you choose **GPT**, the modern style that supports large disks.
4. Create a **partition**, giving it a drive letter.
5. **Format** it with NTFS and a label.

Windows does not choose the disk for you, so the numbers matter. Check the disk number before step 3. A server may have several disks, and `Initialize-Disk` or `Format-Volume` on the wrong one destroys data. Compare the number, size and bus type in `Get-Disk` with what the storage team told you.

### One volume, one server

There is a rule you must remember: **do not give one NTFS volume to two servers at once.** NTFS assumes that one computer controls the disk. Each computer keeps a copy of the file system's records in memory. If two servers both write, each one's picture of the disk goes out of date, and they overwrite each other's data. The result is corruption, often found only after the damage is done.

If two servers need storage, there are two correct answers. Either give each server its own LUN, using LUN masking so that each sees only its own. Or build a **failover cluster**, where the servers are designed to share. A cluster uses **Cluster Shared Volumes (CSV)**, a layer that coordinates which node writes what, so several nodes can use one LUN safely. Hyper-V clusters, such as Northwind's two hosts, use CSV for their VM disks.

### Growing and removing a LUN

Disks fill up. To add space, the storage administrator first extends the LUN on the array. Windows does not change by itself, so you rescan, and the disk now reports more size than its partition uses. Then you extend the partition into that free space. No restart or downtime is needed.

Removing a LUN is the reverse and needs more care. First stop whatever uses the volume. Then take the volume offline or remove its drive letter. Then remove the server's access on the array. Only then is the LUN deleted. Deleting a LUN on the array while a server still has it mounted leaves that server with errors, and any data on the LUN is gone.

### In practice

Rescan so Windows sees the new LUN, then list the iSCSI disks:

```powershell
Update-HostStorageCache
Get-Disk | Where-Object BusType -eq "iSCSI"
```

If the new disk shows `Offline`, or `RAW` as its partition style, it is ready to be set up. Bring it online and writable (disk number 2 here), initialise it with GPT, and create a partition with the drive letter `F:`:

```powershell
Set-Disk -Number 2 -IsOffline $false
Set-Disk -Number 2 -IsReadOnly $false
Initialize-Disk -Number 2 -PartitionStyle GPT
New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter F
```

Format the partition:

```powershell
Format-Volume -DriveLetter F -FileSystem NTFS -NewFileSystemLabel "SharedData"
```

Later, once the storage team has extended the LUN, refresh the disk information and grow the partition to the largest size it can have:

```powershell
Update-Disk -Number 2
$max = (Get-PartitionSupportedSize -DriveLetter F).SizeMax
Resize-Partition -DriveLetter F -Size $max
```

### Common mistakes

- Formatting the wrong disk. Check the number, size and bus type with `Get-Disk` before you run `Initialize-Disk` or `Format-Volume`.
- Presenting the same LUN to two servers that are not in a cluster.
- Letting a thin-provisioned LUN fill the array's real space without anyone watching.
- Deleting a LUN on the array while a server still has the volume mounted.

### Key ideas

- A LUN is one piece of array storage that a server sees as one disk; LUN masking decides who may see it.
- Thin provisioning saves space but needs monitoring; thick reserves it all.
- A new LUN needs rescan, online, initialise (GPT), partition and format.
- Never share one NTFS volume between servers; use separate LUNs or a cluster with CSV.
- Growing is LUN first, then partition; removing is volume first, then access, then the LUN.

### Key terms

- **LUN**: a logical unit, one volume of storage presented by an array.
- **LUN masking**: choosing which servers may see a LUN.
- **Thin provisioning**: using real space only as data is written.
- **GPT**: the modern partition style for large disks.
- **Cluster Shared Volumes**: a way for several clustered servers to use one disk.
- **WWN**: the unique name of a Fibre Channel card, used for LUN masking.

## Lesson 5: Connect a server to shared storage

The earlier lessons each taught one piece: what block storage is, how iSCSI connects a server to it, how MPIO adds a second path, and how a LUN becomes a volume. In real work they happen together, and in a set order, because doing one step too early causes the faults you have already read about. This lesson is the whole job. Northwind has bought a storage array, and you have to connect HQ-FS01 to a new 100 GB LUN over two redundant paths, bring it online as `F:`, and prove that losing one path does not interrupt the data. By the end you will have a procedure you can repeat for the next server.

### The plan, in order

The order is not arbitrary, and each step prepares the next. Check after each step, because a mistake found early is a small fix, while one found after the data is on the disk is not.

1. **Confirm the network.** HQ-FS01 needs two storage network cards, each on its own subnet. Each must be able to reach the array's matching address: `10.20.50.21` to `10.20.50.10`, and `10.20.51.21` to `10.20.51.10`. A simple `Test-NetConnection` to each portal on port 3260 proves it.
2. **Prepare MPIO first.** Install Multipath-IO, turn on automatic claiming for iSCSI and restart. This comes before any connection so that Windows never shows the disk twice (Lesson 3).
3. **Start iSCSI and give the storage administrator the IQN.** Set `MSiSCSI` to start automatically, read the server's IQN and send it to the person who manages the array. They add it to the target's access list and map the LUN to it. Until they do, discovery finds no targets (Lesson 2).
4. **Connect both paths.** Add the target portal, then connect once from each storage card, with multipath enabled and the connection persistent.
5. **Make the disk usable.** Rescan, bring the disk online, initialise it as GPT, create the partition and format it (Lesson 4).
6. **Test failover** before the server goes into use.

Step 6 is the one people skip. It is also the only step that shows whether the redundancy you built actually works.

The list is short, but the reason for the order is worth saying. MPIO comes before the connections because the moment a second session exists without it, Windows shows the same LUN twice. Giving the IQN to the storage administrator comes before connecting because the target refuses unknown initiators, so discovery would return nothing and you would start looking for a network fault that does not exist. And the failover test comes last because it needs the finished volume to carry real traffic.

### Proving the second path works

A redundant path that has never carried traffic is only a guess. Cabling mistakes, a VLAN missing on one switch, or a wrongly configured card can leave the second path dead without any sign until the first one fails. A failover test removes that doubt.

The idea is simple. Start something that writes to the new volume steadily, so you can see whether it is interrupted. Take one path down. If MPIO is working, the writes carry on, the volume stays `Healthy` and `Get-IscsiSession` shows only one connected session. Then bring the path back and confirm both return. Then repeat with the other path, because the second path is the one that was never used, and it is the one most likely to be broken.

Do this on a lab server or inside a **change window**, which is a time agreed with the business when planned work and tests are allowed. If the test goes wrong, it must not catch users in the middle of their work. On a production server, pulling a path in the middle of the day is how a planned test becomes an incident.

### When a step does not work

Each step has a typical failure, and knowing what it looks like saves time. If `Test-NetConnection` to port 3260 fails in step 1, the problem is the network: a wrong address, a missing VLAN or a firewall rule. Nothing about iSCSI itself is wrong yet. If the connection works but `Get-IscsiTarget` is empty in step 3, the network is fine and the target's access list is the likely cause, so check that the IQN the storage administrator entered matches the one you read from the server, character by character.

If `Get-Disk` shows the same iSCSI disk twice after step 4, MPIO did not claim it. Check that the feature is installed, that automatic claiming is on, that you restarted, and that each connection used `-IsMultipathEnabled $true`. If the disk is present but offline and read-only, that is normal for a new LUN, and step 5 deals with it. Work through the failures in this order, because each one rules out a whole layer: network first, then access, then multipath, then the disk.

### Recording what you built

When the test passes, write down the result. Record the target address and IQN, the two paths with their card and portal addresses, the load-balancing policy, the drive letter and the failover test outcome with the date. In a year, when the array is replaced or another administrator inherits HQ-FS01, this record is what lets them rebuild the connection without guessing.

The same plan applies to the next server. Each server needs its own IQN allowed on the target, and its own LUN unless the servers are clustered, as Lesson 4 explained.

### In practice

Check that both paths are connected and active:

```powershell
Get-IscsiSession | Format-Table TargetNodeAddress, InitiatorPortalAddress, IsConnected, IsPersistent
mpclaim -s -d
```

You expect two rows with `IsConnected` and `IsPersistent` both `True`, one for each initiator address.

Start a steady write to the new volume. This adds a timestamp to a file every second for five minutes, so a gap in the file shows an interruption:

```powershell
1..300 | ForEach-Object { Add-Content -Path F:\pathtest.txt -Value (Get-Date); Start-Sleep -Seconds 1 }
```

While it runs, in a second PowerShell window, take one storage card down. This is a lab test:

```powershell
Disable-NetAdapter -Name "Storage1" -Confirm:$false
Get-IscsiSession
Get-Volume -DriveLetter F
```

The write in the first window should carry on without errors, and the volume should stay `Healthy`. One session may show `IsConnected` as `False`. That is the broken path, and the data is still flowing over the other. Bring the card back and check both sessions return:

```powershell
Enable-NetAdapter -Name "Storage1"
Get-IscsiSession
```

Repeat the test with `Storage2`, then open `F:\pathtest.txt`. Timestamps one second apart with no large gap show that the failover caused no interruption.

### Common mistakes

- Skipping the failover test, then finding out in an outage that the second path never worked.
- Testing failover only for the first path. Test each path in turn.
- Taking a path down on a production server during working hours.
- Not recording the target address, IQN and policy, so nobody can rebuild the connection later.

### Key ideas

- The order is network, MPIO, iSCSI service and IQN, both paths, the volume, then the failover test.
- Check after each step, so mistakes are found while they are small.
- A failover test, run on each path in turn, is the only proof the redundancy works.
- Run tests in a lab or a change window, never on a live server in working hours.
- Write down the addresses, IQN, policy and test result for whoever comes next.

### Key terms

- **Failover test**: deliberately breaking one path to prove the other takes over.
- **Redundant paths**: two or more separate routes to the same storage.
- **Persistent connection**: an iSCSI connection that returns after a restart.
- **Change window**: an agreed time when planned work and tests are allowed.
