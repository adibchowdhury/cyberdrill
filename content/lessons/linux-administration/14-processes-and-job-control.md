# Module 14: Processes and Job Control

Every program running on a Linux server is a process. When a server is slow, a service hangs or a script will not stop, you need to find the process, understand what state it is in, and deal with it without making things worse. In this module you learn what a process is, how to view processes with `ps` and `top`, how signals work and when to use `kill`, how to run work in the foreground and background, and how to lower the priority of heavy jobs with `nice` and `renice`.

## Lesson 1: What a process is: PID, PPID, states

A program is a file on disk. A process is a running instance of it, with its own memory and identity.

### Key ideas
- Each process has a **PID**, a number the kernel assigns when it starts. Each process also has a **PPID**, the PID of the process that started it (its parent).
- Every process except the first descends from another. PID 1 is the init system, which is `systemd` on current distributions. It starts the rest of the system and adopts processes whose parent has exited.
- A new process is usually made in two steps: the parent **forks** (makes a copy of itself), and the child then **execs** (replaces itself with the new program). This is why your shell is the parent of every command you run.
- A process runs as a user and group. That identity decides which files it may touch (module 10). A web server running as `www-data` or `nginx` can only do what that account can.
- A process is always in a **state**. The common ones shown by `ps` and `top` are `R` (running or ready to run), `S` (sleeping, waiting for something), `D` (uninterruptible sleep, usually waiting on disk or network storage), `T` (stopped) and `Z` (zombie).
- A **zombie** has already finished but its parent has not yet collected its exit status. It uses no CPU or memory. A few are harmless; many mean the parent is buggy. You cannot kill a zombie, because it is already dead. You fix or restart the parent.
- A process in `D` state cannot be interrupted, even by `SIGKILL`, until the thing it waits for returns. A pile of `D` processes usually points to a storage or network filesystem problem.
- The kernel exposes each process as a folder under `/proc/<PID>/`, which is where `ps` and `top` get their data.

### In practice
- Show your shell's PID and its parent:

```bash
echo $$
ps -o pid,ppid,user,stat,cmd -p $$
```

- See the process tree, which shows parent and child relationships:

```bash
ps -ef --forest | head -20
```

- Look at what the kernel knows about one process:

```bash
ls -l /proc/$$/exe
cat /proc/$$/status | head -10
```

- Find processes in `D` or `Z` state:

```bash
ps -eo pid,ppid,stat,cmd | awk '$3 ~ /^[DZ]/'
```

### Common mistakes
- Trying to kill a zombie. Find its parent with `ps -o ppid= -p <PID>` and restart or fix that.
- Treating a high count of processes as a problem on its own. Count matters less than what they are doing.
- Assuming a sleeping process is broken. Most processes are asleep most of the time, which is normal.
- Ignoring `D` state processes. They tell you the problem is below the process, in storage or the network.

### Key terms
- **Process**: a running instance of a program.
- **PID**: the process ID.
- **PPID**: the parent process ID.
- **Fork and exec**: how a new process is created and given its program.
- **Zombie**: a finished process whose parent has not collected its exit status.

## Lesson 2: Viewing processes with ps and top

`ps` takes a snapshot. `top` is a live view. Between them you can answer most "what is running and what is using the machine?" questions.

### Key ideas
- `ps` has two option styles that behave alike for common use: `ps aux` (BSD style) and `ps -ef` (UNIX style). Both list every process. Do not mix their dashes and spaces in confusing ways; pick one and use it.
- `ps aux` columns include `USER`, `PID`, `%CPU`, `%MEM`, `STAT` and `COMMAND`. `ps -ef` shows `UID`, `PID`, `PPID` and `CMD`.
- Choose your own columns with `-o`, for example `ps -eo pid,ppid,user,%cpu,%mem,stat,cmd`. Sort with `--sort=-%mem` to put the biggest memory users first.
- `pgrep <name>` prints PIDs that match a process name, and `pgrep -a` also shows the full command. It is safer than `ps | grep`, which also matches the `grep` itself.
- `top` refreshes every few seconds. Key presses inside `top`: `q` quits, `P` sorts by CPU, `M` sorts by memory, `k` kills a process, `1` shows each CPU separately and `h` shows help.
- The top lines of `top` show **load average** (the average number of processes running or waiting for the CPU, for the last 1, 5 and 15 minutes), tasks by state, CPU use and memory.
- A load average above the number of CPU cores means work is waiting. Compare it with `nproc`. On Linux, load also counts `D` state processes, so high load with idle CPUs often means storage trouble.
- `htop` is a friendlier view that many admins install, but it is not always present, so know `top`.
- `%CPU` in `ps` is the average over the process's whole life, while `top` shows current use. This is why they can disagree.

### In practice
- The biggest CPU and memory users:

```bash
ps aux --sort=-%cpu | head -5
ps aux --sort=-%mem | head -5
```

- Find a service's processes by name:

```bash
pgrep -a nginx
```

- Custom columns for one user:

```bash
ps -u www-data -o pid,ppid,%cpu,%mem,stat,cmd
```

- Check whether the load average is a problem:

```bash
uptime
nproc
```

- Run `top` once, non-interactively, to capture a snapshot in a ticket:

```bash
top -b -n 1 | head -15
```

### Common mistakes
- Reading `%CPU` in `ps` as current use. It is an average over the process's lifetime.
- Using `ps aux | grep nginx` and killing the `grep` line's PID. Use `pgrep`.
- Panicking at a load average of 4 on a 16-core server. Compare load with the core count.
- Leaving `top` running in a forgotten terminal on a busy production server.

### Key terms
- **Snapshot**: the state at one moment, as `ps` gives.
- **Load average**: the average number of runnable and waiting processes over 1, 5 and 15 minutes.
- **%CPU / %MEM**: the share of CPU time and memory a process uses.
- **STAT**: the state column of `ps`.
- **pgrep**: a command that finds processes by name or other attributes.

## Lesson 3: Signals: SIGTERM, SIGKILL and kill

A signal is a short message the kernel or another process sends to a process. Knowing which to send is the difference between a clean stop and lost data.

### Key ideas
- `kill` does not necessarily kill. It sends a signal, and `SIGTERM` is the default.
- `SIGTERM` (15) asks a process to terminate. The process can catch it, save its work, close files and exit. Always try this first.
- `SIGKILL` (9) cannot be caught or ignored. The kernel ends the process immediately. Open files are not flushed and child processes can be left behind. Use it only when `SIGTERM` has failed.
- `SIGINT` (2) is what Ctrl+C sends. `SIGHUP` (1) means "the terminal closed", and many daemons reuse it to mean "reload your configuration". `SIGSTOP` (19) pauses a process and cannot be caught, and `SIGCONT` (18) resumes it. Ctrl+Z sends `SIGTSTP` (20), a pause that a process can handle.
- Write a signal by name or number: `kill -TERM 1234`, `kill -15 1234`. List them with `kill -l`.
- `pkill <name>` and `killall <name>` signal processes by name. Check the match first with `pgrep -a`, since a pattern like `java` can match more than you intend.
- You can only signal your own processes unless you are root. Use `sudo` for others.
- For a process managed by systemd (a service), stop it with `systemctl stop <service>` instead. Killing it by hand can just cause systemd to restart it.
- A process that ignores `SIGKILL` is in `D` state, or is a zombie. Neither can be fixed by sending more signals.

### In practice
- Politely stop a process, give it a few seconds, then check:

```bash
kill 1234
sleep 5
ps -p 1234
```

- Force it only if it is still there:

```bash
kill -9 1234
```

- Ask a service to reload its configuration without stopping it:

```bash
sudo kill -HUP $(pgrep -o nginx)
```

- Check the matches before a name-based kill:

```bash
pgrep -a python
pkill -TERM -f backup.py
```

- Practise safely with a harmless process:

```bash
sleep 300 &
kill %1
```

### Common mistakes
- Reaching for `kill -9` first. It skips cleanup and can corrupt data or leave lock files.
- Using `pkill python` on a shared server and stopping other people's scripts.
- Killing a systemd service by PID and being surprised when it returns. Use `systemctl`.
- Sending signals to PID 1 or to a database without a plan.
- Expecting `kill` to remove a zombie.

### Key terms
- **Signal**: a message sent to a process.
- **SIGTERM**: the polite request to terminate, number 15.
- **SIGKILL**: the forced termination that cannot be caught, number 9.
- **SIGHUP**: hang-up, often used to make a daemon reload its configuration.
- **Daemon**: a background service process.

## Lesson 4: Foreground, background, jobs, nohup

A shell can run several things at once. Job control lets you start, pause, resume and survive logging out.

### Key ideas
- A **foreground** job owns the terminal: you cannot type another command until it finishes.
- Add `&` to run a command in the **background**: `long-task &`. The shell prints a job number and PID and gives your prompt back.
- Ctrl+Z pauses the foreground job. `bg` resumes it in the background, and `fg` brings it back to the foreground.
- `jobs` lists the jobs of the current shell. Refer to them with a percent sign: `%1`, `fg %2`, `kill %1`. Jobs belong to one shell; they are not system-wide like `ps` output.
- A background job still writes to your terminal. Redirect its output (module 8): `long-task > out.log 2>&1 &`.
- When you close the terminal or lose an SSH connection, the shell sends `SIGHUP` to its jobs and they usually end. `nohup` makes a command ignore `SIGHUP`, so `nohup long-task &` keeps running. Its output goes to `nohup.out` unless you redirect it.
- `disown` removes a running job from the shell's list so it will not get the hangup.
- A terminal multiplexer (`tmux` or `screen`) keeps a session alive, and you can reconnect later. It is the better tool for long interactive work on a remote server.
- For work that should always run, such as a service or a scheduled job, do not use `nohup` or `&`. Use a systemd service or a timer, which restarts it, logs it and starts it at boot (a later module).

### In practice
- Start a job, pause it, resume it in the background, then bring it back:

```bash
sleep 600
# press Ctrl+Z
bg
jobs
fg %1
```

- Start a long job that survives logout, with its output saved:

```bash
nohup ./backup.sh > /tmp/backup.log 2>&1 &
```

- See it from outside the shell:

```bash
jobs -l
ps -ef | grep '[b]ackup.sh'
```

- Detach a job you already started:

```bash
disown -h %1
```

### Common mistakes
- Starting a long job with `&` and logging out, then finding it died. Use `nohup`, `tmux` or a systemd unit.
- Forgetting to redirect output, so a background job floods the terminal.
- Looking for another user's background jobs with `jobs`. It only lists the current shell's.
- Using `nohup` as a service manager. It will not restart on failure or start at boot.

### Key terms
- **Foreground job**: a job attached to your terminal.
- **Background job**: a job running while you keep using the shell.
- **nohup**: a command that runs another with `SIGHUP` ignored.
- **Job control**: the shell features (`&`, `jobs`, `fg`, `bg`) that manage jobs.
- **tmux**: a terminal multiplexer that keeps sessions alive after you disconnect.

## Lesson 5: Priorities with nice and renice

When one heavy job slows everything else, you can ask the scheduler to give it less CPU instead of stopping it.

### Key ideas
- The **nice value** is a hint to the CPU scheduler about how willing a process is to give way. It ranges from -20 (highest priority) to 19 (lowest). Most processes start at 0.
- "Nice" is a good way to remember it: a higher number is nicer to other processes, so it gets less CPU when there is competition.
- Nice only matters when the CPU is busy. On an idle machine, a niced job still runs at full speed.
- Start a command with a nice value: `nice -n 10 command`. With no `-n`, `nice` uses 10.
- Change a running process with `renice`: `renice -n 10 -p <PID>`. Ordinary users can only raise the nice value of their own processes (make them nicer). Lowering it below 0 (giving more priority) needs root.
- `ps -o pid,ni,cmd` and the `NI` column in `top` show the nice value. The `PR` column in `top` is the kernel's resulting priority, a different number.
- Nice does not limit memory or disk use. For I/O, `ionice -c 3 command` puts a job in the idle I/O class so it uses the disk only when nothing else is. For hard limits per service, systemd and control groups are the tool.
- Typical uses: backups, compression, report generation and big `find` or `rsync` runs on production servers during the working day.

### In practice
- Run a backup with low priority:

```bash
nice -n 19 tar czf /tmp/home-backup.tar.gz /home
```

- Combine CPU and disk politeness:

```bash
nice -n 19 ionice -c 3 tar czf /tmp/home-backup.tar.gz /home
```

- Lower the priority of a job that is already hurting the server:

```bash
ps aux --sort=-%cpu | head -3
sudo renice -n 15 -p 4321
ps -o pid,ni,cmd -p 4321
```

- Confirm the effect in `top`: the `NI` column should show 15.

### Common mistakes
- Using a negative nice value on a normal job. It can starve the system, and only root may do it.
- Expecting `nice` to cap CPU use. On a quiet server the process still uses everything.
- Confusing the nice value with `PR` in `top`.
- Reaching for `kill` when `renice` would keep the work going.

### Key terms
- **Nice value**: a number from -20 to 19 that hints at scheduling priority; higher is nicer.
- **renice**: changes the nice value of a running process.
- **Scheduler**: the kernel component that decides which process uses the CPU next.
- **ionice**: sets a process's disk I/O priority.
- **Contention**: competition between processes for a limited resource, such as CPU.
