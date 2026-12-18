# Module 82: Performance Monitoring

"The server is slow" is one of the most common tickets and one of the least useful. Performance monitoring turns it into numbers: which resource is short, since when, and compared with what. Windows ships with the tools to do this, **Performance Monitor**, **Resource Monitor** and **Data Collector Sets**. This module teaches you to read counters, find the process behind a spike, record data over time, set a baseline, and use all of it to find the real bottleneck.

## Lesson 1: Performance Monitor counters

**Performance Monitor** (`perfmon`) graphs **performance counters**: numbers that Windows and applications publish about how busy each part of the system is.

### Key ideas
- A counter belongs to a **performance object** (for example Processor, Memory, PhysicalDisk, Network Interface) and may have **instances** (for example each CPU core, each disk, or `_Total`).
- Counters are written as `\Object(Instance)\Counter`, for example `\Processor(_Total)\% Processor Time`.
- Some counters report a **percentage** (`% Processor Time`), some a **rate per second** (`Disk Transfers/sec`), and some a **count at one moment** (`Available MBytes`, `Current Disk Queue Length`).
- The four core resources to watch are **CPU**, **memory**, **disk** and **network**. Start with a small set of counters for each.
- Useful starting counters:
  - CPU: `\Processor(_Total)\% Processor Time`, `\System\Processor Queue Length`
  - Memory: `\Memory\Available MBytes`, `\Memory\Pages/sec`, `\Memory\% Committed Bytes In Use`
  - Disk: `\PhysicalDisk(*)\Avg. Disk sec/Read`, `Avg. Disk sec/Write`, `\PhysicalDisk(*)\% Idle Time`
  - Network: `\Network Interface(*)\Bytes Total/sec`, `\Network Interface(*)\Output Queue Length`
- A single high reading means little. Look at **averages over time** and at what the counter looks like when the system is healthy.
- Counters can be viewed on a **remote computer** if you have rights and the firewall allows it.

### In practice
- Open Performance Monitor with `perfmon`, choose **Performance Monitor** under **Monitoring Tools**, press the green plus and add counters.
- Read counters in PowerShell:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time','\Memory\Available MBytes' -SampleInterval 2 -MaxSamples 5
```

- List the counters an object offers: `Get-Counter -ListSet Memory | Select-Object -ExpandProperty Counter`.
- Use `typeperf` from cmd for a quick view: `typeperf "\Processor(_Total)\% Processor Time" -sc 5`.
- Use **Properties > Graph** to set the vertical scale so a line is easy to read, and highlight one counter (Ctrl+H) when the graph is crowded.

### Common mistakes
- Adding dozens of counters at once and reading nothing from a tangle of lines.
- Judging a counter by one spike instead of the trend.
- Reading `% Processor Time` of 100% as a fault when a batch job is meant to use all the CPU.
- Using the wrong instance, for example `_Total` for an eight-core system that has one overloaded core.

### Key terms
- **Performance counter**: a published measurement of one aspect of system activity.
- **Instance**: one specific item an object tracks, such as one disk or core.
- **Sample interval**: how often a counter is read.
- **Queue length**: the number of requests waiting, a sign of contention.

## Lesson 2: Resource Monitor

**Resource Monitor** (`resmon`) shows live activity per process for CPU, memory, disk and network. Where Performance Monitor tells you a resource is busy, Resource Monitor tells you *who* is using it.

### Key ideas
- Resource Monitor has an **Overview** tab and one tab each for **CPU**, **Memory**, **Disk** and **Network**. Each tab lists processes and the resource they use right now.
- **Task Manager** is quicker for a first look. Resource Monitor goes deeper: which **files** a process has open, which **TCP connections** it holds, and which **services** run inside a shared `svchost.exe`.
- On the **Memory** tab, the bar splits memory into **Hardware Reserved, In Use, Modified, Standby and Free**. **Standby** memory is cache that can be released, so low *Free* alone is not a problem. The number that matters is **Available** (Standby plus Free).
- **Hard Faults/sec** counts reads of memory pages from disk. Sustained high hard faults with little available memory indicate a shortage of RAM.
- On the **Disk** tab, check **Response Time (ms)** and **Disk Queue Length** for each disk, and the processes causing the I/O.
- On the **Network** tab, see which processes and remote addresses use the bandwidth and which ports are listening.
- Ticking a process in one tab **filters** all tabs to that process.
- **Analyze Wait Chain** (right-click a hung process) shows what a stuck process is waiting for.

### In practice
- Run `resmon` from the Start menu or Run box, or open it from Task Manager's **Performance** tab.
- To find who is hammering a disk: **Disk** tab, sort **Disk Activity** by **Total (B/sec)**, tick the top process and read its files.
- To find what is using a port: **Network** tab, **Listening Ports**.
- From PowerShell, rank processes by CPU or memory:

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 5 Name, Id, CPU, WorkingSet64
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 5 Name, Id, @{n="MB";e={[int]($_.WorkingSet64/1MB)}}
```

### Common mistakes
- Worrying about "no free memory" when available memory is plentiful because Windows is caching.
- Killing a process from Resource Monitor without checking what it does. A shared `svchost.exe` may host several services.
- Watching a screen for a few seconds and missing a problem that happens every hour.
- Using Resource Monitor to investigate a past problem. It shows only now, so use recorded data for history.

### Key terms
- **Resource Monitor**: the tool that shows live per-process use of CPU, memory, disk and network.
- **Standby memory**: cached data that Windows can reuse immediately.
- **Hard fault**: a memory access that had to read from disk.
- **Wait chain**: the chain of threads and resources a stuck process is waiting on.

## Lesson 3: Data Collector Sets

**Data Collector Sets** record performance data to a file on a schedule, without anyone watching. They answer questions about the past: what happened at 3 a.m. last Tuesday?

### Key ideas
- A **Data Collector Set (DCS)** is a saved group of data collectors. A collector can be **performance counters**, **event trace data**, **configuration data** (registry keys) or **performance counter alerts**.
- A DCS runs under a chosen **user account** and writes to a **root directory**, by default `%systemdrive%\PerfLogs\Admin`. Put it on a disk with space and not on the disk you are measuring.
- The default output is a **binary log (.blg)** that can be opened in Performance Monitor. Other formats include comma-separated and tab-separated text.
- A **schedule** starts the set (for example weekdays 8:00 to 18:00) and **stop conditions** end it by duration or size so it cannot fill the disk.
- A **performance counter alert** collector compares a counter with a threshold and can start a task, such as another DCS or a script, when it passes.
- Built-in **System Diagnostics** and **System Performance** sets give a quick report of a machine, and run for about a minute.
- Sets can be **exported to XML** and imported on other servers, so the same collection runs everywhere.
- The command line tool is `logman`.

### In practice
- Create a user-defined set in `perfmon` under **Data Collector Sets > User Defined > New > Data Collector Set**, choose **Create manually**, add counters and a sample interval of 15 seconds.
- Do the same from the command line and start it:

```cmd
logman create counter WebServerBaseline -c "\Processor(_Total)\% Processor Time" "\Memory\Available MBytes" "\PhysicalDisk(_Total)\Avg. Disk sec/Read" -si 15 -f bincirc -max 250 -o D:\PerfLogs\WebServerBaseline
logman start WebServerBaseline
logman query WebServerBaseline
logman stop WebServerBaseline
```

- Import the same collection onto another server: `logman import WebServerBaseline -xml WebServerBaseline.xml`.
- Open the result later in Performance Monitor with **Performance Monitor > View Log Data**, then pick the time range.

### Common mistakes
- Using a sample interval of one second for days, producing huge files and extra load.
- Writing logs to the system drive of a server that is already short on space, with no size limit.
- Running the set as a user whose password expires, so the collection silently stops.
- Starting a collection after the problem has gone, instead of leaving a low-overhead set running all the time.

### Key terms
- **Data Collector Set**: a saved set of counters, traces and alerts that can be run on a schedule.
- **Binary log (.blg)**: the default Performance Monitor log file.
- **Circular log (bincirc)**: a log that overwrites the oldest data when it reaches its size limit.
- **logman**: the command line tool that manages Data Collector Sets.

## Lesson 4: Performance baselines

A **baseline** is a record of what normal looks like for a system. Without one, you cannot tell whether 60% CPU is a problem or a Tuesday.

### Key ideas
- A baseline is measured when the system is healthy and under typical load. It should include busy periods such as month end or backup windows, not just quiet ones.
- Capture the same counters over time for the four core resources: CPU, memory, disk and network, plus a few counters for the workload itself (for example web requests per second or SQL batch requests per second).
- Record **averages and peaks**, and the times of day when they occur. A system that is at 90% disk every night during backup is normal. At 11 a.m. it is not.
- Baselines should be **rebuilt after meaningful changes**: more users, a new application version, new hardware or a virtualisation move.
- Rough rules of thumb give a starting point, not a verdict, and depend on the system:
  - Sustained CPU over about 80 to 85% with a growing processor queue suggests CPU pressure.
  - Disk latency (`Avg. Disk sec/Read` and `/Write`) above about 20 to 25 ms for ordinary workloads suggests slow storage, although database logs and SSDs have different expectations.
  - Available memory persistently very low together with high `Pages/sec` suggests memory pressure.
- Baselines also help with **capacity planning**: the growth of a counter over months shows when you will run out.
- Store baselines where the team can find them, with notes on the load and date.

### In practice
- Run a Data Collector Set during a normal working week and again at the busiest period. Open the logs and note the average and the 95th percentile for each counter.
- Export a summary with PowerShell:

```powershell
$data = Import-Counter -Path D:\PerfLogs\WebServerBaseline\*.blg -Counter '\Processor(_Total)\% Processor Time'
$data.CounterSamples | Measure-Object -Property CookedValue -Average -Maximum
```

- Keep the figures in a short document: counter, normal average, normal peak, date, load notes.
- When a complaint comes in, take the same counters for the same duration and compare them with the baseline.

### Common mistakes
- Taking the baseline when nobody is using the system, then treating normal busy hours as a problem.
- Never updating the baseline after a major change.
- Applying a rule of thumb from a blog post as if it applied to every workload.
- Collecting data but never writing down the summary, so nobody reads it again.

### Key terms
- **Baseline**: a record of normal performance for a system.
- **Peak**: the highest value in a period.
- **Percentile**: the value below which a given share of samples fall, such as the 95th.
- **Capacity planning**: using trends to decide when resources must be added.

## Lesson 5: Spot bottlenecks

A **bottleneck** is the one resource that limits how fast the whole system can work. Fixing anything other than the bottleneck changes little. This lesson ties the tools together into a method.

### Key ideas
- Work through the resources in order and in a loop: find the limiting one, fix it, measure again, then find the next one. There is always a bottleneck, so stop when the performance is good enough.
- **CPU bottleneck**: high `% Processor Time` for long periods, and `\System\Processor Queue Length` above about two per core. Find the process in Resource Monitor or Task Manager.
- **Memory bottleneck**: low `Available MBytes`, high `Pages/sec` or hard faults, a growing `% Committed Bytes In Use`. A process that keeps growing may have a **memory leak**.
- **Disk bottleneck**: high `Avg. Disk sec/Read` and `Avg. Disk sec/Write`, a long `Current Disk Queue Length`, and low `% Idle Time`. Check whether a backup, antivirus scan or database job is the cause.
- **Network bottleneck**: `Bytes Total/sec` close to the link speed, a growing output queue, or retransmissions. Compare it with the capacity of the NIC.
- Resources affect one another. A memory shortage causes paging, which looks like a disk problem. Fixing the memory solves the disk.
- On **virtual machines**, also look at the host: CPU ready time or ballooning, and storage latency on the datastore. A VM can look fine inside while the host is overcommitted.
- Compare against the **baseline**, change one thing at a time, and record what you did.

### In practice
- A user says the file server is slow. Run the following for a minute and compare the numbers with the baseline:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time','\Memory\Available MBytes','\PhysicalDisk(_Total)\Avg. Disk sec/Read','\PhysicalDisk(_Total)\Avg. Disk sec/Write','\Network Interface(*)\Bytes Total/sec' -SampleInterval 5 -MaxSamples 12
```

- If disk latency is high, open Resource Monitor's **Disk** tab to see which process and file are responsible. If it is a scheduled scan or backup, move the schedule.
- If memory is the cause, find the largest consumers with `Get-Process | Sort-Object WorkingSet64 -Descending`, restart a leaking service or add RAM.
- After the change, measure again with the same counters and write down the before and after in the ticket.

### Common mistakes
- Adding CPU or RAM first because it is easy, without proof that it is the bottleneck.
- Changing several things at once, so nobody knows what fixed it.
- Reading a counter without the baseline and calling a normal value a problem.
- Declaring victory without measuring again.

### Key terms
- **Bottleneck**: the resource that limits overall system performance.
- **Memory leak**: a program that keeps using more memory and does not release it.
- **Paging**: moving memory pages to and from disk when RAM is short.
- **Processor queue length**: the number of threads waiting for a CPU.
