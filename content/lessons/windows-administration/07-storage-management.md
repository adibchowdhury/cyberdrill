# Module 7: Storage Management

## Lesson 1: Disk Management basics

**Disk Management** (`diskmgmt.msc`) is the graphical tool for disks, partitions and volumes. It is where you bring new disks online, create volumes, assign drive letters and spot problems at a glance.

### Key ideas
- A **disk** is a physical or virtual drive. A **partition** is a section of it. A **volume** is a partition formatted with a file system and usually given a letter.
- New disks must be brought **online** and **initialized** (choosing GPT or MBR) before you can use them.
- Disk Management shows each disk's status (Online, Offline, Not Initialized) and each volume's health.
- Unallocated space appears as a black bar; it is space not used by any partition.

### In practice
- Add a new data disk: Disk Management > right-click the disk > Online > Initialize Disk (GPT) > right-click unallocated space > New Simple Volume > choose size, letter and NTFS.
- The same in PowerShell: `Get-Disk | Where-Object PartitionStyle -eq 'RAW'`, then `Initialize-Disk`, `New-Partition -UseMaximumSize -AssignDriveLetter` and `Format-Volume`.
- Change a drive letter: right-click the volume > Change Drive Letter and Paths.

### Common mistakes
- Initializing or formatting the wrong disk. Check the disk number and size first.
- Changing the drive letter of a volume that applications depend on.

### Key terms
- **Initialize**: prepare a disk with a partition style.
- **Volume**: a formatted partition.
- **Unallocated**: space not assigned to a partition.

## Lesson 2: GPT vs MBR disks

Every disk uses a **partition style**. **GPT** is the modern standard; **MBR** is the legacy one. The choice affects disk size limits, number of partitions and whether a disk can boot in UEFI mode.

### Key ideas
- **MBR**: up to 2 TB usable, four primary partitions (or three plus an extended partition with logical drives), and a single copy of the partition table.
- **GPT**: supports huge disks, 128 partitions in Windows, keeps a backup copy of the partition table, and is required for UEFI boot.
- New data disks should be GPT unless something specifically needs MBR.
- Converting between styles with Disk Management requires deleting all partitions. **MBR2GPT** can convert a Windows system disk in place.

### In practice
- Check style: `Get-Disk | Select-Object Number, FriendlyName, PartitionStyle, Size`.
- A 4 TB disk initialized as MBR shows about 2 TB usable and the rest unusable. Reinitialize as GPT (after moving any data).
- Validate a system disk conversion first: `mbr2gpt /validate /allowFullOS`.

### Common mistakes
- Initializing large disks as MBR by habit.
- Converting a system disk to GPT without switching the firmware to UEFI, leaving it unbootable.

### Key terms
- **Partition style**: GPT or MBR.
- **Primary / extended partition**: MBR partition types.
- **MBR2GPT**: tool to convert system disks to GPT.

## Lesson 3: Create, extend and shrink volumes

Storage needs change. You will often add space to a volume that is filling up, or shrink one to make room for another. Windows can do both while the volume stays online, within some limits.

### Key ideas
- **Extend**: adds unallocated space to a volume. On a basic disk, the space must be **directly after** the volume on the same disk.
- **Shrink**: frees space from the end of a volume. You can only shrink down to the last unmovable file, such as the page file or system files.
- Extending and shrinking NTFS volumes works online, without a restart.
- On virtual machines, a common sequence is: grow the virtual disk in the hypervisor, rescan disks in Windows, then extend the volume.

### In practice
- Extend in Disk Management: right-click the volume > Extend Volume.
- In PowerShell: `$max = (Get-PartitionSupportedSize -DriveLetter D).SizeMax`, then `Resize-Partition -DriveLetter D -Size $max`.
- Shrink: right-click > Shrink Volume, or `Resize-Partition` with a smaller size.
- Rescan after growing a virtual disk: Disk Management > Action > Rescan Disks, or `Update-HostStorageCache`.

### Common mistakes
- Trying to extend C: when the recovery partition sits right after it. The free space is not adjacent.
- Shrinking a volume without a current backup.

### Key terms
- **Extend / shrink**: grow or reduce a volume.
- **Adjacent space**: unallocated space directly after a volume.
- **Rescan**: detect disk changes.

## Lesson 4: Manage disks with DiskPart

**DiskPart** is the classic command-line disk tool. It works in places the GUI cannot, such as setup and recovery environments, and it is fast for repeated tasks. It is also unforgiving: commands act immediately, with no undo.

### Key ideas
- Start it from an elevated prompt with `diskpart`. You work by **selecting** an object first, then acting on it.
- Common commands: `list disk`, `select disk 1`, `list partition`, `list volume`, `select volume 3`, `create partition primary`, `format fs=ntfs quick label=Data`, `assign letter=E`, `extend`, `convert gpt`.
- **clean** erases the partition table of the selected disk, wiping everything on it.
- DiskPart can run a script of commands: `diskpart /s commands.txt`.

### In practice
- Prepare a new data disk:
  ```
  list disk
  select disk 1
  clean
  convert gpt
  create partition primary
  format fs=ntfs quick label=Data
  assign letter=E
  ```
- Always run `list disk` and check sizes before `select disk`. The selected disk is marked with an asterisk.

### Common mistakes
- Running `clean` on the wrong disk. Double-check the selection every time.
- Forgetting `quick` on format, which can take hours on large disks.

### Key terms
- **DiskPart**: the command-line disk tool.
- **Focus**: the currently selected disk, partition or volume.
- **clean**: removes all partition information from a disk.

## Lesson 5: RAID levels and trade-offs

**RAID** combines several disks for speed, protection against disk failure, or both. Each level trades capacity, performance and resilience differently. RAID keeps a system running through a disk failure; it is not a backup.

### Key ideas
- **RAID 0 (striping)**: data spread across disks. Fast, full capacity, but one disk failure loses everything.
- **RAID 1 (mirroring)**: two disks hold identical copies. Survives one failure; half the raw capacity.
- **RAID 5 (striping with parity)**: needs three or more disks, survives one failure, loses one disk's worth of capacity. Rebuilds on large disks are slow and risky.
- **RAID 6**: like RAID 5 with double parity; survives two failures.
- **RAID 10 (1+0)**: mirrored pairs, striped. Fast and resilient; half the capacity. Common for databases.
- RAID can be done by a hardware controller or in software (Windows Storage Spaces).

### In practice
- Choose by need: operating system disks often use RAID 1; file shares RAID 5 or 6; busy databases RAID 10.
- When a disk fails, replace it promptly. The array is unprotected until the rebuild finishes.

### Common mistakes
- Treating RAID as a backup. Deleted or encrypted files are deleted or encrypted on every disk at once.
- Using RAID 0 for anything important.

### Key terms
- **Striping**: spreading data across disks.
- **Mirroring**: identical copies on disks.
- **Parity**: data used to rebuild a failed disk.

## Lesson 6: Storage Spaces

**Storage Spaces** is Windows' built-in software storage system. It groups physical disks into a **pool** and creates **virtual disks** from it with a chosen resiliency, much like RAID but managed in Windows.

The picture shows a mirrored space: each write is stored on two disks, so the data stays readable when one disk fails.

{{visual:storage-spaces-mirror}}

### Key ideas
- **Storage pool**: a collection of physical disks.
- **Virtual disk (space)**: storage carved from the pool, with a resiliency type:
  - **Simple**: striping, no protection.
  - **Mirror**: two-way (survives one disk failure) or three-way (survives two).
  - **Parity**: space-efficient protection, slower for writes.
- **Thin provisioning** lets a virtual disk appear larger than the space currently used; capacity is taken as data is written.
- Disks can be added to a pool later to grow capacity.
- **Storage Spaces Direct** extends this across servers in a cluster (a Datacenter edition feature).

### In practice
- Server Manager > File and Storage Services > Volumes > Storage Pools to create a pool and virtual disk.
- PowerShell: `Get-PhysicalDisk -CanPool $true`, then `New-StoragePool`, `New-VirtualDisk -ResiliencySettingName Mirror`, then initialize and format it as with any disk.
- Monitor health: `Get-StoragePool`, `Get-VirtualDisk`, `Get-PhysicalDisk` (HealthStatus).

### Common mistakes
- Overcommitting thin-provisioned spaces and running the pool out of real capacity.
- Ignoring a "Warning" health status on a physical disk.

### Key terms
- **Storage pool**: grouped physical disks.
- **Resiliency**: how data is protected (simple, mirror, parity).
- **Thin provisioning**: allocating space as it is used.
