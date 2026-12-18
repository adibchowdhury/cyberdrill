# Module 19: Disks and Partitions

Sooner or later a server needs more space: a new disk for application data, a bigger virtual disk in the cloud, a replacement drive. Before a disk holds a single file it must be recognised, divided into partitions and formatted. This module covers the first half of that job. You learn how Linux names disks, how to inspect them safely, how MBR and GPT partition tables differ, and how to create partitions with `fdisk` and `parted`. Filesystems and mounting come in the next module.

## Lesson 1: Block devices and device names

Linux treats every disk as a file under `/dev`. Knowing the naming rules lets you pick the right disk, which is the most important step in any storage task.

### Key ideas
- A **block device** is a device read and written in fixed-size blocks, such as a hard disk, SSD, USB stick or virtual disk. Linux exposes each one as a special file in `/dev`. In `ls -l`, a block device starts with `b`.
- Common names depend on the driver:
  - `/dev/sda`, `/dev/sdb`: SATA, SAS, USB and many virtual SCSI disks. Letters are handed out in the order the kernel finds the disks.
  - `/dev/vda`, `/dev/vdb`: virtio disks, common in KVM virtual machines and some clouds.
  - `/dev/nvme0n1`: NVMe drive 0, namespace 1.
  - `/dev/mmcblk0`: SD and eMMC storage.
- Partitions add a number: `/dev/sda1`, `/dev/vda2`. When the disk name ends in a digit, a `p` is added first: `/dev/nvme0n1p1`, `/dev/mmcblk0p1`.
- A whole disk and its partitions are different devices. `/dev/sdb` is the disk. `/dev/sdb1` is the first partition on it.
- Names are not permanent. Add or remove a disk, change a cable or reorder virtual disks, and what was `/dev/sdb` can become `/dev/sdc` after a reboot. Never rely on a short name in anything that must last. Use a UUID or a persistent link instead.
- Linux keeps persistent links in `/dev/disk/`: `by-uuid` (filesystem UUIDs), `by-id` (model and serial number), `by-path` (the hardware path) and `by-partuuid` (partition UUIDs).
- Not every block device is a physical disk. `loop` devices are files presented as disks, and LVM volumes appear as `/dev/mapper/...` (module 21).

### In practice
- Look at the device files themselves:

```bash
ls -l /dev/sda /dev/sda1
ls -l /dev/disk/by-id/
```

- See the kernel's list of block devices and sizes (in 1 KiB blocks):

```bash
cat /proc/partitions
```

- Find out which disk a persistent link points to:

```bash
readlink -f /dev/disk/by-uuid/<uuid-from-lsblk-f>
```

### Common mistakes
- Assuming the new disk is always `/dev/sdb`. It depends on what the machine already has.
- Mixing up the disk (`/dev/sdb`) and a partition (`/dev/sdb1`).
- Forgetting the `p` in NVMe partition names and typing `/dev/nvme0n11`.
- Writing a short device name into a configuration that must survive reboots.

### Key terms
- **Block device**: a device accessed in fixed-size blocks, shown as a file in `/dev`.
- **Device node**: the special file in `/dev` that represents a device.
- **Partition**: a defined region of a disk that behaves like its own device.
- **Persistent name**: a link in `/dev/disk/` that stays the same across reboots.
- **NVMe**: a fast storage interface for SSDs, named `nvme0n1` and similar.

## Lesson 2: Inspecting disks with lsblk and blkid

Before you change a disk, look at it. Two commands tell you almost everything: `lsblk` for the layout and `blkid` for identifiers.

### Key ideas
- `lsblk` prints disks and their partitions as a tree. It reads kernel information, so it works without root and does not touch the disk.
- Important `lsblk` columns: `NAME`, `SIZE`, `TYPE` (`disk`, `part`, `lvm`, `loop`, `rom`), `RO` (read-only), `FSTYPE`, `UUID`, `MOUNTPOINTS` and `SERIAL`.
- `lsblk -f` shows filesystem type, label, UUID and mount point. An empty `FSTYPE` means no filesystem signature was found.
- `blkid` reads filesystem and partition signatures and prints `UUID`, `TYPE`, `LABEL` and `PARTUUID`. Run it as root, or it may show only cached or partial results.
- A **UUID** identifies a filesystem. A **PARTUUID** identifies a partition on a GPT disk. They are different values, and you will use the filesystem UUID in `/etc/fstab` later.
- The safe signs of a new, unused disk: the expected size, no partitions, no filesystem and no mount point. A disk that has partitions, a filesystem or a mount point is in use or has been used.
- Checking twice is cheap. Compare the size and serial number with what the ticket or the hypervisor shows.
- `lsblk -t` shows sector sizes and `lsblk -d` hides partitions to show only whole disks.

### In practice
- Show the layout, with the columns you want:

```bash
lsblk
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS,SERIAL
```

- Show filesystem details:

```bash
lsblk -f
sudo blkid
sudo blkid /dev/sdb1
```

- Spot a newly attached disk by looking before and after, or read the kernel's messages:

```bash
lsblk -d -o NAME,SIZE,SERIAL
sudo dmesg | tail -n 20
```

- Example output for a server with a new 50 GB disk `sdb` that has nothing on it:

```text
NAME   SIZE TYPE FSTYPE MOUNTPOINTS
sda     40G disk
├─sda1   1G part vfat   /boot/efi
└─sda2  39G part ext4   /
sdb     50G disk
```

### Common mistakes
- Picking a disk by name alone without checking its size and whether it is already in use.
- Reading `blkid` output on a disk with no filesystem and concluding the disk is broken. No output for a blank disk is normal.
- Confusing `UUID` and `PARTUUID`.
- Running tools that write to a disk before running `lsblk` to see what is on it.

### Key terms
- **lsblk**: lists block devices as a tree.
- **blkid**: prints the identifiers of filesystems and partitions.
- **UUID**: a unique identifier stored in a filesystem.
- **PARTUUID**: a unique identifier of a GPT partition.
- **Signature**: data on a disk that identifies a filesystem or partition table.

## Lesson 3: MBR and GPT partition tables

A partition table is a small map at the start of a disk that says where each partition begins and ends. Two formats are in common use.

### Key ideas
- **MBR** (Master Boot Record, also called "msdos" or "dos") is the old format from the BIOS era. Its table lives in the first sector of the disk.
- MBR limits: at most four primary partitions (or three primary plus one extended partition that holds logical partitions) and about 2 TiB per disk, because it stores sector numbers in 32 bits.
- **GPT** (GUID Partition Table) is part of the UEFI standard. It stores partition entries in a table near the start of the disk and a backup copy at the end.
- GPT advantages: 128 partitions by default, disks far larger than 2 TiB, unique GUIDs per partition, partition names, and a checksum so damage to the table can be detected and repaired from the backup copy.
- GPT disks still begin with a "protective MBR" so old tools do not think the disk is empty.
- UEFI systems boot from an EFI System Partition (ESP), usually a small FAT filesystem mounted at `/boot/efi`. GPT is the normal choice for UEFI machines.
- Rule of thumb: use GPT for new disks. Use MBR only for old BIOS systems or when a tool or device requires it.
- Changing the table type on a disk that holds data destroys the old table and, in practice, the data. Treat it as a wipe.
- The partition table is not a filesystem. A partition is just reserved space until you create a filesystem on it.

### In practice
- Check which table a disk uses:

```bash
sudo fdisk -l /dev/sdb
sudo parted /dev/sdb print
lsblk -o NAME,PTTYPE,SIZE
```

- `PTTYPE` shows `gpt` or `dos` (MBR). `fdisk -l` prints `Disklabel type: gpt` or `dos`.
- A disk with no table prints no partition table information, and `parted` reports `unrecognised disk label`. That is expected for a blank disk.
- To see leftover signatures before reusing a disk, list them without erasing anything:

```bash
sudo wipefs /dev/sdb
```

### Common mistakes
- Using MBR on a large new disk and then hitting the 2 TiB limit or the four-partition limit.
- Creating a new table on the wrong disk.
- Thinking GPT removes the need for a filesystem.
- Forgetting that a UEFI system needs an ESP to boot.

### Key terms
- **MBR**: the legacy partition table, limited to four primary partitions and 2 TiB.
- **GPT**: the modern partition table with many partitions, large disks and a backup copy.
- **Primary, extended and logical partition**: the MBR partition types.
- **ESP**: the EFI System Partition used by UEFI to boot.
- **Protective MBR**: a dummy MBR on GPT disks that guards the GPT from old tools.

## Lesson 4: Partitioning with fdisk and parted

`fdisk` and `parted` both create partition tables and partitions. `fdisk` is interactive and waits for you to save. `parted` works immediately.

### Key ideas
- `fdisk` edits changes in memory. Nothing is written until you press `w`, and `q` quits without saving. This makes it forgiving for a beginner.
- Useful `fdisk` commands: `p` print, `g` new empty GPT table, `o` new empty MBR table, `n` new partition, `d` delete a partition, `t` change the partition type, `w` write and exit, `q` quit without saving.
- In `fdisk`, `n` asks for a partition number, a first sector and a last sector. Press Enter to accept the defaults, and give the end as a size such as `+20G`. Defaults align the partition to 1 MiB, which works well for modern disks.
- `parted` applies each command at once. There is no undo, so check the device name first.
- `parted` can run non-interactively, which suits scripts and automation. In `mkpart` on a GPT disk the second word is a partition name. The file system type you give is only a label for the partition table, and it does not create a filesystem.
- Use `%` and MiB sizes in `parted` so the layout is aligned, for example start at `1MiB` and end at `100%`.
- After the table changes, the kernel may need to reread it. Newer tools usually do this automatically. If `lsblk` does not show the new partition, run `sudo partprobe /dev/sdb` and then `udevadm settle`.
- A new partition has no filesystem. Format it in module 20.

### In practice
- Create a GPT table and one partition using the whole disk with `fdisk`. Lines starting with `#` below are notes, not input:

```bash
sudo fdisk /dev/sdb
# g      create a new empty GPT partition table
# n      new partition: press Enter for number, first sector and last sector
# p      print the table to check it
# w      write the table and exit
```

- Do the same thing with `parted` in one step:

```bash
sudo parted /dev/sdb --script mklabel gpt
sudo parted /dev/sdb --script mkpart data 1MiB 100%
sudo parted /dev/sdb print
```

- Ask the kernel to reread the table and check the result:

```bash
sudo partprobe /dev/sdb
lsblk /dev/sdb
```

### Common mistakes
- Running `fdisk` or `parted` on a disk that is in use, such as the system disk.
- Choosing the whole disk when you meant a partition, for example `mkfs` on `/dev/sdb` after partitioning `/dev/sdb1`.
- Typing `mklabel` on a disk that already holds data. It replaces the table.
- Pressing `w` before checking the table with `p`.
- Assuming `parted mkpart ... ext4` formatted the partition.

### Key terms
- **fdisk**: an interactive partitioning tool that saves only when you press `w`.
- **parted**: a partitioning tool that applies commands immediately and can be scripted.
- **mklabel**: the `parted` command that creates a new partition table.
- **partprobe**: asks the kernel to reread a disk's partition table.
- **Alignment**: starting partitions at multiples of 1 MiB so they match the disk's block layout.

## Lesson 5: Adding a new disk to a server

This lesson puts the steps together into a routine you can follow on any server, in the same order each time.

### Key ideas
- The sequence is: identify the disk, confirm it is empty, create a partition table, create the partition, check that the kernel sees it, and record what you did.
- Identify by more than the name. Match the size, and the serial number if you have it, to the ticket or the hypervisor console.
- Confirm the disk is blank before writing: no partitions, no mount point, and `wipefs` shows no signatures. A "new" disk that has data means someone else's data, or a wrong disk.
- Prefer GPT for a new data disk. Use one partition for the whole disk unless the ticket says otherwise.
- Take the new device name from `lsblk` at the moment you work, and write it down in the change record.
- Verify at the end with `lsblk`. The partition should show the expected size and the type `part`. It has no filesystem yet, and that is correct for this stage.
- Stop here if the request is only to partition. Formatting and mounting are separate steps with their own risk.
- On a cloud or virtual machine you may first need to attach the disk in the console. The disk then appears on its own, or after a rescan.
- Write down what you ran. A short note of the commands and the final `lsblk` output is the change record.

### In practice
- A complete session for a new 50 GB disk, shown as one list of commands:

```bash
lsblk -d -o NAME,SIZE,SERIAL
lsblk /dev/sdb
sudo wipefs /dev/sdb
sudo parted /dev/sdb --script mklabel gpt
sudo parted /dev/sdb --script mkpart data 1MiB 100%
sudo partprobe /dev/sdb
lsblk /dev/sdb
```

- The expected result:

```text
NAME   MAJ:MIN RM SIZE RO TYPE MOUNTPOINTS
sdb      8:16   0  50G  0 disk
└─sdb1   8:17   0  50G  0 part
```

- If the disk was attached while the system was running and `lsblk` does not show it, rescan the SCSI hosts or check the hypervisor, then run `lsblk` again.

### Common mistakes
- Partitioning the first disk that "looks right" without comparing size and serial number.
- Skipping `wipefs` or `lsblk` and overwriting an old table that held data.
- Doing the filesystem and mount steps in the same change without being asked.
- Forgetting to record the device name, size and commands in the ticket.

### Key terms
- **Change record**: a written note of what was changed, when and how.
- **Blank disk**: a disk with no partition table, filesystems or signatures.
- **wipefs**: a tool that lists, and optionally erases, filesystem and partition signatures.
- **Rescan**: asking the system to look again for attached devices.
- **Verification**: checking the result with a command after the change.
