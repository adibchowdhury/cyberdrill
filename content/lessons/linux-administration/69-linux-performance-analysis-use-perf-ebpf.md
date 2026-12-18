# Module 69: Linux Performance Analysis: USE Method, perf and eBPF

"The server is slow" is a symptom, not a diagnosis. This module gives you a method for finding the bottleneck, then the tools to look inside the kernel when the basic counters are not enough. You start with the USE method and a one-minute triage, read pressure stall information, profile CPU with `perf`, trace live systems with eBPF tools, and finally find out where time goes when a process is not running at all. All commands need root or `sudo` unless noted, and the package names below are for current Ubuntu and RHEL-family systems.

## Lesson 1: The USE method and a 60-second triage checklist

Random commands waste time. The USE method gives you a fixed question to ask about every resource, so you check everything once and miss nothing obvious.

### Key ideas
- For every **resource** (CPU, memory, disks, network interfaces, and so on), check three things:
  - **Utilization**: how busy the resource is, as a percentage of time or capacity.
  - **Saturation**: how much extra work is waiting because the resource is full, such as a run queue or swapping.
  - **Errors**: counts of failed operations, such as disk I/O errors or dropped packets.
- A resource can be well below 100% utilization and still be a problem if it has saturation or errors. Errors are quick to check and often forgotten.
- The method comes from performance engineer Brendan Gregg. It is a way to find which resource to investigate, not a fix.
- A **60-second triage** runs a short, fixed list of standard commands and gives you a first picture before you dig deeper.
- Compare with a baseline when you have one. A load average of 8 is normal on a busy 16-core batch server and a disaster on a 2-core web server.

### In practice
- A common triage, run in this order:

```bash
uptime
dmesg | tail
vmstat 1 5
mpstat -P ALL 1 3
pidstat 1 3
iostat -xz 1 3
free -m
sar -n DEV 1 3
sar -n TCP,ETCP 1 3
top
```

- What each one answers:
  - `uptime`: the load averages for 1, 5 and 15 minutes. A falling trend means the problem may be passing.
  - `dmesg | tail`: recent kernel messages, including out-of-memory kills and disk errors.
  - `vmstat 1`: `r` is runnable tasks (CPU saturation if higher than the number of CPUs), `si` and `so` show swapping, and `us`, `sy`, `id` and `wa` split CPU time.
  - `mpstat -P ALL 1`: per-CPU use. One busy CPU with the rest idle points at a single-threaded process.
  - `pidstat 1`: which processes use the CPU.
  - `iostat -xz 1`: per-disk utilization (`%util`), queue size and wait times (`await`).
  - `free -m`: memory and swap use. Look at `available`, not `free`.
  - `sar -n DEV 1`: network throughput per interface. `sar -n TCP,ETCP 1`: connection and retransmit counts.
- `iostat`, `mpstat`, `pidstat` and `sar` come from the `sysstat` package. Install it before you need it.
- Write down what you saw for each resource in a short table: utilization, saturation, errors. The gaps in the table show what to check next.

### Common mistakes
- Looking only at the load average. On Linux it counts tasks waiting for disk as well as CPU, so a high load can be an I/O problem.
- Reading `free` memory as "unused" and worrying that it is low. Linux uses spare memory for the page cache.
- Skipping `dmesg`. An OOM kill or a failing disk explains many "slow" reports in one line.
- Starting a profiler before knowing which resource is the bottleneck.

### Key terms
- **USE method**: checking utilization, saturation and errors for every resource.
- **Saturation**: work that is queued or waiting because a resource is fully used.
- **Triage**: a quick first pass to decide where to look in more depth.
- **Baseline**: measurements from a normal day, for comparison.

## Lesson 2: Pressure Stall Information and what some versus full mean

Utilization says how busy a resource is. Pressure Stall Information, or PSI, says how much time tasks actually lost waiting for it. It is the kernel's direct measure of saturation.

### Key ideas
- PSI is available on Linux kernels 4.20 and later, and it is built into current Ubuntu and RHEL-family kernels. The files are `/proc/pressure/cpu`, `/proc/pressure/memory` and `/proc/pressure/io`.
- Each file reports the share of time tasks were stalled, as a percentage, averaged over 10, 60 and 300 seconds (`avg10`, `avg60`, `avg300`), plus a `total` of stalled time in microseconds.
- **some**: the percentage of time in which **at least one** task was stalled waiting for the resource. Some work is delayed, but the CPU or disk still did useful work for others.
- **full**: the percentage of time in which **all** non-idle tasks were stalled at once, so nothing useful got done. `full` is the sign of a real stall. Memory and I/O report both lines. CPU reports `some` only in practice.
- Short spikes in `some` are normal. A steady `full` figure above zero on memory or I/O means the workload is losing real throughput.
- Control groups have their own pressure files, such as `cpu.pressure`, `memory.pressure` and `io.pressure` inside a service's cgroup directory, so you can tell which service is suffering.

### In practice
- Read system-wide pressure:

```bash
cat /proc/pressure/cpu
cat /proc/pressure/memory
cat /proc/pressure/io
```

Sample output for memory under stress:

```text
some avg10=12.45 avg60=8.10 avg300=2.31 total=5543210
full avg10=6.20 avg60=3.44 avg300=0.98 total=2310987
```

- Read it as: in the last 10 seconds, some task waited on memory for 12.45% of the time and all tasks were stuck for 6.20% of it.
- Watch a service's own pressure on a systemd system with cgroup v2:

```bash
systemctl show nginx.service -p ControlGroup
cat /sys/fs/cgroup/system.slice/nginx.service/memory.pressure
```

- If the `/proc/pressure/` files do not exist, the kernel was built without PSI or has it disabled. Check the boot parameters in `/proc/cmdline` for `psi=0`, and the distribution's documentation for `psi=1`.
- PSI also feeds tools such as `systemd-oomd`, which can end a cgroup that stays under heavy memory pressure.

### Common mistakes
- Treating any non-zero `some` value as an emergency. Look at the 60 and 300 second averages and at whether `full` is rising.
- Using CPU utilization alone. A CPU at 70% with high `some` pressure still has tasks waiting for a turn.
- Forgetting that the system-wide file shows all workloads together. Use the cgroup file to find the culprit.

### Key terms
- **PSI**: Pressure Stall Information, the kernel's measure of time lost waiting for CPU, memory or I/O.
- **some**: at least one task was stalled.
- **full**: every non-idle task was stalled at the same time.
- **avg10, avg60, avg300**: stall percentages averaged over 10, 60 and 300 seconds.

## Lesson 3: CPU profiling with perf and flame graphs

When the CPU is the bottleneck, the next question is which code is using it. `perf` samples what the CPUs are running, many times a second, and counts which functions turn up.

### Key ideas
- `perf` is the Linux profiling tool and is built on the kernel's performance events. On Ubuntu install `linux-tools-common` and the `linux-tools` package for your kernel version. On RHEL-family systems install the `perf` package.
- `perf stat` counts events for a command or process, such as instructions, cycles and context switches. It answers "how much".
- `perf top` shows the busiest functions live, like `top` for code.
- `perf record` takes **samples** and saves them to `perf.data`. `perf report` reads that file. Sampling at a fixed rate such as 99 Hz keeps overhead low.
- Adding `-g` records **call stacks**, so you see not just the hot function but the path that led to it.
- A **flame graph** draws the stacks as stacked boxes. Width is the share of samples, so wide boxes are where the time goes. The vertical axis is stack depth, and it is not time.
- Profiles are only as good as their symbols. Programs without symbols or without frame pointers show addresses or broken stacks. Installing the package's debug symbols usually fixes the first problem.
- Access can be restricted by the `kernel.perf_event_paranoid` setting. Running as root avoids the issue.

### In practice
- Count events for 10 seconds on a running process:

```bash
sudo perf stat -p 1234 -- sleep 10
```

- Sample all CPUs with call stacks for 30 seconds, then read the result:

```bash
sudo perf record -F 99 -a -g -- sleep 30
sudo perf report --stdio | head -40
```

- Make a flame graph using Brendan Gregg's open source FlameGraph scripts (`stackcollapse-perf.pl` and `flamegraph.pl`, which you download separately):

```bash
sudo perf script | ./stackcollapse-perf.pl | ./flamegraph.pl > cpu.svg
```

Open `cpu.svg` in a browser. Look for the widest boxes at the top of the stacks: that is the code using the CPU itself.

- Profile just one process with `-p`, or one command with `perf record -g -- ./job.sh`.
- Save the `perf.data` file and note the date and the load when you took it. You will want to compare it with a later profile.

### Common mistakes
- Sampling for one second on a problem that comes and goes. Profile during the slow period.
- Reading a flame graph's left-to-right order as time. The boxes are sorted alphabetically, not by time.
- Concluding that a library function is the problem when the stacks have no symbols, so the real caller is hidden.
- Leaving `perf record` running and forgetting the `perf.data` file, which can grow large.

### Key terms
- **Profiling**: measuring where a program spends its time.
- **Sampling**: taking periodic snapshots of what the CPU is running.
- **Call stack**: the chain of function calls that led to the current function.
- **Flame graph**: a picture of sampled call stacks where box width shows the share of samples.

## Lesson 4: eBPF tools with bcc and bpftrace one-liners

`perf` and the basic counters show what is already measured. **eBPF** lets you ask a new question of a running kernel without changing it or rebooting: for example, which files is this process opening, or how long does each disk read take?

### Key ideas
- **eBPF** runs small, verified programs inside the kernel, attached to events such as system calls, kernel functions, tracepoints and timers. The kernel checks each program for safety before it loads, and it runs with low overhead.
- **bcc** is a collection of ready-made eBPF tools, for example `execsnoop` (new processes), `opensnoop` (files opened), `biolatency` (disk I/O latency histograms), `tcpconnect` (outgoing connections) and `runqlat` (CPU run queue delay).
- **bpftrace** is a short scripting language for writing your own one-line tracing programs.
- On Ubuntu the bcc tools come from the `bpfcc-tools` package and have names ending in `-bpfcc`, such as `opensnoop-bpfcc`. On RHEL-family systems install `bcc-tools`; the tools are in `/usr/share/bcc/tools/`.
- bpftrace comes from the `bpftrace` package on both families.
- Tracing needs root, and it needs a kernel with BPF support and matching headers or BTF data. Some hardened systems limit it, for example under Secure Boot kernel lockdown.
- Tracing every event on a busy system can still slow it. Filter by process ID or command name, and run for a short time.

### In practice
- Watch which files a command opens, for 10 seconds:

```bash
sudo opensnoop-bpfcc -p 1234
```

(On RHEL, run `/usr/share/bcc/tools/opensnoop -p 1234`.)

- Show a histogram of disk I/O latency, sampled every second for 5 seconds:

```bash
sudo biolatency-bpfcc 1 5
```

- Three bpftrace one-liners:

```bash
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_openat { printf("%s %s\n", comm, str(args->filename)); }'
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_read { @[comm] = count(); }'
sudo bpftrace -e 'tracepoint:block:block_rq_issue { @bytes = hist(args->bytes); }'
```

The first prints every file open. The second counts `read` calls by command name; press Ctrl-C to print the table. The third builds a histogram of disk request sizes.

- List what you can attach to:

```bash
sudo bpftrace -l 'tracepoint:syscalls:sys_enter_*' | head
```

- Stop a trace with Ctrl-C. A bpftrace program prints its maps when it exits.

### Common mistakes
- Running a trace with no filter on a busy server and adding load to a machine that was already slow.
- Looking for `opensnoop` on Ubuntu and not finding it. The installed name has the `-bpfcc` suffix.
- Expecting tracing to work inside a restricted container. The tools need access to the host's kernel, usually as root on the host.
- Reading a histogram without checking the unit. bcc latency tools default to microseconds, but some can print milliseconds.

### Key terms
- **eBPF**: a Linux feature for running small, checked programs inside the kernel to observe or filter events.
- **bcc**: a toolkit of prebuilt eBPF performance and tracing tools.
- **bpftrace**: a high-level language for short eBPF tracing programs.
- **Tracepoint**: a fixed, documented hook in the kernel that tracing tools can attach to.

## Lesson 5: Off-CPU and latency analysis

CPU profiling shows where a process spends the time it runs. Many slow requests spend most of their life **not running**: waiting for a disk, a lock, the network, or a turn on a busy CPU. That time is invisible to a CPU profile and is called off-CPU time.

### Key ideas
- A request's total time is **on-CPU time** plus **off-CPU time**. If a service is slow but its CPU use is low, the answer is almost always off-CPU.
- Typical reasons a task is off the CPU:
  - It is **blocked on I/O**, such as a disk read or a network reply.
  - It is **waiting for a lock** or a condition held by another thread.
  - It is **runnable but waiting for a CPU** because other tasks are using all of them. This is run queue latency.
  - It is **sleeping** on purpose, for example waiting for a timer.
- Tasks waiting on I/O often show state `D` (uninterruptible sleep) in `ps` and `top`. A pile-up of `D` tasks is a clue that storage is the problem.
- Off-CPU analysis records **why** and **for how long** tasks were blocked, together with their stacks, then summarises it, often as an off-CPU flame graph.
- `runqlat` reports how long runnable tasks waited for a CPU. High values with high CPU utilization mean CPU saturation.
- `biolatency` and `biosnoop` show disk request latency, and the `tcp` tools show network waits.
- Averages hide the slow tail. Use histograms and percentiles, since users notice the slowest requests.

### In practice
- Find tasks stuck in `D` state and what they wait on:

```bash
ps -eo state,pid,cmd | grep '^D'
sudo cat /proc/1234/stack
cat /proc/1234/wchan; echo
```

- Measure CPU run queue delay for 10 seconds:

```bash
sudo runqlat-bpfcc 10 1
```

- Record why one process was blocked and for how long, for 10 seconds, with stacks, using the bcc `offcputime` tool:

```bash
sudo offcputime-bpfcc -df -p 1234 10 > out.stacks
```

The `-f` option prints folded stacks that the FlameGraph scripts can turn into an off-CPU flame graph.

- Check context switches per process to see whether a service blocks and wakes often:

```bash
pidstat -w -p 1234 1 5
```

- Combine with the earlier lessons: PSI tells you the node is stalled on I/O, `biolatency` shows the disk is slow, and `offcputime` shows which code waits on it.

### Common mistakes
- Profiling CPU on a service that uses almost no CPU and concluding that nothing is wrong.
- Reading `await` from `iostat` as the application's latency. It is the disk's average, not what each request saw.
- Looking at average latency only. A 5 ms average can hide a handful of 2-second requests.
- Tracing every process instead of the one that is slow, which creates noise and overhead.

### Key terms
- **Off-CPU time**: time a task spends blocked or waiting instead of running.
- **Run queue latency**: time a runnable task waits for a CPU.
- **Uninterruptible sleep (D)**: a task state, usually waiting for I/O, that cannot be interrupted by a signal.
- **Tail latency**: the slowest few percent of requests, such as the 99th percentile.
