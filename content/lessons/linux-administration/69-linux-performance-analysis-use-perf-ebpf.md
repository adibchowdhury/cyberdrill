# Module 69: Linux Performance Analysis: USE Method, perf and eBPF

"The server is slow" is a symptom, not a diagnosis. This module gives you a method for finding the bottleneck, then the tools to look inside the kernel when the basic counters are not enough. You start with the USE method and a one-minute triage, read pressure stall information, profile CPU with `perf`, trace live systems with eBPF tools, and finally find out where time goes when a process is not running at all. All commands need root or `sudo` unless noted, and the package names below are for current Ubuntu and RHEL-family systems.

## Lesson 1: The USE method and a 60-second triage checklist

When a server is reported slow, the temptation is to type whatever commands come to mind and follow whatever looks odd. That wastes time and often leads you to the wrong cause. The USE method replaces it with a fixed question for every resource, so you check everything once and miss nothing obvious. By the end of this lesson you will be able to explain the three USE questions, run a ten-command triage in a set order, and write down what it showed so that the gaps tell you where to dig. It builds on Module 67, where you learned what the individual tools report.

### The three questions asked of every resource

A **resource** is any part of the system that work has to pass through: the CPUs, memory, each disk, each network interface, and also less obvious ones such as the number of open files allowed. The method, created by the performance engineer Brendan Gregg, asks three questions of each one.

**Utilization** asks how busy the resource is, as a share of time or capacity. A CPU used 70 percent of the time has a utilization of 70 percent. **Saturation** asks how much extra work is waiting because the resource is full: tasks in the run queue, memory being pushed out to swap, requests queued for a disk. **Errors** asks how many operations failed, such as disk I/O errors or dropped network packets.

Each question catches different faults. A disk at 40 percent utilization looks calm, but if its queue is long, work is waiting and users feel it. A network interface at 10 percent utilization that is dropping packets is a problem you would miss by watching throughput alone. Errors are cheap to check and the most often forgotten, so ask the question for every resource, every time. Each resource has its own way of answering. For a disk, utilization is `%util` in `iostat`, saturation is the queue length and wait time, and errors are the I/O errors in `dmesg`. For memory, utilization is how much is in use, saturation is any swapping, and errors include out-of-memory kills. Naming the measurement for each cell beforehand turns the method into a checklist you can follow while a manager is asking for an update.

### Why a fixed order beats instinct

The USE method does not fix anything; it tells you which resource to investigate. Its strength is that it is complete: if you have filled in utilization, saturation and errors for CPU, memory, disk and network, any resource that is a bottleneck must show up in one of those twelve answers. The ones you could not check are the gaps, and they tell you what to measure next. This also stops you from starting an expensive profiler before you know which resource is the problem.

### The 60-second triage

In practice you do this with a short, fixed list of standard commands that gives a first picture in about a minute. The commands, in order, are `uptime`, `dmesg | tail`, `vmstat 1 5`, `mpstat -P ALL 1 3`, `pidstat 1 3`, `iostat -xz 1 3`, `free -m`, `sar -n DEV 1 3`, `sar -n TCP,ETCP 1 3` and `top`. Each answers one question:

- `uptime` gives the load averages for 1, 5 and 15 minutes, so you see at once whether load is rising or falling.
- `dmesg | tail` shows the latest kernel messages, where out-of-memory kills, disk errors and network driver complaints appear.
- `vmstat 1 5` shows the run queue in `r` (CPU saturation if it exceeds the number of CPUs), swapping in `si` and `so`, and the CPU split.
- `mpstat -P ALL 1 3` shows each CPU separately. One CPU at 100 percent with the others idle points at a single-threaded program.
- `pidstat 1 3` shows which processes are using the CPU.
- `iostat -xz 1 3` shows disk utilization, queue size and wait times; `-z` hides disks with no activity.
- `free -m` shows memory and swap, where you read `available`.
- `sar -n DEV 1 3` shows throughput per network interface, and `sar -n TCP,ETCP 1 3` shows connection counts and retransmits.
- `top` closes the loop by showing which processes lead.

`iostat`, `mpstat`, `pidstat` and `sar` all come from the `sysstat` package, so install it before you need it.

### Writing the result down

As you go, keep a small table with a row for each resource and a column each for utilization, saturation and errors. For a web server whose users complain of timeouts, you might finish with CPU at 35 percent and a run queue of 1, memory with 6 GB available and no swapping, a disk at 95 percent utilization with a long queue, and a network with no drops. The disk row is the one with trouble, and the empty cells in the table, such as disk errors you did not check, show what remains to be looked at. Only then do you reach for a deeper tool, and you choose it for that resource: the disk row sends you to `biolatency` (Lesson 4), while a saturated CPU row would send you to `perf` (Lesson 3). Without the table, it is easy to profile the CPU of a server whose real fault is a slow disk. Compare with a baseline when you have one, because the same load average of 8 is ordinary on a busy 16-core batch server and a disaster on a 2-core web server.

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
- Write down what you saw for each resource in a short table: utilization, saturation, errors. The gaps in the table show what to check next.

### Common mistakes

- Looking only at the load average. On Linux it counts tasks waiting for disk as well as CPU, so a high load can be an I/O problem.
- Reading `free` memory as "unused" and worrying that it is low. Linux uses spare memory for the page cache.
- Skipping `dmesg`. An OOM kill or a failing disk explains many "slow" reports in one line.
- Starting a profiler before knowing which resource is the bottleneck.

### Key ideas

- For every resource (CPU, memory, disks, network interfaces), check utilization, saturation and errors.
- A resource below 100 percent utilization can still be a problem if it has saturation or errors.
- The USE method finds which resource to investigate; it is not a fix.
- The 60-second triage runs a fixed list of standard commands for a first picture.
- Compare with a baseline when you have one.

### Key terms

- **USE method**: checking utilization, saturation and errors for every resource.
- **Saturation**: work that is queued or waiting because a resource is fully used.
- **Triage**: a quick first pass to decide where to look in more depth.
- **Baseline**: measurements from a normal day, for comparison.

## Lesson 2: Pressure Stall Information and what some versus full mean

Utilization tells you how busy a resource is, but not whether anyone is suffering because of it. A CPU can be 90 percent used while every task gets its turn at once, or 60 percent used while tasks queue for a long time. Pressure Stall Information, or PSI, is the kernel's direct measure of the time tasks actually lost waiting for CPU, memory or disk, which is exactly the saturation question of the USE method. By the end of this lesson you will be able to read the three PSI files, explain the difference between `some` and `full`, and find which service is under pressure.

### Why a stall percentage is more honest than utilization

Imagine a database server whose disk shows 80 percent utilization. Is that a problem? It depends on whether queries are waiting. PSI answers this by measuring stalls: the share of wall-clock time during which tasks were ready to do work but could not, because a resource was missing. This is why PSI is so useful: it counts lost time, which is what the user experiences, and not how full the resource is. It was added in Linux kernel 4.20 and is available on current Ubuntu and RHEL-family kernels. It exposes three files: `/proc/pressure/cpu`, `/proc/pressure/memory` and `/proc/pressure/io`.

### Reading the file

Each file has the same layout. Memory under stress might look like this:

```text
some avg10=12.45 avg60=8.10 avg300=2.31 total=5543210
full avg10=6.20 avg60=3.44 avg300=0.98 total=2310987
```

The three `avg` figures are percentages of time, averaged over the last 10, 60 and 300 seconds. They work like the 1, 5 and 15 minute load averages: comparing them shows whether the pressure is new, steady or fading. The `total` is the cumulative stall time in microseconds since boot, which monitoring systems use to detect short spikes that would hardly move an average. If you read the file twice and subtract the first `total` from the second, you get the exact stall time in between, which is how a monitoring agent turns it into a graph. The numbers are percentages of elapsed time, so 12.45 means that for about an eighth of the last ten seconds, some task was waiting.

### What some and full mean

The two lines answer different questions. The **some** line is the share of time during which at least one task was stalled waiting for the resource. Some work was delayed, but the resource was still doing useful work for other tasks. The **full** line is the share of time during which all non-idle tasks were stalled at the same moment. Nothing useful got done in that time, which the kernel documentation describes as the system wasting capacity, and a workload that spends long periods in it is thrashing.

In the sample above, in the last 10 seconds some task waited on memory for 12.45 percent of the time, and for 6.20 percent of the time every task was stuck. A short spike of `some` is normal on any busy machine. A steady `full` figure above zero on memory or I/O is the sign of real lost throughput. The CPU file is a special case: the kernel documentation says `full` is undefined for CPU at system level, and the file shows it as zero (a line that appears from kernel 5.13) only for backward compatibility. Read the `some` line for CPU.

### Finding which service is suffering

The files in `/proc/pressure/` show all workloads together, so a system-wide number cannot tell you which service is responsible. Control groups, the kernel feature that systemd uses to group the processes of a service, each have their own pressure files, named `cpu.pressure`, `memory.pressure` and `io.pressure`, in the cgroup's directory. With cgroup version 2, `systemctl show nginx.service -p ControlGroup` prints the cgroup path, and you read the files below `/sys/fs/cgroup/`. Comparing the services tells you which one is stalling. PSI also drives tools such as `systemd-oomd`, which can end a cgroup that stays under heavy memory pressure.

### When the files are missing

If `/proc/pressure/` does not exist, the kernel was built without PSI or the feature is switched off. Look in `/proc/cmdline` for `psi=0`, which disables it, and check the distribution's documentation for how to enable it. On a kernel that was built with PSI but ships with it off by default, adding `psi=1` to the kernel command line and rebooting turns it on. Because the numbers only start counting from boot, a freshly enabled PSI has no history, so enable it on servers before the incident and not during it. A machine without PSI is not left without options: you fall back on the saturation measures from Module 67, such as the run queue, swapping and disk wait times, which are less direct but still work.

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

### Key ideas

- PSI is available on Linux kernels 4.20 and later, in `/proc/pressure/cpu`, `memory` and `io`.
- Each file reports the share of time tasks were stalled, averaged over 10, 60 and 300 seconds, plus a total in microseconds.
- `some` means at least one task was stalled. `full` means all non-idle tasks were stalled at once.
- A steady `full` above zero on memory or I/O means real lost throughput. For CPU, read `some`.
- Control groups have their own pressure files, so you can find the service that is suffering.

### Key terms

- **PSI**: Pressure Stall Information, the kernel's measure of time lost waiting for CPU, memory or I/O.
- **some**: at least one task was stalled.
- **full**: every non-idle task was stalled at the same time.
- **avg10, avg60, avg300**: stall percentages averaged over 10, 60 and 300 seconds.

## Lesson 3: CPU profiling with perf and flame graphs

Suppose the triage shows the CPUs are saturated: the run queue is long and `us` is near 100 percent. You now know the CPU is the bottleneck, but not which code is using it. A **profiler** answers that. By the end of this lesson you will be able to use `perf` to count events, to sample which functions are running, to record call stacks, and to read a flame graph, the picture most commonly used to show the result. The example is a service called `report-api` that has pinned four CPUs since a new release.

### The idea behind sampling

You could try to time every function call, but that slows the program down so much that the result is misleading. A **sampling profiler** takes a cheaper approach. Many times a second, at a fixed rate such as 99 times per second, it interrupts each CPU, notes which function was running and what chain of calls led to it, and carries on. After 30 seconds you have thousands of samples. A function that was running in 40 percent of them is using about 40 percent of the CPU time. The picture is statistical but accurate enough to point at the guilty code, and the overhead stays low.

`perf` is the standard profiling tool on Linux. It builds on **performance events** in the kernel, which include the sampling timer and the counters inside the processor. On Ubuntu you install `linux-tools-common` and the `linux-tools` package matching your kernel version. On RHEL-family systems the package is named `perf`.

### Counting and watching: perf stat and perf top

Start with the cheapest questions. `perf stat` runs a command, or watches a running process, and prints totals such as how many instructions and cycles it used and how many context switches it made. `sudo perf stat -p 1234 -- sleep 10` counts events for process 1234 for ten seconds. This answers "how much" but not "where".

`perf top` answers "where" live. It shows a continuously updated list of the functions currently using the most CPU, in the way `top` shows processes. It is a fast way to see whether, say, the kernel's networking code or the program's own JSON parser dominates.

### Recording a profile

For something you can save and study later, use `perf record`. The command `sudo perf record -F 99 -a -g -- sleep 30` samples at 99 Hz (`-F 99`), on all CPUs (`-a`), with call stacks (`-g`), for 30 seconds (the `sleep 30` supplies the duration). The samples are written to a file called `perf.data`, and `sudo perf report --stdio | head -40` prints a summary sorted by the functions that appear most often. To profile a single process, use `-p` with its PID in place of `-a`, and to profile one command, put it after the double dash: `perf record -g -- ./job.sh`.

Without `-g`, you only learn the function that was running when the sample was taken. With it, you also learn the path that led there. This matters because a general-purpose function such as a memory copy appears under everything, and only the stack shows which caller is the real cause.

### Reading a flame graph

A report listing thousands of stacks is hard to read. A **flame graph** draws them as a stack of boxes. Each box is a function. The box below it is its caller, so the bottom row is where every stack begins, and the boxes on top are the functions that were actually running on the CPU. The width of a box is the share of samples that included that function, so a wide box is where the time goes. The vertical axis is only the depth of the call stack, not time, and the left-to-right order is alphabetical, so you do not read it as a timeline.

To make one you use Brendan Gregg's open-source FlameGraph scripts, which you download separately: `sudo perf script | ./stackcollapse-perf.pl | ./flamegraph.pl > cpu.svg`. Open `cpu.svg` in a browser, look for the widest boxes at the top of the stacks, and read downwards to see who called them. If a wide plateau in `report-api` turns out to be a function called `render_csv`, you have found the thing to give to the developers.

### What can go wrong with a profile

A profile is only as good as its symbols. If a program has no symbol information, the report shows raw addresses. If it was compiled without **frame pointers**, a register convention that lets the tool walk up the call chain, the stacks can be broken or short. Installing the package's debug symbols usually fixes the first problem. Access to `perf` is also limited for ordinary users by the kernel setting `kernel.perf_event_paranoid`, which is why the examples use `sudo`. The kernel's documented default is 2, which lets an unprivileged user measure only their own processes, in user space, and some distributions set it stricter. The kernel documentation says the `CAP_PERFMON` capability lifts the limit (`CAP_SYS_ADMIN` still works but is discouraged for this), so on a production machine you profile as root or with a deliberately granted capability, not by lowering the setting for everyone.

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

### Key ideas

- `perf` samples what the CPUs are running, at a fixed rate, and counts which functions appear.
- `perf stat` counts events, `perf top` shows busy functions live, and `perf record` with `perf report` saves and summarises samples.
- `-g` records call stacks, so you see the path that led to a hot function.
- In a flame graph, width is the share of samples, height is stack depth, and the order is not time.
- Profiles need symbols, and access can be restricted by `kernel.perf_event_paranoid`.

### Key terms

- **Profiling**: measuring where a program spends its time.
- **Sampling**: taking periodic snapshots of what the CPU is running.
- **Call stack**: the chain of function calls that led to the current function.
- **Flame graph**: a picture of sampled call stacks where box width shows the share of samples.

## Lesson 4: eBPF tools with bcc and bpftrace one-liners

`perf` and the basic counters show what the system already measures. Often your question is different: which files is this process opening? How long does each disk read take? Who is making outgoing connections? Nobody pre-built a counter for that. **eBPF** lets you ask such a new question of a running kernel without rebooting it or changing its code. By the end of this lesson you will understand what eBPF is, use the ready-made bcc tools, and write simple bpftrace one-liners, while knowing how to keep the tracing from harming the system you are examining.

### What eBPF is and why it is safe

The kernel is the most privileged part of the operating system, and a bug in it can crash the machine, so normally you cannot add code to it casually. eBPF is a kernel feature that lets you load small programs and attach them to events: a system call being made, a function in the kernel being entered, a **tracepoint** (a fixed, documented hook placed in the kernel for this purpose), or a timer. Before a program runs, the kernel's **verifier** checks it for safety, for example that it cannot loop forever or read arbitrary memory. Verified programs run inside the kernel with low overhead and report their results to a user-space tool. This is why eBPF is the standard way to observe a live production system.

### Ready-made tools: bcc

Writing eBPF programs directly is difficult, so the **bcc** project provides a collection of finished tools. A few you will use often:

| Tool | What it shows |
| --- | --- |
| `execsnoop` | Every new process started, with its arguments |
| `opensnoop` | Every file opened, and by which process |
| `biolatency` | A histogram of disk I/O latency |
| `tcpconnect` | Every outgoing TCP connection |
| `runqlat` | How long runnable tasks waited for a CPU |

On Ubuntu they come from the `bpfcc-tools` package and their names end in `-bpfcc`, so you run `opensnoop-bpfcc`. On RHEL-family systems you install `bcc-tools`, and the tools live in `/usr/share/bcc/tools/`, with the plain names. Because the name differs, "command not found" for `opensnoop` on Ubuntu usually means you need the suffix.

For example, if `report-api` fails to find a configuration file, `sudo opensnoop-bpfcc -p 1234` prints each file it opens and whether it worked, similar to what `strace` shows (Module 68), but with less slowdown. `sudo biolatency-bpfcc 1 5` prints five one-second histograms of how long disk requests took, which shows at a glance whether a disk has a slow tail. A histogram groups requests into ranges of time, so a healthy disk shows most requests in the lowest ranges, while a disk with trouble shows a second, smaller group of requests far to the right. Those few slow requests are the ones users complain about, and they would be hidden in an average. Likewise `execsnoop` is the tool to use when something keeps starting short-lived processes that you cannot catch with `ps`, such as a runaway script, because it prints each new process the moment it starts.

### Your own questions: bpftrace

When no ready-made tool matches, **bpftrace** is a short scripting language for writing your own tracing programs, often in a single line. A program is written as `probe { action }`. The probe names what to attach to, such as `tracepoint:syscalls:sys_enter_openat`, which fires every time any process calls `openat`. Inside the action, `comm` is the name of the current command and `args` holds the arguments of the event. The line `bpftrace -e 'tracepoint:syscalls:sys_enter_read { @[comm] = count(); }'` uses a **map**, a table whose name begins with `@`, to count read calls per command name. When you press Ctrl-C, bpftrace prints the map. Another example builds a histogram with `hist()`. To discover what you can attach to, `sudo bpftrace -l 'tracepoint:syscalls:sys_enter_*' | head` lists matching probes.

### Requirements and cautions

Tracing needs root and a kernel built with BPF support. The tools may also need kernel headers or BTF type information matching the running kernel, and some hardened systems limit eBPF, for instance when Secure Boot puts the kernel in lockdown mode. A restricted container often cannot trace, because it does not have access to the host's kernel in the necessary way; you run the tools as root on the host.

eBPF is light, but not free. Tracing every event on a busy server, such as every `read` call, can slow it down further. Filter by process ID or command name, run for a short time and stop with Ctrl-C. On a production server, try the tool first on a test machine with the same kernel if you can, and tell the system owner that you are about to trace, as you would before attaching a debugger.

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

### Key ideas

- eBPF runs small, verified programs inside the kernel, attached to events such as system calls, kernel functions, tracepoints and timers.
- bcc is a collection of ready-made tools such as `execsnoop`, `opensnoop`, `biolatency`, `tcpconnect` and `runqlat`.
- bpftrace is a scripting language for short one-line tracing programs.
- On Ubuntu bcc tools end in `-bpfcc`. On RHEL-family systems they are in `/usr/share/bcc/tools/`.
- Tracing needs root and BPF support, and should be filtered and short on busy systems.

### Key terms

- **eBPF**: a Linux feature for running small, checked programs inside the kernel to observe or filter events.
- **bcc**: a toolkit of prebuilt eBPF performance and tracing tools.
- **bpftrace**: a high-level language for short eBPF tracing programs.
- **Tracepoint**: a fixed, documented hook in the kernel that tracing tools can attach to.

## Lesson 5: Off-CPU and latency analysis

CPU profiling shows where a process spends the time it runs. But picture a web request that takes two seconds while the service barely uses any CPU. A CPU profile of it shows almost nothing, because for most of those two seconds the request was not running at all. It was waiting. This lesson teaches you to measure that waiting, called off-CPU time, and to pin it on a cause: a disk, a lock, the network or a queue for the CPU itself. By the end you will know which tool answers which kind of wait, and why you should look at the slowest requests, not the average.

### Where a request's time goes

A request's total time is **on-CPU time**, when its code is executing, plus **off-CPU time**, when it is not. If a service is slow while its CPU use is low, the answer is almost always off-CPU. A task leaves the CPU for four main reasons.

First, it is **blocked on I/O**, for example waiting for a disk read or a reply from a database. Second, it is **waiting for a lock** or a condition that another thread holds. Third, it is **runnable but waiting for a CPU**, because other tasks are using all of them; the time it spends in the run queue is called **run queue latency**. Fourth, it is **sleeping** on purpose, for instance until a timer fires, which is usually not a problem.

The sorts of wait leave different marks. Tasks waiting on storage often appear in state `D`, uninterruptible sleep, in `ps` and `top` (Lesson 4 of Module 68 explains why), so a pile of `D` tasks is a strong clue that storage is the problem. Tasks waiting for a CPU show up as a long run queue, which you saw in the triage in Lesson 1.

### Following the evidence down

Use the earlier lessons as a funnel. PSI (Lesson 2) tells you at system level that the node is stalled on I/O. Then look at that disk. `biolatency` prints a histogram of how long disk requests take, and `biosnoop` lists individual slow requests with the process that issued them. If the stall is CPU waiting, `runqlat` reports how long runnable tasks waited for a CPU; high values together with high CPU utilization mean CPU saturation. For waits on the network, the bcc `tcp` tools show connection and retransmit delays.

To find which code in your own service is waiting, use `offcputime` from bcc. It records, for the process you choose, every time it left the CPU, why, how long and the call stack at that point, then adds the times up per stack. Running `sudo offcputime-bpfcc -df -p 1234 10 > out.stacks` traces process 1234 for 10 seconds. The `-f` option prints "folded" stacks that the FlameGraph scripts from Lesson 3 can turn into an **off-CPU flame graph**. Here the width of a box is time spent blocked, not time running, so the widest boxes show where the service waits longest. If the widest one ends in a database client call, you know where to look.

### Do not trust averages

Latency is the time one operation takes, and users notice the slowest ones. An average of 5 milliseconds can hide a handful of 2-second requests, because the many fast requests pull the mean down. For this reason, use histograms, which show the whole distribution, and percentiles. The 99th percentile means that 99 percent of requests were faster than this value, and the slowest percent were slower. Reporting the high percentiles is called looking at **tail latency**. Also be careful with the `await` column of `iostat`: it is the average wait the disk reports, not what each application request saw, since requests can also wait in queues above the disk.

### Keeping the tracing focused

As in the previous lesson, trace the one slow process and not everything on the machine. A trace of every process produces noise that hides the answer and adds load to a system already struggling. Decide which question you are asking first, and write it down before you start typing: "is it the CPU queue, the disk, a lock or the network?", pick the tool for that question, and run it for a short window while the slowness is happening. A trace taken after the problem has passed shows a healthy system and proves nothing. When the slowness comes and goes, wait for it, or start the trace from a script that watches for the symptom.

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

### Key ideas

- A request's time is on-CPU time plus off-CPU time. A slow service with low CPU use is almost always off-CPU.
- Tasks are off the CPU because they are blocked on I/O, waiting for a lock, waiting in the run queue, or sleeping on purpose.
- A pile of tasks in `D` state points to storage.
- `runqlat` shows run queue delay, `biolatency` and `biosnoop` show disk latency, and `offcputime` shows which code blocks and for how long.
- Use histograms and percentiles, because users notice the slowest requests.

### Key terms

- **Off-CPU time**: time a task spends blocked or waiting instead of running.
- **Run queue latency**: time a runnable task waits for a CPU.
- **Uninterruptible sleep (D)**: a task state, usually waiting for I/O, that cannot be interrupted by a signal.
- **Tail latency**: the slowest few percent of requests, such as the 99th percentile.
