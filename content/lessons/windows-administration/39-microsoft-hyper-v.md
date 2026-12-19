# Module 39: Microsoft Hyper-V

Module 38 explained what virtualization is. This module is the hands-on side: **Hyper-V**, the hypervisor built into Windows Server. You will install the role, create and configure virtual machines, connect them with virtual switches, protect them with checkpoints, and copy a running VM to a second host with **Hyper-V Replica**. Every command here is real PowerShell from the Hyper-V module, so you can run it in a lab.

## Lesson 1: Install Hyper-V

Hyper-V is a Windows Server role. Installing it turns the server into a **Hyper-V host**: the hypervisor starts first at boot, and the Windows you installed becomes the management partition that runs on top of it.

### Key ideas
- Before installing, check the hardware. The processor needs 64-bit support, **second level address translation (SLAT)** and hardware virtualization (Intel VT-x or AMD-V), and that setting must be turned on in the UEFI firmware. Data Execution Prevention (Intel XD or AMD NX) must be on as well.
- A host needs enough RAM for the host itself plus every VM it will run, and enough fast disk for the VM files. Plan these before you install, using the sizing method from Module 38.
- The role is named **Hyper-V**. It needs a restart to finish: the hypervisor can only load at boot.
- The **management tools** are separate from the role. **Hyper-V Manager** is the graphical console and the **Hyper-V PowerShell module** is the scripting interface. You can install the tools alone on a workstation or another server and manage a remote host from there.
- Run Hyper-V on a dedicated host. Keep other server roles off it, so a problem in another role cannot take down every VM.
- A **nested** setup (Hyper-V running inside a VM) is possible in a lab if the outer hypervisor exposes the virtualization extensions to the VM. It is not intended for production.
- Set the default folders for virtual machine and virtual disk files at the start. The default is under `C:\ProgramData` and `C:\Users\Public`, which puts the VM files on the system volume. Point them at a separate data volume instead.

### In practice
- Check that the hardware is ready (on a computer without Hyper-V installed, `systeminfo` lists each requirement):

```powershell
systeminfo | Select-String "Hyper-V"
```

- Install the role with its management tools, and restart:

```powershell
Install-WindowsFeature -Name Hyper-V -IncludeManagementTools -Restart
```

- After the restart, confirm the role and the host:

```powershell
Get-WindowsFeature -Name Hyper-V
Get-VMHost
```

- Move the default storage locations to a data volume:

```powershell
Set-VMHost -VirtualMachinePath "D:\VMs" -VirtualHardDiskPath "D:\VMs\Disks"
```

- Install only the tools on an administrator's computer to manage a remote host:

```powershell
Install-WindowsFeature -Name Hyper-V-Tools, Hyper-V-PowerShell
```

On Windows 11 Pro, Hyper-V is turned on from Windows Features instead (the feature is named Hyper-V), which is handy for a home lab.

### Common mistakes
- Forgetting to enable virtualization in the firmware, then seeing a message that the hypervisor is not running.
- Leaving the default file locations on the system drive, which fills it as VMs grow.
- Installing the role with no plan to restart, and then wondering why no VM will start.
- Treating the host as a general-purpose server and installing other roles and applications on it.

### Key terms
- **Hyper-V host**: a server with the Hyper-V role installed.
- **SLAT**: second level address translation, a processor feature Hyper-V needs.
- **Hyper-V Manager**: the graphical console for Hyper-V.
- **Management partition**: the host's own Windows, running on top of the hypervisor.

## Lesson 2: Create and configure VMs

A virtual machine is a set of settings plus its disk files. Creating one means choosing a generation, memory, processors, a disk and a network, then giving it an operating system to boot.

### Key ideas
- Choose the **generation** first, because it cannot be changed later. **Generation 2** (UEFI, Secure Boot, a lean set of virtual devices) is the right choice for modern 64-bit Windows Server and current Linux guests. **Generation 1** is for older or 32-bit guests.
- A new VM has a **name**, a **location** for its files, a **startup memory** value, a **virtual switch** and a **virtual hard disk**. The wizard and `New-VM` ask for the same things.
- Give the VM an operating system by attaching an installation **ISO** image to its virtual DVD drive, or by booting from the network. Then install Windows as you would on a physical server (Module 3).
- Settings you can change afterwards include the number of **virtual processors**, the amount of memory, and the **Dynamic Memory** settings (startup, minimum and maximum). Most memory and processor changes need the VM to be turned off. Some memory changes can be made while it runs.
- The **automatic start action** decides what happens to the VM when the host boots, such as starting it, starting it only if it was running before, or leaving it off. The **automatic stop action** decides what happens when the host shuts down. Saving the state or shutting down the guest cleanly is safer than turning it off.
- **Integration services** let a guest cooperate with the host: clean shutdown, time synchronisation, heartbeat and data exchange. Current Windows and many Linux versions include them. Turn on **Guest services** if you want to copy files into a VM from the host.
- Keep a consistent **naming standard** for VMs, and keep each VM's files in a folder of its own. A tidy layout makes backup and replica work much easier.
- A VM that is only a copy of a "golden" image should be prepared with **Sysprep** before cloning, so each copy gets its own computer identity (SID). Do not clone a running domain member without it.

### In practice
- Create a Generation 2 VM with a new 60 GB disk, then set its processors:

```powershell
New-VM -Name "HQ-APP02" -Generation 2 -MemoryStartupBytes 4GB -NewVHDPath "D:\VMs\HQ-APP02\HQ-APP02.vhdx" -NewVHDSizeBytes 60GB -SwitchName "LAN"
Set-VMProcessor -VMName "HQ-APP02" -Count 2
```

- Attach an installation ISO and make the DVD drive the first boot device:

```powershell
Add-VMDvdDrive -VMName "HQ-APP02" -Path "D:\ISO\WindowsServer.iso"
$dvd = Get-VMDvdDrive -VMName "HQ-APP02"
Set-VMFirmware -VMName "HQ-APP02" -FirstBootDevice $dvd
```

- Start the VM and read its state:

```powershell
Start-VM -Name "HQ-APP02"
Get-VM -Name "HQ-APP02" | Select-Object Name, State, ProcessorCount, MemoryAssigned
```

- Set the start and stop actions:

```powershell
Set-VM -Name "HQ-APP02" -AutomaticStartAction StartIfRunning -AutomaticStopAction ShutDown
```

- Turn on Dynamic Memory for a VM that is turned off:

```powershell
Set-VMMemory -VMName "HQ-APP02" -DynamicMemoryEnabled $true -StartupBytes 2GB -MinimumBytes 1GB -MaximumBytes 4GB
```

- Open the console of a running VM from Hyper-V Manager (Connect), or with `vmconnect.exe localhost HQ-APP02`.

### Common mistakes
- Creating a Generation 1 VM for a modern guest and then not being able to use UEFI features, because the generation cannot be changed.
- Choosing a Generation 2 VM for an older guest that does not support UEFI.
- Giving every VM the maximum number of processors "just in case".
- Forgetting to remove the ISO or to change the boot order after installing.
- Cloning a VM without Sysprep, so two machines share an identity.

### Key terms
- **Generation 1 / Generation 2**: BIOS-style and UEFI-style VM types, fixed at creation.
- **Startup memory**: the memory a VM is given when it starts.
- **Automatic start / stop action**: what a VM does when the host starts or shuts down.
- **Integration services**: guest components that cooperate with the host.
- **Sysprep**: the tool that removes a machine's unique identity before it is cloned.

## Lesson 3: Virtual switches

A VM adapter reaches nothing until it is plugged into a **virtual switch**. Hyper-V offers three kinds, and choosing the right one decides what each VM can talk to.

### Key ideas
- An **external** switch is bound to a physical network adapter on the host. VMs on it can reach the real network and the real network can reach them. It is the usual choice for production VMs.
- An **internal** switch connects the VMs and the host, but not the outside network. It suits a management network or a test network the host should see.
- A **private** switch connects only the VMs that use it. The host cannot reach it. It suits an isolated test or lab network.
- When you create an external switch you decide whether the host shares it (**Allow management operating system to share this network adapter**). If you clear this on a remote host that has only one adapter, the host's own network connection is lost and you can be locked out. Keep a second adapter for management, or share the switch.
- Each VM adapter has its own MAC address, so an external VM looks like a separate computer. It needs its own IP address, DNS record and firewall rules.
- A **VLAN ID** on a VM adapter tags its traffic so one physical port can carry several networks. The physical switch port has to be a trunk that allows those VLANs.
- One external switch can be bound to only one physical adapter (or a team of adapters). To keep LAN and management traffic apart, use a separate adapter or switch for each. Windows Server's **Switch Embedded Teaming (SET)** can combine several physical adapters under one virtual switch for speed and resilience.
- Virtual adapters have settings of their own, such as **MAC address spoofing** and **DHCP guard**. Leave them at their secure defaults unless you know why a VM needs a change.

### In practice
- List the switches and the physical adapters on the host:

```powershell
Get-VMSwitch
Get-NetAdapter
```

- Create an external switch named LAN and an internal switch named Mgmt, as in the project:

```powershell
New-VMSwitch -Name "LAN" -NetAdapterName "Ethernet" -AllowManagementOS $true
New-VMSwitch -Name "Mgmt" -SwitchType Internal
```

- Create a private switch, and connect a VM to a switch:

```powershell
New-VMSwitch -Name "Lab" -SwitchType Private
Connect-VMNetworkAdapter -VMName "HQ-APP02" -SwitchName "LAN"
```

- Put a VM adapter on a VLAN:

```powershell
Set-VMNetworkAdapterVlan -VMName "HQ-APP02" -Access -VlanId 20
```

- Check the result from inside the VM with `ipconfig /all`, and from the host with `Get-VMNetworkAdapter -VMName "HQ-APP02"`.

### Common mistakes
- Creating an external switch on a remote host's only adapter without sharing it with the management operating system, and losing remote access.
- Picking a private switch and then wondering why the VMs cannot reach the internet.
- Giving two cloned VMs the same static IP address.
- Setting a VLAN ID on the VM when the physical switch port is not a trunk, so traffic never arrives.

### Key terms
- **External / internal / private switch**: the three Hyper-V switch types.
- **Management operating system**: the host's own Windows, which can share an external switch.
- **VLAN ID**: a tag that places a VM's traffic on a particular VLAN.
- **SET (Switch Embedded Teaming)**: combining several physical adapters under one virtual switch.

## Lesson 4: Checkpoints

A **checkpoint** saves a VM's state so you can return to it after a risky change. Used for a few hours or days, they are very useful. Left in place for weeks, they cause problems.

### Key ideas
- A checkpoint freezes the VM's current disk files and sends new writes to a child disk (an **AVHDX** file). **Applying** a checkpoint throws away everything done since. **Deleting** a checkpoint merges its changes back into the parent disk.
- Hyper-V has two checkpoint types:
  - **Production checkpoints** use the Volume Shadow Copy Service (VSS) inside a Windows guest (or file system freeze on Linux) to take a consistent, application-aware snapshot. Applying one starts the VM as if it had been shut down and restarted. It does not save memory. This is the default type on current Hyper-V and the right choice for production servers.
  - **Standard checkpoints** also save the memory and running state. Applying one returns the VM to exactly that moment, running. It does not coordinate with applications, so it is not safe for servers with databases or domain controllers.
- A checkpoint is **not a backup**. It lives on the same storage as the VM, so a failed disk takes both. Use proper backup for recovery from loss.
- Never use a checkpoint to roll back a **domain controller** by applying it. It can cause the domain to disagree about its own data (a USN rollback). Current Windows Server on a supported hypervisor protects against the worst of this, but restoring from backup is the safe route.
- Checkpoints that stay in place cost space and speed. The child disk grows, reads may need to look through several files, and a long chain takes a long time to merge when you finally delete it.
- Set a **policy**: take a checkpoint before a change, keep it a short and defined time, and delete it once the change is confirmed good. Many sites also limit who may create them.
- You can disable checkpoints for a VM that does not need them, such as a busy database server.

### In practice
- Choose the checkpoint type for a VM:

```powershell
Set-VM -Name "HQ-APP02" -CheckpointType Production
```

Other values are `ProductionOnly`, `Standard` and `Disabled`.

- Take a checkpoint before a change, then list the checkpoints:

```powershell
Checkpoint-VM -Name "HQ-APP02" -SnapshotName "Before patch 2027-01"
Get-VMCheckpoint -VMName "HQ-APP02"
```

- Roll back, or delete a checkpoint once the change is good:

```powershell
Restore-VMCheckpoint -Name "Before patch 2027-01" -VMName "HQ-APP02" -Confirm:$false
Remove-VMCheckpoint -VMName "HQ-APP02" -Name "Before patch 2027-01"
```

Deleting a checkpoint merges its disk in the background. Do not turn the host off while a merge runs.

### Common mistakes
- Treating a checkpoint as a backup.
- Leaving checkpoints in place for months until the disk fills or the merge takes hours.
- Using standard checkpoints on a server with a database, and getting inconsistent data after an apply.
- Applying a checkpoint to a domain controller.
- Deleting the checkpoint files by hand instead of through Hyper-V, which breaks the VM's disk chain.

### Key terms
- **Checkpoint**: a saved point in a VM's state that it can return to.
- **Production checkpoint**: an application-consistent checkpoint using VSS, without memory.
- **Standard checkpoint**: a checkpoint that includes memory and running state.
- **AVHDX**: the differencing disk file a checkpoint creates.

## Lesson 5: Hyper-V Replica

**Hyper-V Replica** copies a VM from one host to another over the network so there is a ready copy if the first host fails. It is a built-in disaster recovery feature that works with ordinary storage, and needs no cluster.

### Key ideas
- A replica has a **primary** side (the VM that runs) and a **replica** side (a copy that stays turned off). After the first full copy, the primary sends the changes at a regular interval. Changes are tracked in a log and sent asynchronously, so the copy can be a little behind.
- The **replication frequency** is how often changes are sent, and can be set to 30 seconds, 5 minutes or 15 minutes. A shorter interval means less data lost in a failure, and more network traffic.
- The first copy is the **initial replication**. It can be sent over the network at once, at a scheduled time, or copied by external media for a large VM or a slow link.
- Both hosts must have Hyper-V, and the replica host must be set up to **receive** replication, with the firewall rule enabled and an authentication method chosen. **Kerberos** (HTTP, port 80) suits two hosts in the same domain. **Certificate-based** authentication (HTTPS, port 443) encrypts the traffic and suits hosts that are not in a trusted domain.
- You can keep extra **recovery points** (older versions of the replica), so you can start from an earlier state if the latest one holds a problem.
- There are three kinds of failover:
  - **Test failover** starts a temporary copy of the replica on the replica host without interrupting replication. Use it to prove that the plan works.
  - **Planned failover** is for a planned move. It shuts down the primary, sends the last changes, then starts the replica, so no data is lost. It also lets the direction of replication be reversed.
  - **Unplanned failover** is for when the primary has failed. It starts the replica from the latest (or an earlier) recovery point, and anything not yet sent is lost.
- The replica VM usually needs different IP settings in the recovery site. Hyper-V can inject a **failover TCP/IP** address into the replica for this.
- Replica does not replace backup. If a mistake or malware damages the primary, the damage can be replicated too.

### In practice
- Enable the replica host to receive replication using Kerberos, and open the firewall rule (run on HV-HOST02):

```powershell
Set-VMReplicationServer -ReplicationEnabled $true -AllowedAuthenticationType Kerberos -ReplicationAllowedFromAnyServer $true -DefaultStorageLocation "D:\Replica"
Enable-NetFirewallRule -DisplayName "Hyper-V Replica HTTP Listener (TCP-In)"
```

- Enable replication of HQ-APP02 to HV-HOST02 with a 5-minute interval, then start the first copy (run on HV-HOST01):

```powershell
Enable-VMReplication -VMName "HQ-APP02" -ReplicaServerName "HV-HOST02" -ReplicaServerPort 80 -AuthenticationType Kerberos -ReplicationFrequencySec 300
Start-VMInitialReplication -VMName "HQ-APP02"
```

- Check health, and run a test failover on the replica host:

```powershell
Get-VMReplication -VMName "HQ-APP02"
Start-VMFailover -VMName "HQ-APP02" -AsTest
```

`Health` should read `Normal`. Remove the test copy afterwards with `Stop-VMFailover -VMName "HQ-APP02"`.

### Common mistakes
- Setting up replication and never testing a failover, so the first real test is the disaster.
- Forgetting the firewall rule on the replica host.
- Expecting zero data loss. Replica is asynchronous, and an unplanned failover can lose the last few minutes.
- Treating Replica as a backup.
- Not planning the network and IP addresses at the recovery site.

### Key terms
- **Hyper-V Replica**: built-in asynchronous replication of VMs between hosts.
- **Primary / replica VM**: the running VM and its turned-off copy.
- **Replication frequency**: how often changes are sent.
- **Test / planned / unplanned failover**: the three ways to start the replica.
- **Recovery point**: a saved version of the replica that can be started.

## Lesson 6: Live Migration and Storage Live Migration

**Live Migration** moves a running VM from one Hyper-V host to another with no loss of service: users and connections stay up while the VM's memory and state are copied across, then the VM runs on the new host. **Storage Live Migration** moves the VM's files (disks, configuration) to a different storage location while the VM keeps running. Together they let you patch a host, rebalance load or replace storage without scheduling downtime.

{{visual:live-migration-rounds}}

### Key ideas
- Live Migration copies the VM's memory to the destination in rounds while the VM keeps running, copies the pages that changed during each round, then pauses the VM for a very short moment to send the last changes and starts it on the destination.
- In a **failover cluster**, the VM's files sit on shared storage that both hosts can see, so only memory and state move. This is the fastest and most common setup.
- **Shared-nothing Live Migration** moves a VM between hosts that share no storage (including standalone hosts): memory and the VM's files are both copied. It takes longer and uses much more bandwidth.
- **Storage Live Migration** moves files on one host, for example from a full volume to a new one, with no change of host.
- Before you start, the hosts need: the same processor manufacturer (Intel to Intel, AMD to AMD), matching virtual switch names for the VM's network adapters, and enough free memory on the destination. If processor generations differ, turn on **processor compatibility** for the VM (while it is off) so it can move to an older host.
- Live Migration must be **enabled** on both hosts and uses an **authentication protocol**. **Kerberos** is the better choice for domain hosts, but it needs constrained delegation set up in Active Directory for each host if you start a move from another computer. **CredSSP** needs no delegation but requires you to be signed in to the source host when you start the move.
- The **performance option** decides how memory is sent: **TCP/IP** (simple), **compression** (default; uses spare processor time to reduce traffic) or **SMB** (can use RDMA and multiple network cards for speed).
- Use a dedicated, fast, private network for migration traffic. A live migration crosses the network unencrypted unless you use SMB with encryption or IPsec, so do not send it over a shared or untrusted network.
- A host moves only a few VMs at once (two by default). More at once means more bandwidth and slower moves.

### In practice
- Enable Live Migration on both hosts, choose Kerberos and compression, and add the migration network:

```powershell
Enable-VMMigration
Set-VMHost -VirtualMachineMigrationAuthenticationType Kerberos
Set-VMHost -VirtualMachineMigrationPerformanceOption Compression
Add-VMMigrationNetwork 10.0.50.11
```

- Move a running VM and its files to another host (shared-nothing):

```powershell
Move-VM -Name "HQ-APP02" -DestinationHost "HV-HOST02" -IncludeStorage -DestinationStoragePath "D:\VMs\HQ-APP02"
```

- Move only the VM's storage on the same host:

```powershell
Move-VMStorage -VMName "HQ-APP02" -DestinationStoragePath "E:\VMs\HQ-APP02"
```

- In a cluster, move a VM with the cluster so it stays highly available: `Move-ClusterVirtualMachineRole -Name "HQ-APP02" -Node "HV-HOST02" -MigrationType Live`.
- Allow a VM to move to an older processor (the VM must be off):

```powershell
Set-VMProcessor -VMName "HQ-APP02" -CompatibilityForMigrationEnabled $true
```

- If a move fails, read the error first: a missing switch on the destination, an authentication or delegation error, too little memory or a processor difference are the usual causes. The Hyper-V event logs (**Hyper-V-VMMS** and **Hyper-V-Worker**) give details.

### Common mistakes
- Moving VMs over a shared production network, which slows users and exposes VM memory on the wire.
- Different virtual switch names on the two hosts, so the VM arrives with no network.
- Choosing Kerberos but never configuring constrained delegation, and then getting authentication errors.
- Forgetting processor compatibility when hosts have different generations.
- Treating Live Migration as a disaster recovery tool. Both hosts must be running; use Hyper-V Replica or backup for a failed host.

### Key terms
- **Live Migration**: moving a running VM to another host with no loss of service.
- **Shared-nothing Live Migration**: a live move between hosts that do not share storage.
- **Storage Live Migration**: moving a running VM's files to another location.
- **Processor compatibility**: a VM setting that lets it move between different processor generations.
- **Constrained delegation**: an Active Directory setting that lets one host act for you on another, needed for Kerberos moves.
- **Performance option**: how migration traffic is sent (TCP/IP, compression or SMB).

## Lesson 7: Guarded fabric and shielded VMs

A normal Hyper-V host administrator can open any VM's console, attach its disk or export it. That is a risk when VMs run on infrastructure managed by other people (a hosting provider, a large IT team, a compromised administrator account). A **guarded fabric** protects VMs from the people who run the hosts, by letting a VM start only on a host that has proved it is trustworthy, and by encrypting the VM so that even a copied disk file is useless.

### Key ideas
- A guarded fabric has three parts: the **Host Guardian Service (HGS)**, one or more **guarded hosts** (Hyper-V hosts that have passed a health check), and **shielded VMs** that run on them.
- HGS is usually a small, separate cluster, kept in its own secured area and domain, and managed by a few trusted people. It does two jobs: **attestation** (is this host healthy and approved?) and **key protection** (release the keys a shielded VM needs, but only to an approved host).
- **TPM-trusted attestation** checks each host's TPM measurements: the host must have a TPM 2.0, Secure Boot and a known-good configuration and code integrity policy. **Host key attestation** is a simpler option that only checks that the host holds an approved key and suits hosts without the full TPM setup. An older, weaker mode that trusted membership of an Active Directory group is deprecated.
- A **shielded VM** is a Generation 2 VM with a virtual TPM, whose disk is encrypted with BitLocker. Its keys are protected by HGS, so a host that fails attestation cannot start it, and a stolen copy of its files cannot be read.
- A shielded VM also blocks the host administrator from the VM's console, PowerShell Direct and other ways in. Remote Desktop and PowerShell remoting inside the guest still work, because those depend on the guest's own accounts.
- A VM is created for shielding from a **template disk** (signed, so the tenant knows what they received) and a **shielding data file** (a `.pdk` file) that holds the owner's secrets, such as the administrator password and the certificates the VM may use. Only the owner who made the file can read it.
- An **encryption supported** VM uses the same encryption but still allows console access, a middle step for environments that need the encryption without full lockout.
- Shielded VMs support Live Migration between guarded hosts, but only to hosts that pass attestation.
- Guarded fabric does not fix a poorly secured guest. Patching, accounts and firewalls inside the VM still matter.

### In practice
- Install the feature on a Hyper-V host so it can be a guarded host:

```powershell
Install-WindowsFeature HostGuardian
```

- Point the host at the HGS cluster (URLs are examples):

```powershell
Set-HgsClientConfiguration -KeyProtectionServerUrl "http://hgs.corp.example/KeyProtection" -AttestationServerUrl "http://hgs.corp.example/Attestation"
Get-HgsClientConfiguration
```

`Get-HgsClientConfiguration` shows whether the host passed attestation (`IsHostGuarded` reads `True`).

- Check which VMs are Generation 2, since only those can be shielded:

```powershell
Get-VM | Select-Object Name, Generation
```

- To make a shielded VM, create the shielding data file and a signed template disk with the shielded VM tools (the **Shielding Data File Wizard** in Remote Server Administration Tools), then deploy from the template, usually through System Center Virtual Machine Manager or another orchestrator.
- If a shielded VM will not start, check the host's attestation status first, then the HGS event logs, then whether the VM's key protector matches the HGS the host is pointed at.
- Plan HGS recovery before you need it: back up its keys and certificates and keep them offline. If they are lost, the shielded VMs cannot be started.

### Common mistakes
- Putting HGS in the same domain and under the same administrators it is meant to protect against.
- Losing the HGS keys and certificates, and with them every shielded VM.
- Expecting a shielded VM to be usable from Hyper-V Manager console afterwards.
- Using Generation 1 VMs, which cannot be shielded.
- Assuming shielding replaces security inside the guest.

### Key terms
- **Guarded fabric**: Hyper-V hosts, HGS and shielded VMs working together.
- **Host Guardian Service (HGS)**: the service that attests hosts and releases keys to approved ones.
- **Guarded host**: a Hyper-V host that has passed attestation.
- **Attestation**: the check that proves a host is healthy and approved.
- **Shielded VM**: an encrypted Generation 2 VM whose keys are protected by HGS.
- **Shielding data file**: a `.pdk` file holding the owner's secrets for a shielded VM.
