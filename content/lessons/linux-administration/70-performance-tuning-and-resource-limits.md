# Module 70: Performance Tuning and Resource Limits

Monitoring tells you what is slow. Tuning changes how the system behaves, and resource limits stop one workload from starving the others. This module covers tuning principles, kernel parameters with `sysctl`, per-process limits with `ulimit`, control groups and systemd resource control, and how to measure whether a change helped. The commands apply to current systemd-based distributions that use cgroups v2, which is the default on recent Debian, Ubuntu and RHEL releases.

One example runs through the module. A server named `db01` runs a PostgreSQL database for the day shift and a nightly reporting program called `batch-job` that is started by systemd. Since last week the database has been slow at 02:00, and the finance team has noticed. You will find out why, fix it with limits and measure the result.

## Lesson 1: Tuning principles

A colleague sees that `db01` is slow at night, finds an online article titled "Ten kernel settings to make Linux faster", pastes all ten into the server and restarts it. The next morning the database is slower, nobody knows which setting did it, and nobody wrote down what the old values were. This lesson is about how to avoid that story. Tuning means changing settings to improve performance for a known workload, and it is easy to do badly. By the end you should be able to explain a safe routine for any change and know when a setting is the wrong tool.

### Measure before you touch anything

A server is slow because one resource is exhausted: CPU, memory, disk or network. The first job is to find which one, using the monitoring tools from the earlier modules, and to find what is using it. Tuning without that evidence is guessing. A setting that helps a machine starved of memory may do nothing for a machine starved of disk speed, and it may do harm.

So begin by writing down the problem as a measurable statement: "the nightly report takes 90 minutes, and between 02:00 and 03:30 database queries take ten times longer". That sentence names what you will measure and what a success looks like. "The server feels slow" is not a goal you can verify.

### Change one thing at a time

Suppose you change three settings and performance improves. You do not know which change helped, whether one of them made things worse while the others made up for it, or whether the improvement would have come anyway. Changing one setting, measuring, and only then moving on is slower on the day and much faster than disentangling a mess later. It also means that if something breaks, you know which change to undo. It also keeps your conclusions honest: when a setting makes no measurable difference, you can say so and remove it, and the server stays closer to its tested defaults.

### Be sceptical of advice

The defaults in the kernel and in your distribution are chosen to suit a wide range of machines, and they are tested far more than any article's settings. Many tuning guides online are old. They were written for different kernel versions or different hardware, such as spinning disks, and a setting that helped then can hurt on a modern system. Prefer the documentation of your distribution and the guidance of the vendor of the application you run. When you do take advice, understand what each setting does and why it should help on your machine.

### Often the setting is not the answer

Kernel settings are a narrow tool. If the database is slow because a query scans a table with 50 million rows, no kernel parameter will fix it, and an index will. If the server has 2 GiB of RAM and the workload needs 6, the fix is more memory. If a heavy job competes with the day shift, moving it to a quiet hour, or limiting how much it can take, is better than tuning the kernel. Always ask whether the real problem is the workload, the hardware or the schedule before you reach for a setting.

### Limits are not tuning

It helps to separate two ideas. **Tuning** makes a workload go faster. A **resource limit** protects the rest of the system from one process or service. If `batch-job` takes all the CPU and the database starves, the batch job does not need to be faster; it needs a ceiling. That is a limits problem, and the rest of this module teaches the tools for it: `ulimit`, cgroups and systemd directives. The two often get confused because both live in the same configuration files and both show up in the same conversations about a slow server, but they answer different questions. Tuning asks how to make the work faster; a limit asks how to stop the work from hurting others.

### Record every change so you can undo it

Every change should be recorded and reversible. Write down the old value, the new value, the reason, the date and how to undo it. This protects you when something goes wrong a month later, and it protects the next administrator, who finds a strange setting and needs to know why it is there. Where you can, try a change on a test machine before production, and save the state of the system first so you can compare. A short note in the ticket or the team's change log, made at the time and not afterwards, is what makes the difference between a change someone understands and a mystery.

### In practice

Before changing anything on `db01`, save the current state to a file with a name that says when it was taken:

```bash
date > ~/before.txt
uptime >> ~/before.txt
vmstat 1 5 >> ~/before.txt
free -h >> ~/before.txt
sysctl -a 2>/dev/null > ~/sysctl-before.txt
```

Each command appends to `before.txt` (`>>` adds to the file, `>` replaces it). `uptime` records the load, `vmstat 1 5` takes five one-second samples of CPU, memory and swap, and `free -h` shows memory. `sysctl -a` lists every kernel parameter, so you can later compare against it with `diff`; the `2>/dev/null` hides permission warnings for the few that cannot be read.

Then keep a change log entry for each change, for example: "2026-12-17: set vm.swappiness 60 to 10 on db01. Reason: swap use during backups. Rollback: set back to 60." A text file in the team's wiki is enough, as long as everyone looks there.

### Common mistakes

- Pasting settings from a blog post without understanding them.
- Tuning a healthy server because a setting "looks low".
- Making a change live and forgetting to make it persistent, or the reverse, making it persistent without testing it live first.
- Skipping the baseline, so the result cannot be proved.

### Key ideas

- Measure first, and state the problem as a number you can check afterwards.
- Change one thing at a time and measure again.
- Defaults are chosen for most machines. Prefer your distribution's and vendor's guidance over old articles.
- The best fix is often not a kernel setting: more memory, a better query or a different schedule.
- A resource limit protects other workloads and is a different tool from tuning.
- Record each change with its old value and how to roll it back.

### Key terms

- **Tuning**: changing settings to improve performance for a known workload.
- **Resource limit**: a cap on what a process or service may use.
- **Baseline**: measurements taken before a change, used for comparison.
- **Rollback**: returning a change to its earlier value.

## Lesson 2: sysctl

You have established that `db01` swaps memory out during the nightly backup, and the vendor's guide for the database recommends a lower `vm.swappiness`. To change it you need to read and modify a setting of the running kernel, and to make the change survive a reboot. The tool for this is `sysctl`. By the end of this lesson you will be able to read any kernel parameter, change one temporarily, make it permanent in the right place and avoid the usual traps.

### Kernel parameters as files

The kernel exposes many of its settings as files under `/proc/sys`. They are not real files on disk: reading one asks the kernel for the value, and writing one changes the value in the running system at once. The file `/proc/sys/vm/swappiness` holds the swappiness. `sysctl` is a convenient front end for these files. It names a parameter by its path with dots instead of slashes, so that file is `vm.swappiness`. Parameters are grouped by area: `vm.` for memory, `fs.` for filesystems, `net.` for networking and `kernel.` for the kernel itself.

### Reading and changing a value

`sysctl vm.swappiness` prints the current value. `sysctl -a` lists everything, which is several hundred lines and useful to search with `grep`. To change a value on the running system, use `sudo sysctl -w vm.swappiness=10`. The effect is immediate and it lasts until the next reboot, which makes it a good way to test: if something goes wrong, a reboot restores the previous behaviour. You can also change it back by running the command with the old value. If you are not sure what a parameter does, read its entry in the kernel's documentation for `/proc/sys` before you change it, because a few parameters have effects far beyond what their names suggest.

### Making a change persistent

After you have tested a value and are satisfied, you must save it where the system reads it at boot. The place is a file ending in `.conf` in `/etc/sysctl.d/`, for example `/etc/sysctl.d/90-custom.conf`. Each line has the form `name = value`. `sudo sysctl --system` loads all such files, and the system does the same at boot. The older `/etc/sysctl.conf` is also read, and `sysctl --system` reads it last, so a line there overrides the same parameter set in `/etc/sysctl.d/`. You may meet settings there on an older server.

The files are read in order of file name, and when two files set the same parameter, the later one wins. That is why configuration files carry numbers at the start: a file named `90-custom.conf` is read after `10-defaults.conf` and overrides it. Use a number that places your file after the distribution's own files, and keep one small file per purpose, so that rolling a change back means deleting one file. When several administrators work on a server, a small file named for its purpose, such as `90-swappiness.conf`, also tells the next reader what it is for without any other documentation.

### Parameters you will meet

`vm.swappiness` sets how willingly the kernel moves program memory to swap rather than dropping file cache. On current kernels it runs from 0 to 200, with a default of 60; lower values favour keeping program memory in RAM, which is why database vendors often suggest a low number. Setting it to 0 does not turn swap off, and under heavy pressure the kernel still uses it. `vm.dirty_ratio` and `vm.dirty_background_ratio` control how much unwritten file data may build up in memory before the kernel starts writing it out, as a percentage of the memory that is free or can be reclaimed, and affect how bursty disk writes are. `fs.file-max` is the system-wide limit on open files. `net.core.somaxconn` is the limit on the backlog, the queue of waiting connections, for a listening socket; it defaults to 4096 on kernels from 5.4 on (it was 128 before), and busy servers sometimes need to raise it. `net.ipv4.ip_forward` turns on routing between network interfaces, which a router needs and an ordinary server does not.

### Disk schedulers are not in sysctl

The **I/O scheduler** decides the order in which the kernel sends requests to a disk. You see the choices in `/sys/block/<device>/queue/scheduler`, with the active one in square brackets. Modern kernels offer `none`, `mq-deadline`, `bfq` and `kyber`. For fast NVMe drives `none` is common, since the drive handles ordering itself. This setting lives in `/sys`, not under `/proc/sys`, so `sysctl` cannot change it, and it is usually made persistent with a udev rule. Leave it alone unless you have measured a disk problem. On a virtual machine the hypervisor often does its own ordering of disk requests as well, so a change inside the guest can have little effect, which is one more reason to measure before and after.

### In practice

Read and temporarily change the value on `db01`:

```bash
sysctl vm.swappiness
sudo sysctl -w vm.swappiness=10
```

The first prints `vm.swappiness = 60`. After the second, run the first again to confirm that it says 10, then watch the nightly backup to see if swapping has stopped. When you are happy, make it persistent and load it:

```bash
echo 'vm.swappiness = 10' | sudo tee /etc/sysctl.d/90-swappiness.conf
sudo sysctl --system
```

`tee` writes the text to the file as root, which a plain `>` redirection would not manage under `sudo`. `sysctl --system` prints each file it reads, so check that yours is listed and that no line shows an error. To look at the scheduler of a disk (the device name varies, and may be `nvme0n1` or `vda`):

```bash
cat /sys/block/sda/queue/scheduler
```

### Common mistakes

- Using `sysctl -w` and expecting it to survive a reboot.
- Typing a wrong parameter name into a file. Run `sudo sysctl --system` and read any error.
- Setting `vm.swappiness=0` and expecting swap to be disabled. It does not disable swap, and under heavy pressure the kernel will still use it.
- Putting a setting in a file whose name sorts before another file that sets it differently, so that it is overridden.

### Key ideas

- Kernel parameters are files under `/proc/sys`; `sysctl` names them with dots.
- `sysctl name` reads, and `sudo sysctl -w name=value` changes until reboot.
- To persist a change, write it in `/etc/sysctl.d/NN-name.conf` and load it with `sudo sysctl --system`.
- Files are read in name order and a later one wins.
- Common parameters are `vm.swappiness`, `vm.dirty_ratio`, `fs.file-max` and `net.core.somaxconn`.
- The I/O scheduler is set under `/sys`, not with `sysctl`.

### Key terms

- **Kernel parameter**: a runtime setting of the kernel, exposed under `/proc/sys`.
- **`/etc/sysctl.d/`**: the folder of persistent parameter files.
- **Swappiness**: the kernel's preference for swapping program memory.
- **I/O scheduler**: the kernel component that orders disk requests.

## Lesson 3: ulimit

Later on the same week, the database on `db01` refuses new connections at the busiest time of the day, and its log says "Too many open files". Memory and CPU are fine. What stopped it is a limit set on the process itself, a ceiling on how many files it may hold open at once. This lesson explains per-process limits: what they are for, how to read and raise them, and why changing them in the usual place does not work for services started by systemd.

### Why limits exist per process

In Linux nearly everything a program uses is reached through a numbered handle called a **file descriptor**: regular files, network connections, pipes. A web server holding 3,000 client connections has 3,000 descriptors open. A runaway program that opens files in a loop, or one that forks endlessly, can use up resources the whole machine needs, so the kernel gives each process limits on such things. They stop one broken program from taking the system down, and sometimes they stop a legitimate busy service from working until you raise them.

### Soft and hard limits

Each limit has two values. The **soft** limit is the one in force. The **hard** limit is the ceiling, the highest value to which the soft limit may be raised. A normal user can raise the soft limit up to the hard one, and can lower the hard one, but cannot raise a hard limit; only root can. This lets an administrator set a ceiling that users cannot exceed, while programs can adjust themselves within it.

The limits you will see most are `nofile` (open file descriptors), `nproc` (processes and threads) and `stack` (stack size). The default soft limit for open files is often 1024 on many systems, which is enough for a desktop and too few for a busy database or web server.

### The ulimit command

`ulimit` is a built-in command of the shell that shows and sets the limits of that shell and of the programs it starts afterwards. `ulimit -a` lists all of them. `ulimit -n` shows the open-file limit, `ulimit -u` the process limit and `ulimit -s` the stack size. Add `-S` or `-H` to choose soft or hard: `ulimit -Sn` is the soft open-file limit and `ulimit -Hn` the hard one. Because it only changes the current shell and its children, `ulimit` is good for testing and useless for a permanent change for other users or services.

### Persistent limits for logins

For people and for programs started from a login, limits are set in `/etc/security/limits.conf` and in files in `/etc/security/limits.d/`. A PAM module called `pam_limits` reads them when a session starts. A line has four fields: the domain (a user name, a group written with an at sign, or `*` for everyone), the type (`soft` or `hard`), the item (such as `nofile`) and the value. The line `appuser soft nofile 65536` gives the user `appuser` a soft limit of 65,536 open files. The new value applies at the next login, not to sessions that are already running. A common surprise is testing too early: you edit the file, check the shell you already have open, see the old number and conclude that it failed, when you only needed to log in again.

### Services started by systemd are different

Here is the trap. A service started by systemd does not go through a login, so it normally does not read `limits.conf`. If you raise the limit there and restart PostgreSQL, nothing changes. For a service, set the limit in its unit file with `LimitNOFILE=` (and `LimitNPROC=` and similar for other items), usually through a drop-in file made with `systemctl edit`. systemd's own default for `LimitNOFILE` is also set separately from the shell's (a soft limit of 1024 and a hard limit of 524288 in current systemd), which is a reason to look at the value actually in force before you assume anything.

### Seeing the limits of a running process

Whatever you configured, the truth is what the running process has. The file `/proc/<PID>/limits` shows each limit, its soft and hard values and its unit, for the live process. Compare that with the number of descriptors it uses, which you can count with `ls /proc/<PID>/fd | wc -l`, to see how close it is to the ceiling. If the number is within a few percent of the soft limit, the service is about to hit it, and that is the moment to raise the limit and not after the outage. A growing count over days can also show a leak of descriptors, where a program opens files and never closes them, and then a higher limit only delays the failure, in the same way as for memory.

### In practice

Show the limits of your own session:

```bash
ulimit -a
ulimit -Sn
ulimit -Hn
```

For an ordinary user, the soft value is often 1024 and the hard value is much higher, such as 524288 or 1048576, depending on the system. Persist a higher open-file limit for a user who starts programs from a login, and check after the next login:

```bash
echo 'appuser soft nofile 65536' | sudo tee -a /etc/security/limits.d/90-appuser.conf
echo 'appuser hard nofile 65536' | sudo tee -a /etc/security/limits.d/90-appuser.conf
```

The `-a` option makes `tee` append instead of overwriting. But for the database on `db01`, which is a service, look at what systemd gives it and what the running process actually has:

```bash
systemctl show postgresql -p LimitNOFILE
cat /proc/$(systemctl show -p MainPID --value postgresql)/limits
```

`systemctl show -p MainPID --value postgresql` prints just the process number, which the command substitution `$( )` hands to `cat`. The service name may differ, for example `postgresql@16-main`. If the open files line shows 1024, raise it with a drop-in made by `sudo systemctl edit postgresql` that contains `[Service]` and `LimitNOFILE=65536`, then restart the service and check `/proc/<PID>/limits` again.

### Common mistakes

- Editing `limits.conf` for a systemd service and wondering why nothing changed.
- Raising a limit in the shell and expecting other users or services to get it.
- Setting the soft limit above the hard limit.
- Choosing a huge value without knowing why. A limit is a safety net, so raise it to what the service needs, with some headroom.

### Key ideas

- Limits cap what one process may use, such as open files, processes and stack size.
- The soft limit is the one enforced; the hard limit is the ceiling for it, and only root can raise it.
- `ulimit` shows and changes the limits of the current shell and its children only.
- `limits.conf` and `limits.d` apply at login through `pam_limits`, not to systemd services.
- For a service, set `LimitNOFILE=` and similar directives in its unit file.
- `/proc/<PID>/limits` shows what a running process really has.

### Key terms

- **File descriptor**: a number a process uses to refer to an open file or connection.
- **Soft limit**: the value currently enforced.
- **Hard limit**: the highest value a soft limit may be set to.
- **`nofile`**: the limit on open file descriptors.
- **`pam_limits`**: the PAM module that applies `limits.conf` at login.

## Lesson 4: cgroups and systemd

Now the problem from the start of the module. At 02:00 `batch-job` runs and uses every CPU core and most of the memory, and the database slows to a crawl. The job is legitimate and has to run, so the fix is to give it a ceiling, so that the database keeps what it needs. The kernel feature for this is the control group. systemd, which already starts both programs, can set these limits with a single line in a unit file. By the end of this lesson you will be able to cap CPU, memory and tasks for a service, apply the change safely and check that it took effect.

### What a control group is

A **control group**, or cgroup, is a group of processes with resource controls attached. The kernel keeps track of what the group uses in total, and enforces limits on the group as a whole. This is different from `ulimit`, which limits one process: a job that starts 50 worker processes passes a per-process limit 50 times, but a cgroup limit counts them all together. Modern distributions use **cgroups v2**, a single unified tree mounted at `/sys/fs/cgroup`. Containers use exactly the same mechanism for their limits.

### How systemd uses them

systemd puts every service into its own cgroup, and arranges the cgroups into a tree of **slices**. `system.slice` holds the system services, `user.slice` holds the sessions of logged-in users, and `machine.slice` holds virtual machines and containers. A limit set on a slice applies to everything below it, and a service gets its own limits within it. You rarely touch cgroup files directly. You set directives in the `[Service]` section of the unit, and systemd writes the cgroup files for you.

### The directives that matter

`CPUQuota=` caps the CPU time. `CPUQuota=50%` allows half of one CPU, and `CPUQuota=200%` allows two full CPUs. It is a hard ceiling: the service is throttled when it has used its share, even if the other CPUs are idle. `CPUWeight=` is gentler. It sets relative priority when CPUs are contested, with a default of 100, so a weight of 50 gets half the share of a default-weight service when both want the CPU, but may use idle capacity freely.

For memory, there are two limits. `MemoryHigh=` is a soft limit: when the group goes above it, the kernel slows the group and reclaims its memory, but does not kill it. `MemoryMax=` is a hard limit: if the group goes over it and the kernel cannot reclaim enough, the kernel kills processes in the group. Setting `MemoryHigh` below `MemoryMax` gives the service a chance to slow down and survive a peak before it is killed. `IOWeight=` sets relative disk priority, and `TasksMax=` caps the number of processes and threads.

### Changing a unit safely

Do not edit the vendor's unit file under `/usr/lib/systemd/system/`, because a package update replaces it. Create a **drop-in**, an override file stored in a `.d` folder beside the unit. `sudo systemctl edit batch-job.service` opens an editor on a new file, `/etc/systemd/system/batch-job.service.d/override.conf`, and when you save, it reloads systemd's configuration. If you edit a unit file by hand, run `sudo systemctl daemon-reload` yourself, or systemd keeps using the old version.

To try a limit on a running service without restarting it, use `sudo systemctl set-property --runtime batch-job.service CPUQuota=50%`. With `--runtime` the change lasts only until the next reboot, which suits an experiment. Without `--runtime`, systemd stores the change on disk, so it persists across reboots.

### Watching the result

`systemd-cgtop` shows live CPU, memory and I/O use per cgroup, like `top` for services, and tells you which service is the heavy one. `systemctl status batch-job.service` shows the service's cgroup and the processes inside. Memory accounting is on by default for services on current systemd versions, so `systemctl show batch-job.service -p MemoryCurrent` reports what it uses now. The numbers in `systemd-cgtop` are totals for the whole group, including every child process, which is why it is more useful than `top` for finding which service is the heavy one when a service starts many workers.

### Limits for things that are not services

A command typed in a login shell is not a unit, so it has no cgroup limits of its own. To run one inside limits, use `systemd-run`, which starts it in a temporary unit. With `--scope`, the command runs in the foreground inside a scope with your limits. This is the tool for a one-off report. The limits last as long as the command runs, and when it ends the temporary unit disappears, so there is nothing to clean up afterwards. Without `--scope`, `systemd-run` starts the command in the background as a transient service, which suits a job you want to leave running after you log out.

### In practice

Cap `batch-job` at half a CPU and 2 GB of memory with an override:

```bash
sudo systemctl edit batch-job.service
```

Add this in the editor, then save:

```ini
[Service]
CPUQuota=50%
MemoryHigh=1536M
MemoryMax=2G
```

`1536M` is 1.5 GiB, so the job is slowed at 1.5 GiB and killed only at 2 GiB. Confirm that it applied and see who is using the most:

```bash
systemctl show batch-job.service -p CPUQuotaPerSecUSec -p MemoryMax
systemd-cgtop
```

`CPUQuotaPerSecUSec` shows how many microseconds of CPU the job may use per second, so `500ms` means half a CPU. To run a one-off command inside limits:

```bash
sudo systemd-run --scope -p MemoryMax=500M -p CPUQuota=25% ./report.sh
```

### Common mistakes

- Setting `MemoryMax` too low, so the service is killed during normal peaks. Set `MemoryHigh` below it so the service is slowed first, and watch real use.
- Editing the unit file under `/usr/lib/systemd/system/`. A package update replaces it. Use `systemctl edit`.
- Forgetting `sudo systemctl daemon-reload` after hand-editing a unit file.
- Expecting limits on a process that is not part of a unit, such as one started from a login shell. Use `systemd-run` for those.

### Key ideas

- A cgroup limits a group of processes as a whole, unlike `ulimit`, which limits one process.
- systemd places each service in its own cgroup, under slices such as `system.slice`.
- `CPUQuota=` is a hard CPU ceiling, `CPUWeight=` is relative priority, `MemoryHigh=` slows and `MemoryMax=` kills.
- Use `systemctl edit` for drop-in overrides; `--runtime` changes last until reboot.
- `systemd-cgtop` shows live usage per service.
- `systemd-run` applies limits to a one-off command.

### Key terms

- **cgroup**: a kernel group of processes with resource controls.
- **Slice**: a systemd unit type that groups services in the cgroup tree.
- **Drop-in**: an override file placed in a unit's `.d` folder.
- **`CPUQuota`**: a hard cap on the CPU time a unit may use.
- **`MemoryMax`**: the hard memory limit for a unit.

## Lesson 5: Measuring changes

You have put limits on `batch-job`. Your manager asks, "Did it work?" and "feels better" is not an answer, because the evidence is the thing that lets you keep the change, justify it or undo it. A change is not finished until you have shown it worked, shown it did not break something else, made it survive a restart, and written down how to reverse it. This lesson turns the earlier ones into a routine. By the end you will be able to prove the effect of a change with numbers, check for side effects and leave a record the next administrator can use.

### Compare like with like

A comparison is only fair if you measure the same thing, in the same way, under similar load. Choose a number you care about before you change anything: the time `batch-job` takes, the database's query time at 02:30, the swap activity during the backup. Measure it before, change one thing, then measure it again. Measuring the database on a quiet Sunday and then on a busy Monday and calling the difference a result is a mistake, as is changing the tool you use in between.

Take several samples. One reading can be a fluke. `vmstat 1 10` gives ten seconds of CPU, memory and swap figures; `iostat -x 1 10` (from the `sysstat` package) shows disk use; and `sar`, from the same package, records history so you can compare yesterday with today. For a nightly job, compare at least two or three nights.

### Check for side effects

A limit that protects the server may hurt the thing it limits. If `batch-job` is capped at half a CPU, it may now take three hours instead of 90 minutes, and miss the deadline for the report. If its memory limit is too low, it may be killed halfway. So look at the job itself, not only at the server's graphs: its logs, its run time and whether it produced the right output.

When a limit has been hit, systemd records it. `journalctl -u batch-job.service` shows the messages, and a kill by the memory limit appears as an `oom-kill` message or as a result of `oom-kill` in `systemctl status`. The cgroup's `memory.events` file keeps counters: `high` counts the times the group was throttled for going over `MemoryHigh`, `max` counts the times usage was about to go over `MemoryMax`, and `oom_kill` counts processes killed. They tell you whether the number you chose is too tight.

### Make it persistent and test that

A change that disappears at the next reboot gives you a nasty surprise a month later. A `systemctl edit` drop-in and a file in `/etc/sysctl.d/` are persistent. A change made with `sysctl -w` or with `--runtime` is not. After you decide to keep a change, make it persistent, and test it by restarting the service and checking that the limit is still there. If you can schedule a reboot, check after that as well, because that is the only test of the boot-time settings. Some mistakes appear only then, such as a file name that sorts wrongly or a unit that starts before something it needs.

A last check is to look at the wider picture. After the limit, the database is no longer starved, but make sure that the problem has not simply moved: if the disk is now the busiest resource, the next slowdown will be there. Watch the dashboards for a few days and ask whether the original symptom, the slow queries at night, has really gone. If it has, close the ticket with the figures in it. If it has only reduced, the numbers tell you whether to tighten the limit, move the job's start time or look at the queries themselves. Measuring is what lets you make that choice calmly, with evidence, and not by trying settings at random until somebody stops complaining.

### Document and keep a way back

Write down what you changed, why, the measurements before and after, and how to roll back. Rolling back is usually simple, and that is the benefit of using drop-ins and small files: delete the override file, reload systemd and restart the service. Keeping the evidence in the record turns "someone limited the batch job once" into a decision with reasons that the next person can review, change or remove. Review such limits from time to time, because workloads grow: a limit that was generous a year ago may be the cause of next quarter's slow report.

### In practice

Measure the noisy service before the limit, and again after:

```bash
systemctl show batch-job.service -p CPUUsageNSec
systemd-cgtop -n 1 -b | head
```

`CPUUsageNSec` is the total CPU time in nanoseconds the service has used, so reading it before and after a run and subtracting gives that run's use. `systemd-cgtop -n 1 -b` prints one batch-mode snapshot instead of an interactive screen. Next, check that the limit survives a restart of the service:

```bash
sudo systemctl restart batch-job.service
systemctl show batch-job.service -p CPUQuotaPerSecUSec
```

If it still shows `500ms`, the limit is persistent. Then compare the job's run time over the next few nights, and the database's query times at 02:30, against the numbers in your `before.txt`. Suppose the job now takes 140 minutes instead of 90, but database queries stay at normal speed: the change did what you wanted, and the cost is known. To roll a change back:

```bash
sudo rm /etc/systemd/system/batch-job.service.d/override.conf
sudo systemctl daemon-reload
sudo systemctl restart batch-job.service
```

The first command removes the override, the second makes systemd re-read its configuration, and the third starts the service without the limits.

### Common mistakes

- Saying "it feels faster" without numbers.
- Measuring at a different time of day, with different load, and calling the difference a result.
- Checking the server's graphs but not whether the limited job still finishes correctly.
- Leaving a temporary change in place with no note, so the next administrator cannot explain the server's behaviour.

### Key ideas

- Compare before and after with the same tool, the same method and similar load.
- Take several samples over several runs; one reading proves little.
- Look for side effects on the limited workload itself, using its logs, run time and output.
- Systemd logs when a memory limit kills a process, and `memory.events` counts the hits and the kills.
- Make a change persistent, and test that it survives a restart.
- Record what, why, the evidence and the rollback.

### Key terms

- **Before and after**: a comparison of the same measurements around a change.
- **Side effect**: an unwanted result of a change elsewhere in the system.
- **Persistent change**: one that survives a restart or reboot.
- **Rollback**: returning a change to its earlier value.
