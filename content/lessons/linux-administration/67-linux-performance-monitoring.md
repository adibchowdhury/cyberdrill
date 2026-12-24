# Module 67: Performance Monitoring

"The server is slow" is the most common ticket a Linux administrator gets, and also the least useful. Before you change anything, you need evidence: which resource is the bottleneck, when it started, and which process is using it. This module covers the standard tools for reading load, CPU, memory, disk and network activity, using `sar` to look at the past, and a method for naming the bottleneck. Examples use the procps, sysstat and iproute2 packages, which are available on every major distribution.

## Lesson 1: Reading load average

Load average is the first number most administrators look at when a server feels slow, because it appears at the top of almost every monitoring tool and answers a simple question: is the machine being asked to do more than it can handle right now? It is also easy to misread, because the number does not mean what most people assume. By the end of this lesson you will know exactly what it counts, how to judge it against the size of the machine, how to read its three values as a trend, and why it only tells you where to look next, never what the fault is.

### Why you need a single number for "how busy"

Imagine a help desk phone rings and a user says that the file server called `fs01` is crawling. You could open a dozen tools, but you first want a quick, honest answer to "is this machine overworked?" The load average is that quick answer. It is calculated by the kernel, the core of the operating system, and costs almost nothing to read, so you can check it on a server that is already struggling without making things worse.

To understand it, you need one idea about how a computer shares its processor. A **process** is a running program, and each process can contain several **threads**, which are separate streams of work. The kernel treats each thread as a **task** it can schedule. A processor core can run only one task at a time. When there are more tasks that want to run than there are cores, the extra tasks wait in a line called the **run queue** until a core is free. A server with a long run queue is one where work is waiting for its turn, and that is exactly what a user experiences as "slow".

### What the load average actually counts

The load average is the average number of tasks that were either running on a core, waiting in the run queue for a core, or stuck in a state called **uninterruptible sleep**. The last part surprises people. A task is in uninterruptible sleep when it has asked for something slow, usually a read or write to a disk or a network share, and cannot do anything else until the answer arrives. The process list shows this state as `D`. The kernel documentation for `/proc/loadavg` describes the figure as the number of jobs in the run queue (state `R`) or waiting for disk I/O (state `D`).

This means a high load average has two very different possible causes. The first is that the processors are genuinely busy with calculations. The second is that many tasks are waiting for a slow disk or a slow network storage server while the processors sit almost idle. Both raise the number in the same way. On `fs01`, a database backup that saturates the disk can push the load up to 10 even though the CPUs are barely working, and nothing in the load average itself will tell you which of the two situations you are in.

The kernel does not report the instantaneous count. It keeps three running averages, which are smoothed so that a single busy second does not cause a jump. They cover the last 1 minute, the last 5 minutes and the last 15 minutes.

### Comparing the load to the number of CPUs

A load of 4.00 is a very different message on different machines, so the number has to be judged against how many tasks the server can run at once. That is the number of **logical CPUs**: the cores the kernel can schedule tasks on. The command `nproc` prints it. If `fs01` has 4 logical CPUs, a load of 4.00 means that on average every CPU had one task to run and no one waited. A load of 1.00 on a single-CPU machine is the same situation: fully used, nobody queuing. A load of 8.00 on `fs01` means that, on average, there were twice as many tasks wanting a CPU as there were CPUs, so half of them waited.

A useful way to say this is to divide the load by the CPU count. A result around 1.0 or below means the machine is keeping up. A result well above 1.0, held for several minutes, means work is queuing. You do not need to panic at 1.2, because a short queue is normal, and servers differ in how much waiting their users tolerate. What matters is the comparison with your own baseline, which is described below.

### Reading the three numbers as a trend

The three values are more useful together than separately. Suppose `uptime` on `fs01` prints `load average: 7.90, 5.20, 2.10`. The 1-minute figure is much higher than the 15-minute figure, so the load is climbing: whatever started happened in the last few minutes. If the output was `1.10, 4.80, 7.60`, the trouble is fading, and a problem report that arrives now is probably describing something that is already over. If all three are high and similar, such as `8.10, 7.90, 8.00`, the machine has been overloaded for at least a quarter of an hour, and the cause is a steady demand, not a brief spike.

This is why you should look at all three before you decide how urgent a ticket is. A single high 1-minute value after someone starts a big file copy is ordinary. Fifteen minutes of high load needs an explanation.

### Where to read it, and what to keep

The same numbers appear in several places. `uptime` prints them at the end of its one-line summary. The first line of `top` shows them. The raw source is the file `/proc/loadavg`, whose first three fields are the 1, 5 and 15-minute values; the other fields describe the tasks currently runnable and the most recently created process. Reading a file in `/proc` is how scripts and monitoring agents collect the number.

Because "high" depends on the machine and its normal work, record a **baseline** while the server is healthy. A baseline is simply a saved set of measurements: the load, the free memory and the disk usage on an ordinary quiet day. When the next ticket arrives, you can compare today's figures with the baseline and see whether they are unusual. Without it, you are guessing whether a load of 3 is a problem or just how this server always looks.

### In practice

- A user reports that `fs01` is slow. Read the load average and the CPU count together:

```bash
uptime
nproc
cat /proc/loadavg
```

- Example output of `uptime` on a server with 2 CPUs: `load average: 3.10, 2.40, 1.20`. The 1-minute load is above the CPU count and higher than the 15-minute value, so tasks are waiting and the load is rising. The next step is to find out whether CPU, memory or disk is the cause, using the tools in the following lessons.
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

### Key ideas

- **Load average** is the average number of tasks that are running or waiting to run on Linux, over the last 1, 5 and 15 minutes. On Linux it also counts tasks in uninterruptible sleep, which are usually waiting for disk or network storage.
- Compare the load to the number of CPUs (`nproc`), not to a fixed number.
- The three numbers show the trend: a 1-minute value above the 15-minute value means load is rising.
- `uptime`, the top line of `top` and `/proc/loadavg` show the same values.
- Load average alone does not say which resource is the problem. It tells you to look further.
- Take a baseline when the server is healthy.

### Key terms

- **Load average**: the average number of runnable and uninterruptible tasks over 1, 5 and 15 minutes.
- **Run queue**: tasks that are ready to run but waiting for a CPU.
- **Baseline**: measurements taken when the system is healthy, used for comparison.
- **Uninterruptible sleep**: a task state (shown as `D`) where a task waits for I/O and cannot be interrupted.

## Lesson 2: CPU and memory

Once the load is high, the next question is which resource is under pressure and which process is responsible. This lesson teaches you to read the CPU and memory figures in `top`, `free`, `vmstat` and `ps`, to tell a busy processor from a processor that is waiting on something else, and to recognise a server that has run out of memory. The running example is a web server called `web01` that users say has become slow since the morning.

### How the CPU divides its time

A processor is always doing one of a few things, and `top` shows what share of time it spent on each. Press `top` on `web01` and the line starting `%Cpu(s)` splits the time into columns. The column `us` is time spent running ordinary programs, which are called **user space** code. The column `sy` is time the kernel spent working for programs, for example handling file reads or network packets. The column `ni` is time spent on low-priority programs that were started with a `nice` value. The column `id` is idle time, when there was nothing to run. The column `wa` is time spent waiting for input and output to finish, and `hi` and `si` are time spent handling hardware and software interrupts. On a virtual machine there is also `st`, the **steal time**.

These columns turn a vague complaint into a diagnosis. If `us` and `sy` add up to nearly 100 and `id` is close to zero, the processors are truly busy, and you look for the program using them. If `wa` is high while `id` is also high, the processors are not the limit: tasks are waiting for storage, which sends you to the disk tools in the next lesson. If `st` is high, the virtual machine wanted to run but the **hypervisor**, the software that hosts virtual machines, gave the processor time to other machines. That is a problem with the host being overcommitted, and nothing inside `web01` can fix it.

### Finding the process that is using the CPU

Knowing that the CPU is busy is half the answer. The other half is which process. In `top`, the process list is shown below the summary and can be sorted while it runs: press `P` to sort by CPU use and `M` to sort by memory use, and `q` to quit. The `%CPU` column shows how much of one CPU each process is using, so on a four-CPU machine a process using 300 percent is keeping three CPUs busy.

`top` is a live display, which is awkward to paste into a ticket. The command `ps aux --sort=-%cpu | head -n 5` prints a one-time list of the top four processes by CPU use, plus the header line. The `--sort=-%cpu` part means sort by CPU, highest first, and `head` limits the output. On `web01` this might show a single `php-fpm` worker using 98 percent of a core. You now have a name to investigate, instead of a general feeling that the server is slow.

### How Linux uses memory, and the number that matters

Memory is where beginners most often misread the evidence. Run `free -h` and you see columns for total, used, free, shared, buff/cache and available. The `free` column is memory that nothing is using at all, and it is often small on a healthy server. The reason is the **page cache**. Linux uses spare memory to keep recently read file contents, so that the next read comes from fast memory and not from a slow disk. This is a good use of memory, and the kernel hands the cache back immediately when a program asks for it.

The column to read is `available`. The `free` manual page describes it as an estimate of how much memory is available for starting new applications without swapping. It counts free memory plus the parts of the cache that can be released. If `web01` shows 200 MB free but 5 GB available, it is perfectly healthy. If `available` is down to a few percent of the total, the machine is short of memory for real.

### Swap and the moment memory runs out

When programs need more memory than is available, the kernel can move less-used pages of memory out to disk, into an area called **swap**. A little swap use is harmless: a program that has not run for days can sit there. The trouble starts when memory is constantly moving in and out of swap, because disk is thousands of times slower than memory, and every program that needs a swapped page has to wait. A server in this state is called **thrashing**, and it is very slow even though the CPUs may look quiet.

`vmstat` shows this directly. The command `vmstat 1 5` prints five reports, one per second. Read these columns: `r` is the number of runnable tasks, `b` is the number blocked waiting for I/O, `si` and `so` are the amounts of memory swapped in from disk and out to disk, and `wa` is again I/O wait. Steady non-zero values in `si` and `so` are the sign of memory pressure. The first line of `vmstat` output is an average since the last boot, so ignore it when you are looking for a current problem; the lines after it are measured over each interval.

If memory runs out completely and swap is also full, the kernel has one last measure. The **OOM killer** (out-of-memory killer) picks a process and ends it so that the system can keep running. It records the event in the kernel log. Because it often ends the biggest program, which on `web01` could be the database or the web server itself, an OOM kill is frequently the real reason behind "the service keeps stopping".

### Reading the evidence together

Put these pieces together as a short routine. Start with `top` or `ps` to see whether the CPU is busy and which process leads. Then check `free -h` for the available figure and the swap line. Then run `vmstat 1 5` and watch `si` and `so`. A busy CPU with plenty of available memory is a CPU problem. Low available memory with steady swapping is a memory problem. An idle CPU with a high `wa` belongs to the disk. Only after you have named the resource should you decide what to change. Restarting the service without finding out why it grew can hide the fault for a day and then return it.

### In practice

- Sort processes by CPU or memory in `top`: press `P` for CPU, `M` for memory, `q` to quit. Without a live view, print the top few:

```bash
ps aux --sort=-%cpu | head -n 5
ps aux --sort=-%mem | head -n 5
```

- Check memory and swap, then sample the system. Look at `available` in the first command and at `si` and `so` in the second:

```bash
free -h
vmstat 1 5
```

- Search the kernel log for OOM kills. A line naming a killed process tells you which program was ended and when:

```bash
journalctl -k | grep -i -E "out of memory|oom"
```

### Common mistakes

- Panicking because `free` is small. Check `available` instead.
- Reading the first line of `vmstat` as current activity.
- Restarting a service to "fix" a memory problem without finding out why it used so much, so the problem returns.

### Key ideas

- `top` splits CPU time into `us`, `sy`, `ni`, `id`, `wa`, `hi`, `si` and `st`. High `wa` points to storage, and high `st` on a virtual machine means the host is overcommitted.
- Sort `top` with `P` (CPU) and `M` (memory), or use `ps aux --sort=-%cpu`.
- Read the `available` column of `free -h`, not `free`, because Linux uses spare memory as a cache.
- Constant `si` and `so` in `vmstat` mean swapping, which makes a server very slow.
- The first `vmstat` line is an average since boot.
- When memory is exhausted the OOM killer ends a process and logs it.

### Key terms

- **Page cache**: memory used to hold recently read files, released when programs need it.
- **Swap**: disk space used as overflow for memory.
- **OOM killer**: the kernel feature that ends a process when memory is exhausted.
- **Steal time**: CPU time a virtual machine wanted but the hypervisor gave to others.

## Lesson 3: Disk and network I/O

Slow disks and busy network links look like a slow server even when the CPU is idle. This lesson shows how to measure both: how to tell that a disk is saturated and which program is using it, why a full filesystem can look like a performance fault, and how to read the per-interface counters that reveal a network problem. The example continues with `web01`, which has one data disk and one network interface.

### Why the disk is often the real limit

A modern processor can execute billions of operations a second, but a request to a disk takes thousands or millions of times longer to answer. When many programs ask the disk for data at the same moment, the requests form a queue, and each program has to wait for its turn. While it waits, it is in the uninterruptible sleep state from Lesson 1, which raises the load average without using any CPU. This is the typical picture of a disk bottleneck: high load, an idle CPU, and users who find everything slow.

The tool for seeing it is `iostat` from the sysstat package. Run `iostat -x 1 5` to print extended statistics for each disk every second, five times. As with `vmstat`, the first report is an average since boot, so look at the later ones.

### Reading the iostat columns

The extended report has many columns, and a few of them carry the story. The columns `r/s` and `w/s` count read and write requests per second, and `rkB/s` and `wkB/s` show the amount of data moved per second. The columns `r_await` and `w_await` give the average time, in milliseconds, that a read or write request spent waiting in the queue and being served. The column `%util` shows the share of time the device was busy. Column names differ a little between sysstat versions, so read the header line of your own output.

Suppose `web01` shows a data disk with `%util` at 99 and `w_await` at 250 milliseconds, while `w/s` is modest. The disk is saturated: it is busy nearly all the time and every request waits a long time. A healthy disk answers in a few milliseconds or less. One caution applies: SSD and NVMe devices can handle many requests at once, so a `%util` near 100 does not always mean they are out of capacity. For these devices, trust the wait times more than the utilisation figure.

### Finding who is causing the disk activity

`iostat` tells you which disk is busy but not which program is using it. For that, use `iotop`, which is a separate package and normally has to be run as root (or by a user whose copy has been granted the `NET_ADMIN` capability). The command `sudo iotop -o` lists only the processes that are actually doing I/O right now, with the amount read and written by each. On `web01` it might show a nightly backup job writing heavily at the same time as the web traffic peak, which is a scheduling problem you can solve by moving the backup.

### Space is a performance problem too

Before blaming speed, check that the disk is not simply full. A filesystem at 100 percent full makes programs fail when they try to write logs, temporary files or databases, and the symptoms often look like a slow or broken application. `df -h` shows the used and free space of each mounted filesystem in readable units.

There is a second way to run out that `df -h` does not show. Every file needs an **inode**, a small record that stores the file's details. A filesystem has a fixed number of them, and a directory with millions of tiny files, such as session files or mail queues, can use them all while plenty of space remains. The command `df -i` shows inode use. If it reads 100 percent, new files cannot be created even though `df -h` shows free space.

### Network traffic and errors

For the network, start with the interface counters. `ip -s link show eth0` prints the packets and bytes sent and received, followed by lines for errors, drops and overruns. The interface name may be `eth0`, `ens3` or `enp0s3` depending on the system; `ip -br link` lists yours. A few errors are normal over a long uptime, but counts that grow steadily point to a faulty cable, a switch port with a mismatched setting or a driver problem. In that case the server itself is not slow, and replacing the application will not help.

The command `ss -s` prints a summary of sockets, showing how many connections exist and in which state. A sudden rise can mean a flood of clients or a program that is not closing its connections. To see throughput over time, `sar -n DEV 1 5` prints the bytes per second received and sent on each interface; compare the figure with the link speed to see whether the link is full.

### In practice

- Watch the disks, then find which process is writing. In `iostat`, look at `%util` and the await columns:

```bash
iostat -x 1 5
sudo iotop -o
```

- Check space and inodes, then network counters and sockets:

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

### Key ideas

- `iostat -x 1` shows extended disk statistics. The first report is an average since boot.
- `r_await`, `w_await` and `%util` show whether a disk is saturated. For SSD and NVMe devices rely on the wait times too.
- `iotop` (needs root) shows which processes cause the disk I/O.
- Check space (`df -h`) and inodes (`df -i`) as well as speed.
- `ip -s link` shows packets, errors and drops, `ss -s` summarises sockets, and `sar -n DEV` shows throughput.
- Growing errors or drops point to a cable, a switch port or a driver, not to a slow server.

### Key terms

- **IOPS**: input and output operations per second.
- **Await**: the average time an I/O request spends waiting and being served.
- **Utilisation (`%util`)**: the share of time a device was busy.
- **Inode**: a filesystem record for a file. Running out stops new files from being created.

## Lesson 4: sar and history

`top` and `vmstat` show the present. When users say "it is slow every afternoon", you need the past, because by the time you log in the problem may be over. `sar` records system activity at regular intervals so you can look back at what the server was doing hours or days ago. This lesson explains how the recording works, how to turn it on, how to read old data and where its limits are, using `web01`, which users say is slow around 15:00 each day.

### The problem of a fault you cannot catch live

Many performance faults are intermittent. A report that runs every afternoon, a backup that starts at 02:00 or a batch of users logging in at 09:00 will each cause a short burst of load. If you check the server at noon, everything looks calm and you can only say "I cannot reproduce it". What you need is a recording of the CPU, memory, disk and network figures taken throughout the day, kept so you can ask later what happened at 15:00.

`sar` (System Activity Reporter) is the standard answer on Linux. It is part of the sysstat package, the same package that provides `iostat` and `mpstat`. It has two parts that are easy to confuse: a **collector** that runs in the background and saves samples, and the `sar` command that reads the saved samples and prints reports.

### How the collector works and how to enable it

The collector wakes at a fixed interval, normally every 10 minutes, reads the kernel's counters and appends a record to a data file. Installing the package is not always enough, because on some distributions the collection is off until you enable it. On Debian and Ubuntu you set `ENABLED="true"` in `/etc/default/sysstat` and enable the service. On RHEL-family systems, a timer unit called `sysstat-collect.timer` runs the collection once the package is installed and its service is enabled. Unit names can differ between versions, so check your distribution's documentation for the exact ones.

Each day's data goes into its own file named for the day of the month, such as `sa17` for the 17th. The files live in `/var/log/sysstat/` on Debian and Ubuntu and in `/var/log/sa/` on RHEL-family systems. Old files are removed after a number of days set by the `HISTORY` option in the sysstat configuration: the upstream default is 7 days, which Debian and Ubuntu keep, while RHEL-family packages are commonly set to 28. Check `HISTORY` in your own configuration file (`/etc/sysconfig/sysstat` on RHEL-family systems, `/etc/sysstat/sysstat` on Debian and Ubuntu) and raise it if you want a longer record. The sysstat documentation advises using the collector's `-D` option if you keep more than 28 days, so older files are not overwritten.

The most important limit follows from this design. `sar` can only show what was recorded. If collection was switched off when the problem happened, there is no data for that time, and enabling it afterwards will not recover it. For this reason, install and enable it on every server before you need it.

### Choosing what to report

Each report is selected by an option. `sar -u` shows CPU time split into user, system, I/O wait and idle, the same split as `top`. `sar -r` shows memory use. `sar -q` shows the run queue length and the load averages. `sar -b` shows the total disk I/O, `sar -d` shows each disk separately and `sar -n DEV` shows traffic on each network interface. With no options, `sar` shows the CPU report.

Two options pick the time. `-s` and `-e` set the start and end time of the period you want, written as `hh:mm:ss`. The option `-f` names a data file, so you can read an earlier day instead of today. To investigate `web01` you would run `sar -u -s 14:30:00 -e 15:30:00` and look for a jump in `%user` or `%iowait` around 15:00. Then you would run `sar -q` for the same window to see whether the run queue grew, and `sar -d` to check whether a disk was busy. Reading several reports for the same minute is what allows you to name the resource.

### Reading history with care

Remember that each sample is an average over its interval. With a 10-minute interval, a spike that lasted 30 seconds is blended with 9 minutes and 30 seconds of calm, so it can look small or vanish from the report. If you suspect short bursts, you can ask the collector for a shorter interval in its configuration, at the price of larger files.

Be careful with time too. `sar` prints the server's local time, which may differ from the time zone of the user who reported the problem, or from the one your monitoring graphs use. A server set to UTC and a user in another country can easily put you an hour or more in the wrong place. Confirm the time zone with `timedatectl` before you draw conclusions.

`sar` is not a replacement for a full monitoring system, which keeps longer history, draws graphs and sends alerts; Module 72 covers that. But `sar` is often the only history present on a server you are asked to fix, which is why it is worth knowing.

### In practice

- Look at today's CPU between 13:00 and 17:00:

```bash
sar -u -s 13:00:00 -e 17:00:00
```

- Look at the load and run queue for the 10th day of the month (the Debian path is shown; on RHEL-family systems use `/var/log/sa/sa10`):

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

### Key ideas

- `sar` is part of the sysstat package. A collector saves samples, normally every 10 minutes, and `sar` reports them.
- Collection must be enabled. Debian and Ubuntu use `/etc/default/sysstat`, and RHEL-family systems use `sysstat-collect.timer`.
- Files are kept for a limited time (7 days by default upstream and on Debian and Ubuntu; RHEL-family packages are commonly set to 28). Change `HISTORY` to keep more.
- Reports: `-u` CPU, `-r` memory, `-q` load, `-b` disk totals, `-d` per-disk, `-n DEV` network.
- `-s` and `-e` choose the time window, `-f` reads a file from another day.
- Data exists only from when collection started.

### Key terms

- **sar**: the tool that reports recorded system activity.
- **sysstat**: the package that provides `sar`, `iostat` and `mpstat`.
- **Collection interval**: how often a sample is saved.

## Lesson 5: Identifying bottlenecks

Every tool so far gives you a number. This lesson turns the numbers into a diagnosis. Good diagnosis follows a method: you work through the resources in a fixed order, collect evidence, match it to a cause, change one thing at a time and write down what you found. By the end you should be able to take a ticket that says "the server is slow" and finish with a short report that names the bottleneck and what to do about it.

### What a bottleneck is

A **bottleneck** is the one resource that limits how fast the whole system can do its work, in the way the narrow neck of a bottle limits how fast water pours out. If `web01` is slow because its disk is saturated, buying a faster processor changes nothing, because the processor was already waiting. Fixing anything other than the bottleneck is wasted effort, and sometimes makes matters worse, so the first job is always to find it. The bottleneck can also move: once you remove the disk limit, the CPU may become the next thing that holds the system back, which is why you measure again after every change.

### The four resources and three questions

The method looks at four resources: CPU, memory, disk and network. For each one you ask three questions. Is it **busy**? That is its **utilisation**, how much of its capacity is in use. Is work **waiting** for it? That is **saturation**, shown by a long run queue, constant swapping or high disk wait times. And is it producing **errors**, such as network drops or disk errors? A resource can be fully busy yet healthy, as long as nothing is waiting for it. Saturation and errors are the stronger signs of trouble than utilisation alone.

### Starting with the symptom, then measuring

Begin with the ticket and ask the questions that narrow it down. When did it start? Does it happen all the time or at certain times? What changed recently: a deployment, a new scheduled job, a software update, more users? A problem that began right after a release points toward the release. A problem at 15:00 every day points toward something scheduled at 15:00, and `sar` can confirm it.

Then take measurements in a sensible order. Run `uptime` for the load, `dmesg -T | tail` for recent kernel messages such as disk errors or OOM kills, `vmstat 1 5` for the run queue and swapping, `iostat -x 1 3` for disks, `free -h` for memory and `df -h` for space. In under a minute you have a picture of every resource. Then use `top` or `ps` to find the process involved, and `sar` to cover the hours before you logged in. Run each tool for several seconds rather than once, and run it while the slowness is happening, because a sample taken in a quiet moment shows a healthy server and misleads you.

### Matching the evidence to a cause

The evidence usually falls into one of four patterns.

| Evidence | Likely bottleneck |
| --- | --- |
| High load, high `us` and `sy`, long run queue | CPU |
| Low `available` memory, heavy `si` and `so` | Memory |
| High `wa`, high disk await, high load with an idle CPU | Disk |
| Drops, errors or a saturated link | Network |

Do not stop at the first odd thing you see. A process using lots of CPU might be the effect of a slow disk and not the cause, for example when many tasks are all retrying failed writes. Ask whether the evidence from the other resources agrees. A conclusion supported by two or three independent numbers is much stronger than one. As a worked case, suppose `web01` shows a load of 9 on 4 CPUs, `wa` at 60 percent and `%util` at 99 on the data disk, while `available` memory is healthy and `si` and `so` are zero. Three separate numbers agree that the disk is the limit, and the memory and network checks rule out the other suspects.

### Changing one thing and measuring again

When you have a likely cause, make one change and measure again with the same tools. If you moved the backup to 03:00, check that the 15:00 disk wait has gone. If you raised a memory limit, check that `si` and `so` are now near zero. The fix is confirmed only when the numbers improve. If you change three things at once, you cannot know which helped, and you may leave in place two changes that did nothing or caused new problems. Do not add hardware without evidence that the resource is the limit: a larger server that is still waiting on the same slow disk will be slow in the same way.

### Writing it down

The last step is the report. A short findings note is the real deliverable of a performance investigation, because the next administrator, or you in six months, will need it. Record the time of the problem, the evidence with the numbers from each tool, the bottleneck you concluded, the fix you propose and its risk, and the numbers after the fix. Facts and numbers, not impressions, are what let someone else check your work. Keep the note short enough that a colleague will actually read it, and write it as you go, because details such as the exact time of a spike are easy to forget by the end of the day.

### In practice

- A quick first-minute check on a slow server:

```bash
uptime
dmesg -T | tail -n 20
vmstat 1 5
iostat -x 1 3
free -h
df -h
```

- Find the top process and look at it more closely. Replace `1234` with the process ID. The first command shows which program the process runs, and the second lists the files and sockets it has open:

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

### Key ideas

- A bottleneck is the resource that limits overall performance. Fixing anything else will not help.
- For each of CPU, memory, disk and network, ask whether it is busy, whether work is waiting and whether there are errors.
- Start with the symptom, the time and what changed, then measure with `uptime`, `vmstat`, `iostat`, `free` and `df`, then find the process.
- Match the evidence to the cause, and confirm it with more than one number.
- Change one thing at a time and measure again.
- Write down what you measured, what you concluded and what you recommend.

### Key terms

- **Bottleneck**: the resource that limits overall performance.
- **Saturation**: work waiting because a resource is fully used.
- **Utilisation**: how busy a resource is.
- **Run queue**: tasks that are ready to run but waiting for a CPU.
