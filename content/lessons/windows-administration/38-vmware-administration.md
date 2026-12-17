# Module 38: VMware Administration

Module 37 covered Hyper-V, the hypervisor that ships with Windows Server. Many companies run **VMware vSphere** instead, and a Windows administrator will meet it on the job. VMware's hypervisor is **ESXi**, its management server is **vCenter Server**, and the pieces work the same way as the ideas from Module 36: hosts run VMs, VMs live on shared storage, and snapshots and clones protect and copy them. In this module you will learn the vocabulary, find your way around the consoles, read datastore usage, clean up snapshots safely and manage the life of a virtual machine. Commands use **VMware PowerCLI**, VMware's PowerShell module, so the skills you built in Modules 5 and 20 carry over.

Product names, editions and licensing in the VMware world have changed several times, so check VMware's current documentation for what your company runs. The concepts below do not change.

## Lesson 1: ESXi hosts

**ESXi** is a bare-metal hypervisor. You install it directly on a physical server, with no general-purpose operating system underneath. It is small, and its only job is to run virtual machines.

### Key ideas
- ESXi is installed from an ISO onto the server, usually onto a small boot device. After the first boot you see the **Direct Console User Interface (DCUI)**, a text screen where you set the root password, the management network and the host name.
- Each host has a **management network**: a VMkernel adapter (named `vmk0` by default) with an IP address that you use to reach the host. Give it a fixed address and a DNS name.
- The host serves its own web console, the **ESXi Host Client**, at `https://<host name>/ui`. You can manage a single host with it even when no vCenter exists.
- The `root` account is the local administrator. Use it for setup and for emergencies, and manage everything else through named accounts or vCenter.
- **SSH** and the **ESXi Shell** are off by default. Turn them on only when you need them, and turn them off again.
- A host is **connected** to the network through **virtual switches** and **port groups**, the same idea as the virtual switches in Module 37. Physical network cards on the host are called **vmnics**.
- To patch or repair a host you place it in **maintenance mode**. Running VMs must first be moved off (in a cluster, vCenter can do this for you) or shut down.
- Check the hardware against the **VMware Compatibility Guide** before installing. An unsupported server or storage controller can cause problems that are hard to diagnose.

### In practice
- With SSH enabled, `esxcli` is the command-line tool on the host:

```bash
esxcli system version get
esxcli network ip interface ipv4 get
esxcli network nic list
esxcli storage filesystem list
```

- List the VMs registered on a host:

```bash
vim-cmd vmsvc/getallvms
```

- Install PowerCLI on an administrator's computer, then connect to a host:

```powershell
Install-Module -Name VMware.PowerCLI -Scope CurrentUser
Connect-VIServer -Server esx01.example.com -User root
```

- Read the host's state and put it in maintenance mode:

```powershell
Get-VMHost | Select-Object Name, ConnectionState, PowerState, Version
Set-VMHost -VMHost esx01.example.com -State Maintenance
```

If PowerCLI complains about an untrusted certificate in a lab, the fix is to install a certificate your computer trusts. Disabling the check with `Set-PowerCLIConfiguration -InvalidCertificateAction Ignore` is acceptable only on a test network.

### Common mistakes
- Leaving the management network on a DHCP address, so the host moves and vCenter loses it.
- Leaving SSH switched on after a repair.
- Putting a host in maintenance mode with VMs still running on it and then wondering why the task waits.
- Installing on hardware that is not in the compatibility guide.

### Key terms
- **ESXi**: VMware's bare-metal hypervisor.
- **DCUI**: the text console on the host's screen used for first setup.
- **VMkernel adapter**: a virtual network interface the host uses for management and other host traffic.
- **Maintenance mode**: a state in which a host runs no VMs, so it is safe to patch or restart.

## Lesson 2: vCenter

One host is easy to manage by hand. Ten hosts are not. **vCenter Server** is the management server that connects to many ESXi hosts and treats them as one environment.

### Key ideas
- vCenter usually runs as an appliance: a prebuilt Linux virtual machine called the **vCenter Server Appliance (VCSA)**. Windows administrators manage it through a web browser, not by logging on to Windows.
- You work in the **vSphere Client**, the web console of vCenter. Its left pane is the **inventory**, a tree of datacenters, clusters, hosts, folders and VMs.
- A **datacenter** is the top container. A **cluster** is a group of hosts managed as a pool of CPU and memory. Folders keep a large inventory tidy.
- Cluster features make the environment resilient: **vMotion** moves a running VM from one host to another with no downtime, **High Availability (HA)** restarts VMs on other hosts after a host fails, and **DRS** balances load. They need shared storage, a network between the hosts and the right licensing.
- vCenter signs users in through **vCenter Single Sign-On**. The default domain is `vsphere.local`, and it can use Active Directory as an identity source, so your administrators sign in with their domain accounts.
- Access uses **roles** and **permissions** set on inventory objects. Give people the least access they need, for example a role that can power VMs on and off but not delete them.
- vCenter records **tasks**, **events** and **alarms**. A task is an action in progress, an event is something that happened, and an alarm is a condition that needs attention, such as a datastore running low on space.
- vCenter must be healthy for management to work, but VMs keep running if it is down. Back it up and keep its clock, DNS and certificates correct.

### In practice
- Connect PowerCLI to vCenter instead of to one host, then look around:

```powershell
Connect-VIServer -Server vcenter.example.com
Get-Datacenter
Get-Cluster | Select-Object Name, HAEnabled, DrsEnabled
Get-VMHost | Select-Object Name, ConnectionState, NumCpu, MemoryTotalGB
```

- Find VMs that are powered on, with their host:

```powershell
Get-VM | Where-Object PowerState -eq 'PoweredOn' | Select-Object Name, VMHost
```

- Check recent events for a VM while troubleshooting:

```powershell
Get-VIEvent -Entity (Get-VM -Name app01) -MaxSamples 20 | Select-Object CreatedTime, FullFormattedMessage
```

- In the vSphere Client, open **Monitor**, then **Issues and alarms** on any object to see active alarms.

### Common mistakes
- Treating vCenter as optional and changing hosts directly one by one, which leaves them out of step.
- Giving every administrator the built-in Administrator role.
- Forgetting that vCenter depends on DNS and time. Wrong time or broken name resolution breaks sign-in and host connections.
- Assuming vMotion works anywhere. It needs compatible hosts and a network the hosts share.

### Key terms
- **vCenter Server**: the management server for ESXi hosts.
- **VCSA**: the vCenter Server Appliance, vCenter delivered as a virtual machine.
- **Cluster**: a group of hosts managed together.
- **vMotion**: moving a running VM between hosts with no downtime.

## Lesson 3: Datastores

A **datastore** is a logical container for VM files. VMs never see where the storage really is, which keeps them portable between hosts.

### Key ideas
- Datastores come in several types. **VMFS** is VMware's own file system, placed on a block device such as a SAN LUN or a local disk. **NFS** datastores use a file share on a storage system. **vSAN** pools the local disks of the hosts in a cluster. The type decides what the datastore can do, but the VMs on it look the same.
- Every VM is a folder on a datastore. The main files are the **`.vmx`** configuration file, one or more **`.vmdk`** virtual disks, the **`.nvram`** firmware settings, a **`.vswp`** swap file, and logs.
- **Provisioning** sets how a virtual disk uses space. A **thin** disk takes only the space it has written to and grows. A **thick** disk takes its full size at once. Thin saves space but lets you promise more than you have, which is called **overcommitting**.
- Because thin disks grow, a datastore can fill up without anyone adding a VM. A full datastore pauses VMs that need to write, which is an outage.
- Snapshots also grow (Lesson 4), and so do swap files for powered-on VMs. The `.vswp` file is created at power-on and is as big as the VM's memory that is not reserved.
- vCenter has built-in alarms for datastore usage. The defaults warn at roughly 75% used and turn critical at roughly 85%, so check the values on your system and treat both as signs to act.
- A datastore is shared by every VM on it. Free space is a shared resource, so one VM's growth affects the others.
- Keep a healthy amount of free space, commonly cited as around 20%, so snapshots, new VMs and maintenance have room.

### In practice
- See each datastore's size and free space:

```powershell
Get-Datastore | Select-Object Name, Type, CapacityGB, FreeSpaceGB |
  Sort-Object FreeSpaceGB
```

- Find which VMs use the most space on a datastore:

```powershell
Get-Datastore -Name DS01 | Get-VM |
  Select-Object Name, UsedSpaceGB, ProvisionedSpaceGB |
  Sort-Object UsedSpaceGB -Descending
```

- Compare **used** with **provisioned**. A large gap means thin disks that can still grow.
- In the vSphere Client, select the datastore and open **Files** to browse VM folders. Delete nothing here by hand. Removing a `.vmdk` that a VM or snapshot still points to corrupts that VM, so always remove disks and VMs through vCenter.
- On a host, `esxcli storage filesystem list` shows mounted datastores with size and free space.

### Common mistakes
- Overcommitting thin disks with no one watching free space.
- Deleting files by hand in the datastore browser.
- Ignoring a warning alarm until it becomes critical.
- Putting every VM on one datastore, so a single full datastore stops everything.

### Key terms
- **Datastore**: a container on shared or local storage that holds VM files.
- **VMFS**: VMware's cluster-aware file system for block storage.
- **Thin provisioning**: allocating disk space only as data is written.
- **Overcommitment**: promising more storage than physically exists.

## Lesson 4: Snapshots

A **snapshot** freezes a VM's state at one moment so you can return to it. It is a safety net for a change you are about to make, not a backup.

### Key ideas
- When you take a snapshot, ESXi stops writing to the VM's existing disk and sends new writes to a **delta disk**. The original disk becomes read-only at that point in time. Each snapshot in a chain adds another delta disk.
- A snapshot can also include the VM's **memory**, which lets you revert to a running state. Memory snapshots take longer and need space for the memory contents.
- A snapshot can **quiesce** the guest, which asks VMware Tools to pause file system activity so the disk is consistent. Use it for servers with databases or Active Directory, where supported.
- **Revert** returns the VM to the snapshot and throws away changes made since. **Delete** is the confusing word: it merges the changes into the parent disk and keeps them, then removes the snapshot. Delete does not undo anything.
- Delta disks grow as the VM writes. A snapshot left for weeks can become very large, slow the VM and fill the datastore.
- Deleting a large snapshot takes time and extra space, because the delta data is merged into the parent. Make sure the datastore has room before you start.
- VMware's guidance is to keep snapshots only briefly, for days and not weeks, and to avoid long chains.
- A snapshot lives on the same datastore as the VM. If the datastore is lost, both are lost. Snapshots do not replace backups.
- Sometimes vCenter shows **Virtual machine disks consolidation is needed**. This means delta disks are left over after a snapshot delete, and you run **Consolidate** to merge them.
- Do not take snapshots of VMs that use certain features, such as some shared disk setups. Check the documentation first. And do not snapshot a domain controller carelessly, because reverting one can cause replication problems (Module 25).

### In practice
- List every snapshot with its age and size:

```powershell
Get-VM | Get-Snapshot |
  Select-Object VM, Name, Created, SizeGB |
  Sort-Object Created
```

- Take a snapshot before a change, without memory, with a short description:

```powershell
New-Snapshot -VM app01 -Name "Before patching" -Description "Change 1234, remove after 24h" -Memory:$false -Quiesce:$true
```

- Delete snapshots older than seven days. Review the list first, then remove:

```powershell
$old = Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-7) }
$old | Select-Object VM, Name, Created, SizeGB
$old | Remove-Snapshot -Confirm:$true
```

- If vCenter reports that consolidation is needed, run it from the VM's **Snapshots** menu, or with PowerCLI:

```powershell
(Get-VM -Name app01).ExtensionData.ConsolidateVMDisks()
```

- Before deleting, ask whoever owns the VM whether they still need the snapshot. A snapshot might be the only copy of a state someone wants.

### Common mistakes
- Using snapshots as a backup.
- Leaving a snapshot after a change "just in case" and forgetting it.
- Choosing **Revert** when you meant **Delete**, and losing the work done since.
- Deleting a big snapshot on a nearly full datastore, which can fill it completely during the merge.
- Chaining many snapshots on a busy database server.

### Key terms
- **Snapshot**: a saved point-in-time state of a VM's disks, and optionally its memory.
- **Delta disk**: the file that holds changes made after a snapshot.
- **Quiesce**: pause guest file system activity so a snapshot is consistent.
- **Consolidation**: merging leftover delta disks back into the base disk.

## Lesson 5: Manage virtual machines

Day-to-day VMware work is mostly managing VMs: building them, changing them, moving them and shutting them down properly.

### Key ideas
- **VMware Tools** is software installed in the guest. It improves drivers and lets the host shut down the guest cleanly, read its IP address and quiesce for snapshots. On Linux guests, use `open-vm-tools`. A VM whose status shows Tools not running limits what you can do.
- Power operations differ. **Shut Down Guest** and **Restart Guest** go through the guest operating system and need VMware Tools. **Power Off** and **Reset** are like pulling the power cord, and can leave the guest damaged. Use them only when the guest has stopped responding.
- A VM's **hardware version** (also called compatibility level) decides which virtual hardware features it has. Upgrade it only when needed, and only after taking a snapshot.
- Many CPU, memory and disk changes need the VM powered off. Some, such as **hot add** of memory or disks, work while it runs if the guest supports them and the VM is set up for it.
- Growing a virtual disk is easy, but the guest must then extend its own partition and volume (Module 7). Shrinking a disk is not supported in the same way, so size carefully.
- A **template** is a master VM that you cannot power on, used to deploy identical VMs quickly. A **clone** is a copy of an existing VM. Run **Sysprep** or a customization specification so cloned Windows machines get unique names and SIDs.
- **Storage vMotion** moves a VM's files from one datastore to another while the VM keeps running. It is how you free up a full datastore or retire old storage. It needs enough free space on the target datastore.
- Use naming standards, folders and notes on VMs so the inventory is understandable to the next administrator. A VM with no owner and no notes is the one that nobody dares delete.
- Before removing a VM, power it off and wait a safe period. **Remove from Inventory** only forgets the VM, and **Delete from Disk** erases its files.

### In practice
- Create a VM in the vSphere Client with **Actions, New Virtual Machine**. You choose the name, the host or cluster, the datastore, the guest operating system, CPU, memory, disk and network, then attach an ISO to install from.
- Shut a VM down cleanly, then power it on:

```powershell
Shutdown-VMGuest -VM app01 -Confirm:$false
Start-VM -VM app01
```

- Check whether VMware Tools is running in every VM:

```powershell
Get-VM | Select-Object Name, @{N='Tools';E={$_.ExtensionData.Guest.ToolsRunningStatus}}
```

- Change CPU and memory on a powered-off VM:

```powershell
Set-VM -VM app01 -NumCpu 4 -MemoryGB 16 -Confirm:$false
```

- Move a VM to another datastore while it runs. This is a Storage vMotion:

```powershell
Move-VM -VM app01 -Datastore (Get-Datastore -Name DS02)
```

- Clone a VM from a template:

```powershell
New-VM -Name app02 -Template (Get-Template -Name "Win2025-Base") -VMHost esx01.example.com -Datastore DS02
```

- Finish by documenting what you found: hosts, datastores, free space, snapshots removed and VMs moved. A short note saves the next person hours.

### Common mistakes
- Choosing **Power Off** on a healthy VM instead of a guest shutdown.
- Cloning a Windows VM and leaving the same name and SID, which breaks domain membership.
- Moving a VM to a datastore that does not have room for it.
- Choosing **Delete from Disk** when the VM only needed to be removed from the inventory.
- Skipping documentation, so nobody knows why a VM exists.

### Key terms
- **VMware Tools**: guest software for drivers, clean shutdown and status reporting.
- **Template**: a master VM image used to deploy new VMs.
- **Clone**: a copy of a VM.
- **Storage vMotion**: moving a running VM's files to another datastore.
