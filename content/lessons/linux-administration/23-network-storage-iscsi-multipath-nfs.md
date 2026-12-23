# Module 23: Network Storage: iSCSI, Multipath and NFS Tuning

Servers often use storage that lives on another machine. iSCSI delivers raw disks over the network, multipath keeps those disks reachable when a cable or switch fails, and NFS shares files. This module covers connecting an iSCSI initiator, multipath failover, NFSv4 options with hard and soft mounts, newer storage layers such as Stratis, VDO and ZFS, and a method for finding where storage latency comes from.

## Lesson 1: iSCSI targets and initiators

A company buys a storage array, a dedicated box full of disks, and wants app01 and its sister servers to use space from it. Putting more disks inside every server is wasteful, and moving a disk from one server to another is slow. Network storage solves this: the array keeps the disks, and the servers reach them across the network. iSCSI is one of the most common ways of doing it, because it runs on ordinary Ethernet and TCP/IP. This lesson explains how iSCSI delivers a disk over the network, what the two ends are called, and the steps for connecting a Linux server to a disk that lives somewhere else.

### What iSCSI does

SCSI is an old, well-established language that computers use to send commands to disks: read these blocks, write those blocks. Normally the commands travel over a cable inside the machine. **iSCSI** wraps the same commands inside TCP/IP packets, so they can cross a network. The result is that a disk in another building behaves, to the server, like a disk attached locally. It shows up as a normal block device such as `/dev/sdb`, and you can partition it, put LVM on it, format it and mount it using the tools from the last three modules.

This is different from a shared folder. With NFS, which lesson 3 covers, the remote machine owns the filesystem and the client asks for files. With iSCSI the remote machine offers only raw blocks, and the client is the one that places a filesystem on them. The client has full control and full responsibility.

### Targets, LUNs and initiators

The two ends have fixed names. The **target** is the server that offers storage. The **initiator** is the client that uses it. app01 will be an initiator, and the storage array is the target. A target does not offer one disk; it offers a list of them, each called a **LUN**, short for logical unit number. Each LUN appears to an initiator as a separate block device. On Linux, a software target is usually built with the kernel's LIO code and managed with the `targetcli` tool, although you will often meet a hardware array with its own management page instead.

Every participant needs a unique name so that targets and initiators can recognise each other. iSCSI uses the **IQN**, the iSCSI Qualified Name, which follows a fixed pattern of the year and month the naming authority registered, its reversed domain name, and a free text part, for example `iqn.2026-12.com.example:storage1`. Your initiator's own IQN is stored in `/etc/iscsi/initiatorname.iscsi`. The target listens on TCP port 3260 by default.

### The three steps: discover, log in, use

Connecting to a LUN takes three steps. First, install the initiator software. It is `open-iscsi` on Ubuntu and `iscsi-initiator-utils` on RHEL; both give you the `iscsid` daemon and the `iscsiadm` command that does the work.

Step one is **discovery**: you ask the target's address which targets it offers. Step two is **login**: you connect to the one you want, which sets up a **session**. Step three is just using the disk: after login, the kernel creates a new block device, and you see it appear in `lsblk` as if somebody had installed a disk.

Whether the target lets you in is decided on the target. It keeps an access list of the IQNs allowed to connect, so your initiator's IQN has to be added there first, and often it also requires a username and password, a scheme called CHAP. If the login fails, the first thing to check is whether the storage administrator registered your IQN.

### Boot order, sharing and security

Because the disk sits on the network, it is not available until the network is up. If you add an iSCSI filesystem to `/etc/fstab` without care, the system may try to mount it before the network is ready, and boot will stall or fail. The mount option `_netdev` tells the system the device needs the network, so it waits. You also want the login to happen automatically at boot, which you set by changing the node's `node.startup` setting to `automatic`.

Never let two servers mount the same LUN with an ordinary filesystem such as ext4 or XFS. Each server keeps its own idea of what is on the disk, and they overwrite one another's changes, which corrupts it quickly. Only a cluster filesystem is built to be shared like that. Use a different LUN for each server unless the design says otherwise.

Last, remember that iSCSI traffic is not encrypted by default, so anyone who can see the network can read your disk's blocks. The usual protection is to keep iSCSI on its own dedicated, isolated storage network, away from ordinary traffic. This also keeps storage from competing with web traffic for bandwidth.

### In practice

- Discover and log in. The address `192.0.2.10` is a documentation example; use your target's address. After login, `iscsiadm -m session` lists the open sessions and `lsblk` shows the new disk:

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

### Key ideas

- iSCSI carries SCSI disk commands over TCP/IP, so a remote disk looks like a local block device.
- The target offers LUNs; the initiator connects to them. app01 is the initiator.
- Nodes are named by IQN, and targets listen on TCP 3260.
- The tools are `open-iscsi` or `iscsi-initiator-utils`, the `iscsid` daemon and the `iscsiadm` command.
- The steps are discover, log in, then use the new device like any disk.
- The target controls access by IQN and often CHAP.
- Use `_netdev` in fstab and automatic startup for the node so boot works.
- Never share one LUN between two servers with an ordinary filesystem, and keep iSCSI on an isolated network.

### Key terms

- **Target**: the server that exports storage over iSCSI.
- **Initiator**: the client that connects to a target.
- **IQN**: the unique name of an iSCSI node.
- **LUN**: a logical unit, one block device exported by a target.
- **Discovery**: asking a target address which targets it offers.

## Lesson 2: Multipath and path failover

The array in the last lesson is reachable by app01 over one network card, one cable and one switch. If any of those fails, the disk disappears in the middle of a write and the application stops. Serious storage designs avoid that by giving each server several independent routes to the same disk: two network cards, two switches, two controllers on the array. Having the routes is only half the job. This lesson explains what the server sees when it has several routes, and how multipath combines them into one reliable disk.

### Why several paths cause a problem

Imagine app01 has two network cards on two storage networks, each logged in to the same LUN. The array offers one disk, but the server reaches it twice. The kernel does not know that; it just finds two new block devices, say `/dev/sdb` and `/dev/sdc`, which are really the same disk seen through two routes. If you format `/dev/sdb` and mount it, nothing goes wrong until the route behind `sdb` fails. The disk vanishes even though the other route still works, and you have gained nothing from the second cable. Worse, if you accidentally wrote to both names at the same time, you would corrupt the data, since the kernel treats them as separate devices.

### How multipath combines the routes

The answer is **device-mapper multipath**, a part of the kernel's device mapper, the same layer that provides LVM volumes. A daemon called `multipathd` recognises which block devices are the same LUN and groups them into one device, such as `/dev/mapper/mpatha`. It identifies the LUN by its **WWID**, the worldwide identifier, a unique ID that the storage array assigns to the LUN and reports over every path. Devices that report the same WWID are the same disk.

From then on, the rule is simple, and it is the one most often broken: use the multipath device, and never an individual path device, for partitions, LVM and mounts. The underlying `sdb` and `sdc` still exist, but they are routes, not disks. Create the filesystem on `/dev/mapper/mpatha`, or make it an LVM physical volume, and the combined device keeps working when a route fails, because multipath simply sends the I/O down the surviving route.

The software comes in a package called `multipath-tools` on Ubuntu and `device-mapper-multipath` on RHEL. The daemon is `multipathd`, and its settings are in `/etc/multipath.conf`.

### Path states and policies

`multipath -ll` lists each multipath device with its paths and their states. A healthy path is reported as `active ready`. A broken one shows as `failed faulty`. The listing also shows how many paths there are and which group is in use, so after setting up multipath you should confirm that you see all the paths you expect.

The **path group policy** decides how the paths are used. `failover`, the default, puts each path in its own group, so one path is used at a time and the next takes over only when the first fails. `multibus` puts every path in one group and spreads the I/O across all of them to use the combined bandwidth. Which is right depends on the array, since some arrays only support certain policies, so follow the vendor's guidance for your model.

### What happens when every path is lost

Sometimes all the paths fail together, for example when the array itself goes down. The setting `no_path_retry` controls what multipath then does with the I/O. Set to a number, multipath keeps queueing the I/O for that many retries (each one a polling interval of `multipathd`) and then stops queueing, so the I/O fails. Set to `fail`, which is the default, it fails the I/O at once. Set to `queue`, it holds the requests and waits, however long it takes. Queueing protects data from errors, but processes using the disk will freeze in the uninterruptible state described in lesson 5. Pick the behaviour deliberately, knowing what each costs. A database server often prefers a clean failure it can react to; a batch job that can simply wait out a short outage may prefer to queue. The right answer is a decision for the application owner, not a default to accept without thought.

### Keeping local disks out of the way

Multipath should handle the LUNs and nothing else. Local disks, such as the system disk, have a single path and no need for it. Listing them in a `blacklist` section of `/etc/multipath.conf` makes multipath ignore them. The `find_multipaths` setting also helps. Its default, `strict`, creates a multipath device only for a LUN that multipath has set up before. With `find_multipaths yes`, a new device also becomes a multipath device once at least two paths with the same WWID have been found, so a local single-path disk is left alone. The reason to be tidy is that a local disk wrongly claimed by multipath turns into a `/dev/mapper` device, which can confuse the boot process and any tool that expected the plain device name. After editing the configuration, ask `multipathd` to reload it, and run `multipath -ll` again to confirm that only the intended LUNs are listed.

### In practice

- Enable and start multipath, then look at the result. On RHEL, `mpathconf` writes a default configuration:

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

### Key ideas

- Several routes to one LUN show up as several block devices unless multipath combines them.
- Multipath groups paths with the same WWID into one device such as `/dev/mapper/mpatha`.
- Use only the multipath device for partitions, LVM and mounts.
- The daemon is `multipathd` and the configuration is `/etc/multipath.conf`.
- `multipath -ll` shows paths as `active ready` or `failed faulty`.
- `failover` uses one path at a time; `multibus` spreads I/O across all; the array decides which is right.
- `no_path_retry queue` protects data but can freeze applications when every path is gone; the default, `fail`, does not queue.
- Blacklist local disks, and test failover before you need it.

### Key terms

- **Multipath**: using more than one route to the same storage device.
- **WWID**: the unique identifier of a LUN, shared by all its paths.
- **Path group**: a set of paths used together.
- **Failover**: switching to a working path when one fails.
- **`/dev/mapper/mpatha`**: the combined multipath device.

## Lesson 3: NFSv4 options, Kerberos and hard versus soft mounts

iSCSI gives a server a raw disk. Often, though, several servers need to share the same files: web servers reading one set of images, or users whose home directories should look the same on every machine. For that, Linux administrators use **NFS**, the Network File System, in which one server shares a directory and others mount it. The files stay on the server and are opened over the network. This lesson covers the modern version, NFSv4, how to set the options that decide what happens when the server stops answering, and how Kerberos adds real authentication.

### How NFS works and why version 4 is simpler

An NFS server publishes a directory, called an **export**, listed in `/etc/exports`. A client mounts it with the ordinary `mount` command, and from then on `/mnt/data` on the client looks like any other directory, except that every read and write travels to the server. Unlike iSCSI, the server owns the filesystem, so many clients can use it at once without corrupting it.

The older NFSv3 needs several helper services and several ports, including `rpcbind`, which tells clients which port each service is using, and that makes firewalls awkward. NFSv4 uses a single TCP port, 2049, so the firewall rule is one line. You pick a version with the `vers=4.2` option, or `nfsvers=4`, on an ordinary `nfs` mount. The older `nfs4` filesystem type, as in `mount -t nfs4`, still forces version 4, but the manual calls it an old syntax, so prefer the `vers=` option in new work. When you change `/etc/exports` on the server, run `exportfs -ra` to make it re-read the file; without that, nothing changes.

### Hard and soft mounts: what happens when the server vanishes

A network file server will sometimes be unreachable, because it is rebooting or a cable is out. The client must decide what to do with the requests it has sent. The mount option you choose decides.

A **hard** mount, which is the default, retries a failed request forever. The application simply waits, and when the server returns, the request completes and nothing is lost. A **soft** mount gives up after a number of retries and returns an I/O error to the application. That sounds friendlier, but the NFS manual page warns that a soft timeout can cause silent data corruption: an application that does not check for the error may carry on believing a write succeeded. Use `soft` only where responsiveness matters more than integrity, and the data can be lost safely. Raising `retrans` and using TCP, which NFSv4 always does, reduces the risk but does not remove it.

Two options set the timing. `timeo` is how long the client waits for a reply before retrying, in tenths of a second, and the default for TCP is 600, meaning 60 seconds. `retrans` is how many retries are made before the client reports "server not responding" and takes further action. Older guides mention `intr`, which allowed interrupting hung processes, but modern kernels ignore it; a process waiting on a hard mount can be ended with a kill signal instead.

Choosing between them is therefore a question about the data. Home directories and shared web content usually stay on `hard`, because a short outage should delay users, not damage their files. The result you will see is this: `ls` on a client hangs after the server disappeared. That is the normal behaviour of a hard mount and not a bug in the client. You find the stuck processes by their `D` state and, if the server will not return, force the mount away with `umount -f`, and as a last resort `umount -l`, a lazy unmount that detaches the mount point immediately and cleans up later.

### Authentication with Kerberos

By default, NFS trusts what the client says about who a user is: the client sends a numeric user ID, and the server believes it. Anyone who controls a client, or can pretend to be one, can claim to be any user. **Kerberos** fixes this by using a trusted third party to prove identities. The mount option `sec=` selects the level. `sec=krb5` authenticates users, `krb5i` also checks that the data was not altered in transit, and `krb5p` also encrypts it.

Kerberos is a larger project than one mount option. It needs a Kerberos realm, a service principal for the NFS server and for each client stored in a keytab file (`/etc/krb5.keytab`), and the GSS services running. It also depends on working DNS names and on clocks being in step, since Kerberos rejects requests when the client and server clocks differ by more than a few minutes (five by default in the common implementations). Plan the setup rather than trying it in the middle of a fault. Test it in the same way you would test any other mount: mount the export as an ordinary user whose ticket you have obtained, create a file, and check that it is owned by the right person on the server.

### In practice

- Mount with explicit options and check what is in effect with `nfsstat -m`:

```bash
sudo mount -t nfs4 -o vers=4.2,hard,timeo=600,retrans=2 nfs1.example.com:/export/data /mnt/data
nfsstat -m
```

- Mount with Kerberos integrity checking:

```bash
sudo mount -t nfs4 -o sec=krb5i nfs1.example.com:/export/data /mnt/data
```

- Investigate a server that stopped answering. `rpcinfo -p` lists registered RPC services, `showmount -e` lists exports through the older mount protocol, and the `ps` line shows processes stuck in the `D` state:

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

### Key ideas

- NFS shares a directory from a server; the server owns the filesystem, so many clients can use it at once.
- NFSv4 needs only TCP 2049; choose it with `vers=4.2` or `mount -t nfs4`.
- After editing `/etc/exports`, run `exportfs -ra`.
- A hard mount retries forever and protects data; a soft mount gives errors after `retrans` retries and risks silent corruption.
- `timeo` is in tenths of a second, and `intr` is ignored on modern kernels.
- Without Kerberos, the server trusts the client's user IDs; `sec=krb5`, `krb5i` and `krb5p` add authentication, integrity and encryption.
- Kerberos needs DNS, synchronised clocks, keytabs and the GSS services.
- A hanging `ls` after the server vanished is how a hard mount behaves; use `umount -f` or `-l` if needed.

### Key terms

- **Hard mount**: a mount that retries requests forever.
- **Soft mount**: a mount that returns an error after a limited number of retries.
- **`timeo` and `retrans`**: the timeout and retry count for NFS requests.
- **Kerberos (`sec=krb5`)**: network authentication used to secure NFS.
- **Export**: a directory a server offers to NFS clients.

## Lesson 4: Stratis, VDO and ZFS overview

So far, the storage stack on app01 has been partitions, LVM and a filesystem such as ext4 or XFS, each tool doing one job. That combination is the common baseline, but you will meet servers that use newer tools bundling several jobs into one: pooling disks, taking snapshots, saving space. You should recognise these when you inherit a server, understand what each one is for, and know how to approach it carefully. This lesson is an overview rather than a full course on any of them, and it builds on module 21: much of what these tools do is something you have already seen LVM do, packaged differently.

### Stratis: pools and thin filesystems

**Stratis** is a storage manager shipped with Red Hat Enterprise Linux. It aims to give you the convenience of LVM and a filesystem in a simpler interface. You give Stratis one or more block devices to create a **pool**, a set of devices that filesystems draw space from, and then create filesystems inside the pool. The filesystems are XFS and are thin provisioned, as in lesson 6 of module 21: each one has a virtual size and takes real space only as it is written.

Stratis consists of a daemon, `stratisd`, and a command-line tool, `stratis`. A filesystem appears under `/dev/stratis/<pool>/<filesystem>`, and that path is the one you mount. Stratis keeps its own metadata about the pool and hands out space itself, which is why you ask it, with `stratis filesystem list`, instead of running `lvs` or `df` on the devices and expecting the full picture. Do not use `mkfs` or `mount` on the raw underlying devices, because Stratis manages the XFS layer itself and stepping around it can damage it. Because the filesystems are thin, the pool can be overcommitted just like an LVM thin pool, so watch how full the pool is and add devices with `stratis pool add-data` before it fills.

### VDO: saving space by removing repeats

**VDO**, the Virtual Data Optimizer, reduces how much physical space data uses by two methods. **Deduplication** finds blocks that are identical and stores one copy. **Compression** shrinks the blocks that remain. In RHEL, VDO is used as a volume type of LVM, created with `lvcreate --type vdo`. The older standalone `vdo` command is deprecated, so expect to find it only on older systems.

How much you save depends entirely on the data. Virtual machine images or many copies of similar files shrink a lot. Data that is already compressed, such as video, photos and most archives, saves almost nothing. VDO also costs CPU and memory, so measure on a sample of your real data before you commit to it. A realistic test is to copy a few gigabytes of the actual data onto a trial volume and compare the logical size with the physical space the volume reports it used.

### ZFS: filesystem and volume manager in one

**ZFS**, today maintained as OpenZFS, merges the volume manager and the filesystem into a single design. You build a **pool** with `zpool` from disks arranged in layouts such as mirrors, then create **datasets** with `zfs`, which are filesystems or volumes within the pool. ZFS stores a checksum with every block of data, so it can detect corruption and, with redundancy, repair it. It also offers instant snapshots and built-in compression.

ZFS is not part of the mainline Linux kernel because of a licensing difference, so how you get it depends on the distribution. Ubuntu ships support through the `zfsutils-linux` package, and others install it separately. That also matters operationally: kernel updates and ZFS support have to keep in step, so a server that is upgraded carelessly can come back from a reboot without its pool. A mirror in ZFS works much as RAID 1 does in the next module, but because ZFS knows where every block is, it can also tell which copy is right when the two disagree, using the stored checksums.

### Choosing sensibly

The same point applies to all three. Availability and support differ by distribution and version, so check the vendor documentation for the system you run before choosing. And none of them replaces backups: a snapshot, a mirror or a checksum protects against some failures, but not against someone deleting the data or the whole server being lost. Perhaps the most important test is a human one. If nobody on the team knows how to recover a pool of a given kind at three in the morning, the novelty is a risk, not a benefit.

### In practice

- A Stratis pool and filesystem on RHEL. Notice that you mount the `/dev/stratis/` path:

```bash
sudo stratis pool create pool1 /dev/sdb
sudo stratis filesystem create pool1 fs1
sudo mkdir -p /srv/fs1
sudo mount /dev/stratis/pool1/fs1 /srv/fs1
```

- A ZFS mirror of two disks, a dataset and a snapshot, followed by a status check:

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

### Key ideas

- Stratis builds pools from block devices and creates thin XFS filesystems, managed by `stratisd` and the `stratis` tool, mounted from `/dev/stratis/<pool>/<fs>`.
- VDO saves space through deduplication and compression; in RHEL it is an LVM volume type, and savings depend heavily on the data.
- ZFS combines volume management and filesystem, with pools, datasets, checksums, snapshots and compression, and is installed separately from the mainline kernel.
- What is available differs by distribution and version.
- None of these replaces backups, and someone on the team must be able to recover them.

### Key terms

- **Stratis**: a storage manager built around pools and thin XFS filesystems.
- **Pool**: a set of devices that filesystems draw space from.
- **VDO**: a layer that deduplicates and compresses data.
- **ZFS**: a combined filesystem and volume manager.
- **Dataset**: a ZFS filesystem or volume inside a pool.

## Lesson 5: Diagnosing storage latency end to end

A user reports that the report that normally takes ten seconds now takes five minutes: "the disk is slow". That phrase could mean the application, the filesystem, the device, the paths to it, the network or the array behind it. Guessing, or changing settings at random, wastes time and can make things worse. This lesson teaches a method: start from the symptom, then work down the layers, measuring each one, until you find where the time goes.

### Latency and throughput are different things

Two words keep coming up. **Latency** is how long a single request takes, from the application asking until the data comes back. **Throughput** is how much data moves per second. They are not the same. A highway can carry thousands of cars an hour and still take a long time to cross a town if there are traffic lights. In the same way, a storage system can transfer plenty of data per second and still make every small request wait, and databases and interactive applications care about the waiting, not the bulk speed. When someone says "slow", ask which one they mean.

### Start from the symptom

Before running any tool, narrow the problem. Is every request slow, or only some? Did it start at a known time, such as after a change or a failover? Is only one host affected, or many hosts using the same storage? If one host is slow and the others are fine with the same array, then the array is not the cause; look at that host's own network, paths and load first. Questions like these are quick and often point straight at a layer.

### Measuring the device

`iostat -x 1`, from the `sysstat` package, prints per-device statistics every second. Three columns matter. `r_await` and `w_await` give the average time in milliseconds for reads and writes, including waiting in the queue. The queue size shows how many requests are waiting. And `%util` shows how busy the device is. High await with a short queue means that the device, or something beyond it such as the network or array, is answering slowly. A long queue means that too much demand has arrived for the device to keep up.

Be careful with `%util`. It records the share of time that the device had at least one request. A modern SSD or an array LUN handles many requests in parallel, so it may show 100% while still having plenty of spare capacity. Do not treat the figure as proof of saturation.

### Finding who is waiting

A process waiting for I/O shows state `D`, uninterruptible sleep, in `ps` output, which means that it cannot be interrupted until the request finishes and even a kill signal waits. Seeing many processes in `D` state means that they are stuck on storage, and the `wchan` column in the example command shows what kernel function they are sleeping in, which often names the filesystem or the NFS client. On kernels that provide it, `/proc/pressure/io` shows pressure stall information, the share of time that tasks have been stalled waiting on I/O, which is a direct measure of how much the slowness is hurting. A figure near zero says that the application is not waiting on disks at all, so the problem lies elsewhere, such as in the CPU or in the application's own code.

### Following the path outwards

If the device looks slow, follow the path outwards. For NFS, `nfsiostat` reports per-mount round-trip times, so you see whether requests are slow to be answered by the server. For iSCSI and multipath, check `multipath -ll` for failed paths, because a lost path halves your bandwidth and can cause retries, and read the kernel log with `journalctl -k` for resets and timeouts, which are the signature of a storage network or array in trouble.

Network problems frequently look like storage problems, because storage depends on the network. Packet loss makes TCP retransmit, and every retransmission adds delay. Check for loss with `ping`, and look at retransmits for a particular connection with `ss -ti`.

### One change at a time

When you have a suspect, change one thing and measure again. If you alter the mount options, fix a path and restart a service together, you will never know which action helped. Record the numbers before and after, so you can show that the change worked and hand the figures to whoever owns the array. A before-and-after pair of `iostat` samples, taken under similar load and at a similar time of day, is far more convincing than the statement that it "feels faster", and it is what lets another administrator repeat or reverse your change later.

### In practice

- A layered checklist, from device to network:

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

### Key ideas

- Latency is the time of one request; throughput is data per second; a system can be good at one and bad at the other.
- Start by narrowing the symptom: which requests, since when, how many hosts.
- `iostat -x` shows `r_await`, `w_await`, queue size and `%util`; high await with a short queue points at the device or beyond, a long queue at too much demand.
- Processes in `D` state and `/proc/pressure/io` show who is waiting on storage.
- For NFS use `nfsiostat`; for iSCSI and multipath check `multipath -ll` and the kernel log.
- Network loss and retransmits look like storage problems, so check them.
- Change one thing at a time and measure again.

### Key terms

- **Latency**: the time one I/O request takes.
- **Throughput**: the amount of data transferred per second.
- **`await`**: the average time, in milliseconds, requests spend waiting and being served.
- **Queue depth**: the number of requests waiting at a device.
- **D state**: a process waiting uninterruptibly for I/O.
