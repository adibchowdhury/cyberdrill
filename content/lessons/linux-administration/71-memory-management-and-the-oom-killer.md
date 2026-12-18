# Module 71: Memory Management and the OOM Killer

At 03:12 a Java service vanishes and the journal says "killed". This module explains why Linux kills processes, and how to tell a real shortage from a limit set too low. You learn what the memory numbers mean, how overcommit and `oom_score_adj` choose a victim, how cgroup v2 limits and `systemd-oomd` apply, when huge pages help, and how swap and leak diagnosis fit together. Commands run on current Ubuntu and RHEL-family systems; most reading needs no special rights, but changing settings needs root.

## Lesson 1: Page cache, anonymous memory and MemAvailable

"Free memory is almost zero" sounds alarming and usually is not. Linux uses spare RAM to cache disk data, and gives it back when programs need it. You have to separate memory that can be reclaimed from memory that cannot.

{{visual:memory-cache-oom}}

### Key ideas
- **Anonymous memory** belongs to programs: heap, stack and other pages with no file behind them. It can only be freed by the program, or written to swap.
- **Page cache** holds file contents read from or written to disk. Clean cache pages can be dropped instantly and re-read later, so they count as reclaimable.
- **Dirty pages** are cached data not yet written back to disk; they must be written before they can be freed.
- `MemFree` is memory that is completely unused. It is a poor health signal because Linux deliberately keeps it low.
- `MemAvailable` is the kernel's estimate of how much memory could be given to new programs without swapping. Use it as the main number.
- **Slab** memory holds kernel objects such as dentries and inodes; part of it is reclaimable.
- **Shared memory** such as `tmpfs` (`/dev/shm`) counts as cache in some tools but cannot be dropped like a normal cache.

### In practice
- Look at the summary and the source:

```bash
free -h
grep -E 'MemTotal|MemFree|MemAvailable|Buffers|^Cached|SwapTotal|SwapFree|Dirty|Shmem' /proc/meminfo
```

- In `free`, read the `available` column, not `free`.
- Per-process figures are in `/proc/<pid>/status`:
  - `VmRSS`: resident memory, the pages currently in RAM.
  - `RssAnon`, `RssFile` and `RssShmem`: how much of that is anonymous, file-backed or shared.
- For a fair per-process total that splits shared libraries fairly, use PSS:

```bash
sudo smem -tk -P vendor   # if smem is installed
grep -E '^Pss:' /proc/$PID/smaps_rollup
```

- Watch trends instead of one reading: `vmstat 1` shows `si` and `so` (swap in and out); steady swapping while `available` is low is real pressure.
- Check which processes use the most resident memory:

```bash
ps -eo pid,comm,rss --sort=-rss | head
```

### Common mistakes
- Reading `free` as the number to alert on. Alert on `MemAvailable` and swap activity.
- Running `echo 3 > /proc/sys/vm/drop_caches` to "free memory". It only throws away cache the system would have used again, and makes the next reads slower. It is a testing tool, not a fix.
- Adding up `VmRSS` of all processes. Shared pages are counted several times.
- Forgetting that `/dev/shm` and `tmpfs` files use RAM.

### Key terms
- **Anonymous memory**: memory not backed by a file.
- **Page cache**: RAM used to cache file data.
- **MemAvailable**: kernel estimate of memory available without swapping.
- **RSS (resident set size)**: the part of a process currently in RAM.
- **PSS (proportional set size)**: RSS with shared pages divided among the processes that share them.

## Lesson 2: Overcommit, oom_score_adj and reading an OOM kill

When RAM and swap are both exhausted and the kernel cannot reclaim anything, it has to free memory by ending a process. That is the **OOM killer**. It is a last resort, and its log tells you exactly what happened if you know how to read it.

### Key ideas
- **Overcommit**: Linux lets programs allocate more virtual memory than exists, because most of it is never used. `vm.overcommit_memory` controls this:
  - `0` (default): heuristic, refuses only obviously excessive requests.
  - `1`: always allow.
  - `2`: strict, limited by `vm.overcommit_ratio` or `vm.overcommit_kbytes` plus swap.
- Memory is only really consumed when pages are touched. The failure therefore comes later, when a program writes to memory the system cannot supply, and the OOM killer steps in.
- Each process gets an **OOM score** in `/proc/<pid>/oom_score`, based mainly on how much memory it uses. The highest score is killed first.
- `oom_score_adj` (range -1000 to 1000, in `/proc/<pid>/oom_score_adj`) shifts the score. `-1000` makes a process exempt; `1000` makes it the preferred victim.
- There are two kinds of OOM event: **global** (the whole machine) and **cgroup** (a service or container reached its own memory limit; see Lesson 3).

### In practice
- Find OOM kills in the kernel log:

```bash
journalctl -k | grep -i -E 'out of memory|oom-kill|killed process'
dmesg -T | grep -i oom
```

- A typical message includes `Out of memory: Killed process 2141 (java) ... anon-rss:...kB`, followed by a table of every process with its memory use. For a cgroup kill the line contains `oom-kill:constraint=CONSTRAINT_MEMCG` and the cgroup path; a global kill says `CONSTRAINT_NONE`.
- Read the first lines to answer three questions: who was killed, how big was it, and whether the limit was the machine or a cgroup.
- Inspect and protect a process:

```bash
cat /proc/$PID/oom_score /proc/$PID/oom_score_adj
echo -500 | sudo tee /proc/$PID/oom_score_adj
```

- For a service, set it persistently in the unit file instead: `OOMScoreAdjust=-500` in a drop-in created by `systemctl edit`.
- Check overcommit and its commit totals:

```bash
sysctl vm.overcommit_memory vm.overcommit_ratio
grep -E 'CommitLimit|Committed_AS' /proc/meminfo
```

### Common mistakes
- Setting `oom_score_adj=-1000` on a leaking service. The kernel then kills something else, perhaps SSH or the database, which is worse.
- Concluding "the system ran out of memory" without checking whether the constraint was a cgroup limit.
- Turning off overcommit (`2`) without sizing swap and the ratio; programs that fork large processes then fail to start.
- Looking only at the victim. The victim is the biggest process, not necessarily the cause; the table shows who grew.

### Key terms
- **OOM killer**: kernel mechanism that ends a process when memory cannot be reclaimed.
- **Overcommit**: allowing allocations larger than available memory.
- **oom_score**: the kernel's ranking of how attractive a process is to kill.
- **oom_score_adj**: a user setting that raises or lowers that ranking.
- **CommitLimit**: the total virtual memory the system will promise in strict mode.

## Lesson 3: cgroup v2 memory limits and systemd-oomd

Services on a modern system run in **control groups** (cgroups), which can cap their resources. A memory cap is a common reason a service dies while the machine has plenty of free RAM.

### Key ideas
- cgroup v2 is the unified hierarchy used by current distributions. Each systemd service gets its own cgroup under `/sys/fs/cgroup/`.
- Key memory settings, written as systemd properties:
  - `MemoryMax=`: hard limit. If the cgroup exceeds it and the kernel cannot reclaim enough, the OOM killer ends a process in that cgroup.
  - `MemoryHigh=`: soft limit. Above it the kernel throttles and reclaims aggressively, slowing the service without killing it.
  - `MemoryLow=` and `MemoryMin=`: protection for memory the service should keep.
  - `MemorySwapMax=`: limit on swap use.
- Files in the cgroup show the state: `memory.current` (usage now), `memory.peak` (highest usage), `memory.max`, and `memory.events`, which counts `high`, `max` and `oom_kill` events.
- **systemd-oomd** is a userspace daemon that watches memory pressure (PSI) and swap, and kills whole cgroups before the kernel is desperate. It acts on units configured with `ManagedOOMMemoryPressure=kill`.
- A JVM sizes its heap from the container or cgroup limit, but also uses non-heap memory (metaspace, thread stacks, buffers). A heap near `MemoryMax` leaves no room for those.

### In practice
- See what the service is limited to and what it used:

```bash
systemctl show vendor-app -p MemoryMax -p MemoryHigh -p MemoryCurrent
systemd-cgtop -m
CG=/sys/fs/cgroup/system.slice/vendor-app.service
cat $CG/memory.current $CG/memory.peak $CG/memory.max
cat $CG/memory.events
```

- If `memory.events` shows `oom_kill 1` and `memory.peak` is close to `memory.max`, the limit killed it.
- Check how the unit ended:

```bash
systemctl status vendor-app
journalctl -u vendor-app -n 50
```

- A message such as `Failed with result 'oom-kill'` confirms it. `systemd-oomd` kills show up in `journalctl -u systemd-oomd`.
- Decide between two fixes:
  - If the application really needs more, raise the limit: `sudo systemctl edit vendor-app`, add `[Service]` and `MemoryMax=6G`, then `sudo systemctl restart vendor-app`.
  - If the heap setting ignores the limit, fix the heap, for example `-Xmx` at about 70 to 75 percent of `MemoryMax` as a starting point, and measure.

### Common mistakes
- Raising `MemoryMax` without finding out whether the program leaks. The limit is then just hit later.
- Setting the Java heap equal to the limit.
- Using `MemoryMax` where `MemoryHigh` would slow a service gracefully.
- Forgetting that page cache of the service's files counts toward its cgroup memory, though it is reclaimed before an OOM.

### Key terms
- **cgroup**: kernel feature that groups processes and limits their resources.
- **MemoryMax**: hard memory limit for a cgroup.
- **MemoryHigh**: soft limit that throttles instead of killing.
- **systemd-oomd**: userspace out-of-memory daemon based on pressure data.
- **PSI (pressure stall information)**: kernel data showing time tasks spend stalled waiting for a resource.

## Lesson 4: Huge pages and transparent huge pages

Memory is managed in pages, normally 4 KiB. Large-memory programs, such as databases, can run faster with bigger pages. They come in two forms that behave very differently.

### Key ideas
- The CPU keeps a small cache of address translations, the **TLB**. With 4 KiB pages a large program overflows it; with 2 MiB pages one entry covers far more memory.
- **Explicit huge pages** (HugeTLB) are reserved in advance by the administrator. They stay in RAM, are never swapped, and are used only by programs that ask for them.
- **Transparent huge pages (THP)** are created automatically by the kernel. Setting is `/sys/kernel/mm/transparent_hugepage/enabled`, with values `always`, `madvise` and `never`.
- THP can cause latency spikes when the kernel compacts memory to find contiguous space or splits pages. Several databases and caches recommend `madvise` or `never`; follow the vendor's guidance for your product.
- Reserved huge pages are taken from RAM whether used or not, and show as unavailable to other programs.

### In practice
- Inspect the current state:

```bash
cat /sys/kernel/mm/transparent_hugepage/enabled
grep -i huge /proc/meminfo
grep -E 'thp_fault_alloc|thp_collapse_alloc' /proc/vmstat
```

- Reserve 1024 huge pages (2 GiB at 2 MiB each) until reboot, then persist it:

```bash
sudo sysctl -w vm.nr_hugepages=1024
echo 'vm.nr_hugepages = 1024' | sudo tee /etc/sysctl.d/90-hugepages.conf
```

- Change THP until the next reboot:

```bash
echo madvise | sudo tee /sys/kernel/mm/transparent_hugepage/enabled
```

- To make this permanent, use a systemd unit, a tuned profile or the kernel boot parameter `transparent_hugepage=madvise`.
- After reserving, check `HugePages_Total`, `HugePages_Free` and `Hugepagesize` in `/proc/meminfo`. A program that never uses them wastes the reservation.

### Common mistakes
- Reserving huge pages for a program that is not configured to use them, which shrinks usable RAM.
- Disabling THP everywhere because of one article. Change it when a measured problem and the vendor's advice agree.
- Making changes without a baseline, so nobody can tell whether latency improved.
- Reserving so many pages that the system cannot start services and falls into OOM.

### Key terms
- **Page**: the unit in which the kernel manages memory, normally 4 KiB.
- **Huge page**: a larger page, commonly 2 MiB or 1 GiB.
- **TLB**: CPU cache of virtual-to-physical address translations.
- **THP**: transparent huge pages, created automatically by the kernel.
- **HugeTLB**: the mechanism for reserved, explicit huge pages.

## Lesson 5: Swap, zswap and diagnosing memory leaks

Swap is not "slow RAM to avoid". Used well, it gives the kernel room to move cold pages out of the way. Used as a hiding place for a leak, it turns a quick failure into a slow, painful one. This lesson ends with how to tell a leak from normal growth.

### Key ideas
- **Swap** stores anonymous pages on disk (a partition or file) so RAM can serve more useful data. File-backed cache does not need swap; it can simply be dropped.
- `vm.swappiness` (0 to 200 on current kernels, default 60) sets how strongly the kernel prefers swapping anonymous pages over dropping cache. It is a tendency, not a switch.
- **Swap activity** matters, not swap use. Used swap holding cold pages that nothing reads is harmless. High `si` and `so` in `vmstat` while the application is slow is **thrashing**.
- **zswap** is a compressed cache in RAM placed in front of swap, which cuts disk writes. **zram** creates a compressed swap device in RAM.
- A **leak** is memory that a program allocates and never releases, so usage rises steadily and does not come back after load drops. Normal growth levels off; a leak keeps climbing.

### In practice
- Check swap and who uses it:

```bash
swapon --show
grep -E 'VmSwap' /proc/*/status 2>/dev/null | sort -k2 -n -r | head
sysctl vm.swappiness
```

- Look for thrashing and pressure:

```bash
vmstat 1 10
cat /proc/pressure/memory
```

- `some` and `full` values in the pressure file show how much time tasks wait for memory; a rising `full` figure means the system is struggling.
- Sample one process over time to see a trend. This produces a CSV you can graph:

```bash
while true; do echo "$(date +%T),$(awk '/VmRSS/{print $2}' /proc/$PID/status)"; sleep 60; done >> /tmp/rss.csv
```

- Rising steadily for hours under constant load points to a leak. Then find the cause:
  - A JVM: take a heap dump (`jcmd $PID GC.heap_dump /tmp/heap.hprof`) and analyse it with a tool such as Eclipse MAT.
  - Native code: run it under `valgrind --leak-check=full` in a test environment, or use the allocator's profiling support.
  - Compare `RssAnon` growth with `RssFile`; growth in cache alone is not a leak.
- Interim relief while the vendor fixes a leak: a scheduled restart in a quiet window and a `MemoryHigh`/`MemoryMax` limit, documented in the ticket.

### Common mistakes
- Setting `swappiness=0` and assuming the system will never swap. It only reduces the preference.
- Reading used swap as a problem without checking swap in and out rates.
- Declaring a leak after one hour of growth that is just a warming cache.
- Disabling swap on a machine with no spare RAM, which makes an OOM kill more likely.
- Heap dumps contain application data and secrets. Handle and delete them accordingly.

### Key terms
- **Swap**: disk space used to hold anonymous memory pages.
- **Swappiness**: setting that biases the kernel toward swapping.
- **Thrashing**: constant paging in and out so that useful work slows to a crawl.
- **zswap**: compressed in-RAM cache for pages on their way to swap.
- **Memory leak**: memory allocated and never released.
