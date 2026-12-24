# Module 21: VM Disks, Snapshots and Custom Images

A virtual machine is only as safe as its disks. When a data drive fills up, a report stops running. When a change goes wrong, a snapshot is the way back. When you must build the tenth identical server, an image saves hours. This module covers the storage under a VM in Azure, with the AWS equivalents named: how disks are chosen and sized, how to add and grow them without losing data, how to take snapshots, and how to turn a configured VM into a reusable image. One example runs through all five lessons: a reporting server called `vm-reports-weu-001` that belongs to a finance team.

## Lesson 1: Managed disks and disk types

When the reporting server was built, nobody thought much about its disks. Six months later the nightly report job fails because a drive is full, and the finance manager asks why it is so slow at month end. Both complaints are about disks. Before you can fix either one, you need to know what a disk is in Azure, what choices you have and which of them can be changed later.

### What a managed disk is

On a physical server, a disk is a device in a slot. In Azure, a VM's disks are **managed disks**: separate resources that Azure stores and replicates for you, with their own name, size, type and resource group. You never see the storage servers behind them. You say "give me a 256 GiB Premium SSD" and Azure provides it and attaches it to the VM as if it were a drive plugged in.

Every VM has one **OS disk**, which holds the operating system and boots the machine, and zero or more **data disks** for applications and files. Keep application data on data disks, not on the OS disk. That way you can enlarge, snapshot, back up, detach or move the data without touching Windows or Linux. The number of data disks a VM can have depends on its size. A VM size may also include a **temporary disk**, which is local to the physical host. It is not a managed disk, and its data can be lost during a maintenance event, when you redeploy the VM or when you stop it (Module 18), although it survives a normal restart. Use it only for data you can lose, such as the page file or scratch data. On a Windows VM it is drive `D:` by default.

Because a managed disk is its own resource, it is billed on its own, for the size and type you provisioned, whether or not the VM is running. Stopping a VM from inside the operating system, or deallocating it, does not stop the disk charge. Only deleting the disk does.

### Disk types: choosing speed and price

Azure sells five kinds of managed disk, and the main difference between them is speed. From cheapest to fastest:

| Type | Typical use |
| --- | --- |
| Standard HDD | Backups and other infrequently accessed, noncritical data |
| Standard SSD | Web servers, light business applications |
| Premium SSD | Production servers and databases |
| Premium SSD v2 | Demanding workloads where you tune speed separately from size |
| Ultra Disk | The most input and output intensive databases |

Speed has two measures. **IOPS** is how many separate read or write operations a disk handles each second, and matters for databases that make many small requests. **Throughput** is how many megabytes pass each second, and matters for large file copies and backups. For Standard and Premium SSD, a bigger disk gets higher limits, so on those types you sometimes pay for size to get speed. Premium SSD v2 and Ultra let you set IOPS and throughput on their own. Standard HDD can still be used as an OS disk today, but Microsoft has announced that this ends on 8 September 2028, so choose an SSD type for new OS disks.

There is a second limit that people forget: the **VM size**. Each VM size has its own cap on disk IOPS and throughput for all disks together. A very fast disk on a small VM is held back by the VM, and a large VM with a slow disk is held back by the disk. When the finance manager says the server is slow at month end, measure both before buying anything: it may be that the disk is fine and the VM size is the bottleneck, or the other way round. Which types are available also depends on the region and VM size, so check Microsoft Learn for the current limits before you plan.

### Redundancy and encryption

Managed disks keep copies of your data so a failed drive does not lose it. With **locally redundant storage (LRS)** Azure keeps three copies inside one data centre. With **zone-redundant storage (ZRS)**, which is available for Premium SSD and Standard SSD but not for Premium SSD v2 or Ultra Disk, the copies are spread over availability zones (Module 4), so the disk survives the loss of one zone in the region. ZRS costs more and only matters if the VM that uses the disk is also built to survive a zone failure.

Disks are encrypted at rest by default using keys managed by the platform. If your policy says you must hold the keys, you can use customer-managed keys through a **disk encryption set** (Module 42). Neither option protects you from someone with the right permissions deleting the disk, which is why snapshots and backups matter (Lesson 3 and Module 45).

### What you cannot undo

Two properties are easy to get wrong. A managed disk can be made larger but never smaller, so choosing a huge disk "to be safe" locks you into paying for it. Choose what the workload needs now, with room for growth, and enlarge later (Lesson 2). And a disk that is detached keeps billing. Whether deleting a VM also deletes its disks depends on the VM's delete options: the portal sets the OS disk to delete with the VM by default, while a VM created with the Azure CLI or PowerShell detaches its OS disk, and data disks are detached unless you chose otherwise. Detached disks continue to incur charges, so an unattached disk is a silent cost and you should look for them regularly.

On AWS, the equivalent of a managed disk is an **EBS volume** (Elastic Block Store). The usual general-purpose type is `gp3`, an SSD where you can set IOPS and throughput separately from size. `io2` is a Provisioned IOPS SSD for demanding databases, and `st1` (Throughput Optimized HDD) and `sc1` (Cold HDD) are the hard-disk types. AWS changes its volume types from time to time, so check the current EBS volume types page before you choose.

### In practice

Start by seeing what you have. This lists the disks in the finance resource group, with type, size and which VM each belongs to. An empty `vm` column is a disk attached to nothing:

```bash
az disk list --resource-group rg-prod-reports \
  --query "[].{name:name,sku:sku.name,sizeGb:diskSizeGb,vm:managedBy}" --output table
```

Show the disks attached to one VM, including each data disk's LUN, the slot number it uses:

```bash
az vm show --resource-group rg-prod-reports --name vm-reports-weu-001 \
  --query "{os:storageProfile.osDisk.name,data:storageProfile.dataDisks[].{name:name,lun:lun,sizeGb:diskSizeGb}}" \
  --output json
```

From inside a Windows VM, see how full each volume is, which tells you whether the "disk full" report is true:

```powershell
Get-Volume | Where-Object DriveLetter |
  Select-Object DriveLetter, FileSystemLabel,
    @{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}},
    @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,1)}}
```

The Linux equivalents are `df -h`, which shows used and free space on each mounted file system, and `lsblk`, which lists the disks and partitions the system sees.

### Common mistakes

- Putting application data on the OS disk, then being unable to grow or move it alone.
- Choosing Premium disks for everything, or Standard HDD for a database.
- Forgetting that the VM size also limits disk speed.
- Leaving detached disks behind after deleting a VM. They keep billing.
- Assuming a disk can be shrunk later.

### Key ideas

- A managed disk is a separate, billed Azure resource; a VM has one OS disk and optional data disks.
- Keep data on data disks, and treat the temporary disk as disposable.
- Disk types trade price for speed, and both the disk and the VM size limit performance.
- LRS keeps copies in one data centre and ZRS spreads them over zones.
- Disks can grow but never shrink, and they bill until deleted.

### Key terms

- **Managed disk**: an Azure disk whose storage Azure manages for you.
- **OS disk / data disk**: the disk with the operating system / a disk for application data.
- **IOPS**: input/output operations per second, a measure of disk speed.
- **Throughput**: how much data moves per second, in MB/s.
- **EBS**: Elastic Block Store, the AWS term for VM disks.

## Lesson 2: Adding and resizing disks

The finance team's report folder is at 95 percent full and a quarter-end run is due on Friday. The ticket says "we need more space". There are two ways to give it: add a second disk, or make the existing one bigger. Either way the job has two halves, and forgetting the second half is the classic mistake. First you change the disk in the cloud. Then you change the volume inside the operating system so that it uses the new space. If you do only the first half you have a bigger disk and exactly the same full drive.

### Two ways to add space

Attaching a **new data disk** is the simplest and lowest risk. The existing data is not touched, and a mistake affects only the empty disk. The cost is that the space is a separate drive, so the application must be told to use `F:` or `/data2` as well, or you must combine them some other way. Applications that insist on one location may not like that.

**Expanding** an existing disk keeps one volume, which is usually what applications want. You enlarge the disk in Azure, then extend the partition and file system inside the OS. Azure can expand many data disks while the VM keeps running. There are limits: for Standard HDD, Standard SSD and Premium SSD data disks that are 4 TiB or smaller, growing past 4 TiB needs the VM deallocated and the disk detached, and the OS disk and some other cases need the VM deallocated too. If Azure refuses the change, deallocate the VM, resize, and start it again. That is downtime, so schedule it with the finance team and say so in the ticket. A disk can only grow, so pick the next size you need and not a very large one.

### The disk inside the operating system

Whichever way you choose, Azure only changes what the operating system sees as the disk. A newly attached disk is **raw**: it has no partition table and no file system. Inside the OS you must **initialise** it, which writes a partition table (GPT is the modern one, MBR the old one), create a **partition** (a slice of the disk), **format** it with a file system such as NTFS or ext4, and give it a drive letter or a mount point. Until then the disk is invisible to users.

An expanded disk is the other half of the story. The disk is now 256 GiB, but the partition on it is still 128 GiB and the file system fills only that partition. You must **extend** the partition, and then the file system, to use the free space at its end. On Windows, Disk Management or PowerShell does both steps together. On Linux you grow the partition with `growpart` and then grow the file system with a tool that matches it: `resize2fs` for ext4 and `xfs_growfs` for XFS.

To avoid working on the wrong disk, match what Azure calls the disk to what the OS shows. Azure gives each data disk a **LUN** (logical unit number), and the OS exposes it on a matching SCSI address. Microsoft's instructions say to verify the disk number, size and LUN before you initialise a disk, and to do so only for a new, empty disk. On a Linux VM that uses SCSI disks (VM sizes v5 and older), the last number of the HCTL column in `lsblk -o NAME,HCTL,SIZE,MOUNTPOINT` is the LUN, and the directory `/dev/disk/azure/scsi1/` has links named `lun0`, `lun1` and so on, that point to the right device. VM sizes v6 and newer use NVMe disks, which appear as `/dev/nvme0n2` and so on, and the `azure-nvme-id` tool from the azure-vm-utils package shows each disk's LUN. Format the wrong disk and you destroy its data.

### Mount by identifier, not by name

On Linux, devices are named `/dev/sdc`, `/dev/sdd` in the order the kernel finds them, and that order can change after a reboot, especially when you add or remove disks. A line in `/etc/fstab`, the file that lists what to mount at boot, that says `/dev/sdc1` can then mount the wrong disk, or fail and stop the boot. Use the file system's **UUID**, which stays the same for the life of the file system. The `nofail` option stops a missing disk from blocking the boot.

### Before you change anything

Resizing and partitioning are low risk when done correctly and unforgiving when not. Take a **snapshot** of the disk first (Lesson 3), and note the change in the ticket, so that there is a way back and a record of who did what. On AWS the same process uses `aws ec2 modify-volume` to change an EBS volume, followed by extending the file system in the OS. AWS lets you change a volume without detaching it if the instance supports Elastic Volumes, but a modification must finish before you start another on the same volume, and you can modify a volume up to four times in a rolling 24 hours.

Keep one more safeguard in mind: write down which disk you are about to change by name, size and LUN in the ticket before you start. If something goes wrong halfway, that note tells whoever helps you exactly what the starting point was.

### In practice

Attach a new empty 128 GiB Premium SSD data disk to the running finance VM:

```bash
az vm disk attach --resource-group rg-prod-reports --vm-name vm-reports-weu-001 \
  --name disk-reports-data2 --new --size-gb 128 --sku Premium_LRS
```

Inside Windows, check the disk number first, so you do not format the wrong disk, then initialise, partition and format it:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW'
Initialize-Disk -Number 2 -PartitionStyle GPT
New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter F |
  Format-Volume -FileSystem NTFS -NewFileSystemLabel "ReportsData2"
```

On Linux, the same job. The device name `/dev/sdc` is only an example, so confirm it with `lsblk` first. The commands label the disk GPT, make one partition, tell the kernel to re-read the partition table (`partprobe`), format it ext4, create a mount point, read the UUID and add it to `fstab`:

```bash
lsblk
sudo parted /dev/sdc --script mklabel gpt mkpart data ext4 0% 100%
sudo partprobe /dev/sdc
sudo mkfs.ext4 /dev/sdc1
sudo mkdir /data2
sudo blkid /dev/sdc1
echo 'UUID=<uuid-from-blkid> /data2 ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab
sudo mount -a
```

`mount -a` mounts everything in `fstab`, so an error in the new line shows up now and not at the next reboot. To expand an existing disk to 256 GiB, resize it in Azure:

```bash
az disk update --resource-group rg-prod-reports --name disk-reports-data1 --size-gb 256
```

Then extend the volume in Windows into the new space. The first line asks how large the partition is allowed to become, the second resizes it:

```powershell
$max = (Get-PartitionSupportedSize -DriveLetter E).SizeMax
Resize-Partition -DriveLetter E -Size $max
```

In Linux, for an ext4 file system on partition 1 of `/dev/sdc`:

```bash
sudo growpart /dev/sdc 1
sudo resize2fs /dev/sdc1
```

For an XFS file system use `sudo xfs_growfs <mount-point>` instead of `resize2fs`. Finish by running `Get-Volume` or `df -h` again to confirm the free space really grew.

### Common mistakes

- Expanding the disk and forgetting to extend the volume in the OS.
- Formatting the wrong disk because the disk number was not checked.
- Mounting by device name (`/dev/sdc1`) in `fstab`, which can change after a reboot.
- Resizing with no snapshot and no ticket note.
- Expecting to shrink a disk afterwards.

### Key ideas

- Adding space has two halves: change the disk in Azure, then change the volume in the OS.
- A new data disk is raw and must be initialised, partitioned and formatted before use.
- An expanded disk needs its partition and file system extended, and many data disks can be expanded while running.
- Identify the right disk by LUN and size, and mount Linux disks by UUID.
- A disk only grows, so snapshot first and choose the next size up, not the largest.

### Key terms

- **LUN**: logical unit number, the slot a data disk uses on a VM.
- **Initialize**: write a partition table (MBR or GPT) to a raw disk.
- **Partition / volume**: a slice of a disk that holds a file system.
- **Extend**: grow a partition and its file system to fill added space.
- **Deallocate**: stop a VM and release its compute, so some changes can be made.

## Lesson 3: Snapshots

On Friday evening the finance team's database vendor wants to run an upgrade on `vm-reports-weu-001`. If it goes wrong, the data disk could be corrupted. You want a way back that takes minutes and not a day. That is what a **snapshot** gives you: a read-only, point-in-time copy of one disk. It is the fastest way to protect a disk before a risky change, and a way to copy a disk to another VM or region.

### What a snapshot is, and what it is not

A snapshot is a resource of its own, and it copies exactly one disk. A VM with an OS disk and two data disks needs three snapshots to cover everything, taken as close together in time as you can. The snapshot is read-only: you never write to it or boot from it directly. Its job is to hold the disk as it was.

Azure bills a snapshot for the data actually used, not for the full provisioned size of the disk, and bills it separately from the disk. A snapshot also continues to bill until you delete it. So a snapshot is cheap but not free, and forgotten snapshots accumulate. Put an owner and a delete-after date in its tags when you create it.

There are two kinds. A **full** snapshot copies everything. An **incremental** snapshot stores only what changed since the previous snapshot of the same disk, which makes it cheaper and quicker, and it is the usual choice. Incremental snapshots are stored on Standard HDD storage whatever the type of the source disk, and you can keep up to 500 of them for one disk. Incremental snapshots are still complete restore points: when you restore, you get the whole disk as it was, not just the changes.

### Consistent copies

When a VM is running, applications are in the middle of writing. A snapshot taken at one instant captures the disk in whatever state it was, which is the same state it would be in if the power had been cut at that moment. This is called **crash-consistent**. Most file systems and many databases recover from a crash-consistent copy, as they do after any power failure. But a database busy with a transaction may have written some files and not others, and the copy may need repair.

An **application-consistent** copy is one taken after the application has finished its writes and paused. You get it by stopping the application first, by shutting the VM down cleanly (Microsoft advises a clean shutdown if you will build a new VM from the snapshot), or by using a backup service that coordinates with the application (Module 45). For the Friday upgrade, the safe sequence is to stop the database service, take the snapshots, and then start the service and upgrade.

### A snapshot is not a backup

A snapshot can also do more than protect one change. Because you can create a disk from it, you can copy a data disk to another VM, build a test server from yesterday's production data, or move a disk to another region by copying the snapshot there. In each case you are making a new disk, and the original is untouched.

A snapshot is fast and useful, but it is not a backup strategy. It lives in your subscription, usually in the same region as the disk. Anyone with enough rights can delete it, and so can the same mistake or attack that damaged the disk. It has no schedule, no retention rules and no separate protection. Treat snapshots as short-term safety nets for a specific change, and use a real backup service for recovery over weeks and months (Module 45).

### How you restore

You never roll a disk back in place. To restore, you **create a new disk from the snapshot**, and then attach the new disk to the VM, or swap it for the old one. For a data disk that means detaching the damaged disk, attaching the restored one at the same LUN and mounting it. This leaves the damaged disk untouched so that you can investigate it, and you delete it once the change is confirmed good. For an OS disk you swap the VM's OS disk for the restored one, which must be the same size as the old one and compatible with the VM size and storage type; Microsoft's guide stops and deallocates the VM first.

On AWS, **EBS snapshots** work in the same spirit. They are incremental and AWS stores them in S3 for you, and you restore by creating a new volume from the snapshot. A volume created from a snapshot may be slower on first reads while the data loads in the background.

### In practice

Snapshot the finance data disk before the upgrade. `--incremental true` makes it incremental, and the tags record who owns it and when it can be deleted:

```bash
DISK_ID=$(az disk show --resource-group rg-prod-reports --name disk-reports-data1 --query id --output tsv)
az snapshot create --resource-group rg-prod-reports \
  --name snap-reports-data1-INC3021 --source "$DISK_ID" --incremental true \
  --tags owner=jamal.okafor ticket=INC-3021 delete-after=2027-01-15
```

List the snapshots, with their size and whether each is incremental:

```bash
az snapshot list --resource-group rg-prod-reports \
  --query "[].{name:name,sizeGb:diskSizeGb,created:timeCreated,incremental:incremental}" --output table
```

If the upgrade fails, restore by creating a new disk from the snapshot, then attach it in place of the damaged one:

```bash
SNAP_ID=$(az snapshot show --resource-group rg-prod-reports --name snap-reports-data1-INC3021 --query id --output tsv)
az disk create --resource-group rg-prod-reports --name disk-reports-data1-restored \
  --source "$SNAP_ID" --sku Premium_LRS
```

When the vendor and the finance team have signed off the upgrade, delete the snapshot so it stops billing:

```bash
az snapshot delete --resource-group rg-prod-reports --name snap-reports-data1-INC3021
```

### Common mistakes

- Treating a snapshot as the only backup.
- Snapshotting the data disk but not the OS disk when both are changing.
- Taking a snapshot mid-write on a busy database and assuming it is clean.
- Leaving snapshots for years, paying for them, with no owner.
- Deleting the snapshot before the change is confirmed.

### Key ideas

- A snapshot is a read-only, point-in-time copy of one disk, so a VM with three disks needs three snapshots.
- Incremental snapshots store only changes but still restore a whole disk.
- A snapshot of a running VM is crash-consistent; stop the application or use a backup service for an application-consistent copy.
- A snapshot is a short-term safety net, not a backup.
- Restore by creating a new disk from the snapshot, and delete the snapshot once the change is confirmed.

### Key terms

- **Snapshot**: a read-only, point-in-time copy of one disk.
- **Incremental snapshot**: one that stores only changes since the previous snapshot.
- **Crash-consistent**: a copy that looks like the machine lost power at that moment.
- **Application-consistent**: a copy taken with the application's data safely written.
- **Restore**: create a new disk from a snapshot.

## Lesson 4: Capturing a custom image

The finance team's reporting server took a day to build: Windows updates, the reporting software, the monitoring agent, the security tools and the company settings. Now two more teams want identical servers. You could repeat the day of work twice, and each time make slightly different mistakes. Or you can turn the finished server into a template. A **custom image** is exactly that: a VM captured as a template, so each new VM starts already configured.

### Marketplace images and custom images

A marketplace image is a clean copy of an operating system, published by Microsoft or another vendor. It is the right start for most servers, but it knows nothing about your company. A custom image starts from the same clean system and adds what you installed and configured: patches, agents, tools and settings. A new VM from a custom image is ready for work in minutes instead of hours, and every copy matches the first. That sameness is also a safety feature: when a server misbehaves you can compare it with a fresh copy of the image and see what has changed.

### Generalized and specialized

An image can be captured in two forms, and the difference is identity. Every installed machine has details that belong to it alone: its computer name, its security identifier (SID) on Windows, its SSH host keys on Linux, its logs and its machine-specific settings. If you simply copied such a machine, the copies would all claim to be the same computer. That is why Sysprep resets the SID and removes other unique information before an image is reused.

A **generalized** image has had those details removed, so each new VM runs its first-boot setup again, picks a new name and creates a new identity. A **specialized** image is an exact copy of a machine, identity included. It starts faster but keeps the original's name and accounts. A generalized image is the normal template; a specialized one is more like a clone for a replacement or a copy for testing.

On Windows you generalize with **Sysprep**, Microsoft's tool, run with `/generalize`. On Linux you use the Azure Linux agent with `waagent -deprovision+user`. Sysprep ends with the VM shut down, and on Linux you deallocate the VM yourself afterwards. Either way there is an important consequence: once a VM is generalized, it cannot be restarted and the process cannot be reversed. Azure's documentation says plainly that to keep the original working you should snapshot its OS disk, build a VM from the snapshot, and generalize that copy. Never generalize a server people depend on. Build a dedicated VM for imaging, and keep it as your "image build" machine.

### What happens when a generalized image starts

It helps to know what the new VM does on its first start, because it explains why generalizing is needed. Azure passes the new VM its name and the administrator username and password you supplied at creation, and the operating system's first-boot process applies them. On Windows this is the out-of-box experience that Sysprep armed with `/oobe`: Windows creates a fresh identity, applies the name and sets the administrator account. On Linux the Azure Linux agent does the same job, creating the user and generating new SSH host keys. Without generalizing, there is nothing for this process to do, and the new VM wakes up as a duplicate of the old one.

### What belongs in an image, and what does not

Put in the image what every server needs and what rarely changes: updates, the monitoring agent, security tools and company base settings. Leave out anything that is specific to one server or secret. **Never put secrets in an image.** A password, key or token baked into the image is copied to every VM built from it and is hard to find and rotate later. Give each VM a managed identity and let it fetch secrets from a key vault when it runs (Modules 14 and 61).

An image is also a snapshot in time. The patches it holds are those from the day it was built, so a VM created from an old image starts out of date. Rebuild images on a schedule, and number or date them so nobody wonders which is current. Teams that do this often use automation such as Packer or Azure VM Image Builder, which builds an image from a recipe without anyone logging in.

### Managed images and galleries

The commands below capture a **managed image**, a simple image that lives in one resource group in one region. Microsoft now calls it a legacy managed image. It has limits: it cannot be created from a VM that uses Trusted Launch (the default for new Generation 2 VMs, so build the image VM with the security type set to Standard, or capture straight into a gallery as Lesson 5 describes), and one managed image supports only up to 20 simultaneous VM deployments. It is the quickest way to see how capture works. Microsoft recommends storing images in an **Azure Compute Gallery**, which is required for newer features such as Arm64 and Trusted Launch images, and which adds versions, sharing and replication and can also capture specialized VMs, and Lesson 5 shows it. Read the current documentation before you choose between them for a new project.

On AWS the equivalent is creating an **AMI** (Amazon Machine Image) from an EC2 instance. AWS builds it from snapshots of the instance's volumes.

### In practice

Inside the Windows image-build VM, generalize it. Microsoft's checklist asks you first to delete `C:\Windows\Panther` if it exists (old Sysprep logs there can make Sysprep fail), to keep the CD/DVD-ROM enabled, to turn off any disk encryption, and to check that every installed application supports Sysprep. Custom answer files (`/unattend`) are not supported on Azure. The VM shuts down when Sysprep finishes, and you must not start it again:

```powershell
& "$env:windir\system32\sysprep\sysprep.exe" /generalize /oobe /shutdown
```

`/generalize` removes machine-specific details, `/oobe` makes the next start run the first-boot setup, and `/shutdown` powers off at the end. On Linux, deprovision and exit:

```bash
sudo waagent -deprovision+user
```

`-deprovision+user` also deletes the last provisioned user account, which is usually the one you are logged in as, so run it last. Microsoft warns that deprovisioning does not guarantee the image is free of sensitive information. From your own computer, deallocate the VM, mark it generalized in Azure and create the image:

```bash
az vm deallocate --resource-group rg-image-build --name vm-image-build-001
az vm generalize --resource-group rg-image-build --name vm-image-build-001
az image create --resource-group rg-image-build --name img-win2022-base-2026-12 \
  --source vm-image-build-001 --hyper-v-generation V2
```

The image name includes the month it was built, so that its age is visible. Create a test VM from it. If the image is in another resource group, give the image's full resource ID instead of the name:

```bash
az vm create --resource-group rg-dev-test --name vm-test-from-image-001 \
  --image img-win2022-base-2026-12 --admin-username azureadmin
```

Then check that the new VM has a new computer name and that the agents you baked in are running.

### Common mistakes

- Generalizing a production server, which then cannot be used.
- Leaving secrets, keys or old logs on the image.
- Skipping the generalize step, so every copy has the same name and identity.
- Building an image once and never updating it, so new servers start unpatched.
- Naming images with no date or version, so nobody knows which is current.

### Key ideas

- A custom image is a configured VM captured as a template.
- A generalized image has its identity removed so each new VM sets itself up; a specialized image keeps it.
- Sysprep on Windows and `waagent -deprovision+user` on Linux generalize a VM, and a generalized VM cannot be restarted.
- Keep secrets out of images, and rebuild and date them regularly.
- Azure Compute Gallery is the recommended home for images; a managed image is the simple, older form.

### Key terms

- **Custom image**: a template made from your own configured VM.
- **Generalized**: with machine-specific details removed, ready to be reused.
- **Specialized**: a copy that keeps the machine's identity.
- **Sysprep**: Microsoft's tool for generalizing Windows.
- **AMI**: an Amazon Machine Image, the AWS image format.

## Lesson 5: Standardizing builds with an image gallery

Three months on, the finance image is used by five teams. One team built a newer copy of it by hand, another is still using the first, and nobody can say which one has the latest patches. A managed image sits in one resource group in one region and has no versions. What the teams need is a shared library with numbered versions. In Azure that is the **Azure Compute Gallery**, and it is how teams make "a new VM" give the same answer every time.

### Three levels: gallery, definition and version

A gallery has three levels. The **gallery** itself is the container, like a library. An **image definition** describes one kind of image: its operating system, whether it is generalized or specialized, its hardware generation, and three labels called publisher, offer and SKU (for example Contoso, WindowsServer, Base2022). An **image version** is one build of that definition, numbered in the form major.minor.patch such as `1.0.0` and `1.1.0`, using only numbers and periods. When you ask for the `latest` version, Azure picks the highest number. A version's source can be a VM, a managed disk, a snapshot, a managed image or another image version.

So the finance team's standard Windows build is one image definition, and every month's rebuild is a new version of it. Every VM records which version it came from, which answers the "which patches does this server have" question.

### Replication and sharing

A version can be **replicated** to several regions, and you can deploy a VM in a region only after replication there has finished. You choose the target regions when you publish the version, and the list must include the region of the source. Replication can take a few hours, so check that it has finished before you announce the version. Each region also holds a number of replicas of the image, and Microsoft recommends one replica for every 20 VMs you create at the same time, and at least three replicas for production images. Each extra region also stores another copy of the image, which adds a small storage cost, so replicate only to the regions where VMs will be built. Access is controlled with Azure RBAC (Module 11), so you can share the gallery with other teams or other subscriptions, giving them the right to use the images without giving them the underlying disks.

### How a release works in practice

Once you have versions, the work becomes a routine. Each month an image-build VM is brought up from the previous version, patched and checked, then generalized and published as the next version, for example 1.1.0, with the previous one still available. The new version goes first to a test resource group, where someone builds a VM from it and checks that it starts, joins the domain and runs the agents. Only then do the production templates and scripts point at it. One fact surprises people: a VM does not update itself when a newer version is published. A VM is created from the version that was current on the day, and stays that way. Publishing 1.1.0 changes only what future deployments use, so older servers still need patching (Module 59) or rebuilding.

### Rolling forward and back

Versions let you change images safely. Publish the new version, deploy it to a test group first and keep the old version until the new one has proved itself. If the new one causes trouble, point new deployments back at the old version. You can also give a version an **end-of-life date** (this is information only, and VMs can still be created from it afterwards), exclude a version from `latest` so it is not picked by accident, or delete it once nothing needs it. An old version left lying around is how somebody deploys an unpatched server six months later.

### What an image does and does not do

A gallery gives you a **standard starting point**: the same tools, patch level, security settings and agents on every server on day one. It does not keep servers in line afterwards. Once a VM is running, people change it, and servers slowly become different from each other. This is called **drift**. Configuration management, policy (Module 57) and patching (Module 59) hold servers to the standard after the first boot, and the gallery is only the first half. If a team treats an image as a configuration tool, servers drift after day one and nobody knows why.

On AWS there is no single equivalent. You share AMIs with other accounts and copy them to other regions, and **EC2 Image Builder** automates building, testing and distributing them.

The numbering is a convention you agree on, so write it down: for example, a new patch number for a monthly rebuild with only updates, and a new minor number when you add or change software. Anyone reading `1.3.2` should then know roughly how it differs from `1.3.1`.

### In practice

Create the gallery (a gallery name may use letters, digits, dots and underscores but no dashes), and an image definition for the generalized Windows image. The definition fixes the operating system type, its state and the hardware generation, which every version must match:

```bash
az sig create --resource-group rg-image-build --gallery-name galcontosoprod

az sig image-definition create --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base \
  --publisher Contoso --offer WindowsServer --sku Base2022 \
  --os-type Windows --os-state Generalized --hyper-v-generation V2
```

Publish version 1.0.0 from the managed image of Lesson 4, replicated to two regions (the managed image must be in the same region as the version, and that region must be one of the targets, so here the image is in West Europe):

```bash
IMG_ID=$(az image show --resource-group rg-image-build --name img-win2022-base-2026-12 --query id --output tsv)
az sig image-version create --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base \
  --gallery-image-version 1.0.0 --managed-image "$IMG_ID" \
  --target-regions westeurope northeurope
```

Deploy a VM from the newest version by pointing at the definition, which resolves to `latest`:

```bash
IMGDEF=$(az sig image-definition show --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base --query id --output tsv)
az vm create --resource-group rg-dev-test --name vm-app-weu-001 \
  --image "$IMGDEF" --admin-username azureadmin
```

List the versions and the regions each has been replicated to, to check that the regions your teams need are covered:

```bash
az sig image-version list --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base \
  --query "[].{version:name,regions:publishingProfile.targetRegions[].name}" --output json
```

### Common mistakes

- Leaving every team to build its own images by hand.
- Never retiring old versions, so someone deploys an unpatched one.
- Publishing a new version straight to production with no test.
- Forgetting to replicate to the regions that need it.
- Treating an image as a configuration tool, then wondering why servers drift after day one.

### Key ideas

- An Azure Compute Gallery holds image definitions, and each definition has numbered versions.
- Versions can be replicated to regions and shared through RBAC without sharing disks.
- Test a new version before production, keep the old one for rollback, and retire old versions.
- An image sets the starting point; policy, configuration management and patching keep servers consistent afterwards.

### Key terms

- **Azure Compute Gallery**: a service for storing, versioning and sharing VM images.
- **Image definition**: the description of one kind of image in a gallery.
- **Image version**: one numbered build of an image definition.
- **Replication**: copying an image version to other regions.
- **Drift**: servers becoming different from each other over time.
