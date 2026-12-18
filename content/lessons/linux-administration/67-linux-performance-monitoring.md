# Module 67: Performance Monitoring

"The server is slow" is the most common ticket a Linux administrator gets, and also the least useful. Before you change anything, you need evidence: which resource is the bottleneck, when it started, and which process is using it. This module covers the standard tools for reading load, CPU, memory, disk and network activity, using `sar` to look at the past, and a method for naming the bottleneck. Examples use the procps, sysstat and iproute2 packages, which are available on every major distribution.

## Lesson 1: Reading load average

Load average is the first number most administrators look at. It is easy to misread, so it is worth learning exactly what it counts.

### Key ideas
- **Load average** is the average number of tasks that are running or waiting to run on Linux, over the last 1, 5 and 15 minutes. On Linux it also counts tasks in uninterruptible sleep, which are usually waiting for disk or network storage. A high load can therefore come from busy CPUs or from slow I/O.
- A load of 1.00 on a single-core machine means the core is fully used. On a machine with 4 cores, a load of 4.00 means all cores are busy. Compare the load to the number of CPUs (`nproc`), not to a fixed number.
- The three numbers show the trend. If the 1-minute value is higher than the 15-minute value, load is rising. If it is lower, load is falling.
- `uptime` and the top line of `top` both show load average. The same values are in `/proc/loadavg`.
- Load average alone does not say which resource is the problem. It tells you to look further.
- Take a **baseline** when the server is healthy. Without one you cannot tell whether today's numbers are unusual.

### In practice
- Read the load average and the CPU count:

```bash
uptime
nproc
cat /proc/loadavg
```

- Example output of `uptime` on a 2-CPU server: `load average: 3.10, 2.40, 1.20`. The load is above the CPU count and rising, so tasks are waiting. Check CPU, memory and disk next.
- Save a baseline during a quiet period so you can compare later:

```bash
date >> ~/baseline.txt
uptime >> ~/baseline.txt
free -h >> ~/baseline.txt
df -h >> ~/baseline.txt
```

### Common mistakes
- Treating a load of 4 as always bad. On a 16-core server it is light.
- Assuming high load always means high CPU use. Tasks stuck waiting for a slow disk raise the load while the CPUs sit idle.
- Looking at only the 1-minute value. A short spike is not the same as a problem that has lasted all afternoon.

### Key terms
- **Load average**: the average number of runnable and uninterruptible tasks over 1, 5 and 15 minutes.
- **Baseline**: measurements taken when the system is healthy, used for comparison.
- **Uninterruptible sleep**: a task state (shown as `D`) where a task waits for I/O and cannot be interrupted.

## Lesson 2: CPU and memory

Once load is high, find out whether the CPU or the memory is under pressure, and which process is responsible.

### Key ideas
- `top` shows a live list of processes and a summary. The CPU line splits time into `us` (user programs), `sy` (the kernel), `ni` (low-priority nice processes), `id` (idle), `wa` (waiting for I/O), `hi` and `si` (interrupts) and `st` (time stolen by the hypervisor on a virtual machine).
- High `wa` points to a disk or storage problem, not a CPU problem. High `st` on a virtual machine means the host is overcommitted.
- `free -h` shows memory. Look at the **available** column, which estimates how much memory can be given to programs without swapping. The **free** column alone is misleading, because Linux uses spare memory as a file cache, and that cache is given back when programs need it.
- Heavy **swap** use, especially memory constantly moving in and out, makes a server very slow. `vmstat` columns `si` and `so` show swap in and out.
- `vmstat 1 5` prints five one-second samples. The first line is an average since boot, so ignore it when looking for a current problem. The `r` column is the number of runnable tasks and `b` the number blocked on I/O.
- When memory runs out completely, the kernel **OOM killer** ends a process. It writes a message to the kernel log.

### In practice
- Sort processes by CPU or memory in `top`: press `P` for CPU, `M` for memory, `q` to quit. Without a live view:

```bash
ps aux --sort=-%cpu | head -n 5
ps aux --sort=-%mem | head -n 5
```

- Check memory and swap, then sample the system:

```bash
free -h
vmstat 1 5
```

- Search for OOM kills in the kernel log:

```bash
journalctl -k | grep -i -E "out of memory|oom"
```

### Common mistakes
- Panicking because `free` is small. Check `available` instead.
- Reading the first line of `vmstat` as current activity.
- Restarting a service to "fix" a memory problem without finding out why it used so much, so the problem returns.

### Key terms
- **Page cache**: memory used to hold recently read files, released when programs need it.
- **Swap**: disk space used as overflow for memory.
- **OOM killer**: the kernel feature that ends a process when memory is exhausted.
- **Steal time**: CPU time a virtual machine wanted but the hypervisor gave to others.

## Lesson 3: Disk and network I/O

Slow disks and busy network links look like a slow server even when the CPU is idle.

### Key ideas
- `iostat` (from the sysstat package) reports disk activity. `iostat -x 1` shows extended statistics every second. As with `vmstat`, the first report is an average since boot.
- Useful columns are `r/s` and `w/s` (operations per second), `rkB/s` and `wkB/s` (throughput), `r_await` and `w_await` (average time in milliseconds a request waits and is served) and `%util` (how busy the device is). Column names vary a little between sysstat versions, so read the header.
- A device near 100 percent `%util` with rising wait times is saturated. For SSD and NVMe devices, which handle many requests at once, `%util` is less reliable, so rely on the wait times too.
- `iotop` (a separate package, needs root) shows which processes cause the disk I/O.
- Check **space** as well as speed. A full filesystem (`df -h`) or a full inode table (`df -i`) causes failures that look like performance problems.
- For network traffic, `ip -s link` shows packets, errors and drops per interface, and `ss -s` summarises sockets. `sar -n DEV 1 5` shows throughput per interface.
- Many errors or drops on an interface point to a cable, a switch port or a driver problem, not a slow server.

### In practice
- Watch the disks and find who is writing:

```bash
iostat -x 1 5
sudo iotop -o
```

- Check space and inodes, then network counters:

```bash
df -h
df -i
ip -s link show eth0
ss -s
```

- Interface names vary (`eth0`, `ens3`, `enp0s3`). List yours with `ip -br link`.

### Common mistakes
- Blaming the application when the disk is full or saturated.
- Ignoring inode exhaustion: `df -h` shows free space while `df -i` shows 100 percent.
- Reading `iostat` for a single sample taken at a quiet moment. Sample while the problem is happening.

### Key terms
- **IOPS**: input and output operations per second.
- **Await**: the average time an I/O request spends waiting and being served.
- **Utilisation (`%util`)**: the share of time a device was busy.
- **Inode**: a filesystem record for a file. Running out stops new files from being created.

## Lesson 4: sar and history

`top` and `vmstat` show the present. When users say "it is slow every afternoon", you need the past. `sar` records system activity so you can look back.

### Key ideas
- `sar` (System Activity Reporter) is part of the sysstat package. It reads data that a collector saves at regular intervals, normally every 10 minutes.
- Collection must be enabled. On Debian and Ubuntu, set `ENABLED="true"` in `/etc/default/sysstat` and enable the service. On RHEL-family systems, collection is run by the `sysstat-collect.timer` unit once the package is installed and enabled. Check your distribution's documentation for the exact unit names.
- Data files are kept for a limited time: 7 days by default on Debian and Ubuntu (`/var/log/sysstat/`), about 28 days on RHEL-family systems (`/var/log/sa/`). Change `HISTORY` in the sysstat configuration to keep more. Each file is named for a day of the month, such as `sa17`.
- Useful reports: `sar -u` (CPU), `sar -r` (memory), `sar -q` (load and run queue), `sar -b` (disk I/O totals), `sar -d` (per-device disk) and `sar -n DEV` (network interfaces).
- `-s` and `-e` choose a start and end time, and `-f` reads a file from an earlier day.
- `sar` data begins only when collection starts. It cannot show a problem from before that.
- Monitoring systems (Module 72) keep longer history and graphs, but `sar` is often the only history present on a server you are asked to fix.

### In practice
- Look at today's CPU between 13:00 and 17:00:

```bash
sar -u -s 13:00:00 -e 17:00:00
```

- Look at the load for the 10th day of the month (Debian path shown):

```bash
sar -q -f /var/log/sysstat/sa10
```

- Install and enable collection on Ubuntu:

```bash
sudo apt install sysstat
sudo sed -i 's/ENABLED="false"/ENABLED="true"/' /etc/default/sysstat
sudo systemctl enable --now sysstat
```

### Common mistakes
- Looking for history that was never collected. Enable `sar` before the problem happens.
- Reading averages over a long period. A 10-minute interval can hide a short spike.
- Forgetting the time zone. `sar` shows the server's local time, which may differ from the user's.

### Key terms
- **sar**: the tool that reports recorded system activity.
- **sysstat**: the package that provides `sar`, `iostat` and `mpstat`.
- **Collection interval**: how often a sample is saved.

## Lesson 5: Identifying bottlenecks

Good diagnosis follows a method. Work through the resources in order, collect evidence, and change one thing at a time.

### Key ideas
- A **bottleneck** is the resource that limits how fast work can be done. Fixing anything else will not help.
- A simple method looks at four resources: **CPU, memory, disk and network**. For each, ask whether it is **busy** (utilisation), whether work is **waiting** (saturation, such as a run queue, swapping or disk wait) and whether there are **errors**.
- Begin with the symptom and the time. Ask when it started, how often it happens, and what changed (a deployment, a new job, a software update, more users).
- Start with `uptime`, then `vmstat 1 5` and `iostat -x 1 5`, then find the process with `top` or `ps`. Use `sar` for the earlier hours.
- Match the evidence to the cause:
  - High load, high `us` and `sy`, long run queue: a CPU bottleneck.
  - Low `available` memory with heavy swap in and out: a memory bottleneck.
  - High `wa`, high disk await, high load with an idle CPU: a disk bottleneck.
  - Drops, errors or a saturated link: a network problem.
- Change one thing at a time and measure again. A fix is only confirmed when the numbers improve.
- Write down the findings: what you measured, what you concluded and what you recommend. The report is the deliverable, and the next administrator will use it.

### In practice
- A quick first-minute check:

```bash
uptime
dmesg -T | tail -n 20
vmstat 1 5
iostat -x 1 3
free -h
df -h
```

- Find the top process and look at it more closely. Replace `1234` with the process ID:

```bash
ps aux --sort=-%cpu | head -n 3
ls -l /proc/1234/exe
sudo lsof -p 1234 | head
```

- Write a short findings note: time of the problem, the evidence (numbers from each tool), the bottleneck, and the proposed fix with its risk.

### Common mistakes
- Changing settings before measuring anything.
- Fixing the first thing that looks odd. A process using lots of CPU may be the effect of a slow disk, not the cause.
- Adding hardware without evidence that the resource is the limit.
- Making several changes at once, so you cannot tell which one helped.

### Key terms
- **Bottleneck**: the resource that limits overall performance.
- **Saturation**: work waiting because a resource is fully used.
- **Utilisation**: how busy a resource is.
- **Run queue**: tasks that are ready to run but waiting for a CPU.
