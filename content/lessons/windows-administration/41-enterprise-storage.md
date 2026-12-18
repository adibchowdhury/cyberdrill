# Module 41: Enterprise Storage

Until now the disks in this path were inside the server or attached to it. In a larger company, servers often share storage that lives in its own device on the network: a **SAN** or a **NAS**. This module explains the difference, shows how a Windows server connects to a SAN over **iSCSI**, how **Multipath I/O (MPIO)** keeps the connection alive when a cable or switch fails, and how a **LUN** becomes a usable volume. The last lesson pulls it together and tests a failover. The commands are real PowerShell from the iSCSI, MPIO and Storage modules, so you can try them in a lab with two virtual machines.

## Lesson 1: SAN vs NAS

Both a SAN and a NAS put storage on the network, but they hand it to servers in different ways. The difference is what the server receives: a raw disk or a shared folder.

### Key ideas
- A **SAN (storage area network)** is a dedicated network that offers **block storage**. The server sees each piece of storage as a local disk, then partitions, formats and manages it with its own operating system. A SAN is typically carried over **Fibre Channel** or over Ethernet using **iSCSI**.
- A **NAS (network attached storage)** offers **file storage**. The NAS runs its own file system and shares folders using a file-sharing protocol: **SMB** for Windows (Module 18) and **NFS** for Linux. The server or client sees a share, not a disk.
- Block storage suits workloads that expect a disk: databases, virtual machine storage and failover clusters. File storage suits shared documents, home folders and department shares.
- A SAN keeps the storage traffic off the normal user network. Using separate switches, separate network cards and separate subnets for storage keeps heavy disk traffic from slowing everyone down and keeps the storage network private.
- Storage arrays add services a single server disk cannot: redundancy (RAID inside the array), snapshots, replication to another site and growth by adding shelves of disks.
- A Windows server can be on either side. **File Server** with SMB shares is a simple NAS. The **iSCSI Target Server** role makes a Windows server behave like a small SAN.
- Storage is a shared dependency. If a shared array fails, every server using it is affected, so storage design always includes redundancy.

### In practice
- A department needs a place for shared documents that Windows and Linux computers both open: choose NAS (file storage).
- Two Hyper-V hosts in a cluster must both reach the same VM disks: choose SAN (block storage), because the cluster needs shared disks.
- List the disks a Windows server can see. A SAN disk appears in this list like a local disk, with a bus type of `iSCSI` or `Fibre Channel`:

```powershell
Get-Disk | Format-Table Number, FriendlyName, BusType, Size, OperationalStatus
```

- A NAS share is reached by name instead, such as `\\nas01\finance`, as in Module 18.

### Common mistakes
- Treating a NAS as if it could provide a raw disk for a database that needs one, or expecting a SAN to share folders without a server in front of it.
- Putting storage traffic on the same switches and subnets as user traffic.
- Buying or building shared storage with one controller, one switch and one cable, so a single failure takes it down.
- Assuming shared storage is a backup. It holds the live copy of the data, so it still needs backups (Module 44).

### Key terms
- **SAN**: a dedicated network that provides block storage to servers.
- **NAS**: a device that shares files over the network.
- **Block storage**: storage presented as a raw disk.
- **File storage**: storage presented as shared folders.
- **Fibre Channel**: a fast network type built for storage.

## Lesson 2: iSCSI

**iSCSI** carries disk commands over an ordinary IP network. It lets a server use a disk that sits in a storage device on the network, using the Ethernet equipment you already know.

### Key ideas
- The storage side is the **target**: it owns the disks and offers them. The server side is the **initiator**: it connects and uses them. A Windows Server includes an initiator in the box.
- Every initiator and target has a name called an **iSCSI Qualified Name (IQN)**, such as `iqn.1991-05.com.microsoft:hq-fs01.corp.example`. The target uses the initiator's IQN to decide which servers may connect.
- The initiator first finds the target by its **portal**: an IP address and a TCP port, by default **3260**. This is called **discovery**. The initiator then **connects** to a target it found and a **session** is created.
- Mark a connection as **persistent** (a favorite target), so it reconnects after a restart. Without that, the disk disappears at every reboot.
- Security: use **CHAP** authentication, restrict which IQNs may reach each target, and keep iSCSI on a separate, isolated storage network. iSCSI traffic is not encrypted by default, so the network itself must be trusted.
- Use **dedicated network cards** for storage, on their own subnets, and a switch configuration the storage vendor recommends (often with jumbo frames turned on end to end, but only if every device in the path supports them).
- A Windows server can be the target too. The **iSCSI Target Server** role (part of File and Storage Services) stores each disk as a `.vhdx` file and maps it to a target.

### In practice
- Make a Windows server the target (a lab storage server): install the role, create a virtual disk, create a target that allows a given initiator and map them:

```powershell
Install-WindowsFeature -Name FS-iSCSITarget-Server -IncludeManagementTools
New-IscsiVirtualDisk -Path "D:\iSCSIVirtualDisks\LUN1.vhdx" -SizeBytes 100GB
New-IscsiServerTarget -TargetName "FileServers" -InitiatorIds @("IQN:iqn.1991-05.com.microsoft:hq-fs01.corp.example")
Add-IscsiVirtualDiskTargetMapping -TargetName "FileServers" -Path "D:\iSCSIVirtualDisks\LUN1.vhdx"
```

- On the server that will use the storage (the initiator), start the service and make it start automatically:

```powershell
Set-Service -Name MSiSCSI -StartupType Automatic
Start-Service -Name MSiSCSI
```

- Look up the initiator's own IQN, which you give to the storage administrator:

```powershell
(Get-InitiatorPort).NodeAddress
```

- Add the target's portal (discovery), then list what it offers:

```powershell
New-IscsiTargetPortal -TargetPortalAddress 10.20.50.10
Get-IscsiTarget
```

- Connect to the target and keep the connection after restarts:

```powershell
Get-IscsiTarget | Connect-IscsiTarget -IsPersistent $true
Get-IscsiSession
```

The graphical way to do the same thing is the **iSCSI Initiator** app (`iscsicpl.exe`), with its Discovery and Targets tabs.

### Common mistakes
- Forgetting to make the connection persistent, then finding the disk gone after a restart.
- Letting the target accept every initiator, so any server on the network can reach the disks.
- Running iSCSI on the user network, where traffic competes with everything else and can be read.
- Using a firewall or storage VLAN that blocks TCP port 3260, so discovery finds nothing.

### Key terms
- **Target**: the storage side of an iSCSI connection.
- **Initiator**: the server side of an iSCSI connection.
- **IQN**: the unique name of an initiator or target.
- **Portal**: the IP address and port a target listens on.
- **CHAP**: a challenge-based way to prove the initiator is allowed.

## Lesson 3: Multipath I/O

A single path from server to storage has single points of failure: the network card, the cable, the switch and the storage port. **Multipath I/O (MPIO)** uses more than one path, so the loss of one does not take the disk away.

{{visual:mpio-path-failover}}

### Key ideas
- With two paths and no MPIO, Windows would see the same LUN twice, as two separate disks, and could corrupt it. MPIO makes Windows recognise that both paths lead to one disk and show it **once**.
- MPIO is a Windows feature. The **Microsoft Device Specific Module (DSM)** is the part that manages the paths for most standard storage. Some storage vendors supply their own DSM.
- A **load balancing policy** decides how traffic uses the paths:
  - **Fail Over Only (FOO)**: one path is used and the others wait as standby.
  - **Round Robin (RR)**: traffic is spread across all paths in turn.
  - **Least Queue Depth (LQD)**: each request goes to the path with the fewest requests waiting.
  - **Least Blocks (LB)**: each request goes to the path with the fewest data blocks waiting.
- Each path should be truly separate: its own network card, its own cable, its own switch and its own storage controller port. Two cables to the same switch protect only against a cable failure.
- Installing the feature needs a **restart**. Tell Windows to claim iSCSI disks for MPIO, then connect each path to the target with multipath enabled.
- Use the storage vendor's guidance on policy. Many arrays prefer Round Robin, and some active/passive arrays need Fail Over Only.

### In practice
- Install the feature, then turn on automatic claiming for iSCSI disks and restart:

```powershell
Install-WindowsFeature -Name Multipath-IO
Enable-MSDSMAutomaticClaim -BusType iSCSI
Restart-Computer
```

- After the restart, set the default policy to Round Robin and confirm it:

```powershell
Set-MSDSMGlobalDefaultLoadBalancePolicy -Policy RR
Get-MSDSMGlobalDefaultLoadBalancePolicy
```

- Connect to the target once from each storage network card (the initiator address is the server's own storage IP), with multipath enabled. Replace the example addresses with your own:

```powershell
$target = Get-IscsiTarget
Connect-IscsiTarget -NodeAddress $target.NodeAddress -IsPersistent $true -IsMultipathEnabled $true `
  -InitiatorPortalAddress 10.20.50.21 -TargetPortalAddress 10.20.50.10
Connect-IscsiTarget -NodeAddress $target.NodeAddress -IsPersistent $true -IsMultipathEnabled $true `
  -InitiatorPortalAddress 10.20.51.21 -TargetPortalAddress 10.20.51.10
```

- Check that there are two sessions and one disk with two paths:

```powershell
Get-IscsiSession
mpclaim -s -d
```

### Common mistakes
- Connecting two paths before MPIO is installed, which shows the same disk twice.
- Forgetting `-IsMultipathEnabled $true` on the connection, so Windows treats the second session as a different connection.
- Putting both paths through the same switch or the same network card and calling it redundant.
- Choosing a policy the array does not support, which lowers performance or causes errors.

### Key terms
- **MPIO**: Multipath I/O, using several paths to one disk.
- **DSM**: the module that manages the paths to a disk.
- **Path**: one route from a server network card to a storage port.
- **Round Robin**: a policy that spreads traffic across all paths.
- **Fail Over Only**: a policy that uses one path and keeps the rest in reserve.

## Lesson 4: LUNs

A **LUN (logical unit number)** is one slice of storage that the array presents to servers. To the server it looks like one disk. This lesson is about turning a new LUN into a volume you can use, and about who is allowed to use it.

### Key ideas
- The storage array groups its physical disks into a pool, and carves out LUNs of the sizes you ask for. The array administrator decides which servers may see which LUN. This is called **LUN masking**, and it is done by IQN (for iSCSI) or by WWN (for Fibre Channel).
- A LUN may be **thin provisioned**, which promises more space than is really used and takes it as data is written. It saves space, but the array can run out of real space, so monitor it. A **thick** (fully provisioned) LUN reserves all its space at the start.
- A new LUN appears in Windows as a new disk, normally **offline** or **not initialised**. You bring it online, initialise it with **GPT** (the right style for large disks), create a partition and format it, the same steps as for a local disk (Module 7).
- **Do not give one NTFS volume to two servers at once.** NTFS is not built for several servers writing to the same disk, and doing it corrupts the data. Either give each server its own LUN, or use a **failover cluster**, whose cluster file system (Cluster Shared Volumes) is built for shared disks.
- To grow a volume, the storage administrator extends the LUN, then you rescan the disks and extend the partition in Windows.
- Taking a LUN away from a server needs care: unmount it (take the volume offline), remove it from the server's access, and only then delete it on the array.

### In practice
- Rescan so Windows sees the new LUN, then list the disks:

```powershell
Update-HostStorageCache
Get-Disk | Where-Object BusType -eq "iSCSI"
```

- Bring the new disk online and make it writable (here disk number 2), initialise it, and create a partition with the drive letter `F:`:

```powershell
Set-Disk -Number 2 -IsOffline $false
Set-Disk -Number 2 -IsReadOnly $false
Initialize-Disk -Number 2 -PartitionStyle GPT
New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter F
```

- Format it:

```powershell
Format-Volume -DriveLetter F -FileSystem NTFS -NewFileSystemLabel "SharedData"
```

- After the storage team extends the LUN, extend the partition to use the new space:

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

### Key terms
- **LUN**: a logical unit, one volume of storage presented by an array.
- **LUN masking**: choosing which servers may see a LUN.
- **Thin provisioning**: using real space only as data is written.
- **GPT**: the modern partition style for large disks.
- **Cluster Shared Volumes**: a way for several clustered servers to use one disk.

## Lesson 5: Connect a server to shared storage

This lesson brings the module together. The job: connect a file server to new iSCSI storage with two redundant paths, bring the LUN online as a volume, and prove that losing one path does not interrupt the data.

### Key ideas
- Do the steps in order, and check after each one. A mistake found early is easy to fix.
  1. Confirm the network: two storage network cards, each on its own subnet, and each able to reach the target's matching address.
  2. Install **Multipath-IO**, turn on automatic claiming for iSCSI and restart.
  3. Start the iSCSI service and make it automatic. Give the storage administrator the server's IQN.
  4. Add the target portal, connect from both storage cards with multipath enabled and persistent.
  5. Bring the new disk online, initialise it, create the partition and format it.
  6. **Test failover** before the server goes into use.
- A failover test proves the redundancy works. Start a steady read or write to the volume, take one path down, and confirm the volume stays online and the work continues. Then bring the path back and confirm both are active again.
- Write down the result: which paths exist, the policy in use and the failover test outcome. The next administrator needs it.
- The same plan applies to the second server. Each server needs its own IQN allowed on the target, and its own LUN unless the servers are clustered.

### In practice
- Check both paths are connected and active:

```powershell
Get-IscsiSession | Format-Table TargetNodeAddress, InitiatorPortalAddress, IsConnected, IsPersistent
mpclaim -s -d
```

- Start a steady write to the new volume so you can see whether it is interrupted:

```powershell
1..300 | ForEach-Object { Add-Content -Path F:\pathtest.txt -Value (Get-Date); Start-Sleep -Seconds 1 }
```

- While that runs, take one storage network card down (this is a lab test, never do it on a live server without a change window):

```powershell
Disable-NetAdapter -Name "Storage1" -Confirm:$false
Get-IscsiSession
Get-Volume -DriveLetter F
```

- The write should carry on and the volume should stay `Healthy`. Bring the card back and check both sessions return:

```powershell
Enable-NetAdapter -Name "Storage1"
Get-IscsiSession
```

### Common mistakes
- Skipping the failover test, then finding out in an outage that the second path never worked.
- Testing failover only for the first path. Test each path in turn.
- Taking a path down on a production server during working hours.
- Not recording the target address, IQN and policy, so nobody can rebuild the connection later.

### Key terms
- **Failover test**: deliberately breaking one path to prove the other takes over.
- **Redundant paths**: two or more separate routes to the same storage.
- **Persistent connection**: an iSCSI connection that returns after a restart.
- **Change window**: an agreed time when planned work and tests are allowed.
