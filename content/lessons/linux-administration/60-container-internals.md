# Module 60: Container Internals

A container is not a small virtual machine. It is an ordinary Linux process that the kernel has fenced in: namespaces limit what it can see, cgroups limit what it can use, capabilities and seccomp limit what it can do, and a layered file system gives it its own root directory. Knowing these pieces lets you debug containers from the host when their own tools and logs have nothing to say. This module covers each piece in turn and ends with a host-side debugging routine. The examples use commands available on current Ubuntu and RHEL-family systems; cgroup v2 is the default on both.

## Lesson 1: Namespaces with unshare, lsns and nsenter

Suppose a container named `web` is running nginx, and something is wrong with its network. Inside the container there is no `ip` command, no `ps`, and no shell, because the image was built small. You still need to see what the container sees. Namespaces are the kernel feature that makes a container look like its own machine, and the tools in this lesson let you create one by hand, list the ones on your host and step into one from the outside. By the end you should be able to explain what each namespace type isolates, start a process in new namespaces, and run host tools inside a running container's namespaces.

### What a namespace isolates

A namespace gives a process its own private view of one kind of system resource. A container is simply a process placed in a set of new namespaces, one for each kind of resource. Linux has several kinds.

| Namespace | What the process sees privately |
| --- | --- |
| mnt | Its own set of mount points, so its own file system tree |
| pid | Its own process IDs, starting again at 1 |
| net | Its own network interfaces, routes and port numbers |
| uts | Its own hostname |
| ipc | Its own shared memory and message queues |
| user | Its own user and group IDs |
| cgroup | Its own view of the cgroup tree |

Newer kernels also have a **time** namespace. Take the pid namespace as an example. Inside a new one, the first process is PID 1 and it cannot see any process outside. The host, however, still sees that same process, under a different, ordinary PID. Nothing is hidden from the host. This is why you can always debug a container from the host, and why mixing up the two numbers is a classic mistake.

The **user namespace** deserves special mention because it maps IDs. Root inside the container can be an ordinary, unprivileged user on the host. This is exactly how the rootless Podman containers of module 58 work.

### Finding the namespaces of a process

Every process has links to its namespaces in `/proc/<pid>/ns/`. Each link names a namespace type and shows an inode number. Two processes that show the same inode number for the same type share that namespace. If a container process and your shell show different numbers for `net`, they have different networks; if they show the same, they share one.

The `lsns` command reads this information for the whole host and lists every namespace, which type it is, how many processes use it and which process created it. With `-t net` it shows only network namespaces. This is a good first step when you are asked "how many containers are running here, and is this process inside one?"

### Creating namespaces with unshare

`unshare` starts a command in new namespaces, which lets you see what a container does without any container software. Run `sudo unshare --pid --fork --mount-proc bash` and you get a shell in a new pid namespace. Two of the options need explaining. `--fork` makes `bash` a child of `unshare`, which is needed so that it becomes PID 1 of the new namespace. `--mount-proc` mounts a fresh `/proc` for it, because `ps` reads `/proc`, and without a new one it would still display the host's processes. Run `ps aux` inside and you see only two or three processes, with `bash` as PID 1. That is all a "container" has to be.

Namespaces also work without root. With `-U` (`--user`), a normal user can create a user namespace where they appear as root: `unshare -Ur id` prints `uid=0(root)`, although the process has no extra power on the host. Some distributions restrict this by policy, so it may fail on a hardened system.

### Entering a container's namespaces with nsenter

`unshare` creates namespaces, and `nsenter` joins existing ones. It runs a command in the namespaces of another process. This is the debugging tool for the problem in the opening paragraph. First find the container's PID on the host, which the engine knows: `podman inspect --format '{{.State.Pid}}' web` prints it. Then `nsenter --target <pid> --net ip addr` runs the host's `ip` command inside the container's network namespace. The container needs no `ip` tool, because the program comes from the host and only its view of the network is the container's.

The word to remember is that `nsenter` runs the host's binary. If you enter only the network namespace, the program still sees the host's files. To read the container's files you also have to enter its mount namespace with `--mount`. You can combine the options, as in the last example below, to get a view very close to being inside the container.

### Namespaces are not a security boundary alone

Namespaces change what a process can see. They do not by themselves stop it from doing harmful things, and they all share one kernel. A bug in that kernel affects every container. That is why capabilities, seccomp and SELinux, which the next lessons cover, are layered on top. Consider a process that runs as root inside a container with its own pid and mount namespaces. It cannot see the host's processes or files, but if it holds enough privilege it may still load a kernel module, change the clock or open a raw network socket, because those requests go to the one shared kernel and not to a private copy. Hiding things is not the same as forbidding things, so a well-run container is restricted in both ways.

### In practice

Start a shell with its own PID and mount namespace:

```bash
sudo unshare --pid --fork --mount-proc bash
ps aux
exit
```

`ps aux` inside lists only the new shell and `ps`, with the shell as PID 1.

List namespaces on the host and find the ones a process uses:

```bash
sudo lsns
sudo lsns -t net
ls -l /proc/<pid>/ns/
```

Find a container's host PID and enter its namespaces, using the host's own tools:

```bash
podman inspect --format '{{.State.Pid}}' web
sudo nsenter --target <pid> --net ip addr
sudo nsenter --target <pid> --mount --uts --ipc --net --pid ps aux
```

The first `nsenter` shows the container's network interfaces and addresses. The second joins five namespaces at once, so `ps aux` lists the container's own processes, with the numbering the container uses.

Try a user namespace as a normal user, where you appear as root: `unshare -Ur id`.

### Common mistakes

- Believing a container has its own kernel. It shares the host's kernel, so a kernel bug affects both.
- Reading `ps` inside the container and forgetting the host sees different PIDs.
- Using `nsenter --target` with the wrong PID, such as the `podman` or `containerd-shim` process rather than the container's own process.
- Forgetting that `nsenter` runs the host's binary in the container's namespaces, so `--mount` is needed to see the container's file system.

### Key ideas

- A container is a process in a set of new namespaces: mnt, pid, net, uts, ipc, user and cgroup.
- The host sees every container process under its normal PID.
- `/proc/<pid>/ns/` links show which namespaces a process uses, and `lsns` lists them.
- `unshare` creates namespaces, `nsenter` joins them, and the program that runs comes from the host.
- Namespaces control visibility, not privilege, so other protections are layered on top.

### Key terms

- **Namespace**: a kernel feature that gives a process a private view of a system resource.
- **`unshare`**: a command that runs a program in new namespaces.
- **`nsenter`**: a command that runs a program inside the namespaces of another process.
- **User namespace**: a namespace that remaps user and group IDs.

## Lesson 2: cgroup v2 controllers behind containers

A container that runs fine for an hour and then vanishes, with no error in its logs, is one of the most confusing problems in container work. The usual cause is a resource limit. Where namespaces control what a process sees, control groups (cgroups) control what it can use: CPU time, memory, number of processes and disk I/O. By the end of this lesson you should be able to find a container's cgroup, read its limits and counters, tell a memory kill from CPU throttling, and set limits when you start a container.

### The cgroup v2 tree

cgroup v2 organises everything in one tree, mounted at `/sys/fs/cgroup`. Each directory in it is a cgroup, a group of processes, and every process belongs to exactly one. You can confirm that a machine uses v2 with `stat -fc %T /sys/fs/cgroup`, which prints `cgroup2fs`. On a v1 system the layout and the file names are different, so a v1 tutorial will mislead you on a v2 host.

A directory by itself limits nothing. **Controllers** apply the limits, and the common ones are `cpu`, `memory`, `io` and `pids`. A parent cgroup must enable a controller for its children, through the file `cgroup.subtree_control`. You rarely do this by hand, because systemd and the container engines do it. With systemd, every service and every container gets a cgroup under a **slice**, and the tools `systemd-cgls` (show the tree) and `systemd-cgtop` (show live usage) let you browse it.

### The files that matter

Inside a cgroup directory the files are the interface. For memory, `memory.max` is the hard limit, `memory.current` is the current use, and `memory.events` holds counters, including `oom_kill`, which counts processes killed for exceeding the limit. For CPU, `cpu.max` holds a quota and a period in microseconds, so `50000 100000` means 50,000 microseconds of CPU in every 100,000, which is half a CPU. `cpu.stat` counts how often the group was throttled. `pids.max` and `pids.current` limit and count the processes, which stops a fork bomb inside one container from taking down the host.

Why does the hierarchy matter? Limits in a parent apply to everything below it. If a slice has a memory limit of 2 GB, all the containers in it together cannot exceed 2 GB, even if each container's own limit is higher. So when a container is killed and its own `memory.max` is nowhere near reached, look at the cgroups above it. On a systemd host, `systemd-cgls` shows which slice the container sits in, and `systemctl show` on that slice shows its limits.

### Two different failures: killing and throttling

The two most important limits behave very differently, and confusing them wastes hours.

When a container goes over `memory.max` and the kernel cannot free memory, the kernel's **OOM killer** kills a process in that cgroup. The process dies instantly, so the application writes no log. The container often just exits with code 137, which is 128 plus signal 9. The evidence is in `memory.events`, where `oom_kill` has gone up, and in the kernel log.

CPU limits do not kill. They **throttle**: when the group has used its quota for the period, its processes simply wait until the next period. The application becomes slow but stays alive. High values of `nr_throttled` and `throttled_usec` in `cpu.stat` mean the container wants more CPU than it was given. If a container is slow, look for throttling; if it disappeared, look for an OOM kill.

You can watch both failures happen. Run a container with `--memory 64m` and ask it to use more, and `podman ps -a` soon shows it exited with 137, while `memory.events` for its cgroup (or the kernel log) records the kill. Run another with `--cpus 0.2` and a busy loop, and it stays running but `cpu.stat` shows `nr_throttled` climbing and `podman stats` never reports more than about 20 percent CPU. Trying both once on a test machine makes the real incident much easier to recognise later.

### Setting limits

The container engines expose these controls as options. `--memory 128m` sets `memory.max`, `--cpus 0.5` sets the CPU quota to half a CPU, and `--pids-limit 100` sets `pids.max`. Choose them from measurement rather than guesswork. A memory limit below what the application needs at start-up makes it die during initialisation, which looks like a broken image. For an ordinary command outside a container, `systemd-run --scope` with properties such as `MemoryMax` and `CPUQuota` creates a temporary cgroup with limits, which is useful for testing.

### In practice

Confirm cgroup v2 and look at the tree:

```bash
stat -fc %T /sys/fs/cgroup
cat /sys/fs/cgroup/cgroup.controllers
systemd-cgls --no-pager | head -40
```

Find the cgroup of a container's main process:

```bash
cat /proc/<pid>/cgroup
```

On v2 the output is one line such as `0::/user.slice/...`, and the part after `0::` is the path under `/sys/fs/cgroup`.

Read its limits and counters:

```bash
cd /sys/fs/cgroup/<path>
cat memory.max memory.current memory.events
cat cpu.max cpu.stat
cat pids.max pids.current
```

Run a container with limits and watch it:

```bash
podman run -d --name limited --memory 128m --cpus 0.5 --pids-limit 100 docker.io/library/nginx
podman stats --no-stream limited
```

Limit an ordinary command with a transient systemd unit. The test program tries to use 200 MB while limited to 100 MB:

```bash
sudo systemd-run --scope -p MemoryMax=100M -p CPUQuota=50% stress-ng --vm 1 --vm-bytes 200M --timeout 10s
```

### Common mistakes

- Looking only for an application error when the container was OOM-killed. Check `memory.events` and the kernel log with `journalctl -k | grep -i oom`.
- Setting `--memory` below what the application needs at start-up, so it dies during initialisation.
- Reading a v1 tutorial on a v2 system. Files such as `memory.limit_in_bytes` do not exist in v2.
- Confusing a CPU limit (throttling) with a memory limit (killing).

### Key ideas

- cgroup v2 is one tree at `/sys/fs/cgroup`; each process belongs to one cgroup, and controllers apply limits.
- `memory.max`, `memory.current`, `memory.events`, `cpu.max`, `cpu.stat` and `pids.max` are the files to know.
- Going over the memory limit gets a process killed, often with exit code 137 and no log.
- Going over the CPU limit throttles the process and makes it slow.
- `--memory`, `--cpus` and `--pids-limit` set these limits for containers.

### Key terms

- **cgroup**: a kernel mechanism that groups processes and limits their resource use.
- **Controller**: the part of a cgroup that limits one resource, such as `memory`.
- **`memory.max`**: the cgroup v2 file holding the hard memory limit.
- **OOM killer**: the kernel feature that kills a process when memory cannot be freed.

## Lesson 3: Capabilities, seccomp and SELinux labels on containers

Namespaces hide things from a container and cgroups cap what it uses, but neither stops a process from asking the kernel to do something dangerous. Inside a container the application typically runs as a user, often root, and root inside a container can still make powerful requests unless something prevents it. Three more mechanisms narrow what the process may do: capabilities, seccomp and SELinux. By the end of this lesson you should be able to explain what each one controls, start a container with a minimal set of privileges, and diagnose the "permission denied" errors they cause.

### Capabilities: splitting up root

Traditionally "root" meant all or nothing. Linux divides root's power into about forty **capabilities**, each one a single privilege. `CAP_NET_BIND_SERVICE` lets a process bind to ports below 1024. `CAP_CHOWN` lets it change file owners. `CAP_SYS_ADMIN` covers a very broad set of privileged operations and is best thought of as nearly root. A container starts with a small default set of capabilities, not the full list.

The principle is to give a process only what it needs. A web server that must listen on port 80 needs one capability, so the safe pattern is `--cap-drop=ALL --cap-add=NET_BIND_SERVICE`: remove everything, then add that one back. The opposite is `--privileged`, which grants all capabilities and access to the host's devices. It turns most protections off, and people often use it to make an error vanish. Treat it as a last resort and look for the one capability that is actually missing.

### seccomp: filtering system calls

Every request a program makes to the kernel is a system call. **seccomp** is a kernel filter that restricts which system calls a process may make. The container engine applies a default profile that blocks dozens of risky calls. If a program in the container uses one of them, the call fails with an error such as `Operation not permitted`, even though the same program works on the host, which has no filter.

That asymmetry is a useful diagnostic. If a program works on the host and fails in a container with `Operation not permitted`, suspect seccomp or a missing capability. You can test seccomp by running the container once with `--security-opt seccomp=unconfined`, which turns the filter off. Use that for diagnosis only. If the problem disappears, you know the cause, and you can then look for a narrower fix instead of leaving the protection off.

### SELinux and AppArmor: labels and profiles

On RHEL, Fedora and their relatives, **SELinux** gives every process and every file a label. A container process runs with the type `container_t`, and policy lets it access only files labelled for containers. On Ubuntu, AppArmor does a similar job with a profile such as `docker-default`.

The common symptom is a bind mount that gives `Permission denied` even though the owner and mode look right and even for root. The host directory has the wrong label. The volume suffixes from module 58 fix it: `:Z` relabels the directory for this one container, and `:z` relabels it so that several containers can share it. The audit log tells you what was denied: `ausearch -m avc` lists the SELinux denials.

Putting the pieces together on one failing case helps. Suppose a database container starts but cannot write to its data directory, a bind mount from `/srv/db`. The error is `Permission denied`. First check ordinary permissions and ownership, which is the cheap check. If they look right and the host runs SELinux, the next suspect is the label, so run `ls -ldZ /srv/db` and look for a container-related type. If the label is wrong, add `:Z` to the mount, and run the container again. At no point is `--privileged` needed, and at no point was SELinux turned off.

### Defence in depth

A related option, `no-new-privileges`, stops a process from gaining more privilege through setuid binaries. And where you can, run the container as a non-root user. Capabilities, seccomp and labels reduce the damage a compromised process can do, but a process that is not root to begin with has far less to abuse. Think of these as layers, none of which you should remove just to make a problem go away. When you do have to relax one, relax it narrowly and write down why. Adding one capability for a web server on port 80 is a small, explainable exception, whereas `--privileged` is a decision to give the container the host.

### In practice

Read a process's capabilities from the host and decode the bitmask:

```bash
grep Cap /proc/<pid>/status
capsh --decode=00000000a80425fb
```

The `Cap` lines show capability sets as hexadecimal numbers. `capsh --decode` turns one into the names, so you can see exactly what a process holds.

Run a container with a minimal capability set:

```bash
podman run --rm --cap-drop=ALL --cap-add=NET_BIND_SERVICE --security-opt no-new-privileges docker.io/library/nginx
```

See the SELinux label of a container process and fix a bind mount:

```bash
ps -eZ | grep container_t
ls -ldZ /srv/data
podman run --rm -v /srv/data:/data:Z docker.io/library/alpine ls /data
```

The first command lists processes labelled `container_t`. The second shows the label on the host directory. The third mounts the directory with `:Z` so it is relabelled for the container, and lists it.

When a bind mount is denied, look for the cause in the audit log:

```bash
sudo ausearch -m avc -ts recent
sudo journalctl -t setroubleshoot
```

Check whether seccomp is the cause by testing once with it off, never as a permanent fix:

```bash
podman run --rm --security-opt seccomp=unconfined docker.io/library/alpine <command>
```

### Common mistakes

- Using `--privileged` to make an error go away instead of finding the one capability or label needed.
- Turning SELinux off. Use `ausearch` and a correct label (`:Z`, or `semanage fcontext` and `restorecon`) instead.
- Applying `:Z` to a system directory such as `/home` or `/etc`, which relabels it for the container and can break other services.
- Assuming "root in the container" is harmless or "root on the host". Its power depends on the capabilities and user namespace.

### Key ideas

- Capabilities split root's power into pieces; containers start with a small set, and you should drop all and add only what is needed.
- seccomp blocks risky system calls, producing `Operation not permitted`; test with it off only to diagnose.
- SELinux labels processes (`container_t`) and files; `:Z` and `:z` relabel bind mounts, and AppArmor does the same job on Ubuntu.
- `ausearch -m avc` shows SELinux denials.
- Avoid `--privileged`, use `no-new-privileges`, and run as a non-root user where possible.

### Key terms

- **Capability**: one slice of root's power, which can be granted or removed separately.
- **seccomp**: a kernel filter that restricts which system calls a process can make.
- **`container_t`**: the SELinux type of most container processes.
- **`:z` / `:Z`**: volume options that relabel a bind mount for container access.

## Lesson 4: OverlayFS and image layers on disk

Where does a container's data actually live? Anyone who has run a container knows files written inside it disappear when it is removed, and that `/var` sometimes fills up for no obvious reason. Both facts follow from how the container's file system is built. A container image is a stack of read-only layers, and when the container runs, the kernel merges them with a thin writable layer on top, using OverlayFS. By the end of this lesson you should be able to describe how that works, find the layers on disk, explain why deleting a file in a later build step does not shrink an image, and find and reclaim the space containers use.

### Layers and how they are merged

Each instruction in a build that changes the file system produces a **layer**, which is a set of file additions and deletions. Layers are stored once and shared between images and containers, so ten images built on the same base store that base once.

**OverlayFS** is the kernel file system that merges several directories into one view. Its pieces have fixed names. The read-only layers are the `lowerdir`. The container's own writable layer is the `upperdir`. A `workdir` is scratch space the file system needs for its own bookkeeping. The merged result is what the container sees as `/`. Docker's `overlay2` driver and Podman's `overlay` driver are both OverlayFS.

### Copy-on-write

What happens when the container reads or changes a file? Reading is simple: the file comes from the highest layer that has it. Writing to a file that exists only in a lower layer triggers **copy-on-write**: the kernel first copies the whole file into the upper layer and then changes the copy. The lower layer is never modified, which is exactly why it can be shared safely by many containers. Deleting a file that lives in a lower layer does not remove it. Instead the upper layer receives a **whiteout**, a special marker that hides the file in the merged view.

Two practical consequences follow. Everything the container writes to its own file system lives in the upper layer and **disappears with the container**, so data that must survive belongs in a volume or bind mount. And image layers are permanent in the same way: if one build step adds a 500 MB download and a later step deletes it, the image is still 500 MB larger, because the earlier layer still holds the file and the later layer only hides it. Build files therefore download, use and delete in a single step.

### Where it lives and why disks fill

Rootful Podman keeps its data under `/var/lib/containers/storage/`, rootless Podman under `~/.local/share/containers/storage/`, and Docker under `/var/lib/docker/`. Because these directories hold every image and every container's writable layer, they are the usual suspects when a disk fills. Heavy writing to the container layer is also slow compared with a volume. A classic case: an application inside a container writes its log to a file instead of to standard output, the file grows without limit in the writable layer, and `/var` fills up. The container looks fine, and the host runs out of space.

To reclaim space, `podman system prune` and `docker system prune` remove stopped containers and unused images. Read what they say they will remove before you confirm, especially on a shared host, because another team's stopped container is also "unused". `system df` shows where the space is going first.

It is worth knowing why this design exists. Without layers, every container would need a full private copy of its image, so starting twenty containers from a 400 MB image would use 8 GB and take time to copy. With layers, all twenty share the same read-only 400 MB, and each adds only the few megabytes it actually writes. Starting a container is therefore almost instant, which is much of why containers are so quick compared with virtual machines.

### Seeing it for yourself

You can look at all of this from the host. `findmnt -t overlay` shows the overlay mount that gives a container its root. The engine's `inspect` command reveals the directories behind it in its `GraphDriver` section. `podman diff` lists what a container has changed compared with its image, which is exactly the content of its upper layer. And building a tiny overlay by hand, as below, shows copy-on-write with your own eyes. These commands are read-only, so you can run them on a busy host to answer where a container's files are and how much space they take without changing anything.

### In practice

See the overlay mount of a running container from the host:

```bash
mount | grep overlay
findmnt -t overlay
```

Inspect a container's layer directories:

```bash
podman inspect --format '{{json .GraphDriver.Data}}' web
docker inspect --format '{{json .GraphDriver.Data}}' web
```

Show what changed in a container compared with its image:

```bash
podman diff web
docker diff web
```

In the output, `A` means added, `C` changed and `D` deleted.

Build a small overlay by hand to see copy-on-write. This needs root, and `lower`, `upper`, `work` and `merged` directories on the same kind of file system:

```bash
mkdir lower upper work merged
echo from-lower > lower/file
sudo mount -t overlay overlay -o lowerdir=lower,upperdir=upper,workdir=work merged
echo changed > merged/file
cat lower/file     # still "from-lower"
cat upper/file     # "changed"
sudo umount merged
```

Changing `merged/file` copied it up into `upper`, and the file in `lower` stayed as it was.

Find what uses the space:

```bash
podman system df
docker system df
sudo du -xh /var/lib/containers --max-depth=2 | sort -h | tail
```

### Common mistakes

- Storing a database or uploads in the container layer and losing them when the container is replaced.
- Deleting a big file in a later `RUN` instruction and expecting the image to shrink. The earlier layer still holds it.
- Editing files directly in the layer directories on the host. Change containers through the engine.
- Running `prune` on a shared host without checking what else will be removed.

### Key ideas

- An image is a stack of read-only layers, shared between images; a running container adds one writable layer.
- OverlayFS merges `lowerdir` layers and the `upperdir` into the container's root, with a `workdir` for bookkeeping.
- Writing copies a file up to the upper layer, and deleting leaves a whiteout, so lower layers never change.
- Everything in the writable layer disappears with the container, so keep data in volumes.
- Storage directories fill the disk; use `system df` to find the space and `prune` carefully to reclaim it.

### Key terms

- **Layer**: one read-only set of file changes in an image.
- **OverlayFS**: the kernel file system that merges layers into a single view.
- **Copy-on-write**: copying a file to the writable layer only when it is first changed.
- **Whiteout**: a marker in an upper layer that hides a file from a lower layer.

## Lesson 5: Debugging a container from the host

A container exits seconds after starting, `logs` prints nothing, and the image has no shell to open. Where do you look? The answer is to stop looking inside the container and ask the host, which sees every process, every limit and every kernel message. The previous lessons gave you the parts: namespaces, cgroups, capabilities, seccomp, labels and layers. This lesson turns them into a routine. By the end you should be able to work from the outside in, read an exit code, and decide which layer of isolation is causing the failure.

### Work from the outside in

The container is the worst place to start, because its tools are minimal and the evidence may be gone as soon as it exits. Begin at the outside and move inward. What does the engine say about the container? What exit code did the process end with? What does the kernel say? Only then look at what is inside.

The **exit code** is the strongest early clue, because it tells you how the process ended.

| Exit code | Usual meaning |
| --- | --- |
| 0 | The process finished normally |
| 1 | A general application error |
| 125 | The container engine itself failed, for example because of a wrong option |
| 126 | The command was found but could not be run, for example because it is not executable |
| 127 | The command was not found |
| 137 | Killed by signal 9 (128 plus 9), often by the OOM killer |
| 139 | A segmentation fault (128 plus 11) |

By the usual shell convention, a code above 128 means the process was ended by a signal, and the signal number is the code minus 128. `podman inspect` shows the exit code, and also an `OOMKilled` flag that tells you straight away whether the memory limit was the cause.

### When the logs are empty

An empty `logs` output has only a few explanations. The process wrote nothing to standard output or standard error, because it logs to a file inside the container instead. Or it was killed before it could log, which fits an OOM kill. Or its command failed to start at all, for example because the entrypoint file does not exist or is not executable. `inspect` shows the exact `Entrypoint`, `Cmd` and `User` the container was started with, and a mismatch there often explains everything.

Some evidence cannot be inside the container at all. The kernel records OOM kills, which you read with `journalctl -k` or `dmesg`. The audit system records SELinux denials, which you read with `ausearch -m avc`. These logs belong to the host, and the container cannot see them.

### Getting a look inside

If the container dies too fast to inspect, change what it runs. Starting it with `--entrypoint sleep` and an argument such as `3600` keeps it alive so you can `exec` a shell into it and compare its environment with what the application expects. When the image has no shell, use the host instead. Find the container's PID, then use `nsenter` (lesson 1) to run host tools in its namespaces, read `/proc/<pid>/status` for its state, memory and capabilities, and list `/proc/<pid>/fd` for its open files.

For deeper cases, `strace` can attach to the container's process from the host with `-p <pid>`, and `-f` to follow child processes. It prints every system call and its result. A failing `openat` shows exactly which file the program could not open, and a failing `execve` shows which program it could not start. That often turns a vague "it exits" into "it cannot find `/etc/app/config.yml`".

Here is how the routine looks on a real failure. A container named `app` exits seconds after starting. `inspect` shows exit code 137 and `OOMKilled` true, so you skip the application logs and go to the memory limit: the container was started with `--memory 64m` by a script, and the application needs about 200 MB. Raising the limit fixes it. If instead the code were 127, the host would have shown the problem differently: the command named in `Cmd` does not exist in the image, and no limit change would ever help. The exit code chose the right direction before any deep digging.

### Check the three limiting layers in order

When the program works on the host but not in the container, the cause is almost always one of three limits. Check them in order. First the **cgroup**: memory and process limits, which `memory.events` and `pids.current` reveal. Second **capabilities and seccomp**: the error message is `Operation not permitted`. Third **SELinux or AppArmor**: the error is `Permission denied` even though ordinary modes look correct. Change one thing at a time. If you alter limits, capabilities and labels together and the problem goes away, you will not know which one fixed it, and you may have loosened protections you did not need to.

One more habit saves time: write down what you saw before changing anything. Note the exit code, the `OOMKilled` flag and the relevant kernel lines. If a later change makes the symptoms different, you can tell whether you fixed the problem or only moved it, and your notes become the core of a clear report for the application's developers.

### In practice

A routine for a container named `app` that exits straight away:

```bash
podman ps -a --filter name=app
podman inspect app --format '{{.State.ExitCode}} {{.State.OOMKilled}} {{.State.Error}}'
podman inspect app --format '{{.Config.Entrypoint}} {{.Config.Cmd}} {{.Config.User}}'
podman logs app
journalctl -k --since "10 minutes ago" | grep -iE 'oom|killed process'
sudo ausearch -m avc -ts recent
```

The first command shows the container and its status. The second prints the exit code, whether it was OOM-killed and any engine error. The third shows what it was told to run and as which user. Then come the logs, the kernel's OOM records and any SELinux denials.

Keep it alive with a different entrypoint so you can look around:

```bash
podman run -d --name app-debug --entrypoint sleep <image> 3600
podman exec -it app-debug sh
```

For a running container with no shell, use the host:

```bash
PID=$(podman inspect --format '{{.State.Pid}}' app)
sudo nsenter --target $PID --mount ls -l /etc
sudo cat /proc/$PID/status | grep -E 'State|VmRSS|Cap'
sudo ls -l /proc/$PID/fd
sudo strace -f -p $PID -e trace=openat,execve
```

Check its cgroup for a limit being hit:

```bash
CG=$(cut -d: -f3 /proc/$PID/cgroup)
cat /sys/fs/cgroup$CG/memory.events
```

### Common mistakes

- Debugging inside the container first, where the tools are missing and the evidence may already be gone.
- Ignoring the exit code and reading only application logs.
- Installing debug tools into a production image instead of using `nsenter` and host tools.
- Changing several things at once (limits, capabilities and labels), so you cannot tell which change fixed it.
- Forgetting that `--rm` removes the container, and its upper layer, as soon as it exits.

### Key ideas

- Work from the outside in: engine state, exit code, kernel and audit logs, and only then the container.
- Exit code 137 means signal 9, often the OOM killer; codes above 128 mean a signal.
- Empty logs mean nothing was written, the process was killed early, or it never started; `inspect` shows what it was told to run.
- The host has `nsenter`, `/proc` and `strace` to look inside a container with no tools.
- Check cgroup limits, then capabilities and seccomp, then SELinux or AppArmor, changing one thing at a time.

### Key terms

- **Exit code**: the number a process returns when it ends. Values above 128 mean it was ended by a signal (code minus 128).
- **`podman inspect`**: shows a container's full configuration and state.
- **`strace`**: a tool that prints a process's system calls and their results.
- **OOMKilled**: the state flag showing the container was killed for exceeding its memory limit.
