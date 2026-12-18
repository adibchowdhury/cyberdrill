# Module 38: Virtualization Fundamentals

Most servers you will manage in a company today are not physical boxes. They are **virtual machines (VMs)**: computers made of software that share one set of real hardware. This module explains what a **hypervisor** is, how a VM gets its CPU, memory and disk, how virtual networking connects VMs to each other and to the real network, what a **virtual disk** really is, and why **snapshots** are useful but dangerous. By the end you can read a consolidation plan and judge whether it is safe.

## Lesson 1: Type 1 and Type 2 hypervisors

A **hypervisor** is the software that creates and runs virtual machines. It sits between the hardware and the operating systems, hands each VM a slice of the real resources, and keeps the VMs apart so that one cannot read another's memory.

### Key ideas
- The physical computer that runs the VMs is the **host**. Each VM is a **guest**. The guest believes it has its own CPU, memory, disk and network card; these are virtual devices the hypervisor presents to it.
- A **Type 1 hypervisor** (also called bare-metal) runs directly on the hardware. Examples are Microsoft Hyper-V, VMware ESXi and KVM on Linux. It is built for servers: it is efficient, and a stopped or crashed VM does not take the host down.
- A **Type 2 hypervisor** (also called hosted) runs as an application inside a normal operating system. Examples are Oracle VirtualBox and VMware Workstation. It is easy to install on a laptop and good for labs and testing, but every request passes through the host operating system, so it is slower and the VMs depend on that system staying up.
- Hyper-V needs care in this comparison. When you enable the Hyper-V role on Windows Server, the hypervisor starts first, and the Windows you installed becomes a special management partition running on top of it. Microsoft describes Hyper-V as a Type 1 hypervisor for that reason, even though you install it as a role.
- Modern CPUs include hardware support for virtualization: Intel VT-x or AMD-V. Hyper-V also needs **second level address translation (SLAT)**, and the feature must be turned on in the firmware (UEFI) settings. Without it the hypervisor will not start.
- Why companies virtualize: many lightly used servers can share one host (**consolidation**), a VM can be copied or moved to other hardware, a new server takes minutes instead of days, and a lab or test copy costs nothing in hardware.
- The trade-off is that the host becomes a **single point of failure**. If the host dies, every VM on it goes down with it. Larger sites reduce this risk by clustering several hosts (a later topic).

### In practice
- Check whether a Windows computer is already running under a hypervisor, or can run one:

```powershell
systeminfo | Select-String "Hyper-V"
```

On a computer where Hyper-V is installed, the output says a hypervisor has been detected. On one where it is not, it lists the Hyper-V requirements and whether each is met.

- Read the CPU's virtualization flags in firmware settings (named VT-x, Intel Virtualization Technology, SVM Mode or AMD-V depending on the maker) when a hypervisor refuses to start.
- Choose by job. A training lab on a laptop fits a Type 2 hypervisor or Hyper-V on Windows 11 Pro. A production server room fits a Type 1 hypervisor on server hardware.

### Common mistakes
- Treating the host as an ordinary server and installing other roles and applications on it. Keep the host for running VMs only, so it stays small, patched and stable.
- Forgetting to enable virtualization in firmware and then assuming the hypervisor is broken.
- Running two hypervisors at once. Some Type 2 products do not work well alongside Hyper-V on the same computer, so check the product's notes first.
- Assuming virtualization removes the need for patching, backup or licensing of each guest. Every guest is a full operating system.

### Key terms
- **Hypervisor**: software that creates and runs virtual machines.
- **Host / guest**: the physical computer, and the virtual machines running on it.
- **Type 1 (bare-metal)**: a hypervisor that runs directly on the hardware.
- **Type 2 (hosted)**: a hypervisor that runs as an application inside an operating system.
- **Consolidation**: moving many physical servers onto fewer hosts.

## Lesson 2: Virtual machines and resources

A VM is defined by a small list of settings: how many virtual CPUs, how much memory, which disks and which network. Sizing those settings well is most of the job of planning a virtual environment.

### Key ideas
- A **virtual CPU (vCPU)** is a share of the host's processing time. A host can run more vCPUs in total than it has physical cores, because VMs are rarely all busy at once. The ratio of vCPUs to cores is the **overcommit ratio**. A moderate ratio suits lightly loaded servers; a busy database server needs close to dedicated cores.
- Giving a VM more vCPUs than it uses does not make it faster, and can make it slower, because the hypervisor has to find that many cores free at the same moment. Start small and add more if monitoring shows the need.
- **Memory** is treated more strictly than CPU. A VM's memory is real RAM on the host, so the total assigned to running VMs, plus what the host itself needs, must fit in the physical RAM. Memory shortage makes VMs slow or unable to start.
- Hyper-V offers **Dynamic Memory**: you set a startup, a minimum and a maximum, and the hypervisor moves memory between VMs as demand changes. A fixed amount is simpler and more predictable. Some applications, such as certain database servers, work better with a fixed amount.
- Hyper-V has two VM generations. **Generation 2** uses UEFI firmware, Secure Boot and a leaner set of virtual devices, and is the right choice for supported modern guests (64-bit Windows Server 2012 and later, and current Linux). **Generation 1** emulates a legacy BIOS PC and exists for older or 32-bit guests. The generation is chosen when the VM is created and cannot be changed later.
- **Integration services** (built into current Windows and many Linux guests) let the guest cooperate with the host: clean shutdown, time sync, heartbeat and data exchange.
- **Sizing** starts from measurement, not guesses. Record each existing server's real CPU, memory and disk use over a typical period, including its busiest hours (month end, backups), then add the figures for the host.
- Keep **headroom**: spare capacity so a spike, a failed neighbour or a new VM does not push the host over. A plan that uses every last gigabyte of RAM has no room for growth or for the host itself. Many plans keep about 30% free, and your organisation may set its own figure.
- **Licensing** applies to guests. Windows Server Standard and Datacenter editions differ in how many VMs a licensed host may run, so check Microsoft's current licensing terms before you finalise a plan.

### In practice
- With the Hyper-V PowerShell module installed, list VMs and their resources:

```powershell
Get-VM | Select-Object Name, State, ProcessorCount, MemoryAssigned, Uptime
```

- Read a VM's memory settings, then its processor settings:

```powershell
Get-VMMemory -VMName "HQ-APP02"
Get-VMProcessor -VMName "HQ-APP02"
```

- Read the host's own totals before planning:

```powershell
Get-VMHost | Select-Object Name, LogicalProcessorCount, MemoryCapacity
```

- Work out a simple plan on paper. Add the RAM of the planned VMs, add about 2 to 4 GB for the host, and compare the sum with the physical RAM after the headroom is taken off.

### Common mistakes
- Sizing a VM to match the old physical server's hardware. Old servers were usually bought far larger than their workload.
- Counting only average load. A server that is idle all month but busy at month end still needs the capacity at month end.
- Giving every VM the maximum vCPUs "just in case".
- Forgetting the host's own memory and the space needed for the VM files.

### Key terms
- **vCPU**: a virtual processor assigned to a VM.
- **Overcommit**: assigning more virtual resources than physically exist, relying on VMs not all peaking together.
- **Dynamic Memory**: Hyper-V's feature that adjusts a VM's memory with demand.
- **Generation 1 / Generation 2**: the Hyper-V VM types, BIOS-style and UEFI-style.
- **Headroom**: spare capacity kept free for growth and spikes.

## Lesson 3: Virtual networking

A VM has a **virtual network adapter**, but a virtual adapter on its own connects to nothing. A **virtual switch** inside the hypervisor links VM adapters to each other and, if you choose, to the physical network.

### Key ideas
- A **virtual switch** works like a physical switch: it learns MAC addresses and forwards frames between the ports it has. Each VM's virtual adapter plugs into a port on it.
- Hyper-V has three switch types:
  - **External**: bound to a physical network adapter on the host. VMs on it can reach the real network, and the real network can reach them. This is the usual choice for production servers.
  - **Internal**: connects the VMs and the host, but not the outside network. Useful for a management network, or for a VM that only the host should talk to.
  - **Private**: connects only the VMs on that switch. The host cannot reach it either. Useful for isolating a test environment.
- Other hypervisors use different names for the same ideas, such as bridged, host-only and internal networks.
- Each VM adapter gets its own **MAC address**, so on an external switch a VM looks like a separate computer to the real network. It needs its own IP address, DHCP lease and DNS entry, like any other server.
- When you create an external switch in Hyper-V Manager, you can let the host share it (the **management operating system** gets a virtual adapter on that switch). If you clear that option, the host loses network access through that adapter, which can lock you out of a remote host.
- A **VLAN ID** can be set on a VM's adapter so its traffic is tagged, letting one physical port carry several networks. The physical switch port must be configured to match (a trunk).
- Separate networks by purpose where you can: one for the VMs' LAN traffic and one for management, so a problem or a security incident in one does not reach the other.

### In practice
- List the switches on a host and the adapters of a VM:

```powershell
Get-VMSwitch
Get-VMNetworkAdapter -VMName "HQ-APP02"
```

- Create an external switch bound to a physical adapter, and an internal one:

```powershell
New-VMSwitch -Name "LAN" -NetAdapterName "Ethernet" -AllowManagementOS $true
New-VMSwitch -Name "Mgmt" -SwitchType Internal
```

- Connect a VM to a switch:

```powershell
Connect-VMNetworkAdapter -VMName "HQ-APP02" -SwitchName "LAN"
```

- Inside the guest, check the settings as you would on a physical server: `ipconfig /all`.

### Common mistakes
- Creating an external switch over the only adapter on a remote host without allowing the management operating system, and losing the connection.
- Choosing a private switch and then wondering why the VMs cannot reach the internet.
- Giving two VMs the same static IP address, easy to do when cloning.
- Leaving the physical switch port as an access port when the VMs use VLAN tags.

### Key terms
- **Virtual switch**: a software switch inside the hypervisor.
- **External / Internal / Private**: the three Hyper-V switch types.
- **Management operating system**: the host's own Windows, which can share an external switch.
- **VLAN ID**: a tag that places a VM's traffic on a particular VLAN.

## Lesson 4: Virtual disks

A VM's "hard disk" is an ordinary file on the host. The guest sees a disk; the host sees a large file. That is why a VM can be copied, moved and backed up like a file, and also why a full host volume can stop every VM on it.

### Key ideas
- Hyper-V uses two virtual disk formats. **VHD** is the older format, with a maximum size of 2 TB. **VHDX** is the current format: it supports up to 64 TB, resists corruption after a power failure better, and is the default for new disks. Other hypervisors use their own formats, such as VMDK (VMware) and QCOW2 (KVM).
- A virtual disk can be:
  - **Fixed size**: the whole file is allocated when you create it. It is predictable and has the least overhead, but uses the space immediately.
  - **Dynamically expanding**: the file starts small and grows as the guest writes data, up to the maximum. It saves space now, but the total of the maximums can add up to more than the host has. This is called **thin provisioning**.
  - **Differencing**: a child disk that stores only the changes from a parent disk. Several VMs can share one parent image, and each keeps its own changes. If the parent is changed or lost, every child breaks, so treat parents as read-only.
- A VM can also be given a physical disk directly, called a **pass-through disk**. It is rarely needed and cannot be moved with the VM easily, so most administrators use virtual disk files.
- Where you store the files matters. Put them on fast, redundant storage with plenty of free space (a mirrored or RAID volume, or shared storage), and keep them off the host's system volume.
- Guest and host both show space. Deleting files inside the guest does not always shrink a dynamically expanding disk, because the file stays as large as it grew. A separate **compact** operation can reclaim the space.
- A disk file needs the same protection as the data inside it: back up VMs, and control who can read the files and the share they sit on, because anyone who can copy a VHDX can read the data inside it.
- Plan the layout for each VM: a small system disk, and a separate data disk for the application's data, which makes resizing and restoring easier.

### In practice
- List a VM's disks and read a disk's type and sizes:

```powershell
Get-VMHardDiskDrive -VMName "HQ-APP02"
Get-VHD -Path "D:\VMs\HQ-APP02\HQ-APP02.vhdx" | Select-Object VhdType, Size, FileSize
```

`Size` is the maximum the guest sees; `FileSize` is what the file occupies on the host now.

- Create a dynamically expanding 100 GB disk and attach it:

```powershell
New-VHD -Path "D:\VMs\HQ-APP02\Data.vhdx" -SizeBytes 100GB -Dynamic
Add-VMHardDiskDrive -VMName "HQ-APP02" -Path "D:\VMs\HQ-APP02\Data.vhdx"
```

- Check free space on the host volume that holds the files before approving any plan:

```powershell
Get-Volume -DriveLetter D
```

### Common mistakes
- Over-provisioning thin disks until the host volume fills, which pauses every VM stored there.
- Putting VM files on the same volume as the host's operating system.
- Changing a parent disk that differencing disks depend on.
- Assuming a copy of a VHDX is a backup. It is a copy on the same host, exposed to the same failure.

### Key terms
- **VHDX**: the current Hyper-V virtual disk format, up to 64 TB.
- **Fixed / dynamically expanding / differencing**: the three disk types.
- **Thin provisioning**: promising more disk space than is physically allocated.
- **Pass-through disk**: a physical disk handed directly to a VM.

## Lesson 5: Snapshots and their limits

A **snapshot** saves a VM's state at a moment in time so you can return to it. Hyper-V calls the feature **checkpoints**. They are valuable before a risky change, and a common cause of trouble when they are left in place.

### Key ideas
- A checkpoint records the VM's disk state and, depending on type, its memory and running state. After it is taken, new writes go to a child disk (an **AVHDX** file in Hyper-V) and the original file stays unchanged. **Applying** a checkpoint discards the changes made since. Deleting a checkpoint **merges** its changes back into the parent disk.
- Hyper-V has two checkpoint types:
  - **Production checkpoints** use the guest's backup technology (Volume Shadow Copy Service on Windows) to make a consistent copy without saving memory. Applying one starts the VM from an off state, as if it had been shut down cleanly. This is the default and the safer choice for servers.
  - **Standard checkpoints** capture the running state, including memory. Applying one puts the VM back mid-operation, which can confuse applications that talk to other systems.
- **A checkpoint is not a backup.** It lives on the same host and the same storage as the VM. If the disk fails, the checkpoint is lost with it. Backups must be separate, and kept elsewhere.
- Long chains of checkpoints slow the VM, because reads may have to look through several child disks. They also consume space, and the files keep growing as the VM runs. Merging a long chain takes time and free space.
- Be especially careful with **domain controllers**. Rolling a domain controller back to an old checkpoint can make it replicate wrongly with the other controllers. Current Hyper-V and Windows Server detect many such cases through the **VM-GenerationID** and protect the directory, but Microsoft's guidance is still to use proper backups for a domain controller, not checkpoints.
- A good **snapshot policy** is short and written down: take one before a planned change, name it with the date and the reason, keep it for days rather than weeks, and delete it once the change is verified. In production, allow checkpoints only where they are needed.

### In practice
- List checkpoints, take one and apply one:

```powershell
Get-VMCheckpoint -VMName "HQ-APP02"
Checkpoint-VM -Name "HQ-APP02" -SnapshotName "Before update 2026-12-16"
Restore-VMCheckpoint -VMName "HQ-APP02" -Name "Before update 2026-12-16" -Confirm:$false
```

- Remove a checkpoint you no longer need, which merges it:

```powershell
Remove-VMCheckpoint -VMName "HQ-APP02" -Name "Before update 2026-12-16"
```

- Set the checkpoint type for a VM:

```powershell
Set-VM -Name "HQ-APP02" -CheckpointType Production
```

- Review all checkpoints on a host regularly, and ask for a reason for any older than a few days.

### Common mistakes
- Treating checkpoints as backups.
- Leaving checkpoints for months until the disk fills and the merge takes hours.
- Restoring a standard checkpoint of an application server that has since exchanged data with other systems.
- Using a checkpoint instead of a proper backup on a domain controller.
- Deleting the AVHDX files directly in File Explorer, which corrupts the VM. Always remove checkpoints through the hypervisor.

### Key terms
- **Checkpoint / snapshot**: a saved point in time to which a VM can return.
- **AVHDX**: the child disk file a Hyper-V checkpoint writes to.
- **Production / standard checkpoint**: consistent, memory-less copy versus full running state.
- **Merge**: folding a checkpoint's changes into its parent disk.
- **VM-GenerationID**: an identifier that lets a guest detect it has been rolled back.
