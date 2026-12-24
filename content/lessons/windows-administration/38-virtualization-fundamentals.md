# Module 38: Virtualization Fundamentals

Most servers you will manage in a company today are not physical boxes. They are **virtual machines (VMs)**: computers made of software that share one set of real hardware. This module explains what a **hypervisor** is, how a VM gets its CPU, memory and disk, how virtual networking connects VMs to each other and to the real network, what a **virtual disk** really is, and why **snapshots** are useful but dangerous. One example runs through all five lessons: a small company with five ageing physical servers that wants to move them onto a single new host named HQ-HV01. By the end you can read a consolidation plan and judge whether it is safe.

## Lesson 1: Type 1 and Type 2 hypervisors

Picture the company's server cupboard. It holds five servers bought at different times: a file server, an application server, a print server, a small database server and a server that runs the backup software. Each one draws power, makes heat and has a warranty that is about to end. Yet when you look at their activity, most of them are idle most of the time. The file server uses a tenth of its processor on a busy afternoon. Five machines are paid for, cooled and repaired so that each can sit mostly unused. Virtualization is the technique that removes this waste, and by the end of this lesson you will be able to explain how it works, name the two kinds of hypervisor, and say which one belongs in a server room.

### One computer pretending to be several

A normal computer runs one operating system, and that operating system owns all the hardware: every processor core, every gigabyte of memory, every disk. Virtualization changes that arrangement. A program called a **hypervisor** takes the real hardware and divides it into several separate **virtual machines**. Each VM gets its own virtual processors, its own slice of memory, its own virtual disk and its own virtual network card. Inside a VM you install an operating system exactly as you would on a physical computer, and that operating system believes it owns real hardware. It does not know the difference.

Two words are used all the time. The physical computer is the **host**. Each virtual machine running on it is a **guest**. In our example, the new physical server HQ-HV01 is the host, and the five old servers become five guests on it. Every guest is still a complete Windows Server installation with its own users, updates and applications. What disappears is the five boxes, not the five servers.

The hypervisor has a second job besides sharing: it keeps guests apart. If the guest that runs the print server crashes or catches malware, the guest that runs the database does not notice, because the hypervisor does not let one guest read another's memory. This isolation is why a company can safely run unrelated servers on one machine.

### Two designs: Type 1 and Type 2

Hypervisors come in two designs, named by where they sit in relation to the hardware.

A **Type 1 hypervisor**, also called a bare-metal hypervisor, runs directly on the hardware with nothing underneath it. Microsoft Hyper-V, VMware ESXi and KVM on Linux are examples. Because there is no general-purpose operating system between the hypervisor and the processor, a Type 1 hypervisor is efficient, and it is built to run unattended for months. A guest that crashes does not take the host down.

A **Type 2 hypervisor**, also called a hosted hypervisor, is an ordinary application that you install inside a normal operating system, for example Oracle VirtualBox or VMware Workstation on a laptop. When a guest wants to use the disk, the request goes from the guest to the hypervisor application, then to the host operating system, and only then to the hardware. That extra layer makes it slower. It also means every guest depends on the host operating system staying up: if the laptop restarts for updates, all the VMs stop. Type 2 products are easy to install and are ideal for a lab or for testing software on a personal computer.

The rule of thumb is simple. Servers that people depend on run on a Type 1 hypervisor on server hardware. Labs, training and experiments run happily on either.

### Where Hyper-V fits

Hyper-V can confuse beginners, because you add it to Windows Server like any other role, which makes it look like an application. Microsoft describes Hyper-V as a Type 1 hypervisor all the same. When you install the Hyper-V role and restart, the hypervisor starts first, directly on the hardware, and the Windows you originally installed is moved to run on top of it as a special, privileged guest that is used to manage the others. So the role is installed like software, but at run time it sits underneath Windows. Hyper-V is also available in Windows 11 Pro, Enterprise and Education, which is why you can build a practice lab on a desk without a server.

### What the hardware must provide

A hypervisor leans on features of the processor. Intel calls its feature VT-x and AMD calls its feature AMD-V. Hyper-V also needs second level address translation (SLAT), a processor feature that lets the hardware, instead of software, translate between the guest's idea of memory addresses and the real ones. On most computers these features are switched off or on in the firmware settings, which you reach at start-up; the menu entry is named something like Intel Virtualization Technology, VT-x, SVM Mode or AMD-V depending on the maker. If the setting is off, the hypervisor refuses to start, and the error often looks as if Hyper-V itself were broken.

### What you gain and what you risk

Back in the server cupboard, virtualization offers four concrete benefits. First, **consolidation**: five lightly used servers can share one host, which saves hardware, power, cooling and rack space. Second, speed: creating a new server means creating a VM, which takes minutes, instead of ordering and installing a box. Third, flexibility: a VM is stored as files, so it can be copied, backed up or moved to different hardware. Fourth, safe testing: you can copy a production server into a lab and try an update on the copy.

The cost is concentration. With five physical servers, one failure takes down one service. With one host, a failed power supply or motherboard takes down all five guests at once. The host becomes a **single point of failure**. Larger organisations answer this by joining several hosts into a cluster so that guests restart on a surviving host; that is a later topic. A small company answers it with good hardware, backups and a written recovery plan, and the plan you build at the end of this module should mention the risk openly.

### In practice

- Check whether a Windows computer is already running under Hyper-V, or can run it:

```powershell
systeminfo | Select-String "Hyper-V"
```

On a machine where the hypervisor is running, the output says that a hypervisor has been detected. On one where Hyper-V is not installed, the output lists each Hyper-V requirement (virtualization enabled in firmware, SLAT and so on) with Yes or No, which tells you what to fix.

- When a hypervisor will not start, open the firmware settings and look for the processor virtualization option before you reinstall anything.
- Match the product to the job. A training lab on a laptop fits a Type 2 hypervisor, or Hyper-V on Windows 11 Pro. The five-server consolidation fits a Type 1 hypervisor on server hardware, which here means Hyper-V on Windows Server.

### Common mistakes

- Treating the host like an ordinary server and installing file shares, print queues or applications on it. Keep the host for running VMs only, so it stays small, patched and stable.
- Forgetting to enable virtualization in firmware, then assuming the hypervisor is broken.
- Running two hypervisors on one computer. Some Type 2 products conflict with Hyper-V, so read the product's notes first.
- Assuming that virtualization removes the need to patch, back up and license each guest. Every guest is a full operating system.

### Key ideas

- A hypervisor divides one physical computer (the host) into several virtual machines (guests) and keeps them isolated.
- A Type 1 hypervisor runs directly on the hardware and belongs on production servers. A Type 2 hypervisor runs inside an operating system and suits labs.
- Hyper-V is a Type 1 hypervisor even though it is installed as a Windows Server role.
- The processor needs virtualization support (VT-x or AMD-V, plus SLAT), switched on in firmware.
- Consolidation saves hardware but makes the host a single point of failure.

### Key terms

- **Hypervisor**: software that creates and runs virtual machines.
- **Host / guest**: the physical computer, and the virtual machines running on it.
- **Type 1 (bare-metal)**: a hypervisor that runs directly on the hardware.
- **Type 2 (hosted)**: a hypervisor that runs as an application inside an operating system.
- **Consolidation**: moving many physical servers onto fewer hosts.
- **Single point of failure**: one component whose failure stops everything that depends on it.

## Lesson 2: Virtual machines and resources

The company has decided to move its five servers onto HQ-HV01. The obvious next question is how big the new host must be, and the answer is not "add up the old servers". Each old server was bought with spare capacity, and the new host must also run the hypervisor itself. Working out the right sizes is most of the real work in planning a virtual environment, and it comes down to understanding the four resources a VM is given: processor time, memory, disk and network. Disk and network get their own lessons. This lesson covers processor and memory, the VM's firmware generation, and how to measure and plan.

### Virtual processors and sharing

A virtual machine does not get physical cores of its own. It gets **virtual processors (vCPUs)**, and the hypervisor schedules each vCPU onto whatever physical core is free for a few milliseconds at a time. Because most servers are idle most of the time, a host can hand out more vCPUs in total than it has physical cores. The ratio of assigned vCPUs to physical cores is the **overcommit ratio**. A host with 16 cores that runs VMs holding 32 vCPUs in total is overcommitted two to one, which is entirely reasonable for lightly loaded file, print and application servers. A busy database server is different: it is rarely idle, so it should get close to dedicated cores.

A common beginner instinct is to give every VM plenty of vCPUs "to be safe". That backfires. A VM with eight vCPUs needs the hypervisor to find eight cores available around the same time, so it can wait longer than a VM with two. Start small, watch the real load, and add vCPUs only when monitoring shows the VM is processor-bound.

### Memory is stricter than processor time

Processor time can be shared moment by moment; memory cannot. The memory given to a running VM is real RAM on the host. If the host has 128 GB, and you also need a few gigabytes for the host's own Windows, then the VMs together can use at most what remains. If you ask for more, the VMs either fail to start or the host starts moving memory to disk, and everything becomes slow.

Hyper-V offers two ways to assign it. With **static memory** the VM gets a fixed amount, which is simple and predictable. With **Dynamic Memory** you set a startup amount, a minimum and a maximum, and the hypervisor moves memory between running VMs as their demand rises and falls, so an idle VM gives some back to a busy one. Dynamic Memory raises the number of VMs a host can hold, but some applications, large database servers in particular, manage their own memory and behave better with a fixed amount. Check the application's guidance before you choose.

### Choosing a generation

When you create a Hyper-V VM you choose a **generation**, and you cannot change it afterwards. A **Generation 2** VM uses UEFI firmware, supports Secure Boot, and uses a streamlined set of virtual devices that do not imitate old hardware. Microsoft recommends it unless you have a reason to avoid it: all currently supported 64-bit Windows Server versions can run in it, and so can current Linux distributions. A **Generation 1** VM imitates an older BIOS-based PC. You need it for 32-bit guests, for a few older operating systems, or to start from an existing disk that is not UEFI-compatible. In the example, all five servers run 64-bit Windows Server, so the new VMs are Generation 2 unless a very old one turns out not to fit.

Hyper-V also installs **integration services** in the guest, a small set of drivers and helpers built into current Windows and many Linux versions. They let the guest shut down cleanly when the host asks, keep its clock in step, report a heartbeat and exchange data with the host. A guest without them still works, but it is harder to manage.

### Sizing from measurement

Now back to the company. The wrong way to size HQ-HV01 is to copy each old server's hardware list. The right way is to measure what each server actually uses. For a few weeks, record processor use, memory in use and disk space used on each old server with Performance Monitor or your monitoring tool. Be sure the period includes the busiest times, such as month-end processing or the nightly backup. A server that sits idle for 29 days and needs a lot of power on the thirtieth must be sized for the thirtieth.

Then add the figures. Suppose the five servers peak at 12 GB, 8 GB, 4 GB, 16 GB and 8 GB of memory. The VMs need 48 GB. Add 4 GB for the host's own Windows and you have 52 GB. Now add **headroom**: spare capacity so a spike, a new VM or a growing database does not push the host over its limit. Many plans keep about 30 percent free, and your organisation may set its own figure. 52 GB with 30 percent free means the host needs about 75 GB of usable RAM, so you would buy 96 GB or more. Do the same sum for processors and disk. A plan that uses every last gigabyte has no room for growth and no room to restart a VM while another is busy.

### Licensing

Virtualization does not change the rule that every guest operating system must be licensed. Windows Server Standard and Datacenter editions differ in how many Windows guests the licensed host may run, and Datacenter allows unlimited guests on that host. Check Microsoft's current licensing terms for the exact numbers before you finalise a plan, because the cost can change which edition makes sense. Count the guests you plan to run now and the ones you may add within a year, since a plan that is cheap with five guests can be expensive with twenty. Ask whoever buys the licences to confirm the choice in writing.

### In practice

- With the Hyper-V PowerShell module on the host, list the VMs and what they use:

```powershell
Get-VM | Select-Object Name, State, ProcessorCount, MemoryAssigned, Uptime
```

`ProcessorCount` is the number of vCPUs, `MemoryAssigned` is the RAM the VM holds right now, and `Uptime` shows how long it has been running.

- Read the memory and processor settings of one VM:

```powershell
Get-VMMemory -VMName "HQ-APP02"
Get-VMProcessor -VMName "HQ-APP02"
```

- Read the host's own totals before planning:

```powershell
Get-VMHost | Select-Object Name, LogicalProcessorCount, MemoryCapacity
```

- Do the planning arithmetic on paper: total the VMs' measured peaks, add 2 to 4 GB for the host, add the headroom, and compare the result with the physical RAM.

### Common mistakes

- Sizing a VM to match the old physical server's hardware. Old servers were usually bought far larger than their workload.
- Looking only at average load. A server that is idle all month but busy at month end still needs the capacity at month end.
- Giving every VM the maximum number of vCPUs "just in case".
- Forgetting the host's own memory and the disk space the VM files need.

### Key ideas

- A VM has virtual processors, memory, disks and network adapters, and the hypervisor shares the real hardware among them.
- Processor time can be overcommitted safely for lightly loaded VMs. Memory is real RAM and must fit in the host.
- Dynamic Memory moves RAM between VMs; fixed memory is simpler and suits some applications better.
- Choose Generation 2 unless a guest needs Generation 1. The choice is permanent.
- Size from measured peaks, add the host's needs and about 30 percent headroom, and license every guest.

### Key terms

- **vCPU**: a virtual processor assigned to a VM.
- **Overcommit**: assigning more virtual resources than physically exist, relying on VMs not all peaking together.
- **Dynamic Memory**: Hyper-V's feature that adjusts a VM's memory with demand.
- **Generation 1 / Generation 2**: the Hyper-V VM types, BIOS-style and UEFI-style.
- **Integration services**: guest drivers and helpers that let a VM cooperate with its host.
- **Headroom**: spare capacity kept free for growth and spikes.

## Lesson 3: Virtual networking

On the old servers, networking was easy to picture: each server had a cable that ran to a physical switch. After consolidation, five servers live inside one box, and that box has perhaps two network sockets. The guests still have to reach users, reach each other and be managed, so the hypervisor has to supply the network as well. In this lesson you will learn how a virtual switch does that, which of the three Hyper-V switch types to pick, and how to avoid the classic mistake of cutting yourself off from the host.

### The virtual adapter and the virtual switch

Every VM has one or more **virtual network adapters**, which appear inside the guest as ordinary network cards. On its own an adapter connects to nothing, just as a real network card with no cable does. The cable is replaced by a **virtual switch**, a software switch inside the hypervisor. It works the way a physical switch works: each adapter plugs into a port, the switch learns which MAC address is behind each port, and it forwards frames only to the port where the destination lives. Two VMs connected to the same virtual switch can talk to each other at memory speed without any traffic leaving the host.

### The three switch types

Hyper-V offers three kinds of virtual switch, and choosing the right one decides who can reach your VMs.

An **external** switch is bound to one of the host's physical network adapters. VMs on it can reach the real network and the real network can reach them. This is the normal choice for production servers: the file server VM must be reachable by the staff's PCs.

An **internal** switch connects the VMs and the host, but not the outside network. It suits a management network or a VM that only the host should talk to.

A **private** switch connects only the VMs on that switch. Even the host cannot reach it. It suits an isolated test environment that must not touch anything else.

Other products use different names for the same ideas, such as bridged, host-only and internal-only networks. In the example, HQ-HV01 has an external switch called LAN for the five production VMs, and an internal switch called Mgmt used for backup and management traffic.

### How a VM looks to the real network

On an external switch every VM adapter has its own MAC address, so to the real network each VM looks like a separate physical computer. It needs its own IP address, its own DHCP lease or static address, and its own DNS record, like any other server. Nothing about the VM's networking is special once it is connected: inside the guest you run `ipconfig /all` and troubleshoot with the same tools as on hardware. Because one physical cable now carries the traffic of several servers, the physical switch port and the cable become more important. Many sites use two physical adapters on the host for this reason, so that a failed cable or port does not cut off every server at once. Plan the switch ports and cables as carefully as the VMs themselves.

### Sharing the adapter with the host

When you create an external switch, Hyper-V asks whether the **management operating system**, which is the host's own Windows, may share the adapter. If it may, the host gets a virtual adapter on the same switch and keeps its network connection. If you clear that option on a host you manage remotely, the host's only connection can disappear the moment the switch is created, and you are locked out. Hyper-V warns you that the change may interrupt connectivity. Take that warning seriously, and create the first switch while you are at the console, or on a host that has a second adapter.

### Separating networks with VLANs

A **VLAN** (virtual LAN) is a way to share one physical network between several logically separate networks by adding a numbered tag to each frame. In Hyper-V you can set a **VLAN ID** on a VM's adapter so its traffic is tagged. The physical switch port that the host plugs into must then be configured to carry those tags, which is called a trunk port. If the physical port is a plain access port, tagged frames are dropped and the VM looks dead. Keep networks separate by purpose where you can: one for the VMs' normal traffic and one for management and backup, so a problem or a security incident in one does not spread to the other.

### In practice

- List the switches on the host and the adapters of one VM:

```powershell
Get-VMSwitch
Get-VMNetworkAdapter -VMName "HQ-APP02"
```

The first command shows each switch with its type (External, Internal or Private). The second shows which switch the VM's adapter is plugged into, and its MAC address.

- Create an external switch that the host also uses, and an internal one:

```powershell
New-VMSwitch -Name "LAN" -NetAdapterName "Ethernet" -AllowManagementOS $true
New-VMSwitch -Name "Mgmt" -SwitchType Internal
```

`-NetAdapterName` names the physical adapter, and also makes the switch external. Find the adapter's name first with `Get-NetAdapter`.

- Plug a VM into a switch, and tag its traffic if the network uses VLANs:

```powershell
Connect-VMNetworkAdapter -VMName "HQ-APP02" -SwitchName "LAN"
Set-VMNetworkAdapterVlan -VMName "HQ-APP02" -Access -VlanId 20
```

- Inside the guest, check addressing as you would on a physical server: `ipconfig /all`.

### Common mistakes

- Creating an external switch on the only adapter of a remote host without allowing the management operating system, and losing the connection.
- Choosing a private switch and then wondering why the VMs cannot reach the internet.
- Giving two VMs the same static IP address. This is easy to do when cloning.
- Leaving the physical switch port as an access port when the VMs use VLAN tags.

### Key ideas

- A virtual adapter connects a VM to a virtual switch, which behaves like a physical switch.
- External switches reach the real network, internal switches reach the host and VMs only, private switches reach VMs only.
- Each VM has its own MAC address, so it needs its own IP address and DNS record.
- Allow the management operating system to share the switch, or you can lose access to the host.
- VLAN tags need a matching trunk port on the physical switch.

### Key terms

- **Virtual switch**: a software switch inside the hypervisor.
- **External / Internal / Private**: the three Hyper-V switch types.
- **Management operating system**: the host's own Windows, which can share an external switch.
- **VLAN ID**: a tag that places a VM's traffic on a particular VLAN.
- **Trunk port**: a physical switch port that carries traffic for several VLANs.

## Lesson 4: Virtual disks

When you look inside a running VM, it has a C: drive like any other server. On the host, that drive is nothing more than a file. This one fact explains most of what is good and most of what is dangerous about virtualization. A file can be copied, backed up and moved to another host in minutes, which is wonderful. A file can also grow until the volume holding it is full, and a full volume can freeze every VM stored on it. This lesson explains the file formats, the three ways of allocating space, and how to lay out storage for the company's five VMs.

### A disk that is a file

A **virtual hard disk** is a file on the host that the hypervisor presents to the guest as a physical disk. The guest partitions it, formats it with NTFS and writes to it normally. The hypervisor translates each read or write into an operation on the file. In Hyper-V the formats are **VHD**, the older one, and **VHDX**, the current one. VHDX supports disks up to 64 TB, holds up better after a sudden power loss and is the default for new disks. VHD is limited to just under 2 TB and is mostly met when importing old machines. Other hypervisors have their own formats, for example VMDK for VMware and QCOW2 for KVM.

### Fixed, dynamic and differencing disks

When you create a disk you choose how its space is allocated.

A **fixed** disk takes its full size from the host immediately. A 100 GB fixed disk is a 100 GB file from the first second. It is predictable and has the least overhead, but it uses the space even if the guest has stored almost nothing.

A **dynamically expanding** disk starts as a tiny file and grows as the guest writes data, up to the maximum size you set. That saves space today, and it also allows **thin provisioning**: promising the guests more space in total than the host actually has. The danger is simple arithmetic. If five VMs each have a 200 GB dynamic disk, the host promised 1 TB; if the volume holds 600 GB, everything works until the guests fill their disks, and then the volume runs out of space and Hyper-V pauses the VMs that cannot write.

A **differencing** disk is a child that stores only the changes from a parent disk. You can build one clean Windows Server image and create several children from it, and each child holds only what makes its VM different. This saves a great deal of space in labs. The catch is that every child depends on the parent. If the parent is modified, moved or lost, all its children break, so treat a parent as read-only.

You can also give a VM a whole physical disk directly, which is called a **pass-through disk**. It is rarely needed, and it ties the VM to that host, so most administrators use virtual disk files.

### Seeing the size twice

Every virtual disk has two sizes, and mixing them up causes confusion. The **size** is the maximum the guest sees, such as 100 GB. The **file size** is how much room the file occupies on the host right now. A dynamically expanding disk with 30 GB of data may have a file size of 32 GB and a size of 100 GB. Deleting files inside the guest does not automatically shrink the file, because the file only grows. A separate compact operation reclaims space, and it must be done with the VM off or the disk detached. Free space has to be watched on the host, not just in the guest.

### Where to store the files

Put VM disk files on fast, redundant storage with plenty of free space, such as a mirrored or RAID volume on its own drives, and keep them off the host's system volume. In the example, HQ-HV01 has a small mirrored pair of drives for Windows and a separate, larger mirror mounted as D: for the VMs. If the VM volume fills up, the host still runs and can be repaired.

Also give each VM two disks where you can: a small system disk for Windows and a separate data disk for the application's data. It makes resizing and restoring easier, because you can replace the system disk without touching the data.

### Protecting the files

Because the disk is a file, anyone who can copy it can read the data inside it with no password at all. Restrict who may read the VM folders and any share they sit on, and give the people who back up VMs only the access they need. A copy of the file on the same host is not a backup, since it fails in the same events as the original: a dead volume, a deleted folder or ransomware on the host. Back up VMs to a different place.

### In practice

- List a VM's disks and read a disk's type and sizes:

```powershell
Get-VMHardDiskDrive -VMName "HQ-APP02"
Get-VHD -Path "D:\VMs\HQ-APP02\HQ-APP02.vhdx" | Select-Object VhdType, Size, FileSize
```

`Size` is the maximum the guest sees. `FileSize` is what the file occupies on the host at this moment. `VhdType` says Fixed, Dynamic or Differencing.

- Create a dynamically expanding 100 GB data disk and attach it:

```powershell
New-VHD -Path "D:\VMs\HQ-APP02\Data.vhdx" -SizeBytes 100GB -Dynamic
Add-VMHardDiskDrive -VMName "HQ-APP02" -Path "D:\VMs\HQ-APP02\Data.vhdx"
```

Inside the guest the new disk then has to be initialised and formatted in Disk Management, like any new disk.

- Check free space on the host volume before approving any plan:

```powershell
Get-Volume -DriveLetter D
```

### Common mistakes

- Over-provisioning thin disks until the host volume fills, which pauses every VM stored there.
- Putting VM files on the same volume as the host's operating system.
- Changing a parent disk that differencing disks depend on.
- Assuming a copy of a VHDX on the same host is a backup.

### Key ideas

- A VM's disk is a file; VHDX is the current Hyper-V format, up to 64 TB.
- Fixed disks use their space at once, dynamic disks grow as needed, and differencing disks store only changes from a parent.
- Thin provisioning is safe only while you watch the host volume's free space.
- The guest sees the disk's size; the host sees the file size.
- Keep VM files off the system volume, restrict access to them, and back them up elsewhere.

### Key terms

- **VHDX**: the current Hyper-V virtual disk format, up to 64 TB.
- **Fixed / dynamically expanding / differencing**: the three disk types.
- **Thin provisioning**: promising more disk space than is physically allocated.
- **Pass-through disk**: a physical disk handed directly to a VM.

## Lesson 5: Snapshots and their limits

Before updating the application server HQ-APP02, the administrator wants an undo button. A **snapshot** saves a VM at a point in time so that you can return to it, and virtualization makes that possible because the VM is only files. Hyper-V calls the feature **checkpoints**, and the PowerShell module accepts both words as aliases. Checkpoints are one of the most useful tools you have before a risky change, and one of the most common causes of mysterious trouble when they are left lying around. This lesson explains how they work, which type to use, and the rules for using them safely.

### How a checkpoint works

When you take a checkpoint, Hyper-V stops writing to the VM's current disk file. From then on, every new write goes to a new child file with the extension **AVHDX**, stored next to the original. The original VHDX becomes frozen, exactly as it was at that moment. If you **apply** the checkpoint, Hyper-V throws away the child file and the VM returns to the frozen state. If the change worked and you **delete** the checkpoint, Hyper-V **merges** the child file's changes back into the parent so there is one disk again. The key point is that the checkpoint is not a copy of the disk; it is the original disk plus a growing trail of changes.

### Production and standard checkpoints

Hyper-V has two types. A **production checkpoint**, the default, asks the guest to prepare itself using its own backup technology: Volume Shadow Copy Service in a Windows guest, or a file system freeze in a Linux guest. The result is a consistent saved state, but it does not include memory. When you apply it, the VM starts in an off state and boots as if it had been shut down cleanly. A **standard checkpoint** captures the disk and the contents of memory and running programs. When you apply it, the VM returns to the middle of whatever it was doing, even with a document open in Notepad.

For servers, production checkpoints are usually the better choice. A standard checkpoint of an application server that exchanges data with other systems can be wrong after it is applied: the VM believes it is 10:00, while the database it talks to has moved on to 10:30.

### A checkpoint is not a backup

This is the most important rule. A checkpoint lives on the same host and the same storage as the VM. It relies on the original VHDX still being there and healthy; the child file cannot be read without it. If the disk dies, the volume is deleted or ransomware encrypts the folder, the checkpoint disappears with the VM. A backup must be stored somewhere else. Think of a checkpoint as short-term protection against your own mistakes while you make a change, and of a backup as protection against everything else.

### Why old checkpoints hurt

A checkpoint costs something every minute it exists. The child file keeps growing as the VM writes, so a busy server can add gigabytes a day. Reads can also be slower, because the hypervisor may have to look through the child and then the parent. When you finally delete a checkpoint, the merge needs free space and time, and a checkpoint several months old can take hours to merge while the VM struggles. Several checkpoints in a chain multiply all of these problems. Leaving checkpoints in place "just in case" turns a safety net into a risk.

### Domain controllers need special care

Domain controllers replicate their data with each other, and each tracks what it has already sent. If you roll one back to an old checkpoint, it may forget changes it has already passed on, and it can end up disagreeing with the others about the directory. Current versions of Hyper-V and Windows Server reduce this risk: the VM exposes an identifier called the **VM-GenerationID**, which lets the guest notice it was rolled back and protect the directory. Even so, Microsoft's guidance for virtualized domain controllers is not to take or use snapshots of them, and to protect them with a system state backup taken inside the guest, for example with Windows Server Backup. If you have a domain controller as a guest, do not use checkpoints as your recovery plan.

### A snapshot policy

Because of these problems, give your organisation a short written policy. Take a checkpoint before a planned change, and name it with the date and the reason. Keep it for days, not weeks. Delete it once the change has been verified. In production, allow checkpoints only for the people who need them, and review all checkpoints on every host at a regular interval, asking for a reason for any that are more than a few days old. For HQ-APP02 the policy might read: "Production checkpoint before the monthly update, deleted after the next business day if users report no problems."

### In practice

- List the checkpoints of a VM, take one, and apply it if the change goes wrong:

```powershell
Get-VMCheckpoint -VMName "HQ-APP02"
Checkpoint-VM -Name "HQ-APP02" -SnapshotName "Before update 2026-12-16"
Restore-VMCheckpoint -VMName "HQ-APP02" -Name "Before update 2026-12-16" -Confirm:$false
```

`Restore-VMCheckpoint` discards everything done since the checkpoint, including other users' changes, so use it only when you mean to.

- Remove a checkpoint you no longer need. This starts the merge:

```powershell
Remove-VMCheckpoint -VMName "HQ-APP02" -Name "Before update 2026-12-16"
```

- Choose the type for a VM. `Production` takes a standard checkpoint if a production one fails; `ProductionOnly` does not:

```powershell
Set-VM -Name "HQ-APP02" -CheckpointType ProductionOnly
```

### Common mistakes

- Treating checkpoints as backups.
- Leaving checkpoints for months until the disk fills and the merge takes hours.
- Applying a standard checkpoint of an application server that has since exchanged data with other systems.
- Using a checkpoint instead of a proper backup on a domain controller.
- Deleting AVHDX files directly in File Explorer, which corrupts the VM. Always remove checkpoints through Hyper-V.

### Key ideas

- A checkpoint freezes the original disk and sends new writes to an AVHDX child file. Deleting the checkpoint merges the child back.
- Production checkpoints are consistent but exclude memory; standard checkpoints include memory and running state.
- A checkpoint is not a backup, because it lives on the same storage as the VM.
- Old checkpoints grow, slow the VM and make merges long. Keep them for days and delete them after a change is verified.
- Domain controllers need real backups, not checkpoints.

### Key terms

- **Checkpoint / snapshot**: a saved point in time to which a VM can return.
- **AVHDX**: the child disk file a Hyper-V checkpoint writes to.
- **Production / standard checkpoint**: a consistent copy without memory, versus the full running state.
- **Merge**: folding a checkpoint's changes into its parent disk.
- **VM-GenerationID**: an identifier that lets a guest detect it has been rolled back.
