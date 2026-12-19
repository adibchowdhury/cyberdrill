# Module 22: Software RAID and Swap

Disks fail. RAID keeps a server running when one does, and swap gives the kernel somewhere to put memory it cannot keep in RAM. This module covers the common RAID levels and their trade-offs, building and watching arrays with `mdadm`, replacing a failed disk, and creating and tuning swap space.

## Lesson 1: RAID levels and trade-offs

RAID (Redundant Array of Independent Disks) combines several disks into one device to gain speed, protection against disk failure, or both.

### Key ideas
- **Software RAID** on Linux is done by the kernel's `md` (multiple device) driver and managed with `mdadm`. **Hardware RAID** uses a controller card. The array appears as a block device such as `/dev/md0`.
- **RAID 0** (striping) spreads data across disks for speed and capacity. It has no redundancy: one failed disk loses everything.
- **RAID 1** (mirroring) writes the same data to every disk. It survives the loss of all but one disk. Usable space equals one disk.
- **RAID 5** stripes data with distributed parity. It needs at least three disks, survives one failure and gives the space of all disks minus one.
- **RAID 6** uses two parity blocks. It needs at least four disks and survives two failures.
- **RAID 10** is a stripe of mirrors. It needs at least four disks, is fast and survives at least one failure per mirror pair.
- A **degraded** array has lost a member but still works. Redundancy is gone until the disk is replaced and **resynced**.
- RAID is not a backup. It protects against a disk failing, not against deleted files, corruption, ransomware or a fire. Keep backups as well.

### In practice
- Choose by need. Two disks for the operating system: RAID 1. Many disks for capacity with some safety: RAID 5 or 6. Databases that need speed and safety: RAID 10.
- With RAID 5, a failed disk puts every remaining disk under heavy read load during the rebuild. With large disks that takes hours, which is one reason RAID 6 is popular.
- Check what the kernel sees:

```bash
cat /proc/mdstat
lsblk
```

### Common mistakes
- Treating RAID as a backup.
- Using RAID 0 for data that matters.
- Building an array from partitions on the same physical disk, which gives no protection.
- Ignoring a degraded array because the server still works.

### Key terms
- **RAID**: combining disks into one device for speed, redundancy or both.
- **Striping**: splitting data across disks in chunks.
- **Mirroring**: writing identical data to more than one disk.
- **Parity**: extra data used to rebuild a lost disk's contents.
- **Degraded**: an array running with a failed or missing member.

## Lesson 2: Building arrays with mdadm

`mdadm` creates, assembles and inspects `md` arrays.

### Key ideas
- On Debian and Ubuntu install it with `apt install mdadm`. On RHEL and its relatives use `dnf install mdadm`.
- `mdadm --create` builds an array. You give it the device name, the level and the member devices.
- Each member stores a **superblock** with the array's UUID and its role. This lets `mdadm --assemble --scan` find the array again after a reboot.
- A new array starts an initial **resync**. It is usable straight away, but is slower until the sync finishes.
- Create a filesystem on the array, not on the member disks, and mount `/dev/md0` like any block device.
- To assemble the array at boot, record it in the mdadm configuration file: `/etc/mdadm/mdadm.conf` on Debian and Ubuntu, `/etc/mdadm.conf` on RHEL. Then update the initramfs on Debian and Ubuntu (`update-initramfs -u`) so the array is known early in boot. Modern systems often assemble arrays from their superblocks without the file, but recording them is good practice.
- Use the filesystem UUID in `/etc/fstab` as in Module 20, because `/dev/md0` can be renamed to `/dev/md127` if the configuration is missing.

### In practice
- Create a two-disk mirror, put ext4 on it and mount it:

```bash
sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb1 /dev/sdc1
sudo mkfs.ext4 /dev/md0
sudo mkdir -p /srv/data
sudo mount /dev/md0 /srv/data
```

- Create a RAID 5 array from three disks:

```bash
sudo mdadm --create /dev/md1 --level=5 --raid-devices=3 /dev/sdd1 /dev/sde1 /dev/sdf1
```

- Save the array definition so it is assembled at boot (Debian and Ubuntu path shown):

```bash
sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf
sudo update-initramfs -u
```

- Look at an array and a single member:

```bash
sudo mdadm --detail /dev/md0
sudo mdadm --examine /dev/sdb1
```

### Common mistakes
- Running `--create` on disks that already hold an array or data. It overwrites the superblocks. Check with `lsblk` and `mdadm --examine` first.
- Putting the filesystem on a member disk instead of on `/dev/md0`.
- Forgetting to save the configuration and update the initramfs, then finding the array under a different name after a reboot.
- Mounting by `/dev/md0` in `/etc/fstab` instead of by UUID.

### Key terms
- **md**: the Linux kernel driver for software RAID.
- **mdadm**: the tool that creates and manages md arrays.
- **Superblock**: metadata on each member describing the array.
- **Member**: a disk or partition that belongs to an array.
- **Resync**: copying or recalculating data so the members agree.

## Lesson 3: Monitoring and replacing a failed disk

An array only protects you if you notice a failure and fix it before a second disk dies.

{{visual:raid-mirror-rebuild}}

### Key ideas
- `/proc/mdstat` shows every array and its state. In the member list, `[UU]` means both members are up and `[U_]` or `[_U]` means one is missing. A failed member is marked `(F)`.
- `mdadm --detail /dev/md0` shows the state (`clean`, `degraded`, `recovering`), the number of working and failed devices, and each member's role.
- The kernel logs failures. Search with `journalctl -k` or `dmesg` for messages about `md0` and the failing disk's errors.
- The replacement procedure is: mark the member failed (if the kernel has not already), remove it, physically replace the disk, partition it to match, add it, and watch the rebuild.
- `mdadm --fail` marks a member as failed. `mdadm --remove` takes a failed member out of the array. `mdadm --add` adds the new one, and the rebuild starts automatically.
- Copy the partition table from a healthy member so the replacement has the same layout. With GPT disks, `sgdisk -R /dev/sdc /dev/sdb` copies the table from `sdb` onto `sdc`, and `sgdisk -G /dev/sdc` then gives the copy new unique GUIDs. Check the order of the arguments: the target comes after `-R`.
- `mdadm --monitor` or the mdadm monitoring service can email an address set with `MAILADDR` in the configuration file when an array degrades. Test that alerts really arrive.
- The rebuild runs in the background. Watch it with `watch cat /proc/mdstat`. The system stays usable but slower.

### In practice
- Spot the failure:

```bash
cat /proc/mdstat
sudo mdadm --detail /dev/md0
```

- Replace the failed `/dev/sdc1` in a mirror with a new disk:

```bash
sudo mdadm /dev/md0 --fail /dev/sdc1
sudo mdadm /dev/md0 --remove /dev/sdc1
# swap the disk, then partition the new one like the old
sudo sgdisk -R /dev/sdc /dev/sdb
sudo sgdisk -G /dev/sdc
sudo mdadm /dev/md0 --add /dev/sdc1
watch cat /proc/mdstat
```

- Check the array is healthy again: `mdadm --detail /dev/md0` should show `State : clean` and zero failed devices.
- If the system boots from the array, remember the bootloader and EFI System Partition are not on the RAID unless you set that up. Install the bootloader on the replacement disk as well.

### Common mistakes
- Removing the wrong disk. Confirm the serial number with `lsblk -o NAME,SERIAL` or `smartctl -i` before pulling a drive.
- Replacing the disk but leaving it unpartitioned, so `--add` fails or uses the wrong size.
- Not watching the rebuild. If another disk fails during the resync, the data may be lost.
- Never testing the alert email, so a failure goes unnoticed for weeks.

### Key terms
- **/proc/mdstat**: the kernel's live view of md arrays.
- **Failed member**: a device the array has stopped using because of errors.
- **Rebuild**: writing data onto a replacement member.
- **Hot spare**: an extra member that takes over automatically when one fails.
- **MAILADDR**: the mdadm setting that names who gets failure alerts.

## Lesson 4: Swap partitions and swap files

Swap is disk space the kernel uses when it needs more memory than the RAM it has.

### Key ideas
- When RAM runs short, the kernel moves rarely used memory pages to **swap** so the space can be reused. Pages are read back if a process needs them.
- Swap can be a **partition** (type Linux swap) or a **swap file** on a normal filesystem. Both work, and a file is easier to resize.
- Swap is far slower than RAM. It is a safety net and a place for idle pages, not a replacement for memory. A server that is constantly swapping is short of RAM.
- `mkswap` prepares the area and `swapon` starts using it. `swapoff` stops using it.
- A swap file must have no holes. Create it with `fallocate` or `dd`, set permissions to `600` and run `mkswap`. On filesystems where `fallocate` files are not suitable (Btrfs needs special handling, and some setups need `dd`), check the distribution documentation.
- To make swap permanent, add it to `/etc/fstab` with type `swap`. Systems also use `swapon --show` and `free -h` to report it.
- Swap on an encrypted or hibernating system needs extra care. Hibernation writes RAM to swap, so swap must be at least as large as RAM and configured for resume.

### In practice
- See current swap and memory:

```bash
swapon --show
free -h
```

- Add a 2 GiB swap file and enable it:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

- Make it permanent by adding this line to `/etc/fstab`:

```text
/swapfile  none  swap  sw  0  0
```

- Use a spare partition instead:

```bash
sudo mkswap /dev/sdb2
sudo swapon /dev/sdb2
```

  Use the UUID from `blkid` in `/etc/fstab` for the partition.

- Turn swap off or remove it:

```bash
sudo swapoff /swapfile
```

### Common mistakes
- Leaving a swap file readable by everyone. Memory pages can contain passwords and keys, so keep it `600`.
- Forgetting the `/etc/fstab` entry, so swap vanishes at reboot.
- Running `swapoff` on a busy system without enough free RAM. The kernel must move everything back first and can run out of memory.
- Treating swap as a fix for a memory leak.

### Key terms
- **Swap**: disk space used to hold memory pages that are not in RAM.
- **Swap file**: a regular file used as swap space.
- **mkswap**: formats an area as swap.
- **swapon / swapoff**: start and stop using a swap area.
- **Page**: the unit of memory the kernel moves in and out of swap.

## Lesson 5: Swappiness and when to add swap

How eagerly the kernel swaps is tunable, and the right amount of swap depends on the job.

### Key ideas
- `vm.swappiness` controls how strongly the kernel prefers to swap out application memory over dropping file cache. The default is 60 and the range is 0 to 200 on current kernels (0 to 100 on older ones).
- A lower value makes the kernel keep application memory in RAM longer. Many database guides suggest a low value such as 10. Setting it to 0 does not disable swap; it makes the kernel avoid swapping until memory is very low.
- Change it for the running system with `sysctl`. Make it permanent with a file in `/etc/sysctl.d/`.
- How much swap you need depends on the workload. Vendor guidance varies by distribution and RAM size, so check your distribution's documentation and the application vendor's advice (for example for a database) instead of using a single rule.
- Signs of memory pressure are high `si` and `so` columns (swap in and out) in `vmstat`, a slow server and the `kswapd` process using CPU. Occasional small swap use is normal.
- If the server swaps heavily, the fix is to find what is using the memory (`ps`, `top`, `free -h`), tune or fix the application, or add RAM. Adding swap only delays the problem.
- If memory is exhausted and swap is full, the kernel's **OOM killer** ends a process. Look for "Out of memory" in `journalctl -k`.
- **zram** compresses swap in RAM and is used on some distributions to reduce disk swapping. It is an option, not a requirement.

### In practice
- Read the current value and set it for the running system:

```bash
cat /proc/sys/vm/swappiness
sudo sysctl vm.swappiness=10
```

- Make it permanent:

```bash
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf
sudo sysctl --system
```

- Watch swap activity every two seconds. Steady non-zero `si` and `so` means active swapping:

```bash
vmstat 2
```

- Find which processes use the most memory:

```bash
ps aux --sort=-%mem | head
```

- Check whether the OOM killer has acted:

```bash
sudo journalctl -k | grep -i 'out of memory'
```

### Common mistakes
- Setting swappiness to 0 and expecting swap to be off.
- Changing `sysctl` live and forgetting the file, so the value resets at reboot.
- Adding swap to hide a memory leak instead of fixing the cause.
- Copying a swappiness number from a blog without testing it for the workload.

### Key terms
- **Swappiness**: the kernel setting that balances swapping against dropping cache.
- **sysctl**: reads and sets kernel parameters at run time.
- **OOM killer**: the kernel feature that ends processes when memory runs out.
- **Memory pressure**: a state where demand for memory is close to or above what is available.
- **zram**: a compressed block device in RAM, often used as swap.

## Lesson 6: Write-intent bitmaps, scrubbing and a degraded array at boot

A mirror that is healthy today can hide a bad sector, resync for hours after a short outage, or refuse to start after a disk dies. This lesson covers the settings and habits that keep software RAID quick to recover and honest about its state.

### Key ideas
- A **write-intent bitmap** is a small map, stored with the array, of the regions that have recent writes. After a crash or after a member is briefly disconnected, md resyncs only the marked regions instead of the whole disk. A resync that would take hours takes seconds or minutes.
- An **internal** bitmap lives on the member disks and is the usual choice. It costs a little write performance. Remove it with `--bitmap=none` if you are chasing every bit of write speed, but you then lose fast resync.
- A **scrub** reads every block of every member and checks that the copies agree. It finds unreadable sectors early, while the other copy is still good, and the array can repair them from that copy.
- Start a scrub through sysfs: write `check` to `/sys/block/md0/md/sync_action`. A `repair` request also rewrites mismatches, but with RAID 1 it cannot know which copy is right, so use `check` first and think before repairing.
- After a check, `/sys/block/md0/md/mismatch_cnt` shows how many blocks differed. A small number on a mirror can come from swap or a file being rewritten at the time. A large or growing number is a warning sign for the disks, cable or controller.
- Many distributions run a monthly check by timer or cron job (for example `mdcheck` or `checkarray`). Confirm it exists and is enabled rather than assuming.
- A **degraded** array has lost a member but still serves data. Whether a degraded array starts at boot depends on the distribution and the RAID level. A missing disk can make boot wait or drop to an emergency prompt.
- Record the array in the config file (`/etc/mdadm/mdadm.conf` on Debian and Ubuntu, `/etc/mdadm.conf` on RHEL-family systems) and rebuild the initramfs, so the array is assembled by name at boot.
- For arrays that must come up even with a member missing, `mdadm --run` or `mdadm --assemble --run` starts a partial array on purpose. Use it deliberately, because it hides a failure you should fix.
- Set up alerts. `mdadm --monitor` or a `MAILADDR` line in the config file sends mail on a failure event. Prove the alert works with `sudo mdadm --monitor --scan --test --oneshot`, which sends a test message for each array.
- A mirror is not a backup. It copies mistakes and deletions to both disks instantly.

### In practice
- Look at array health, including the bitmap line:

```bash
cat /proc/mdstat
sudo mdadm --detail /dev/md0
```

- Add an internal write-intent bitmap to an existing array:

```bash
sudo mdadm --grow --bitmap=internal /dev/md0
```

- Run a check and read the result when it finishes:

```bash
echo check | sudo tee /sys/block/md0/md/sync_action
cat /proc/mdstat
cat /sys/block/md0/md/mismatch_cnt
```

- Save the array definition and update the boot image (Debian and Ubuntu shown; RHEL-family systems use `/etc/mdadm.conf` and `dracut --force`):

```bash
sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf
sudo update-initramfs -u
```

- A server dropped to an emergency prompt because an array did not assemble. Look at what is present, then start the array on purpose:

```bash
cat /proc/mdstat
sudo mdadm --assemble --scan
sudo mdadm --assemble --run /dev/md0 /dev/sdb1
```

- Send alerts to an address by adding this line to the config file, then restart the monitor service:

```text
MAILADDR admin@example.com
```

### Common mistakes
- Never checking the array, so a bad sector on the surviving disk is found only during a rebuild, when it is too late.
- Running `repair` on a mismatch without understanding which copy is correct.
- Forgetting to save the array in `mdadm.conf` and rebuild the initramfs, so device names change or the array does not assemble at boot.
- Forcing a degraded array to start and then not replacing the failed disk.
- Removing the bitmap to gain speed, then waiting hours for every resync.
- Treating RAID as a backup.

### Key terms
- **Write-intent bitmap**: a record of regions with recent writes that makes resyncs short.
- **Scrub**: a full read and compare of every member to find errors early.
- **`mismatch_cnt`**: the number of blocks that differed during the last check.
- **Degraded array**: an array running with one or more members missing.
- **`mdadm.conf`**: the file that lists arrays and alert settings for assembly at boot.
- **Initramfs**: the early boot image that assembles the arrays before the root filesystem is mounted.
