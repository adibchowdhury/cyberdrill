# Module 21: Logical Volume Management

Fixed partitions are hard to resize. Logical Volume Management (LVM) puts a flexible layer between disks and filesystems, so you can pool disks, create volumes, grow them while the system runs and take snapshots. This module explains the three LVM building blocks, how to create them, how to extend a volume and its filesystem online, why shrinking is risky, and how snapshots work.

## Lesson 1: Why LVM: physical volumes, groups and logical volumes

LVM adds a layer of abstraction. Instead of one filesystem per partition, you build volumes from a pool of storage.

{{visual:lvm-pool-grow}}

### Key ideas
- A **physical volume (PV)** is a disk or partition prepared for LVM. LVM writes a small label and metadata to it.
- A **volume group (VG)** is a pool made from one or more PVs. Its total size is the sum of its PVs.
- A **logical volume (LV)** is a slice of a volume group. You format it with a filesystem and mount it like a partition. It appears as `/dev/<vg>/<lv>`, also reachable as `/dev/mapper/<vg>-<lv>`.
- The pool is divided into **physical extents (PE)**, 4 MiB by default. A logical volume is a set of extents, and its size is always a multiple of the extent size.
- Why use LVM: grow a volume without repartitioning, spread a volume over several disks, add a disk to a pool, move data between disks while in use, and take snapshots.
- LVM does not protect against disk failure by itself. A volume that spans several disks is lost if one of them fails, unless you add RAID underneath or use LVM's own RAID types.
- Many distributions use LVM by default for the system disk. Red Hat Enterprise Linux installs usually have a volume group called `rhel` and Ubuntu server installs often use `ubuntu-vg`.
- Naming helps. Choose volume group and logical volume names that describe the purpose, such as `vg_data` and `lv_finance`.
- The tools all start with `pv`, `vg` or `lv`. Each layer has `display` (long), `s` (short, like `pvs`) and `scan` commands.

### In practice
- Read the current layout:

```bash
sudo pvs
sudo vgs
sudo lvs
lsblk
```

- Show details of one layer:

```bash
sudo vgdisplay vg_data
sudo lvdisplay /dev/vg_data/lv_finance
```

- Look at the free space in a group (`VFree` in the output):

```bash
sudo vgs -o vg_name,vg_size,vg_free
```

### Common mistakes
- Confusing the layers. A PV is a disk, a VG is a pool and an LV is the volume you use.
- Assuming LVM gives redundancy. It does not by default.
- Forgetting that a volume group with no free extents cannot give more space to a logical volume.
- Using one huge logical volume for everything so nothing can be managed separately.

### Key terms
- **PV (physical volume)**: a disk or partition used by LVM.
- **VG (volume group)**: a pool of storage made from PVs.
- **LV (logical volume)**: a volume carved from a VG, used like a partition.
- **PE (physical extent)**: the unit LVM allocates, 4 MiB by default.
- **Device mapper**: the kernel layer that provides LVM volumes.

## Lesson 2: Creating PVs, VGs and LVs

Building a volume takes four commands, in order: `pvcreate`, `vgcreate`, `lvcreate` and `mkfs`.

### Key ideas
- `pvcreate /dev/sdb1` marks a partition or whole disk as a physical volume. It can use a whole disk (`/dev/sdc`) or a partition. If you partition, use a partition type for Linux LVM.
- `vgcreate vg_data /dev/sdb1` creates a volume group from one or more PVs. `vgextend` adds more later.
- `lvcreate -L 20G -n lv_app vg_data` creates a logical volume of 20 GiB. `-l 100%FREE` uses all remaining space, and `-l 50%VG` uses half the group.
- Capital `-L` takes a size, lowercase `-l` takes a number of extents or a percentage.
- A logical volume has no filesystem yet. Create one with `mkfs` on `/dev/vg_data/lv_app`, then mount it.
- For a permanent mount, put the filesystem's UUID in `/etc/fstab` as in module 20, or use the `/dev/mapper/` path, which is stable.
- LVM commands need root. Run `pvs`, `vgs` and `lvs` before and after each step to see the change.
- `pvcreate` refuses a device that already has a filesystem signature unless you answer a prompt or use `-f`. That is a safety check, so confirm the device first.
- Removal runs the other way: unmount, `lvremove`, `vgremove`, `pvremove`. Removing a logical volume destroys its data.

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

- Check each layer:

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

### Key terms
- **pvcreate**: prepares a device as a physical volume.
- **vgcreate**: creates a volume group from physical volumes.
- **lvcreate**: creates a logical volume in a volume group.
- **/dev/mapper**: the directory where the kernel lists LVM volumes.
- **%FREE**: a size given as a share of the free extents in the volume group.

## Lesson 3: Extending a volume online

Growing a logical volume while it is mounted and in use is the most common reason to use LVM.

### Key ideas
- Growing takes two layers: first the logical volume gets more extents, then the filesystem is grown to fill the larger volume.
- If the volume group has no free space, add a disk first: `pvcreate` the new device and `vgextend` the group with it.
- `lvextend -L +20G /dev/vg_data/lv_app` adds 20 GiB. `-L 80G` sets a new total of 80 GiB. `-l +100%FREE` uses every free extent.
- `lvextend -r` (`--resizefs`) grows the filesystem in the same step by calling the right tool. It is the simplest and safest way.
- Without `-r`, grow the filesystem yourself: `resize2fs /dev/vg_data/lv_app` for ext4, `xfs_growfs /srv/app` for XFS. The XFS tool takes the **mount point**, and ext4's takes the device.
- ext4 and XFS can both grow while mounted, so there is no downtime for the application.
- Check before and after with `lvs`, `df -h` and, for the filesystem, the free space in `df`.
- A running service does not need a restart, but check that space is actually available to it.
- Always confirm there is free space in the volume group first. `lvextend` fails safely if there is not.
- Record the change: who asked, which volume, the old and new size.

### In practice
- Add a new disk to the pool, then grow the volume and filesystem together:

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

- And for XFS:

```bash
sudo lvextend -L +20G /dev/vg_data/lv_app
sudo xfs_growfs /srv/app
```

### Common mistakes
- Extending the logical volume and forgetting the filesystem, so `df` shows no change.
- Giving `xfs_growfs` the device instead of the mount point.
- Trying to extend when the volume group is full.
- Using `-L 20G` when you meant `-L +20G`, which asks for a total size of 20 GiB. If the volume is already larger, `lvextend` refuses with an error; it never shrinks a volume (shrinking is `lvreduce` or `lvresize`, and is risky).

### Key terms
- **lvextend**: grows a logical volume.
- **vgextend**: adds a physical volume to a volume group.
- **resize2fs**: grows or shrinks an ext2, ext3 or ext4 filesystem.
- **xfs_growfs**: grows a mounted XFS filesystem.
- **Online resize**: growing a filesystem while it is mounted and in use.

## Lesson 4: Shrinking and its limits

Shrinking is possible with some filesystems, but it carries real risk and usually needs downtime.

### Key ideas
- Growing is routine. Shrinking is dangerous: if the logical volume is made smaller than the filesystem, data is lost.
- **XFS cannot be shrunk.** To make an XFS volume smaller you create a new, smaller volume, copy the data and swap them.
- **ext4 can be shrunk only while unmounted.** The order is the reverse of growing: check the filesystem, shrink the filesystem, then shrink the logical volume.
- `lvreduce -r` (`--resizefs`) does the filesystem and volume steps in the right order, and it asks before it proceeds. Use it rather than shrinking by hand.
- A shrink can never go below the data in use. Check `df` first and leave a safety margin.
- Take a verified backup before any shrink. A mistake or a power cut mid-operation can corrupt the filesystem.
- Often the better answer is not to shrink. Move the data to a new volume of the right size, or leave the extra space until it is needed.
- Freed extents return to the volume group, where other volumes or `vgreduce` can use them. To remove a disk from a group, move its data first with `pvmove` and then run `vgreduce`.
- `pvmove /dev/sdb1` moves the extents off a disk while the system is running, so you can retire a disk without downtime, as long as the other physical volumes in the group have enough free extents to receive the data.

### In practice
- Check how much data is used before shrinking, then shrink an unmounted ext4 volume to 30 GiB:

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
- Attempting to shrink XFS.
- Shrinking with no backup.
- Shrinking to the exact size of the data and leaving no room to work.

### Key terms
- **lvreduce**: shrinks a logical volume.
- **vgreduce**: removes a physical volume from a volume group.
- **pvmove**: moves extents from one physical volume to another.
- **pvremove**: wipes the LVM label from a device.
- **Safety margin**: free space you leave on purpose so a resize cannot cut into data.

## Lesson 5: Snapshots with LVM

A snapshot freezes a view of a volume at one moment. It is useful for backups and for a safe point before a risky change.

### Key ideas
- A **snapshot** is a logical volume that shows the origin volume as it was when the snapshot was taken. The origin keeps working normally.
- A classic LVM snapshot uses copy-on-write. When a block in the origin changes, the old block is copied into the snapshot first. The snapshot needs space only for the blocks that change.
- You choose the snapshot's size when you create it. If changes fill it, the snapshot becomes invalid and is lost. Size it for the changes you expect while it exists, and watch its usage in `lvs`.
- The volume group needs free extents for the snapshot. This is a reason to keep some space unallocated.
- Use cases: take a consistent backup of a busy volume, then delete the snapshot; test an upgrade and roll back if it fails.
- A snapshot on the same disks as the origin is not a backup. If the disk fails, both are lost. Copy the data to other storage.
- **Merge** rolls the origin back to the snapshot: `lvconvert --merge`. The merge happens when the origin is next activated, which for a mounted volume means after it is deactivated and activated again (for example, unmount and `lvchange -an` then `-ay`) or after a reboot. If the origin or snapshot is open, LVM defers the merge until then. The snapshot is removed once it is merged.
- Snapshots slow writes to the origin while they exist, so remove them when you are done.
- For a filesystem snapshot to be consistent, quiesce the application or unmount first if you can, or accept a crash-consistent copy.

### In practice
- Create a 5 GiB snapshot, and mount it read-only to back it up:

```bash
sudo lvcreate -s -L 5G -n lv_app_snap /dev/vg_data/lv_app
sudo mkdir -p /mnt/snap
sudo mount -o ro /dev/vg_data/lv_app_snap /mnt/snap
```

For XFS, add `nouuid` to the mount options, because the snapshot has the same UUID as the origin.

- Watch how full it is (see `Data%`):

```bash
sudo lvs
```

- Remove it when finished, or roll the origin back to it:

```bash
sudo umount /mnt/snap
sudo lvremove /dev/vg_data/lv_app_snap
```

```bash
sudo lvconvert --merge /dev/vg_data/lv_app_snap
```

### Common mistakes
- Making the snapshot too small, so it fills up and is invalidated.
- Leaving snapshots in place for weeks, which slows writes and fills the group.
- Treating a snapshot as a backup.
- Merging a snapshot by accident and losing every change made since.

### Key terms
- **Snapshot**: a point-in-time view of a logical volume.
- **Copy-on-write**: copying a block to the snapshot before it is changed in the origin.
- **Origin**: the logical volume a snapshot was taken from.
- **Merge**: rolling the origin back to the state held by a snapshot.
- **Data%**: the share of a snapshot's space that is used.

## Lesson 6: Thin provisioning, LVM RAID and recovering a VG after a missing PV

Plain logical volumes reserve their full size up front and have no redundancy. Thin pools use space only as it is written, LVM RAID mirrors data across disks, and metadata backups help you recover when a disk goes missing.

### Key ideas
- A **thin pool** is a logical volume that holds data and metadata. **Thin volumes** are created inside it with a virtual size that can be larger than the pool. Blocks are allocated from the pool only when written.
- Giving out more virtual space than the pool holds is **overprovisioning**. It works while real usage stays below the pool size. If the pool fills, writes fail and filesystems on thin volumes can be damaged, so watch `Data%` and `Meta%` in `lvs` and extend the pool before it fills.
- LVM can extend a thin pool automatically through the monitoring daemon (`dmeventd`) when `thin_pool_autoextend_threshold` and `thin_pool_autoextend_percent` are set in `/etc/lvm/lvm.conf`. The default threshold of 100 means autoextend is off, and the volume group still needs free space.
- **LVM RAID** creates a logical volume with a RAID level, such as `raid1` for a mirror, using the kernel's MD RAID code. It protects against the loss of a disk but is not a backup.
- If a physical volume disappears, `vgs` and `lvs` report that a device with a given UUID cannot be found. Volumes that lived only on the remaining disks may still work. Volumes with data on the missing disk do not, unless they are RAID.
- LVM keeps a metadata copy of each volume group in `/etc/lvm/backup` (latest) and `/etc/lvm/archive` (history). These let you rebuild the layout after replacing a disk, but they hold no file data.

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

### Key terms
- **Thin pool**: a logical volume that provides space to thin volumes on demand.
- **Thin volume**: a volume with a virtual size whose blocks are allocated only when written.
- **Overprovisioning**: promising more virtual space than the pool physically has.
- **LVM RAID**: logical volumes with a RAID level, such as `raid1`.
- **Metadata archive**: the saved volume group layout in `/etc/lvm/archive`, used by `vgcfgrestore`.
