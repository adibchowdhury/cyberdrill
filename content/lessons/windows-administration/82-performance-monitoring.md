# Module 82: Performance Monitoring

"The server is slow" is one of the most common tickets and one of the least useful. Performance monitoring turns it into numbers: which resource is short, since when, and compared with what. Windows ships with the tools to do this, **Performance Monitor**, **Resource Monitor** and **Data Collector Sets**. This module teaches you to read counters, find the process behind a spike, record data over time, set a baseline, and use all of it to find the real bottleneck. One example runs through it: `FS01`, a Windows Server file server at Northwind Traders, which staff say has been "slow" since Monday.

## Lesson 1: Performance Monitor counters

A user tells the help desk that opening files from `FS01` takes ages. You could guess: add memory, restart the server, blame the network. Or you could measure. Windows constantly counts what it is doing, how busy each processor is, how much memory is free, how long disk requests take, and it lets you read those counts. By the end of this lesson you should know what a performance counter is, how to read its name, which handful of counters to start with, and how to see them in Performance Monitor and in PowerShell.

### What a counter is

A **performance counter** is a number that Windows, a driver or an application publishes about one aspect of how busy something is. Counters are grouped into **performance objects**, which are the parts of the system being measured: Processor, Memory, PhysicalDisk, Network Interface and many more. An object can have several **instances**, one for each item of that kind. The Processor object has an instance for each CPU core and a special `_Total` that combines them, and PhysicalDisk has one per disk.

A counter is written as a path: `\Object(Instance)\Counter`. For example, `\Processor(_Total)\% Processor Time` means the Processor object, all cores combined, the counter that says what share of time the processor was busy. The `*` character stands for every instance, so `\PhysicalDisk(*)\Avg. Disk sec/Read` reads all disks at once. Counter names are localised, so on a Windows installation in another language the words differ. The path is a way to say exactly which number you mean.

### Three kinds of number

Not every counter means the same sort of thing, and misreading the kind is a classic way to draw a wrong conclusion. Some counters are a **percentage**, such as `% Processor Time`, which says how much of the interval the processor was busy. Some are a **rate per second**, such as `Disk Transfers/sec`, which counts how many operations happened each second. And some are a **count at one moment**, such as `Available MBytes`, which is how much memory is free right now, or `Current Disk Queue Length`, which is how many requests are waiting right now. A queue length is worth special attention: it measures requests that are waiting, and waiting means the resource cannot keep up.

### Where to start

Performance counters number in the thousands, and the common mistake is to add dozens at once and stare at a tangle of lines. Instead watch the four core resources, **CPU**, **memory**, **disk** and **network**, with a few counters for each:

- CPU: `\Processor(_Total)\% Processor Time` and `\System\Processor Queue Length`
- Memory: `\Memory\Available MBytes`, `\Memory\Pages/sec` and `\Memory\% Committed Bytes In Use`
- Disk: `\PhysicalDisk(*)\Avg. Disk sec/Read`, `Avg. Disk sec/Write` and `\PhysicalDisk(*)\% Idle Time`
- Network: `\Network Interface(*)\Bytes Total/sec` and `\Network Interface(*)\Output Queue Length`

The disk counters named `Avg. Disk sec/Read` and `Avg. Disk sec/Write` are the time each read or write takes, in seconds. They are the best single indicator of whether storage feels slow. `% Idle Time` is the share of time the disk had nothing to do, so a low value means it is almost always busy.

### Reading a number sensibly

One high reading means very little. A processor that touches 100% for a second while a program starts is behaving normally. What you look for is the shape over time: is the counter high for minutes, does it climb steadily, and what did it look like when the system was healthy? The next lessons build up to that comparison. Also remember that a high number is not automatically a fault. A nightly batch job is supposed to use all the CPU it can get, and calling that a problem wastes everyone's time.

Choose the instance with care as well. On an eight-core server the `_Total` line for the processor can read 25% while one core is pinned at 100% by a program that can use only one core. Looking at `_Total` hides it, so when the total looks fine and users still complain, view the individual cores.

### Looking at counters

Performance Monitor is a graphing tool. Start it by typing `perfmon`, choose **Performance Monitor** under **Monitoring Tools**, press the green plus, pick the counters and add them. You can also view counters on a remote computer, if you have rights on it and its firewall allows the connection. With a crowded graph, use **Properties > Graph** to set the vertical scale so lines are readable, and highlight one counter at a time with Ctrl+H.

For scripts and quick checks, PowerShell and the command prompt can read the same counters, as the examples below show.

### In practice

- Open Performance Monitor with `perfmon`, choose **Performance Monitor** under **Monitoring Tools**, press the green plus and add counters.
- Read counters in PowerShell. `Get-Counter` reads one or more counters, `-SampleInterval 2` waits two seconds between readings and `-MaxSamples 5` stops after five:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time','\Memory\Available MBytes' -SampleInterval 2 -MaxSamples 5
```

- List the counters an object offers: `Get-Counter -ListSet Memory | Select-Object -ExpandProperty Counter`.
- Use `typeperf` from cmd for a quick view; `-sc 5` collects five samples: `typeperf "\Processor(_Total)\% Processor Time" -sc 5`.
- On `FS01`, start with the four core resources and watch for a few minutes during the time users complain, not only afterwards.

### Common mistakes

- Adding dozens of counters at once and reading nothing from a tangle of lines.
- Judging a counter by one spike instead of the trend.
- Reading `% Processor Time` of 100% as a fault when a batch job is meant to use all the CPU.
- Using the wrong instance, for example `_Total` for an eight-core system that has one overloaded core.

### Key ideas

- Counters belong to objects, may have instances, and are written as `\Object(Instance)\Counter`.
- They are percentages, rates or counts at one moment; know which one you are reading.
- Start with a small set for CPU, memory, disk and network.
- Judge trends and context, not one spike.

### Key terms

- **Performance counter**: a published measurement of one aspect of system activity.
- **Performance object**: a group of counters about one part of the system, such as Memory.
- **Instance**: one specific item an object tracks, such as one disk or core.
- **Sample interval**: how often a counter is read.
- **Queue length**: the number of requests waiting, a sign of contention.

## Lesson 2: Resource Monitor

Performance Monitor has told you that `FS01`'s disk is busy. That is progress, but not an answer: which program is keeping it busy? Is it a backup, an antivirus scan, a user copying a large folder? **Resource Monitor** (`resmon`) answers that question. It shows live activity for CPU, memory, disk and network, broken down by process, which is a running program. Where Performance Monitor tells you a resource is busy, Resource Monitor tells you who is using it. This lesson explains how to read it, what its memory display really means, and its limits.

### What Resource Monitor shows

Open it by running `resmon`, or from the **Performance** tab of Task Manager. It has an **Overview** tab and one tab each for **CPU**, **Memory**, **Disk** and **Network**. Each tab lists processes and what they are using right now. Task Manager shows much of this too and is quicker for a first look. Resource Monitor goes deeper: it can show which files a process has open, which network (TCP) connections it holds and which ports it listens on, and which services run inside a shared `svchost.exe`. That last point matters, because `svchost.exe` is a host process that can contain many Windows services at once, so the name alone does not say what is responsible. Resource Monitor lists the services inside each one, so you can tell whether it is the print spooler or the Windows Update service that is busy.

A handy feature is filtering. When you tick the box next to a process on any tab, every other tab narrows to that process. If one process looks suspicious on the CPU tab, tick it, and the Disk and Network tabs then show only what it is doing there.

### Reading the memory display

The **Memory** tab has a coloured bar, and misreading it causes many false alarms. It splits memory into **Hardware Reserved**, **In Use**, **Modified**, **Standby** and **Free**. People look at "Free", see it is tiny, and decide the server is out of memory. That is usually wrong. **Standby** memory holds data that Windows has cached because it might be needed again, such as recently used files, and it can be handed to a program the moment one asks. So the number that matters is **Available**, which is Standby plus Free. A healthy file server will show almost no Free memory, because Windows is using the spare RAM to keep files ready.

Real memory shortage looks different. Watch **Hard Faults/sec**. A hard fault happens when a program needs a page of memory that is not in RAM and Windows has to read it from disk. A few are normal, but sustained high hard faults together with low available memory means the machine has too little RAM and is leaning on the disk, which is far slower.

### Finding who is using the disk and network

On the **Disk** tab, each disk shows its **Response Time (ms)** and **Disk Queue Length**, and the processes below are listed with how much input and output (I/O) they cause. For `FS01`, sort **Disk Activity** by **Total (B/sec)**, tick the busiest process and read the files it is touching. If it is a backup agent reading every file at 10:30 on a working morning, you have found the cause, and the fix is to move the schedule.

The **Network** tab shows which processes are sending and receiving data, with which remote addresses, and which ports are listening. That helps answer both "who is using the bandwidth" and "what is using port 445".

### When a program hangs, and what Resource Monitor cannot do

If a program stops responding, right-click it in Resource Monitor and choose **Analyze Wait Chain**. A hung program is often waiting for something else, such as another process or a locked file, and the wait chain shows what. It often points to the real culprit rather than the program you can see.

Resource Monitor shows only now. If users complain about a problem that happens at 3 a.m., or every hour for a minute, you will not catch it by watching the screen. For history you need recorded data, which is the subject of the next lesson. Be careful with what you do with the information, too. Do not end a process just because it is at the top of a list: a shared `svchost.exe` may host several services, and stopping it can take down more than you intended.

### In practice

- Run `resmon` from the Start menu or Run box, or open it from Task Manager's **Performance** tab.
- To find who is hammering a disk: **Disk** tab, sort **Disk Activity** by **Total (B/sec)**, tick the top process and read its files.
- To find what is using a port: **Network** tab, **Listening Ports**.
- From PowerShell, rank processes by CPU time or by memory. `Sort-Object ... -Descending` puts the biggest first and `Select-Object -First 5` keeps the top five:

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 5 Name, Id, CPU, WorkingSet64
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 5 Name, Id, @{n="MB";e={[int]($_.WorkingSet64/1MB)}}
```

Here `CPU` is the total processor time a process has used since it started, not its current share, and `WorkingSet64` is the memory it currently holds in RAM.

### Common mistakes

- Worrying about "no free memory" when available memory is plentiful because Windows is caching.
- Killing a process from Resource Monitor without checking what it does. A shared `svchost.exe` may host several services.
- Watching a screen for a few seconds and missing a problem that happens every hour.
- Using Resource Monitor to investigate a past problem. It shows only now, so use recorded data for history.

### Key ideas

- Resource Monitor shows live per-process use of CPU, memory, disk and network.
- Available memory (Standby plus Free) matters, not Free alone.
- Sustained hard faults with low available memory point to a RAM shortage.
- Ticking a process filters every tab; wait chain analysis explains hung programs.

### Key terms

- **Resource Monitor**: the tool that shows live per-process use of CPU, memory, disk and network.
- **Standby memory**: cached data that Windows can reuse immediately.
- **Hard fault**: a memory access that had to read from disk.
- **Wait chain**: the chain of threads and resources a stuck process is waiting on.

## Lesson 3: Data Collector Sets

The complaints about `FS01` come in odd times: Tuesday at 3 a.m. when the overnight jobs run, and Friday mid-morning. By the time you open Performance Monitor, the problem has gone. You need something that watches while you are asleep. **Data Collector Sets** record performance data to a file on a schedule, without anyone watching, so you can answer questions about the past: what happened at 3 a.m. last Tuesday? This lesson explains what a set contains, how to run one safely, and how to create and read one.

### What a set contains

A **Data Collector Set (DCS)** is a saved group of data collectors that run together. Each collector can be one of four kinds: **performance counters**, which record counter values at an interval; **event trace data**, a detailed record of what Windows components did; **configuration data**, which records chosen registry keys; and **performance counter alerts**, which watch a counter and react when it crosses a threshold. A counter alert can start a task, such as another Data Collector Set or a script. Windows includes built-in sets such as **System Diagnostics** and **System Performance**, which gather about a minute of data and produce a report on a machine. They are a quick first look at an unfamiliar server.

### Where the data goes

A DCS runs under a chosen **user account** and writes to a **root directory**, by default `%systemdrive%\PerfLogs\Admin`. Two points follow. First, the account must keep working. If you run the set as a person whose password expires, the collection silently stops one day. A service account with a managed password is safer. The account also needs permission to write to the output folder, and an ordinary user needs to be in the Performance Log Users group (or be an administrator) to create a collection, and a member of that group also needs the **Log on as a batch job** right before a set can run under their account. Second, think about the disk. Writing logs to the drive you are measuring changes the thing you measure, and putting them on a system drive that is nearly full makes things worse. Choose a disk with room, such as `D:\PerfLogs`.

The default output is a **binary log**, a `.blg` file, which you open in Performance Monitor. Counter data can also be written as comma-separated or tab-separated text for spreadsheets.

### Schedules and limits

A collection that never stops can fill a disk. So a set has a **schedule**, which starts it, for example on weekdays from 08:00 to 18:00, and **stop conditions**, which end it after a duration or at a size. A **circular log**, format `bincirc`, overwrites the oldest data when it reaches its size limit, so you always have the most recent stretch and never run out of space. That suits the case where you do not know when the fault will appear and want the minutes around it.

The **sample interval** is how often each counter is read. One second gives fine detail and large files. For long-running baseline collection, 15 seconds is a reasonable compromise: it adds little load, and it is fine enough to see a spike that lasts a minute. Use shorter intervals only for short, targeted captures.

In Performance Monitor you create one under **Data Collector Sets > User Defined > New > Data Collector Set**, choose **Create manually**, add the counters and set the interval. The command-line tool `logman` does the same, which is useful because you can script it and repeat it on many servers. Sets can also be **exported to XML** and imported elsewhere, so the same collection runs on every server and the results can be compared. That comparison is powerful: if `FS01` and its twin `FS02` run the same set and only one shows a disk problem, the cause is something specific to that machine, not the workload or the network.

### Creating a set, and reading what was recorded

To look at the data later, open Performance Monitor, choose **View Log Data** in the properties of the Performance Monitor display, add the `.blg` file, and pick the time range you care about. You now see the counters for 3 a.m. last Tuesday as though you had been watching. You can also open several logs in the same display, which lets you lay Tuesday night beside Wednesday night and see what differed. Keep the logs for as long as you might want to compare, but delete old ones on a schedule, because a forgotten log folder is one more way to fill a disk.

### In practice

- Create a user-defined set in `perfmon` under **Data Collector Sets > User Defined > New > Data Collector Set**, choose **Create manually**, add counters and a sample interval of 15 seconds.
- Do the same from the command line and start it. `-c` lists the counters, `-si 15` sets a 15-second interval, `-f bincirc` makes a circular binary log, `-max 250` limits the log to 250 MB and `-o` says where it goes:

```cmd
logman create counter WebServerBaseline -c "\Processor(_Total)\% Processor Time" "\Memory\Available MBytes" "\PhysicalDisk(_Total)\Avg. Disk sec/Read" -si 15 -f bincirc -max 250 -o D:\PerfLogs\WebServerBaseline
logman start WebServerBaseline
logman query WebServerBaseline
logman stop WebServerBaseline
```

- Export a set and import it on another server. For a set that already exists, `logman export -n WebServerBaseline -xml WebServerBaseline.xml` writes the file, and `logman import WebServerBaseline -xml WebServerBaseline.xml` creates it elsewhere.
- Open the result later in Performance Monitor with **View Log Data**, then pick the time range.

### Common mistakes

- Using a sample interval of one second for days, producing huge files and extra load.
- Writing logs to the system drive of a server that is already short on space, with no size limit.
- Running the set as a user whose password expires, so the collection silently stops.
- Starting a collection after the problem has gone, instead of leaving a low-overhead set running all the time.

### Key ideas

- A Data Collector Set records counters, traces, configuration and alerts without anyone watching.
- Choose the account, the output disk, the format, the schedule and the stop conditions deliberately.
- A circular log keeps the most recent data and cannot fill a disk.
- `logman` creates and manages sets from the command line; sets export to XML.

### Key terms

- **Data Collector Set**: a saved set of counters, traces and alerts that can be run on a schedule.
- **Binary log (.blg)**: the default Performance Monitor log file.
- **Circular log (bincirc)**: a log that overwrites the oldest data when it reaches its size limit.
- **logman**: the command line tool that manages Data Collector Sets.
- **Counter alert**: a collector that acts when a counter passes a threshold.

## Lesson 4: Performance baselines

You now have a log from `FS01` showing 60% CPU on Friday mid-morning. Is that a problem? Nobody knows, because nobody knows what the server normally does. If it always runs at 60% on Fridays, the complaint is about something else. If it normally idles at 10%, you have found something. A **baseline** is a record of what normal looks like for a system. Without one, you cannot tell whether 60% CPU is a problem or just a Tuesday. This lesson explains how to capture a good baseline, what to record, how to use rough thresholds without being fooled by them, and why baselines also help you plan ahead.

### Capturing a baseline

Measure when the system is healthy and carrying its typical load. The mistake that ruins most baselines is taking them when nobody is using the system: the figures are low, and then ordinary busy hours look like a problem. A baseline must include the busy periods, such as month-end processing or the backup window, as well as quiet times. Run a Data Collector Set across a normal working week and again at the busiest time, with the same counters you use for troubleshooting: the four core resources, plus a few that reflect the work the server does. For a web server that might be requests per second, for a database server batch requests per second. Counters for the workload tell you whether a busy server is busy because it is doing a lot of work or because something is wrong.

### What to record

Record the **average** and the **peak** for each counter, and note the times of day when they occur. A time matters because behaviour is rarely flat. A disk that sits at 90% busy every night during the backup is normal. The same disk at 90% at 11 a.m. on a working day is not. For peaks, a **percentile** is often more honest than the single highest reading. The 95th percentile is the value below which 95% of samples fall. It ignores the one freak spike but still shows how busy the busy periods really are.

Write the results in a short, plain document: the counter, its normal average and peak, the date, and notes about the load at the time, for example "about 300 users, month-end not included". Store it where the team can find it. A baseline in one person's head disappears when that person leaves.

### Keep it current, and look ahead

A baseline describes the system as it was. After a meaningful change, such as more users, a new version of the application, new hardware or a move to a virtual machine, the old figures stop being a fair comparison, so measure again. Otherwise you will keep comparing today's server with a server that no longer exists. A useful habit is to attach a short note to every baseline saying what the server did at the time and what was changed since the last one.

### Rules of thumb, with care

People like fixed thresholds, and some are useful as a starting point. Sustained CPU above about 80 to 85% together with a growing processor queue suggests CPU pressure. Disk latency, which is `Avg. Disk sec/Read` and `Avg. Disk sec/Write`, above about 20 to 25 milliseconds for an ordinary workload suggests slow storage. Very low available memory together with high `Pages/sec` suggests memory pressure. These are signposts, not verdicts. Database log disks and fast solid-state drives have different expectations, and a number that is alarming on one server is normal on another. Your baseline is the authority for your system, and a threshold from a blog post is not.

A baseline also supports **capacity planning**, which means working out when you will run out of something. If `FS01`'s data disk filled by 2% each month for the last year, you can say it will be full in about eight months and ask for money before it becomes an emergency. Repeated baselines show the trend in CPU, memory, disk and network in the same way. This turns a conversation about money from "I think we need more" into "memory use has grown by about 1 GB a month and we will hit the limit in the autumn", which is a request that a manager can act on and that you can later check was right.

### In practice

- Run a Data Collector Set during a normal working week and again at the busiest period. Open the logs and note the average and the 95th percentile for each counter.
- Summarise a log with PowerShell. `Import-Counter` reads the `.blg` file, `Where-Object` keeps the samples whose `Path` ends with the counter you want, and `Measure-Object` computes the average and maximum of the values in `CookedValue`. Each sample's `Path` starts with the name of the computer that was measured, so the filter uses a wildcard for that part:

```powershell
$data = Import-Counter -Path D:\PerfLogs\WebServerBaseline\*.blg
$data.CounterSamples | Where-Object Path -like '*\processor(_total)\% processor time' | Measure-Object -Property CookedValue -Average -Maximum
```

- Keep the figures in a short document: counter, normal average, normal peak, date, load notes.
- When a complaint comes in, take the same counters for the same duration and compare them with the baseline.

### Common mistakes

- Taking the baseline when nobody is using the system, then treating normal busy hours as a problem.
- Never updating the baseline after a major change.
- Applying a rule of thumb from a blog post as if it applied to every workload.
- Collecting data but never writing down the summary, so nobody reads it again.

### Key ideas

- A baseline is a record of normal, captured under typical and busy load.
- Record averages, peaks and when they happen; a percentile ignores one-off spikes.
- Rebuild it after meaningful changes and store it where the team can find it.
- Rules of thumb are only starting points; your own baseline decides.
- Trends in baselines support capacity planning.

### Key terms

- **Baseline**: a record of normal performance for a system.
- **Peak**: the highest value in a period.
- **Percentile**: the value below which a given share of samples fall, such as the 95th.
- **Capacity planning**: using trends to decide when resources must be added.

## Lesson 5: Spot bottlenecks

Here is the situation with `FS01`: the tools work, the baseline exists, users are complaining. The last skill is to decide what to do. A **bottleneck** is the one resource that limits how fast the whole system can work, much as the narrowest part of a bottle limits how fast you can pour. Making anything else faster changes little: adding RAM to a server whose disk is overloaded will not help. This lesson ties the tools together into a method for finding the bottleneck, fixing it and proving that you fixed it.

### The method

Work in a loop. Measure, find the resource that is limiting, change one thing, measure again, and then look for the next limit. There is always a bottleneck, because some resource is always the busiest, so you stop when performance is good enough for the users, not when every counter is low. Compare against your baseline throughout. If the baseline says `FS01` normally runs its disks at 30% busy and today it is at 95% with long waits, you have a real difference to chase, and you know which counters to chase it with. Changing one thing at a time matters because if you add RAM, move the backup and update a driver all at once, you will not know which one helped, and you cannot repeat the success on the next server.

### What each bottleneck looks like

A **CPU bottleneck** shows as high `% Processor Time` for long stretches, and a `\System\Processor Queue Length` that stays above roughly two per core, meaning threads are waiting for a processor. Resource Monitor or Task Manager shows which process is responsible.

A **memory bottleneck** shows as low `Available MBytes`, high `Pages/sec` or hard faults, and a rising `% Committed Bytes In Use`. If one process grows steadily and never gives memory back, it may have a **memory leak**, which is a program bug where it keeps taking memory it no longer needs. Restarting the service buys time, but the fix belongs to whoever supports the software. Log the memory use of that process over a few days, because a steady upward line is the evidence the vendor will ask for.

A **disk bottleneck** shows as high `Avg. Disk sec/Read` and `Avg. Disk sec/Write`, a long `Current Disk Queue Length` and a low `% Idle Time`. Before ordering faster disks, check what is causing the load: a backup, an antivirus scan or a database job may be running at the wrong time of day.

A **network bottleneck** shows as `Bytes Total/sec` close to the speed of the link, a growing output queue, or many retransmissions, meaning data had to be sent again. Compare the traffic with what the network card can carry. A server on a 1 Gbps link that is steadily moving close to 125 megabytes a second has run out of network.

### Resources affect one another

The counters can mislead you if you read each one alone. A memory shortage forces Windows to move memory pages to and from disk, which is called **paging**, and that produces heavy disk activity. The disk then looks like the bottleneck, but adding memory solves it. So when the disk looks busy, check whether the disk activity is caused by paging, before you buy storage.

Virtual machines add another layer. Inside the VM, counters can look fine while the physical host is overcommitted, meaning it has promised more CPU or memory to its machines than it has. On the host, look at CPU ready time (how long the VM waited for a physical processor), memory ballooning (the host taking memory back from VMs), and the latency of the storage the VMs share. A slow VM with calm counters often means you are looking in the wrong place.

### Prove the result

After a change, measure again with the same counters over the same period of the day and compare the figures before and after. If the numbers improved and users agree, record both in the ticket. If they did not, undo the change and try the next theory. Declaring victory without measuring is how a "fix" turns out to have been a quiet Friday. Keep the before and after figures in the ticket as well. When the same complaint returns in six months, the record tells the next person what was tried, what worked and what the numbers looked like, so they do not start from nothing.

### In practice

- A user says the file server is slow. Run the following for a minute and compare the numbers with the baseline. It reads five counters every five seconds, twelve times:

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

### Key ideas

- The bottleneck is the resource that limits the whole system; fix that one, then measure again.
- Each resource has its own signs: queue length for CPU, available memory and paging for memory, latency for disk, link saturation for network.
- Memory shortage can look like a disk problem, and VM counters can hide host overload.
- Change one thing at a time, compare with the baseline and record the before and after.

### Key terms

- **Bottleneck**: the resource that limits overall system performance.
- **Memory leak**: a program that keeps using more memory and does not release it.
- **Paging**: moving memory pages to and from disk when RAM is short.
- **Processor queue length**: the number of threads waiting for a CPU.
- **Overcommitted**: a host that has promised its virtual machines more resources than it has.
