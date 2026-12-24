# Module 22: Software RAID and Swap

Disks fail. RAID keeps a server running when one does, and swap gives the kernel somewhere to put memory it cannot keep in RAM. This module covers the common RAID levels and their trade-offs, building and watching arrays with `mdadm`, replacing a failed disk, and creating and tuning swap space.

## Lesson 1: RAID levels and trade-offs

Every disk will eventually fail. On a laptop that is an inconvenience, but on a server that hosts a company's files or database, a dead disk can mean an outage and lost work. RAID (Redundant Array of Independent Disks) is the answer: it combines several disks into one device, so that the loss of a disk does not stop the server, or so that reading and writing is faster, or both. By the end of this lesson you should be able to explain how each common RAID level stores data, calculate how much usable space an array gives, and choose a level for a given job.

### Two ideas behind every level

Almost every RAID level is built from two techniques. **Striping** splits data into chunks and spreads them across several disks, so that reads and writes use all the disks at once. This makes the array faster, but striping alone gives no protection, because every file now depends on every disk. **Mirroring** writes the same data to more than one disk, so that each disk is a complete copy. If one disk dies, the others still hold everything.

A third technique, **parity**, sits between the two. Parity is a calculated value stored alongside the data. Think of three numbers, 4, 7 and 9, and a fourth number that is their sum, 20. If you lose any one of the four, you can work it out from the other three. RAID 5 and RAID 6 do the same with blocks of data: they store parity blocks so that a lost disk's contents can be recalculated from the survivors, at the cost of some capacity.

### The common levels

Suppose we have disks of 2 TB each. This table follows the same disks through each level.

| Level | How it works | Minimum disks | Failures survived | Usable space with four 2 TB disks |
| --- | --- | --- | --- | --- |
| RAID 0 | Striping only | 2 | None | 8 TB |
| RAID 1 | Mirroring | 2 | All but one disk | 2 TB (a four-way mirror) |
| RAID 5 | Striping with one parity block per stripe | 3 | One | 6 TB |
| RAID 6 | Striping with two parity blocks | 4 | Two | 4 TB |
| RAID 10 | A stripe of mirrored pairs | 4 | At least one, more if they are in different pairs | 4 TB |

**RAID 0** is fast and gives all the capacity, but one failed disk destroys the whole array, and having more disks makes failure more likely, not less. Use it only for data that can be recreated, such as scratch space.

**RAID 1** is the simplest protection. Two identical disks hold the same data, and the usable space is that of one disk. It suits the operating system disks of a server, and any small volume that must survive a failure.

**RAID 5** spreads the parity across all the disks, so there is no single parity disk to wear out. It gives the capacity of all disks except one. The weakness appears when a disk fails. To rebuild onto a replacement, the array must read every block of every surviving disk. With large disks this takes many hours and puts the survivors under heavy load, which is when a second disk is most likely to fail. A second failure during a RAID 5 rebuild loses the array.

**RAID 6** keeps two parity blocks, so it survives two failed disks. It gives up the capacity of two disks and is slightly slower to write, but for large disks that safety margin is usually worth it.

**RAID 10** (also written 1+0) mirrors pairs of disks and then stripes across the pairs. It is fast for both reading and writing, and rebuilding is easy because only one mirror partner needs to be copied. It is a common choice for databases. It costs half the raw capacity.

### Software and hardware RAID

On Linux, **software RAID** is done by the kernel's `md` (multiple device) driver and managed with a tool called `mdadm`. The array appears as a block device such as `/dev/md0`, which you format and mount like any disk. **Hardware RAID** is done by a controller card with its own processor, and the server sees one logical disk. Software RAID needs no special hardware, is portable between servers, and is what this module uses. The trade-off is that the server's own processor does the parity calculations and the work of copying, which modern processors handle easily for most jobs. Hardware controllers can add a battery-backed cache that speeds up writes, but when the card fails you often need an identical card to read the disks again, which is a risk software RAID does not have.

### Degraded arrays

When an array with redundancy loses a disk, it keeps working. It is then **degraded**: the data is intact, but the protection is gone until the failed disk is replaced and the array **resyncs**, which means copying or recalculating data onto the new member. A degraded array is an emergency, even though nothing appears broken, because the next failure may lose everything. For a mirror of two disks the margin is nothing at all: if the surviving disk fails before the replacement is rebuilt, the data is gone. This is why the time between a failure and a finished rebuild is the period that matters most, and why later lessons spend so long on noticing failures quickly.

### RAID is not a backup

RAID protects against one thing: a disk failing. It does not protect against a deleted file, a damaged database, ransomware or a fire, because every change is written to all the disks at once. A mirror copies a mistake faithfully. You still need backups, which come later in the path. A useful way to think about it is that RAID protects availability, meaning the server keeps running, while a backup protects history, meaning you can go back to yesterday. A database administrator who drops the wrong table on a RAID 10 array has lost the table on all four disks within a second, and only a backup can bring it back. The same reasoning covers a fire or a theft: both take every disk in the building at once.

### In practice

You are asked to plan storage for a small file server with four 4 TB disks. The business wants no outage if a disk fails and does not want to lose more than a quarter of the raw capacity. RAID 5 gives 12 TB and survives one failure, and RAID 10 gives 8 TB and is faster for writes. Because the disks are large, a RAID 5 rebuild would take many hours, so you choose RAID 6 for the file shares if the 8 TB it gives is enough, or RAID 5 only with tested backups. Once an array exists, check what the kernel sees:

```bash
cat /proc/mdstat
lsblk
```

`/proc/mdstat` lists every md array, its level and its members. `lsblk` shows the arrays beneath the disks that make them up.

### Common mistakes

- Treating RAID as a backup.
- Using RAID 0 for data that matters.
- Building an array from partitions on the same physical disk, which gives no protection.
- Ignoring a degraded array because the server still works.

### Key ideas

- Striping gives speed, mirroring gives protection, and parity gives protection at lower cost than mirroring.
- RAID 1 mirrors, RAID 5 survives one failure, RAID 6 survives two, RAID 10 mirrors then stripes, and RAID 0 has no protection.
- A degraded array still works but has no redundancy until it is repaired.
- Large disks make RAID 5 rebuilds long and risky, so RAID 6 or RAID 10 are common choices.
- RAID is not a backup.

### Key terms

- **RAID**: combining disks into one device for speed, redundancy or both.
- **Striping**: splitting data across disks in chunks.
- **Mirroring**: writing identical data to more than one disk.
- **Parity**: extra data used to rebuild a lost disk's contents.
- **Degraded**: an array running with a failed or missing member.

## Lesson 2: Building arrays with mdadm

Knowing what RAID 1 is does not put one on your server. On Linux you create arrays with `mdadm`, the standard tool for the kernel's `md` driver. In this lesson you will build a two-disk mirror, put a filesystem on it, and record it so that it comes back after a reboot. We will follow one example: two empty disks, `/dev/sdb` and `/dev/sdc`, each with one partition used for RAID, which become `/dev/md0` and are mounted at `/srv/data`.

### What mdadm creates

When you create an array, `mdadm` writes a small block of metadata called a **superblock** onto every member, meaning each disk or partition in the array. The superblock records the array's UUID, its level and the role of that member. Because the description travels with the disks, you can move them to another server and assemble the same array, and the system can find its arrays after a reboot with `mdadm --assemble --scan`.

Install the tool first: `sudo apt install mdadm` on Debian and Ubuntu, or `sudo dnf install mdadm` on Red Hat family systems. The installer may ask how to send mail alerts, which you can answer later in the configuration file.

### Creating the array

```bash
sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb1 /dev/sdc1
```

The command names the new device, the RAID level and the number of members, then lists the members. The short forms are `-C`, `-l` and `-n`. `mdadm` may warn that the members look like they contain a filesystem and ask you to continue. Read that warning, because `--create` overwrites the superblocks on whatever you name, and creating over disks that hold an array or data can destroy it. Check with `lsblk -f` and `sudo mdadm --examine /dev/sdb1` first. If `--examine` reports that no md superblock was detected, the member holds no array.

The array is usable at once, but the kernel starts an initial **resync**, making both halves identical, which you can watch in `/proc/mdstat`. It runs in the background, and the array is slower until it finishes.

### Filesystem, mount and configuration

Before building anything, decide what each member will be. Using partitions of type "Linux RAID" rather than whole disks is common, because it leaves room to give the replacement disk the same layout and stops other tools mistaking an unpartitioned disk for a blank one. Whole disks also work, so follow your team's convention and write it down. The array's size is that of the smallest member, so mixing a 2 TB and a 4 TB partition in a mirror wastes the extra 2 TB.

The array is now a plain block device. Create the filesystem on `/dev/md0`, never on the member disks:

```bash
sudo mkfs.ext4 /dev/md0
sudo mkdir -p /srv/data
sudo mount /dev/md0 /srv/data
```

To have the array assembled at boot, record it in the mdadm configuration file. On Debian and Ubuntu that is `/etc/mdadm/mdadm.conf`, and on Red Hat family systems `/etc/mdadm.conf`. Let `mdadm` write the line for you:

```bash
sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf
sudo update-initramfs -u
```

`--detail --scan` prints an `ARRAY` line naming the device and its UUID. The second command rebuilds the early boot image, the **initramfs**, so the array is known before the root filesystem is mounted. That command is for Debian and Ubuntu; on Red Hat family systems the equivalent is `sudo dracut --force`. Modern systems often find arrays from the superblocks even without the file, but recording them is good practice, because without it an array can come up named `/dev/md127`.

That is also why `/etc/fstab` should refer to the filesystem by UUID, as you learned in module 20, not by `/dev/md0`. Run `sudo blkid /dev/md0` and use the UUID it prints.

### Other levels and inspecting

Other levels differ only in the options. A RAID 5 array from three disks is:

```bash
sudo mdadm --create /dev/md1 --level=5 --raid-devices=3 /dev/sdd1 /dev/sde1 /dev/sdf1
```

To inspect an array or one member:

```bash
sudo mdadm --detail /dev/md0
sudo mdadm --examine /dev/sdb1
```

Both commands only read, so they are safe to run at any time. `--detail` describes the whole array: its level, state, size and each member's role. `--examine` reads the superblock of one member, which is how you identify a disk that came from an older array. To retire a member's old identity before reusing it, stop the array with `mdadm --stop /dev/md0` and then run `mdadm --zero-superblock` on the member. Only do this when you are certain the disk is no longer needed by any array, since it erases the description that lets the disk be recognised as a member.

The chunk size is one option you may meet. It is the size of the piece written to one disk before moving to the next in a striped level, and `--chunk=` sets it. The default suits most work, and changing it makes sense only when an application has a known pattern of large or small writes.

### In practice

A colleague has installed two new disks and wants a mirror for shared files. You confirm they are empty, create the array, format it and mount it. If the two disks are not exactly the same size, you note which is smaller, because a replacement must be at least as large as the smaller one. `cat /proc/mdstat` shows `[2/2] [UU]` and a progress bar while it syncs. Before finishing you save the array to `mdadm.conf`, rebuild the initramfs, and add a UUID-based line to `/etc/fstab`. Then you reboot once, and `findmnt /srv/data` confirms the mount came back on its own.

### Common mistakes

- Running `--create` on disks that already hold an array or data. It overwrites the superblocks. Check with `lsblk` and `mdadm --examine` first.
- Putting the filesystem on a member disk instead of on `/dev/md0`.
- Forgetting to save the configuration and update the initramfs, then finding the array under a different name after a reboot.
- Mounting by `/dev/md0` in `/etc/fstab` instead of by UUID.

### Key ideas

- `mdadm --create` builds an array from a level and a list of members; the array is usable immediately while it syncs.
- Each member holds a superblock that describes the array, so arrays can be found again.
- Put the filesystem on `/dev/md0`, not on the members.
- Save the array in `mdadm.conf`, update the initramfs, and mount by UUID.
- Check disks with `--examine` before creating anything.

### Key terms

- **md**: the Linux kernel driver for software RAID.
- **mdadm**: the tool that creates and manages md arrays.
- **Superblock**: metadata on each member describing the array.
- **Member**: a disk or partition that belongs to an array.
- **Resync**: copying or recalculating data so the members agree.

## Lesson 3: Monitoring and replacing a failed disk

A RAID array protects your data only if somebody notices when a disk fails and replaces it before a second one goes. The array keeps serving files while degraded, so nothing looks wrong to users, and that is exactly why failures are missed. In this lesson you will learn how to see an array's health, how to replace a failed member step by step, and how to arrange for the system to warn you. We continue with the mirror `/dev/md0` made of `/dev/sdb1` and `/dev/sdc1`, in which `/dev/sdc` fails.

### Seeing that something is wrong

The kernel's live view of every array is `/proc/mdstat`:

```bash
cat /proc/mdstat
```

For a healthy mirror it shows `[2/2] [UU]`: two members expected, two working. After a failure it shows `[2/1] [U_]`, one member missing, and the failed disk is marked `(F)`. `mdadm --detail` gives the same facts in words, including the array's state (`clean`, `degraded` or `recovering`) and each member's role:

```bash
sudo mdadm --detail /dev/md0
```

The kernel log explains why. Search it for the array and for errors from the disk:

```bash
sudo journalctl -k | grep -E 'md0|sdc|I/O error'
```

Watch the diagram to follow what happens to the mirror: one half fails, the array carries on degraded, and a replacement is rebuilt from the surviving half.

{{visual:raid-mirror-rebuild}}

### The replacement procedure

The sequence is always the same: mark the member failed (if the kernel has not already), remove it, replace the disk, give the new disk the same layout, add it, and watch the rebuild.

1. `sudo mdadm /dev/md0 --fail /dev/sdc1` tells the array to stop using the member. If the kernel has already marked it failed, this does nothing harmful.
2. `sudo mdadm /dev/md0 --remove /dev/sdc1` takes it out of the array.
3. Physically replace the disk. Before you pull anything, confirm you have the right one by its serial number, using `lsblk -o NAME,SERIAL`. Pulling the wrong disk from a degraded mirror takes the array offline.
4. Copy the partition layout from the healthy disk so the new partition is the right size. For GPT disks, `sudo sgdisk -R /dev/sdc /dev/sdb` replicates the table of `sdb` onto `sdc`. Note the order: the target follows `-R`. Then `sudo sgdisk -G /dev/sdc` gives the copy new unique identifiers so the two disks do not clash.
5. `sudo mdadm /dev/md0 --add /dev/sdc1` adds the new member, and the rebuild starts by itself.

A short note on timing: the rebuild speed is limited by the kernel so that normal work is not starved, and the estimate in `/proc/mdstat` can change as the load changes. Follow the rebuild with `watch cat /proc/mdstat`. A progress bar and an estimated finish time appear. The server stays usable during the rebuild, but disks are busy and performance drops. If the array is a RAID 5 and another disk fails now, you lose the array, so avoid heavy jobs until it finishes. When it ends, `mdadm --detail /dev/md0` should show `State : clean` and no failed devices.

### Why the order matters

Each step in the sequence has a reason. Marking the member failed first tells the array to stop sending it work, which is safe even if the disk is only half dead and still answering some requests. Removing it releases the device name so that the new disk can take the same place without confusion. Copying the partition table before adding is not a formality: `--add` needs a partition at least as large as the others, and a missing or smaller one is the most common reason the command fails. Adding the member last starts the rebuild, which copies data from the healthy disk onto the new one. Doing any of these out of order, for example adding a disk before it is partitioned, does not usually destroy data, but it wastes time during the window in which you have no redundancy.

Do not rush. If the failed disk is in a hot-swap bay, the bay may carry an indicator light you can switch on from the server's management tools, which helps when several identical disks sit side by side. Take a note of the serial number of the old disk before you leave the room, because you will want to match it with the warranty and the return paperwork.

### Boot loader and hot spares

If the server boots from this array, remember that the boot loader and the EFI System Partition are not mirrored by RAID unless you set that up on purpose. After replacing a boot disk, install the boot loader on the new disk as well, or the server may not start if the other disk fails later.

A **hot spare** is an extra disk added to the array and left idle. When a member fails, `md` uses the spare automatically and begins rebuilding, with no one needed at the console. You create one with `--spare-devices` at creation or by adding a disk to a healthy array.

### Getting told about failures

An array can sit degraded for weeks if nobody looks. The mdadm monitor can send mail when an array changes state. Put a line in the configuration file, such as `MAILADDR admin@example.com`, and make sure the monitor service runs. Without this, the only sign of a failure is someone happening to read the log, which is how arrays stay degraded for weeks. Many distributions ship a monitoring service that starts automatically once the address is set, but check that it is running rather than assuming it. Then prove it works, because alerts that were never tested are alerts you do not have:

```bash
sudo mdadm --monitor --scan --test --oneshot
```

This sends a test message for each array.

### In practice

On Monday the monitoring mail arrives: `DegradedArray event on /dev/md0`. You log in, run `cat /proc/mdstat` and see `[U_]`, then `mdadm --detail` shows `/dev/sdc1` as faulty, and the kernel log shows read errors on `sdc`. You order a disk of the same size or larger, and when it arrives you follow the procedure: fail, remove, check the serial number, replace, copy the layout, add. A few hours later the rebuild reaches 100 percent and the state returns to `clean`. You note the date and the serial number of the replaced disk in the server's record.

### Common mistakes

- Removing the wrong disk. Confirm the serial number with `lsblk -o NAME,SERIAL` or `smartctl -i` before pulling a drive.
- Replacing the disk but leaving it unpartitioned, so `--add` fails or uses the wrong size.
- Not watching the rebuild. If another disk fails during the resync, the data may be lost.
- Never testing the alert email, so a failure goes unnoticed for weeks.

### Key ideas

- `/proc/mdstat` and `mdadm --detail` show array health; `[U_]` means a member is missing and `(F)` marks a failed one.
- To replace a disk: fail, remove, replace, copy the partition table, add, and watch the rebuild.
- Confirm the physical disk by serial number before pulling it.
- A hot spare starts rebuilding without human help.
- Configure and test alert mail, or failures go unnoticed.

### Key terms

- **/proc/mdstat**: the kernel's live view of md arrays.
- **Failed member**: a device the array has stopped using because of errors.
- **Rebuild**: writing data onto a replacement member.
- **Hot spare**: an extra member that takes over automatically when one fails.
- **MAILADDR**: the mdadm setting that names who gets failure alerts.

## Lesson 4: Swap partitions and swap files

Programs need memory, and the server has a fixed amount of RAM. When the programs together want more than the RAM available, the kernel has to do something. It can move memory that has not been used for a while out to disk, freeing the RAM for something that needs it right now. The disk space it uses for that is called **swap**. By the end of this lesson you will understand what swap is for, be able to create a swap file or a swap partition, make it permanent, and remove it again.

### How swap works

Memory is managed in small fixed-size blocks called **pages**. When RAM runs short, the kernel picks pages that have not been touched for a while, writes them to swap and reuses the RAM. If a process later needs one of those pages, the kernel reads it back, a step that is slow because disks are far slower than RAM. A busy program that is partly sitting in swap therefore feels sluggish.

This explains how to think about swap. It is a safety net and a place to park idle pages, such as a login daemon that has not spoken for days. It is not a substitute for memory, and a server that is constantly moving pages in and out of swap simply needs more RAM or a lighter workload.

### Partition or file?

Swap can be a dedicated **partition**, marked as type "Linux swap", or a **swap file**, a normal file on a filesystem that the kernel uses as swap. Both perform about the same on ordinary filesystems. A file is more flexible, because you can make it bigger by creating a larger one, while a partition is fixed by the partition table. On cloud images a swap file is the usual approach, because you rarely control the partition layout there and can add a file in seconds. A swap partition has one advantage: it exists independently of any filesystem, so a damaged filesystem cannot take swap with it. For most administrators the deciding factor is simply what the server already has: if there is a spare partition, use it, and otherwise create a file.

### Creating and enabling a swap file

The steps are the same each time. We will create a 2 GiB file called `/swapfile`.

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

`fallocate -l 2G` reserves 2 GiB of space. The file must not have holes, meaning unallocated gaps, or `swapon` refuses it. Copying or truncating a file can create holes, so use `fallocate`. On some filesystems a file made by `fallocate` can still be treated as having holes, and `swapon` rejects it. The most portable method, which the `swapon` manual page recommends, is `dd if=/dev/zero of=/swapfile bs=1M count=2048`. Btrfs needs special handling: swap files there are supported only on files with the nocow attribute, so check your distribution's documentation. `chmod 600` makes the file readable by root only. This matters because memory pages can contain passwords and encryption keys, and anyone who can read the file can read those. `mkswap` writes the swap signature, which turns the file into a swap area, and prints the UUID it created. `swapon` starts using it.

To use a partition, the steps are the same without the first two: `sudo mkswap /dev/sdb2` followed by `sudo swapon /dev/sdb2`.

### Making it permanent

`swapon` lasts until the next reboot. To enable the swap at every boot, add a line to `/etc/fstab`. For a file:

```text
/swapfile  none  swap  sw  0  0
```

The mount point is `none` because swap is not mounted in the tree, and the type is `swap`. For a partition, use its UUID from `blkid` in the first field. You can test the line without rebooting by running `sudo swapoff /swapfile` and then `sudo swapon -a`, which enables everything marked as swap in fstab and skips entries marked `noauto`. If `swapon --show` lists the file afterwards, the fstab entry is correct. As with a mounted filesystem, a typo found now costs a minute, and a typo found at boot can cost much more. You can also set a priority with `pri=` in the options field when you have more than one swap area, so the kernel uses the faster one first.

### Checking swap and removing it

`swapon --show` lists each swap area with its size and how much is used, and `free -h` shows memory and swap together:

```bash
swapon --show
free -h
```

`swapon --show` prints the name, type, size, amount used and priority of each area, and `free -h` summarises the total beside RAM. To stop using a swap area, run `sudo swapoff /swapfile`. This forces the kernel to read every page in that area back into RAM first. On a busy server without enough free RAM, that can exhaust memory, so check `free -h` before you do it. After `swapoff`, remove the line from `/etc/fstab` and delete the file.

### Hibernation and encryption

Hibernation saves all of RAM to swap so the machine can power off and resume where it was. For that the swap must be at least as large as RAM and configured for resume, which is rare on servers. If your disks are encrypted, swap should be encrypted too, since it can contain the same secrets as memory. A swap file on an encrypted filesystem is covered automatically, while a separate swap partition must be encrypted on its own. Without that, the contents of memory, including passwords and keys, would sit on the disk in readable form, and would still be there after the machine was switched off.

### In practice

A small cloud server with 1 GiB of RAM has no swap, and a build job occasionally gets killed for lack of memory. You run `free -h` and confirm `Swap: 0B`. You create a 2 GiB swap file as above, add the fstab line and check with `swapon --show`. Memory use stays the same, but the occasional peak no longer kills the job. You also note that the real fix, if it keeps swapping, is a larger instance.

### Common mistakes

- Leaving a swap file readable by everyone. Memory pages can contain passwords and keys, so keep it `600`.
- Forgetting the `/etc/fstab` entry, so swap vanishes at reboot.
- Running `swapoff` on a busy system without enough free RAM. The kernel must move everything back first and can run out of memory.
- Treating swap as a fix for a memory leak.

### Key ideas

- Swap holds memory pages that RAM cannot, so the kernel can free RAM, at the cost of speed.
- A swap file or a swap partition both work; a file is easier to size.
- Create a file with `fallocate`, `chmod 600`, `mkswap`, `swapon`, and add an `/etc/fstab` line to keep it.
- `swapon --show` and `free -h` report swap use.
- Swap is a safety net, not extra RAM.

### Key terms

- **Swap**: disk space used to hold memory pages that are not in RAM.
- **Swap file**: a regular file used as swap space.
- **mkswap**: formats an area as swap.
- **swapon / swapoff**: start and stop using a swap area.
- **Page**: the unit of memory the kernel moves in and out of swap.

## Lesson 5: Swappiness and when to add swap

Once swap exists, two questions remain. How eagerly should the kernel use it, and how much of it does a server need? Neither has a single right answer, and guessing causes real trouble: too little leaves no margin when memory spikes, and a copied tuning value can slow a database. In this lesson you will learn what the swappiness setting does, how to change it permanently, how to recognise a server under memory pressure, and what to do about it.

### What swappiness controls

Linux does not only use RAM for programs. It also uses spare RAM as a **cache** of recently read files, so that repeating a read is fast. When memory runs low, the kernel can either drop some of that file cache, which is cheap because the files are still on disk, or push some program memory out to swap, which costs a write and a later read. The setting `vm.swappiness` expresses how strongly the kernel prefers the second choice. The default is 60, and the range is 0 to 200 on current kernels, or 0 to 100 on older ones.

A lower value makes the kernel keep program memory in RAM longer and drop cache first. Many database guides suggest a low value, such as 10, because swapped-out database memory makes queries slow. A higher value suits machines that want a large file cache. A value of 0 does not turn swap off. It makes the kernel avoid swapping until memory is very low, so it is not a switch.

### Reading and changing the value

```bash
cat /proc/sys/vm/swappiness
sudo sysctl vm.swappiness=10
```

The first command reads the current value, and the second sets it for the running system with `sysctl`, the tool that reads and sets kernel parameters. The change is lost at reboot. To keep it, put it in a file under `/etc/sysctl.d/` and reload:

```bash
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf
sudo sysctl --system
```

The file name is yours to choose, and files are read in order, so a higher number wins over an earlier file that sets the same key. That is why a name beginning `99-` is a common convention for local changes: it is read last and overrides what the distribution ships. The `sysctl --system` command rereads every file, so you can confirm the value took hold with `cat /proc/sys/vm/swappiness`. Setting the value in a file, and not only on the command line, is what makes it survive the next boot.

### How much swap

There is no rule that suits everything. Old advice of "twice the RAM" dates from machines with tiny memory. Distribution and application vendors publish their own guidance, which varies by RAM size and workload, so read the documentation for your distribution and, for example, your database before choosing. As a general idea, enough swap to absorb a short spike and park idle pages is useful, and a very large swap area on a server that is short of RAM only makes the slowdown last longer.

### Recognising memory pressure

A small amount of swap in use is normal and not a problem, since idle pages are exactly what swap is for. Trouble looks different: the server feels slow, the `kswapd` kernel process uses CPU, and pages move constantly in and out. The `vmstat` command shows it:

```bash
vmstat 2
```

It prints a line every two seconds. The columns `si` and `so` are memory swapped in from and out to disk. Occasional non-zero values are fine. Steady non-zero values mean the machine is actively swapping and probably short of memory.

### What to do about it

Adding swap treats the symptom, not the cause. First find what is using memory:

```bash
free -h
ps aux --sort=-%mem | head
```

The `ps` command sorts processes by memory use and `head` shows the top ten. Decide whether a program is leaking memory, is misconfigured with too large a cache, or whether the server simply needs more RAM.

If memory and swap both run out, the kernel's **OOM killer** (out-of-memory killer) picks a process and ends it to save the system. Check whether it has acted:

```bash
sudo journalctl -k | grep -i 'out of memory'
```

Think about the workload when you decide what to do. A server that runs one database wants that database to stay in RAM, so reduce swappiness and size the machine properly. A shared build machine that runs many short jobs may be fine with the default, because idle pages from finished jobs are exactly what swap should absorb. Keep notes on what you changed and why, so the next administrator can undo it.

Some distributions also use **zram**, a compressed block device held in RAM and used as swap, to reduce disk swapping. It is an option, not a requirement.

### In practice

A web server slows down every afternoon. `vmstat 2` shows `so` values above zero for minutes, and `ps aux --sort=-%mem` shows one worker process using 70 percent of memory. The kernel log contains an "Out of memory" line from earlier that day. You raise the problem with the application owner, restart the process as a stopgap, and add alerts on memory use. Changing swappiness to 10 would reduce swapping slightly, but it would not cure a process that keeps growing.

### Common mistakes

- Setting swappiness to 0 and expecting swap to be off.
- Changing `sysctl` live and forgetting the file, so the value resets at reboot.
- Adding swap to hide a memory leak instead of fixing the cause.
- Copying a swappiness number from a blog without testing it for the workload.

### Key ideas

- `vm.swappiness` balances swapping program memory against dropping file cache; the default is 60.
- A value of 0 does not disable swap.
- Make a change permanent with a file in `/etc/sysctl.d/`.
- Steady `si` and `so` in `vmstat` signal memory pressure; light swap use is normal.
- Heavy swapping means finding the memory user or adding RAM, not just adding swap.

### Key terms

- **Swappiness**: the kernel setting that balances swapping against dropping cache.
- **sysctl**: reads and sets kernel parameters at run time.
- **OOM killer**: the kernel feature that ends processes when memory runs out.
- **Memory pressure**: a state where demand for memory is close to or above what is available.
- **zram**: a compressed block device in RAM, often used as swap.

## Lesson 6: Write-intent bitmaps, scrubbing and a degraded array at boot

A mirror that is healthy today can hide a bad sector, resync for hours after a short outage, or refuse to start after a disk dies. This lesson covers the settings and habits that keep software RAID quick to recover and honest about its state: the write-intent bitmap, scheduled checks, and what happens when a server boots with a member missing. We keep using `/dev/md0`, the mirror of `/dev/sdb1` and `/dev/sdc1`.

### Why a resync can take hours

After a power cut, the two halves of a mirror may disagree about the last few writes. Without any further information, `md` must compare or copy the whole disk to be sure they match, which takes hours on a large disk, and the same happens if a member is briefly disconnected and reconnected. A **write-intent bitmap** solves this. It is a small map, stored with the array, of the regions that have recent writes. After a crash or a short disconnection, `md` resyncs only the marked regions, so a job that would take hours takes seconds or minutes.

An **internal** bitmap lives on the member disks and is the usual choice. It costs a little write performance because the map must be updated. You can add one to an existing array, and remove it with `--bitmap=none` if you must chase every bit of write speed, but then every resync is a full one:

```bash
sudo mdadm --grow --bitmap=internal /dev/md0
```

### Finding bad sectors early with a scrub

A mirror keeps two copies, but you only find out one is unreadable when you try to read it. If a sector on the second disk silently goes bad, nobody notices until the first disk fails and the rebuild needs that sector. By then no good copy remains. A **scrub** prevents this by reading every block of every member and comparing the copies, so bad sectors are found while the other copy is still good, and the array can repair them from it.

You start a scrub through the `sysfs` interface:

```bash
echo check | sudo tee /sys/block/md0/md/sync_action
cat /proc/mdstat
cat /sys/block/md0/md/mismatch_cnt
```

`check` reads and compares the copies and does not rewrite a mismatch. The file `mismatch_cnt` counts the sectors that were rewritten, or, for a `check`, would have been rewritten. A small number on a mirror can come from a file or swap being rewritten at that moment, but a large or growing number points to failing disks, a bad cable or a faulty controller. A `repair` request also rewrites mismatches, and it does not use the write-intent bitmap to shorten the work, but a RAID 1 array cannot know which copy is right, so run `check` first and think before repairing.

Many distributions already run a monthly check from a timer or cron job, called `mdcheck` or `checkarray` depending on the system. Confirm that it exists and is enabled, rather than assuming. A check reads every block, so it takes as long as a full pass over the disk and slows other work while it runs, which is why it is usually scheduled for a quiet hour at night or weekend. If a check is taking too long you can stop it by writing `idle` to the same `sync_action` file.

### What happens at boot with a member missing

A degraded array still serves data, but whether it starts at boot depends on the distribution and the level. A missing disk can make boot wait for it or drop to an emergency prompt. For the array to be assembled by name at all, record it in the configuration file (`/etc/mdadm/mdadm.conf` on Debian and Ubuntu, `/etc/mdadm.conf` on Red Hat family systems) and rebuild the initramfs, as you did in lesson 2:

```bash
sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf
sudo update-initramfs -u
```

On Red Hat family systems the equivalent of the second command is `dracut --force`.

If an array did not come up and you land at an emergency prompt, look at what is present, then start the array deliberately, even without a member:

```bash
cat /proc/mdstat
sudo mdadm --assemble --scan
sudo mdadm --assemble --run /dev/md0 /dev/sdb1
```

The `--run` option starts a partial array on purpose. Use it knowingly, because it hides a failure you should fix, and then replace the missing disk as soon as you can.

### Alerts that really arrive

Add `MAILADDR admin@example.com` to the configuration file, make sure the monitor service is running, and prove it with `sudo mdadm --monitor --scan --test --oneshot`, which sends a test message for each array. An alert path you have never tested is not one you can rely on. The same applies to the scheduled check: after you set it up, look in the log or in `mismatch_cnt` after its first run, to be sure it ran and finished. Mail can fail silently because of a mail relay that is not configured, a spam filter, or a mailbox that nobody reads, so also agree who receives the message and what they do when it arrives. The goal is that a degraded array is known and fixed on the same day, not discovered at the next failure.

### In practice

You inherit a server whose array has never been checked. You add an internal bitmap to `/dev/md0`, run a `check` and watch `/proc/mdstat` until it finishes. `mismatch_cnt` reads 0, so the two halves agree. You then look for the monthly check job on that distribution, find it enabled, and send a test alert, which arrives. Two months later a power cut resyncs the array in seconds thanks to the bitmap, instead of the hours it took the previous year.

### Common mistakes

- Never checking the array, so a bad sector on the surviving disk is found only during a rebuild, when it is too late.
- Running `repair` on a mismatch without understanding which copy is correct.
- Forgetting to save the array in `mdadm.conf` and rebuild the initramfs, so device names change or the array does not assemble at boot.
- Forcing a degraded array to start and then not replacing the failed disk.
- Removing the bitmap to gain speed, then waiting hours for every resync.
- Treating RAID as a backup.

### Key ideas

- A write-intent bitmap limits a resync to recently written regions, turning hours into minutes.
- A scrub (`check`) finds unreadable sectors early, while a good copy still exists.
- `mismatch_cnt` after a check counts the sectors that differed; a growing count is a warning.
- Save arrays in `mdadm.conf` and rebuild the initramfs so they assemble at boot.
- `--run` starts a degraded array deliberately; fix the failure afterwards.
- Test alert mail, and remember a mirror is not a backup.

### Key terms

- **Write-intent bitmap**: a record of regions with recent writes that makes resyncs short.
- **Scrub**: a full read and compare of every member to find errors early.
- **`mismatch_cnt`**: the number of sectors that differed during the last check.
- **Degraded array**: an array running with one or more members missing.
- **`mdadm.conf`**: the file that lists arrays and alert settings for assembly at boot.
- **Initramfs**: the early boot image that assembles the arrays before the root filesystem is mounted.
