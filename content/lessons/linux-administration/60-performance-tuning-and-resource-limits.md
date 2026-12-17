# Module 60: Performance Tuning and Resource Limits

Monitoring tells you what is slow. Tuning changes how the system behaves, and resource limits stop one workload from starving the others. This module covers tuning principles, kernel parameters with `sysctl`, per-process limits with `ulimit`, control groups and systemd resource control, and how to measure whether a change helped. The commands apply to current systemd-based distributions that use cgroups v2, which is the default on recent Debian, Ubuntu and RHEL releases.

## Lesson 1: Tuning principles

Tuning is easy to get wrong. A few rules keep you safe.

### Key ideas
- **Measure first.** Tune only after monitoring has shown the bottleneck. Changing settings without evidence wastes time and can make things worse.
- **Change one thing at a time** and measure again. If you change three settings and performance improves, you do not know which one helped.
- Default settings are chosen to suit most machines. Many "tuning guides" found online are old, written for different kernels or hardware, and can do harm. Prefer your distribution's documentation and your application vendor's guidance.
- Often the best fix is not a kernel setting. Adding memory, fixing a slow query, or moving a job to a quiet hour can help more.
- **Resource limits** are different from tuning. A limit protects the rest of the system from one process or service. A noisy batch job that can use all the CPU is a limits problem.
- Every change should be **recorded and reversible**: note the old value, the new value, the reason and the date.
- Test changes on a non-production machine first when you can.

### In practice
- Before any change, save the current state:

```bash
date > ~/before.txt
uptime >> ~/before.txt
vmstat 1 5 >> ~/before.txt
free -h >> ~/before.txt
sysctl -a 2>/dev/null > ~/sysctl-before.txt
```

- Keep a change log entry, for example: "2026-12-17: set vm.swappiness 60 to 10 on db01. Reason: swap use during backups. Rollback: set back to 60."

### Common mistakes
- Pasting settings from a blog post without understanding them.
- Tuning a healthy server because a setting "looks low".
- Making a change live and forgetting to make it persistent, or the reverse, making it persistent without testing it live first.

### Key terms
- **Tuning**: changing settings to improve performance for a known workload.
- **Resource limit**: a cap on what a process or service may use.
- **Rollback**: returning a change to its earlier value.

## Lesson 2: sysctl

`sysctl` reads and changes kernel parameters while the system runs. The parameters appear as files under `/proc/sys`.

### Key ideas
- Parameter names use dots in place of the slashes in the path. `/proc/sys/vm/swappiness` is `vm.swappiness`.
- `sysctl name` shows a value. `sysctl -a` lists everything. `sudo sysctl -w name=value` changes it until the next reboot.
- To make a change **persistent**, put it in a file in `/etc/sysctl.d/` ending in `.conf`, such as `/etc/sysctl.d/90-custom.conf`. Load all files with `sudo sysctl --system`. The older `/etc/sysctl.conf` is also read.
- Files in `/etc/sysctl.d/` are read in name order, and a later setting wins. A higher number in the file name means it is applied later.
- Common parameters:
  - `vm.swappiness` (0 to 100 on most kernels, default 60) sets how willingly the kernel moves memory to swap. Lower values favour keeping program memory in RAM. Database servers often use a lower value.
  - `vm.dirty_ratio` and `vm.dirty_background_ratio` control how much unwritten file data can build up in memory before it is written out.
  - `fs.file-max` is the system-wide limit on open files.
  - `net.core.somaxconn` is the maximum length of a listening socket's connection queue.
  - `net.ipv4.ip_forward` turns on routing between interfaces.
- **I/O schedulers** decide the order of disk requests. Check with `cat /sys/block/sda/queue/scheduler`. Modern kernels offer `none`, `mq-deadline`, `bfq` and `kyber`. For fast NVMe drives `none` is common. This setting lives in `/sys`, not `sysctl`, and is usually set with a udev rule.

### In practice
- Read and temporarily change a value:

```bash
sysctl vm.swappiness
sudo sysctl -w vm.swappiness=10
```

- Make it persistent and load it:

```bash
echo 'vm.swappiness = 10' | sudo tee /etc/sysctl.d/90-swappiness.conf
sudo sysctl --system
```

- Look at the scheduler of a disk (device name varies):

```bash
cat /sys/block/sda/queue/scheduler
```

### Common mistakes
- Using `sysctl -w` and expecting it to survive a reboot.
- Typing a wrong parameter name into a file. Run `sudo sysctl --system` and read any error.
- Setting `vm.swappiness=0` and expecting swap to be disabled. It does not disable swap, and under heavy pressure the kernel will still use it.

### Key terms
- **Kernel parameter**: a runtime setting of the kernel, exposed under `/proc/sys`.
- **`/etc/sysctl.d/`**: the folder of persistent parameter files.
- **I/O scheduler**: the kernel component that orders disk requests.

## Lesson 3: ulimit

Per-process limits stop one process from using too many resources, and sometimes stop a busy service from working at all.

### Key ideas
- `ulimit` is a shell built-in that shows and sets limits for the shell and the programs it starts.
- Each limit has a **soft** value (the one in force) and a **hard** value (the ceiling the soft value may be raised to). A normal user can lower a hard limit but cannot raise it.
- `ulimit -a` lists all limits. `ulimit -n` is the maximum number of open files, `ulimit -u` the maximum number of processes, and `ulimit -s` the stack size.
- A common error is "Too many open files". The default soft limit for open files is often 1024. A busy web server or database may need more.
- For logins, persistent limits come from `/etc/security/limits.conf` and files in `/etc/security/limits.d/`, applied by the PAM module `pam_limits`. A line has four fields: domain, type, item and value, for example `appuser soft nofile 65536`.
- `limits.conf` does **not** apply to services started by systemd. For a service, set `LimitNOFILE=` and similar directives in its unit file.
- To see the limits of a running process, read `/proc/<PID>/limits`.

### In practice
- Show limits for your session:

```bash
ulimit -a
ulimit -Sn
ulimit -Hn
```

- Persist a higher open file limit for a user, then check after the next login:

```bash
echo 'appuser soft nofile 65536' | sudo tee -a /etc/security/limits.d/90-appuser.conf
echo 'appuser hard nofile 65536' | sudo tee -a /etc/security/limits.d/90-appuser.conf
```

- Check a running service. Replace the service name:

```bash
systemctl show nginx -p LimitNOFILE
cat /proc/$(systemctl show -p MainPID --value nginx)/limits
```

### Common mistakes
- Editing `limits.conf` for a systemd service and wondering why nothing changed.
- Raising a limit in the shell and expecting other users or services to get it.
- Setting the soft limit above the hard limit.

### Key terms
- **Soft limit**: the value currently enforced.
- **Hard limit**: the highest value a soft limit may be set to.
- **`nofile`**: the limit on open file descriptors.
- **`pam_limits`**: the PAM module that applies `limits.conf` at login.

## Lesson 4: cgroups and systemd

**Control groups** (cgroups) let the kernel divide CPU, memory and I/O between groups of processes. systemd puts every service in its own cgroup, so it can set limits on a service with a single directive.

### Key ideas
- A **cgroup** is a group of processes with resource controls attached. Modern distributions use **cgroups v2**, one unified hierarchy mounted at `/sys/fs/cgroup`.
- systemd arranges units into **slices**: `system.slice` for services, `user.slice` for logged-in users and `machine.slice` for virtual machines and containers. Containers use the same mechanism for their limits.
- Useful directives in the `[Service]` section of a unit:
  - `CPUQuota=50%` caps the service at half of one CPU. `CPUQuota=200%` allows two CPUs.
  - `CPUWeight=` gives relative priority when the CPU is contested (default 100).
  - `MemoryHigh=` is a soft limit, above which the service is slowed and reclaimed. `MemoryMax=` is a hard limit, and the kernel kills processes in the group that exceed it.
  - `IOWeight=` sets relative disk priority. `TasksMax=` caps the number of processes and threads.
- Set limits by drop-in file, not by editing the vendor's unit. `sudo systemctl edit batch-job.service` creates an override file in `/etc/systemd/system/batch-job.service.d/`, and reloads systemd when you save.
- `systemctl set-property --runtime batch-job.service CPUQuota=50%` applies a limit to a running service without restarting it, but only until the next reboot. Without `--runtime` the change is saved as a drop-in file.
- `systemd-cgtop` shows live CPU, memory and I/O use per cgroup. `systemctl status` shows a service's cgroup and its processes.
- Memory accounting is on by default for services on current systemd versions. Check with `systemctl show unit -p MemoryCurrent`.

### In practice
- Cap a batch job at half a CPU and 2 GB of memory with an override:

```bash
sudo systemctl edit batch-job.service
```

Add this in the editor, then save:

```ini
[Service]
CPUQuota=50%
MemoryHigh=1536M
MemoryMax=2G
```

- Confirm it applied and see who uses the most:

```bash
systemctl show batch-job.service -p CPUQuotaPerSecUSec -p MemoryMax
systemd-cgtop
```

- Run a one-off command inside a limit:

```bash
sudo systemd-run --scope -p MemoryMax=500M -p CPUQuota=25% ./report.sh
```

### Common mistakes
- Setting `MemoryMax` too low, so the service is killed during normal peaks. Set `MemoryHigh` below it so the service is slowed first, and watch real use.
- Editing the unit file under `/usr/lib/systemd/system/`. A package update replaces it. Use `systemctl edit`.
- Forgetting `sudo systemctl daemon-reload` after hand-editing a unit file.
- Expecting limits on a process that is not part of a unit, such as one started from a login shell. Use `systemd-run` for those.

### Key terms
- **cgroup**: a kernel group of processes with resource controls.
- **Slice**: a systemd unit type that groups services in the cgroup tree.
- **Drop-in**: an override file placed in a unit's `.d` folder.
- **`MemoryMax`**: the hard memory limit for a unit.

## Lesson 5: Measuring changes

A change is not finished until you have shown it worked, and written down how to undo it.

### Key ideas
- Compare **before and after** using the same tool, the same method and similar load. A good comparison measures a number you care about: response time, job duration, swap activity or CPU use of the noisy service.
- Take several samples. One reading can be a fluke. Use `vmstat 1 10`, `iostat -x 1 10` or `sar` for a longer view.
- Check for **side effects**. A memory limit that protects the server may make the limited job slow or kill it. Check the job's logs and its result, not just the server's graphs.
- If the limit was hit, systemd logs it. `journalctl -u batch-job.service` shows when a process was killed by the memory limit. Look for "oom-kill" messages or a result of `oom-kill` in `systemctl status`.
- **Make it persistent** and test that it survives a restart, or reboot where you can. A `systemctl edit` drop-in and a file in `/etc/sysctl.d/` are persistent. A `sysctl -w` or `--runtime` change is not.
- **Document** the change: what, why, the evidence before and after, and the rollback steps. Rolling back means deleting the drop-in or file, then reloading.

### In practice
- Measure the noisy service's CPU use before and after a limit:

```bash
systemctl show batch-job.service -p CPUUsageNSec
systemd-cgtop -n 1 -b | head
```

- Check that the limit survives a restart of the service:

```bash
sudo systemctl restart batch-job.service
systemctl show batch-job.service -p CPUQuotaPerSecUSec
```

- Roll a change back:

```bash
sudo rm /etc/systemd/system/batch-job.service.d/override.conf
sudo systemctl daemon-reload
sudo systemctl restart batch-job.service
```

### Common mistakes
- Saying "it feels faster" without numbers.
- Measuring at a different time of day, with different load, and calling the difference a result.
- Leaving a temporary change in place with no note, so the next administrator cannot explain the server's behaviour.

### Key terms
- **Before and after**: a comparison of the same measurements around a change.
- **Side effect**: an unwanted result of a change elsewhere in the system.
- **Persistent change**: one that survives a restart or reboot.
