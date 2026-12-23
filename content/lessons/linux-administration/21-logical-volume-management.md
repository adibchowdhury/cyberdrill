# Module 21: Logical Volume Management

Fixed partitions are hard to resize. Logical Volume Management (LVM) puts a flexible layer between disks and filesystems, so you can pool disks, create volumes, grow them while the system runs and take snapshots. This module explains the three LVM building blocks, how to create them, how to extend a volume and its filesystem online, why shrinking is risky, and how snapshots work.

## Lesson 1: Why LVM: physical volumes, groups and logical volumes

A server called app01 stores its application data on a 20 GB partition. Eight months later the partition is 95% full and Dana, the application owner, asks for more space. With plain partitions this is awkward: the free space on the disk may not sit next to the partition, a second disk cannot simply be glued onto the first, and the usual fix is a new disk, a copy of all the data and a maintenance window. LVM exists to make this a routine, online job. This lesson explains the idea behind it and the three layers you must be able to tell apart: physical volumes, volume groups and logical volumes.

### The problem with one partition per filesystem

When a filesystem lives directly in a partition, three things are fixed at the moment you create it. The size of the filesystem equals the size of the partition. The location is one stretch of one disk. And the partition belongs to that disk for good. Growing it means that the space immediately after it must be free, and nothing in a partition table lets you combine two disks into one larger area.

LVM adds a layer between the disks and the filesystems that removes these three limits. Instead of formatting a partition, you hand your disks to LVM as a pool of storage, and then cut volumes out of that pool as you need them. A volume can be larger than any single disk, it can grow later, and it can move to other disks without the filesystem noticing.

### The three layers

LVM has three kinds of object, and it helps to picture them as a stack built from the bottom up. Follow the diagram below from the disks at the bottom to the volumes at the top: the pool grows when a disk is added, and the volume grows out of the pool.

{{visual:lvm-pool-grow}}

At the bottom are **physical volumes**, abbreviated PV. A physical volume is a disk, or a partition, that you have prepared for LVM. Preparing it means writing a small label and some metadata at its start, so that LVM recognises the device as its own. A PV holds no files itself; it is raw material.

In the middle is the **volume group**, VG. It is a pool made from one or more physical volumes, and its size is simply the sum of theirs. Two 50 GB disks in one volume group make a pool of about 100 GB. The volume group is the place that you add disks to when you need more raw capacity.

At the top are **logical volumes**, LV. A logical volume is a slice taken from the volume group. This is the thing that you format with a filesystem and mount, just as you would a partition. It appears as a device named `/dev/<vg>/<lv>`, for example `/dev/vg_data/lv_app`, and the same device also shows up as `/dev/mapper/vg_data-lv_app`. The two names point to the same thing, because the kernel's **device mapper** layer is what actually provides LVM volumes.

### Extents: how the pool is divided

LVM does not hand out space byte by byte. The pool is divided into fixed-size pieces called **physical extents**, or PE, which are 4 MiB by default. A logical volume is simply a list of extents drawn from the pool, and for that reason its size is always a whole number of extents. If you ask for 10 MB with 4 MiB extents, you get 12 MiB, which is the next multiple.

Because the volume is only a list of extents, it does not matter where they are. The extents of lv_app can be spread across two physical disks, and later more extents can be appended from a third. The filesystem on top sees one continuous device. This indirection is what makes growing, moving and snapshotting possible, and the later lessons all build on it.

### What LVM is for, and what it is not

Use LVM when you expect storage needs to change: you can grow a volume without repartitioning, add a disk to a pool, spread a volume over several disks, move data between disks while the system is running, and take snapshots. Many distributions use it by default for the system disk. A Red Hat Enterprise Linux installation usually has a volume group called `rhel`, and Ubuntu server installs often use `ubuntu-vg`.

LVM is not a safety feature. By default it does not duplicate your data. A volume that spans two disks depends on both; if one fails, the data on it is lost. Redundancy needs RAID underneath, which module 22 covers, or LVM's own RAID types, which lesson 6 introduces.

A last piece of advice is about names. Pick volume group and logical volume names that say what they are for, such as `vg_data` and `lv_finance`, because the names appear in every command and in `/etc/fstab`. And avoid putting everything into one giant volume, which brings back the problem of managing it as a single block. Several smaller volumes can be grown, snapshotted and checked on their own.

### In practice

- The tools are named by layer: commands starting with `pv`, `vg` and `lv` act on physical volumes, groups and logical volumes. Each layer has a short summary command (`pvs`, `vgs`, `lvs`) and a long one (`pvdisplay`, `vgdisplay`, `lvdisplay`). Read the whole layout, from the disks to the volumes:

```bash
sudo pvs
sudo vgs
sudo lvs
lsblk
```

- Show every detail of one group or one volume, including its extent size and UUID:

```bash
sudo vgdisplay vg_data
sudo lvdisplay /dev/vg_data/lv_app
```

- Find out how much unallocated space a group still holds. `VFree` is the figure that decides whether a volume can grow:

```bash
sudo vgs -o vg_name,vg_size,vg_free
```

### Common mistakes

- Confusing the layers. A PV is a disk, a VG is a pool and an LV is the volume you use.
- Assuming LVM gives redundancy. It does not by default.
- Forgetting that a volume group with no free extents cannot give more space to a logical volume.
- Using one huge logical volume for everything so nothing can be managed separately.

### Key ideas

- LVM places a flexible layer between disks and filesystems, so a filesystem is no longer tied to one partition.
- A physical volume is a disk or partition prepared for LVM; a volume group is a pool of one or more PVs; a logical volume is a slice of the pool that you format and mount.
- The pool is divided into physical extents of 4 MiB by default, and a logical volume is a set of extents.
- Logical volumes appear as `/dev/<vg>/<lv>` and `/dev/mapper/<vg>-<lv>`, provided by the device mapper.
- LVM allows growing, spanning disks, moving data online and snapshots, but offers no redundancy by itself.
- The commands follow the layer: `pv...`, `vg...`, `lv...`, with `display` and short forms such as `lvs`.

### Key terms

- **PV (physical volume)**: a disk or partition used by LVM.
- **VG (volume group)**: a pool of storage made from PVs.
- **LV (logical volume)**: a volume carved from a VG, used like a partition.
- **PE (physical extent)**: the unit LVM allocates, 4 MiB by default.
- **Device mapper**: the kernel layer that provides LVM volumes.

## Lesson 2: Creating PVs, VGs and LVs

Knowing the layers is one thing; building them is the next. Creating a usable LVM volume takes four commands, and each command corresponds to one layer, bottom to top. The fourth step is the one beginners forget: LVM gives you a block device, and a block device is still not a place to put files until it holds a filesystem. This lesson builds a volume for app01 from the 50 GB partition `/dev/sdb1` that you prepared in module 19.

### Step 1: mark the disk as a physical volume

`pvcreate` writes the LVM label to a device and makes it a physical volume:

```bash
sudo pvcreate /dev/sdb1
```

You may give it a partition such as `/dev/sdb1` or a whole disk such as `/dev/sdc`. Both work. A partition is easier to recognise in `lsblk` and protects against another tool deciding the disk is empty, so many administrators prefer it, but there is no rule. What `pvcreate` will do is refuse a device that already carries a filesystem signature unless you confirm at a prompt or add `-f`. Treat that refusal as a favour: it is telling you the device has been used. Go back to `lsblk` and `blkid` from module 19 and make sure you have the right one, before forcing anything. It is also worth knowing what `pvcreate` did not do: it did not touch any partition table, and it did not create a filesystem. It wrote a 512-byte label in the device's second sector and set up a metadata area just after it. With default settings the first extent that can hold your data begins 1 MiB from the start of the device. This is why a PV on a whole disk needs no partition table at all, and why `blkid` will afterwards report the type of that device as `LVM2_member`, a useful sign when you are trying to work out what a disk is for.

### Step 2: make a volume group

`vgcreate` collects one or more physical volumes into a pool and gives the pool a name:

```bash
sudo vgcreate vg_data /dev/sdb1
```

You can list several devices, and you can add more later with `vgextend`. After this step `vgs` shows a group called `vg_data` with the full size of `sdb1` free, because nothing has been taken from the pool yet. The group name is yours to choose, and it becomes part of every volume's path, so pick one you will still understand in two years. The group also fixes the extent size for everything in it, 4 MiB unless you override it with `-s`, and that is almost always the right default.

### Step 3: carve out a logical volume

`lvcreate` takes extents from the pool and makes a logical volume:

```bash
sudo lvcreate -L 20G -n lv_app vg_data
```

`-n` gives the name and the last argument says which group to use. For the size there are two options and they differ only in the case of one letter. Capital `-L` takes a size in familiar units, such as `20G`. Lowercase `-l` takes a number of extents, or a percentage. For example `-l 100%FREE` uses every remaining extent in the group, and `-l 50%VG` uses half of the whole group. Mixing the two up is a classic slip: `-l 20` creates a volume of only 20 extents, which is 80 MiB.

Notice that the example used 20 GB of a 50 GB pool and left the rest unallocated. That is deliberate. Free extents in the volume group are what you will use when the volume has to grow, and what snapshots need, so give a volume what it needs today and keep the remainder in reserve.

### Step 4: the filesystem and the mount

The new volume is a device, `/dev/vg_data/lv_app`, that holds nothing. You format it like any partition, using the tools from module 20, then create the mount point and mount it:

```bash
sudo mkfs.ext4 -L app /dev/vg_data/lv_app
sudo mkdir -p /srv/app
sudo mount /dev/vg_data/lv_app /srv/app
```

To make the mount survive a reboot, add a line to `/etc/fstab`. As in module 20 you can identify the filesystem by UUID, which `blkid` shows. The `/dev/mapper/vg_data-lv_app` path is also reliable, because LVM names do not change when disks are reordered the way `sdb` and `sdc` can. Test the new line before you rely on it: run `sudo mount -a`, which mounts everything in `fstab` that is not yet mounted, and a typing mistake shows up as an error now rather than as a server that fails to boot later. The `mkfs` options and the `fstab` columns are the ones module 20 taught, and nothing about them changes because the device is a logical volume.

### Checking your work, and removing things

Run `pvs`, `vgs` and `lvs` before and after each step and compare. You should see the physical volume join the group, the group's free space fall by 20G after the logical volume is made, and `df -h /srv/app` show the mounted volume. Doing this each time catches a typo straight away, instead of a week later.

Removal works in the opposite order from creation, and each step is permanent. You unmount, then `lvremove` the volume, then `vgremove` the group, then `pvremove` the physical volume. Removing a logical volume destroys its data, so be as careful with `lvremove` as you would be with `mkfs`.

### In practice

- Build a volume on a new partition and mount it:

```bash
sudo pvcreate /dev/sdb1
sudo vgcreate vg_data /dev/sdb1
sudo lvcreate -L 20G -n lv_app vg_data
sudo mkfs.ext4 -L app /dev/vg_data/lv_app
sudo mkdir -p /srv/app
sudo mount /dev/vg_data/lv_app /srv/app
```

- Check each layer, and see that the volume group still has about 30 GB free:

```bash
sudo pvs
sudo vgs
sudo lvs
df -h /srv/app
```

- The `fstab` line, using the UUID from `blkid`:

```text
UUID=<uuid-of-lv_app>  /srv/app  ext4  defaults  0  2
```

### Common mistakes

- Running `pvcreate` on a disk that is in use.
- Using `-L` when you meant `-l`, and getting the wrong size.
- Creating the logical volume and forgetting the filesystem and the mount.
- Giving the whole volume group to one logical volume and leaving no free extents for later growth or snapshots.

### Key ideas

- Building a volume takes four steps: `pvcreate`, `vgcreate`, `lvcreate`, then `mkfs` and a mount.
- `pvcreate` accepts a partition or a whole disk and refuses a device with an existing filesystem unless forced.
- `vgcreate` names a pool and `vgextend` adds devices to it later.
- `lvcreate -L` takes a size; `-l` takes extents or a percentage such as `100%FREE`.
- A logical volume has no filesystem until you create one, and no mount until you add it.
- Keep some extents free in the group for growth and snapshots.
- For a lasting mount, use the filesystem UUID or the `/dev/mapper/` path in `/etc/fstab`.
- Removal runs in reverse, `lvremove`, `vgremove`, `pvremove`, and destroys data.

### Key terms

- **pvcreate**: prepares a device as a physical volume.
- **vgcreate**: creates a volume group from physical volumes.
- **lvcreate**: creates a logical volume in a volume group.
- **/dev/mapper**: the directory where the kernel lists LVM volumes.
- **%FREE**: a size given as a share of the free extents in the volume group.

## Lesson 3: Extending a volume online

Back to Dana's request: the application's volume is nearly full and needs another 20 GB. This is the job LVM was made for, and with it you can do it while the application keeps running. The key point is that there are two things to grow, not one. The logical volume is a container, and the filesystem inside it is a separate structure that only knows the size it was created with. Extending a volume correctly means enlarging the container first and then telling the filesystem to use the new room.

### Two layers, two steps

Think of a filing cabinet. Extending the logical volume is like replacing the cabinet with a taller one: there is now more space, but the folders inside are still arranged for the old size. Growing the filesystem is like rearranging the folders to use the extra drawers. If you do only the first step, `df` shows no change, because `df` reports the filesystem, and the filesystem has not been told. A frequent support call is exactly this: "I extended the volume but there is no more space".

### Make sure there is room in the pool

A logical volume can only grow by taking free extents from its volume group, so check them first with `vgs`. If `VFree` is smaller than what you need, add capacity to the pool. Prepare the new disk the way you did in lesson 2, with `pvcreate`, and then add it to the group with `vgextend`:

```bash
sudo pvcreate /dev/sdc
sudo vgextend vg_data /dev/sdc
```

Now `vgs` shows the larger pool. If the new disk is a virtual disk that someone enlarged in the cloud console instead of adding a second one, the sequence differs a little: the physical volume must be told about its new size with `pvresize`, and then the group has the extra extents. The rest of the procedure is identical. Nothing else has changed yet; the volumes are as big as before, and the pool has simply more to give. If you try `lvextend` with no free space, it refuses and changes nothing, so the check is for convenience, not a risk.

### Growing the volume and the filesystem

`lvextend` enlarges a logical volume. The size forms matter. With a plus sign, `-L +20G` means "add 20 GiB to what it has now". Without one, `-L 80G` means "make the total 80 GiB". And `-l +100%FREE` adds every free extent in the group. The plus sign is what separates a relative change from an absolute target, and it is the cause of mistakes. If a volume is already 50G and you type `-L 20G`, you asked for a total of 20G. `lvextend` will not shrink a volume, so it simply reports an error; shrinking is a different, risky operation with its own tools, covered in the next lesson.

The simplest and safest way to do both steps is to let LVM call the right resize tool for you with the `-r` option, short for `--resizefs`:

```bash
sudo lvextend -r -L +20G /dev/vg_data/lv_app
```

LVM detects what kind of filesystem is on the volume and grows it right after the volume. If you prefer two separate steps, or `-r` is not available, you run the filesystem's own tool afterwards. For ext4 that is `resize2fs`, which takes the **device**. For XFS it is `xfs_growfs`, which works only on a **mounted** filesystem and is normally given the **mount point**; its manual says it also accepts the device name of a mounted filesystem. `resize2fs`, by contrast, always takes the device. Passing `xfs_growfs` a device that is not mounted is a common error, and it fails.

### Why there is no downtime

The filesystem step is quick because growing is mostly bookkeeping: the tool adds new, empty blocks to the structure it already has, and does not move existing files. Both ext4 and XFS can be grown while mounted and in use. The application keeps reading and writing during the change, and a running service does not need a restart. Afterwards, confirm that the space really arrived: `lvs` shows the new volume size, and `df -h /srv/app` shows the new filesystem size and its free space. If `lvs` has the new size but `df` does not, the filesystem step was skipped.

Finish by writing down the change: who asked, which volume, the old and new size. That is the same record-keeping habit as after partitioning a disk. One more check is worth making before you tell Dana the job is done: look at what the application sees. A service that reads free space once at start-up, or a quota inside the application, may keep using the old figure until it is reloaded, so ask the owner to confirm that the new space is visible, rather than assuming that a bigger `df` means a happy application.

### In practice

- Add a new disk to the pool, then grow the volume and filesystem together and check the result:

```bash
sudo pvcreate /dev/sdc
sudo vgextend vg_data /dev/sdc
sudo lvextend -r -L +20G /dev/vg_data/lv_app
df -h /srv/app
```

- Do the same in two steps, for an ext4 filesystem:

```bash
sudo lvextend -L +20G /dev/vg_data/lv_app
sudo resize2fs /dev/vg_data/lv_app
```

- And for XFS, giving the tool the mount point:

```bash
sudo lvextend -L +20G /dev/vg_data/lv_app
sudo xfs_growfs /srv/app
```

### Common mistakes

- Extending the logical volume and forgetting the filesystem, so `df` shows no change.
- Running `xfs_growfs` on an XFS filesystem that is not mounted. It grows only mounted filesystems.
- Trying to extend when the volume group is full.
- Using `-L 20G` when you meant `-L +20G`, which asks for a total size of 20 GiB. If the volume is already larger, `lvextend` refuses with an error; it never shrinks a volume (shrinking is `lvreduce` or `lvresize`, and is risky).

### Key ideas

- Growing takes two steps: the logical volume gets more extents, then the filesystem grows to fill it.
- The volume group needs free extents; if it has none, `pvcreate` a new device and `vgextend` the group.
- `+` means add (`-L +20G`); no plus means a new total (`-L 80G`); `-l +100%FREE` takes all free extents.
- `lvextend -r` grows the filesystem in the same step and is the simplest way.
- Without `-r`, use `resize2fs` with the device for ext4, and `xfs_growfs` with the mount point of the mounted filesystem for XFS.
- ext4 and XFS grow while mounted, so the application needs no downtime.
- Verify with `lvs` and `df -h`, and record the change.

### Key terms

- **lvextend**: grows a logical volume.
- **vgextend**: adds a physical volume to a volume group.
- **resize2fs**: grows or shrinks an ext2, ext3 or ext4 filesystem.
- **xfs_growfs**: grows a mounted XFS filesystem.
- **Online resize**: growing a filesystem while it is mounted and in use.

## Lesson 4: Shrinking and its limits

Growing a volume is routine and safe. People often assume the reverse works just as well: a volume was made too large, someone wants space back, so shrink it. This lesson explains why shrinking is a different kind of operation, which filesystems allow it, and why in many cases the right move is not to shrink at all. It also covers the safe way to take a disk out of a volume group, which is often the real reason people want to shrink.

### Why shrinking is dangerous

When you grow a volume, nothing that exists is touched; the filesystem just gains empty space. When you shrink, the end of the volume is thrown away, and the data stored near the end goes with it. If you make the logical volume smaller than the filesystem on it, the filesystem still thinks it owns the missing part, and whatever lived there is destroyed. LVM does not know what the filesystem uses, so `lvreduce` on its own will cheerfully cut a volume below the data it holds when you tell it to.

The safe order is therefore the reverse of growing. First shrink the filesystem so that it fits in a smaller space, and only then shrink the volume to match. Every mistake in this order loses data.

### What each filesystem allows

The two common filesystems behave differently. **In practice, XFS is grow-only.** The `xfs_growfs` manual describes only a limited shrink, of the last allocation group, and `lvreduce` cannot do it for you, so do not plan on it. To make an XFS volume smaller you create a new, smaller volume, copy the data across and switch the mount to the new one. **ext4 can be shrunk, but only while unmounted**, which means downtime for whatever uses it. Before shrinking, ext4 also requires a filesystem check with `e2fsck -f`, which makes sure that the filesystem is consistent.

The `-r` (`--resizefs`) option on `lvreduce` performs the steps in the correct order: it checks, shrinks the filesystem and then shrinks the volume. It also asks for confirmation before it proceeds. Use it instead of shrinking by hand, since the hand method has two separate commands where one wrong number is fatal.

### Rules for a safe shrink

Look at how much data is stored with `df -h` first. A shrink can never go below the space in use, and it should not go close to it. Leave a safety margin, so that the filesystem has room to work and the application does not fill it the next day. Take a verified backup of the data before you start: a mistake, or a power failure in the middle of the operation, can leave the filesystem corrupt. Verified means that you have checked that the backup can be restored, not only that it ran.

Then ask whether you need the shrink at all. The extra space in a volume group is free to use: extents that are not allocated to a volume are there for other volumes to grow into. Leaving a volume somewhat oversized costs nothing, and it avoids the risk and the downtime. When you do want smaller, creating a new volume of the right size and moving the data is often safer than shrinking in place, because the original stays intact until the copy has been checked. A tool such as `rsync -aHAX` copies files with their permissions, links, ACLs and extended attributes, and you can run it twice, the second pass catching what changed while the first was running, before you switch the mount over in a short window.

### Taking a disk out of a volume group

The most legitimate reason to shrink is to retire a disk. For that, LVM has a better tool than shrinking. `pvmove` moves the extents from one physical volume to the others in the group while the system is running, so the application keeps working throughout. The only condition is that the remaining physical volumes have enough free extents to take the data. Once the disk is empty, `vgreduce` removes it from the group and `pvremove` erases its LVM label. The disk can then be pulled, reused or reassigned. Because the data was moved and never cut off, it is far safer than reducing volumes. While `pvmove` runs it shows progress and can be interrupted and restarted, and it can take a long time on a large disk, so run it in a session that will not drop, such as a `tmux` window, and expect the disk to be busy. The group needs enough free extents elsewhere to receive the data; if `pvmove` reports that it cannot allocate space, you have to add capacity first.

### In practice

- Check the space in use, then shrink an unmounted ext4 volume to 30 GiB with the filesystem check and `-r`:

```bash
df -h /srv/app
sudo umount /srv/app
sudo e2fsck -f /dev/vg_data/lv_app
sudo lvreduce -r -L 30G /dev/vg_data/lv_app
sudo mount /dev/vg_data/lv_app /srv/app
```

- Retire a disk from a volume group without downtime:

```bash
sudo pvmove /dev/sdb1
sudo vgreduce vg_data /dev/sdb1
sudo pvremove /dev/sdb1
```

### Common mistakes

- Using `lvreduce` without shrinking the filesystem first, which destroys the end of the filesystem.
- Planning to shrink an XFS volume in place.
- Shrinking with no backup.
- Shrinking to the exact size of the data and leaving no room to work.

### Key ideas

- Growing is safe; shrinking can destroy data if the volume ends up smaller than the filesystem.
- The correct order is: check the filesystem, shrink the filesystem, then shrink the volume.
- Treat XFS as grow-only; ext4 can be shrunk, but only unmounted.
- `lvreduce -r` performs the steps in order and asks first; prefer it to doing the steps by hand.
- Check `df`, leave a safety margin and take a verified backup before any shrink.
- An oversized volume costs little, and moving data to a new right-sized volume is often safer than shrinking.
- To retire a disk, use `pvmove`, then `vgreduce` and `pvremove`, as long as the other disks have free extents.

### Key terms

- **lvreduce**: shrinks a logical volume.
- **vgreduce**: removes a physical volume from a volume group.
- **pvmove**: moves extents from one physical volume to another.
- **pvremove**: wipes the LVM label from a device.
- **Safety margin**: free space you leave on purpose so a resize cannot cut into data.

## Lesson 5: Snapshots with LVM

Before a risky change, such as upgrading the application on app01, you want a way back. Before a backup of a busy volume, you want the files to stop changing while you copy them. A snapshot gives you both. It freezes a view of a volume at one moment, so that you can read the old state while the real volume carries on working. This lesson explains how that works without copying the whole volume, what makes a snapshot fail, and how to use one for a backup or a rollback.

### What a snapshot is

A **snapshot** is a logical volume that shows another volume, called the **origin**, exactly as it was at the moment the snapshot was made. The origin continues to work normally, and users keep writing to it. If you mount the snapshot, you see the files as they were at that moment, whatever happens to the origin afterwards. For app01 that means you can take a snapshot at five to ten on a Friday evening, upgrade the application at ten past, and still read the exact files of five to ten if the upgrade goes wrong. The snapshot is itself a logical volume, so it appears in `lvs`, has a name you choose and lives in the same volume group as its origin.

### How it works without copying everything

Taking a snapshot takes seconds, even for a very large volume, because nothing is copied at first. The classic LVM snapshot uses a technique called **copy-on-write**. When a block of the origin is about to be changed for the first time, LVM first copies the old block into the snapshot's storage, then lets the write go ahead. Reading the snapshot, LVM returns the saved old block when there is one, and the origin's block when the block has not changed.

Two consequences follow. The snapshot only needs space for the blocks that change, not for the whole volume. And each first write to a block after the snapshot costs a little extra work, so writes to the origin are slower while a snapshot exists.

### Sizing a snapshot, and what happens when it fills

You choose the snapshot's size when you create it, with `-L`, and the space is taken from the free extents of the volume group. Choose it for the amount of change you expect while the snapshot lives. A snapshot kept for the length of a one-hour backup of a lightly changing volume may need only a few gigabytes. If the changes exceed the size, the snapshot becomes invalid and is lost, and any backup in progress reading from it fails. You watch this with `lvs`, whose `Data%` column shows how full it is. This is a good reason to keep free space in your volume groups, as lesson 2 advised.

### Using a snapshot for backup

The standard backup use is to create the snapshot, mount it read-only, copy the files from it to other storage, then unmount and delete the snapshot. The backup sees a still picture, even though the application has been writing all along. For a filesystem to be consistent in the snapshot, you ideally pause the application or unmount the volume first. If you cannot, the snapshot is **crash-consistent**: it is as if the server had lost power at that instant, which journaling filesystems cope with, but an application with unflushed data may still need recovery.

Remember that a snapshot stored in the same volume group, on the same disks as the origin, is not a backup. If the disks fail, the origin and the snapshot both go. A snapshot protects against a bad change or lets you take a stable copy; it does not protect against hardware loss. The copy of the data on other storage is the backup.

For an XFS filesystem you must mount the snapshot with the `nouuid` option. A snapshot is an exact copy at creation, so it has the same UUID as the origin, and XFS refuses to mount two filesystems with the same UUID unless you tell it to ignore it.

### Rolling back with a merge

If an upgrade goes wrong, you can return the origin to the state held by the snapshot with `lvconvert --merge`. This is a **merge**. If neither the origin nor the snapshot is open, the merge starts at once. Because the origin is usually in use, the merge normally cannot happen while it is open, and LVM defers it until the origin is next activated. For a mounted volume that means unmounting, deactivating and reactivating it (`lvchange -an` then `-ay`), or rebooting. Once merged, the snapshot is removed automatically, and every change made to the origin since the snapshot is gone. Merging by accident therefore loses work, and you should be sure that rolling back is what you want.

### Clean up

Do not leave snapshots in place for weeks. They slow writes, hold extents that other volumes may need, and become invalid when they fill. Remove the snapshot as soon as the backup or the test is finished, and make that removal part of the same change record as its creation, so that nobody has to guess later whether a volume called `lv_app_snap` is still needed. To find forgotten ones, run `lvs`: a snapshot shows an `Origin` column naming the volume it was taken from, and `Data%` shows how close it is to being invalid.

### In practice

- Create a 5 GiB snapshot of `lv_app` and mount it read-only to back it up. For XFS, add `nouuid` to the mount options:

```bash
sudo lvcreate -s -L 5G -n lv_app_snap /dev/vg_data/lv_app
sudo mkdir -p /mnt/snap
sudo mount -o ro /dev/vg_data/lv_app_snap /mnt/snap
```

- Watch how full it is in the `Data%` column of `lvs`:

```bash
sudo lvs
```

- Remove it when finished:

```bash
sudo umount /mnt/snap
sudo lvremove /dev/vg_data/lv_app_snap
```

- Or, if the change failed, roll the origin back to the snapshot:

```bash
sudo lvconvert --merge /dev/vg_data/lv_app_snap
```

### Common mistakes

- Making the snapshot too small, so it fills up and is invalidated.
- Leaving snapshots in place for weeks, which slows writes and fills the group.
- Treating a snapshot as a backup.
- Merging a snapshot by accident and losing every change made since.

### Key ideas

- A snapshot is a point-in-time view of a logical volume while the origin keeps working.
- Copy-on-write saves the old block into the snapshot before the first change, so the snapshot only needs space for changed blocks.
- You set the snapshot size at creation; if changes fill it, it becomes invalid, so watch `Data%` in `lvs`.
- The volume group needs free extents to create one.
- Mount snapshots read-only for backups; XFS snapshots need `nouuid`.
- A snapshot on the same disks is not a backup.
- `lvconvert --merge` rolls the origin back and takes effect when the origin is next activated; every later change is lost.
- Remove snapshots when done because they slow writes.

### Key terms

- **Snapshot**: a point-in-time view of a logical volume.
- **Copy-on-write**: copying a block to the snapshot before it is changed in the origin.
- **Origin**: the logical volume a snapshot was taken from.
- **Merge**: rolling the origin back to the state held by a snapshot.
- **Data%**: the share of a snapshot's space that is used.

## Lesson 6: Thin provisioning, LVM RAID and recovering a VG after a missing PV

The volumes so far reserve their full size when you create them and have no protection against a failing disk. This lesson covers three features that address those gaps: thin provisioning, which allocates space only when data is written, LVM RAID, which keeps a copy of the data on a second disk, and the recovery steps for when a disk disappears from a volume group. Each solves a real problem and each comes with a way to go wrong, so pay attention to the warnings. They also depend on what you learned earlier in the module: all three work with the pools, extents and volumes of the first lessons, and nothing here replaces the habit of checking the layout with `pvs`, `vgs` and `lvs` before and after a change.

### Thin provisioning: space on demand

With an ordinary volume, a 50 GB logical volume takes 50 GB from the pool the moment it is made, even if it holds 2 GB of data. If you host many volumes, such as one per customer, that reservation wastes a great deal. **Thin provisioning** allocates blocks only when they are written.

It works with two parts. A **thin pool** is a logical volume that holds the data blocks and the metadata that keeps track of them. **Thin volumes** are then created inside the pool, each with a virtual size. The virtual sizes may add up to more than the pool really has. A thin pool of 20 GB can serve a thin volume of 50 GB, and the actual space is taken from the pool one block at a time as the filesystem writes.

Promising more than you have is called **overprovisioning**. It is safe only while real usage stays under the pool size. If the pool fills, writes to the thin volumes fail, and filesystems on them can be damaged. So you must watch the `Data%` and `Meta%` columns of `lvs`, which show how full the data and metadata areas of the pool are, and extend the pool before it fills. LVM can extend a pool automatically through its monitoring daemon `dmeventd` when two settings, `thin_pool_autoextend_threshold` and `thin_pool_autoextend_percent`, are set in `/etc/lvm/lvm.conf`. A threshold of 100 turns autoextend off (the smallest useful value is 50), and even when it is on, the volume group must have free space to give.

### LVM RAID: a copy on a second disk

An ordinary volume that spans two disks is lost if either fails. **LVM RAID** creates a logical volume with a RAID level, using the kernel's MD RAID code under LVM's control. The simplest is `raid1`, a mirror: every block is written to two disks, so the volume survives the loss of one. You make it with `lvcreate --type raid1 -m 1`, where `-m 1` means one extra copy. After creation the mirror must synchronise, copying the data to the second disk, and `lvs` shows this in the `Cpy%Sync` figure. RAID protects against a disk failing. It is not a backup: if you delete a file or the volume gets corrupted, both copies change. Software RAID in general comes in module 22.

### When a disk goes missing

If a physical volume disappears, because the disk died or a cable came loose, `vgs` and `lvs` report that a device with a given UUID cannot be found. Volumes whose extents all lie on the remaining disks may still work. Volumes with data on the missing disk do not, unless they are RAID volumes with a surviving copy.

Start by looking, and change nothing. Run `vgs` and `pvs` to see what LVM can still find and which UUID is missing. Then you can activate what is usable with `vgchange -ay --activationmode partial`, which permits the group to start even though a device is missing.

LVM also keeps text copies of every volume group's layout. The latest is in `/etc/lvm/backup` and a history is in `/etc/lvm/archive`. After you replace a failed disk, these let you recreate the physical volume with the same UUID, `pvcreate --uuid <missing-uuid> --restorefile <archive file> <new device>`, and then restore the group layout with `vgcfgrestore`. These files hold only the structure, which volumes and extents existed, and none of your file data. They can bring the layout back, but if the extents were on the dead disk, the contents are gone and must come from a backup.

One command deserves special warning. `vgreduce --removemissing --force` removes the missing disk from the group, and with it every logical volume that used the disk. Look at what it will remove before you run it, and never as a first reaction.

### In practice

- Create a thin pool and an overprovisioned thin volume, then watch usage:

```bash
sudo lvcreate -L 20G -T vg_data/pool0
sudo lvcreate -V 50G -T vg_data/pool0 -n lv_thin1
sudo lvs -o lv_name,lv_size,data_percent,metadata_percent vg_data
```

- Extend the pool before it fills:

```bash
sudo lvextend -L +10G vg_data/pool0
```

- Create a mirrored volume and check its sync progress:

```bash
sudo lvcreate --type raid1 -m 1 -L 10G -n lv_mirror vg_data
sudo lvs -a -o name,copy_percent,devices vg_data
```

- When a disk is missing, look first, then activate what you can:

```bash
sudo vgs
sudo pvs
sudo vgchange -ay --activationmode partial vg_data
```

- Replace the disk and restore the layout from the metadata archive (use the UUID that `pvs` reported as missing):

```bash
sudo pvcreate --uuid <missing-uuid> --restorefile /etc/lvm/archive/<vg-file>.vg /dev/sdd
sudo vgcfgrestore vg_data
```

### Common mistakes

- Overprovisioning a thin pool with no monitoring, then finding it full during peak load.
- Running `vgreduce --removemissing --force` before checking what it removes: it deletes logical volumes that used the missing disk.
- Expecting thin snapshots or RAID to replace backups.
- Restoring metadata onto the wrong disk, because the UUID was not checked first.

### Key ideas

- A thin pool provides space to thin volumes on demand, and thin volumes may have a larger virtual size than the pool.
- Overprovisioning works only while real use stays below the pool size; a full pool makes writes fail.
- Watch `Data%` and `Meta%` and extend the pool early; autoextend needs a threshold below 100 and free space in the group.
- LVM RAID, such as `raid1`, keeps copies on separate disks and survives a disk failure, but is not a backup.
- When a PV is missing, first look with `vgs` and `pvs`, then activate what works.
- `/etc/lvm/backup` and `/etc/lvm/archive` hold the layout so `vgcfgrestore` can rebuild it, but never the data.

### Key terms

- **Thin pool**: a logical volume that provides space to thin volumes on demand.
- **Thin volume**: a volume with a virtual size whose blocks are allocated only when written.
- **Overprovisioning**: promising more virtual space than the pool physically has.
- **LVM RAID**: logical volumes with a RAID level, such as `raid1`.
- **Metadata archive**: the saved volume group layout in `/etc/lvm/archive`, used by `vgcfgrestore`.
