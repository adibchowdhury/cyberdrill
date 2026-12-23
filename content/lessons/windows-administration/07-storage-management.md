# Module 7: Storage Management

Almost every ticket about a full disk, a slow file server or a lost file ends up being a storage question. This module teaches you how Windows organizes storage and how to change it safely. You will follow one example throughout: a file server called HQ-FS01 whose data volume, D:, is 96 percent full while two new disks have just been attached. You will learn how to bring disks into use with Disk Management, how the two partition styles differ, how to grow and shrink volumes, how to do the same jobs with DiskPart and PowerShell, how RAID protects data and where it does not, and how Storage Spaces builds resilient storage in Windows itself.

## Lesson 1: Disk Management basics

Before a new disk can hold a single file, Windows has to be told how to use it. Until then the disk is just raw space that nothing can write to. This lesson teaches the layers that turn a disk into the drive letter you see in File Explorer, and it shows you the tool most administrators open first, Disk Management. By the end you should be able to explain the difference between a disk, a partition and a volume, read what Disk Management shows, and put a new disk into service.

### Disks, partitions and volumes

Three words describe three different layers, and mixing them up causes real confusion. A **disk** is the device itself: a physical hard drive or solid-state drive, or, on a virtual machine, a virtual disk file that behaves like one. A disk cannot be used as one lump, because Windows wants to divide it and keep a record of where each part is. That division is a **partition**, a continuous section of the disk with a start and an end. A partition on its own is still not usable. It becomes a **volume** once it is formatted with a **file system** such as NTFS, which is the structure that records file names, folders, permissions and where the data sits. A volume usually gets a drive letter, like D:, so people and programs can reach it.

Think of an empty warehouse. The disk is the building. A partition is a fenced area of the floor. Formatting is installing shelves and a catalogue so you can find things, and the volume is the finished storeroom with a label on the door.

### Reading Disk Management

Open Disk Management by running `diskmgmt.msc`, or by right-clicking the Start button and choosing Disk Management. The window has two panes. The top lists volumes with their layout, file system, status, capacity and free space. The bottom draws each disk as a horizontal bar made of segments: Disk 0, Disk 1 and so on, with the type and size at the left and a colored block for each partition. A black block marked **Unallocated** is space that belongs to no partition yet.

Each disk shows a state. **Online** means Windows can read and write it. **Offline** means Windows can see the disk but is not using it. Whether a newly attached disk arrives online or offline is decided by the **SAN policy**: with the `offlineAll` setting, every newly discovered disk except the startup disk stays offline, and `onlineAll` brings them online. **Not Initialized** means the disk has no partition table at all, so Windows does not know how it is divided. Each volume also shows a health status, such as Healthy, and anything else, for example Failed or Failed Redundancy, deserves attention.

### Putting a new disk into service

Return to HQ-FS01. A new disk has been attached and appears in Disk Management as Disk 2, 500 GB, Offline or Not Initialized, with the whole bar black. There are three steps.

First, bring it **online** by right-clicking the disk label on the left and choosing Online. Second, **initialize** it: right-click the label again, choose Initialize Disk and pick a partition style. The next lesson explains GPT and MBR; for a data disk, choose GPT. Initializing writes the partition table to the disk. Third, right-click the unallocated area and choose New Simple Volume. A wizard asks for the size, which defaults to all the space, a drive letter, and the file system. Choose NTFS, give the volume a label such as Data2, and tick Perform a quick format. When the wizard ends, the new drive appears in File Explorer.

A **quick format** writes the new file system structures but does not scan the whole disk for bad areas, which is why it finishes in seconds. A full format reads the entire disk and takes much longer; for a brand-new disk, quick is normal.

### The same work in PowerShell

Every step has a cmdlet, which is useful for scripts and for servers managed remotely. First find the raw disk, then initialize, partition and format it:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW'
Initialize-Disk -Number 2 -PartitionStyle GPT
New-Partition -DiskNumber 2 -UseMaximumSize -AssignDriveLetter
Format-Volume -DriveLetter E -FileSystem NTFS -NewFileSystemLabel Data2
```

The first command lists disks that have not been initialized, and their numbers. The second prepares Disk 2 with GPT. The third creates one partition using all the space and gives it the next free drive letter, and the fourth formats that partition. Use the disk number from the first command and the letter that the third command reports. Mistyping the number is the main risk, which is why you always look at the disk size before you act.

### Changing a drive letter

Drive letters are assigned when a volume is created, and you can change them by right-clicking the volume and choosing Change Drive Letter and Paths. Do this with caution. Programs, shortcuts, scripts and backup jobs often store a path such as `D:\Shares`, and when the letter changes they stop finding their data. If a volume needs a different name for people, change its label rather than its letter. Windows also lets you mount a volume into an empty folder, such as `C:\Mounts\Archive`, instead of giving it a letter at all. That is how servers with dozens of volumes avoid running out of letters, since there are only 26 and several are already taken.

### In practice

- A ticket says a newly attached disk does not appear in File Explorer. Open Disk Management first. If it is listed as Offline or Not Initialized, the disk is present and only needs the steps above.
- Before changing anything on a server, check the disk number, size and the volume names. Two disks of the same size are common, and the wrong one could hold live data.
- To read the state of every disk quickly, run `Get-Disk | Select-Object Number, FriendlyName, OperationalStatus, PartitionStyle, Size`.
- Use `Get-Volume` to see drive letters, labels, file systems, health and free space for every volume.

### Common mistakes

- Initializing or formatting the wrong disk. Confirm the disk number and size every time.
- Changing the drive letter of a volume that applications depend on.
- Forgetting that a new disk still needs a volume. An initialized disk with no partition is still unusable.

### Key ideas

- A disk is the device, a partition is a section of it and a volume is a formatted partition, usually with a drive letter.
- A new disk must be brought online, initialized and given a volume before it holds files.
- Disk Management shows disk state, volume health and unallocated space, and PowerShell can do every step.
- Check which disk you are acting on before you initialize or format.

### Key terms

- **Disk**: a physical or virtual storage device.
- **Partition**: a section of a disk.
- **Volume**: a formatted partition, usually with a drive letter.
- **File system**: the structure that records files and folders on a volume, such as NTFS.
- **Initialize**: write a partition table to a disk so it can be divided.
- **Unallocated**: disk space that belongs to no partition.

## Lesson 2: GPT vs MBR disks

When you initialized a disk in the last lesson you had to choose between two options, GPT and MBR, and it may not have been obvious why it mattered. It matters because the choice sets how large the disk can be, how many partitions it can have and whether the computer can start from it. By the end of this lesson you should be able to explain what a partition table is, compare the two styles, choose between them, and understand what is involved in changing a disk later.

### What a partition table does

A disk is a long run of numbered blocks called sectors. To use more than one partition, Windows needs a record that says "partition 1 starts at sector 2048 and is this long; partition 2 starts here". That record is the **partition table**, and the format of the record is the **partition style**. Both styles also store information the computer needs when it starts, but they do it differently. The partition table is small and critical: it is not part of any volume, so formatting a volume does not touch it, but damage to it makes the volumes it describes hard to find. That is why the way a style protects its table is one of the main differences between them.

### MBR: the original style

**MBR**, or master boot record, dates from the early 1980s. It keeps its partition table in the first sector of the disk. That tiny space holds just four entries, so an MBR disk can have **four primary partitions**. To get more, you make one of the four an **extended partition** and divide it into **logical drives**, which means three primary partitions plus an extended one that holds the rest.

MBR also stores sector numbers in 32 bits. With the usual 512-byte sectors, this limits a disk to about **2 TB**: if you attach a 4 TB disk and initialize it as MBR, Windows can use only 2 TB of it. And there is only one copy of the table. If that single sector is damaged, the disk may appear empty even though the data is still there.

### GPT: the modern style

**GPT**, the GUID partition table, is part of the UEFI standard, the modern replacement for the old BIOS firmware that starts a computer. It identifies each partition with a long unique number, and it uses 64-bit values, so it supports disks far larger than any that exist today. Windows allows up to **128 partitions** on a GPT disk and has no need for extended partitions. GPT also keeps a **backup copy** of the table at the end of the disk and checks its own entries with a checksum, so damage is detected and often repaired automatically. A small "protective MBR" at the start of the disk makes old tools see the whole disk as occupied rather than empty, so they do not overwrite it by mistake.

| | MBR | GPT |
| --- | --- | --- |
| Largest usable disk | about 2 TB | far beyond current disks |
| Partitions | 4 primary, or 3 plus extended | 128 in Windows |
| Copy of the table | one | primary and backup |
| Can the disk hold the operating system? | Yes, with BIOS firmware | Yes, only with UEFI firmware |
| Data disk on any computer | Yes | Yes |

### Choosing a style

Use GPT for any new disk unless something specific forces MBR. The one subtle point concerns the disk that holds Windows itself. A computer can start from a GPT disk only if it uses UEFI firmware, and it can start from an MBR disk only in the older BIOS mode. So the choice for a **boot disk** has to match the firmware. A GPT disk that only stores data works on every computer, with either kind of firmware. That is why a data disk such as HQ-FS01's new one should be GPT on any modern server, and why a new Windows 11 PC, which requires UEFI, uses GPT for its system disk.

You may still meet older machines, and virtual machines created in a legacy mode that use BIOS, so you check the firmware mode rather than assume it.

### Changing the style later

You cannot switch a disk between MBR and GPT by choosing a menu option in Disk Management unless the disk is empty. Disk Management's Convert to GPT Disk is greyed out until you have deleted every volume on the disk, which destroys the data. DiskPart's `convert gpt` has the same rule. So on a data disk the safe route is to move the data elsewhere, convert the empty disk and move it back.

For a system disk Microsoft provides a tool, **MBR2GPT**, which converts the partition table in place without deleting files. Before using it, you check that the disk is eligible:

```
mbr2gpt /validate /allowFullOS
```

The `/validate` option only tests whether conversion would work, and `/allowFullOS` allows the tool to run from inside the installed Windows rather than from the recovery environment. If the test passes, `mbr2gpt /convert /allowFullOS` does the conversion. Afterwards you must change the firmware from legacy BIOS to UEFI mode, or the computer will no longer start. Take a backup first, because the conversion edits the structures the computer uses to start.

### In practice

- You attach a 4 TB disk to a server and Disk Management shows it as 2 TB with the rest unallocated and unusable. It was initialized as MBR. If it is empty, delete its volumes, convert it to GPT and create the volume again. If it holds data, copy the data off first.
- To see the style of every disk, run `Get-Disk | Select-Object Number, FriendlyName, PartitionStyle, Size`. The PartitionStyle column reads GPT, MBR or RAW; RAW means the disk is uninitialized.
- To check which firmware mode a computer started in, run `msinfo32` and read BIOS Mode, which shows UEFI or Legacy.
- When rebuilding a server, choose GPT and UEFI from the start. Changing these later is more work than choosing correctly at install time.

### Common mistakes

- Initializing large disks as MBR out of habit and losing everything above 2 TB.
- Converting a system disk to GPT and leaving the firmware in BIOS mode, which leaves the computer unable to start.
- Expecting Convert to GPT to keep your files. In Disk Management it needs an empty disk.

### Key ideas

- The partition style is how a disk records its partitions.
- MBR is limited to about 2 TB and four primary partitions, and has a single copy of its table.
- GPT supports huge disks, 128 partitions in Windows, and a backup table, and is required to start from a disk in UEFI mode.
- Use GPT for new data disks. The boot disk's style must match the firmware.
- Converting a data disk needs it to be empty; MBR2GPT converts a system disk in place.

### Key terms

- **Partition table**: the record of how a disk is divided.
- **Partition style**: the format of that record, GPT or MBR.
- **MBR**: the master boot record, the older style with a 2 TB limit.
- **GPT**: the GUID partition table, the modern style used with UEFI.
- **UEFI**: the modern firmware that starts a computer, replacing BIOS.
- **MBR2GPT**: the Microsoft tool that converts a system disk from MBR to GPT.

## Lesson 3: Create, extend and shrink volumes

Storage needs rarely stay the same. HQ-FS01's D: drive is 96 percent full, and in a week it will be full, at which point users will not be able to save files. You can usually fix this while the server keeps running, by giving the volume more space. Sometimes you need the opposite, to take space from one volume and use it elsewhere. By the end of this lesson you should be able to extend and shrink a volume, explain why Windows sometimes refuses, and follow the usual sequence on a virtual machine.

### Where the space comes from

A volume can only grow into space that is available. That space is either unallocated space on the same disk or, in some setups, space from other disks. For the usual **basic disk** that you create with Disk Management, the rule is strict: to extend a volume, unallocated space must sit **directly after it, on the same disk**. A volume cannot jump over another partition to reach free space further along.

This is why a common request goes wrong. A user wants to enlarge C:, finds 100 GB of unallocated space on the same disk, and the Extend Volume option is greyed out. Looking at the disk bar, the recovery partition lies between C: and the free space, so the space is not adjacent. The space is real, but C: cannot reach it. Possible fixes are to move or delete the blocking partition, which needs care and a backup, or to use third-party tools that move partitions.

### Extending a volume

Take the case where D: is on Disk 1 and the disk has just been enlarged, so unallocated space follows D:. In Disk Management, right-click D: and choose Extend Volume. The wizard offers the available space; accept it or enter a smaller amount, and finish. The volume grows immediately, and the file system grows with it, with no restart and with users still working. Extending an NTFS volume is one of the safest operations you will perform.

In PowerShell, first ask how big the partition may become, then resize it:

```powershell
$max = (Get-PartitionSupportedSize -DriveLetter D).SizeMax
Resize-Partition -DriveLetter D -Size $max
```

`Get-PartitionSupportedSize` reports the smallest and largest size possible for the partition, based on the free space after it, and `SizeMax` is the largest. `Resize-Partition` then sets the new size.

### Shrinking a volume

Shrinking takes space from the **end** of a volume and turns it into unallocated space that you can use for a new partition. Right-click the volume and choose Shrink Volume. Windows first checks how much it can free and shows you "Size of available shrink space". It can be less than the free space you see in File Explorer, because Windows can only move files that are movable. **Unmovable** files, such as parts of the page file, the hibernation file or the file system's own records, sit wherever they were placed, and the shrink cannot go past the last of them. If you need more room, a common workaround is to temporarily disable the page file and hibernation, restart, shrink, and turn them on again.

Shrinking is the less common job, and it carries a little more risk than extending, because the file system has to rearrange data. Make sure a current backup exists first.

### Virtual machines: the usual order

Many servers today are virtual machines, and there the extra disk space comes from the hypervisor, the software that runs the virtual machines, rather than from a new physical disk. The sequence is always the same:

1. In the hypervisor, increase the size of the virtual disk.
2. In Windows, make it notice the change. In Disk Management choose Action, then Rescan Disks, or in PowerShell run `Update-HostStorageCache`.
3. The disk now shows unallocated space after the volume. Extend the volume into it.

Skipping the second step is a frequent reason the space seems missing: the hypervisor says the disk is bigger, but Windows is still holding the old size in memory until it rescans. The third step fails if something sits between the volume and the new space, as with the recovery partition above. If the virtual disk has snapshots or checkpoints, check how your hypervisor handles resizing them, since some products refuse to enlarge a disk that has them.

### Creating a new volume instead

When the free space is not adjacent, or when you want to keep different kinds of data apart, you can create a new volume in the space. HQ-FS01 might get a new volume E: formatted NTFS and labelled Data2, and the busiest shared folder could be moved to it. This avoids touching D: at all. The trade-off is that people and programs must be pointed at the new location, so it is a good fit when the original volume cannot be extended.

### In practice

- D: on HQ-FS01 is at 96 percent and the virtual disk has been grown by 200 GB. You rescan, confirm the unallocated space sits directly after D:, and extend. It takes a few seconds and nobody is disconnected.
- A ticket says "Extend Volume is greyed out for C:". Open Disk Management, look at the order of the blocks, and find what lies between the volume and the free space.
- Before shrinking, check with `Get-PartitionSupportedSize -DriveLetter D`; `SizeMin` tells you how small the volume can become.
- Use `Get-Volume` before and after, and put both outputs in the ticket as evidence.

### Common mistakes

- Trying to extend C: when the recovery partition sits right after it. The free space is not adjacent.
- Shrinking a volume without a current backup.
- Forgetting to rescan after growing a virtual disk.
- Expecting the shrink amount to match the free space shown in File Explorer.

### Key ideas

- A volume can be extended online if unallocated space sits directly after it on the same basic disk.
- Shrinking frees space from the end of a volume and stops at the last unmovable file.
- On virtual machines: grow the virtual disk, rescan, then extend.
- If the space is not adjacent, create a new volume instead, or deal with the blocking partition with a backup.

### Key terms

- **Extend**: add unallocated space to an existing volume.
- **Shrink**: release space from the end of a volume.
- **Adjacent space**: unallocated space directly after the volume.
- **Rescan**: ask Windows to look again for changes to disks.
- **Basic disk**: the standard disk type that uses simple partitions.
- **Hypervisor**: the software that runs virtual machines.

## Lesson 4: Manage disks with DiskPart

The graphical tools are comfortable, but they are not always there. In the recovery environment, during Windows setup, on a Server Core installation, or when you want to repeat the same job on twenty machines, you need a command-line tool. DiskPart has been the standard one for decades, and many instructions you will read online use it. By the end of this lesson you should be able to explain how DiskPart works, run its common commands, prepare a new disk with it, and use it without damaging the wrong disk.

### How DiskPart works: select, then act

DiskPart runs as its own small program with its own prompt. Start it from an **elevated** Command Prompt or PowerShell window by typing `diskpart`; the prompt changes to `DISKPART>`. Its commands are short and follow one pattern: you **select** an object, and every following command acts on the selected object. The object that is currently chosen is called the **focus**.

You first list what exists, then choose one:

```
list disk
select disk 1
list partition
select partition 1
list volume
select volume 3
```

`list disk` prints a table with numbers, status, size and free space. An asterisk next to a disk in this list shows which one has focus. When you select a disk, then `list partition` shows that disk's partitions, and selecting a partition lets you act on it. Because of this model, DiskPart does exactly what you say but only to what you selected, and the most dangerous mistakes come from selecting the wrong thing.

### Preparing a new disk

Here is the same job from lesson 1, done in DiskPart, for a new disk that appears as Disk 1:

```
list disk
select disk 1
clean
convert gpt
create partition primary
format fs=ntfs quick label=Data
assign letter=E
```

Read it line by line. `list disk` shows the disks so you can confirm the size. `select disk 1` gives that disk the focus. `clean` removes all partition and signature information from the disk. On a brand-new disk it does nothing harmful, but on a disk with data it makes the data effectively disappear. `convert gpt` sets the GPT style, which needs an empty disk. `create partition primary` makes one partition using all free space. `format fs=ntfs quick label=Data` formats it with NTFS, using a quick format and the label Data. `assign letter=E` gives it a drive letter. Write down the disk number and its size before you start, and compare them against the output of `list disk` until you are certain.

### Other commands you will use

Beyond the preparation sequence, a handful of commands cover most real situations. Each one still acts on whatever has the focus, so the habit of selecting first and checking the selection applies to all of them.

| Command | What it does |
| --- | --- |
| `detail disk` | Shows the properties of the selected disk, including its volumes |
| `online disk` | Brings the selected disk online |
| `attributes disk clear readonly` | Removes a read-only flag that stops writes to a disk |
| `extend` | Extends the selected volume into adjacent unallocated space |
| `shrink desired=10240` | Shrinks the selected volume by about 10,240 MB |
| `remove letter=E` | Removes a drive letter |
| `exit` | Leaves DiskPart |

Of these, `detail disk` is the one to run most often, because it tells you what is on the disk you have selected before you change it: its volumes, its status and whether it is read-only. If the detail does not match what you expect, stop and re-select. Commands such as `extend` and `shrink` work only on a volume, so you must have run `select volume` first, and `extend` can use only free space that sits directly after the volume, the same rule as in lesson 3.

### Scripts and the missing undo

DiskPart can read its commands from a text file, which is how people prepare many machines the same way:

```
diskpart /s C:\Tools\newdisk.txt
```

The commands in the file run in order. Note that DiskPart sizes such as `shrink desired=` are given in megabytes, unlike the gigabytes or terabytes you read in File Explorer, so convert carefully when you type a size. If one fails, DiskPart reports the error and normally stops. A script has no questions or confirmation, so a wrong disk number in the file wipes the wrong disk. This is also a good reason to keep one script per job, with the disk number as the first line, so that the line you must check is easy to find. Test a script on a lab machine, and consider starting it with `list disk` so the output records which disks were present. The disk numbers are not fixed either: after a reboot or a change of cabling, the disk that was Disk 1 yesterday can be Disk 2 today. Never reuse an old script on a machine without checking the numbers again.

Unlike Disk Management, DiskPart does not ask "are you sure?" and does not offer an undo. A command takes effect the moment you press Enter. This is why professionals treat `clean` with real respect, and why they recheck the focus with `list disk` or `detail disk` just before any command that destroys data.

### When to use DiskPart and when not to

DiskPart is the right choice when the graphical tools are not available, for scripts and for tasks the GUI cannot do, such as clearing a disk's read-only attribute. In normal day-to-day work on a running Windows server, PowerShell's storage cmdlets such as `Get-Disk`, `New-Partition` and `Resize-Partition` are usually preferable, because they work on named objects, return proper objects for scripts and give clearer errors. Learn both: DiskPart appears in setup instructions and recovery guides, and the cmdlets are what you will write into your own scripts. A useful habit is to read the DiskPart commands in a guide, understand the object each one targets, and then decide whether a cmdlet would be safer for the same job on a running server.

### In practice

- A new server will not accept the Windows installation because the disk has an old partition layout. At the setup screen press Shift+F10 to open a command prompt, run `diskpart`, `list disk`, `select disk 0` and `clean`, then restart setup. Be certain it is the right disk.
- A disk shows as read-only and writes fail. Run `select disk 2`, then `attributes disk clear readonly`.
- Document a change by saving the DiskPart session text, including the `list disk` output from before and after, in the ticket.
- Always run `list disk` and check sizes before `select disk`.

### Common mistakes

- Running `clean` on the wrong disk. Check the selection every time.
- Forgetting `quick` on format, which can take hours on a large disk.
- Running DiskPart without elevation, which produces access errors.
- Leaving a script in a shared folder where someone could run it on the wrong machine.

### Key ideas

- DiskPart is a command-line disk tool in which you select an object and then act on it.
- Useful commands include `list disk`, `select disk`, `clean`, `convert gpt`, `create partition primary`, `format`, `assign letter` and `extend`.
- Commands act at once with no undo, so confirm the selection first.
- `diskpart /s` runs a script. Use DiskPart in recovery and setup, and PowerShell cmdlets for everyday work.

### Key terms

- **DiskPart**: the command-line disk management tool.
- **Focus**: the disk, partition or volume that commands currently act on.
- **clean**: the command that erases a disk's partition information.
- **Elevated**: running with administrator rights.
- **Script**: a text file of commands run in order.
- **Recovery environment**: the minimal Windows used to repair a computer that cannot start normally.

## Lesson 5: RAID levels and trade-offs

Disks fail. They have moving parts or limited write cycles, and sooner or later one stops working. If the only copy of a file server's data is on one disk, the server and its users stop with it, until someone restores a backup. **RAID** exists to reduce that risk by combining several disks so the loss of one does not stop the system. By the end of this lesson you should be able to describe the main RAID levels, compare what each costs in space and speed, choose one for a given workload, and explain why RAID is not a backup.

### The idea behind RAID

RAID stands for redundant array of independent disks. It presents several disks to the computer as a single drive. The array uses two basic techniques. **Striping** splits data into chunks and spreads them across disks, so several disks work at once and the array is faster. **Mirroring** writes identical copies on two disks, so one copy survives if the other disk dies. A third idea, **parity**, stores extra calculated information that lets the array rebuild a lost chunk from the others. Each RAID level is a particular mix of these.

### The common levels

**RAID 0** only stripes. It is fast and uses all of the capacity, but there is no protection: if either disk fails, the data on both is lost. It is suitable only for data you can easily recreate, such as a scratch area.

**RAID 1** mirrors two disks. Every write goes to both, so the array continues if one fails. It costs half the raw capacity: two 1 TB disks give 1 TB. It is simple, which makes it a common choice for operating system disks.

**RAID 5** stripes data across three or more disks and adds parity spread over all of them. It tolerates one failed disk, and it gives up one disk's worth of space: four 1 TB disks give 3 TB. Reads are fast. Writes are slower, because the array has to update the parity too. When a disk fails, the array rebuilds the lost data onto a replacement by reading every remaining disk, which can take many hours on large disks, and during that time a second failure would lose everything.

**RAID 6** is like RAID 5 with two parity blocks, so it survives two failed disks. It needs at least four disks and gives up two disks' worth of capacity. It is a safer choice for large disks, where long rebuilds make a second failure more likely.

**RAID 10**, also written 1+0, mirrors pairs of disks and then stripes across the pairs. It needs at least four disks and gives half the raw capacity, but it is fast for reads and writes and rebuilds quickly because it only copies from the partner disk. It is common for busy databases.

| Level | Minimum disks | Usable capacity | Failures survived | Typical use |
| --- | --- | --- | --- | --- |
| RAID 0 | 2 | all | none | scratch data |
| RAID 1 | 2 | half | one | operating system disks |
| RAID 5 | 3 | all but one disk | one | file shares, mostly reads |
| RAID 6 | 4 | all but two disks | two | large file shares |
| RAID 10 | 4 | half | one per mirrored pair | databases, busy servers |

### Hardware and software RAID

A **hardware RAID** controller is a card or chip that manages the array and presents it to Windows as one disk. It often has its own cache and a battery. **Software RAID** is done by the operating system. Windows Server does it with Storage Spaces, which the next lesson covers. Both work; the important thing is to know which you have, because the tools to check and repair them differ. With a hardware controller you check the array in the controller's own utility, or the vendor's management software, and Windows may only see one healthy disk until something fails. With software RAID you check it from Windows. Hardware RAID can be faster for parity levels because it does the calculation on its own chip, while software RAID costs nothing extra and does not tie the data to one brand of card.

### When a disk fails

A degraded array, one that has lost a disk, still works but has lost its protection. That is the moment to act. Replace the failed disk quickly, and where the controller supports it, keep a **hot spare**, an unused disk that the array starts to rebuild onto automatically. During the rebuild, performance drops and a second failure is dangerous, so check that your backups are good before the rebuild begins. Disks bought together and used the same way tend to wear out at similar times, which is one reason a second failure during a rebuild is more common than people expect, and another reason to treat the first failure as urgent.

### RAID is not a backup

This is the most important point of the lesson. RAID protects against one thing: a disk dying. It does not protect against deleting a file by mistake, a virus encrypting your shares, a power surge damaging the whole server, a fire or a bad software update. In each of these, every disk in the array receives the same change at the same moment, because RAID faithfully copies it. A backup is a separate copy, kept elsewhere and from an earlier time, which you can restore from. A sensible design uses both: RAID so a disk failure does not stop work, and backups so a disaster does not destroy it.

### In practice

- Choose by need. Operating system disks often use RAID 1. A file server holding documents may use RAID 6 or RAID 5. A busy database uses RAID 10 for its write performance.
- Your monitoring says "disk 3 failed, array degraded". Replace the disk, watch the rebuild progress, and confirm the status returns to healthy. If the server has no hot spare, note that it is unprotected until then.
- When sizing, calculate usable space. Six 4 TB disks in RAID 6 give four disks of space, 16 TB, not 24 TB.
- Ask what the recovery plan is if the array is lost. If the answer is "restore from backup", test that restore.

### Common mistakes

- Treating RAID as a backup. A deleted or encrypted file is deleted or encrypted on every disk at once.
- Using RAID 0 for anything important.
- Waiting after a disk failure. The array is unprotected until the rebuild ends.
- Building RAID 5 from very large disks without thinking about how long the rebuild will take.

### Key ideas

- RAID combines disks for speed, protection or both, using striping, mirroring and parity.
- RAID 0 has no protection, RAID 1 mirrors, RAID 5 survives one failure, RAID 6 survives two, and RAID 10 mirrors and stripes.
- Each level trades capacity, performance and resilience.
- A failed disk leaves the array unprotected until rebuilt, so replace it promptly.
- RAID keeps the system running through a disk failure; it is not a backup.

### Key terms

- **RAID**: a way of combining several disks into one logical drive.
- **Striping**: spreading data across disks for speed.
- **Mirroring**: keeping identical copies on two disks.
- **Parity**: calculated data used to rebuild a failed disk.
- **Degraded array**: an array that has lost a disk and no longer has full protection.
- **Hot spare**: a standby disk that replaces a failed one automatically.

## Lesson 6: Storage Spaces

HQ-FS01 has two new disks and a requirement: the new storage must survive a disk failure. A hardware RAID card would do it, but this server does not have one, and buying one for a single job is not always sensible. Windows has a feature for exactly this case, called Storage Spaces. By the end of this lesson you should be able to explain what a pool and a virtual disk are, choose between simple, mirror and parity layouts, build a mirrored space with PowerShell or Server Manager, and check its health.

### Pools and spaces

Storage Spaces works in two layers. First you collect physical disks into a **storage pool**. The pool is just a bucket of capacity. Then you carve **virtual disks**, also called **spaces**, out of the pool. A virtual disk appears to Windows as an ordinary disk: you initialize it, create a volume and format it, as in lesson 1. The difference is that it is spread over the pool's physical disks according to a layout you chose, and the layout is what gives protection.

The advantage over a fixed RAID set is flexibility. You can add more physical disks to a pool later to grow it, you can create several virtual disks with different layouts from one pool, and you can use ordinary disks of different sizes and types without a special controller.

### Choosing a resiliency type

When you create a virtual disk you choose its **resiliency**, which is how it protects data. There are three types:

| Type | How it works | Disks needed | Survives |
| --- | --- | --- | --- |
| Simple | Stripes data, no copies | 1 | nothing: one disk failing loses data |
| Mirror, two-way | Keeps two copies | 2 | one disk failure |
| Mirror, three-way | Keeps three copies | 5 | two disk failures |
| Parity | Stripes with parity | 3 | one disk failure |

A simple space is like RAID 0 and is for temporary data. A mirror is like RAID 1 and 10, giving fast reads and writes at the cost of space: a two-way mirror uses half the raw capacity. A parity space is like RAID 5, making better use of space but with slower writes, so it suits data that is mostly read, such as archives.

The picture shows a two-way mirror: each piece of data is written to two disks, so if one disk fails the other still holds a full copy and the space stays readable. Follow a write from the top down to the two disks.

{{visual:storage-spaces-mirror}}

### Thin and fixed provisioning

A virtual disk is also given a provisioning type. With **fixed** provisioning, the full size is taken from the pool when the virtual disk is created. With **thin** provisioning, the virtual disk can be declared larger than the physical space available, and real capacity is taken from the pool only as data is written. Thin provisioning is flexible, and lets you promise users a large volume now and buy disks later. The risk is **overcommitting**: if you promise 10 TB from a 4 TB pool and the data really grows past 4 TB, the pool runs out and writes fail. Watch the pool's remaining capacity, not just the size of the virtual disk.

### Building a mirrored space

On HQ-FS01, open Server Manager, go to File and Storage Services, then Storage Pools. The two new disks appear in the Primordial pool, the holder of disks that are not in any real pool yet. Create a new pool from them, then create a virtual disk, choose Mirror, give it a size, and let the wizard create the volume. The same work in PowerShell:

```powershell
$disks = Get-PhysicalDisk -CanPool $true
New-StoragePool -FriendlyName "HQPool" -StorageSubSystemFriendlyName "Windows Storage*" -PhysicalDisks $disks
New-VirtualDisk -StoragePoolFriendlyName "HQPool" -FriendlyName "Data2" -ResiliencySettingName Mirror -UseMaximumSize
```

`Get-PhysicalDisk -CanPool $true` lists disks that are not yet in a pool and have no data on them. `New-StoragePool` builds the pool from them, and the subsystem name identifies Windows' own storage service. `New-VirtualDisk` creates the space with the Mirror setting, using all available capacity. After this the new virtual disk appears as a disk that you initialize as GPT, partition and format as NTFS, like any other. A pool is meant for whole disks that nothing else is using, so disks that hold existing data cannot be pooled without clearing them first.

### Checking health

A resilient space is only useful if you notice when it is no longer resilient. These commands show the state of each layer:

```powershell
Get-StoragePool
Get-VirtualDisk
Get-PhysicalDisk | Select-Object FriendlyName, HealthStatus, OperationalStatus
```

A `HealthStatus` of Healthy is what you want. **Warning** on a physical disk means it is failing or reporting errors, and **Unhealthy** means it has failed. A virtual disk reporting `Degraded` has lost redundancy. In that case add a replacement disk to the pool, remove the failed one with `Remove-PhysicalDisk`, and run `Repair-VirtualDisk` to rebuild the data onto the new disk. `Get-StorageJob` shows how far the repair has got.

### Storage Spaces Direct

Storage Spaces Direct is a related feature that pools the local disks of several servers in a cluster, so that storage keeps working when a whole server goes down. It is included in the Datacenter edition of Windows Server, not Standard, and is an advanced topic that this path returns to when it covers failover clustering. It matters here only so that you recognize the name: a single server like HQ-FS01 uses ordinary Storage Spaces, and Storage Spaces Direct needs several servers, fast networking between them and the Datacenter license, so it is not a replacement for the mirror you have just built.

### In practice

- HQ-FS01 needs to survive a disk failure. You pool the two new disks, create a two-way mirrored virtual disk, initialize it as GPT, create volume E: as NTFS with the label Data2 and move a busy shared folder onto it.
- Monitoring shows a Warning for one physical disk. Check `Get-PhysicalDisk`, order a replacement, and do not wait for it to fail completely.
- When planning, count disks for the resiliency you want: a three-way mirror needs five.

### Common mistakes

- Overcommitting thin-provisioned spaces and running the pool out of real capacity.
- Ignoring a Warning health status on a physical disk.
- Assuming a mirrored space is a backup. Like RAID, it does not protect against deletion or malware.
- Trying to pool a disk that still has volumes on it.

### Key ideas

- Storage Spaces groups physical disks into a pool and creates virtual disks from it with a chosen resiliency.
- Simple has no protection, mirror keeps copies, and parity uses parity at the cost of slower writes.
- Thin provisioning allocates space as data is written, so watch the pool for running out of capacity.
- Check health with `Get-StoragePool`, `Get-VirtualDisk` and `Get-PhysicalDisk`, and repair a degraded space by replacing the disk.
- A virtual disk is initialized, partitioned and formatted like any other.

### Key terms

- **Storage pool**: a group of physical disks managed together.
- **Virtual disk (space)**: storage carved from a pool with a chosen resiliency.
- **Resiliency**: how a space protects data: simple, mirror or parity.
- **Thin provisioning**: taking real capacity from the pool only as data is written.
- **Overcommitting**: promising more capacity than the pool physically has.
- **Storage Spaces Direct**: a feature that pools the disks of servers in a cluster, in the Datacenter edition.
