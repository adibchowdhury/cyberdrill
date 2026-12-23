# Module 69: Linux Performance Analysis: USE Method, perf and eBPF

"The server is slow" is a symptom, not a diagnosis. This module gives you a method for finding the bottleneck, then the tools to look inside the kernel when the basic counters are not enough. You start with the USE method and a one-minute triage, read pressure stall information, profile CPU with `perf`, trace live systems with eBPF tools, and finally find out where time goes when a process is not running at all. All commands need root or `sudo` unless noted, and the package names below are for current Ubuntu and RHEL-family systems.

## Lesson 1: The USE method and a 60-second triage checklist

At 14:20 a colleague writes: "checkout is slow on `web02`". That is all you know. The server has 4 CPUs, 16 GB of memory, one disk and one network interface, and the slowness could come from any of them or from something else entirely. Most people react by running whichever command they remember first, which finds the problem only by luck. This lesson gives you a method that makes you look at each resource once, in a fixed order, so that you find the bottleneck in a minute or two and know what to investigate next.

### Resources and the three questions

The method is called USE, and it was described by the performance engineer Brendan Gregg. You list the physical resources of the machine: CPUs, memory, storage devices, network interfaces. For each one you ask three questions. **Utilization** is how busy the resource is, as the share of time it was working or the share of its capacity in use. **Saturation** is how much extra work is waiting because the resource has no spare capacity: tasks queued for a CPU, requests queued at a disk, memory pages being pushed out to swap. **Errors** are counts of operations that failed, such as disk read errors or dropped network packets.

The three answers do different jobs. A resource at high utilization is only busy, which may be exactly what you paid for. A resource with saturation is delaying real work, and that is what users feel as slowness. Errors need no interpretation: any growing error counter deserves attention, and checking them is quick. A disk can be only 40% utilized and still be the problem if it also reports I/O errors, and a CPU can be at 100% and fine if nothing is waiting for it. Asking all three questions for every resource is what stops you from staring at CPU graphs while the real fault is a failing network card.

### The 60-second triage

For the first look, a short fixed list of standard commands covers every resource. Run them in order and read each result before the next. `uptime` prints the load averages for the last 1, 5 and 15 minutes. The load average counts tasks that are running, waiting for a CPU, or on Linux also waiting in uninterruptible I/O sleep, so it measures demand rather than CPU alone. Compare it with the number of CPUs: a load of 8 on a 4-CPU machine means about twice as many tasks want to run as there are CPUs, while the same 8 on a 16-CPU machine is comfortable. If the 1-minute figure is much lower than the 15-minute figure, the trouble may already be over.

Next, `dmesg | tail` prints the latest kernel messages. This is the cheapest check for errors: it shows out-of-memory kills, disk errors and network driver resets in a line each, and they explain many reports at once. Then `vmstat 1 5` prints a line per second for five seconds. The column `r` is the number of tasks runnable or running, so if it stays above the CPU count the CPUs are saturated. The columns `si` and `so` show memory swapped in and out, and any steady non-zero value means memory pressure. The columns `us`, `sy`, `id` and `wa` split CPU time into user code, kernel code, idle and waiting for I/O.

`mpstat -P ALL 1 3` shows each CPU separately. If one CPU is at 100% and the others idle, one single-threaded process is the limit, and the average over all CPUs hides it. `pidstat 1 3` then shows which processes use the CPU. `iostat -xz 1 3` shows each disk: `%util` is how busy it is, `aqu-sz` the average queue length (the saturation signal) and `await` the average time requests spent waiting and being served. `free -m` shows memory; look at the `available` column, because Linux uses otherwise idle memory as a file cache and shows it as used, so a small `free` is normal. Finally `sar -n DEV 1 3` shows throughput per network interface, and `sar -n TCP,ETCP 1 3` shows connection counts and retransmits, which are saturation and error signs for the network. The programs `iostat`, `mpstat`, `pidstat` and `sar` all come from the `sysstat` package, so install it before an incident, not during one.

### Turning the output into a decision

Write what you found as a small table with the resources down the side and utilization, saturation and errors across the top. Fill in each cell from the commands. On `web02` you might find: CPU utilization 35%, no run queue, no errors; memory 70% used with plenty available and no swapping; disk `%util` at 98% with a queue of 12 and `await` of 80 ms; network quiet. The disk row is the only one with saturation, so you investigate storage, perhaps with the tools in the next lessons, and you leave the CPU alone. The gaps in the table also tell you what you have not checked yet.

Compare against a baseline whenever you have one, meaning measurements from a normal day. Numbers mean little alone: 80 ms of disk wait is a disaster for an SSD and ordinary for a busy spinning disk. This is why teams that take regular `sar` data find problems faster, since they can say what changed instead of what looks big.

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

### Key ideas
- For every resource, ask about utilization, saturation and errors; saturation is what users feel.
- The 60-second triage covers CPU, memory, disk and network with standard commands from `procps` and `sysstat`.
- Compare run queue with CPU count, and queue length and wait with the device's normal behaviour.
- Fill in a resource table and investigate the one resource with saturation or errors.
- Use a baseline: the same number can be healthy on one machine and a fault on another.

### Key terms
- **USE method**: checking utilization, saturation and errors for every resource.
- **Saturation**: work that is queued or waiting because a resource is fully used.
- **Triage**: a quick first pass to decide where to look in more depth.
- **Baseline**: measurements from a normal day, for comparison.

## Lesson 2: Pressure Stall Information and what some versus full mean

Suppose the triage on `web02` showed disk utilization of 98%. Does that mean requests were delayed? Not necessarily: a disk can be fully busy and serve everyone promptly. The counters you used in lesson 1 mostly describe how busy a resource is. What you really want to know is how much time work spent waiting for it. Pressure Stall Information, or PSI, is the kernel's direct answer to that question, so it measures saturation instead of leaving you to infer it.

### What PSI measures

The kernel watches every task and notes when a task could run but is stalled because it must wait for the CPU, for memory to be freed or loaded, or for I/O to finish. It adds this up and exports it as three files: `/proc/pressure/cpu`, `/proc/pressure/memory` and `/proc/pressure/io`. PSI has been in the kernel since version 4.20, and current Ubuntu and RHEL-family kernels include it.

Each file has lines in the same format: `some avg10=12.45 avg60=8.10 avg300=2.31 total=5543210`. The three averages are percentages of wall-clock time over the last 10, 60 and 300 seconds, so `avg10=12.45` means that for 12.45% of the last 10 seconds the condition held. The `total` is the stall time since boot, in microseconds, which is useful if you want to compute your own rates. Reading the three averages together shows the trend: if `avg10` is high and `avg300` is low, the pressure has just started, and if all three are high, it has lasted.

### Some versus full

The two line names are the key to reading PSI. The `some` line is the share of time in which at least one task was stalled. Work is being delayed, but other tasks were still running, so the resource was still doing useful work. The `full` line is the share of time in which all non-idle tasks were stalled at the same moment. In that state nothing productive happens: the CPUs wait for memory or disk instead of running code. The kernel documentation describes a workload spending a long time in this state as thrashing.

Take memory as an example. If `some` is 12% and `full` is 0, a few tasks occasionally wait while the kernel reclaims memory for them, but the rest keep working, which is acceptable. If `full` is 6%, then for 6% of the time every task that wanted to run was stuck waiting for memory. A machine that is swapping heavily or fighting for page cache shows exactly this. For I/O the reading is the same: `some` means at least one task waits for disk, and `full` means all of them do. Short spikes in `some` are normal on a busy system. A `full` value that stays above zero on memory or I/O, over the 60 and 300 second averages, means the workload is really losing throughput.

The CPU file is a special case. At the whole-system level only the `some` line is meaningful, because there is always something running when tasks are waiting for CPU time. The kernel prints a `full` line for compatibility with a value of zero, and only control groups report a real CPU `full` value, since kernel 5.13. For the CPU, then, read `some`: how much of the time did a runnable task wait for a turn?

### Finding which service is hurting

The system-wide files add up all workloads, which tells you the machine is under pressure but not which service suffers or causes it. Linux control groups (cgroups) are the mechanism systemd uses to group the processes of one service. On a system using cgroup version 2, every group has its own `cpu.pressure`, `memory.pressure` and `io.pressure` files in its directory. For the web server, `systemctl show nginx.service -p ControlGroup` prints its group path, and reading `memory.pressure` in that directory under `/sys/fs/cgroup` shows only that service's stalls. Comparing the files of the services on the machine tells you which of them is being starved, and the pressure on a parent group such as `system.slice` shows everything below it.

PSI is also used by the system itself. The service `systemd-oomd` watches memory pressure on cgroups and can end a group that stays under heavy pressure for too long, before the kernel's last-resort OOM killer has to act. If the files under `/proc/pressure/` do not exist, the kernel was built without PSI, or it is disabled. You can check `/proc/cmdline` for `psi=0`, which turns it off; some kernels are built with PSI off by default and need `psi=1` on the boot command line.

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
- PSI reports the share of time tasks were stalled waiting for CPU, memory or I/O, so it measures saturation directly.
- `some` means at least one task stalled; `full` means all non-idle tasks stalled together, which is real lost throughput.
- The averages cover 10, 60 and 300 seconds; compare them to see whether pressure is new or sustained.
- System-wide `cpu` has no meaningful `full`; cgroup files give per-service pressure.

### Key terms
- **PSI**: Pressure Stall Information, the kernel's measure of time lost waiting for CPU, memory or I/O.
- **some**: at least one task was stalled.
- **full**: every non-idle task was stalled at the same time.
- **avg10, avg60, avg300**: stall percentages averaged over 10, 60 and 300 seconds.

## Lesson 3: CPU profiling with perf and flame graphs

Now suppose the triage on `web02` had pointed at the CPU: all four CPUs at 95%, a run queue above four, and `pidstat` showing the checkout application as the main user. You know which process burns the CPU, but not which part of its code. The process has hundreds of functions and reading source code to guess is slow. A profiler answers the question by measurement. `perf` is the profiler built into Linux, and with it you can find the few functions that account for most of the CPU time in a few minutes.

### How sampling works

A profiler cannot log every function call, since that would slow the program down more than the problem does. Instead `perf` samples. At a fixed rate, for example 99 times a second, it interrupts each CPU, notes which function was running at that instant, and moves on. After 30 seconds you have thousands of samples, and the functions that appear most often are the ones using the most CPU time, just as a poll of a few thousand voters reflects a whole country. The odd rate 99 instead of 100 avoids sampling in step with timers that fire exactly 100 times a second.

`perf` relies on the kernel's performance events, so it needs a version matching the running kernel. On Ubuntu install `linux-tools-common` and the `linux-tools` package for your kernel version, and on RHEL-family systems install the `perf` package. Regular users may be limited by the `kernel.perf_event_paranoid` setting; running as root avoids this.

### Counting, watching and recording

`perf` has several subcommands, and three do most of the work. `perf stat` counts events for a process or a command: how many instructions and CPU cycles it used, and how many context switches. It tells you how much, but not where, so it is a quick way to compare two runs. `perf top` shows the functions that use most CPU right now and updates live, much like `top` does for processes, which is handy for a first look.

`perf record` is the one for evidence. It takes samples and saves them in a file called `perf.data`, and `perf report` reads that file and prints the functions ranked by their share of samples. The usual command is `sudo perf record -F 99 -a -g -- sleep 30`. The option `-F 99` sets the sampling rate, `-a` samples all CPUs, `-g` records the call stack with each sample, and `-- sleep 30` means "record for as long as this command runs", here 30 seconds. Recording the stack is important. Without it you learn that the function `memcpy` is hot, which is useless because everything calls `memcpy`. With it you also learn that it is hot because `render_cart` called `serialize_items` which called it, and that is something you can act on.

### Reading a flame graph

A report with thousands of stacks is hard to read as text, so a flame graph draws it. Each rectangle is a function. A function's callees are stacked above it, so the bottom is the program's entry point and the top is the code that was actually running on the CPU. The width of a rectangle is the share of samples that contained that function, so wide means expensive. The vertical axis is only the depth of the call stack. It is not time, and the left-to-right order carries no meaning either, because boxes at the same level are sorted alphabetically to merge identical stacks.

To read one, look for the widest rectangles near the top, since the top is where the CPU spent time itself rather than waiting for callees. If `serialize_items` is 40% wide with almost nothing above it, that function is where 40% of the CPU goes, and you now have a precise question for the developers. The flame graph scripts are not part of `perf`. Brendan Gregg's open source FlameGraph project provides `stackcollapse-perf.pl` and `flamegraph.pl`, which you download separately, and you pipe the output of `perf script` through them to produce an SVG you open in a browser.

### Getting usable stacks

A profile is only as good as its symbols. The kernel writes raw addresses, and `perf` translates them to function names using the symbol tables of the programs and libraries. A stripped binary shows only hexadecimal addresses, and the fix is usually to install the package's debug symbols. A second problem is that stack recording by default follows frame pointers, which many compilers leave out for speed, so stacks of such programs end after a frame or two. The `--call-graph dwarf` option records more of the stack and can work around it at a higher cost, and the program can also be rebuilt with frame pointers. Without good stacks you still learn which process is hot, but not why.

Finally, profile the right moment. A problem that comes in bursts needs a recording that covers the slow period, and a one-second sample of a quiet moment proves nothing. Keep `perf.data` and note the date and the load, so that after a fix you can record again and compare.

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
- `perf` samples what the CPUs run at a fixed rate; the functions seen most often use the most CPU.
- `perf stat` counts, `perf top` shows live, `perf record` plus `perf report` give evidence.
- Record stacks with `-g` so you see who called the hot function.
- In a flame graph, width is share of samples; depth is stack depth; order is not time.
- Symbols and frame pointers decide whether stacks are readable.

### Key terms
- **Profiling**: measuring where a program spends its time.
- **Sampling**: taking periodic snapshots of what the CPU is running.
- **Call stack**: the chain of function calls that led to the current function.
- **Flame graph**: a picture of sampled call stacks where box width shows the share of samples.

## Lesson 4: eBPF tools with bcc and bpftrace one-liners

Counters such as `vmstat` and profilers such as `perf` show what the kernel already measures. But the question in front of you is often a new one: which files is the checkout service opening a thousand times a second? Which disk requests take longer than 100 ms? How long does each process wait for a CPU? Before eBPF, answering these meant a kernel patch or a reboot, or guessing. eBPF lets you ask the running kernel a custom question and get an answer in seconds, without changing the system, and the tools in this lesson put it within reach of an ordinary administrator.

### What eBPF is

eBPF is a feature of the Linux kernel that runs small programs inside the kernel, attached to events. The events can be a system call being entered, a kernel function being called, a tracepoint (a fixed, documented hook placed in the kernel by its developers), or a timer. When the event happens, your small program runs, records something such as a count, a time or a name, and stores it in a table that you read from user space. The kernel first checks each program with a verifier that proves it cannot crash the kernel, loop forever or read arbitrary memory, which is what makes it safe to load on a live server. Because the programs run in the kernel and only keep the summary you asked for, the overhead is much lower than copying every event out to a user-space tool.

You rarely write eBPF directly. Two projects wrap it. **bcc** is a collection of ready-made tools, each answering one question. **bpftrace** is a short scripting language for writing your own tracing programs in a line or two. Use a bcc tool when one fits your question, and bpftrace when it does not.

### Installing and running the tools

On Ubuntu the bcc tools come from the `bpfcc-tools` package, and each is installed with the suffix `-bpfcc`, so `opensnoop` is `opensnoop-bpfcc`. On RHEL-family systems you install `bcc-tools`, and the tools live in `/usr/share/bcc/tools/`, without a suffix. The `bpftrace` package is the same name on both. Loading eBPF programs needs root, a kernel with BPF support and, for many tools, either kernel headers or BTF type information. Hardened systems can restrict it, for instance when Secure Boot puts the kernel in lockdown mode, and a container normally cannot do it, since the programs attach to the host's kernel.

The bcc tools you will use most map to the resources from lesson 1. `execsnoop` prints every new process as it starts, which finds short-lived commands a cron job or script launches that never appear in `top`. `opensnoop` prints files being opened, with the process and the result, so you can see which config file a program reads or which missing file it keeps trying. `biolatency` prints a histogram of disk I/O latency, which shows whether the few slow requests behind a slow average exist. `tcpconnect` prints outgoing TCP connections, and `runqlat` shows how long runnable tasks waited for a CPU.

### One-line questions with bpftrace

A bpftrace program has the form `probe { action }`. The probe names an event and the action runs when it fires. Take `tracepoint:syscalls:sys_enter_openat { printf("%s %s\n", comm, str(args->filename)); }`. The probe fires every time any process enters the `openat` system call. In the action, `comm` is the name of the running command, `args->filename` is the pointer to the file name argument, and `str()` turns it into text, so each open prints the command and the file. It is a system-wide `opensnoop` in one line.

Counting is done with maps, whose names start with `@`. In `tracepoint:syscalls:sys_enter_read { @[comm] = count(); }`, the map `@` is indexed by command name, and `count()` adds one each time. When you press Ctrl-C, bpftrace prints the map, so you see which commands performed the most reads. The same idea with `hist()` produces a histogram: `tracepoint:block:block_rq_issue { @bytes = hist(args->bytes); }` collects the sizes of disk requests in power-of-two buckets, to show whether your storage sees many small requests or a few large ones. To find what you can attach to, list probes with a pattern: `sudo bpftrace -l 'tracepoint:syscalls:sys_enter_*'`.

### Using tracing safely

Although eBPF is efficient, tracing every event on a busy server is not free. A tool attached to every `read` call on a machine making a million of them a second adds measurable load, on a server that was already slow. Narrow the question before you start: filter by process ID with `-p`, or by command name, and run for a short, bounded time. Stop with Ctrl-C and let the tool print its summary. Also read the units of what you are shown. bcc latency tools print microseconds by default, and some have an option for milliseconds, so a histogram label is only meaningful once you know the unit.

### In practice

- Watch which files a process opens:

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
- eBPF runs verified programs inside the kernel, attached to events, with low overhead and no reboot.
- bcc gives ready-made tools (`execsnoop`, `opensnoop`, `biolatency`, `tcpconnect`, `runqlat`); bpftrace lets you write your own one-liners.
- Package and tool names differ: `-bpfcc` suffix on Ubuntu, `/usr/share/bcc/tools/` on RHEL-family systems.
- A bpftrace program is `probe { action }`; maps starting with `@` collect counts and histograms.
- Filter by process and run briefly to keep the overhead low.

### Key terms
- **eBPF**: a Linux feature for running small, checked programs inside the kernel to observe or filter events.
- **bcc**: a toolkit of prebuilt eBPF performance and tracing tools.
- **bpftrace**: a high-level language for short eBPF tracing programs.
- **Tracepoint**: a fixed, documented hook in the kernel that tracing tools can attach to.

## Lesson 5: Off-CPU and latency analysis

Back on `web02`: the checkout requests take 4 seconds, yet `top` shows the application using only 8% of one CPU. A CPU profile would show a few busy functions adding up to almost nothing, and conclude that the code is fine. The code is not the problem, and neither is the CPU. For most of those 4 seconds the application was not running at all. It was waiting. This lesson teaches you to measure that waiting, which is where the time goes in a large share of slow services.

### On-CPU and off-CPU time

Every request spends its life in one of two situations. On-CPU time is when a thread is actually executing instructions on a CPU. Off-CPU time is everything else: the thread is blocked or waiting. A CPU profiler, as in lesson 3, sees only the first kind, because it samples what the CPUs are running. Off-CPU time is invisible to it, which is why a mostly idle service can still be very slow.

A thread is off the CPU for a handful of reasons, and knowing them tells you where to look. It may be blocked on I/O, waiting for a disk read to finish or for a reply from a database over the network. It may be waiting for a lock or a condition that another thread holds. It may be runnable, wanting to run, but waiting for a free CPU because other tasks are using all of them. This is run queue latency, and it is the one case where the CPU is the bottleneck even though the thread is off it. Or it may be asleep on purpose, for example in a timer wait or a retry delay. The first three are problems, and the last usually is not.

### Spotting waiting with ordinary tools

Start with what you already know. Tasks that wait for storage often show state `D`, uninterruptible sleep, in `ps` and `top` (you met this state in module 68). `ps -eo state,pid,cmd | grep '^D'` lists them, and a pile of them is a strong clue that storage is the problem. For one of them, `sudo cat /proc/1234/stack` and `/proc/1234/wchan` show which kernel function it waits in. Pressure stall information from lesson 2 helps too: a high `io` figure on the machine, or on the service's cgroup, says tasks are losing time to I/O even before you find which ones.

For the CPU-wait case, `pidstat -w -p 1234 1 5` shows context switches per second. A very high count of involuntary switches means the thread keeps being taken off the CPU because others compete for it, while voluntary switches mean it gives up the CPU by itself, usually to wait for something. These numbers say whether the service blocks often, but not for how long or on what, and that requires tracing.

### Measuring latency with eBPF tools

The bcc tools from lesson 4 measure each kind of waiting. `runqlat` records how long runnable tasks waited for a CPU, as a histogram. If the histogram shows many waits of several milliseconds while CPU use is high, the CPUs are saturated and tasks queue for a turn. `biolatency` shows the latency of disk requests in a histogram, and `biosnoop` prints each request with the process that issued it and its latency, which links a slow disk to the service that suffers. For the network, the `tcp` tools such as `tcpretrans` and `tcpconnlat` show retransmissions and connection setup times.

For the general case, `offcputime` answers: why did this process leave the CPU, and for how long? It records every time a thread blocks and returns to the CPU, adds up the blocked time by call stack, and prints the stacks with their totals. The command `sudo offcputime-bpfcc -df -p 1234 10 > out.stacks` traces process 1234 for 10 seconds. The `-f` option prints the stacks in a folded format that the FlameGraph scripts can turn into an off-CPU flame graph, and `-d` puts a delimiter between kernel and user parts of each stack. In the result you may find that the widest stack is the checkout code in `pq_read`, a database client library waiting for the reply to a query, with about 3.6 seconds of the 4. Now you know the application is not slow: its database call is, and you have a precise next step, checking the database server and the network path to it.

### Why averages hide the problem

One rule applies to all of these measurements: look at the distribution, not just the average. Suppose 99 out of 100 disk reads take 1 ms and one takes 2 seconds. The average is about 21 ms, which looks acceptable, but one request in a hundred makes a user wait two seconds, and a page that does 50 reads per view will hit the slow one in about four views out of ten. The slowest few percent are called the tail latency and are usually quoted as percentiles, such as the 99th percentile, the value that 99% of requests beat. Histograms from `biolatency` and `runqlat` show this tail directly, which is why they are more useful than a single number.

The same caution applies to `iostat`. Its `await` column is the average time requests spent queued and being served by the device, not the latency one application request saw. It says whether the device is slow, and the per-request tools tell you who is affected. Combine the lessons in this module in order: the USE checklist finds the resource, PSI shows whether work is stalled on it, `perf` explains on-CPU time, and the off-CPU tools explain the rest.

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
- Request time is on-CPU time plus off-CPU time; a slow service with low CPU use is waiting.
- Waiting means blocked on I/O, blocked on a lock, runnable but queued for a CPU, or asleep on purpose.
- `D` state, `/proc/PID/stack`, PSI and `pidstat -w` give the first clues; `runqlat`, `biolatency` and `offcputime` measure them.
- `offcputime` shows which stacks blocked and for how long, and can feed an off-CPU flame graph.
- Read histograms and percentiles; the average hides the slow tail.

### Key terms
- **Off-CPU time**: time a task spends blocked or waiting instead of running.
- **Run queue latency**: time a runnable task waits for a CPU.
- **Uninterruptible sleep (D)**: a task state, usually waiting for I/O, that cannot be interrupted by a signal.
- **Tail latency**: the slowest few percent of requests, such as the 99th percentile.
