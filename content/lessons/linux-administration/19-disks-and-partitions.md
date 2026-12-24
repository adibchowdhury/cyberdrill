# Module 19: Disks and Partitions

Sooner or later a server needs more space: a new disk for application data, a bigger virtual disk in the cloud, a replacement drive. Before a disk holds a single file it must be recognised, divided into partitions and formatted. This module covers the first half of that job. You learn how Linux names disks, how to inspect them safely, how MBR and GPT partition tables differ, and how to create partitions with `fdisk` and `parted`. Filesystems and mounting come in the next module.

## Lesson 1: Block devices and device names

Imagine a ticket arrives: "We added a 50 GB disk to app01 for the application's data. Please set it up." Your first job is not to type a command that changes anything. It is to find out which of the disks on app01 is the new one, because every later step writes to a disk by name, and writing to the wrong one can destroy a working system. This lesson explains what Linux means by a disk, how it names disks and their partitions, and why a name like `/dev/sdb` cannot be trusted to stay the same.

### Everything is a file, including disks

Linux follows an old Unix idea: hardware is presented to you as files. Those files live in the `/dev` directory and are called **device nodes**. A program that wants to read the first bytes of a disk opens a file such as `/dev/sda` the same way it would open a text file, and the kernel passes the request to the real hardware.

Disks belong to a family called **block devices**. A block device is read and written in fixed-size chunks called blocks, and you can jump to any position in it, unlike a keyboard, which produces a stream of characters in the order they are typed. Hard disks, SSDs, USB sticks and the virtual disks of a cloud server are all block devices. You can recognise one in a long listing, because the first character of the line is `b`:

```text
$ ls -l /dev/sda /dev/sda1
brw-rw---- 1 root disk 8, 0 Dec 23 08:02 /dev/sda
brw-rw---- 1 root disk 8, 1 Dec 23 08:02 /dev/sda1
```

The two numbers where a file size would be, `8, 0` and `8, 1`, are the major and minor number. The kernel uses them to find the right driver; you rarely need to read them. What matters is that `/dev/sda` and `/dev/sda1` are two separate devices, and on most distributions only root and members of the `disk` group may touch them.

### How the names are built

The name tells you which kind of driver controls the disk, and you will meet four patterns again and again.

| Name | What it usually is |
| --- | --- |
| `/dev/sda`, `/dev/sdb` | SATA, SAS and USB disks, and many virtual SCSI disks |
| `/dev/vda`, `/dev/vdb` | virtio disks, common in KVM virtual machines and some clouds |
| `/dev/nvme0n1` | the first NVMe drive, first namespace on it |
| `/dev/mmcblk0` | SD cards and eMMC storage, found on small boards |

For the `sd` and `vd` families, letters are handed out in the order the kernel finds the disks: `a` for the first, `b` for the second, and so on. NVMe names read as a short address: `nvme0` is the controller, which is the drive itself, and `n1` is namespace 1, a slice of the drive that the controller presents as a disk.

A **partition** is a defined region of a disk that Linux treats as a device of its own. You will create them in lesson 4. Their names add a number to the disk name: the first partition on `/dev/sda` is `/dev/sda1`, and the second on `/dev/vda` is `/dev/vda2`. There is one catch. When the disk name already ends in a digit, a `p` is inserted first so the two numbers cannot run together. The first partition of `/dev/nvme0n1` is therefore `/dev/nvme0n1p1`, and not `/dev/nvme0n11`, which would look like namespace 11. The same rule gives `/dev/mmcblk0p1`.

Keep the difference between a disk and its partition clear in your head. `/dev/sdb` is the whole disk; `/dev/sdb1` is a region inside it. Later you will format a partition, and formatting `/dev/sdb` by mistake would overwrite the partition table described in lesson 3.

### Why a short name is not a stable name

On app01 the new disk may show up as `/dev/sdb` today. That does not make `/dev/sdb` its permanent name. The kernel assigns the letters as it discovers disks, and discovery order can change. If you add a second disk, remove one, change a cable, or a hypervisor presents virtual disks in a different order, the disk that was `sdb` can come back as `sdc` after the next reboot. Anything that was pointing at `/dev/sdb` now points at a different disk. A mount configured by that name would mount the wrong data, and a backup script using it would back up the wrong disk.

Linux solves this by also creating **persistent names**: symbolic links under `/dev/disk/` that are built from facts that do not change. There are four directories, each using a different fact.

| Directory | What the link name is built from |
| --- | --- |
| `/dev/disk/by-id/` | the drive's model and serial number |
| `/dev/disk/by-path/` | the hardware path, such as the PCI slot and port |
| `/dev/disk/by-uuid/` | the UUID stored inside a filesystem |
| `/dev/disk/by-partuuid/` | the unique ID of a GPT partition |

The by-uuid links only exist once a filesystem has been created, which is the subject of module 20. For a brand-new disk, `by-id` is the useful one, because the serial number belongs to the drive and matches what you see in the cloud console or the hypervisor. You can ask where a link leads with `readlink -f`, which follows it to the real device name.

### Disks that are not hardware

Not every block device is a physical drive. A **loop device** (`/dev/loop0` and so on) presents an ordinary file as if it were a disk, which is how an ISO image or a disk image is mounted. The device mapper, which LVM uses in module 21, creates devices named `/dev/mapper/<name>`. Both behave like disks for the commands in this module, so when a listing shows entries you did not expect, check the type column before assuming something is wrong. The practical rule is that the same safety habits apply to every block device: confirm what it is and whether it is in use before you write to it.

### In practice

- Look at the device files, and at the persistent links that point to them:

```bash
ls -l /dev/sda /dev/sda1
ls -l /dev/disk/by-id/
```

- Read the kernel's own list of block devices and their sizes. The size column is in 1 KiB blocks, so `52428800` means 50 GiB:

```bash
cat /proc/partitions
```

- Follow a persistent link back to the short name it currently points to:

```bash
readlink -f /dev/disk/by-id/scsi-0QEMU_QEMU_HARDDISK_drive-scsi1
```

### Common mistakes

- Assuming the new disk is always `/dev/sdb`. It depends on what the machine already has, and you must check.
- Mixing up the disk (`/dev/sdb`) and a partition (`/dev/sdb1`).
- Forgetting the `p` in NVMe partition names and typing `/dev/nvme0n11`.
- Writing a short device name into a configuration that must survive reboots.

### Key ideas

- Linux presents every disk as a device node in `/dev`; block devices are read and written in blocks and show `b` in `ls -l`.
- The name shows the driver: `sd` for SCSI and SATA-style disks, `vd` for virtio, `nvme0n1` for NVMe, `mmcblk0` for SD and eMMC.
- Partitions add a number to the disk name, with a `p` first when the disk name ends in a digit.
- Letters such as `sdb` follow discovery order, so they can change after a reboot or a hardware change.
- Persistent links in `/dev/disk/` are built from serial numbers, hardware paths and UUIDs, and are the safe way to refer to a disk in anything lasting.
- Loop devices and LVM volumes are block devices too, although they are not physical drives.

### Key terms

- **Block device**: a device accessed in fixed-size blocks, shown as a file in `/dev`.
- **Device node**: the special file in `/dev` that represents a device.
- **Partition**: a defined region of a disk that behaves like its own device.
- **Persistent name**: a link in `/dev/disk/` that stays the same across reboots.
- **NVMe**: a fast storage interface for SSDs, named `nvme0n1` and similar.

## Lesson 2: Inspecting disks with lsblk and blkid

Now that you know how disks are named, you need a way to see them. The rule for storage work is simple: look first, and look more than once. Two commands give you nearly everything. `lsblk` draws the layout of disks and partitions, and `blkid` reads the identifiers stored on them. By the end of this lesson you will be able to look at app01 and say, with evidence, which disk is the new one and whether anything is on it.

### Reading the layout with lsblk

The name stands for "list block devices". It prints a tree: each disk at the left, its partitions indented beneath. It gathers its information from the kernel's `sysfs` filesystem and from the database of the device manager, `udev`, so it needs no root rights, and it never writes to a disk. That makes it completely safe to run at any time. If you run it a moment after a disk is attached or changed and a column is still empty, run `udevadm settle` first: it waits until `udev` has finished processing the new device. Here is the output on app01 after the 50 GB disk was attached:

```text
$ lsblk
NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS
sda      8:0    0   40G  0 disk
├─sda1   8:1    0    1G  0 part /boot/efi
└─sda2   8:2    0   39G  0 part /
sdb      8:16   0   50G  0 disk
```

Read it from the left. `sda` is a 40 GB disk with two partitions: a small one mounted at `/boot/efi` and a large one mounted at `/`, which is the root of the filesystem. This is the disk the server runs on. `sdb` is 50 GB, matching the ticket, with no partitions beneath it and nothing in the mount point column. A **mount point** is the directory where a disk's contents are attached to the filesystem; you will meet it properly in module 20.

The columns that matter most are these. `NAME` is the device name. `SIZE` is its capacity. `TYPE` says what it is: `disk` for a whole disk, `part` for a partition, `lvm` for a logical volume, `loop` for a loop device and `rom` for an optical drive. `RO` is 1 when the device is read-only, and `MOUNTPOINTS` lists where it is attached. You can choose your own columns with `-o`, for example adding `SERIAL`, and `-d` (short for `--nodeps`) hides partitions so you see only whole disks.

### Seeing what is on a disk: filesystem types and UUIDs

A partition by itself is only reserved space. The thing that stores files is a **filesystem**, which is the structure a formatting tool writes into the partition. `lsblk -f` adds the filesystem columns:

```text
$ lsblk -f
NAME   FSTYPE FSVER LABEL UUID                                 FSAVAIL FSUSE% MOUNTPOINTS
sda
├─sda1 vfat   FAT32       3A1F-92C4                             1G     1% /boot/efi
└─sda2 ext4   1.0         6f1d2c0e-8a3b-4c7e-9d52-1b7a0f4e8c11  28G    24% /
sdb
```

The `FSTYPE` column names the filesystem found in each partition, here `vfat` and `ext4`. The `UUID` column holds the filesystem's **UUID**, a long random identifier that is written inside the filesystem when it is created. Notice that `sdb` has empty cells: no filesystem type, no UUID. That is what a blank disk looks like.

### Reading signatures with blkid

`lsblk` shows what the kernel has recorded. `blkid` goes to the disk itself and looks for **signatures**, small recognisable patterns that formatting tools leave behind to identify a filesystem or a partition table. It prints the identifiers it finds:

```text
$ sudo blkid /dev/sda2
/dev/sda2: UUID="6f1d2c0e-8a3b-4c7e-9d52-1b7a0f4e8c11" TYPE="ext4" PARTUUID="a8e1d3f0-02"
```

Run it with `sudo`, because without root rights `blkid` may show only cached or partial results. Two similar-looking fields appear here and are easy to confuse. `UUID` identifies the **filesystem**, and it changes when the partition is reformatted. `PARTUUID` identifies the **partition** itself, and it belongs to the partition table. Later you will put the filesystem `UUID` into `/etc/fstab`, the file that lists what to mount at boot.

If you run `blkid` on the blank `sdb` it prints nothing at all. Beginners often take that as a sign the disk is broken; it simply means no signature was found, which is exactly what you expect from an unused disk.

### Deciding whether a disk is really new

The ticket says the disk is new, but you do not rely on that. A disk that is genuinely unused shows the expected size, no partitions, no filesystem and no mount point. If any of those is missing, stop and investigate. A disk with a partition or a filesystem has been used. A disk with a mount point is in use right now. Either way, writing a new partition table on it would destroy someone's data.

Two further checks are cheap. First, compare the size and the serial number with what the ticket or the cloud console says; `lsblk -o NAME,SIZE,SERIAL` shows both. Two disks of the same size can exist, so a size match alone is weak evidence. Second, confirm when the disk arrived. The kernel logs a message when it detects a new disk, and `sudo dmesg | tail` often shows it with the device name it assigned. Together these give you confidence about the right disk before you take any step that writes.

### In practice

- Show the layout with the columns you care about, including the serial number to compare with the ticket:

```bash
lsblk
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS,SERIAL
```

- Show filesystem details, and read the signatures straight from the disk:

```bash
lsblk -f
sudo blkid
sudo blkid /dev/sdb1
```

- Spot a newly attached disk by listing whole disks and by reading the kernel messages:

```bash
lsblk -d -o NAME,SIZE,SERIAL
sudo dmesg | tail -n 20
```

- In the `dmesg` output, a line such as `sd 2:0:0:1: [sdb] 104857600 512-byte logical blocks: (53.7 GB/50.0 GiB)` confirms that the kernel named the new disk `sdb` and that it is 50 GiB.

### Common mistakes

- Picking a disk by name alone without checking its size and whether it is already in use.
- Reading empty `blkid` output for a blank disk and concluding the disk is faulty.
- Confusing `UUID` (the filesystem) with `PARTUUID` (the partition).
- Running a tool that writes to a disk before running `lsblk` to see what is on it.

### Key ideas

- `lsblk` shows disks and partitions as a tree, needs no root and never changes anything.
- `TYPE`, `SIZE`, `FSTYPE` and `MOUNTPOINTS` tell you what each device is, how big it is, what is stored on it and whether it is in use.
- `lsblk -f` adds filesystem type, label and UUID; empty cells mean no filesystem was found.
- `blkid` reads signatures from the disk and should be run with `sudo`; a blank disk prints nothing.
- A filesystem has a UUID; a GPT partition has a PARTUUID.
- A disk is new only if it has the expected size and serial number and no partitions, no filesystem and no mount point.

### Key terms

- **lsblk**: lists block devices as a tree.
- **blkid**: prints the identifiers of filesystems and partitions.
- **UUID**: a unique identifier stored in a filesystem.
- **PARTUUID**: a unique identifier of a GPT partition.
- **Signature**: data on a disk that identifies a filesystem or partition table.

## Lesson 3: MBR and GPT partition tables

A brand-new disk is one long run of empty space. To use it as several separate areas, or even as one area that the operating system and firmware can recognise, you must first write a map at the start of the disk saying where each area begins and ends. That map is the partition table. Two formats are in everyday use, and choosing between them is the first real decision when preparing app01's new disk. This lesson explains how each format works, where the old one runs out of room, and why you will choose GPT.

### What a partition table is for

You could use a whole disk as one filesystem with no table at all, but there are good reasons not to. A table lets one disk carry several independent areas, for example a small boot area and a large data area. It also gives every tool and every operating system a standard place to find out how the disk is organised. Without a table, a firmware or an installer that looks at the disk sees nothing it recognises and may offer to initialise it, wiping the contents.

The table records, for each **partition**, the sector where it starts, how large it is, and a type that hints at what it holds. A **sector** is the smallest unit a disk addresses, traditionally 512 bytes, and increasingly 4096 bytes. The table does not contain your files and does not create a filesystem. A partition is only a reserved range of sectors until a formatting tool puts a filesystem in it.

### MBR: the format from the BIOS era

The **Master Boot Record**, MBR, is the older format, also called `msdos` or `dos` by Linux tools. It dates from the days when computers started with the BIOS, a simple firmware that loaded the first sector of the disk and ran the code it found there. The MBR occupies exactly that first sector and holds a small piece of boot code plus a table with room for four entries.

That design has two hard limits. The first is the number of partitions. Four entries means four **primary partitions**. To get more, one of the four can be made an **extended partition**, which is a container that holds any number of **logical partitions** inside it. The arrangement works but is awkward, and it confuses people who must remember which numbers are which. Linux numbers the logical partitions from 5 upward, so a disk can have `sdb1`, `sdb2`, `sdb3`, and then logical partitions `sdb5` and `sdb6` inside the extended one at `sdb4`.

The second limit is size. The MBR stores starting positions and lengths as 32-bit numbers counted in sectors. With 512-byte sectors, that allows about 2 TiB, and nothing beyond that point can be addressed. A 4 TB data disk partitioned with MBR leaves roughly half of it unusable.

### GPT: the modern format

**GPT**, the GUID Partition Table, is part of the UEFI standard, the modern replacement for the BIOS. It removes both MBR limits. It uses 64-bit sector numbers, so disks far beyond 2 TiB are fine, and it allows 128 partitions by default with no primary or extended distinction. Each partition receives a unique ID, the PARTUUID you met in the last lesson, and can carry a human-readable name such as `data`.

GPT is also safer. It keeps the partition entries near the start of the disk and stores a second copy at the end. Both copies are protected by checksums, so a tool can notice that the main table is damaged and restore it from the backup, rather than silently reading garbage. The very first sector of a GPT disk still contains a **protective MBR**, a dummy MBR that declares one partition spanning the whole disk. Its only purpose is to stop old tools, which do not understand GPT, from deciding the disk is empty and overwriting it.

### Which one to choose, and the boot partition

For a new data disk, such as the 50 GB disk on app01, use GPT. It has no relevant downsides, it handles any size you may grow into, and it is the format modern installers expect. Choose MBR only for an old BIOS-only machine that cannot boot from GPT, or when a particular device or tool demands it.

The system disk of a UEFI machine shows one more difference. UEFI firmware does not read boot code from the first sector. It looks for a small FAT-formatted partition called the **EFI System Partition**, or ESP, that holds boot loader files. On Linux it is usually mounted at `/boot/efi`, which is the 1 GB `vfat` partition `sda1` you saw in the last lesson. A data disk does not need one, because nothing boots from it.

### Changing the table type destroys the map

You can switch a disk between MBR and GPT, but the tools do this by writing a new, empty table. The old entries are gone, and with them the only record of where your partitions and their data were. You might recover files with specialist tools, but you should treat a table change on a disk that holds data as a wipe. This is why the earlier lessons insisted on confirming the disk is blank first. It is also why the check costs so little compared with what it prevents: one `lsblk` takes a second, while rebuilding a lost partition layout can take a day.

### In practice

- Check which kind of table a disk has. `lsblk` shows it in the `PTTYPE` column as `gpt` or `dos` (the name for MBR); `fdisk -l` prints it as `Disklabel type`:

```bash
lsblk -o NAME,PTTYPE,SIZE
sudo fdisk -l /dev/sdb
sudo parted /dev/sdb print
```

- On a blank disk, `parted` answers with `Error: /dev/sdb: unrecognised disk label` and `fdisk -l` prints no `Disklabel type` line. That is the expected result for a new disk, not a fault.
- Before reusing a disk that was used before, list the signatures it still carries. With no options `wipefs` only lists them and erases nothing:

```bash
sudo wipefs /dev/sdb
```

### Common mistakes

- Using MBR on a large new disk and then hitting the 2 TiB limit or the four-partition limit.
- Creating a new table on the wrong disk, which erases that disk's partition map.
- Thinking that a GPT disk no longer needs a filesystem.
- Forgetting that a UEFI system needs an ESP to boot.

### Key ideas

- A partition table is a map near the start of a disk that records where each partition starts and how large it is; it does not hold files or create a filesystem.
- MBR allows four primary partitions, or three plus an extended partition containing logical ones, and cannot address more than about 2 TiB.
- GPT supports 128 partitions by default, very large disks, unique IDs and names, and keeps a checksummed backup table at the end of the disk.
- A protective MBR in GPT disks stops older tools from treating the disk as empty.
- UEFI systems boot from an ESP, normally a small FAT partition mounted at `/boot/efi`.
- Use GPT for new disks, and treat any change of table type as a wipe.

### Key terms

- **MBR**: the legacy partition table, limited to four primary partitions and 2 TiB.
- **GPT**: the modern partition table with many partitions, large disks and a backup copy.
- **Primary, extended and logical partition**: the MBR partition types.
- **ESP**: the EFI System Partition used by UEFI to boot.
- **Protective MBR**: a dummy MBR on GPT disks that guards the GPT from old tools.

## Lesson 4: Partitioning with fdisk and parted

You know which disk to use and which table to put on it. Now you write the table and create the partition. Linux offers two standard tools for the job, `fdisk` and `parted`, and they behave differently in one important way: one lets you review changes before they happen, the other applies them immediately. This lesson teaches both on app01's new disk, so you can use either and know which one suits the situation.

### fdisk: edit first, save later

`fdisk` is a dialog-driven program. You start it on a disk, type one-letter commands at its prompt, and it keeps your changes in memory. Nothing reaches the disk until you type `w` for write. If you notice a mistake before that, `q` quits and the disk stays untouched. This safety net is why `fdisk` is a good first tool.

You start it with the disk name, not a partition: `sudo fdisk /dev/sdb`. The commands you need are few:

| Key | What it does |
| --- | --- |
| `p` | print the table as it is now, including unsaved changes |
| `g` | create a new, empty GPT table |
| `o` | create a new, empty MBR (DOS) table |
| `n` | add a new partition |
| `d` | delete a partition |
| `t` | change a partition's type |
| `w` | write the table to disk and exit |
| `q` | quit without saving |

Creating a partition with `n` asks three questions: the partition number, the first sector, and the last sector. Press Enter at each to accept the default. The default number is the next free one, the default first sector is the first aligned spot, and the default last sector is the end of the disk, so three presses of Enter create one partition using all the free space. To make a smaller partition, type the size relative to the start in the last-sector question, for example `+20G` for 20 gigabytes. The `fdisk` manual recommends keeping these defaults, because they are calculated from the disk's own geometry so that partitions are properly aligned.

### parted: commands that apply at once

`parted` can also be used interactively, but it is most often run with the whole command on one line, which suits scripts and automation. Each command is applied to the disk as soon as it runs; there is no `w` and no `q` to rescue you. For that reason you check the device name before you press Enter. Adding `--script` (or `-s`) stops it asking questions, and it answers "no" to any warning, so a risky action is refused rather than carried out.

Two commands do the work. `mklabel gpt` writes a new GPT table, and `mkpart` creates a partition. On a GPT disk, the syntax is `mkpart <name> <start> <end>`, where the name is a label you choose, such as `data`. You may also add a filesystem type after the name, but treat it as a hint only: it sets a type flag in the table and **does not format anything**. People often assume that `mkpart data ext4 1MiB 100%` produced an ext4 filesystem. It did not; the partition is still empty.

For start and end, use MiB values and percentages so that the layout is aligned. Starting at `1MiB` leaves the first megabyte free for the table itself and puts the partition on a boundary that suits virtually every modern disk, and ending at `100%` means "to the end of the disk". This is the same alignment `fdisk` chooses by default.

### Telling the kernel about the change

When the tool finishes, the table on the disk is correct, but the kernel may still hold the old picture of the disk in memory. Both `fdisk` and `parted` normally ask the kernel to reread the table, and when the disk is not in use this works at once. If `lsblk` does not show the new partition, you can ask for it yourself. `partprobe` tells the kernel to re-read the partition tables, and `udevadm settle` waits until the system has finished creating the device files that result. You only reach for this when a partition is missing; usually it is unnecessary.

### Putting it together on app01

The plan from the ticket is one GPT partition covering the whole 50 GB disk. With `fdisk`, the steps are: start `fdisk /dev/sdb`, type `g` for the GPT table, `n` and three presses of Enter for the partition, `p` to read the table back and confirm that it shows one partition of 50G, then `w` to save. With `parted`, two commands do the same. In both cases you finish by listing the disk with `lsblk /dev/sdb` and checking that the partition `sdb1` is there, 50G in size, type `part`.

The last step also points to what you have not done. The partition has no filesystem, so it cannot hold files, and nothing mounts it. Those belong to module 20, and doing them without being asked would go beyond the ticket.

### In practice

- Partition with `fdisk`. Lines beginning with `#` are explanations, not input:

```bash
sudo fdisk /dev/sdb
# g      create a new empty GPT partition table
# n      new partition: press Enter for number, first sector and last sector
# p      print the table to check it
# w      write the table and exit
```

- Do the same with `parted`, which applies each command immediately:

```bash
sudo parted /dev/sdb --script mklabel gpt
sudo parted /dev/sdb --script mkpart data 1MiB 100%
sudo parted /dev/sdb print
```

- Ask the kernel to reread the table if the partition does not show, then check the result:

```bash
sudo partprobe /dev/sdb
lsblk /dev/sdb
```

### Common mistakes

- Running `fdisk` or `parted` on a disk that is in use, such as the system disk.
- Targeting the disk when you meant a partition, or the reverse, for example running a format command on `/dev/sdb` after partitioning `/dev/sdb1`.
- Typing `mklabel` on a disk that already holds data; it replaces the table.
- Pressing `w` in `fdisk` before checking the table with `p`.
- Assuming that `parted mkpart ... ext4` formatted the partition.

### Key ideas

- `fdisk` keeps changes in memory until `w`, and `q` abandons them, so it is forgiving.
- The keys `g` and `o` create GPT and MBR tables, `n` adds a partition, `d` deletes one and `p` prints the result.
- Pressing Enter to accept `fdisk`'s defaults makes one aligned partition using the whole disk; `+20G` gives a smaller one.
- `parted` applies each command immediately; `--script` stops it prompting.
- In `parted`, `mkpart` on GPT needs a name; the filesystem type is only a label and creates nothing.
- Start at `1MiB` and end at `100%` for an aligned partition covering the disk.
- `partprobe` asks the kernel to reread the table when a new partition does not appear.

### Key terms

- **fdisk**: an interactive partitioning tool that saves only when you press `w`.
- **parted**: a partitioning tool that applies commands immediately and can be scripted.
- **mklabel**: the `parted` command that creates a new partition table.
- **partprobe**: asks the kernel to reread a disk's partition table.
- **Alignment**: starting partitions at multiples of 1 MiB so they match the disk's block layout.

## Lesson 5: Adding a new disk to a server

Each earlier lesson taught one piece. In real work you need them as a routine you repeat, in the same order, every time a disk arrives. The routine below is what the project in this module asks you to follow. It turns the ticket from Dana Fisher into a finished, checked change in a handful of commands, and each step exists to stop one specific kind of accident.

### The routine and why each step is there

The sequence is: identify the disk, confirm it is empty, create a partition table, create the partition, check that the kernel sees it, and record what you did. You can recite this as a checklist, but it is more useful to know what each step protects against.

Identifying comes first because everything later writes to a device by name. Use more than the name: match the size, and the serial number if you have it, to the ticket or to the cloud console. On a server with a single new disk this can feel like overkill, but the day two disks arrive together you will be glad of the habit.

Confirming that the disk is empty protects someone else's data. The disk should have no partitions, no mount point, and `wipefs` should list no signatures. A "new" disk that has any of those is either a disk that was used before, possibly holding data somebody still wants, or the wrong disk. In both cases you stop and ask rather than carry on.

Creating the table and the partition are the actual change, and they are the only steps in the routine that write to the disk. Make the table GPT, as lesson 3 recommended, and use a single partition spanning the disk, as the ticket asks, unless it says something else. Then you ask the kernel to reread the table if needed, and verify. Keeping the writing steps few and the checking steps many is what makes the routine safe to repeat on a busy server.

### Verification is a step, not an afterthought

Many mistakes survive because the person who made them never looked at the result. After the last command, run `lsblk` on the disk and compare what you see with what the ticket requested. For app01 you expect `sdb` as a 50G `disk` with one child, `sdb1`, a 50G `part`. No filesystem is shown and no mount point, and that is correct for this stage. The ticket asked for a partition, nothing more.

That last point is worth stating plainly. Formatting the partition and mounting it are separate steps with their own risks and their own approval. If the request is only to partition, stop after verification, report what you did, and let the owner of the ticket ask for the next step. Doing extra work that no one requested is how an administrator ends up responsible for a decision, for example about which filesystem to use, that belonged to someone else.

### Cloud and virtual machines: getting the disk to appear

On physical servers a new disk appears when someone installs it. On a virtual machine or a cloud server you often have one more step before the routine starts: attaching the disk to the machine in the hypervisor or the provider's console. The kernel usually detects a hot-added disk by itself within seconds, and then `lsblk` shows it. If it does not, check in the console that the attachment succeeded before you do anything on the server; the problem is often there and not in Linux. Only when the console shows the disk as attached should you ask the kernel to look again, using a rescan of the storage controller, and run `lsblk` once more. A rescan is harmless to the disks already working, because it only asks the controller to report what is connected.

Naming deserves attention here, too. A cloud provider may show the disk to you as a name such as `sdc` in its console, while the guest operating system calls it `vdb`. Because of this mismatch, the size and the serial number, not the letter, are what you compare.

### Keeping a change record

When you finish, write down what you did. A short note in the ticket is enough: the disk's name, size and serial number, the commands you ran, and the final `lsblk` output. This record lets a colleague confirm the work and gives whoever formats the partition later the exact device name. If something looks wrong a month from now, it is the first place anyone will look. It also helps the next person who works on app01: when they format the partition, they can see which device you partitioned and confirm that it is still the same disk, instead of guessing from a name that may have moved.

### In practice

- A complete session for the new 50 GB disk, as one list of commands. The first three are read-only checks:

```bash
lsblk -d -o NAME,SIZE,SERIAL
lsblk /dev/sdb
sudo wipefs /dev/sdb
sudo parted /dev/sdb --script mklabel gpt
sudo parted /dev/sdb --script mkpart data 1MiB 100%
sudo partprobe /dev/sdb
lsblk /dev/sdb
```

- The expected final result:

```text
NAME   MAJ:MIN RM SIZE RO TYPE MOUNTPOINTS
sdb      8:16   0  50G  0 disk
└─sdb1   8:17   0  50G  0 part
```

- If a disk attached while the system was running does not appear in `lsblk`, confirm the attachment in the hypervisor or cloud console first, then trigger a rescan and run `lsblk` again.

### Common mistakes

- Partitioning the first disk that looks right without comparing size and serial number.
- Skipping `wipefs` or `lsblk` and overwriting an old table that held data.
- Doing the filesystem and mount steps in the same change without being asked.
- Forgetting to record the device name, size and commands in the ticket.

### Key ideas

- The routine is: identify, confirm empty, create the GPT table, create the partition, verify, record.
- Identify by size and serial number, not by name alone, because names can change and cloud consoles use their own labels.
- A disk with partitions, signatures or a mount point is not blank, and you stop and ask.
- Verification with `lsblk` should show the expected partition size and type `part`, with no filesystem yet.
- Partitioning, formatting and mounting are separate changes; do only what the ticket asks.
- A change record of device, commands and final output is part of the job.

### Key terms

- **Change record**: a written note of what was changed, when and how.
- **Blank disk**: a disk with no partition table, filesystems or signatures.
- **wipefs**: a tool that lists, and optionally erases, filesystem and partition signatures.
- **Rescan**: asking the system to look again for attached devices.
- **Verification**: checking the result with a command after the change.
