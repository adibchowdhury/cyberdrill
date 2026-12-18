# Module 21: VM Disks, Snapshots and Custom Images

A virtual machine is only as safe as its disks. When a data drive fills up, a report stops running. When a change goes wrong, a snapshot is the way back. When you must build the tenth identical server, an image saves hours. This module covers the storage under a VM in Azure, with the AWS equivalents named: how disks are chosen and sized, how to add and grow them without losing data, how to take snapshots, and how to turn a configured VM into a reusable image.

## Lesson 1: Managed disks and disk types

A VM's disks are not files you look after. In Azure they are **managed disks**: separate resources that Azure stores and replicates for you. You choose a type and a size, and Azure handles the storage accounts behind them.

### Key ideas
- A VM has one **OS disk** and zero or more **data disks**. Keep application data on data disks, not on the OS disk, so you can resize, snapshot or move it on its own. The **temporary disk** is not a managed disk and does not survive deallocation (Module 18).
- A managed disk is its own resource in a resource group. It bills for its provisioned size and type, even when the VM is stopped.
- Azure offers several disk types, from cheapest to fastest: **Standard HDD**, **Standard SSD**, **Premium SSD**, **Premium SSD v2** and **Ultra Disk**. HDD suits backups and rarely used data. Standard SSD suits web servers and light workloads. Premium SSD suits production databases. Premium SSD v2 and Ultra suit very demanding workloads where you tune performance separately from size. Check Microsoft Learn for the current limits and which regions and sizes support each type.
- Disk performance is measured in **IOPS** (operations per second) and **throughput** (MB/s). Both are capped by the disk type and size, and also by the **VM size**. A fast disk on a small VM is limited by the VM.
- Redundancy is part of the choice. **Locally redundant (LRS)** keeps three copies in one datacenter. **Zone-redundant (ZRS)** spreads copies across availability zones for supported disk types (Module 4).
- Disks are **encrypted at rest** by default with platform-managed keys. You can use your own keys through a disk encryption set when a policy requires it (Module 42).
- The AWS equivalent is an **EBS volume**. Types include `gp3` (general purpose SSD, the usual default), `io2` (high-performance SSD), and `st1` and `sc1` (HDD).
- You cannot shrink a managed disk, so size for need and grow later.

### In practice
- List the disks in a resource group with their type and size:

```bash
az disk list --resource-group rg-prod-reports \
  --query "[].{name:name,sku:sku.name,sizeGb:diskSizeGb,vm:managedBy}" --output table
```

- Show the disks attached to one VM:

```bash
az vm show --resource-group rg-prod-reports --name vm-reports-weu-001 \
  --query "{os:storageProfile.osDisk.name,data:storageProfile.dataDisks[].{name:name,lun:lun,sizeGb:diskSizeGb}}" \
  --output json
```

- From inside a Windows VM, see how full each volume is:

```powershell
Get-Volume | Where-Object DriveLetter |
  Select-Object DriveLetter, FileSystemLabel,
    @{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}},
    @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,1)}}
```

- The Linux equivalent:

```bash
df -h
lsblk
```

### Common mistakes
- Putting application data on the OS disk, then being unable to grow or move it alone.
- Choosing Premium disks for everything, or Standard HDD for a database.
- Forgetting that the VM size also limits disk speed.
- Leaving unattached disks behind after deleting a VM. They keep billing.
- Assuming a disk can be shrunk later.

### Key terms
- **Managed disk**: an Azure disk whose storage Azure manages for you.
- **OS disk / data disk**: the disk with the operating system / a disk for application data.
- **IOPS**: input/output operations per second, a measure of disk speed.
- **Throughput**: how much data moves per second, in MB/s.
- **EBS**: Elastic Block Store, the AWS term for VM disks.

## Lesson 2: Adding and resizing disks

Two common tickets are "we need more space" and "this disk is nearly full". Both are done in two steps: change the disk in the cloud, then change the volume inside the operating system. Doing only the first step gives you a bigger disk and the same full drive.

### Key ideas
- To add space you can **attach a new data disk** or **expand an existing one**. A new disk is simple and low risk. Expanding keeps one volume, which applications often prefer.
- Attached disks get a **LUN** (logical unit number) on the VM. It helps you match the Azure disk to the disk the operating system shows.
- A new disk is raw. In the OS you must **initialize** it, create a **partition**, **format** it and give it a drive letter or a mount point.
- Expanding a disk makes the disk bigger, but the partition and file system on it stay the same size until you **extend** them in the OS.
- Many disks can be expanded while the VM is running, but not every type and size combination supports it. If Azure refuses, **deallocate** the VM, resize, then start it again. That is downtime, so schedule it.
- A disk can only grow. You cannot shrink it, so choose the next size up that you need, not a very large one.
- Take a **snapshot** before any change to a disk that holds data (Lesson 3), and record the change in the ticket.
- On AWS you change an EBS volume with `aws ec2 modify-volume`, then extend the file system in the OS. After a change, AWS makes you wait before modifying the same volume again.

### In practice
- Attach a new empty 128 GiB Premium SSD data disk to a running VM:

```bash
az vm disk attach --resource-group rg-prod-reports --vm-name vm-reports-weu-001 \
  --name disk-reports-data2 --new --size-gb 128 --sku Premium_LRS
```

- Prepare it inside Windows. Check the disk number first so you do not format the wrong one:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW'
Initialize-Disk -Number 2 -PartitionStyle GPT
New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter F |
  Format-Volume -FileSystem NTFS -NewFileSystemLabel "ReportsData2"
```

- Prepare it inside Linux, using the UUID so the mount survives a reboot. The device name `/dev/sdc` is only an example, so confirm it with `lsblk` first:

```bash
lsblk
sudo parted /dev/sdc --script mklabel gpt mkpart data ext4 0% 100%
sudo mkfs.ext4 /dev/sdc1
sudo mkdir /data2
sudo blkid /dev/sdc1
echo 'UUID=<uuid-from-blkid> /data2 ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab
sudo mount -a
```

- Expand an existing disk to 256 GiB. Find the disk name from the VM first:

```bash
az disk update --resource-group rg-prod-reports --name disk-reports-data1 --size-gb 256
```

- Then extend the volume in Windows into the new space:

```powershell
$max = (Get-PartitionSupportedSize -DriveLetter E).SizeMax
Resize-Partition -DriveLetter E -Size $max
```

- Or in Linux, for an ext4 file system on partition 1 of `/dev/sdc`:

```bash
sudo growpart /dev/sdc 1
sudo resize2fs /dev/sdc1
```

For an XFS file system use `sudo xfs_growfs <mount-point>` instead of `resize2fs`.

### Common mistakes
- Expanding the disk and forgetting to extend the volume in the OS.
- Formatting the wrong disk because the disk number was not checked.
- Mounting by device name (`/dev/sdc1`) in `fstab`, which can change after a reboot.
- Resizing with no snapshot and no ticket note.
- Expecting to shrink a disk afterwards.

### Key terms
- **LUN**: logical unit number, the slot a data disk uses on a VM.
- **Initialize**: write a partition table (MBR or GPT) to a raw disk.
- **Partition / volume**: a slice of a disk that holds a file system.
- **Extend**: grow a partition and its file system to fill added space.
- **Deallocate**: stop a VM and release its compute, so some changes can be made.

## Lesson 3: Snapshots

A **snapshot** is a read-only, point-in-time copy of one disk. It is the fastest way to protect a disk before a risky change, and a way to clone a disk to another VM or region.

### Key ideas
- A snapshot is a separate resource, and it copies one disk. A VM with an OS disk and two data disks needs three snapshots to cover everything.
- An **incremental** snapshot stores only the changes since the last snapshot of the same disk, so it costs less and is quicker to take than a full one. Check the current Azure documentation for which type to use by default.
- A snapshot taken while the VM is running is **crash-consistent**: it looks like the machine lost power at that moment. Most file systems and many databases recover from that. For an **application-consistent** copy, stop the application, or use a backup service that coordinates with it (Module 45).
- A snapshot is **not a backup strategy**. It lives in your subscription, often in the same region as the disk, and anyone with enough rights can delete it. Backups have schedules, retention and separate protection.
- Snapshots bill for the storage they use, and they keep billing until deleted. Put an owner and a review date in the tags, and delete snapshots when the change is confirmed.
- You never "roll back" a disk in place. To restore, you **create a new disk from the snapshot** and then attach it to the VM, or swap it for the old one.
- EBS snapshots work the same way on AWS. They are incremental, stored by AWS in Amazon S3, and a new volume is created from a snapshot to restore.

### In practice
- Snapshot a data disk before a change. The `--incremental` option makes it an incremental snapshot:

```bash
DISK_ID=$(az disk show --resource-group rg-prod-reports --name disk-reports-data1 --query id --output tsv)
az snapshot create --resource-group rg-prod-reports \
  --name snap-reports-data1-INC3021 --source "$DISK_ID" --incremental true \
  --tags owner=jamal.okafor ticket=INC-3021 delete-after=2027-01-15
```

- List snapshots and their size:

```bash
az snapshot list --resource-group rg-prod-reports \
  --query "[].{name:name,sizeGb:diskSizeGb,created:timeCreated,incremental:incremental}" --output table
```

- Restore by creating a new disk from the snapshot:

```bash
SNAP_ID=$(az snapshot show --resource-group rg-prod-reports --name snap-reports-data1-INC3021 --query id --output tsv)
az disk create --resource-group rg-prod-reports --name disk-reports-data1-restored \
  --source "$SNAP_ID" --sku Premium_LRS
```

- Delete the snapshot when the change is signed off:

```bash
az snapshot delete --resource-group rg-prod-reports --name snap-reports-data1-INC3021
```

### Common mistakes
- Treating a snapshot as the only backup.
- Snapshotting the data disk but not the OS disk when both are changing.
- Taking a snapshot mid-write on a busy database and assuming it is clean.
- Leaving snapshots for years, paying for them, with no owner.
- Deleting the snapshot before the change is confirmed.

### Key terms
- **Snapshot**: a read-only, point-in-time copy of one disk.
- **Incremental snapshot**: one that stores only changes since the previous snapshot.
- **Crash-consistent**: a copy that looks like the machine lost power at that moment.
- **Application-consistent**: a copy taken with the application's data safely written.
- **Restore**: create a new disk from a snapshot.

## Lesson 4: Capturing a custom image

If you build a server by hand (patches, tools, settings, agents), you will want the next one to start the same way. A **custom image** is a VM turned into a template, so new VMs start already configured.

### Key ideas
- A marketplace image is a clean operating system. A **custom image** adds your software and settings on top, such as monitoring agents, security tools and company configuration.
- Images are **generalized** or **specialized**. A **generalized** image has had machine-specific details removed (name, SIDs, host keys, logs), so each new VM sets itself up on first boot. A **specialized** image is a copy of the machine as it was, including its identity.
- Generalizing a **Windows** VM uses **Sysprep** (`sysprep /generalize /oobe /shutdown`). On **Linux** it uses the Azure agent (`waagent -deprovision+user`). The VM then shuts down.
- In Azure a **generalized VM can no longer be used** once it is captured, so never generalize a server people depend on. Build a dedicated VM for imaging, or take a copy first.
- Do not bake **secrets** into an image. Keys, passwords and tokens in an image are copied to every VM built from it. Use a managed identity and a key vault (Modules 14 and 61).
- Keep images **patched and small**. An image is a copy of the day it was built, so rebuild it regularly. Many teams use tools such as Packer or Azure VM Image Builder to do this on a schedule.
- The AWS equivalent is creating an **AMI** from an EC2 instance. An AMI is built from snapshots of its volumes.

### In practice
- Inside a Windows VM that you are about to capture, generalize it. The VM shuts down at the end:

```powershell
& "$env:windir\system32\sysprep\sysprep.exe" /generalize /oobe /shutdown
```

- Inside a Linux VM, deprovision it and then exit:

```bash
sudo waagent -deprovision+user
```

- From your own computer, deallocate the VM, mark it generalized and create a managed image:

```bash
az vm deallocate --resource-group rg-image-build --name vm-image-build-001
az vm generalize --resource-group rg-image-build --name vm-image-build-001
az image create --resource-group rg-image-build --name img-win2022-base-2026-12 \
  --source vm-image-build-001 --hyper-v-generation V2
```

- Create a VM from the image:

```bash
az vm create --resource-group rg-dev-test --name vm-test-from-image-001 \
  --image img-win2022-base-2026-12 --admin-username azureadmin
```

Run it against the image's resource ID if the image is in another resource group.

### Common mistakes
- Generalizing a production server, which then cannot be used.
- Leaving secrets, keys or old logs on the image.
- Skipping the generalize step, so every copy has the same name and identity.
- Building an image once and never updating it, so new servers start unpatched.
- Naming images with no date or version, so nobody knows which is current.

### Key terms
- **Custom image**: a template made from your own configured VM.
- **Generalized**: with machine-specific details removed, ready to be reused.
- **Specialized**: a copy that keeps the machine's identity.
- **Sysprep**: Microsoft's tool for generalizing Windows.
- **AMI**: an Amazon Machine Image, the AWS image format.

## Lesson 5: Standardizing builds with an image gallery

A managed image sits in one resource group in one region. For a team, you need versions, replication and sharing. In Azure that is the **Azure Compute Gallery**. Teams use it to stop servers from drifting apart and to make "a new VM" the same answer every time.

### Key ideas
- A gallery has three levels. The **gallery** is the container. An **image definition** describes a kind of image (operating system, generation, publisher, offer, SKU). An **image version** is one build of it, numbered like `1.0.0`, `1.1.0`.
- A version can be **replicated to several regions**, so VMs deployed there start faster and keep working if one region has a problem.
- Access is controlled with Azure RBAC (Module 11), so you can share a gallery with other teams or subscriptions without sharing the underlying disks.
- Versions let you **roll forward and back**. Deploy the new version to a test group first, and keep the old one until the new one is proven. You can also mark an old version as excluded from `latest`, or delete it.
- Standard builds support the rest of the process: the same tools installed, the same patch level, the same security settings and the same agents on every server.
- The gallery is not the whole story. An image gives the **starting point**. Configuration management, policy (Module 57) and patching (Module 59) keep servers in line afterwards.
- AWS has no single equivalent. You share AMIs across accounts and copy them to other regions, and EC2 Image Builder can build and distribute them.

### In practice
- Create a gallery, then an image definition for a generalized Windows image:

```bash
az sig create --resource-group rg-image-build --gallery-name galcontosoprod

az sig image-definition create --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base \
  --publisher Contoso --offer WindowsServer --sku Base2022 \
  --os-type Windows --os-state Generalized --hyper-v-generation V2
```

- Publish version 1.0.0 from the managed image, replicated to two regions:

```bash
IMG_ID=$(az image show --resource-group rg-image-build --name img-win2022-base-2026-12 --query id --output tsv)
az sig image-version create --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base \
  --gallery-image-version 1.0.0 --managed-image "$IMG_ID" \
  --target-regions westeurope northeurope
```

- Deploy a VM from the newest version:

```bash
IMGDEF=$(az sig image-definition show --resource-group rg-image-build \
  --gallery-name galcontosoprod --gallery-image-definition win-server-base --query id --output tsv)
az vm create --resource-group rg-dev-test --name vm-app-weu-001 \
  --image "$IMGDEF" --admin-username azureadmin
```

- List versions and where each is replicated:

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

### Key terms
- **Azure Compute Gallery**: a service for storing, versioning and sharing VM images.
- **Image definition**: the description of one kind of image in a gallery.
- **Image version**: one numbered build of an image definition.
- **Replication**: copying an image version to other regions.
- **Drift**: servers becoming different from each other over time.
