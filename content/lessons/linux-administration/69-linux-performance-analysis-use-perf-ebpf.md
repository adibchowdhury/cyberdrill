# Module 69: Linux Performance Analysis: USE Method, perf and eBPF

"The server is slow" is a symptom, not a diagnosis. This module gives you a method for finding the bottleneck, then the tools to look inside the kernel when the basic counters are not enough. You start with the USE method and a one-minute triage, read pressure stall information, profile CPU with `perf`, trace live systems with eBPF tools, and finally find out where time goes when a process is not running at all. All commands need root or `sudo` unless noted, and the package names below are for current Ubuntu and RHEL-family systems.

Through the whole module you follow one case. A web API called `orders-api` runs on a server named `app01`. Since last night's patch, its slowest requests take twice as long as before: the 99th-percentile latency (the time that 99 out of 100 requests beat) went from about 120 ms to about 250 ms. Nobody has changed the code. Your job is to find out why, and each lesson adds one piece of the answer.

## Lesson 1: The USE method and a 60-second triage checklist

When a server is reported slow, the temptation is to run whatever command you remember first. That wastes time, because you can stare at a perfectly healthy CPU for ten minutes while the real problem is a failing disk. The USE method replaces guesswork with a fixed question you ask about every part of the machine, so you check everything once and miss nothing obvious. By the end of this lesson you can run a one-minute triage on an unfamiliar server and say which resource to investigate next.

### Resources and the three questions

A **resource** is any physical or logical component that work has to pass through: the CPUs, memory, each disk, each network interface. The USE method, described by performance engineer Brendan Gregg, says that for every resource you check three numbers. **Utilization** is how busy the resource is, as the share of time it was working or the share of its capacity in use. **Saturation** is how much extra work is waiting because the resource has no room for it, such as tasks queued for a CPU or memory pages pushed out to swap. **Errors** are counts of operations that failed, such as disk read errors or dropped network packets.

The three questions matter because they catch different problems. A disk that is 40% utilised sounds fine, but if requests queue up behind each other during short bursts, the requests at the back of the queue are slow. A network interface can look idle yet count thousands of dropped packets. Errors are the quickest to check and the most often forgotten, so the method makes you check them every time.

The method does not fix anything. Its job is narrower and more useful: it tells you which resource to look at closely, so that the deeper tools in the next lessons are pointed at the right target.

### The 60-second triage

For a first look you do not need special software. A short, fixed list of standard commands, run in order, gives you a picture of every resource in about a minute. On `app01` you would run them one after another and note the results.

`uptime` prints the **load averages** for the last 1, 5 and 15 minutes. Load average counts tasks that are running or waiting to run, and on Linux also tasks waiting in uninterruptible sleep, which usually means waiting for a disk. If the 1-minute figure is much higher than the 15-minute one, the trouble is recent. Whether a number is high depends on the CPU count: a load of 8 is calm on a 16-core server and a crisis on a 2-core one.

`dmesg | tail` shows the latest kernel messages. This is where out-of-memory kills, disk errors and network card resets appear, so it answers the "errors" question for several resources in one line. `vmstat 1 5` prints one line a second for five seconds. Its `r` column is the number of runnable tasks, which signals CPU saturation when it is consistently larger than the number of CPUs. The `si` and `so` columns show memory swapped in and out, and `us`, `sy`, `id` and `wa` split CPU time into user code, kernel code, idle and waiting for I/O.

`mpstat -P ALL 1 3` breaks CPU use down per CPU. One CPU at 100% while the rest idle points to a program that can only use one core. `pidstat 1 3` shows which processes use the CPU. `iostat -xz 1 3` reports each disk: `%util` is utilization, `aqu-sz` (called `avgqu-sz` in older versions) is the average queue length and `await` is the average time a request spent waiting plus being served. `free -m` shows memory, where you read the `available` column rather than `free`. `sar -n DEV 1 3` shows throughput per network interface, and `sar -n TCP,ETCP 1 3` shows connection and retransmission counts.

The tools `mpstat`, `pidstat`, `iostat` and `sar` come from the `sysstat` package, which is not always installed. Install it on servers before you need it, because installing software on a machine that is already struggling is a poor use of an incident.

### Turning output into a table

Reading ten outputs is not yet a diagnosis. As you go, write a small table with one row per resource and three columns: utilization, saturation, errors. For `app01` it might read like this after the minute is up.

| Resource | Utilization | Saturation | Errors |
| --- | --- | --- | --- |
| CPU | 35% | run queue 2 on 8 CPUs | none |
| Memory | 60% used, no swap | none | none |
| Disk `sda` | 92% busy | queue length 6, await 45 ms | none |
| Network | 120 Mbit/s of 1 Gbit/s | no drops | none |

The empty cells matter as much as the full ones. Here the CPU, memory and network are fine, and the disk is both busy and queueing. You have not proved the disk is the cause, but you now know where to spend the next ten minutes and where not to. If a cell is empty because you could not measure it, write that down too: it is the next thing to check.

If you have a baseline, compare against it. A baseline is a set of measurements from a normal day, taken with the same commands. Without one, "92% busy" is only a number; with one, you can see that the same disk was 30% busy last week.

### In practice

- Run the triage in order and keep each output in a text file named with the host and time, so you can show colleagues exactly what you saw:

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

- `vmstat 1 5` on `app01` shows `r` at 2 and `wa` at 30. Run queue 2 on an 8-CPU machine is not CPU saturation, but 30% of CPU time spent waiting for I/O is a strong hint to look at the disks next.
- `iostat -xz 1 3` shows `sda` with `%util` near 92 and `await` of 45 ms. Fast SSD-backed systems often answer in under 5 ms, so this is slow for that kind of disk.
- Nothing in `dmesg` and no drops on the network confirm the errors column is clean, so the disk is the lead.

### Common mistakes

- Looking only at the load average. On Linux it also counts tasks waiting for disk, so a high load can be an I/O problem with an idle CPU.
- Reading `free` memory as "unused" and worrying that it is low. Linux uses spare memory for the page cache, so check `available`.
- Skipping `dmesg`. An out-of-memory kill or a failing disk explains many "slow" reports in a single line.
- Starting a profiler before knowing which resource is the bottleneck.

### Key ideas

- For every resource, check utilization, saturation and errors.
- A resource can be well under 100% utilised and still be a problem if it has saturation or errors.
- The 60-second triage runs a fixed list of standard commands for a first picture of every resource.
- The method points at a resource; it does not fix it.
- Compare with a baseline when you have one.

### Key terms

- **USE method**: checking utilization, saturation and errors for every resource.
- **Utilization**: how busy a resource is, as a share of time or capacity.
- **Saturation**: work that is queued or waiting because a resource is fully used.
- **Triage**: a quick first pass to decide where to look in more depth.
- **Baseline**: measurements from a normal day, for comparison.

## Lesson 2: Pressure Stall Information and what some versus full mean

Triage told you that the disk on `app01` is busy and queueing. A busy disk is not automatically a problem, though: some disks are meant to run flat out. What you really want to know is whether work is being held up by it, and for how long. Pressure Stall Information, or PSI, answers that directly. By the end of this lesson you can read the pressure files, explain the difference between `some` and `full`, and tell which service is suffering.

### Why utilization is not enough

Utilization measures how much a resource is used. It says nothing about whether anyone is waiting. A CPU at 70% busy with a single task per core delays nobody. A CPU at 70% average, but with bursts where ten tasks want the same core at once, makes those tasks wait their turn even though the average looks comfortable.

The kernel can measure waiting itself. It knows, moment by moment, which tasks are runnable but cannot run because the CPU is taken, and which are blocked because they are waiting for a memory page to be loaded or a disk request to finish. PSI adds up that time and reports it as a percentage. This is saturation, measured at the source instead of guessed from queue lengths. PSI needs a kernel from version 4.20 onward and is built into current Ubuntu and RHEL-family kernels.

### Reading the three pressure files

PSI appears as three files: `/proc/pressure/cpu`, `/proc/pressure/memory` and `/proc/pressure/io`. Each holds lines in the same format. Here is the memory file on `app01` during a slow period:

```text
some avg10=12.45 avg60=8.10 avg300=2.31 total=5543210
full avg10=6.20 avg60=3.44 avg300=0.98 total=2310987
```

Each line begins with `some` or `full`. The three `avg` values are percentages of wall-clock time, averaged over the last 10, 60 and 300 seconds. The `total` value is the stalled time in microseconds since boot. The averages tell you the current trend: `avg10` reacts quickly to what is happening now, `avg300` shows whether this has been going on for minutes. The `total` is useful when you want a precise figure for a custom period, because you can read it twice and subtract.

In the example, over the last 10 seconds some task waited for memory 12.45% of the time, and the 300-second average of 2.31% shows that this has just started to get worse.

### Some versus full

The two line names are the heart of PSI. **some** is the share of time in which **at least one** task was stalled waiting for the resource. Work was delayed, but other tasks may still have run happily during that time. **full** is the share of time in which **every** non-idle task was stalled at once, so nothing useful was getting done on that resource at all.

Picture a kitchen with four cooks sharing one oven. If one cook is waiting for the oven while the other three are chopping, that is `some`. If all four are standing idle waiting for the oven, that is `full`: the kitchen as a whole has stopped producing. Short bursts of `some` are normal on a healthy machine. A steady `full` above zero on memory or I/O means the workload is genuinely losing throughput.

There is one exception worth knowing. For CPU, "all tasks stalled" does not make sense at the whole-system level, because if every task is waiting then the CPU is the one running something. The kernel documentation says CPU `full` is undefined at the system level and reports zero for compatibility, so on `/proc/pressure/cpu` you read the `some` line only.

### Finding which service is hurting

The system-wide files add up everything. If `app01` also runs a backup job and a database, a high number does not say whose work is stalled. With cgroup version 2, which current systemd distributions use by default, every control group has its own `cpu.pressure`, `memory.pressure` and `io.pressure` files in the same format. A service started by systemd lives in its own cgroup, so you can read the pressure for exactly that service. Comparing the service files shows which one is losing time, and a quiet service next to a stalled one tells you the problem is local to it.

Pressure can also be watched without polling. A program can write a threshold such as `some 150000 1000000` (stall for 150 ms within a one-second window) into a pressure file and wait on it with `poll`, and the kernel signals when the threshold is crossed. This is how `systemd-oomd` decides to end a cgroup that stays under heavy memory pressure, and it is why PSI is more than a diagnostic tool.

### In practice

- Read the system-wide pressure when the slowness is happening:

```bash
cat /proc/pressure/cpu
cat /proc/pressure/memory
cat /proc/pressure/io
```

On `app01` the `io` file shows `full avg10=18.40`. Nearly a fifth of the last ten seconds, every task that does I/O was blocked. Together with the triage, that confirms the disk is holding the service up, and CPU and memory files with near-zero values rule those out.

- Read one service's own pressure on a systemd system with cgroup v2:

```bash
systemctl show orders-api.service -p ControlGroup
cat /sys/fs/cgroup/system.slice/orders-api.service/io.pressure
```

The first command prints the cgroup path, which you append to `/sys/fs/cgroup`. The second shows that service's `some` and `full` lines.

- If `/proc/pressure/` does not exist, the kernel was built without PSI or has it turned off. Check the kernel's boot command line in `/proc/cmdline` and the distribution's documentation for how PSI is enabled.

### Common mistakes

- Treating any non-zero `some` value as an emergency. Look at the 60 and 300 second averages and at whether `full` is rising.
- Using CPU utilization alone. A CPU at 70% with high `some` pressure still has tasks waiting for a turn.
- Forgetting that the system-wide file shows all workloads together. Use the cgroup file to find the culprit.
- Expecting a non-zero CPU `full` line at the whole-system level. It is always zero there.

### Key ideas

- PSI measures time tasks lost waiting for CPU, memory or I/O, which is saturation measured by the kernel.
- `some` means at least one task was stalled; `full` means every non-idle task was stalled together.
- The averages cover 10, 60 and 300 seconds, and `total` counts microseconds.
- Each cgroup has its own pressure files, so you can find the suffering service.

### Key terms

- **PSI**: Pressure Stall Information, the kernel's measure of time lost waiting for CPU, memory or I/O.
- **some**: at least one task was stalled.
- **full**: every non-idle task was stalled at the same time.
- **avg10, avg60, avg300**: stall percentages averaged over 10, 60 and 300 seconds.
- **cgroup**: a kernel group of processes whose resources are tracked and limited together.

## Lesson 3: CPU profiling with perf and flame graphs

Suppose the pressure files had told you the opposite story: `cpu` pressure high, disks quiet. The next question would be which code is burning the CPU. Guessing from process names is unreliable, because a single program can contain a hundred functions and the heavy one is rarely the one you suspect. A profiler answers the question with measurements. By the end of this lesson you can take a CPU profile with `perf`, read it, and turn it into a flame graph.

### How a sampling profiler works

A profile could be built by timing every function call, but that would slow the program down enough to change what you are measuring. `perf` takes a lighter approach called **sampling**. Many times a second the kernel interrupts each CPU, looks at which function it is running right now, and records the answer. After 30 seconds at 99 samples per second per CPU, you have thousands of snapshots. A function that shows up in 40% of them was on the CPU about 40% of the time. The rate of 99 Hz, rather than a round 100, avoids landing in step with timers that fire exactly 100 times a second, which would bias the result.

`perf` is the standard Linux profiler and is built on the kernel's performance events. On Ubuntu install `linux-tools-common` plus the `linux-tools` package that matches your running kernel (`uname -r` shows the version). On RHEL-family systems install the package `perf`. Unprivileged use is limited by the `kernel.perf_event_paranoid` setting, so on servers you normally run it as root.

### Counting, watching and recording

Three `perf` commands cover most needs. `perf stat` counts events while a command or process runs: instructions executed, CPU cycles, context switches and more. It answers "how much" but not "where". `perf top` shows the busiest functions live in a refreshing screen, like `top` for code, which is good for a quick look at a misbehaving server. `perf record` is the one for analysis: it takes samples for a period and saves them in a file named `perf.data`, and `perf report` reads that file and ranks functions by their share of samples.

By default a profile tells you the hot function but not why it was called. Adding `-g` makes `perf record` save the **call stack** at each sample: the chain of functions that led to the current one. With stacks you can see that most of the time in the hot function came through one particular caller, which is usually the thing you can actually change.

### Reading a flame graph

A report with thousands of stack lines is hard to read. A **flame graph** turns it into a picture. Every box is a function. Boxes are stacked so that a function sits on top of the function that called it, and the width of a box is the share of samples that included it. The vertical axis is stack depth, not time, and the left-to-right order is alphabetical, not chronological, so you read a flame graph by width alone.

To find where the CPU is going, look at the tops of the stacks, because the top box is the function that was actually on the CPU. A wide, flat top is the best candidate for optimising. A wide box lower down means a lot of time was spent in that function and everything it calls, which tells you which part of the program to blame even when the work is spread over many small functions above it.

The flame graph tools are Brendan Gregg's open source FlameGraph scripts, `stackcollapse-perf.pl` and `flamegraph.pl`, which you download separately. They are not part of `perf`.

### Why symbols matter

A profile is only as readable as the information in the program. The samples are memory addresses. To turn them into function names, `perf` needs **symbols**. Programs shipped without them show raw addresses or the word `[unknown]`. Most distributions provide a separate debug-symbols package for their software, and installing it usually fixes this. Stack traces can also be broken when a program was compiled without frame pointers, the register convention `perf -g` walks by default. If stacks stop after one or two frames, that is the likely cause.

A profile also records only the moment you took it. If the slowness comes and goes, sample while it is happening, not afterwards.

### In practice

- Count events for 10 seconds on the running process with ID 1234:

```bash
sudo perf stat -p 1234 -- sleep 10
```

The `--` separates `perf` options from the command; the process is measured while `sleep 10` runs. Look for a very low instructions-per-cycle figure, which means the CPU spends most of its time waiting on memory.

- Sample every CPU with call stacks for 30 seconds, then read the top of the report:

```bash
sudo perf record -F 99 -a -g -- sleep 30
sudo perf report --stdio | head -40
```

`-F 99` is the sample rate, `-a` means all CPUs and `-g` records call stacks.

- Make a flame graph from the same data:

```bash
sudo perf script | ./stackcollapse-perf.pl | ./flamegraph.pl > cpu.svg
```

Open `cpu.svg` in a browser and look at the widest boxes along the top.

- On `app01` the CPU is only 35% busy, so a CPU profile is not where the answer is. It would only confirm that `orders-api` is not using much CPU, and that is exactly the lead the next lesson follows.
- Note the date and the load when you save a `perf.data` file, so you can compare it with a later profile.

### Common mistakes

- Sampling for one second on a problem that comes and goes. Profile during the slow period.
- Reading a flame graph's left-to-right order as time. The boxes are sorted alphabetically, not by time.
- Concluding that a library function is the problem when the stacks have no symbols, so the real caller is hidden.
- Leaving `perf record` running and forgetting the `perf.data` file, which can grow large.

### Key ideas

- `perf` samples what the CPUs are running, many times a second, and counts which functions appear.
- `perf stat` counts, `perf top` watches live, and `perf record` with `perf report` analyses.
- `-g` records call stacks, so you see the path that led to the hot function.
- In a flame graph, width is the share of samples; height is stack depth, not time.
- Missing symbols or frame pointers produce addresses or broken stacks.

### Key terms

- **Profiling**: measuring where a program spends its time.
- **Sampling**: taking periodic snapshots of what the CPU is running.
- **Call stack**: the chain of function calls that led to the current function.
- **Symbols**: the information that maps memory addresses to function names.
- **Flame graph**: a picture of sampled call stacks where box width shows the share of samples.

## Lesson 4: eBPF tools with bcc and bpftrace one-liners

The standard tools report what the kernel already counts. Often the question you have is different: which files is this process opening, how long does each disk read really take, which program keeps making connections? The kernel does not keep those answers ready. **eBPF** lets you ask a new question of a running system, safely, without changing the kernel or rebooting. By the end of this lesson you can run ready-made eBPF tools and write short `bpftrace` one-liners.

### What eBPF is

eBPF is a Linux feature that lets you load small programs into the kernel, where they run when a chosen event happens: a system call, a function inside the kernel, a fixed instrumentation point or a timer. Before the kernel accepts a program it runs a **verifier** that checks it cannot crash the system, loop forever or read memory it should not. Verified programs run at near-native speed, so tracing has low overhead compared with older approaches.

You rarely write eBPF programs directly. You use tools built on it. This lesson covers two families. **bcc** is a collection of ready-made tools for common questions. **bpftrace** is a small scripting language in which you write your own short tracing programs, often on a single line.

Tracing needs root. It also needs a kernel with BPF support and, for many tools, matching kernel headers or BTF type data. Some hardened systems restrict it, for example kernels in lockdown mode under Secure Boot.

### The bcc tools worth knowing

A handful of bcc tools answer most first questions. `execsnoop` prints every new process as it starts, which finds short-lived commands that never show in `top`. `opensnoop` prints every file opened, with the process that opened it. `biolatency` builds a histogram of disk I/O latency, `biosnoop` lists individual disk requests, `tcpconnect` shows outgoing TCP connections and `runqlat` measures how long runnable tasks wait for a CPU.

Package names differ by distribution. On Ubuntu install `bpfcc-tools`; the commands carry a `-bpfcc` suffix, as in `opensnoop-bpfcc`. On RHEL-family systems install `bcc-tools`, and the tools live in `/usr/share/bcc/tools/` without a suffix. A command that is "not found" on Ubuntu is usually this naming difference.

Each tool is a filter on a stream of events, and most accept `-p PID` to look at one process and an interval and count so the output stops by itself. For `app01` the interesting one is `biolatency`: instead of the single `await` average from `iostat`, it shows the whole distribution, so you see whether a few requests are very slow.

### Reading a latency histogram

A histogram groups events into ranges. `biolatency` groups disk requests by how long they took, using ranges that double each time, and prints a bar per range. Reading it is a matter of finding where the mass of requests sits and whether there is a second group much further right.

```text
     usecs               : count     distribution
       128 -> 255        : 4210     |****************************|
       256 -> 511        : 1893     |************                |
       512 -> 1023       : 407      |**                          |
      1024 -> 2047       : 82       |                            |
      2048 -> 4095       : 210      |*                           |
      4096 -> 8191       : 954      |******                      |
```

Most requests finish in under half a millisecond, but a second hump around 4 to 8 milliseconds appears. An average would blur the two groups into one meaningless middle value. The unit is shown in the header: bcc latency tools default to microseconds and can print milliseconds with an option, so always read it before you interpret the numbers.

### Writing one-liners with bpftrace

When no ready-made tool matches, `bpftrace` lets you describe the question in a line. A program has the shape `probe { action }`. The probe names an event, such as `tracepoint:syscalls:sys_enter_openat`, which fires each time any process calls `openat` to open a file. A **tracepoint** is a fixed, documented hook placed in the kernel by its developers, and it is the most stable thing to attach to. The action runs when the event fires. Built-in variables such as `comm` (the process name), `pid` and `args` (the event's arguments) are available inside it.

Actions can print with `printf`, or collect data into **maps**, named in the form `@name`. `count()` counts events, `hist()` builds a power-of-two histogram and `@[comm]` uses the process name as a key, so `@[comm] = count()` counts per command. Maps print automatically when you stop the trace with Ctrl-C. `bpftrace -l` lists the probes available on your system, which is how you discover what you can attach to.

Tracing every event on a busy system can still cost performance. Filter by process or command name and let the trace run for a short, planned time.

### In practice

- Watch which files process 1234 opens (add `-p`), until you press Ctrl-C:

```bash
sudo opensnoop-bpfcc -p 1234
```

On RHEL-family systems use `/usr/share/bcc/tools/opensnoop -p 1234`.

- Show a disk latency histogram once a second for five seconds:

```bash
sudo biolatency-bpfcc 1 5
```

On `app01` the histogram shows the second hump at 4 to 8 ms that appeared after the patch. That is the first direct evidence that disk latency changed, rather than CPU time.

- Three bpftrace one-liners:

```bash
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_openat { printf("%s %s\n", comm, str(args->filename)); }'
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_read { @[comm] = count(); }'
sudo bpftrace -e 'tracepoint:block:block_rq_issue { @bytes = hist(args->bytes); }'
```

The first prints every file open with the command name. The second counts `read` calls by command; press Ctrl-C to print the table. The third builds a histogram of disk request sizes. If a patch changed request sizes or counts, comparing this output before and after shows it.

- List the probes you can attach to:

```bash
sudo bpftrace -l 'tracepoint:syscalls:sys_enter_*' | head
```

### Common mistakes

- Running a trace with no filter on a busy server and adding load to a machine that was already slow.
- Looking for `opensnoop` on Ubuntu and not finding it. The installed name has the `-bpfcc` suffix.
- Expecting tracing to work inside a restricted container. The tools need access to the host's kernel, usually as root on the host.
- Reading a histogram without checking the unit. bcc latency tools default to microseconds.

### Key ideas

- eBPF runs small, verified programs inside the kernel, attached to events, with low overhead.
- bcc provides ready-made tools; bpftrace lets you write your own short programs.
- Ubuntu's bcc commands end in `-bpfcc`; RHEL-family tools are in `/usr/share/bcc/tools/`.
- A histogram shows the spread of latency that an average hides.
- Filter traces and run them briefly.

### Key terms

- **eBPF**: a Linux feature for running small, checked programs inside the kernel to observe or filter events.
- **Verifier**: the kernel check that makes sure an eBPF program is safe before it runs.
- **bcc**: a toolkit of prebuilt eBPF performance and tracing tools.
- **bpftrace**: a high-level language for short eBPF tracing programs.
- **Tracepoint**: a fixed, documented hook in the kernel that tracing tools can attach to.
- **Map**: a table in a bpftrace program, written `@name`, that collects counts or histograms.

## Lesson 5: Off-CPU and latency analysis

On `app01` the CPU is not busy, yet requests take twice as long. A CPU profile cannot explain that, because it only sees time spent running. Most slow requests spend most of their life **not running**: waiting for a disk, a lock, the network, or a turn on a busy CPU. This lesson shows how to measure that waiting and ties the whole module together to finish the case.

### On-CPU and off-CPU time

Follow one request through `orders-api`. It arrives, a thread parses it (running on the CPU), asks the database for rows (the thread sleeps until the reply arrives), formats the answer (running again) and sends it. The total time the user sees is the sum of the running time, called **on-CPU** time, and all the sleeping, called **off-CPU** time. If the code got slower, on-CPU time grows and a CPU profile finds it. If something it waits for got slower, off-CPU time grows, and the CPU profile looks exactly as it did before. A service that is slow while its CPU use is low is almost always an off-CPU problem.

A task leaves the CPU for a few typical reasons. It may be **blocked on I/O**, waiting for a disk read or a network reply. It may be waiting for a **lock** held by another thread. It may be **runnable but waiting for a CPU** because every CPU is busy with other tasks, a delay called run queue latency. Or it may be sleeping on purpose, for example waiting for a timer. Each has a different cure, so you need to know which.

### Finding blocked tasks

The quickest clue is the task state. In `ps` and `top`, state `D` means uninterruptible sleep: the task is waiting inside the kernel, almost always for I/O, and cannot be interrupted by a signal. A few `D` tasks for an instant are ordinary. A steady pile of them means something underneath, usually storage, is not responding. For one such task, `/proc/PID/stack` shows the kernel functions it is stuck in (this needs root), and `/proc/PID/wchan` names the kernel function it is waiting in. A stack full of filesystem and block-layer function names tells you the task is waiting on storage.

Context switches are another view. `pidstat -w` reports, per process, how often it voluntarily gave up the CPU (`cswch/s`, usually to wait for something) and how often the kernel took the CPU away (`nvcswch/s`). A service with many voluntary switches is blocking and waking often.

### Measuring why and for how long

The bcc tool `offcputime` records every time a task left the CPU, how long it stayed away and the stack it was in, then adds the totals per stack. The output answers "where do my threads wait, and for how much total time", which is the off-CPU equivalent of a CPU profile. With the `-f` option it prints stacks in the folded format the FlameGraph scripts accept, so you can draw an **off-CPU flame graph**. The wide boxes then show where threads spend their sleeping time, such as a database client call that waits on the network or a `read` that waits on the disk.

For the run-queue case there is `runqlat`, which prints a histogram of how long runnable tasks waited for a CPU. Values in the microseconds are healthy. Values in the milliseconds, together with high CPU utilization and CPU pressure, mean there are more runnable tasks than CPUs.

### Averages hide the tail

A user does not experience an average. They experience their own request, and the slowest ones are the ones they remember. Latency is therefore described with **percentiles**: the 50th percentile (the median) is the typical request, and the 99th percentile, or p99, is the time that only 1 request in 100 exceeds. This slow end is called **tail latency**.

The case on `app01` shows why. If most requests take 100 ms but 2% of them wait 5 ms behind each of several queued disk requests, the average barely moves while p99 doubles. That is why `iostat`'s `await` can mislead: it is the disk's average over the interval, not what any one request saw. A histogram from `biolatency`, with its second hump at 4 to 8 ms, shows the same data without hiding it.

### Putting the case together

You can now state the finding with evidence. The triage showed 92% disk utilization and a queue, with idle CPU, memory and network. PSI showed `io` `full` pressure at nearly 18% while CPU pressure was low. `biolatency` showed a new group of slow disk requests. Off-CPU analysis of `orders-api` shows its threads waiting in `read` calls to storage. Four independent measurements agree: the patch did not make the code slower, it made storage slower or busier, and the fix belongs to the storage path (a changed log or flush setting, a noisy neighbour or a disk problem), not to the application's CPU use.

### In practice

- Find tasks stuck in `D` state and see what they wait on:

```bash
ps -eo state,pid,cmd | grep '^D'
sudo cat /proc/1234/stack
cat /proc/1234/wchan; echo
```

- Measure CPU run queue delay for 10 seconds, one report:

```bash
sudo runqlat-bpfcc 10 1
```

- Record why process 1234 was blocked and for how long, for 10 seconds, with stacks:

```bash
sudo offcputime-bpfcc -df -p 1234 10 > out.stacks
```

`-d` separates user and kernel stacks and `-f` produces folded output for the FlameGraph scripts.

- Check context switches for the same process:

```bash
pidstat -w -p 1234 1 5
```

### Common mistakes

- Profiling CPU on a service that uses almost no CPU and concluding that nothing is wrong.
- Reading `await` from `iostat` as the application's latency. It is the disk's average, not what each request saw.
- Looking at average latency only. A 5 ms average can hide a handful of 2-second requests.
- Tracing every process instead of the one that is slow, which creates noise and overhead.

### Key ideas

- Request time is on-CPU time plus off-CPU time; low CPU with slow requests means off-CPU.
- Tasks leave the CPU to wait for I/O, locks or a CPU, and each has a different cure.
- State `D`, `/proc/PID/stack`, `offcputime` and `runqlat` show where and how long tasks wait.
- Percentiles and histograms show the tail that averages hide.
- Agreement between triage, PSI, histograms and off-CPU data gives a finding you can defend.

### Key terms

- **Off-CPU time**: time a task spends blocked or waiting instead of running.
- **Run queue latency**: time a runnable task waits for a CPU.
- **Uninterruptible sleep (D)**: a task state, usually waiting for I/O, that cannot be interrupted by a signal.
- **Percentile**: the value below which a given share of measurements fall, such as p99.
- **Tail latency**: the slowest few percent of requests, such as the 99th percentile.
