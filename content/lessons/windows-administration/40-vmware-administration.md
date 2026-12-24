# Module 40: VMware Administration

Module 39 covered Hyper-V, the hypervisor that ships with Windows Server. Many companies run **VMware vSphere** instead, and a Windows administrator will meet it on the job. VMware's hypervisor is **ESXi**, its management server is **vCenter Server**, and the pieces work the same way as the ideas from Module 38: hosts run VMs, VMs live on shared storage, and snapshots and clones protect and copy them. In this module you will learn the vocabulary, find your way around the consoles, read datastore usage, clean up snapshots safely and manage the life of a virtual machine. Commands use **VMware PowerCLI**, VMware's PowerShell module, so the skills you built in Modules 5 and 20 carry over.

Product names, editions and licensing in the VMware world have changed several times, so check VMware's current documentation for what your company runs. The concepts below do not change.

## Lesson 1: ESXi hosts

Imagine you have just joined a company whose servers run on VMware. Someone hands you a new physical server and says, "Get it ready to run virtual machines." You need to know what goes on that machine, how to give it a network identity, how to reach it afterwards, and how to take it out of service safely for repairs. This lesson follows one new server, which we will call `esx01` and give the address `10.0.20.11`, from the box to a managed host. By the end you will be able to describe what ESXi is, do its first setup, reach it from a browser, a command line and PowerCLI, and place it in maintenance mode.

### What ESXi is and why it has no Windows underneath

A **hypervisor** is the software that divides one physical computer into several virtual machines, as Module 38 described. **ESXi** is VMware's hypervisor, and it is a **bare-metal** one: you install it directly onto the server's hardware, with no general-purpose operating system such as Windows Server underneath. This is the main difference from running Hyper-V on a Windows installation that you also log on to. ESXi is small, and its only job is to start virtual machines, give them memory, processor time, storage and network access, and keep them apart from each other.

Because there is no desktop, there is no place to install antivirus, browse the web or run ordinary applications on the host. That is on purpose. A smaller system has fewer things to patch and fewer ways to break. Your own work goes into the virtual machines, which run the operating systems and applications your users need.

### First setup at the console

You install ESXi from an ISO image, often onto a small internal disk or a pair of mirrored boot devices. After the first start, the server's screen shows the **Direct Console User Interface**, or **DCUI**: a plain text menu on the server's own screen or remote management console. Press F2 to sign in as `root` and choose what to configure. Three settings matter on day one.

First, set a strong password for the `root` account, the local administrator of the host. Second, configure the **management network**. This is a **VMkernel adapter**, a virtual network interface that belongs to the host itself rather than to a virtual machine, and by default it is named `vmk0`. It carries the traffic you use to reach and manage the host. Give it a fixed IP address, here `10.0.20.11`, the subnet mask and default gateway. If you leave it on DHCP, the address can change, and the management server you meet in the next lesson will lose the host. Third, set the host name and DNS servers, so that `esx01.example.com` resolves to that address. Names matter here because later tools connect by name and check certificates against it.

### Reaching a host: browser, command line and PowerCLI

Once the management network works, every host serves its own web console, the **ESXi Host Client**, at `https://esx01.example.com/ui`. You sign in as `root` and can create and power on VMs, look at storage and networking, and read logs. This is how you manage a single host when no management server exists, and how you get in when that server is down.

For scripting you use two tools. The first is `esxcli`, a command-line tool that runs on the host itself. To use it you need a shell on the host, which means turning on **SSH** or the **ESXi Shell**. Both are switched off by default, which is a sensible security choice, so switch SSH on only for the time you need it and off again afterwards. The second tool is **VMware PowerCLI**, a module for PowerShell that runs on your own administrator computer and talks to the host over the network. You already know PowerShell from earlier modules, so PowerCLI reads naturally: `Connect-VIServer` signs in, and commands such as `Get-VMHost` return objects you can filter and format like any others.

### How a host connects virtual machines to the network

A virtual machine has a virtual network card, and something must connect it to the real network. On an ESXi host that something is a **virtual switch**, the same idea as the one you met in Module 39. The physical network cards of the server appear to ESXi as **vmnics**, named `vmnic0`, `vmnic1` and so on, and the switch uses them as its uplinks to the real network.

Virtual machines do not plug into the switch directly. They join a **port group**, which is a named set of settings on the switch, such as a VLAN number. A fresh host has a switch called `vSwitch0` with a port group named `Management Network` for `vmk0` and one named `VM Network` for virtual machines. When you later build more port groups for servers and users, a VM's network is chosen simply by picking the port group name. If a VM cannot reach anything, check that its port group exists on the host, that it has the right VLAN, and that the vmnic uplink is connected.

### Maintenance mode: making a host safe to repair

Sooner or later you must patch the host, replace a part or restart it. A host that is running virtual machines cannot simply be restarted without stopping them. **Maintenance mode** is the state that prepares a host for this: it runs no virtual machines and accepts no new ones. When you ask for it, the host waits until every VM has left it. In a cluster managed by vCenter, VMs can be moved off automatically with vMotion, which you will meet in the next lesson. On a standalone host you must shut the VMs down or move them yourself, and the task waits until you do. That wait is the most common reason an administrator thinks maintenance mode is stuck.

Finally, check your hardware before you install. VMware publishes a **Compatibility Guide** that lists the server models, network cards and storage controllers it supports. Unsupported hardware may install and then misbehave in ways that are very hard to diagnose.

### In practice

- With SSH enabled, `esxcli` reads the host's state. The first command shows the ESXi version, the second shows the management IP settings, the third lists the physical network cards with their link state, and the fourth lists mounted datastores with size and free space:

```bash
esxcli system version get
esxcli network ip interface ipv4 get
esxcli network nic list
esxcli storage filesystem list
```

- List the VMs registered on this host. The first column of the output is each VM's ID:

```bash
vim-cmd vmsvc/getallvms
```

- Install PowerCLI on your administrator computer, then connect to the host:

```powershell
Install-Module -Name VMware.PowerCLI -Scope CurrentUser
Connect-VIServer -Server esx01.example.com -User root
```

- Read the host's state, then place it in maintenance mode. In a cluster whose DRS automation is fully automated, `Set-VMHost` relocates the powered-on VMs for you. If the cluster is not fully automated, the VMs must be moved or powered off first, and PowerCLI then needs the `-RunAsync` parameter, or it returns an error:

```powershell
Get-VMHost | Select-Object Name, ConnectionState, PowerState, Version
Set-VMHost -VMHost esx01.example.com -State Maintenance
```

If PowerCLI complains about an untrusted certificate in a lab, the proper fix is to install a certificate your computer trusts. Running `Set-PowerCLIConfiguration -InvalidCertificateAction Ignore` switches the check off and is acceptable only on a test network.

### Common mistakes

- Leaving the management network on a DHCP address, so the host moves and vCenter loses it.
- Leaving SSH switched on after a repair.
- Requesting maintenance mode with VMs still running on a standalone host, then wondering why it waits.
- Installing on hardware that is not in the compatibility guide.

### Key ideas

- ESXi is a bare-metal hypervisor installed straight onto the server, with no general-purpose operating system beneath it.
- First setup happens in the DCUI: the `root` password, a fixed management address on `vmk0`, the host name and DNS.
- A host is managed through the Host Client at `/ui`, through `esxcli` over SSH, or through PowerCLI from your own computer.
- Physical network cards are vmnics. Virtual machines join port groups on virtual switches.
- Maintenance mode empties a host of running VMs so that it is safe to patch or restart.
- SSH and the ESXi Shell are off by default and should stay off except when needed.

### Key terms

- **ESXi**: VMware's bare-metal hypervisor.
- **DCUI**: the text console on the host's screen used for first setup.
- **VMkernel adapter**: a virtual network interface the host uses for management and other host traffic.
- **vmnic**: a physical network card as ESXi names it.
- **Port group**: a named set of network settings on a virtual switch that VMs join.
- **Maintenance mode**: a state in which a host runs no VMs, so it is safe to patch or restart.

## Lesson 2: vCenter

Managing one ESXi host through its web page is easy. Now suppose the company has ten hosts and two hundred virtual machines. To find a VM you would have to open ten web pages, and nothing would stop two administrators from configuring neighbouring hosts differently. **vCenter Server** exists to solve this. This lesson explains what vCenter is, how its inventory is organised, what clusters add, how people are given access, and where to look when something needs attention. Our running example is a company with a vCenter at `vcenter.example.com` managing three hosts, `esx01` to `esx03`.

### What vCenter is and how you reach it

vCenter Server is a management server. It connects to many ESXi hosts, remembers their settings, and presents them as one environment that you operate from a single place. The hosts still run the virtual machines. vCenter only manages them, which is why VMs keep running when vCenter is switched off. What you lose in that case is the management view, plus features that need coordination such as automatic load balancing.

Today vCenter is delivered as the **vCenter Server Appliance**, or **VCSA**: a prebuilt Linux virtual machine. As a Windows administrator you will rarely sign in to its operating system. You manage it through a web browser using the **vSphere Client**, the web console of vCenter, at an address such as `https://vcenter.example.com`. Because vCenter is itself a VM, it needs protection like any important server: back it up, and keep its time, DNS and certificates correct. Wrong time or broken name resolution breaks sign-in and the connections to hosts, as you saw with Kerberos earlier in this course.

### The inventory: how everything is arranged

When you open the vSphere Client, the left pane shows the **inventory**, a tree of everything vCenter manages. The top container is a **datacenter**, a logical grouping you create, usually matching a site or a team. Inside it you find **hosts**, **clusters**, **folders**, datastores, networks and the **virtual machines** themselves. Folders carry no technical meaning. They keep a large inventory tidy, in the same way that folders organise files.

The tree matters for more than tidiness. Settings and access rights are applied to a place in the tree and flow down to everything beneath it. A permission set on a folder of finance VMs applies to every VM later added to that folder, which makes the structure a design decision rather than decoration.

### Clusters and what they give you

A **cluster** is a group of hosts that vCenter manages as one pool of processor and memory. Instead of asking "which host should this VM run on?", you can ask for the cluster to run it. Three cluster features are worth knowing by name, because they are why companies pay for this environment.

**vMotion** moves a running virtual machine from one host to another with no downtime. The VM's memory is copied across the network while the VM keeps running, and then it switches over, so users do not notice. You use it to empty a host before maintenance. **vSphere High Availability**, or **HA**, deals with failure rather than planned work. If a host stops unexpectedly, HA restarts its virtual machines on the other hosts. Note the word restart: the VMs are down for as long as they take to start, which is different from vMotion. **DRS**, the Distributed Resource Scheduler, watches how busy each host is and uses vMotion to move VMs so that no host is overloaded.

These features depend on the setup beneath them. The hosts need a network between them for vMotion traffic, compatible processors, access to the same datastores in the usual designs, and a licence edition that includes the feature. When vMotion fails, those are the first four things to check.

### Signing in and controlling who can do what

vCenter has its own sign-in service, **vCenter Single Sign-On**. Its built-in domain is called `vsphere.local`. You normally add your Active Directory domain as an **identity source**, so administrators sign in with the accounts they already use, which fits what you learned about central identity in the Active Directory modules.

Signing in proves who someone is. What they may do is decided by **roles** and **permissions**. A role is a named set of privileges, such as "may power VMs on and off". A permission attaches a user or group, with a role, to an object in the inventory. For example, you can give the help desk group a role that can power machines on and off, on the folder of training VMs only. This is least privilege applied to virtualisation: give the help desk what they need, not the built-in Administrator role, which can do everything including deleting VMs.

### Tasks, events and alarms

vCenter keeps a record of what is happening. A **task** is an action that is running or has finished, such as "migrate virtual machine". An **event** is a record that something happened, such as a user logging in or a VM being powered off. An **alarm** is a condition vCenter watches for and flags when it is met, such as a datastore running low on space or a host losing contact. When something is wrong, you start with **Monitor**, then **Issues and alarms** on the object you are worried about, and read the recent tasks and events for the timeline.

### In practice

- Connect PowerCLI to vCenter rather than to one host, then look around. The commands list datacenters, clusters with their HA and DRS switches, and hosts with their size:

```powershell
Connect-VIServer -Server vcenter.example.com
Get-Datacenter
Get-Cluster | Select-Object Name, HAEnabled, DrsEnabled
Get-VMHost | Select-Object Name, ConnectionState, NumCpu, MemoryTotalGB
```

- Find VMs that are powered on and see which host each runs on:

```powershell
Get-VM | Where-Object PowerState -eq 'PoweredOn' | Select-Object Name, VMHost
```

- A user reports that `app01` restarted by itself overnight. Read its recent events to see what vCenter recorded, for example an HA restart after a host failure:

```powershell
Get-VIEvent -Entity (Get-VM -Name app01) -MaxSamples 20 | Select-Object CreatedTime, FullFormattedMessage
```

- In the vSphere Client, open **Monitor**, then **Issues and alarms**, on any object to see active alarms.

### Common mistakes

- Treating vCenter as optional and changing hosts one by one, which leaves them out of step.
- Giving every administrator the built-in Administrator role.
- Forgetting that vCenter depends on DNS and time.
- Assuming vMotion works anywhere, when it needs compatible hosts and a network the hosts share.

### Key ideas

- vCenter manages many ESXi hosts as one environment, and VMs keep running if vCenter is down.
- It runs as the VCSA appliance and is used through the vSphere Client in a browser.
- The inventory is a tree, and permissions flow down it.
- Clusters give vMotion for live moves, HA for restart after failure, and DRS for load balancing.
- Single Sign-On can use Active Directory, and roles with permissions decide what each person may do.
- Tasks record actions, events record what happened and alarms flag conditions that need attention.

### Key terms

- **vCenter Server**: the management server for ESXi hosts.
- **VCSA**: the vCenter Server Appliance, vCenter delivered as a virtual machine.
- **Cluster**: a group of hosts managed together.
- **vMotion**: moving a running VM between hosts with no downtime.
- **HA**: restarting VMs on other hosts after a host fails.
- **Role**: a named set of privileges that a permission grants.

## Lesson 3: Datastores

A virtual machine is, in the end, a set of files. Those files have to live somewhere that survives a reboot, that more than one host can often reach, and that has enough free space. That place is the **datastore**. Most outages in a VMware environment that are not caused by hardware are caused by a datastore running out of space, so this lesson is about knowing what a datastore is, what is stored on it, how disks use its space, and how to watch it. Our example is a datastore named `DS01` of 2 TB that holds the VM `app01`.

### What a datastore is

A **datastore** is a logical container for virtual machine files. The word logical is the key. Inside the VM, the operating system sees an ordinary disk. It does not know whether that disk is stored on a drive in the host, on a storage array in the next rack or on a network share. The datastore hides that difference, which is also why a VM can be moved between hosts and storage without its operating system noticing.

There are several kinds. **VMFS** is VMware's own file system, built to be shared by several hosts at once, and it is placed on block storage such as a disk in the host or a **LUN**, a slice of a storage array presented to the host. **NFS** datastores use a folder shared by a storage device over the network. **vSAN** pools the local disks of all hosts in a cluster into one shared datastore. A fourth kind, vVols, lets a storage array manage each VM disk individually. The kind decides what features are available, but a VM on any of them looks the same to you.

### What is in a virtual machine's folder

Each VM gets a folder on its datastore. Open it in the datastore browser and you will see files with a few extensions you should recognise:

| File | What it is |
| --- | --- |
| `.vmx` | The configuration: how many processors, how much memory, which disks and network |
| `.vmdk` | A virtual disk, usually a small descriptor plus a larger `-flat.vmdk` that holds the data |
| `.nvram` | The virtual firmware settings |
| `.vswp` | A swap file the host creates when the VM powers on |
| `.log` | Logs useful in troubleshooting |

The `.vswp` file deserves attention. It is created when the VM is powered on, and its size is the VM's configured memory minus any memory reserved for it. A VM with 16 GB of memory and no reservation therefore uses another 16 GB of datastore space just by being switched on. Snapshots add more files, as the next lesson shows.

### Thin and thick disks, and overcommitment

When you create a virtual disk, you choose how it uses space. A **thick** disk takes its full size on the datastore immediately. A 100 GB thick disk uses 100 GB at once, even if the operating system has written only 20 GB. A **thin** disk takes only the space that has actually been written and grows as the guest stores more. The same 100 GB thin disk would use around 20 GB at first.

Thin provisioning saves space, because most disks are never full. It also allows **overcommitment**, which means promising more space than exists. If `DS01` has 2 TB and you create twenty thin 200 GB disks, you have promised 4 TB. This works while the disks stay mostly empty. The danger is that the datastore can fill up without anyone doing anything visible, simply because guests keep writing. A VM that needs to write to a full datastore is paused, which for the users is an outage.

### Why free space is shared and must be watched

All the VMs on a datastore draw on the same free space. One VM that grows quickly, a snapshot left to grow, and a new `.vswp` file at power-on all consume what everyone else relies on. Free space is therefore a shared resource, and one careless change can affect VMs that have nothing to do with it.

vCenter helps with built-in alarms for datastore usage. The warning and critical thresholds are part of each alarm's definition, so look them up in your own system and change them if they do not suit you. Treat the warning as a request to act and not as noise. A common rule of thumb is to keep around 20 percent free so that snapshots, new VMs and maintenance have room. It also helps to spread VMs over more than one datastore, so that one full datastore does not stop everything.

### Looking inside, carefully

The vSphere Client lets you browse a datastore's files, and it is tempting to delete something that looks old. Do not delete VM files by hand. A `.vmdk` that appears unused may still be pointed to by a VM or a snapshot, and removing it corrupts that VM. The safe route to free space is to remove disks, snapshots and VMs through vCenter, or to move VMs to another datastore. When you only need to know what is using the space, read the sizes in vCenter or PowerCLI, as the examples below do, and use the file browser for reading and not for cleaning.

### In practice

- Start a space check by listing every datastore with its size and free space, smallest free space first:

```powershell
Get-Datastore | Select-Object Name, Type, CapacityGB, FreeSpaceGB |
  Sort-Object FreeSpaceGB
```

- If `DS01` is low, find which VMs use the most space on it:

```powershell
Get-Datastore -Name DS01 | Get-VM |
  Select-Object Name, UsedSpaceGB, ProvisionedSpaceGB |
  Sort-Object UsedSpaceGB -Descending
```

- Compare **used** with **provisioned**. A large gap means thin disks that can still grow, so the real risk is higher than the free space suggests.
- On a host, `esxcli storage filesystem list` shows mounted datastores with size and free space.

### Common mistakes

- Overcommitting thin disks with no one watching free space.
- Deleting files by hand in the datastore browser.
- Ignoring a warning alarm until it becomes critical.
- Putting every VM on one datastore, so a single full datastore stops everything.

### Key ideas

- A datastore is a logical container that hides where the storage really is.
- VMFS, NFS and vSAN are the common types, and VMs look the same on all of them.
- Each VM is a folder holding `.vmx`, `.vmdk`, `.nvram`, `.vswp` and log files.
- Thick disks take their full size at once, and thin disks grow as data is written.
- Overcommitment lets a datastore fill up without any new VM, so free space must be watched.
- Free space is shared, so remove things through vCenter and never by hand.

### Key terms

- **Datastore**: a container on shared or local storage that holds VM files.
- **VMFS**: VMware's cluster-aware file system for block storage.
- **LUN**: a portion of a storage array presented to hosts as one disk.
- **Thin provisioning**: allocating disk space only as data is written.
- **Overcommitment**: promising more storage than physically exists.

## Lesson 4: Snapshots

Before installing a risky patch on `app01`, an administrator wants a quick way back if the update breaks the application. A **snapshot** is that safety net: it saves the state of a virtual machine at one moment so you can return to it. It is also one of the most misused features in VMware, because it looks like a backup and is not one. This lesson explains how a snapshot works, what Revert and Delete really do, why old snapshots cause outages, and how to clean them up safely.

### How a snapshot works

When you take a snapshot, ESXi stops writing to the VM's existing virtual disk. That disk becomes read-only and holds the data as it was at that instant. New writes go to a second file called a **delta disk**, which stores only what has changed since. If you take another snapshot, a further delta disk starts, and the chain grows. A delta disk can grow as large as the whole virtual disk if the guest eventually writes to every block.

A snapshot can also keep the VM's **memory**. Memory is optional. Without it, reverting returns the VM to the saved disk state and it starts as though it had been shut down abruptly. With it, the VM returns to the running state it was in, but taking the snapshot is slower and needs space for the memory contents. For a typical "before patching" snapshot you do not need memory.

### Quiescing: a consistent disk

A running server may be in the middle of writing to disk when the snapshot is taken. **Quiescing** asks VMware Tools inside the guest to pause file system activity briefly, so that what is saved is consistent. It matters most for servers with databases. It needs VMware Tools to be running, and PowerCLI ignores the request if the VM is off or Tools is unavailable. Quiescing adds a short pause before the snapshot is taken, and on a very busy server it can fail or time out. If it fails, take the snapshot again at a quieter time, or without quiescing if the owner accepts a crash-consistent state, which is the state a server would be in after a sudden power cut.

### Revert and Delete: the words that confuse everyone

Two buttons cause most of the damage. **Revert** (called Revert to snapshot) returns the VM to the saved state and throws away everything that changed after it. Use it when the patch failed and you want back to how it was.

**Delete** sounds as if it removes the saved state, but it is not an undo. It takes the changes recorded in the delta disk, merges them into the parent disk, keeps them, and removes the snapshot. After Delete, the VM is exactly as it was just before you clicked, with the safety net gone. So the normal end of a change is Delete once the change is confirmed good, and Revert only when it is not. Choosing Revert when you meant Delete wipes out the work done since the snapshot.

### Why long-lived snapshots are dangerous

A delta disk grows with every write, so the longer a snapshot exists, the larger it gets. A snapshot left for weeks on a busy server can become huge. Three problems follow. The VM slows down, because reads may have to look through a chain of files. The datastore fills up, which, as the previous lesson showed, is an outage for every VM on it. And Delete becomes slow and risky, because the merge needs time and extra free space, so deleting a very large snapshot on a nearly full datastore can fill it completely.

VMware's own documentation describes snapshots as a short-term solution, so keep them for days and not weeks, and avoid long chains. A branch of a snapshot tree can hold up to 32 snapshots, but that limit is not a target.

Sometimes vCenter shows the message **Virtual machine disks consolidation is needed**. It means delta disks were left behind after a snapshot was deleted, and a **Consolidate** operation merges them into the base disk.

### Snapshots are not backups

A snapshot sits on the same datastore as the VM. If the datastore is lost, the VM and its snapshot are lost together. A snapshot also depends on the original disk: it is not a full copy. A real backup is stored somewhere else and survives the loss of the datastore, as Module 44 on backup and recovery will describe. Domain controllers need special care. Reverting one can put its Active Directory database out of step with its partners (Module 27). Modern Windows Server versions detect this on supported hypervisors, but a snapshot is still not how you protect a domain controller.

### Making snapshots a habit with a procedure

Before taking a snapshot, ask whether you need one and who owns the VM. Name it with the change number and a removal date, take it without memory, delete it once the change is confirmed, and check the datastore has room. A weekly report that lists old snapshots turns forgotten ones into small tasks. When the report shows one, find out who made it and why, because the name and description you wrote at the time are the only record. If nobody can say, ask the owner of the VM before you delete it, since the snapshot may hold the only copy of a state they still need.

### In practice

- List every snapshot with its age and size, oldest first. This is the report to run weekly:

```powershell
Get-VM | Get-Snapshot |
  Select-Object VM, Name, Created, SizeGB |
  Sort-Object Created
```

- Take a snapshot before a change, without memory, quiesced, with a description that says when it should go:

```powershell
New-Snapshot -VM app01 -Name "Before patching" -Description "Change 1234, remove after 24h" -Memory:$false -Quiesce:$true
```

- Find snapshots older than seven days. Review the list first, then remove, and the `-Confirm:$true` makes PowerShell ask for each one:

```powershell
$old = Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-7) }
$old | Select-Object VM, Name, Created, SizeGB
$old | Remove-Snapshot -Confirm:$true
```

- If vCenter reports that consolidation is needed, run it from the VM's **Snapshots** menu, or with PowerCLI:

```powershell
(Get-VM -Name app01).ExtensionData.ConsolidateVMDisks()
```

- Ask the VM's owner before deleting: a snapshot may be the only copy of a state someone wants.

### Common mistakes

- Using snapshots as a backup.
- Leaving a snapshot after a change "just in case" and forgetting it.
- Choosing **Revert** when you meant **Delete**, and losing the work done since.
- Deleting a big snapshot on a nearly full datastore.
- Chaining many snapshots on a busy database server.

### Key ideas

- A snapshot freezes the existing disk and sends new writes to a delta disk.
- Memory is optional, and quiescing needs VMware Tools to be running.
- Revert discards changes made since the snapshot, and Delete keeps them and removes the snapshot.
- Delta disks grow, slow the VM and can fill the datastore, so keep snapshots for days at most.
- A snapshot is not a backup, because it lives on the same datastore.
- Consolidation merges leftover delta disks after a delete.

### Key terms

- **Snapshot**: a saved point-in-time state of a VM's disks, and optionally its memory.
- **Delta disk**: the file that holds changes made after a snapshot.
- **Quiesce**: pause guest file system activity so a snapshot is consistent.
- **Consolidation**: merging leftover delta disks back into the base disk.

## Lesson 5: Manage virtual machines

Most of a VMware administrator's week is spent on virtual machines: building one for a new project, adding memory to one that is slow, moving one off a full datastore, and removing one nobody uses. This lesson walks through that life cycle using one VM, `app01`, on `esx01`, and explains the choices that separate a clean job from an accident.

### VMware Tools: the link between host and guest

**VMware Tools** is a package of drivers and services installed inside the guest operating system. Without it a VM runs, but with poor drivers and limited control. With it, the host can shut the guest down cleanly, read its IP address and name, and ask it to quiesce for a snapshot. On Linux guests the equivalent is the `open-vm-tools` package. In the vSphere Client a VM whose Tools are missing or stopped is flagged, and many operations below are then unavailable. Check this first when a "shut down" button is greyed out.

### Shutting down and power off are different actions

A VM has two kinds of power commands. **Shut Down Guest** and **Restart Guest** go through the guest operating system, which closes files and services in order. They need VMware Tools. **Power Off** and **Reset** are the virtual equivalent of pulling the power cord. The guest gets no warning, so open files may be damaged. Use them only when the guest has stopped responding and a guest shutdown has failed. In practice, try Shut Down Guest first and give it a few minutes, because Windows may be applying updates while it closes. Look at the VM's console to see whether it is working or stuck before you cut the power.

### Changing a VM's hardware

Many changes to CPU, memory and disks require the VM to be powered off first. Some, such as adding memory or disks while running (**hot add**), work only if the guest supports them and the VM was set up for it in advance. Plan changes for a quiet time and take a snapshot first if the change is risky. Give a VM what it needs and no more. Extra virtual processors are not free: a VM with eight virtual CPUs must wait until eight are available on the host, so an oversized VM can run slower than a smaller one, and it leaves less room for its neighbours. Look at real usage in vCenter's performance charts before you agree to a request for more.

Growing a virtual disk is easy in vCenter, but it is only half the job. The disk is bigger, yet the partition and volume inside Windows are not, so you must extend them in the guest with Disk Management or PowerShell, as in Module 7. Shrinking a disk is not supported in the same way, so size disks with care.

A VM's **hardware version**, also called its compatibility level, sets which virtual hardware features it offers. Upgrading it makes newer features available but is hard to reverse, so do it only when you need the features, after a snapshot, and when every host that might run the VM supports the new version.

### Templates and clones

Building a Windows server from an ISO every time is slow. A **template** is a master VM, prepared and patched, that you cannot power on and use only to create new machines. A **clone** is a copy of an existing VM. Either way there is a trap. Two Windows machines with the same computer name and security identifier (SID) cannot both join a domain cleanly. Use **Sysprep**, or a vCenter **customization specification**, so every new VM gets its own name and identity and joins the domain properly.

### Moving a VM's files

When `DS01` fills up, you do not want to stop `app01`. **Storage vMotion** moves a VM's files from one datastore to another while the VM keeps running. The target datastore must have room for the whole VM. It is how you relieve a full datastore or retire old storage. Do not confuse it with ordinary vMotion, which moves the running VM between hosts and leaves its files where they are. The move copies the disk in the background and then switches over, so it uses storage and network bandwidth for as long as the copy takes. A large VM can take hours, and the VM may run a little slower meanwhile, so choose a quiet time for big moves. Afterwards, check that the old datastore shows the space as free.

### Retiring a VM without regret

Removing a VM is where careless clicks do real harm. Power it off first and wait a safe period, such as two weeks, in case someone complains. Then understand two commands. **Remove from Inventory** only makes vCenter forget the VM. Its files stay on the datastore, and you can register it again. **Delete from Disk** erases the files. Record who owned the VM, which is much easier if the inventory has a naming standard, folders and notes. A VM with no owner and no notes is the one nobody dares delete, and it costs storage forever. Putting the owner's name, the purpose and the expected end date in the VM's notes field takes a minute when you create it and answers the question for everyone after you.

### In practice

- Create a VM in the vSphere Client with **Actions, New Virtual Machine**. You choose the name, location, host or cluster, datastore, guest operating system, CPU, memory, disk and network, then attach an ISO to install from.
- Shut a VM down cleanly, then power it on again:

```powershell
Stop-VMGuest -VM app01 -Confirm:$false
Start-VM -VM app01
```

- Check whether VMware Tools is running in every VM, to find the ones you cannot shut down cleanly:

```powershell
Get-VM | Select-Object Name, @{N='Tools';E={$_.ExtensionData.Guest.ToolsRunningStatus}}
```

- Change CPU and memory on a powered-off VM:

```powershell
Set-VM -VM app01 -NumCpu 4 -MemoryGB 16 -Confirm:$false
```

- Move a VM to another datastore while it runs, which is a Storage vMotion:

```powershell
Move-VM -VM app01 -Datastore (Get-Datastore -Name DS02)
```

- Create a new VM from a template:

```powershell
New-VM -Name app02 -Template (Get-Template -Name "Win2025-Base") -VMHost esx01.example.com -Datastore DS02
```

- Finish by writing down what you found: hosts, datastores, free space, snapshots removed and VMs moved. A short note saves the next person hours.

### Common mistakes

- Choosing **Power Off** on a healthy VM instead of a guest shutdown.
- Cloning a Windows VM and leaving the same name and SID.
- Moving a VM to a datastore that does not have room for it.
- Choosing **Delete from Disk** when the VM only needed removing from the inventory.
- Skipping documentation, so nobody knows why a VM exists.

### Key ideas

- VMware Tools enables clean shutdown, status reporting and quiesced snapshots.
- Guest shutdown is graceful, and power off is a last resort.
- Most hardware changes need the VM off, and a bigger disk still needs the guest volume extended.
- Templates and clones deploy quickly, but each new Windows VM needs its own identity.
- Storage vMotion moves files between datastores without stopping the VM.
- Remove from Inventory forgets a VM, and Delete from Disk erases it.

### Key terms

- **VMware Tools**: guest software for drivers, clean shutdown and status reporting.
- **Template**: a master VM image used to deploy new VMs.
- **Clone**: a copy of a VM.
- **Storage vMotion**: moving a running VM's files to another datastore.
- **Hot add**: adding CPU, memory or disks to a running VM.
