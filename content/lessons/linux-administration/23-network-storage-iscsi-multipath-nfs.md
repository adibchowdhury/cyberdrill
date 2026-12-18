# Module 23: Network Storage: iSCSI, Multipath and NFS Tuning

Servers often use storage that lives on another machine. iSCSI delivers raw disks over the network, multipath keeps those disks reachable when a cable or switch fails, and NFS shares files. This module covers connecting an iSCSI initiator, multipath failover, NFSv4 options with hard and soft mounts, newer storage layers such as Stratis, VDO and ZFS, and a method for finding where storage latency comes from.

## Lesson 1: iSCSI targets and initiators

iSCSI carries SCSI commands over TCP/IP. The server that offers a disk is the **target**, and the client that uses it is the **initiator**. To the initiator, the remote disk looks like a local block device.

### Key ideas
- A target exports **LUNs** (logical unit numbers), which are block devices. Linux targets are usually built with LIO and managed with `targetcli`.
- Every node has a unique name, an **IQN** (iSCSI Qualified Name), such as `iqn.2026-12.com.example:storage1`. An initiator's name is in `/etc/iscsi/initiatorname.iscsi`.
- The default target port is TCP 3260.
- The initiator software is `open-iscsi` on Ubuntu and `iscsi-initiator-utils` on RHEL. Its daemon is `iscsid`, and the tool is `iscsiadm`.
- Steps are: **discover** the targets at an address, **log in** to one, and then use the new block device like any disk. It can be partitioned, formatted and mounted.
- The target decides who may connect, using the initiator's IQN in an access list and, often, CHAP authentication.
- iSCSI traffic is not encrypted by default. Keep it on a dedicated, isolated storage network.

### In practice
- Discover and log in (the address is a documentation example):

```bash
sudo iscsiadm -m discovery -t sendtargets -p 192.0.2.10
sudo iscsiadm -m node -T iqn.2026-12.com.example:storage1 -p 192.0.2.10 --login
sudo iscsiadm -m session
lsblk
```

- Make the login happen at boot, then log out when finished:

```bash
sudo iscsiadm -m node -T iqn.2026-12.com.example:storage1 -p 192.0.2.10 \
  --op update -n node.startup -v automatic
sudo iscsiadm -m node -T iqn.2026-12.com.example:storage1 -p 192.0.2.10 --logout
```

- In `/etc/fstab`, add `_netdev` to the mount options so the system waits for the network before mounting.

### Common mistakes
- Mounting an iSCSI disk without `_netdev`, so boot stalls when the network is not ready.
- Letting two servers mount the same LUN with an ordinary filesystem, which corrupts it. Only a cluster filesystem allows that.
- Using `/dev/sdb` names in fstab. Use UUIDs or persistent names, because device letters can change.
- Sending iSCSI over the general-purpose network.

### Key terms
- **Target**: the server that exports storage over iSCSI.
- **Initiator**: the client that connects to a target.
- **IQN**: the unique name of an iSCSI node.
- **LUN**: a logical unit, one block device exported by a target.
- **Discovery**: asking a target address which targets it offers.

## Lesson 2: Multipath and path failover

A server can reach one LUN through several paths: two network cards, two switches, two controllers. Without help, the kernel sees each path as a separate disk. Device-mapper multipath combines them into one device and survives a path failure.

### Key ideas
- Each path appears as its own device (`sdb`, `sdc`). Multipath groups paths that share a **WWID** (a unique ID for the LUN) into one device, such as `/dev/mapper/mpatha`.
- Always use the multipath device, never an individual path device, for partitions, LVM and mounts.
- The packages are `multipath-tools` on Ubuntu and `device-mapper-multipath` on RHEL. The daemon is `multipathd`, and the config file is `/etc/multipath.conf`.
- A **path group policy** sets how paths are used. `failover` uses one path and switches on failure. `multibus` spreads I/O across all paths. The right choice depends on the storage array, so follow the vendor's guidance.
- Path states appear in `multipath -ll`. A working path is `active ready`. A broken one is `failed faulty`.
- Local disks that are not multipathed should be listed in a `blacklist` section so they are left alone.
- With `no_path_retry` set to `queue`, I/O waits when all paths are gone, instead of failing. This protects data, but applications can hang.

### In practice
- Enable and start multipath, then look at the result:

```bash
sudo mpathconf --enable --with_multipathd y    # RHEL
sudo systemctl enable --now multipathd
sudo multipath -ll
```

- A short `/etc/multipath.conf`:

```text
defaults {
    user_friendly_names yes
    find_multipaths     yes
}
```

- To test failover safely, take one path down on the network side or log it out, and check that the device stays usable and the path shows `failed`:

```bash
sudo multipath -ll
sudo journalctl -u multipathd -n 20
```

### Common mistakes
- Mounting `/dev/sdb` directly while multipath also exists, so failover never happens.
- Copying the array vendor's settings from the internet without checking they fit the model and firmware.
- Using `queue` forever and then wondering why every process using the disk is stuck.
- Never testing a failover until the day a switch dies.

### Key terms
- **Multipath**: using more than one route to the same storage device.
- **WWID**: the unique identifier of a LUN, shared by all its paths.
- **Path group**: a set of paths used together.
- **Failover**: switching to a working path when one fails.
- **`/dev/mapper/mpatha`**: the combined multipath device.

## Lesson 3: NFSv4 options, Kerberos and hard versus soft mounts

NFS shares directories between Linux hosts. Version 4 uses a single TCP port (2049) and supports stronger security. How a client reacts when the server stops answering is controlled by its mount options.

### Key ideas
- NFSv4 needs only port 2049/TCP, which makes firewalling simple. NFSv3 also needs `rpcbind` and extra services.
- Select a version with `vers=4.2` or `nfsvers=4`. `mount -t nfs4` also forces version 4.
- A **hard** mount (the default) retries a failed request forever. Applications wait, which keeps data safe. A **soft** mount gives up after `retrans` retries and returns an I/O error. That can lead to silent data loss or corruption in applications that do not check errors, so use it only for data you can afford to lose.
- `timeo` (in tenths of a second) and `retrans` control retry timing. The `intr` option is obsolete and ignored on modern kernels. Processes waiting on a hard mount can be ended with a kill signal.
- By default NFS trusts the client's user IDs. **Kerberos** adds real authentication with `sec=krb5` (authentication), `krb5i` (adds integrity checks) and `krb5p` (adds encryption). It requires a Kerberos realm, a service principal for the server and client in a keytab (`/etc/krb5.keytab`), and the GSS services running.
- `exportfs -ra` re-reads `/etc/exports` on the server. `showmount -e server` lists exports through the older mount protocol, and `rpcinfo -p server` lists registered RPC services.
- Hanging `ls` on a client after the server vanished is the typical result of a hard mount with no server.

### In practice
- Mount with explicit options and check what is in effect:

```bash
sudo mount -t nfs4 -o vers=4.2,hard,timeo=600,retrans=2 nfs1.example.com:/export/data /mnt/data
nfsstat -m
```

- Mount with Kerberos integrity checking:

```bash
sudo mount -t nfs4 -o sec=krb5i nfs1.example.com:/export/data /mnt/data
```

- Investigate a server that stopped answering:

```bash
rpcinfo -p nfs1.example.com
showmount -e nfs1.example.com
ps -eo pid,stat,wchan:20,cmd | awk '$2 ~ /D/'
```

- When the server will not return, force the unmount (lazy as a last resort):

```bash
sudo umount -f /mnt/data
sudo umount -l /mnt/data
```

### Common mistakes
- Using `soft` to avoid hangs and accepting hidden corruption.
- Exporting with `no_root_squash` to a wide network.
- Forgetting that Kerberos needs working DNS names and synchronised clocks.
- Editing `/etc/exports` and not running `exportfs -ra`.

### Key terms
- **Hard mount**: a mount that retries requests forever.
- **Soft mount**: a mount that returns an error after a limited number of retries.
- **`timeo` and `retrans`**: the timeout and retry count for NFS requests.
- **Kerberos (`sec=krb5`)**: network authentication used to secure NFS.
- **Export**: a directory a server offers to NFS clients.

## Lesson 4: Stratis, VDO and ZFS overview

LVM with ext4 or XFS is the common baseline, but newer tools bundle pooling, snapshots and space saving. This lesson explains what each does so you can recognise them on a server.

### Key ideas
- **Stratis** is a storage manager in Red Hat Enterprise Linux. It builds **pools** from block devices and creates thin-provisioned XFS **filesystems** in them. The daemon is `stratisd`, the tool is `stratis`, and filesystems appear under `/dev/stratis/<pool>/<filesystem>`.
- **VDO** (Virtual Data Optimizer) saves space with deduplication and compression. In RHEL it is used as an LVM volume type (`lvcreate --type vdo`). The older standalone `vdo` command is deprecated. Savings depend heavily on the data, and VDO uses CPU and memory.
- **ZFS** (OpenZFS) combines the volume manager and filesystem. It offers pools (`zpool`), datasets (`zfs`), checksums on all data, snapshots, compression and built-in RAID-like layouts. ZFS is not part of the mainline Linux kernel because of licensing. Ubuntu ships support through `zfsutils-linux`, and other distributions install it separately.
- Availability varies by distribution and version. Check the vendor documentation before choosing one.
- None of these replaces backups.

### In practice
- A Stratis pool and filesystem on RHEL:

```bash
sudo stratis pool create pool1 /dev/sdb
sudo stratis filesystem create pool1 fs1
sudo mkdir -p /srv/fs1
sudo mount /dev/stratis/pool1/fs1 /srv/fs1
```

- A ZFS mirror, a dataset and a snapshot:

```bash
sudo zpool create tank mirror /dev/sdb /dev/sdc
sudo zfs create tank/data
sudo zfs snapshot tank/data@before-upgrade
zpool status tank
```

### Common mistakes
- Using `mkfs` or `mount` on a Stratis device by its raw name, instead of the `/dev/stratis/` path.
- Expecting large VDO savings on data that is already compressed, such as video.
- Building a ZFS pool on partitions that are really files on one disk and calling it redundant.
- Choosing a technology because it is new, and having nobody on the team who can recover it.

### Key terms
- **Stratis**: a storage manager built around pools and thin XFS filesystems.
- **Pool**: a set of devices that filesystems draw space from.
- **VDO**: a layer that deduplicates and compresses data.
- **ZFS**: a combined filesystem and volume manager.
- **Dataset**: a ZFS filesystem or volume inside a pool.

## Lesson 5: Diagnosing storage latency end to end

"The disk is slow" can mean the application, the filesystem, the device, the paths, the network or the array. Work down the layers and measure each one, rather than guessing.

### Key ideas
- **Latency** is how long one request takes. **Throughput** is how much data moves per second. A system can have plenty of throughput and terrible latency.
- Start from the symptom. Is it all requests or some? Did it start at a known time? Is one host affected or many?
- `iostat -x 1` (from the `sysstat` package) shows per-device `r_await` and `w_await` (average milliseconds per read and write), queue size and `%util`. High await with a short queue points at the device or beyond. A long queue points at too much demand.
- Processes stuck waiting for I/O show state `D`. `/proc/pressure/io` (pressure stall information, on kernels that have it) shows how much time tasks spend stalled on I/O.
- For NFS, `nfsiostat` shows per-mount round-trip times. For iSCSI and multipath, check `multipath -ll` for failed paths and `journalctl -k` for resets and timeouts.
- Network problems look like storage problems. Check packet loss and retransmits with `ping` and `ss -ti`.
- Change one thing at a time and measure again.

### In practice
- A layered checklist:

```bash
iostat -x 1 5                    # device latency and queue
cat /proc/pressure/io            # stall time
ps -eo pid,stat,wchan:20,cmd | awk '$2 ~ /D/'   # who is stuck
sudo multipath -ll               # failed paths?
sudo journalctl -k --since "30 min ago" | grep -i -E 'reset|timeout|error'
nfsiostat 5 2                    # NFS round-trip times
```

- Compare a slow host with a healthy one that uses the same storage. If only one is slow, look at that host's network, paths and load first.

### Common mistakes
- Looking only at `%util`, which can mislead on devices that handle many requests in parallel.
- Blaming the array before checking for a failed path or a network error.
- Testing with a tool that fills the cache and measuring memory, not storage.
- Making several changes at once, so nobody knows which one helped.

### Key terms
- **Latency**: the time one I/O request takes.
- **Throughput**: the amount of data transferred per second.
- **`await`**: the average time, in milliseconds, requests spend waiting and being served.
- **Queue depth**: the number of requests waiting at a device.
- **D state**: a process waiting uninterruptibly for I/O.
