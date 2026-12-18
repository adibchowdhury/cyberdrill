# Module 60: Container Internals

A container is not a small virtual machine. It is an ordinary Linux process that the kernel has fenced in: namespaces limit what it can see, cgroups limit what it can use, capabilities and seccomp limit what it can do, and a layered file system gives it its own root directory. Knowing these pieces lets you debug containers from the host when their own tools and logs have nothing to say. This module covers each piece in turn and ends with a host-side debugging routine. The examples use commands available on current Ubuntu and RHEL-family systems; cgroup v2 is the default on both.

## Lesson 1: Namespaces with unshare, lsns and nsenter

A namespace gives a process its own private view of one kind of system resource. A container is a process placed in a set of new namespaces.

### Key ideas
- Linux has several namespace types: **mnt** (mount points), **pid** (process IDs), **net** (network interfaces, routes and ports), **uts** (hostname), **ipc** (shared memory and message queues), **user** (user and group IDs) and **cgroup** (the view of the cgroup tree). Newer kernels also have **time**.
- Inside a new PID namespace the first process is PID 1, and it cannot see processes outside. The host still sees the same process under a different, normal PID.
- Every process has links to its namespaces in `/proc/<pid>/ns/`. Two processes with the same inode number for a link share that namespace.
- `unshare` starts a command in new namespaces, `lsns` lists the namespaces on the host, and `nsenter` runs a command inside the namespaces of an existing process.
- A **user namespace** maps IDs. Root inside the container can be an ordinary, unprivileged UID on the host. This is how rootless Podman works.
- Namespaces isolate what a process can see. They are not a security boundary on their own, which is why capabilities, seccomp and SELinux are layered on top.

### In practice
- Start a shell with its own PID and mount namespace. `--fork` and `--mount-proc` make the shell PID 1 and give it a matching `/proc`:

```bash
sudo unshare --pid --fork --mount-proc bash
ps aux
exit
```

- List namespaces on the host, and find the ones a container process uses:

```bash
sudo lsns
sudo lsns -t net
ls -l /proc/<pid>/ns/
```

- Find a container's host PID and enter its network namespace, using the host's own tools:

```bash
podman inspect --format '{{.State.Pid}}' web
sudo nsenter --target <pid> --net ip addr
sudo nsenter --target <pid> --mount --uts --ipc --net --pid ps aux
```

- Use `-U` (`--user`) with `unshare` as a normal user to try a user namespace where you appear as root: `unshare -Ur id`. Some distributions limit this by policy.

### Common mistakes
- Believing a container has its own kernel. It shares the host's kernel, so a kernel bug affects both.
- Reading `ps` inside the container and forgetting the host sees different PIDs.
- Using `nsenter --target` with the wrong PID, such as the `podman` or `containerd-shim` process rather than the container's own process.
- Forgetting that `nsenter` runs the host's binary in the container's namespaces, so `--mount` is needed to see the container's file system.

### Key terms
- **Namespace**: a kernel feature that gives a process a private view of a system resource.
- **`unshare`**: a command that runs a program in new namespaces.
- **`nsenter`**: a command that runs a program inside the namespaces of another process.
- **User namespace**: a namespace that remaps user and group IDs.

## Lesson 2: cgroup v2 controllers behind containers

Where namespaces control what a process sees, control groups (cgroups) control what it can use: CPU time, memory, process count and disk I/O.

### Key ideas
- cgroup v2 uses one unified tree mounted at `/sys/fs/cgroup`. Each directory is a cgroup, and each process belongs to exactly one. Check with `stat -fc %T /sys/fs/cgroup`, which prints `cgroup2fs` on a v2 system.
- **Controllers** apply limits. The common ones are `cpu`, `memory`, `io` and `pids`. A parent must enable a controller for its children, through `cgroup.subtree_control`.
- Key files in a cgroup directory: `memory.max` (hard memory limit), `memory.current` (current use), `memory.events` (counters, including `oom_kill`), `cpu.max` (quota and period in microseconds, such as `50000 100000` for half a CPU), `cpu.stat`, `pids.max` and `pids.current`.
- When a container goes over `memory.max` and cannot free memory, the kernel's OOM killer kills a process in that cgroup. The container often just exits with code 137, and the application writes no log because it was killed instantly.
- CPU limits throttle rather than kill. High `nr_throttled` and `throttled_usec` in `cpu.stat` mean the container wants more CPU than it was given.
- With systemd, each service and each container gets a cgroup under a slice. `systemd-cgls` shows the tree and `systemd-cgtop` shows live usage.
- Podman and Docker set limits with options such as `--memory`, `--cpus` and `--pids-limit`.

### In practice
- Confirm cgroup v2 and look at the tree:

```bash
stat -fc %T /sys/fs/cgroup
cat /sys/fs/cgroup/cgroup.controllers
systemd-cgls --no-pager | head -40
```

- Find the cgroup of a container's main process:

```bash
cat /proc/<pid>/cgroup
```

- Read its limits and counters (the path comes from the line above):

```bash
cd /sys/fs/cgroup/<path>
cat memory.max memory.current memory.events
cat cpu.max cpu.stat
cat pids.max pids.current
```

- Run a container with limits and watch it:

```bash
podman run -d --name limited --memory 128m --cpus 0.5 --pids-limit 100 docker.io/library/nginx
podman stats --no-stream limited
```

- Limit an ordinary command with a transient systemd unit:

```bash
sudo systemd-run --scope -p MemoryMax=100M -p CPUQuota=50% stress-ng --vm 1 --vm-bytes 200M --timeout 10s
```

### Common mistakes
- Looking only for an application error when the container was OOM-killed. Check `memory.events` and the kernel log with `journalctl -k | grep -i oom`.
- Setting `--memory` below what the application needs at start-up, so it dies during initialisation.
- Reading a v1 tutorial on a v2 system. Files such as `memory.limit_in_bytes` do not exist in v2.
- Confusing a CPU limit (throttling) with a memory limit (killing).

### Key terms
- **cgroup**: a kernel mechanism that groups processes and limits their resource use.
- **Controller**: the part of a cgroup that limits one resource, such as `memory`.
- **`memory.max`**: the cgroup v2 file holding the hard memory limit.
- **OOM killer**: the kernel feature that kills a process when memory cannot be freed.

## Lesson 3: Capabilities, seccomp and SELinux labels on containers

Even inside namespaces, a container process runs as a user, and root inside a container can still ask the kernel to do powerful things. Capabilities, seccomp and SELinux each narrow what the process may do.

### Key ideas
- Traditional root power is split into about forty **capabilities**, such as `CAP_NET_BIND_SERVICE` (bind ports below 1024), `CAP_CHOWN` and `CAP_SYS_ADMIN` (a very broad set of privileged operations). A container starts with a small default set and not the full list.
- Drop what you do not need and add only what you do. `--cap-drop=ALL --cap-add=NET_BIND_SERVICE` is a common pattern for a web server on port 80. Avoid `--privileged`, which grants all capabilities and device access.
- **seccomp** filters system calls. The container engine applies a default profile that blocks dozens of risky calls. A blocked call returns an error such as `Operation not permitted` while the program works fine on the host. `--security-opt seccomp=unconfined` turns the filter off and is only for diagnosis.
- **SELinux** (RHEL, Fedora and relatives) labels processes and files. A container process runs with the `container_t` type and may access only files labelled for containers. AppArmor does a similar job on Ubuntu with a profile such as `docker-default`.
- A mounted host directory that is not labelled correctly gives `Permission denied` even for root, with ordinary permissions looking fine. The `:z` (shared) and `:Z` (private) suffixes on a volume option tell the engine to relabel the directory.
- `no-new-privileges` stops a process from gaining more privilege through setuid binaries.
- Run containers as a non-root user where you can. Capabilities and seccomp reduce the damage, but running as an ordinary user removes much of the risk.

### In practice
- Read a process's capabilities from the host, and decode the bitmask:

```bash
grep Cap /proc/<pid>/status
capsh --decode=00000000a80425fb
```

- Run a container with a minimal capability set:

```bash
podman run --rm --cap-drop=ALL --cap-add=NET_BIND_SERVICE --security-opt no-new-privileges docker.io/library/nginx
```

- See the SELinux label of a container process, and fix a bind mount:

```bash
ps -eZ | grep container_t
ls -ldZ /srv/data
podman run --rm -v /srv/data:/data:Z docker.io/library/alpine ls /data
```

- When a bind mount is denied, look for the cause in the audit log:

```bash
sudo ausearch -m avc -ts recent
sudo journalctl -t setroubleshoot
```

- Check whether seccomp is the cause by testing once with it off, never as a permanent fix:

```bash
podman run --rm --security-opt seccomp=unconfined docker.io/library/alpine <command>
```

### Common mistakes
- Using `--privileged` to make an error go away instead of finding the one capability or label needed.
- Turning SELinux off. Use `ausearch` and a correct label (`:Z`, or `semanage fcontext` and `restorecon`) instead.
- Applying `:Z` to a system directory such as `/home` or `/etc`, which relabels it for the container and can break other services.
- Assuming "root in the container" is harmless or "root on the host". Its power depends on the capabilities and user namespace.

### Key terms
- **Capability**: one slice of root's power, which can be granted or removed separately.
- **seccomp**: a kernel filter that restricts which system calls a process can make.
- **`container_t`**: the SELinux type of most container processes.
- **`:z` / `:Z`**: volume options that relabel a bind mount for container access.

## Lesson 4: OverlayFS and image layers on disk

A container image is a stack of read-only layers. When the container runs, the kernel merges them with a thin writable layer on top, using OverlayFS. Knowing this explains where data goes and why disks fill.

### Key ideas
- Each instruction that changes the file system in a build produces a **layer**: a set of file additions and deletions. Layers are stored once and shared between images and containers.
- **OverlayFS** mounts several directories as one. The read-only layers are `lowerdir`, the container's writable layer is `upperdir`, `workdir` is scratch space the file system needs, and the merged view is what the container sees as `/`.
- **Copy-on-write**: reading a file comes from the layer that has it. Writing to a file from a lower layer copies it to the upper layer first. Deleting a lower file creates a **whiteout** marker in the upper layer. The lower layer is never modified.
- Everything a container writes to its own file system lives in the upper layer and **disappears with the container**. Data that must survive belongs in a volume or bind mount.
- Rootful Podman stores data under `/var/lib/containers/storage/`, rootless Podman under `~/.local/share/containers/storage/`, and Docker under `/var/lib/docker/`. The `overlay2` driver in Docker and `overlay` in Podman both use OverlayFS.
- Large amounts of writing to the container layer is slow and fills the disk that holds the storage directory. A runaway log inside a container often explains a full `/var`.
- Reclaim space with `podman system prune` or `docker system prune`. Read what they will remove first: they delete stopped containers and unused images.

### In practice
- See the overlay mount of a running container from the host:

```bash
mount | grep overlay
findmnt -t overlay
```

- Inspect a container's layer directories:

```bash
podman inspect --format '{{json .GraphDriver.Data}}' web
docker inspect --format '{{json .GraphDriver.Data}}' web
```

- Show what changed in a container compared with its image:

```bash
podman diff web
docker diff web
```

- Build a small overlay by hand to see copy-on-write (needs root, and `lower`, `upper`, `work` and `merged` directories on the same kind of file system):

```bash
mkdir lower upper work merged
echo from-lower > lower/file
sudo mount -t overlay overlay -o lowerdir=lower,upperdir=upper,workdir=work merged
echo changed > merged/file
cat lower/file     # still "from-lower"
cat upper/file     # "changed"
sudo umount merged
```

- Find what uses the space:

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

### Key terms
- **Layer**: one read-only set of file changes in an image.
- **OverlayFS**: the kernel file system that merges layers into a single view.
- **Copy-on-write**: copying a file to the writable layer only when it is first changed.
- **Whiteout**: a marker in an upper layer that hides a file from a lower layer.

## Lesson 5: Debugging a container from the host

When a container exits at once and `logs` shows nothing, stop looking inside the container and ask the host. The host sees every process, every limit and every kernel message.

### Key ideas
- Work from the outside in: what does the engine say, what exit code did the process end with, what does the kernel say, and only then what is inside the container.
- An **exit code** is a strong clue. Code 0 means it finished normally, 1 is a general application error, 125 to 127 usually means the engine could not run the command (not found, not executable), and 137 means killed by signal 9 (128 + 9), which is often the OOM killer. Code 139 is a segmentation fault (128 + 11).
- An empty `logs` output usually means the process wrote nothing to stdout or stderr: it logs to a file inside the container, it was killed before it could log, or its command failed to start. Check `inspect` for the exact `Entrypoint`, `Cmd` and `User`.
- The kernel keeps records the container cannot. Use `journalctl -k` or `dmesg` for OOM kills, and `ausearch -m avc` for SELinux denials. Audit and kernel logs live on the host.
- For a container that dies too quickly to inspect, change the command so it stays alive (`--entrypoint sleep`), or start it with a shell, then use `exec`, or `nsenter` from the host when the image has no shell.
- `strace` from the host can attach to the container process (`-p <pid>`, with `-f` for children) and shows system calls and their errors. A failing `openat` or `execve` shows exactly which file is missing or denied.
- Check the three limiting layers in order: **cgroup** (memory, pids), **capabilities and seccomp** (operation not permitted), then **SELinux or AppArmor** (permission denied despite correct modes).

### In practice
- A routine for a container named `app` that exits straight away:

```bash
podman ps -a --filter name=app
podman inspect app --format '{{.State.ExitCode}} {{.State.OOMKilled}} {{.State.Error}}'
podman inspect app --format '{{.Config.Entrypoint}} {{.Config.Cmd}} {{.Config.User}}'
podman logs app
journalctl -k --since "10 minutes ago" | grep -iE 'oom|killed process'
sudo ausearch -m avc -ts recent
```

- Keep it alive with a different entrypoint so you can look around:

```bash
podman run -d --name app-debug --entrypoint sleep <image> 3600
podman exec -it app-debug sh
```

- For a running container with no shell, use the host:

```bash
PID=$(podman inspect --format '{{.State.Pid}}' app)
sudo nsenter --target $PID --mount --pid ls -l /proc/1/root/etc
sudo cat /proc/$PID/status | grep -E 'State|VmRSS|Cap'
sudo ls -l /proc/$PID/fd
sudo strace -f -p $PID -e trace=openat,execve
```

- Check its cgroup for a limit being hit:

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

### Key terms
- **Exit code**: the number a process returns when it ends. Values above 128 mean it was ended by a signal (code minus 128).
- **`podman inspect`**: shows a container's full configuration and state.
- **`strace`**: a tool that prints a process's system calls and their results.
- **OOMKilled**: the state flag showing the container was killed for exceeding its memory limit.
