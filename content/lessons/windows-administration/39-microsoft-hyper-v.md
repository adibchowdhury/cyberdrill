# Module 39: Microsoft Hyper-V

Module 38 explained what virtualization is. This module is the hands-on side: **Hyper-V**, the hypervisor built into Windows Server. You will install the role, create and configure virtual machines, connect them with virtual switches, protect them with checkpoints, and copy a running VM to a second host with **Hyper-V Replica**. Every command here is real PowerShell from the Hyper-V module, so you can run it in a lab.

## Lesson 1: Install Hyper-V

Harbor Accounting runs its line-of-business applications on three aging physical servers, and the owner wants them moved onto one new machine, with a second machine ready as a spare. The new machine will run Hyper-V, Microsoft's hypervisor. This lesson shows what Hyper-V changes about a server when you install it, what the hardware must provide, and how to install and prepare the role so the machine is ready to hold virtual machines. By the end you should be able to check a server for Hyper-V, install the role, and set it up so VM files do not fill the system drive.

### What installing Hyper-V does to the server

A **hypervisor** is software that divides one physical computer into several virtual machines, each behaving like a separate computer. Hyper-V is a hypervisor that sits directly on the hardware, below the operating system. That has a surprising consequence. When you add the Hyper-V role to a server that already runs Windows Server, the hypervisor is installed underneath, and at the next boot it starts first. The Windows you installed no longer owns the hardware directly. It becomes a special virtual machine called the **management partition** (also called the parent partition), which keeps its drivers and management tools and is used to create and control the other virtual machines. A machine with the role installed is called a **Hyper-V host**, and the virtual machines are its **guests**.

This is why the role needs a restart: the hypervisor can only be put in place when the machine boots. It is also why a Hyper-V host should do little else. If the management partition is busy with another role such as a file server or a database, it competes with the guests for the same hardware, and a problem in that role can affect every VM.

### What the hardware must provide

Hyper-V depends on features in the processor, and it will not install or run properly without them. Microsoft's requirements are a 64-bit processor with **second-level address translation (SLAT)**, which lets the processor manage the memory of many VMs efficiently, plus virtualization extensions: Intel VT-x or AMD-V. Hardware-enforced **Data Execution Prevention (DEP)**, called XD on Intel and NX on AMD, must be available and turned on. Almost every server sold in the last decade meets these needs, but the virtualization setting is often **off by default** in the firmware setup screen. If it is off, the role may install but no VM will start, and Windows reports that the hypervisor is not running. Check the firmware first.

Beyond the processor, think about capacity. Microsoft says to plan for at least 4 GB of memory, but the real figure is the host's own needs plus the memory of every VM that will run at once. Disk matters too: VM files are large and every VM reads and writes them constantly, so use fast storage with room to grow. Module 38 showed how to size this. Harbor's three servers need about 24 GB of memory and 400 GB of disk between them, so the new host gets 64 GB of memory and a fast data volume.

### The role, the tools and where files go

Installing Hyper-V involves two separable parts. The **role** is the hypervisor itself and the services that run VMs. The **management tools** are **Hyper-V Manager**, the graphical console, and the **Hyper-V PowerShell module**, which provides the commands you will use throughout this module. The tools can be installed on their own, so an administrator can manage a remote host from a workstation without installing the role there.

One setting deserves attention before any VM exists: where the files live. By default Hyper-V keeps VM configuration under `C:\ProgramData` and virtual disks under `C:\Users\Public`, which puts everything on the system volume. Virtual disks grow, and a full system volume stops the host itself. Set both defaults to a separate data volume at the start. The VM folder is a working default, so `New-VM` uses it when you give no path. The virtual disk folder is only a suggestion: Hyper-V Manager and Windows Admin Center offer it, but `New-VM` and `New-VHD` ignore it, so in scripts give every disk an explicit path.

### Hyper-V in a lab

You can practice without a spare server. Windows 10 and 11 Pro and Enterprise include Hyper-V, turned on from Windows Features, which suits a home lab. You can also run a Hyper-V host inside a virtual machine, called **nested virtualization**, if the outer hypervisor passes the processor's virtualization extensions through to the VM. In Hyper-V, you do this on the outer host with `Set-VMProcessor -VMName <name> -ExposeVirtualizationExtensions $true` while the VM is off. Nested hosts are slower and are meant for learning and testing, not for production.

### In practice

Harbor's administrator first checks the new server. On a machine that does not yet have the role, `systeminfo` ends with a Hyper-V Requirements section that lists each of the points above and whether it is met. On a machine that already runs Hyper-V it instead reports that a hypervisor has been detected.

```powershell
systeminfo | Select-String "Hyper-V"
```

Then install the role with its tools and restart in one command. `-IncludeManagementTools` adds the console and the PowerShell module, and `-Restart` reboots when the installation is done.

```powershell
Install-WindowsFeature -Name Hyper-V -IncludeManagementTools -Restart
```

After the restart, confirm the role is installed and see the host's current settings, including the default folders:

```powershell
Get-WindowsFeature -Name Hyper-V
Get-VMHost
```

Move the defaults to the data volume, then check that `Get-VMHost` shows the new paths. Hyper-V creates a `Virtual Machines` subfolder inside the VM path:

```powershell
Set-VMHost -VirtualMachinePath "D:\VMs" -VirtualHardDiskPath "D:\VMs\Disks"
```

To manage the host from an administrator's server without installing the role there, add only the tools:

```powershell
Install-WindowsFeature -Name Hyper-V-Tools, Hyper-V-PowerShell
```

If the command succeeds but VMs refuse to start with a message about the hypervisor not running, the cause is almost always the virtualization setting in the firmware.

### Common mistakes

- Forgetting to enable virtualization in the firmware, then seeing a message that the hypervisor is not running.
- Leaving the default file locations on the system drive, which fills it as VMs grow.
- Installing the role with no plan to restart, and then wondering why no VM will start.
- Treating the host as a general-purpose server and installing other roles and applications on it.

### Key ideas

- Installing Hyper-V puts a hypervisor under Windows, and the original Windows becomes the management partition. A restart is needed.
- The processor needs 64-bit support, SLAT, Intel VT-x or AMD-V, and DEP, with virtualization turned on in the firmware.
- The role and the management tools (Hyper-V Manager and the PowerShell module) can be installed separately.
- Set the default folders for VM files onto a data volume before creating VMs.
- Keep other roles off a Hyper-V host. Nested virtualization is for labs only.

### Key terms

- **Hyper-V host**: a server with the Hyper-V role installed.
- **SLAT**: second-level address translation, a processor feature Hyper-V needs.
- **Hyper-V Manager**: the graphical console for Hyper-V.
- **Management partition**: the host's own Windows, running on top of the hypervisor.
- **Nested virtualization**: running Hyper-V inside a virtual machine.

## Lesson 2: Create and configure VMs

With the host built, Harbor's administrator can create the first virtual machine: HQ-APP02, which will take over the work of the oldest physical server. A virtual machine is only a set of settings plus files on disk. It has no hardware of its own, so building one means choosing what it should look like to the operating system inside. This lesson walks through those choices in the order you make them, and shows the settings you will change later. By the end you should be able to create a VM, give it an operating system, and set how it behaves when the host starts and stops.

### Choosing the generation

The first choice, and the only one you cannot change afterwards, is the **generation**. A **Generation 1** VM presents old-style BIOS firmware and a set of emulated legacy devices, such as an IDE disk controller and a legacy network card. It exists for older operating systems and 32-bit guests. A **Generation 2** VM presents modern UEFI firmware and a lean set of virtual devices, and it adds features such as **Secure Boot**, which checks that the boot software is trusted. It needs a 64-bit guest that supports UEFI, and that covers current Windows Server and current Linux. Microsoft recommends Generation 2 where the guest allows it. Several features later in this module, such as shielded VMs, need it. HQ-APP02 will run Windows Server, so it is Generation 2.

### The settings the wizard asks for

Whether you use the New Virtual Machine wizard or the `New-VM` command, you answer the same questions. The VM needs a **name** and a **location** for its files. It needs **startup memory**, the amount it is given when it starts. It needs a **virtual hard disk**, a file with the extension `.vhdx` that the guest sees as its disk, and a **virtual switch** to connect its network adapter to (the next lesson explains switches). Keep every VM's files in a folder of its own and use a naming standard, so that backup and replication jobs can find and treat each VM separately.

Then you choose the processors and the memory approach. **Virtual processors** are not reserved cores; the host schedules them onto real cores, so giving every VM the maximum "just in case" only makes them compete. Start with what the workload needs, usually two, and add more if monitoring shows a shortage. For memory, **Dynamic Memory** lets Hyper-V move memory between running VMs: you set a startup, a minimum and a maximum, and the host grows or shrinks the VM within that range. It uses a host's memory more efficiently, though some applications, notably those that manage their own memory such as database servers, do better with a fixed amount.

### Installing an operating system

A new VM has an empty disk, so, like a physical server, it needs an installer. The usual way is to attach an installation **ISO file**, an image of an installation disc, to the VM's virtual DVD drive and boot from it. You can also boot from the network, as in module 36. Once the installer is running, you install Windows Server just as you would on a physical machine. After the installation, remember to detach the ISO and check the boot order so the VM starts from its disk.

### Integration services and VM behavior

**Integration services** are components inside the guest that cooperate with the host. They provide clean shutdown from the host, time synchronization, a heartbeat that tells the host the guest is responding, and data exchange. Current Windows and most Linux versions include them. One service, **Guest services**, is off by default; turn it on if you want to copy files into a running VM from the host with `Copy-VMFile`.

Two settings decide how the VM behaves around host restarts. The **automatic start action** says what happens when the host boots: start the VM, start it only if it was running when the host stopped (`StartIfRunning`), or do nothing. The **automatic stop action** says what happens when the host shuts down: save the VM's state, turn it off like pulling the plug, or shut the guest down cleanly. Turning a VM off abruptly risks corrupting what it was doing, so use `ShutDown` or save the state for servers.

If you want many VMs from one prepared installation, you can copy a "golden" VM's disk. Do not copy it as it is. Run Sysprep first (module 36), so that each copy gets its own computer identity, or the clones will clash with each other on the domain.

### In practice

Create the VM with a new 60 GB disk and set its processor count. `-Generation 2` picks the UEFI type, `-MemoryStartupBytes` sets the startup memory, `-NewVHDPath` and `-NewVHDSizeBytes` create the disk, and `-SwitchName` connects it to the switch named LAN.

```powershell
New-VM -Name "HQ-APP02" -Generation 2 -MemoryStartupBytes 4GB -NewVHDPath "D:\VMs\HQ-APP02\HQ-APP02.vhdx" -NewVHDSizeBytes 60GB -SwitchName "LAN"
Set-VMProcessor -VMName "HQ-APP02" -Count 2
```

Attach the installation ISO and make the DVD drive the first boot device, so the VM starts from it:

```powershell
Add-VMDvdDrive -VMName "HQ-APP02" -Path "D:\ISO\WindowsServer.iso"
$dvd = Get-VMDvdDrive -VMName "HQ-APP02"
Set-VMFirmware -VMName "HQ-APP02" -FirstBootDevice $dvd
```

Start the VM and read its state. If `State` is `Running` and `MemoryAssigned` is not zero, it has started:

```powershell
Start-VM -Name "HQ-APP02"
Get-VM -Name "HQ-APP02" | Select-Object Name, State, ProcessorCount, MemoryAssigned
```

Set the start and stop actions, and turn on Dynamic Memory (the VM must be off for the memory change):

```powershell
Set-VM -Name "HQ-APP02" -AutomaticStartAction StartIfRunning -AutomaticStopAction ShutDown
Set-VMMemory -VMName "HQ-APP02" -DynamicMemoryEnabled $true -StartupBytes 2GB -MinimumBytes 1GB -MaximumBytes 4GB
```

To see the screen of the VM, open its console from Hyper-V Manager with Connect, or run `vmconnect.exe localhost HQ-APP02`.

### Common mistakes

- Creating a Generation 1 VM for a modern guest and then not being able to use UEFI features, because the generation cannot be changed.
- Choosing a Generation 2 VM for an older guest that does not support UEFI.
- Giving every VM the maximum number of processors "just in case".
- Forgetting to remove the ISO or to change the boot order after installing.
- Cloning a VM without Sysprep, so two machines share an identity.

### Key ideas

- The generation (1 for BIOS and older guests, 2 for UEFI and modern guests) is fixed when the VM is created.
- A VM needs a name, file location, startup memory, a virtual hard disk and a virtual switch.
- Install the operating system from an ISO on the virtual DVD drive, then remove it.
- Dynamic Memory shares memory between VMs. Virtual processors should match the workload, not the maximum.
- Integration services connect guest and host, and the automatic start and stop actions decide what happens when the host restarts.
- Run Sysprep before cloning a VM.

### Key terms

- **Generation 1 / Generation 2**: BIOS-style and UEFI-style VM types, fixed at creation.
- **VHDX**: the virtual hard disk file format.
- **Startup memory**: the memory a VM is given when it starts.
- **Dynamic Memory**: a setting that lets Hyper-V adjust a VM's memory between a minimum and a maximum.
- **Automatic start / stop action**: what a VM does when the host starts or shuts down.
- **Integration services**: guest components that cooperate with the host.

## Lesson 3: Virtual switches

HQ-APP02 is running, but it cannot reach anything. Like a physical server, a VM's network adapter does nothing until it is plugged into a switch, and in Hyper-V that is a **virtual switch**: software in the host that connects the virtual adapters of VMs to each other and to the physical network. Harbor's administrator has to decide who should be able to reach this server: the whole office, only the host, or only other test VMs. This lesson explains the three kinds of switch, what each connects, and the settings that decide whether you can still manage the host afterwards.

### Three kinds of switch

Each switch has a type that decides what it connects. An **external switch** is bound to a physical network adapter on the host. VMs on it can reach the real network, and the real network can reach them, which makes it the usual choice for production VMs. HQ-APP02, which the staff must reach, goes on an external switch named LAN.

An **internal switch** connects the VMs and the host, but not the outside network. It suits a management network between the host and its VMs, or a test network the host needs to see. A **private switch** connects only the VMs that use it. Not even the host can reach that network, which makes it a good isolated lab for testing something risky. A frequent beginner mistake is to put a VM on a private or internal switch and then wonder why it cannot browse the internet. Neither type connects outward.

### What changes on the host

Creating an external switch that the host shares changes the host's own networking. The host's connection to the physical network moves from the physical adapter onto a new **virtual adapter** named "vEthernet (LAN)", which now carries the host's IP address, while the physical adapter becomes part of the switch. The host and the VMs share the physical port, and the VMs appear on the network as separate computers, each with its own MAC address, IP address, DNS name and firewall rules.

The option **Allow management operating system to share this network adapter** (`-AllowManagementOS $true`) controls whether the host keeps a virtual adapter on the new switch. If you clear it on a server that has only one network adapter, the host loses its own network connection the moment the switch is created. On a server you manage remotely, that locks you out and you need physical or console access to recover. Either keep the option on or give the host a second adapter for management.

### How traffic flows between VMs

A virtual switch behaves like a physical switch that happens to live in memory. Two VMs connected to the same switch exchange traffic inside the host: the frames go from one virtual adapter to the other and never touch a network cable, so such traffic is fast and does not load the physical network. A VM talking to a computer outside the host goes through the external switch and out through the physical adapter. This is also why you can build a realistic lab on one machine. Put a domain controller VM and a client VM on a private switch, and they form a complete network that nothing else can reach, with no need to touch the office network. Many hosts therefore carry several switches: one external for production, one internal for management and one or more private ones for tests.

### VLANs, teaming and adapter settings

If the physical network uses VLANs, which divide one cable into several separate networks, you can place a VM on one by setting a **VLAN ID** on its virtual adapter. The VM's traffic is then tagged. The physical switch port the host is connected to must be a trunk port that allows the VLANs you use, or the traffic never arrives.

One external switch binds to one physical adapter, or to a team of adapters. For more speed and resilience, Windows Server includes **Switch Embedded Teaming (SET)**, which combines several physical adapters under one virtual switch, so the failure of one cable does not cut the VMs off. Finally, each virtual adapter has security settings of its own, such as **MAC address spoofing**, which lets a VM send traffic from another MAC address, and **DHCP guard**, which blocks a VM from answering as a DHCP server. Leave these at the secure defaults unless a specific application, such as a network load balancer, needs a change.

### In practice

List the switches and the physical adapters on the host first, so you use the right adapter name:

```powershell
Get-VMSwitch
Get-NetAdapter
```

Create an external switch named LAN on the adapter called Ethernet, and an internal switch named Mgmt:

```powershell
New-VMSwitch -Name "LAN" -NetAdapterName "Ethernet" -AllowManagementOS $true
New-VMSwitch -Name "Mgmt" -SwitchType Internal
```

Create a private switch for a lab, and connect HQ-APP02's adapter to the LAN switch:

```powershell
New-VMSwitch -Name "Lab" -SwitchType Private
Connect-VMNetworkAdapter -VMName "HQ-APP02" -SwitchName "LAN"
```

Put the VM's adapter on VLAN 20, then check the VM's adapter:

```powershell
Set-VMNetworkAdapterVlan -VMName "HQ-APP02" -Access -VlanId 20
Get-VMNetworkAdapter -VMName "HQ-APP02"
```

Inside the VM, run `ipconfig /all`: the VM should show an address from the right network. If it shows an address beginning 169.254, it received no answer from DHCP, which points to the wrong switch type, the wrong VLAN, or a trunk problem on the physical port.

### Common mistakes

- Creating an external switch on a remote host's only adapter without sharing it with the management operating system, and losing remote access.
- Picking a private switch and then wondering why the VMs cannot reach the internet.
- Giving two cloned VMs the same static IP address.
- Setting a VLAN ID on the VM when the physical switch port is not a trunk, so traffic never arrives.

### Key ideas

- An external switch reaches the physical network, an internal switch reaches the host and VMs, and a private switch reaches only the VMs.
- An external switch moves the host's own network connection onto a virtual adapter. Keep the management operating system sharing it on a single-adapter host.
- Each VM adapter has its own MAC address and needs its own IP address.
- A VLAN ID tags a VM's traffic and needs a trunk port. SET combines several adapters under one switch.
- Leave adapter security settings such as MAC spoofing and DHCP guard at their defaults.

### Key terms

- **External / internal / private switch**: the three Hyper-V switch types.
- **Management operating system**: the host's own Windows, which can share an external switch.
- **VLAN ID**: a tag that places a VM's traffic on a particular VLAN.
- **SET (Switch Embedded Teaming)**: combining several physical adapters under one virtual switch.

## Lesson 4: Checkpoints

Before installing a monthly update on HQ-APP02, Harbor's administrator wants a safety net: a way to go back in minutes if the update breaks the accounting application. Hyper-V offers that through the **checkpoint**, a saved point in a VM's life that you can return to. Used for a day or two around a risky change, checkpoints are one of the best things about virtualization. Left in place for weeks, they cause the problems in this lesson. By the end you should know how a checkpoint works on disk, how the two types differ, when applying one is dangerous, and how to use them with a simple policy.

### How a checkpoint works

A VM's disk is a `.vhdx` file. When you take a checkpoint, Hyper-V stops writing to that file and keeps it as it was. From then on every change the VM makes goes into a new file, a **differencing disk** with the extension `.avhdx`, that sits on top of the original. The VM sees one normal disk, because Hyper-V reads each block from the new file if it changed and from the original if not.

This explains both operations. **Applying** a checkpoint throws away the newer differencing disk and returns the VM to the saved state, so everything done since is lost. **Deleting** a checkpoint does the opposite: the changes in the differencing disk are merged back into the parent disk, so the VM keeps its current state and the safety net is gone. Merging happens in the background and can take time on a large disk, so do not turn the host off while it runs.

### Production and standard checkpoints

Hyper-V has two types, and the difference is important. A **production checkpoint** asks the guest to prepare itself. On a Windows guest it uses the **Volume Shadow Copy Service (VSS)**, the same technology used by backup software, so that applications finish their writes and the data on disk is consistent. On Linux it freezes the file system. A production checkpoint does not save memory. When you apply one, the VM starts as if it had been restored from a backup, going through a normal startup. This is the default type, and the right choice for servers.

A **standard checkpoint** also saves the VM's memory and running state. Applying it returns the VM to exactly that moment, still running, with open programs where you left them. That sounds better, but it takes no care for the applications. A database that was halfway through a write is simply put back with its memory, and a system that replicates data with other servers can end up out of step. Microsoft warns that standard checkpoints can cause data consistency issues with systems that replicate between nodes, such as Active Directory. Use standard checkpoints for test machines, where you want to jump back to a running state and nothing else depends on the data.

You choose the type per VM. `Production` takes a production checkpoint and falls back to a standard one if it cannot. `ProductionOnly` never falls back. `Standard` always takes the full kind, and `Disabled` turns checkpoints off.

### What a checkpoint is not

A checkpoint is **not a backup**. The differencing disk and its parent live on the same storage as the VM. If the disk or the host fails, both are lost, so checkpoints protect against a bad change, not against hardware failure, deletion or malware. For recovery from loss you need real backup, which module 44 covers.

Be especially careful with domain controllers. Active Directory keeps a counter that increases with each change, the update sequence number, and the controllers compare it with each other. If a domain controller is returned to an earlier state by applying a checkpoint, its counter goes backwards while the other controllers remember the later values, and the domain can end up with inconsistent copies of its data. This is called a USN rollback. Current Windows Server on a supported hypervisor has protection that detects the rollback, but the safe way to recover a domain controller is from a proper backup.

### Keeping checkpoints from becoming a problem

Checkpoints that stay in place cost space and speed. The differencing disk grows with every change, reads may have to look through several files, and a long chain of checkpoints takes a long time to merge when you finally delete it. The remedy is a short policy: take a checkpoint before a planned change, keep it only as long as it takes to confirm the change is good, and then delete it. Many sites also limit who may create checkpoints, because a forgotten one is invisible until the disk fills. For a busy database server that does not need them, you can disable checkpoints altogether.

Never delete the `.avhdx` files by hand in File Explorer. Hyper-V tracks the chain, and removing a file breaks the VM's disk. Always remove checkpoints through Hyper-V Manager or PowerShell.

### In practice

Set the checkpoint type for HQ-APP02 to production. This is the default on current Hyper-V, but setting it explicitly shows what the VM uses.

```powershell
Set-VM -Name "HQ-APP02" -CheckpointType Production
```

Take a checkpoint before the update, then list the checkpoints to confirm. Give it a name that says why it exists and when:

```powershell
Checkpoint-VM -Name "HQ-APP02" -SnapshotName "Before patch 2027-01"
Get-VMCheckpoint -VMName "HQ-APP02"
```

If the update breaks the application, roll back. If it is fine, delete the checkpoint, which merges the disk:

```powershell
Restore-VMCheckpoint -Name "Before patch 2027-01" -VMName "HQ-APP02" -Confirm:$false
Remove-VMCheckpoint -VMName "HQ-APP02" -Name "Before patch 2027-01"
```

Run `Get-VMCheckpoint` across all VMs from time to time to find forgotten ones:

```powershell
Get-VM | Get-VMCheckpoint | Select-Object VMName, Name, CreationTime
```

Any checkpoint that is weeks old needs a decision: delete it or explain why it stays.

### Common mistakes

- Treating a checkpoint as a backup.
- Leaving checkpoints in place for months until the disk fills or the merge takes hours.
- Using standard checkpoints on a server with a database, and getting inconsistent data after an apply.
- Applying a checkpoint to a domain controller.
- Deleting the checkpoint files by hand instead of through Hyper-V, which breaks the VM's disk chain.

### Key ideas

- A checkpoint freezes the VM's disk and sends new writes to a differencing `.avhdx` file. Applying discards the changes, deleting merges them.
- A production checkpoint is application-consistent through VSS and has no memory state. A standard checkpoint saves memory but is not safe for servers with data.
- A checkpoint is not a backup, because it lives on the same storage.
- Never roll a domain controller back with a checkpoint.
- Take a checkpoint before a change, keep it briefly, then delete it through Hyper-V.

### Key terms

- **Checkpoint**: a saved point in a VM's state that it can return to.
- **Production checkpoint**: an application-consistent checkpoint using VSS, without memory.
- **Standard checkpoint**: a checkpoint that includes memory and running state.
- **AVHDX**: the differencing disk file a checkpoint creates.
- **USN rollback**: the Active Directory inconsistency caused by returning a domain controller to an earlier state.

## Lesson 5: Hyper-V Replica

A checkpoint cannot help if the host itself burns out, floods or is stolen. Harbor Accounting's owner asks what happens to HQ-APP02 then. The answer is **Hyper-V Replica**, a built-in feature of Windows Server that keeps a copy of a VM on a second host, in another room or another building, up to date over the ordinary network. If the first host is lost, the copy can be started. This lesson explains how replication works, how to set it up, the three kinds of failover and what Replica does not protect against. By the end you should be able to enable replication for a VM and test that the copy really starts.

### How replication works

Replica needs no shared storage and no cluster. You have a **primary** host that runs the VM and a **replica** host that holds an offline copy of it. The first time, the whole VM is copied: this is the **initial replication**. It can be sent over the network at once, scheduled for a quiet time, or copied to an external drive and carried to the other site when the VM is large or the link is slow.

After that, Hyper-V tracks which blocks of the VM's disks change, and sends only those changes at a regular interval, called the **replication frequency**, which you set to 30 seconds, 5 minutes or 15 minutes. The replica VM is never running while replication continues. It is a set of files that stays a little behind the primary. The replication is **asynchronous**, meaning the primary does not wait for the copy to confirm before it carries on, which keeps the VM fast but means that the copy lags. If the primary fails, whatever changed since the last transfer is lost. Microsoft calls that gap the recovery point objective. A short interval loses less and costs more network traffic.

### Preparing the two hosts

Both hosts need the Hyper-V role. The replica host must be allowed to receive replication, which you turn on with the replication server settings. You choose how the hosts prove who they are. **Kerberos** authentication, over HTTP on port 80, suits two hosts in the same Active Directory domain, but traffic is not encrypted by this choice alone. **Certificate-based** authentication, over HTTPS on port 443, encrypts the traffic and suits hosts that are not in a trusted domain, for example at a hosting company. On the replica host the matching firewall rule must also be enabled, and it is off by default. Forgetting this rule is the most common reason replication fails to start.

You can also keep older versions of the replica, called **recovery points**, so that you can start from an earlier state if the latest copy contains a mistake. And Microsoft's current guidance describes extending replication to a third host. Keep it simple at first: one primary, one replica.

### The three kinds of failover

Replication is only useful if you can start the copy, and Hyper-V gives three ways to do it, each for a different situation.

A **test failover** creates a temporary copy of the replica on the replica host, named like the VM with " - Test" added, without interrupting replication or touching the primary. The test copy is not connected to any network by default, so it cannot clash with the real VM. It is how you prove the plan works, and you should run one before you rely on the setup. When you are done you stop it, and Hyper-V deletes the temporary copy.

A **planned failover** is for a move you control, such as moving the VM before the primary host is shut down for maintenance. You shut the VM down first, because a planned failover requires it. Hyper-V then sends the last changes to the replica before the replica takes over, so no data is lost. Afterwards you reverse the direction of replication, so the old primary becomes the replica.

An **unplanned failover** is for when the primary is already gone. You fail over on the replica host, choosing the latest recovery point or an earlier one, and anything the primary had not yet sent is lost. Hyper-V creates a checkpoint of the replica and leaves the VM off, so you start it, check that it works, and then complete the failover, which merges the checkpoint and removes the other recovery points. When the primary comes back, you mark its old VM as a replica target and reverse the replication to synchronize it with the new running copy.

### The network at the recovery site

A replica VM that starts in a different building often needs different IP settings, because the recovery site is on another network. Hyper-V lets you set a **failover TCP/IP** address on the replica, which it injects into the guest when the replica starts, so the VM comes up with the right address instead of the old one. Plan this before a disaster, along with DNS and the firewall rules. A VM that is running but unreachable is not much use.

### What Replica is not

Replica is disaster recovery, not backup and not high availability. A cluster restarts a VM on another node within minutes and loses no data because its storage is shared. Replica works across sites and without shared storage, but loses a little data and is started by a person. Many organizations use both. And because Replica copies changes, it copies mistakes too. If a user deletes a database or ransomware encrypts the disk, the damage reaches the replica within minutes. Recovery points soften this, but the protection against deletion and malware is real backup.

### In practice

First, on the replica host HV-HOST02, allow it to receive replication using Kerberos and open the firewall rule. `-ReplicationAllowedFromAnyServer` is acceptable in a lab. In production, limit it to named hosts with `New-VMReplicationAuthorizationEntry`.

```powershell
Set-VMReplicationServer -ReplicationEnabled $true -AllowedAuthenticationType Kerberos -ReplicationAllowedFromAnyServer $true -DefaultStorageLocation "D:\Replica"
Enable-NetFirewallRule -DisplayName "Hyper-V Replica HTTP Listener (TCP-In)"
```

Then, on the primary host HV-HOST01, enable replication of HQ-APP02 with a 5-minute (300-second) interval and send the first copy:

```powershell
Enable-VMReplication -VMName "HQ-APP02" -ReplicaServerName "HV-HOST02" -ReplicaServerPort 80 -AuthenticationType Kerberos -ReplicationFrequencySec 300
Start-VMInitialReplication -VMName "HQ-APP02"
```

Check the state. `State` should reach `Replicating` and `Health` should read `Normal`. A health of `Warning` or `Critical` means replication is falling behind or has stopped, and the cmdlet `Measure-VMReplication` shows how far.

```powershell
Get-VMReplication -VMName "HQ-APP02"
Measure-VMReplication -VMName "HQ-APP02"
```

Finally, on the replica host, run a test failover, start the test copy and check that it boots (it has no network connection, so use its console), then stop the test, which deletes the copy:

```powershell
Start-VMFailover -VMName "HQ-APP02" -AsTest
Start-VM -Name "HQ-APP02 - Test"
Stop-VMFailover -VMName "HQ-APP02"
```

### Common mistakes

- Setting up replication and never testing a failover, so the first real test is the disaster.
- Forgetting the firewall rule on the replica host.
- Expecting zero data loss. Replica is asynchronous, and an unplanned failover can lose the last few minutes.
- Treating Replica as a backup.
- Not planning the network and IP addresses at the recovery site.

### Key ideas

- Replica copies a VM from a primary to a replica host with no shared storage, sending changes every 30 seconds, 5 minutes or 15 minutes.
- Replication is asynchronous, so the copy lags and an unplanned failover can lose recent changes.
- The replica host must be enabled to receive replication, with a firewall rule and Kerberos (HTTP) or certificate (HTTPS) authentication.
- Test failover proves the plan, planned failover moves without data loss, and unplanned failover recovers from a failed primary.
- The replica can get a different IP address at the recovery site. Replica is not a backup.

### Key terms

- **Hyper-V Replica**: built-in asynchronous replication of VMs between hosts.
- **Primary / replica VM**: the running VM and its turned-off copy.
- **Replication frequency**: how often changes are sent.
- **Test / planned / unplanned failover**: the three ways to start the replica.
- **Recovery point**: a saved version of the replica that can be started.
- **Asynchronous replication**: replication that does not make the primary wait for the copy.

## Lesson 6: Live Migration and Storage Live Migration

HV-HOST01 needs a firmware update and a restart, but HQ-APP02 is running the accounting application and staff are using it. Shutting the VM down means telling everyone to stop work. **Live Migration** removes that problem: it moves a running VM from one Hyper-V host to another while users stay connected, so the host can be emptied, patched and restarted without a service outage. A second feature, **Storage Live Migration**, does the same for the VM's files, so that you can move them to new storage while the VM keeps running. This lesson explains what happens during a move, which setups are possible, what must match on the two hosts, and how to configure and run it.

### How a running VM moves

The difficulty is that a running VM's memory keeps changing while you copy it. Hyper-V solves this by copying in rounds. Follow the rounds in the diagram: first, the VM's memory is copied to the destination host while the VM keeps running on the source. During that copy some memory pages change, so the next round copies only the pages that changed. Each round has less to copy than the last. When what remains is small enough, Hyper-V pauses the VM for a very short moment, sends the last changes and the processor state, and resumes the VM on the destination. Connections survive because the pause is brief, and users usually notice nothing.

{{visual:live-migration-rounds}}

Notice what this requires. Both hosts must be running throughout, and they must be able to reach each other quickly over the network. Live Migration is therefore a way to plan maintenance and balance load. It cannot rescue a VM from a host that has already failed, which is the job of Replica or a cluster.

### Three ways to move

Where the VM's files are decides how much has to move. In a **failover cluster**, the VM's disks sit on shared storage that both hosts can see, so only the memory and state move. This is the fastest kind and the usual setup in production. The cluster also decides on which host the VM runs and restarts it elsewhere if a host fails.

**Shared-nothing Live Migration** moves a VM between hosts that share no storage, including two standalone servers such as Harbor's. The memory and the VM's files are both copied, so it takes longer and uses much more network bandwidth, but it needs no cluster. **Storage Live Migration** keeps the VM on its host but moves its files to another location, for example from a volume that is nearly full to a new one. The VM keeps running while the disk is copied, then switches to the new location.

### What must be ready on both hosts

A move only works if the destination can run the VM exactly as the source does. The processors must be from the same manufacturer, Intel to Intel or AMD to AMD. If the processor generations differ, you can turn on **processor compatibility** for the VM, which hides the newest processor features so the VM can move to an older host. The setting can only be changed while the VM is off. The destination also needs a virtual switch with the same name as the one the VM uses, otherwise the VM arrives without a network connection, and it needs enough free memory.

Live Migration has to be enabled on both hosts, and the hosts must authenticate each other. The two options are **Kerberos** and **CredSSP**. Kerberos lets you start a move from any computer, but it needs **constrained delegation** to be set up in Active Directory for each host: a setting on a host's computer account that allows it to act on your behalf towards the other host, for the services `cifs` (to move storage) and `Microsoft Virtual System Migration Service` (to move VMs). CredSSP needs no delegation, but you must be signed in to the source host when you start the move. Microsoft documents that, starting with Windows Server 2025, Credential Guard is on by default for domain-joined servers that are not domain controllers, so CredSSP-based live migration no longer works there. Use Kerberos with constrained delegation.

### Speed, security and limits

The **performance option** decides how memory is sent. **TCP/IP** simply sends it. **Compression**, the default, uses spare processor time to shrink the data and lower the traffic. **SMB** uses the file-sharing protocol, which can spread the traffic over several network cards and use RDMA, a hardware feature for very fast transfers.

Security needs thought. Microsoft states that live migration traffic is not encrypted when sent over the network, and it contains the VM's memory, which can include passwords and keys. Put migration on a dedicated, private network, such as a separate VLAN, and tell Hyper-V to use only that network. Finally, a host only runs a few migrations at once, two by default, because more would saturate the network and slow every move.

### In practice

On both hosts, enable Live Migration, choose Kerberos and compression, and add the migration network, here the host's address on the private 10.0.50.0 network:

```powershell
Enable-VMMigration
Set-VMHost -VirtualMachineMigrationAuthenticationType Kerberos
Set-VMHost -VirtualMachineMigrationPerformanceOption Compression
Add-VMMigrationNetwork 10.0.50.11
```

Move the running HQ-APP02 and its files to HV-HOST02. `-IncludeStorage` makes it a shared-nothing move, and `-DestinationStoragePath` says where the files go on the new host:

```powershell
Move-VM -Name "HQ-APP02" -DestinationHost "HV-HOST02" -IncludeStorage -DestinationStoragePath "D:\VMs\HQ-APP02"
```

Move only the files on the same host:

```powershell
Move-VMStorage -VMName "HQ-APP02" -DestinationStoragePath "E:\VMs\HQ-APP02"
```

In a cluster, move the VM through the cluster so that it stays highly available:

```powershell
Move-ClusterVirtualMachineRole -Name "HQ-APP02" -Node "HV-HOST02" -MigrationType Live
```

To let a VM move to a host with an older processor, turn on compatibility while the VM is off:

```powershell
Set-VMProcessor -VMName "HQ-APP02" -CompatibilityForMigrationEnabled $true
```

If a move fails, read the error text first. A missing switch with the same name on the destination, an authentication or delegation error, too little memory on the destination, or a processor difference are the usual causes. The Hyper-V logs in Event Viewer, **Hyper-V-VMMS** and **Hyper-V-Worker**, give the details. An error that mentions "No credentials are available in the security package" points to a CredSSP sign-in problem.

### Common mistakes

- Moving VMs over a shared production network, which slows users and exposes VM memory on the wire.
- Different virtual switch names on the two hosts, so the VM arrives with no network.
- Choosing Kerberos but never configuring constrained delegation, and then getting authentication errors.
- Forgetting processor compatibility when hosts have different generations.
- Treating Live Migration as a disaster recovery tool. Both hosts must be running; use Hyper-V Replica or backup for a failed host.

### Key ideas

- Live Migration copies memory in rounds while the VM runs, then pauses the VM for a moment to finish and resumes it on the destination.
- In a cluster only memory moves. Shared-nothing migration moves memory and files between unclustered hosts. Storage Live Migration moves only the files.
- Both hosts need Live Migration enabled, matching switch names, enough memory, and compatible processors.
- Kerberos needs constrained delegation. CredSSP needs you signed in and does not work on Windows Server 2025.
- Migration traffic is not encrypted. Use a dedicated private network.

### Key terms

- **Live Migration**: moving a running VM to another host with no loss of service.
- **Shared-nothing Live Migration**: a live move between hosts that do not share storage.
- **Storage Live Migration**: moving a running VM's files to another location.
- **Processor compatibility**: a VM setting that lets it move between different processor generations.
- **Constrained delegation**: an Active Directory setting that lets one host act for you on another, needed for Kerberos moves.
- **Performance option**: how migration traffic is sent (TCP/IP, compression or SMB).

## Lesson 7: Guarded fabric and shielded VMs

Every protection so far assumed the host's administrators are trustworthy. Consider what a Hyper-V administrator can do: open any VM's console, attach its disk to another machine and read it, or export the whole VM and run it somewhere else. For Harbor's own server room that is acceptable. It is not acceptable when the VMs run on infrastructure managed by other people, such as a hosting provider, a large IT team, or an account that an attacker has taken over. A **guarded fabric** is Microsoft's answer: it lets a VM start only on hosts that have proved they are healthy and approved, and it encrypts the VM so that a copied disk file is useless. By the end of the lesson you should understand each part, how a shielded VM starts, and what it does and does not protect.

### The problem: protecting a VM from its own host

Microsoft states the danger plainly: if a VM gets out of an organization, maliciously or accidentally, it can be run on any other system. A stolen `.vhdx` file, a copied backup or a compromised host all give an attacker the VM's contents. High-value machines such as domain controllers, sensitive file servers and HR systems are the main concern. The solution has to work even if the person managing the host is the threat, so the VM's protection cannot depend on the host's own trust.

### The three parts of a guarded fabric

A guarded fabric has three parts. **Guarded hosts** are Hyper-V hosts that have passed a health check and are allowed to run protected VMs. **Shielded VMs** are the protected VMs themselves. The **Host Guardian Service (HGS)** is the service in the middle that decides which hosts are trusted. Microsoft describes HGS as typically a cluster of three nodes. You keep it in its own secured area, often its own small domain, managed by a few trusted people, separate from the administrators of the Hyper-V hosts.

HGS does two jobs. **Attestation** is the check that a host is healthy and approved. **Key protection** holds the keys a shielded VM needs to start, and releases them only to a host that passed attestation. A shielded VM cannot be turned on without those keys, so a host that fails attestation simply cannot run it, and the same is true of any other machine the files are copied to.

### How a host proves it is trustworthy

HGS supports two attestation modes. **TPM-trusted attestation** is the stronger one and is what Microsoft recommends. It needs TPM 2.0 and UEFI with Secure Boot on the host. The host's TPM, a security chip, records measurements of everything that was loaded during boot, and HGS approves the host only if the TPM identity, the boot sequence and the code integrity policy match what the administrators approved. This means a host that has been tampered with, or booted something unexpected, is refused.

**Host key attestation** is a simpler mode for hosts that have no TPM 2.0. The host proves it holds a registered cryptographic key. It gives weaker assurances, because it does not check the host's boot state, but it needs fewer steps and works on ordinary server hardware. You can move to TPM-trusted attestation later when you buy new hardware. An older mode that trusted hosts based on membership of an Active Directory group, called admin-trusted attestation, is deprecated beginning with Windows Server 2019.

### What makes a VM shielded

A **shielded VM** is a Generation 2 VM that has a virtual TPM and a disk encrypted with BitLocker, and that can run only on healthy, approved hosts. The BitLocker keys are protected by the virtual TPM, whose own keys are released only by HGS. Without them, nobody can read the disk, whether they copy the file, back it up or attach it to another machine. By default only the operating system disk is encrypted automatically, and you can encrypt data disks as well.

A shielded VM also closes the doors the host administrator normally uses. The console, PowerShell Direct and other host-side ways into the guest are blocked. The guest's own remote tools, such as Remote Desktop or PowerShell remoting over the network, still work, because they depend on accounts inside the VM, not on the host.

The owner also controls how the VM is built. A **shielding data file**, with the extension `.pdk`, holds the owner's secrets, such as the local administrator password, the domain-join details and the certificates the VM may use. Only the owner can read it. The VM is created from a signed **template disk**, so the owner knows exactly which operating system image was used and that it was not changed on the way. Microsoft also provides an **encryption supported** mode, which uses the same encryption but still allows console access. It suits environments that want the encryption without the lockout.

### What it does not do

A guarded fabric protects the VM from its host. It does not fix a badly secured guest: patching, passwords and firewalls inside the VM still matter. Shielded VMs can move by Live Migration, but only between guarded hosts. And HGS itself becomes critical. If you lose its keys and certificates, the shielded VMs cannot start at all. Put HGS under different administrators and in a different domain than the hosts it protects, and back up its keys and certificates, keeping them offline.

### In practice

Guarded fabric work is usually set up once by a small team. On a Hyper-V host that will become a guarded host, add the feature:

```powershell
Install-WindowsFeature HostGuardian
```

Point the host at the HGS cluster. The addresses below are examples:

```powershell
Set-HgsClientConfiguration -KeyProtectionServerUrl "http://hgs.corp.example/KeyProtection" -AttestationServerUrl "http://hgs.corp.example/Attestation"
Get-HgsClientConfiguration
```

`Get-HgsClientConfiguration` reports whether the host passed attestation: `IsHostGuarded` reads `True` when it did. Only Generation 2 VMs can be shielded, so check which ones you have:

```powershell
Get-VM | Select-Object Name, Generation
```

Creating the shielded VM is done with the shielded VM tools in Remote Server Administration Tools, which build the shielding data file and the signed template disk, and the VM is then deployed from that template, usually through System Center Virtual Machine Manager or another orchestrator. If a shielded VM will not start, check first whether the host passed attestation, then the HGS event logs, then whether the VM's key protector matches the HGS the host is pointed at.

### Common mistakes

- Putting HGS in the same domain and under the same administrators it is meant to protect against.
- Losing the HGS keys and certificates, and with them every shielded VM.
- Expecting a shielded VM to be usable from Hyper-V Manager console afterwards.
- Using Generation 1 VMs, which cannot be shielded.
- Assuming shielding replaces security inside the guest.

### Key ideas

- A guarded fabric protects VMs from the administrators and the hardware of the host that runs them.
- HGS provides attestation (is this host approved?) and key protection (release keys only to approved hosts).
- TPM-trusted attestation is the strongest mode and needs TPM 2.0. Host key attestation is simpler and weaker. Admin-trusted attestation is deprecated.
- A shielded VM is Generation 2, has a virtual TPM and a BitLocker-encrypted disk, and blocks host-side console access.
- A shielding data file and a signed template disk control how the VM is created. Loss of HGS keys means loss of the VMs.

### Key terms

- **Guarded fabric**: Hyper-V hosts, HGS and shielded VMs working together.
- **Host Guardian Service (HGS)**: the service that attests hosts and releases keys to approved ones.
- **Guarded host**: a Hyper-V host that has passed attestation.
- **Attestation**: the check that proves a host is healthy and approved.
- **TPM**: a security chip that records measurements of how a machine booted.
- **Shielded VM**: an encrypted Generation 2 VM whose keys are protected by HGS.
- **Shielding data file**: a `.pdk` file holding the owner's secrets for a shielded VM.
