# Module 71: Memory Management and the OOM Killer

At 03:12 a Java service vanishes and the journal says "killed". This module explains why Linux kills processes, and how to tell a real shortage from a limit set too low. You learn what the memory numbers mean, how overcommit and `oom_score_adj` choose a victim, how cgroup v2 limits and `systemd-oomd` apply, when huge pages help, and how swap and leak diagnosis fit together. Commands run on current Ubuntu and RHEL-family systems; most reading needs no special rights, but changing settings needs root.

One example runs through the module. A server named `app01` has 8 GiB of RAM and runs a Java service called `vendor-app` under systemd, alongside a small database. Over five lessons you will work out why `vendor-app` was killed and what to change.

## Lesson 1: Page cache, anonymous memory and MemAvailable

The monitoring dashboard for `app01` shows 90 percent of memory used, and a colleague asks you to restart the server before it runs out. Before touching anything, you need to know whether that number means trouble. On Linux it usually does not. The kernel treats spare RAM as a resource to use, and it hands that memory back the moment a program asks for it. This lesson teaches you to separate memory that can be reclaimed from memory that cannot, so you can read the numbers correctly and name the one that signals a real shortage.

### Two kinds of memory use

Almost every page of RAM in use falls into one of two groups. **Anonymous memory** belongs to programs: the heap where a program stores its data, the stack, and any other pages with no file behind them. If `vendor-app` builds a list of a million customers in memory, that list lives in anonymous memory. The kernel cannot simply throw it away, because the only copy is in RAM. It can only be freed when the program releases it, or written to swap, which is disk space set aside to hold such pages (lesson 5).

The other group is the **page cache**. When a program reads a file, the kernel keeps a copy of the file's contents in RAM, so the next read does not have to wait for the disk. Writes go to the cache first and are written to disk shortly afterwards. A cache page whose contents already match the disk is called clean, and the kernel can discard it instantly, because it can read it again from the disk if it is needed. A page that was changed but not yet written is **dirty**, and must be written back before it can be reused.

So on a machine that has been running for a week, the page cache has grown to fill almost all the RAM the programs are not using. That is the right behaviour: unused RAM earns nothing, while cached files make every later read faster. A reading of 90 percent "used" is often mostly clean cache that is available at any moment.

### The numbers that mislead and the number that helps

The kernel reports memory in `/proc/meminfo`, and tools such as `free` read it. Several lines matter. `MemTotal` is the RAM the system can use. `MemFree` is memory that is completely unused, holding nothing at all. It is a poor health signal precisely because Linux deliberately keeps it low by filling spare RAM with cache. `Cached` and `Buffers` show file data and filesystem metadata kept in RAM. `Dirty` is cache waiting to be written. `Slab` holds the kernel's own objects, such as directory entries and inodes (the records describing files); part of it is reclaimable. `Shmem` is shared memory, including files in `tmpfs`, the RAM-backed filesystem mounted at `/dev/shm`. These files count as cache in some tools but cannot be dropped like ordinary cache, because their only copy is in RAM.

The line to rely on is `MemAvailable`. It is the kernel's estimate of how much memory could be given to new programs without swapping, counting free memory plus the cache and slab that can be reclaimed. On `app01`, `MemFree` might read 200 MiB while `MemAvailable` reads 3 GiB. The server is fine: the difference is cache that will be released on demand. If `MemAvailable` itself approaches zero, and swap is being used heavily at the same time, you have a real shortage.

{{visual:memory-cache-oom}}

Follow the diagram from left to right. Programs take anonymous memory first, the cache fills what remains, and when a program needs more, the kernel reclaims clean cache first. Only when no cache is left to drop, and swap cannot take more, does the system reach the out-of-memory step that lesson 2 describes.

### Measuring one process fairly

You also need per-process figures. Each process has a file `/proc/<pid>/status` with several lines. `VmRSS` is the **resident set size**: the pages of that process currently in RAM. The kernel splits it into `RssAnon` (anonymous pages), `RssFile` (pages of files, such as program code and libraries) and `RssShmem` (shared memory). Resident size has a trap. A shared library used by fifty processes is counted in full in each of their `VmRSS` values, so adding up the figures overstates the real total. The **proportional set size** (PSS) fixes this by dividing each shared page among the processes that share it. The file `/proc/<pid>/smaps_rollup` reports it as `Pss`. When you want to know what one process really costs, read its PSS and `RssAnon`.

### Reading pressure over time

A single reading is a snapshot, and the question you care about is whether the system is short of memory now. Two signals answer that better than any size. The first is swap activity, shown by the `si` and `so` columns of `vmstat` (pages read in from swap and written out to it): steady non-zero values while `MemAvailable` is low mean programs are waiting for memory. The second, available on current kernels, is **pressure stall information** (PSI) in `/proc/pressure/memory`, which reports the share of time tasks spent stalled waiting for memory. Lesson 5 shows how to read it.

### In practice

On `app01`, look at the summary and the source figures:

```bash
free -h
grep -E 'MemTotal|MemFree|MemAvailable|Buffers|^Cached|SwapTotal|SwapFree|Dirty|Shmem' /proc/meminfo
```

In `free`, read the `available` column and ignore `free`. Typical output has a small `free` and a much larger `available`, which tells you the machine is healthy. To see which processes hold the most resident memory, and then split one of them into anonymous and file-backed parts:

```bash
ps -eo pid,comm,rss --sort=-rss | head
grep -E 'VmRSS|RssAnon|RssFile|RssShmem' /proc/$PID/status
grep -E '^Pss:' /proc/$PID/smaps_rollup
```

The `ps` option `--sort=-rss` sorts by resident size, largest first, and `$PID` stands for the number you found. If the `Java` process holds 5 GiB of `RssAnon`, that is genuine program data, not cache. Then watch the trend, because one reading proves little:

```bash
vmstat 1 5
```

This prints a line every second for five seconds. If `si` and `so` stay at 0, nothing is being swapped, whatever `used` says.

### Common mistakes

- Reading `free` as the number to alert on. Alert on `MemAvailable` and on swap activity.
- Running `echo 3 > /proc/sys/vm/drop_caches` to "free memory". It only throws away cache the system would have used again, and makes the next reads slower. It is a testing tool, not a fix.
- Adding up `VmRSS` of all processes. Shared pages are counted several times.
- Forgetting that `/dev/shm` and `tmpfs` files use RAM.

### Key ideas

- Anonymous memory belongs to programs and cannot be dropped. Page cache holds file data, and clean cache can be dropped instantly.
- Linux fills spare RAM with cache on purpose, so low `MemFree` is normal.
- `MemAvailable` is the main number: memory that could be given to programs without swapping.
- Per-process `VmRSS` counts shared pages in full; PSS shares them fairly.
- Real pressure shows as low `MemAvailable` together with swap activity or memory stalls.

### Key terms

- **Anonymous memory**: memory not backed by a file.
- **Page cache**: RAM used to cache file data.
- **Dirty page**: cached data changed in memory but not yet written to disk.
- **MemAvailable**: kernel estimate of memory available without swapping.
- **RSS (resident set size)**: the part of a process currently in RAM.
- **PSS (proportional set size)**: RSS with shared pages divided among the processes that share them.

## Lesson 2: Overcommit, oom_score_adj and reading an OOM kill

The next morning you find in the logs that `vendor-app` was killed at 03:12, although `app01` had 8 GiB of RAM and the application was configured to use about 5. Something consumed memory, the kernel ran out of options and chose a victim. When RAM and swap are both exhausted and nothing more can be reclaimed, the kernel has to free memory by ending a process. That is the **OOM killer**, where OOM means "out of memory". It is a last resort, and its log tells you exactly what happened if you know how to read it. This lesson explains why programs can be promised memory that does not exist, how the kernel picks a victim, and how to read the report it leaves.

### Why programs are promised more memory than exists

When a program asks for memory, the kernel does not hand over real RAM at once. It hands over a promise of **virtual memory**, an address range the program may use. Real pages are attached only when the program first writes to them. Most programs ask for far more than they ever touch (a Java service may reserve a large heap and fill it slowly), so promising more than the machine has is usually safe. This is **overcommit**.

The setting `vm.overcommit_memory` controls how generous the kernel is. With `0`, the default, it uses a heuristic and refuses only requests that are obviously larger than anything it could supply. With `1` it always agrees. With `2` it is strict: the total promised is capped by `CommitLimit`, which is swap plus a share of RAM (not counting RAM reserved for huge pages) set by `vm.overcommit_ratio` (or an exact figure in `vm.overcommit_kbytes`).

The catch is when the failure arrives. With overcommit, a request does not fail when the program asks. It fails later, when programs start writing to memory the machine cannot actually supply. The program that happens to touch the next page has no way to be told "no", so the kernel must free memory by force. That moment is the OOM kill.

### How the kernel chooses a victim

The kernel gives every process an **OOM score**, shown in `/proc/<pid>/oom_score`. The score is based mainly on how much memory the process uses, so the biggest consumer scores highest, and the process with the highest score is killed first. The idea is that ending one large process frees the most memory with the fewest casualties.

An administrator can shift the ranking with `oom_score_adj`, a number from -1000 to 1000 in `/proc/<pid>/oom_score_adj`. Positive values make a process more likely to be killed. Negative values protect it, and -1000 exempts it completely. A sensible use is to give a small but vital process, such as the SSH daemon, a negative value so that you can still log in during a memory crisis. For a service started by systemd, set `OOMScoreAdjust=` in the unit file, so the value survives restarts.

### Two kinds of OOM event

There are two situations, and telling them apart is the most important step in diagnosis. A **global** OOM kill means the whole machine ran out of memory. A **cgroup** OOM kill means that a service, or container, reached its own memory limit while the machine itself still had room. Limits like this are covered in lesson 3. Because they look similar in the journal, people often assume the first when the second is true, and then add RAM that never needed adding.

### Reading the report

The kernel writes the report to its log. The key line looks like `Out of memory: Killed process 2141 (java) total-vm:... anon-rss:5242880kB`, naming the victim and how much anonymous memory it held. Before that line is a block that lists every process with its memory use, and a line giving the **constraint**. `CONSTRAINT_NONE` means a global kill. `CONSTRAINT_MEMCG` means a cgroup limit, and the line names the cgroup, such as `vendor-app.service`.

Read the report by answering three questions. Who was killed? How big was it? And was the limit the machine or a cgroup? Then look at the process table to see who was big at the time. This matters because the fix differs: if the table shows the Java process alone at 5 GiB, look at that program; if it shows ten workers of 600 MiB each, look at how many were started and why. The victim is the biggest process, which is not always the one that grew. A small database that doubled in size at 03:10 may have pushed a stable Java service over the edge.

### In practice

On `app01`, find the kill and read the constraint:

```bash
journalctl -k | grep -i -E 'out of memory|oom-kill|killed process'
dmesg -T | grep -i oom
```

`journalctl -k` shows kernel messages from the journal; `dmesg -T` reads the kernel ring buffer with readable times. Look for `oom-kill:constraint=CONSTRAINT_MEMCG` or `CONSTRAINT_NONE` in the output. Then inspect the process you want to understand, and protect a vital one:

```bash
cat /proc/$PID/oom_score /proc/$PID/oom_score_adj
echo -500 | sudo tee /proc/$PID/oom_score_adj
```

The change affects the running process only. For a service, put it in the unit file with a drop-in created by `sudo systemctl edit sshd` that contains `[Service]` and `OOMScoreAdjust=-500`. Finally, check the overcommit settings and how much has been promised:

```bash
sysctl vm.overcommit_memory vm.overcommit_ratio
grep -E 'CommitLimit|Committed_AS' /proc/meminfo
```

`Committed_AS` is the total promised to programs. It can be larger than `MemTotal` in the default mode, and that alone is not a fault.

### Common mistakes

- Setting `oom_score_adj=-1000` on a leaking service. The kernel then kills something else, perhaps SSH or the database, which is worse.
- Concluding "the system ran out of memory" without checking whether the constraint was a cgroup limit.
- Turning off overcommit (`2`) without sizing swap and the ratio; programs that fork large processes then fail to start.
- Looking only at the victim. The victim is the biggest process, not necessarily the cause; the table shows who grew.

### Key ideas

- Overcommit lets programs be promised more virtual memory than exists, because most is never touched. Failure comes later, as an OOM kill.
- `vm.overcommit_memory` 0 is heuristic, 1 always allows, 2 is strict and bounded by `CommitLimit`.
- The kernel kills the process with the highest `oom_score`, which mostly follows memory size; `oom_score_adj` shifts it.
- A global kill and a cgroup kill have different causes. The constraint in the report tells you which.
- Read the report for the victim, its size and the process table.

### Key terms

- **OOM killer**: kernel mechanism that ends a process when memory cannot be reclaimed.
- **Overcommit**: allowing allocations larger than available memory.
- **oom_score**: the kernel's ranking of how attractive a process is to kill.
- **oom_score_adj**: a user setting that raises or lowers that ranking.
- **CommitLimit**: the total virtual memory the system will promise in strict mode.

## Lesson 3: cgroup v2 memory limits and systemd-oomd

The report for `vendor-app` says `CONSTRAINT_MEMCG`, and `free -h` shows several free gigabytes. The machine did not run out of memory; the service ran out of the memory it was allowed. Services on a modern system run in **control groups**, or cgroups, a kernel feature that groups processes and caps resources such as memory. A cap is a common reason a service dies while the machine has plenty of RAM. This lesson explains how the limits work, how to read what a service used, and how to decide between raising the limit and fixing the program.

### What a cgroup is

A cgroup is a set of processes that the kernel accounts for together. systemd places each service in its own cgroup, and cgroup v2, the unified hierarchy used by current distributions, shows them as directories under `/sys/fs/cgroup/`. The cgroup for `vendor-app` is at `/sys/fs/cgroup/system.slice/vendor-app.service`. Inside, plain files hold its settings and counters. You can read and write them with ordinary commands, although for settings you normally use systemd's properties, which survive reboots. Writing straight into a file such as `memory.max` takes effect at once but is lost when the service restarts, which is useful for a quick test and wrong for a permanent change. Each cgroup also has its parent, so a limit on a slice such as `system.slice` caps all the services inside it together, and the tightest limit in the chain is the one that applies.

### The memory limits

systemd exposes four limits that matter. `MemoryMax=` is the hard limit. If the cgroup goes over it and the kernel cannot reclaim enough (by dropping cache, or by swapping), the kernel's OOM killer ends a process inside the cgroup. `MemoryHigh=` is a soft limit. Above it the kernel does not kill anything but throttles the cgroup and reclaims memory from it aggressively, so the service slows down instead of dying. That makes it a gentler guardrail, and a useful early warning, because slowness appears before the kill. `MemoryLow=` and `MemoryMin=` work in the other direction: they protect memory the service should be allowed to keep when the machine is short. `MemorySwapMax=` caps how much swap the group may use.

The page cache of the service's own files also counts toward its memory. The kernel reclaims that cache before it kills anything, so cache alone does not cause a kill, but it does mean that `memory.current` can look high.

### Reading the evidence

The cgroup keeps counters that tell the story. `memory.current` is the usage now, `memory.peak` is the highest it has been, and `memory.max` is the limit. The file `memory.events` counts what happened: `high` (how often the soft limit was hit), `max` (how often the hard limit was reached) and `oom_kill` (processes killed). If `memory.events` shows `oom_kill 1` and `memory.peak` is close to `memory.max`, the limit killed the service. The tool `systemd-cgtop -m` shows memory per cgroup live, like `top` for services.

### A second line of defence: systemd-oomd

The kernel OOM killer acts late, when the machine is already starving and may have been crawling for minutes. **systemd-oomd** is a userspace daemon that acts earlier. It watches pressure stall information (PSI), the kernel's measure of how long tasks wait for memory, and swap use. When a cgroup's pressure stays above a limit for a set time, it kills the whole cgroup, cleanly, before the system becomes unusable. It only acts on units that opt in with `ManagedOOMMemoryPressure=kill`, and some distributions enable it for user sessions by default. A kill by `systemd-oomd` is logged by that daemon, not in the kernel's OOM report, which is why you check both places.

### Java and limits

`vendor-app` is a Java program, and that matters here. The JVM (Java's runtime) sizes its **heap**, the area for objects, from the limit it is given, and a flag such as `-Xmx` can set it. But the JVM also uses memory outside the heap: metaspace (class data), thread stacks, buffers and the runtime itself. If you set the heap close to `MemoryMax`, there is no room for those, and the cgroup kills the process although the heap was never full. As a starting point, set the heap at about 70 to 75 percent of the limit and then measure. For `vendor-app` with a 4 GiB limit that means a heap of roughly 3 GiB, leaving about 1 GiB for everything else. If `memory.peak` still reaches the limit after a normal day, look at the non-heap parts before raising anything: the JVM can report them with its native memory tracking option, and a service that opens many threads can use hundreds of megabytes on stacks alone. Decide with the figures, and write the reason for the limit in the unit file as a comment, so the next administrator does not have to rediscover it.

### In practice

Check the limits and usage for `vendor-app` on `app01`:

```bash
systemctl show vendor-app -p MemoryMax -p MemoryHigh -p MemoryCurrent
systemd-cgtop -m
CG=/sys/fs/cgroup/system.slice/vendor-app.service
cat $CG/memory.current $CG/memory.peak $CG/memory.max
cat $CG/memory.events
```

`systemctl show -p` prints only the named properties. Suppose it shows `MemoryMax=4294967296` (4 GiB) and `memory.peak` just under that, with `oom_kill 1`. The limit killed it. Confirm how the unit ended:

```bash
systemctl status vendor-app
journalctl -u vendor-app -n 50
```

A line such as `Failed with result 'oom-kill'` confirms it. Kills by the daemon appear in `journalctl -u systemd-oomd`. Now choose the fix. If the application genuinely needs more memory, raise the limit with `sudo systemctl edit vendor-app`, adding `[Service]` and `MemoryMax=6G`, then run `sudo systemctl restart vendor-app`. If its heap setting ignores the limit, lower `-Xmx` instead. Either way, measure afterwards, using `memory.peak` over a normal working day.

### Common mistakes

- Raising `MemoryMax` without finding out whether the program leaks. The limit is then just hit later.
- Setting the Java heap equal to the limit.
- Using `MemoryMax` where `MemoryHigh` would slow a service gracefully.
- Forgetting that page cache of the service's files counts toward its cgroup memory, though it is reclaimed before an OOM.

### Key ideas

- systemd puts each service in a cgroup, and cgroup v2 limits can cap its memory.
- `MemoryMax` is a hard limit that leads to an OOM kill; `MemoryHigh` throttles instead of killing.
- `memory.current`, `memory.peak`, `memory.max` and `memory.events` show whether a limit was reached.
- `systemd-oomd` kills whole cgroups early, based on memory pressure, for units that opt in.
- Leave room beyond the Java heap for non-heap memory.

### Key terms

- **cgroup**: kernel feature that groups processes and limits their resources.
- **MemoryMax**: hard memory limit for a cgroup.
- **MemoryHigh**: soft limit that throttles instead of killing.
- **systemd-oomd**: userspace out-of-memory daemon based on pressure data.
- **PSI (pressure stall information)**: kernel data showing time tasks spend stalled waiting for a resource.

## Lesson 4: Huge pages and transparent huge pages

The vendor of the database on `app01` sends a tuning guide that says: "disable transparent huge pages" and "reserve 2 GiB of huge pages". Both lines use the same words and mean opposite kinds of thing. To follow the advice safely you need to know what a page is, why bigger ones can help, and why one kind is a reservation you make and the other is an automatic behaviour you may need to switch off. This lesson explains both, so you can check what a system is doing and change it with a baseline and a reason.

### Pages and the translation cache

The kernel manages memory in fixed-size blocks called **pages**, normally 4 KiB. Every program sees **virtual addresses**, and the CPU translates each to a real location in RAM using tables the kernel maintains. To avoid consulting the tables on every access, the CPU keeps a small cache of recent translations called the **TLB** (translation lookaside buffer). A program that uses 8 GiB of memory in 4 KiB pages needs over two million translations, far more than the TLB can hold, so the CPU keeps going back to the tables and runs more slowly.

A **huge page** is a larger page, commonly 2 MiB on x86-64 systems (and 1 GiB on some). One TLB entry then covers 512 times as much memory, and the translation cache stops overflowing. Programs with large, steady memory use, such as databases and virtual machine hosts, can gain measurable speed. A small program gains nothing.

### Explicit huge pages

The first kind is **explicit huge pages**, also called **HugeTLB** pages. You, as administrator, reserve a number of them in advance with `vm.nr_hugepages`. They are taken out of ordinary memory immediately, whether or not anything uses them. They are never swapped out, and only programs that deliberately ask for them get them. The database must be configured to use them, which its documentation explains. The risk is waste: 1024 reserved pages are 2 GiB removed from the pool the rest of the system can use, and if the database does not claim them they sit idle. Reserving also becomes harder the longer a machine has been up, because the kernel needs contiguous 2 MiB blocks of free memory and fragmentation removes them, which is why the reservation is best made at boot. Sizing is simple arithmetic: if the database wants a 2 GiB shared buffer and each page is 2 MiB, you need at least 1024 pages, and a few more for safety. On `app01`, with 8 GiB of RAM in total, a 2 GiB reservation is a quarter of the machine, so confirm the benefit before you take it.

### Transparent huge pages

The second kind, **transparent huge pages** (THP), needs no reservation. The kernel tries to use huge pages automatically for programs that have large, contiguous regions of memory, and the programs need no changes. The setting `/sys/kernel/mm/transparent_hugepage/enabled` has three values. `always` uses them wherever possible. `madvise` uses them only in regions where a program asks. `never` turns them off.

The cost is unpredictable delay. To build a 2 MiB page, the kernel needs 2 MiB of contiguous free memory, and on a machine that has been running for a while memory is fragmented. The kernel may stop and move other pages around to create the space (**compaction**), or later split a huge page back into small ones. These pauses cause latency spikes. For this reason several databases and caches recommend `madvise` or `never`, and the right answer depends on the product, so follow the vendor's guidance for yours and verify it with a measurement.

### Changing without guessing

Treat any change as an experiment. Record a baseline first: the latency or throughput that matters to users, measured under a typical load. Change one setting, repeat the measurement and compare. Without a baseline nobody can tell whether the change helped, and people turn THP off everywhere because of one article. A change made with evidence and the vendor's advice agreeing is a good change. Useful baselines include query latency at the 99th percentile for a database, since THP problems show up as rare slow requests and not in the average, and the kernel's own counters in `/proc/vmstat`, which show how often compaction and huge page allocation happened. Repeat the measurement after a restart as well, because a freshly started machine has plenty of contiguous memory and hides the problem that appears after weeks of uptime.

### In practice

Inspect the current state on `app01`:

```bash
cat /sys/kernel/mm/transparent_hugepage/enabled
grep -i huge /proc/meminfo
grep -E 'thp_fault_alloc|thp_collapse_alloc' /proc/vmstat
```

The first command prints the choices with the active one in square brackets, such as `always [madvise] never`. The `grep` shows `HugePages_Total`, `HugePages_Free` and `Hugepagesize`, and `AnonHugePages`, the memory currently using THP. The `/proc/vmstat` counters show how often THP allocation happened. To reserve 1024 huge pages (2 GiB at 2 MiB each) until reboot, and then keep the setting across reboots:

```bash
sudo sysctl -w vm.nr_hugepages=1024
echo 'vm.nr_hugepages = 1024' | sudo tee /etc/sysctl.d/90-hugepages.conf
```

Reservation can fall short on a fragmented machine, so read `HugePages_Total` afterwards and make sure it equals what you asked for; it is more reliable to reserve at boot. Change THP until the next reboot with:

```bash
echo madvise | sudo tee /sys/kernel/mm/transparent_hugepage/enabled
```

To make that permanent, use a systemd unit, a `tuned` profile, or the kernel boot parameter `transparent_hugepage=madvise`. After the database starts, compare `HugePages_Free` with `HugePages_Total`: if the free count is the same as the total, the program is not using the reservation and you should return the memory.

### Common mistakes

- Reserving huge pages for a program that is not configured to use them, which shrinks usable RAM.
- Disabling THP everywhere because of one article. Change it when a measured problem and the vendor's advice agree.
- Making changes without a baseline, so nobody can tell whether latency improved.
- Reserving so many pages that the system cannot start services and falls into OOM.

### Key ideas

- Pages are normally 4 KiB. Huge pages (commonly 2 MiB) let one TLB entry cover far more memory.
- Explicit huge pages are reserved by the administrator, stay in RAM and are used only by programs that request them.
- Transparent huge pages are created automatically, and can cause latency spikes through compaction.
- THP has three settings: `always`, `madvise` and `never`. Follow the vendor's advice and measure.
- Reserved pages are taken from RAM even when unused.

### Key terms

- **Page**: the unit in which the kernel manages memory, normally 4 KiB.
- **Huge page**: a larger page, commonly 2 MiB or 1 GiB.
- **TLB**: CPU cache of virtual-to-physical address translations.
- **THP**: transparent huge pages, created automatically by the kernel.
- **HugeTLB**: the mechanism for reserved, explicit huge pages.
- **Compaction**: moving pages to create a contiguous block of free memory.

## Lesson 5: Swap, zswap and diagnosing memory leaks

Back to `vendor-app`. After you raised its limit to 6 GiB, it ran for two days and was killed again. Raising a limit only helps if the program needs the memory. If it keeps growing, you have a leak, and a bigger limit just delays the failure. This lesson covers the tools around that question: what swap is for and when its use is a problem, how compressed swap works, and how to tell a leak from a cache that is warming up. By the end you will be able to collect the evidence a vendor will ask for.

### What swap does

**Swap** is disk space (a partition or a file) where the kernel can store anonymous pages that are not currently in use. This frees RAM for something more useful, usually file cache. Swap is not a substitute for RAM. A page that is swapped out must be read back from the disk before the program can use it again, and a disk is thousands of times slower than memory. File-backed cache does not need swap at all, since the kernel can drop it and read the file again.

Used well, swap is helpful: a program that touched some data once at startup and never again has its cold pages moved to disk, and the RAM they occupied serves active data. So a swap that is "used" can be perfectly healthy. What matters is whether pages are moving in and out now.

### Swappiness

The setting `vm.swappiness` expresses how much the kernel prefers swapping anonymous pages over dropping page cache when it needs memory. The range on current kernels is 0 to 200, with a default of 60. It is a tendency, not a switch: setting it to 0 does not stop swapping, it only makes the kernel reluctant, and the kernel will still swap in a real shortage. A very high value suits a system where cache is more valuable than idle program memory. Most servers keep the default unless a vendor says otherwise. Database vendors often recommend a low value such as 1 or 10 so that the database's own buffers stay in RAM, which is another reason to read the vendor's guide before changing it.

### Thrashing and pressure

When the working set of the running programs is larger than RAM, the kernel moves pages out, then needs them straight back, and the machine spends its time paging instead of working. This is **thrashing**, and its sign is high and continuous `si` and `so` figures in `vmstat` while the applications are slow. The pressure file `/proc/pressure/memory` shows the same from the kernel's view. Its `some` line gives the share of time at least one task was stalled waiting for memory, and `full` gives the share when all tasks were stalled. A rising `full` figure means the system is struggling and a kill is near.

### Compressed swap

Writing to a disk is slow, so two features reduce the cost. **zswap** is a compressed cache in RAM placed in front of the swap device. A page headed for swap is compressed and kept in memory if it fits, and only written to disk when the cache is full, which saves many disk writes. **zram** goes further: it creates a swap device that is itself compressed RAM, with no disk involved, which suits small machines. Both trade a little CPU for much less disk traffic.

### Telling a leak from growth

A **memory leak** is memory a program allocates and never releases, so its usage rises steadily and does not fall when the load falls. Many things look like leaks and are not. A cache that is warming up grows quickly for the first hours and then levels off. A program under heavy load grows and then shrinks when the load falls. The test is the shape over a long time under a steady load: a plateau is growth, a line that keeps climbing and never comes down is a leak. The resident figure also needs splitting: growth in `RssAnon` is program data, while growth in `RssFile` is cache and is not a leak.

Collect evidence before you talk to the vendor: a log of the process's memory sampled every minute for hours, and the memory events from lesson 3. Then find the cause with the tool that suits the program: a heap dump for a Java program, or a leak checker for native code.

### In practice

Check swap, who uses it and what the pressure is, on `app01`:

```bash
swapon --show
grep -E 'VmSwap' /proc/*/status 2>/dev/null | sort -k2 -n -r | head
sysctl vm.swappiness
vmstat 1 10
cat /proc/pressure/memory
```

`swapon --show` lists the swap devices with their size and use. The `grep` finds each process's swapped memory and the `sort` puts the largest first. In `vmstat`, watch `si` and `so`. To sample one process over time and make a file you can graph, run this in a terminal or under `tmux`, and stop it with Ctrl+C later:

```bash
while true; do echo "$(date +%T),$(awk '/VmRSS/{print $2}' /proc/$PID/status)"; sleep 60; done >> /tmp/rss.csv
```

If the value climbs steadily for hours under constant load, it is a leak, so find the cause. For a Java program, take a heap dump and open it in a tool such as Eclipse MAT:

```bash
jcmd $PID GC.heap_dump /tmp/heap.hprof
```

For native code, run it in a test environment under `valgrind --leak-check=full`. While the vendor works on a fix, reduce the harm: schedule a restart in a quiet window, set `MemoryHigh` and `MemoryMax` as in lesson 3, and record in the ticket that this is a workaround. A heap dump contains the program's data, including any passwords and customer records that were in memory, so store it securely and delete it when it is no longer needed.

### Common mistakes

- Setting `swappiness=0` and assuming the system will never swap. It only reduces the preference.
- Reading used swap as a problem without checking swap in and out rates.
- Declaring a leak after one hour of growth that is just a warming cache.
- Disabling swap on a machine with no spare RAM, which makes an OOM kill more likely.
- Heap dumps contain application data and secrets. Handle and delete them accordingly.

### Key ideas

- Swap holds cold anonymous pages on disk. Used swap is harmless; swap activity under load is the problem.
- `vm.swappiness` is a preference, not a switch.
- Thrashing is constant paging; `vmstat` and `/proc/pressure/memory` show it.
- zswap and zram compress swapped pages to reduce disk writes.
- A leak keeps climbing under steady load and does not come down; a warming cache levels off.
- Collect a time series and split anonymous from file growth before blaming a program.

### Key terms

- **Swap**: disk space used to hold anonymous memory pages.
- **Swappiness**: setting that biases the kernel toward swapping.
- **Thrashing**: constant paging in and out so that useful work slows to a crawl.
- **zswap**: compressed in-RAM cache for pages on their way to swap.
- **zram**: a compressed swap device held in RAM.
- **Memory leak**: memory allocated and never released.
