# Module 69: Linux Performance Analysis: USE Method, perf and eBPF

"The server is slow" is a symptom, not a diagnosis. This module gives you a method for finding the bottleneck, then the tools to look inside the kernel when the basic counters are not enough. You start with the USE method and a one-minute triage, read pressure stall information, profile CPU with `perf`, trace live systems with eBPF tools, and finally find out where time goes when a process is not running at all. All commands need root or `sudo` unless noted, and the package names below are for current Ubuntu and RHEL-family systems.

## Lesson 1: The USE method and a 60-second triage checklist

A user messages you: "the server is slow". That is all you have, and it is not enough to act on. A beginner types commands at random and sometimes finds the cause by luck. A professional follows a fixed routine that checks every part of the machine once and in the same order, so nothing obvious gets missed. This lesson teaches you one such method, the USE method, and a short list of commands that applies it in about a minute. By the end you will be able to name the busiest, most overloaded or most broken resource on a Linux server and say what to examine next.

### Resources and the three questions

The method starts by listing the **resources** a server is built from: the CPUs, the memory, the storage devices, the network interfaces and a few others. Performance engineer Brendan Gregg's USE method asks three questions of every one of them.

**Utilization** is how busy the resource is, as a percentage of the time it was working or the capacity it has. A disk that was handling requests for 90% of the last second has 90% utilization. **Saturation** is how much extra work is waiting because the resource has no room: processes queued for a CPU, or memory pages pushed out to disk. **Errors** are counts of operations that failed, such as disk read errors or network packets dropped.

Each question catches something the others miss. A disk at 40% utilization with a growing queue still makes requests wait. A network card that is barely used but is dropping packets because of a faulty cable will make every connection slow. Errors are the cheapest of the three to check and the one people forget. The method does not fix anything. It tells you which resource to investigate, so you spend your time on the real bottleneck and not on the first thing that looks odd.

### Reading the load average correctly

The first number most people look at is the **load average**, three values (for the last 1, 5 and 15 minutes) that `uptime` prints. On Linux it counts the processes that are running, waiting for a CPU, or stuck in uninterruptible sleep, which is a state where a process waits for disk or network storage and cannot be interrupted (the previous module covered it as the D state). So a high load can mean too much CPU work or a slow disk, and the number alone does not say which.

Whether a figure is high depends on the machine. A load of 8 is a comfortable day for a 16-core batch server that is meant to be busy, and it means a queue of waiting work on a 2-core web server. Compare the load with the number of CPUs, and with the figures from a **baseline**, measurements you took on a normal day. If the three values fall from left to right, such as 12.5, 8.1, 3.0 in that order, the problem is passing or already fixed. If they rise, it is getting worse.

### The 60-second triage

A **triage** is a quick first pass that decides where to look in depth. Run these commands on the slow server in this order. Each one answers a question, and together they cover CPU, memory, disk and network for utilization, saturation and errors. The order is deliberate: the first two commands cost almost nothing and can end the investigation at once, because a kernel message about a dying disk or a killed process is a finished answer, while the later commands take samples over several seconds and give you the detail.

| Command | What it tells you |
| --- | --- |
| `uptime` | The load averages, and whether the trend is rising or falling. |
| `dmesg` (piped to `tail`) | The latest kernel messages. Out-of-memory kills, disk errors and network card resets appear here. |
| `vmstat 1 5` | Five one-second samples. The `r` column is runnable processes; if it is higher than the CPU count, the CPUs are saturated. `si` and `so` are swap in and out, which means memory pressure. `us`, `sy`, `id` and `wa` split CPU time into user code, kernel code, idle and waiting for I/O. |
| `mpstat -P ALL 1 3` | CPU use per CPU. One CPU at 100% while the rest idle points at a single-threaded program. |
| `pidstat 1 3` | CPU use per process, so you can name the process. |
| `iostat -xz 1 3` | Per-disk figures: `%util` (utilization), the request queue size, and `await`, the average time a request waits. |
| `free -m` | Memory and swap in megabytes. Read the `available` column, not `free`. |
| `sar -n DEV 1 3` | Network throughput per interface, plus error and drop counts when you use the matching `sar -n EDEV`. |
| `sar -n TCP,ETCP 1 3` | TCP connections per second and retransmits. Many retransmits means a lossy or overloaded network path. |
| `top` | A last view of the busiest processes and the overall picture. |

`iostat`, `mpstat`, `pidstat` and `sar` come from the `sysstat` package, which is not always installed. Install it before you need it, because a server that is already struggling is a bad place to start installing software.

### Turning output into a table

Reading ten outputs is only useful if you finish with a conclusion. Draw a small table with one row per resource and a column each for utilization, saturation and errors, and fill each cell from what you saw. A CPU row with `r` of 14 on a 4-CPU machine goes in as saturated. A disk row with `%util` of 98 and a large `await` goes in as saturated and busy. A cell you did not check stays empty, and the empty cells are your next steps. Keep the table with the ticket, because it also lets a colleague see in ten seconds what has already been ruled out. This keeps the investigation honest: you know what you ruled out and what you only assumed.

### In practice

A colleague reports that the web server `web02`, which has 4 CPUs, is slow. You run the triage. `uptime` shows load averages of `9.8, 7.2, 3.1`, so it is getting worse and is more than twice the CPU count. `dmesg | tail` is quiet. `vmstat 1 5` shows `r` of 2 and 3, so the CPUs are not queued, but the `wa` column is 45 and `b` (processes blocked on I/O) is 8. `mpstat` shows every CPU mostly idle. `iostat -xz 1 3` then shows the disk `sda` at 99% `%util` with an `await` of 180 ms. The table now says: CPU not saturated, disk saturated, memory and network untouched so far. You have gone from "slow" to "the disk" in under a minute, and the later lessons give you the tools to see which process is using it and why.

### Common mistakes

- Looking only at the load average. It counts tasks waiting for disk as well as CPU, so a high load can be an I/O problem.
- Reading `free` memory as "unused" and worrying that it is low. Linux uses spare memory for the page cache, so look at `available`.
- Skipping `dmesg`. An out-of-memory kill or a failing disk explains many "slow" reports in a single line.
- Starting a profiler before you know which resource is the bottleneck.
- Judging a number without a baseline or the CPU count to compare it with.

### Key ideas

- The USE method checks every resource for utilization, saturation and errors, and tells you where to look, not how to fix it.
- Utilization alone is not enough: a resource can be well below 100% and still have a queue or errors.
- On Linux the load average includes tasks waiting for disk, so compare it with the CPU count and a baseline.
- A 60-second triage of `uptime`, `dmesg`, `vmstat`, `mpstat`, `pidstat`, `iostat`, `free`, `sar` and `top` covers CPU, memory, disk and network.
- Record what you saw in a table of resources against utilization, saturation and errors; the empty cells are what to check next.

### Key terms

- **USE method**: checking utilization, saturation and errors for every resource.
- **Utilization**: how busy a resource is, as a share of time or capacity.
- **Saturation**: work that is queued or waiting because a resource is fully used.
- **Load average**: the average number of tasks running, waiting for a CPU or in uninterruptible sleep over 1, 5 and 15 minutes.
- **Triage**: a quick first pass to decide where to look in more depth.
- **Baseline**: measurements from a normal day, for comparison.

## Lesson 2: Pressure Stall Information and what some versus full mean

The USE method asks for saturation, but the classic tools only guess at it. A CPU at 70% utilization might have no queue at all, or might have a long one. Memory looks fine until the kernel starts reclaiming pages and every program slows down. You want a direct answer to the question "how much time are tasks losing because they have to wait?" The Linux kernel provides exactly that, under the name Pressure Stall Information, or **PSI**. In this lesson you will learn to read it, tell its two kinds of stall apart, and use it to find which service is suffering.

### What a stall is

When a process wants to run but cannot, because the CPU is busy with others, because it is waiting for memory to be freed, or because it is waiting for the disk, it is **stalled**. The time it loses is lost work. PSI is the kernel's own measurement of that lost time, collected continuously for CPU, memory and I/O, with very little overhead.

This differs from utilization in an important way. Utilization says how much of the resource was in use. PSI says how much the *tasks* lost. A memory system can show plenty of free pages and still have high pressure, because the kernel is busy reclaiming memory from caches before it can satisfy a request.

PSI is available on Linux kernel 4.20 and later and is enabled in current Ubuntu and RHEL-family kernels. Its files are `/proc/pressure/cpu`, `/proc/pressure/memory` and `/proc/pressure/io`.

### Reading the some and full lines

Each file has one or two lines in the same format. A memory file under stress might read:

```text
some avg10=12.45 avg60=8.10 avg300=2.31 total=5543210
full avg10=6.20 avg60=3.44 avg300=0.98 total=2310987
```

The three `avg` values are the percentage of time that stalls were happening, averaged over the last 10, 60 and 300 seconds. The `total` is the cumulative stalled time in microseconds since boot, which monitoring systems use to compute their own rates.

The two line names carry the main idea. **some** is the share of time in which *at least one* task was stalled. Some work was delayed, but other tasks may have carried on, so the machine as a whole kept doing useful work. **full** is the share of time in which *all* non-idle tasks were stalled at the same moment, so nothing useful was done at all. That is a real stall, like a road where every lane is blocked and not merely slow.

Read the sample as follows: in the last 10 seconds, some task was waiting for memory for 12.45% of the time, and every non-idle task was stuck at once for 6.20% of it. A `full` figure that stays above zero on memory or I/O means the workload is losing real throughput. The CPU file has a `full` line too for historical reasons, but at the system level it is always zero, because at any moment some CPU is running something. For CPU, watch `some`.

### Which numbers matter

Brief spikes are normal. A backup starting, or a program loading a large file, produces a moment of `some` pressure, and a brief rise in the 10-second average means nothing by itself. Look at the 60 and 300-second values to tell a spike from a sustained problem, and at whether `full` is rising. Rough rules of thumb are that `some` under a few percent is healthy, a steady double-digit `some` means tasks are regularly waiting, and any steady `full` on memory or I/O deserves attention. Those thresholds are judgement, not a standard: compare them with this server's baseline.

### Finding the service that is suffering

The files in `/proc/pressure` cover the whole machine, so they tell you that something is wrong, not who. For that, use control groups. A **control group**, or cgroup, is the kernel's way of grouping processes so their resources can be measured and limited, and systemd places each service in its own one. On a system with the unified hierarchy (cgroup v2) each group has its own `cpu.pressure`, `memory.pressure` and `io.pressure` files, with the same format. Look at the group of a particular service:

```bash
systemctl show nginx.service -p ControlGroup
cat /sys/fs/cgroup/system.slice/nginx.service/memory.pressure
```

The first command prints the group's path, and the second reads its memory pressure. If nginx's file is quiet while another service's file is high, you have found the one to investigate.

If the `/proc/pressure/` files do not exist, the kernel was built without PSI or it was turned off at boot with `psi=0` on the kernel command line; check `/proc/cmdline` for it. PSI also feeds `systemd-oomd`, a service that watches pressure and can end a control group that stays under heavy memory pressure.

### In practice

On `web02` from the last lesson, `iostat` showed a saturated disk. You confirm the effect on the workload and see who suffers:

```bash
cat /proc/pressure/io
cat /sys/fs/cgroup/system.slice/postgresql.service/io.pressure
cat /sys/fs/cgroup/system.slice/nginx.service/io.pressure
```

The system-wide file shows `some avg60=38.20` and `full avg60=31.50`: for most of the last minute, every task that wanted the disk was stuck. The PostgreSQL file shows similar numbers and the nginx file shows almost none, so the database is where the damage lands. Cross-check with the CPU file: `cat /proc/pressure/cpu` reports `some avg60=1.10`, so CPU is not the problem. You have turned "the disk is busy" into "the disk is the reason the database is losing time", which is the sentence a manager wants to hear.

### Common mistakes

- Treating any non-zero `some` value as an emergency. Look at the 60 and 300-second averages and at whether `full` is rising.
- Using CPU utilization alone. A CPU at 70% with high `some` pressure still has tasks waiting for a turn.
- Forgetting that the system-wide file blends all workloads. Use the cgroup files to find the culprit.
- Looking for a `full` value on the CPU file and being puzzled by a zero. At the system level it is always zero.

### Key ideas

- PSI measures the share of time tasks were stalled waiting for CPU, memory or I/O, which is saturation measured directly.
- The files are `/proc/pressure/cpu`, `/proc/pressure/memory` and `/proc/pressure/io`, with averages over 10, 60 and 300 seconds and a running total in microseconds.
- `some` means at least one task was stalled; `full` means all non-idle tasks were stalled at once, which is a real loss of work.
- Short spikes are normal. Judge by the longer averages and by a sustained `full`.
- Each cgroup has its own pressure files, which show which service is being hurt.

### Key terms

- **PSI**: Pressure Stall Information, the kernel's measure of time lost waiting for CPU, memory or I/O.
- **Stall**: time a task spends unable to run because it is waiting for a resource.
- **some**: at least one task was stalled.
- **full**: every non-idle task was stalled at the same time.
- **avg10, avg60, avg300**: stall percentages averaged over 10, 60 and 300 seconds.
- **Control group (cgroup)**: a kernel grouping of processes whose resources are measured and limited together.

## Lesson 3: CPU profiling with perf and flame graphs

Suppose the triage shows that all four CPUs of your server are saturated by one program, a billing service named `billd`. Knowing which *process* is busy is only half the answer, because the developers will ask which *code* inside it is burning the time. Reading source and guessing is slow, and often wrong. A **profiler** answers the question by measurement. This lesson teaches you to use `perf`, the standard Linux profiler, to count events and sample running code, and to read the result, including as a flame graph.

### How sampling finds hot code

Most profiling on Linux works by **sampling**. Many times a second, the profiler interrupts each CPU, notes which function it was running, and lets it carry on. After thirty seconds at 99 samples a second, you have roughly 3,000 samples per CPU. If 1,200 of them landed in a function called `parse_invoice`, that function accounts for about 40% of the CPU time. You never measure every call, so the overhead stays low enough for a production server, and the numbers are statistically sound as long as you take enough samples. A rate such as 99 Hz rather than 100 is deliberate: it avoids falling into step with programs that do something every hundredth of a second.

`perf` is built on the kernel's performance events and is part of the Linux tools package. On Ubuntu install `linux-tools-common` and the `linux-tools` package that matches your kernel version (for example `linux-tools-$(uname -r)`). On RHEL-family systems install the `perf` package.

### Counting with perf stat

Start with the cheapest question: how much is this program doing? `perf stat` runs a command, or watches a running process, and counts hardware and software events such as CPU cycles, instructions executed and context switches, a context switch being the moment the kernel stops one task and starts another. For a process that is already running, give its PID and a time limit:

```bash
sudo perf stat -p 1234 -- sleep 10
```

The `-p` option picks the process, and `-- sleep 10` means "watch for 10 seconds, then stop". The output lists the counts and some derived figures. An unusually low number of instructions per cycle suggests the CPU is waiting on memory, and a very high count of context switches suggests threads that block and wake constantly. `perf stat` does not tell you *where*, only *how much*, and it is a good first step.

### Sampling with perf record and perf report

To find the code, record samples:

```bash
sudo perf record -F 99 -a -g -- sleep 30
sudo perf report --stdio | head -40
```

The first command samples at 99 Hz (`-F 99`) on all CPUs (`-a`) for 30 seconds, and `-g` records the **call stack** with each sample. A call stack is the chain of functions that were active: `main` called `handle_request`, which called `parse_invoice`, which called `memcpy`. Recording the stack matters because the function at the top is often a general helper, such as `memcpy`, used everywhere, and only the path above it tells you which part of the program is responsible. The samples are saved in a file named `perf.data`.

`perf report` reads that file and lists functions by the share of samples. Without `--stdio` it opens an interactive text screen. With a pipe to `head` you see just the top entries. To follow one program only, use `-p PID` instead of `-a`, or profile a single command with `perf record -g -- ./job.sh`. `perf top` is the live version: a display, like `top`, of the busiest functions right now.

### Reading a flame graph

A long report is hard to take in. A **flame graph** draws the same samples as a picture, and it is the quickest way to see the shape of a profile. Each box is a function. A box sits on top of the function that called it, so a stack of boxes is one call stack, with the program's entry point at the bottom. The **width** of a box is the share of samples that included that function, so wide boxes are where the time goes. The height is only the stack depth and means nothing in terms of time. The left-to-right order is alphabetical, not chronological, so do not read it as a timeline.

You look for wide boxes near the top, where a function is using the CPU itself rather than calling something else. The flame graph scripts are open source, by Brendan Gregg, and you download them separately from the FlameGraph project. Turn a recording into a picture like this:

```bash
sudo perf script | ./stackcollapse-perf.pl | ./flamegraph.pl > cpu.svg
```

`perf script` prints each sample as text, `stackcollapse-perf.pl` folds identical stacks into one line with a count, and `flamegraph.pl` draws the SVG. Open `cpu.svg` in a browser, where you can click a box to zoom in.

### When the profile looks wrong

A profile is only as good as the information in the program. Without **symbols**, the names that map addresses to functions, you see raw numbers such as `0x7f3a1c2b`. Installing the package's debug symbols usually fixes this. Even with symbols, stacks can be broken if the program was compiled without frame pointers, which `-g` relies on by default. If the stacks look truncated, ask the developers about frame pointers or try `--call-graph dwarf`, which is heavier but works without them.

Access can also be restricted. The kernel setting `kernel.perf_event_paranoid` controls what ordinary users may measure, and its default is 2, which is restrictive. Running `perf` with `sudo` avoids the problem.

### In practice

On `app03`, `top` shows `billd` using 380% CPU. You profile it for 30 seconds during the slow period, because a problem that comes and goes will not show in a quiet one:

```bash
sudo perf record -F 99 -p $(pgrep -x billd) -g -- sleep 30
sudo perf report --stdio --no-children | head -30
```

The report lists `json_escape` at 41% of samples, called from `render_invoice`. The cause is clear enough to give to the developers: rendering invoices escapes the same strings repeatedly. Save `perf.data` and note the date and load, because after the fix you take a second profile and compare. Delete old `perf.data` files afterwards, since they can grow large.

### Common mistakes

- Sampling for one second on a problem that comes and goes. Profile during the slow period.
- Reading a flame graph's left-to-right order as time. Boxes are sorted alphabetically, and only width carries meaning.
- Blaming a library function when the stacks have no symbols and the real caller is hidden.
- Leaving `perf record` running or forgetting the `perf.data` file.

### Key ideas

- A profiler measures where a program spends its time. `perf` samples what the CPUs run many times a second and counts the functions it finds.
- `perf stat` counts events (how much), `perf record` and `perf report` find the code (where), and `perf top` shows it live.
- Recording call stacks with `-g` shows the path to a hot function, not only the function.
- A flame graph shows stacks as boxes; width is the share of samples and the height is only depth.
- Symbols and frame pointers affect the quality of a profile, and `perf_event_paranoid` can restrict ordinary users.

### Key terms

- **Profiling**: measuring where a program spends its time.
- **Sampling**: taking periodic snapshots of what the CPU is running.
- **Call stack**: the chain of function calls that led to the current function.
- **Flame graph**: a picture of sampled call stacks where box width shows the share of samples.
- **Symbols**: information that maps addresses to function names.
- **Context switch**: the moment the kernel stops one task and starts another on a CPU.

## Lesson 4: eBPF tools with bcc and bpftrace one-liners

The counters you have used so far, `vmstat`, `iostat` and `perf`, report things someone decided in advance to measure. Real problems often need a question nobody anticipated: which files is this one process opening every second? How long does each disk read take, not on average but one by one? Which programs are making connections to that database? The classic answer was to modify the program or the kernel, or to reboot with debugging on, none of which you want on a production server. **eBPF** gives you another way. It lets you attach small measuring programs to a running kernel, get your answer and remove them again, without changing anything permanently. This lesson teaches you to use ready-made eBPF tools and to write short tracing one-liners.

### What eBPF is and why it is safe

**eBPF** (extended Berkeley Packet Filter, usually just "BPF" today) is a feature of the Linux kernel that runs small programs inside it. You attach such a program to an **event**: a system call being made, a kernel function being entered, a **tracepoint** (a fixed, documented hook the kernel developers placed in the code), or a timer. Whenever the event happens, your program runs, records something, such as a count or a time, and returns.

Running your own code inside the kernel sounds dangerous, so the kernel checks every program before it accepts it. The **verifier** proves that the program cannot loop forever, cannot read memory it should not and cannot crash the kernel. A program that fails the check is refused. Accepted programs are compiled to machine code and run with very low overhead, which is why eBPF tracing is used on production systems. You still need root, because tracing the kernel sees everything on the machine.

### Ready-made tools with bcc

You rarely write eBPF programs from scratch. **bcc**, the BPF Compiler Collection, ships dozens of finished tools, each answering one question:

| Tool | What it shows |
| --- | --- |
| `execsnoop` | Every new process that starts, with its arguments. |
| `opensnoop` | Every file that is opened, by which process. |
| `biolatency` | A histogram of disk request latency. |
| `tcpconnect` | Every outgoing TCP connection. |
| `runqlat` | How long runnable tasks waited for a CPU, as a histogram. |

Names depend on the distribution. On Ubuntu, install the `bpfcc-tools` package, and the tools get a suffix: `opensnoop-bpfcc`, `biolatency-bpfcc`. On RHEL-family systems install `bcc-tools`, and the tools live in `/usr/share/bcc/tools/` without a suffix. The same tool is called by different names on different machines, a frequent source of "command not found". Where a tracepoint exists, prefer it to attaching to an internal kernel function: tracepoints are kept stable between kernel versions, while internal functions can be renamed or removed in an update and break your script. Tracing also needs a kernel with BPF support and either matching kernel headers or BTF data, a compact description of the kernel's own data types. Hardened systems, for example with Secure Boot kernel lockdown, may restrict it.

A histogram is how these tools report timing. Instead of one average they print buckets, such as "how many requests took 128 to 255 microseconds, how many took 256 to 511", with a row of stars for the count. That shows slow outliers that an average hides. Check the unit in the header, since bcc tools default to microseconds and some can print milliseconds.

### Your own questions with bpftrace

When no ready-made tool fits, **bpftrace** is a small scripting language for tracing. A program has the form `probe { action }`: the probe names the event, and the action says what to do when it fires. Three examples:

```bash
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_openat { printf("%s %s\n", comm, str(args->filename)); }'
sudo bpftrace -e 'tracepoint:syscalls:sys_enter_read { @[comm] = count(); }'
sudo bpftrace -e 'tracepoint:block:block_rq_issue { @bytes = hist(args->bytes); }'
```

In the first, the probe is the `openat` system call and the action prints the command name (`comm`) and the file being opened, using the tracepoint's argument `args->filename`. The second counts `read` calls and stores them in a **map**, a table whose names start with `@`, keyed here by command name. The third builds a histogram of the size of disk requests. A bpftrace program prints its maps when you stop it with Ctrl-C. To discover what you can attach to, list probes with a pattern:

```bash
sudo bpftrace -l 'tracepoint:syscalls:sys_enter_*' | head
```

### Using tracing without hurting the server

Although each probe is cheap, tracing a very frequent event, like every system call on a busy host, still adds load. Make a trace narrow: filter by process ID or command name (`-p 1234` with the bcc tools), run it for a few seconds, and stop it with Ctrl-C. Inside a restricted container these tools usually cannot work, because they need access to the host's kernel; run them on the host, as root. Also remember that file names and arguments in traces can contain secrets, and the output is not something to paste into a ticket unchecked.

### In practice

The application `billd` on `app03` is slow only at the top of the hour, and the developers believe it is reading a configuration file too often. Instead of guessing, you watch it, using the bcc tool in Ubuntu naming (on RHEL it is `/usr/share/bcc/tools/opensnoop`):

```bash
sudo opensnoop-bpfcc -p $(pgrep -x billd)
```

For ten seconds around the hour, the output shows `/etc/billd/rates.conf` opened 600 times, every few milliseconds, each time by a different thread. That is evidence the developers can act on, obtained without restarting or modifying the service. To see whether the disk is part of the problem, you check latency for five one-second intervals:

```bash
sudo biolatency-bpfcc 1 5
```

Most requests land in the buckets below one millisecond, so the disk is fast and the cost is the repeated opens, not the storage.

### Common mistakes

- Running a trace with no filter on a busy server and adding load to a machine that was already slow.
- Looking for `opensnoop` on Ubuntu and not finding it. The installed name has the `-bpfcc` suffix.
- Expecting tracing to work inside a restricted container.
- Reading a histogram without checking the unit.
- Leaving a trace running instead of stopping it with Ctrl-C.

### Key ideas

- eBPF runs small programs inside the kernel, attached to events such as system calls, kernel functions, tracepoints and timers. The kernel verifies each program before running it.
- bcc provides ready-made tools such as `execsnoop`, `opensnoop`, `biolatency`, `tcpconnect` and `runqlat`.
- Package and tool names differ: `bpfcc-tools` with a `-bpfcc` suffix on Ubuntu, `bcc-tools` under `/usr/share/bcc/tools/` on RHEL-family systems.
- bpftrace lets you write one-line tracing programs of the form `probe { action }` and prints its maps on exit.
- Tracing needs root, a BPF-capable kernel and a narrow filter, and it is run on the host, not inside a container.

### Key terms

- **eBPF**: a Linux feature for running small, checked programs inside the kernel to observe or filter events.
- **Verifier**: the kernel check that refuses eBPF programs that could be unsafe.
- **bcc**: a toolkit of prebuilt eBPF performance and tracing tools.
- **bpftrace**: a high-level language for short eBPF tracing programs.
- **Tracepoint**: a fixed, documented hook in the kernel that tracing tools can attach to.
- **Map**: a table, written with a leading `@` in bpftrace, in which a tracing program stores counts and histograms.

## Lesson 5: Off-CPU and latency analysis

A user complains that the invoice page takes four seconds to load. You look at the server and its CPUs are 10% busy. A CPU profile of the application finds nothing that stands out, because nothing is using much CPU. The profile is not wrong. It simply measures only the time the program is *running*, and this program is spending most of its time not running at all. This lesson teaches you to find where that missing time goes: the **off-CPU** time, when a task is blocked, waiting or queued. You will learn the main reasons a task leaves the CPU, how to measure each one, and why you should look at the slowest requests and not at averages.

### On-CPU and off-CPU time

Think about one web request. From arrival to response, its life is made of periods when a thread executes instructions, which is **on-CPU** time, and periods when it does not, **off-CPU** time. A request that takes 4 seconds might use 40 milliseconds on the CPU and spend the other 3.96 seconds waiting. Tuning the code that makes up the 40 milliseconds will not help. When a service is slow but its CPU use is low, the answer is almost always off-CPU.

A thread leaves the CPU for four main reasons:

| Reason | Example |
| --- | --- |
| Blocked on I/O | Waiting for a disk read or a reply from the network. |
| Waiting for a lock | Another thread holds a mutex or a database row lock. |
| Runnable but queued | Ready to run, but every CPU is busy with other tasks. |
| Sleeping on purpose | Waiting for a timer, such as a retry delay. |

The first three are problems; the last is usually by design. The third is easy to overlook. A task that waits in the **run queue** of a CPU counts as off-CPU, and the delay is called **run queue latency**. High run queue latency together with high CPU utilization is CPU saturation viewed from the task's side.

### Clues from process states

The quickest hint is the process state. Tasks waiting for I/O are often in state `D`, uninterruptible sleep, as you saw in the module on process internals. A pile of `D` tasks suggests storage is slow. You can see what each is waiting for without any special tool:

```bash
ps -eo state,pid,cmd | grep '^D'
sudo cat /proc/1234/stack
cat /proc/1234/wchan; echo
```

The `ps` line lists processes whose state starts with `D`. The `stack` file shows the kernel functions the task is inside, and `wchan` shows the one it sleeps in. These show a snapshot. To measure how long, you need a tool that records every wait.

### Measuring waits with eBPF

The eBPF tools from the last lesson answer each kind of wait.

For queueing on the CPU, `runqlat` prints a histogram of how long runnable tasks waited before getting a CPU:

```bash
sudo runqlat-bpfcc 10 1
```

The arguments mean "collect for 10 seconds and print once". If most tasks wait under 100 microseconds, the CPU is not a problem. If a tail of tasks waits for milliseconds, the CPUs are saturated, even if the average utilization looks modest.

For disk waits, `biolatency` and `biosnoop` show the latency of each disk request, and for network waits there are the `tcp` tools such as `tcpconnect` and `tcpretrans`. For the question "why was this process blocked, and for how long?", the bcc tool `offcputime` records every time a thread was taken off the CPU, how long it stayed off, and the stack it was in:

```bash
sudo offcputime-bpfcc -df -p 1234 10 > out.stacks
```

Here `-p 1234` limits tracing to one process, `10` is the number of seconds, `-d` puts a delimiter between kernel and user stacks, and `-f` prints folded stacks, the one-line-per-stack format that the FlameGraph scripts turn into a picture. Feeding `out.stacks` to `flamegraph.pl` gives an **off-CPU flame graph**. It reads like the CPU one, with width showing the share of time spent blocked, but now the wide boxes are the places where the program waits, such as a `futex` for a lock or a `read` on a socket. Context switches give a cheaper clue: `pidstat -w -p 1234 1 5` shows, per second, how often a task voluntarily gives up the CPU (it blocked) and how often it was forced off (it was preempted).

### Averages hide the users' pain

Latency data needs one more habit. If 990 requests take 5 milliseconds and ten take two seconds each, the average is about 25 ms and looks fine, while one user in a hundred waits two seconds. Use histograms and percentiles. The 99th percentile, usually written p99, is the time that 99% of requests beat, and the slowest 1% are the **tail latency**. A common mistake with disks is to treat the `await` column of `iostat` as what the application saw. It is the average wait of the disk's requests, not the application's latency, and it cannot show the tail.

### Putting the module together

The tools in this module form a chain, and each one narrows the next question, so you never reach for a heavy tool before a light one has told you where to point it. The triage and the USE method tell you which resource is in trouble. PSI confirms that tasks are really losing time to it and which service is losing it. If it is CPU, `perf` shows which code runs. If the CPU is quiet, off-CPU analysis shows what the tasks wait for, and eBPF tools measure that wait directly.

### In practice

On `app03` the invoice page is slow and the CPUs are idle. PSI shows `io some avg60=22.0`, so tasks are losing time to I/O. You look for blocked tasks and measure disk latency:

```bash
ps -eo state,pid,cmd | grep '^D'
sudo biolatency-bpfcc 1 5
```

A dozen `billd` threads are in `D` state, and `biolatency` shows a tail of requests taking 32 to 64 milliseconds where the rest take under one. You record why the process blocks:

```bash
sudo offcputime-bpfcc -df -p $(pgrep -x billd) 10 > out.stacks
```

The widest stacks end in `fsync` on the invoice database file, so the application is waiting for the disk to confirm writes. You now have a causal chain, from "page slow", through "I/O pressure", to "slow disk flushes", and can take it to the storage owner with numbers.

### Common mistakes

- Profiling CPU on a service that uses almost no CPU and concluding that nothing is wrong.
- Reading `await` from `iostat` as the application's latency.
- Looking at average latency only. A 5 ms average can hide a handful of 2-second requests.
- Tracing every process instead of the one that is slow, which creates noise and overhead.
- Forgetting run queue latency, and blaming the application for time it spent waiting for a CPU.

### Key ideas

- A request's time is on-CPU time plus off-CPU time. A slow service with low CPU use is waiting.
- Tasks leave the CPU because they are blocked on I/O, waiting for a lock, queued for a CPU, or sleeping on purpose.
- State `D`, `/proc/PID/stack` and `wchan` give a quick snapshot of what a task waits for.
- `runqlat` measures run queue latency, `biolatency` and `biosnoop` measure disk latency, and `offcputime` records why and for how long a process was blocked.
- Use histograms and percentiles, because the slowest requests are what users notice.

### Key terms

- **Off-CPU time**: time a task spends blocked or waiting instead of running.
- **Run queue latency**: time a runnable task waits for a CPU.
- **Uninterruptible sleep (D)**: a task state, usually waiting for I/O, that cannot be interrupted by a signal.
- **Off-CPU flame graph**: a flame graph of the stacks where tasks were blocked, with width showing time spent waiting.
- **Tail latency**: the slowest few percent of requests, such as the 99th percentile.
