# Module 14: Processes and Job Control

Every program running on a Linux server is a process. When a server is slow, a service hangs or a script will not stop, you need to find the process, understand what state it is in, and deal with it without making things worse. In this module you learn what a process is, how to view processes with `ps` and `top`, how signals work and when to use `kill`, how to run work in the foreground and background, and how to lower the priority of heavy jobs with `nice` and `renice`. One situation runs through all six lessons: a Linux server called `web01` that has become slow because a report script is using far more than its share.

## Lesson 1: What a process is: PID, PPID, states

A user reports that the intranet is crawling, and you log in to `web01`. Before you can fix anything you need to know what is actually running on the machine and how those running things relate to each other. This lesson gives you the vocabulary and the mental model: what a process is, how it is born, how it is identified, and what the state letters you will see in every tool mean. By the end you will be able to read the process list of a server and tell which entries are normal, which are suspicious, and where they came from.

### A program and a process are different things

A **program** is a file on disk, for example `/usr/bin/python3` or `/usr/sbin/nginx`. It does nothing while it sits there. When you start it, the kernel loads it into memory, gives it a share of the CPU and tracks it as a **process**: a running instance of a program, with its own memory, its own open files and its own identity. You can run the same program twice and get two separate processes, each with its own memory. If one crashes, the other carries on.

The kernel keeps a table of every process. For each one it records where its memory is, which files it has open, which user it runs as and what it is currently doing. Tools such as `ps` and `top` are only ways of reading that table.

### How every process gets a number and a parent

The kernel gives each new process a number called the **PID**, the process ID. A PID is how you point at one particular process: when you stop a runaway script, you name its PID. PIDs are reused after a process ends, so a PID identifies a process only while it is alive.

Every process also records the PID of the process that started it, called its **PPID**, the parent process ID. The result is a family tree. When you type `python3 report.py` in your shell, the shell is the parent and the Python process is its child. The shell's parent might be an SSH server process, and that one's parent is `systemd`.

At the top of the tree is PID 1, the first process the kernel starts. On current distributions it is `systemd`, the init system, which starts the rest of the system and keeps services running. If a parent exits while its children are still running, the children do not disappear. They are adopted by PID 1 (or by a designated helper process), so the tree stays connected.

### How a new process is created

Linux creates a process in two steps, and knowing them explains why your shell is the parent of everything you run. First the parent calls `fork`, which makes a near-identical copy of itself. Now two processes are running the same program. Then the child calls `exec`, which replaces its own program with a different one. The shell does exactly this when you press Enter after `ls`: it forks a copy of itself, the copy execs `/usr/bin/ls`, and the shell waits until the child finishes and reports its exit status.

That waiting matters for the zombies described below. A child that ends leaves behind a small record holding its exit status, and the parent is expected to collect it.

### Who the process runs as

Each process runs as a user and a group, which decides what it may do. A web server started by `systemd` usually runs as a dedicated account such as `www-data` on Debian and Ubuntu or `nginx` on Red Hat family systems. Because file permissions (module 10) apply to processes, that server can read only the files its account can read. When you see a process running as `root` that does not need to, treat it as worth a second look.

### The process states

At any moment a process is in one state, and `ps` and `top` show it as a letter:

| Letter | State | Meaning |
| --- | --- | --- |
| `R` | Running | Using the CPU now, or ready and waiting for a turn |
| `S` | Sleeping | Waiting for something, such as a network packet or a keypress, and can be woken |
| `D` | Uninterruptible sleep | Waiting inside the kernel, usually for disk or network storage, and cannot be interrupted |
| `T` | Stopped | Paused, for example by Ctrl+Z |
| `Z` | Zombie | Finished, but its parent has not collected its exit status |

On a healthy server almost everything is `S`, because most programs spend most of their time waiting. A sleeping process is not broken. Only a handful are `R` at any moment.

Two states deserve extra respect. A **zombie** has already finished. It uses no CPU and no memory, only a line in the process table holding its exit status, which the parent has not yet read with a call named `wait`. A few for a short time are normal. Many that stay mean the parent program has a bug. You cannot kill a zombie because it is already dead; you fix or restart its parent. A `D` process is stuck waiting for the kernel to finish something, so signals, even the strongest, have no visible effect until the wait ends. A pile of them usually points at a failing disk or an unreachable network share. Lesson 6 covers both in depth.

### Where the kernel shows all this

The kernel exposes each process as a folder under `/proc`, named by PID, for example `/proc/4321/`. These are not real files on disk. They are windows into the kernel's table, which is why `ps` and `top` need no special access to the kernel: they read `/proc`. You can read it yourself with ordinary commands such as `cat` and `ls`, and later in this module you will use it to see what a stuck process is waiting for. Because the folder exists only while the process does, it vanishes the moment the process ends.

### In practice

Show your own shell's PID, its parent and its state:

```bash
echo $$
ps -o pid,ppid,user,stat,cmd -p $$
```

`$$` expands to the PID of the current shell. The `-o` option chooses which columns `ps` prints. You will see your user name, a state of `Ss` (sleeping, and a session leader) and the shell as the command.

See the family tree on `web01`:

```bash
ps -ef --forest | head -20
```

The `--forest` option draws parent and child relationships with indentation, so you can see that `sshd` started your shell and your shell started `ps`.

Look at what the kernel knows about one process, here your shell:

```bash
ls -l /proc/$$/exe
head -10 /proc/$$/status
```

The first command shows a link to the program file the process is running. The second shows its name, state, PID and PPID.

Find processes in `D` or `Z` state:

```bash
ps -eo pid,ppid,stat,cmd | awk '$3 ~ /^[DZ]/'
```

### Common mistakes

- Trying to kill a zombie. Find its parent with `ps -o ppid= -p <PID>` and restart or fix that instead.
- Treating a high process count as a problem on its own. What the processes are doing matters more than how many there are.
- Assuming a sleeping process is broken. Most processes are asleep most of the time.
- Ignoring `D` state processes. They tell you the problem is below the process, in storage or the network.

### Key ideas

- A program is a file; a process is a running instance of it with its own memory and identity.
- Each process has a PID and a PPID, and the processes form a tree rooted at PID 1, which is `systemd`.
- A new process is made by `fork` (copy) and then `exec` (replace the program), which is why your shell is the parent of the commands you run.
- A process runs as a user and group, and that identity limits what it can do.
- The common states are `R`, `S`, `D`, `T` and `Z`. Most processes are in `S`.
- A zombie is dealt with through its parent, and a `D` process by fixing what it waits for.

### Key terms

- **Process**: a running instance of a program.
- **PID**: the process ID, a number identifying a process while it runs.
- **PPID**: the process ID of a process's parent.
- **Fork and exec**: how a new process is created and given its program.
- **Zombie**: a finished process whose parent has not collected its exit status.

## Lesson 2: Viewing processes with ps and top

On `web01` you now know what a process is, but you still cannot see them. You need a way to answer three questions fast: what is running, which of it is using the CPU and memory, and whether the machine is overloaded. Two tools answer most of them. `ps` takes a snapshot of the process list at one instant, and `top` is a live view that refreshes. This lesson shows how to read both, how to ask `ps` for exactly the columns you want, and how to interpret the load average at the top of `top`.

### ps: a snapshot you can shape

`ps` prints the processes that exist at the moment you run it. Run on its own it shows only processes from your own terminal, which is rarely what you want. The two common ways to list everything are `ps aux` and `ps -ef`. They come from two traditions (BSD and UNIX) and show slightly different columns, but both list every process. Pick one and stay with it.

`ps aux` shows the user, PID, `%CPU`, `%MEM`, the state in a column called `STAT`, and the command. `ps -ef` shows the user ID, PID, PPID and the command. If you need the parent, use `-ef`, or ask for it by name.

You can choose your own columns with `-o`. For example `ps -eo pid,ppid,user,%cpu,%mem,stat,cmd` prints just those, in that order. This is the form to remember, because you can build exactly the view you need for a ticket. `--sort` orders the rows: `--sort=-%mem` puts the biggest memory users first, and the minus sign means descending. Pipe the result to `head` to keep only the top few lines.

One detail causes real confusion. The `%CPU` that `ps` shows is the CPU time the process has used divided by how long it has existed. A script that ran flat out for ten minutes and has since gone idle still shows a high `%CPU`, and a process that has just started spinning shows a low one. So `ps` tells you who has been busy over a lifetime, not who is busy this second. For that you use `top`.

### Finding a process by name

When you know what you are looking for, `pgrep` is better than searching the full list. `pgrep nginx` prints the PIDs of processes whose name matches, and `pgrep -a nginx` also prints the full command. Many administrators use `ps aux | grep nginx` instead, but that output includes the `grep` command itself, and killing the wrong line is an easy mistake. With `pgrep` there is no such line. Add `-f` to match against the whole command line rather than only the program name, which you need for scripts such as `python3 report.py`, whose process name is just `python3`.

### top: a live view

`top` redraws the screen every few seconds, with the busiest processes first. The header has three parts worth reading. The first line shows how long the machine has been up and the **load average**. The second shows tasks by state: how many are running, sleeping, stopped and zombie. The CPU and memory lines follow. Below is the process table, with the same kind of columns as `ps`, but `%CPU` here is current use over the last refresh interval.

While `top` runs you control it with single keys. `P` sorts by CPU and `M` sorts by memory. `1` shows each CPU core on its own line instead of one combined line. `k` asks for a PID and a signal to send, and `h` shows help. `q` quits. Do not leave `top` running in a forgotten terminal on a busy production server; it costs a little each time it refreshes.

`top` can also run once without the interactive screen. `top -b -n 1` runs in batch mode for one iteration and prints to standard output, which is ideal for pasting a snapshot into a ticket. Some administrators install `htop`, a friendlier view, but it is not always present, so know `top`.

### Reading the load average

The load average is three numbers, for the last 1, 5 and 15 minutes. Each is an average count of processes that are either running on a CPU or waiting for one. Read them against the number of CPU cores, which `nproc` prints. On a server with 4 cores, a load of 4.0 means the cores are fully busy with nothing waiting. A load of 12 means that, on average, eight processes were queued for a core. On a 16-core server the same load of 4 is nothing to worry about.

The three numbers also show direction. If they read `9.1, 4.2, 1.5`, the load is rising fast: the last minute is far above the fifteen-minute figure. If they read `1.5, 4.2, 9.1`, the trouble is passing.

Linux has one quirk. It also counts processes in `D` state, those waiting on storage, as load. So a high load average with idle CPUs, shown in the CPU line of `top` as a high `wa` (waiting for I/O) value, points at slow storage and not at a busy CPU.

### In practice

On `web01`, check the load against the core count:

```bash
uptime
nproc
```

`uptime` ends with the three load numbers, and `nproc` prints the number of cores. If `uptime` reports `load average: 7.80, 6.10, 3.20` and `nproc` prints `4`, the server has been overloaded for several minutes.

Find the biggest consumers:

```bash
ps aux --sort=-%cpu | head -5
ps aux --sort=-%mem | head -5
```

The first line is the header, so these show the top four. Suppose the top CPU row is `deploy 2210 98.0 1.2 ... python3 /opt/reports/build_report.py`. That is your suspect, and its PID is 2210.

Check a service by name and see all its processes:

```bash
pgrep -a nginx
ps -u www-data -o pid,ppid,%cpu,%mem,stat,cmd
```

Capture a snapshot for the ticket:

```bash
top -b -n 1 | head -15
```

### Common mistakes

- Reading `%CPU` in `ps` as current use. It is an average over the process's lifetime. Use `top` for what is happening now.
- Running `ps aux | grep nginx` and acting on the `grep` line. Use `pgrep -a`.
- Panicking at a load average of 4 on a 16-core server. Compare load with the core count.
- Assuming high load always means a busy CPU. Check for `D` state processes and the `wa` figure.

### Key ideas

- `ps` is a snapshot and `top` is a live view; use both.
- `ps aux` and `ps -ef` both list every process. `-o` chooses columns and `--sort=-%cpu` or `--sort=-%mem` orders them.
- `ps` reports `%CPU` over the life of the process, while `top` reports current use.
- `pgrep -a` finds processes by name safely, and `-f` matches the whole command line.
- Load average is the average number of processes running or waiting, for 1, 5 and 15 minutes. Compare it with `nproc`.
- On Linux, load also counts processes in `D` state.

### Key terms

- **Snapshot**: the state at one moment, as `ps` gives.
- **Load average**: the average number of runnable and waiting processes over 1, 5 and 15 minutes.
- **%CPU and %MEM**: the share of CPU time and memory a process uses.
- **STAT**: the state column of `ps`.
- **pgrep**: a command that finds processes by name or other attributes.

## Lesson 3: Signals: SIGTERM, SIGKILL and kill

On `web01` the suspect is process 2210, the report script, which has used a full core for twenty minutes. You decide it must stop. The tool is `kill`, but the name is misleading, and using it badly can lose data or leave the system in a mess. This lesson explains what a signal is, which signals matter, why you try the gentle one first, and when stopping a process by hand is the wrong approach.

### What a signal is

A **signal** is a short message delivered to a process, either by the kernel or by another process. It carries no data, only a number that says what happened or what is being asked. When a signal arrives, the process interrupts what it was doing and handles it. For most signals a program can register its own handler, a piece of code that runs when that signal arrives, so it can react sensibly. If it has not registered one, the kernel applies a default, which for many signals is to end the process.

Every signal has a name and a number. The ones you need are these:

| Signal | Number | What it does |
| --- | --- | --- |
| `SIGHUP` | 1 | The terminal closed. Many daemons reuse it to mean "reload your configuration" |
| `SIGINT` | 2 | Interrupt. This is what Ctrl+C sends |
| `SIGKILL` | 9 | End the process immediately. Cannot be caught or ignored |
| `SIGTERM` | 15 | Please terminate. The default signal of `kill` |
| `SIGSTOP` | 19 | Pause the process. Cannot be caught |
| `SIGCONT` | 18 | Resume a paused process |

These numbers are the ones used on common architectures such as x86; the names are the same everywhere, so prefer names when you can. `kill -l` lists all of them on your system.

### Why SIGTERM comes first

Despite its name, the command `kill` only sends a signal. With no option it sends `SIGTERM`, a polite request to finish. A well-written program catches it, then does its shutdown: it saves work, closes files, removes its lock file, tells its child processes to stop and exits. That is the clean stop you want.

`SIGKILL` is different. The program is never told. The kernel ends the process on the spot, so nothing is flushed to disk, lock files stay behind, and child processes may be left running without a parent. A database killed this way has to recover when it next starts. Because it cannot be caught, it works even when the program is frozen or has ignored `SIGTERM`, which is why it is the last resort rather than the first. The same is true of `SIGSTOP`: neither can be intercepted, since the kernel acts on them directly without involving the program. Everything else, including `SIGTERM`, is a request the program is free to handle or ignore.

So the order is: send `SIGTERM`, wait a few seconds, check whether the process is gone, and only then send `SIGKILL` if it is not. People who go straight to `kill -9` are skipping the program's chance to leave things tidy.

### Sending signals

You give `kill` a signal and one or more PIDs. These are equivalent:

```bash
kill 2210
kill -TERM 2210
kill -15 2210
```

To send a different signal, name it: `kill -HUP 2210` or `kill -9 2210`. Ctrl+C in a terminal sends `SIGINT` to the foreground program, and Ctrl+Z sends `SIGTSTP`, a pause that the program may handle.

You can only signal processes that belong to you unless you are root. For other users' processes, use `sudo`. This protects users from each other. If you try to signal a process you do not own, `kill` answers `Operation not permitted`, and the process carries on. You can also send a signal to several PIDs in one command by listing them, separated by spaces, which is handy when a program has started a few helper processes.

### Signalling by name

When many processes belong to one program, `pkill` and `killall` send the signal by name. `pkill -f backup.py` matches against the whole command line, while `killall nginx` matches the exact process name. They are convenient and dangerous: a pattern such as `python` also matches every other Python script on a shared server. Always run `pgrep -a` with the same pattern first and read what it would match. Both commands use the same matching rules as `pgrep`, so what `pgrep` lists is exactly what `pkill` would signal. Reading the list takes five seconds and can save someone else's work.

### When not to use kill at all

If a process is a service managed by `systemd`, stopping it with `kill` can just make `systemd` notice and start it again, depending on how the unit is configured. Use `systemctl stop <service>` so that `systemd` knows you meant it. Treat PID 1 and database servers with the same care: send a signal only if you know how that program responds.

Finally, signals cannot fix a process in `D` state or a zombie. A `D` process does not react until the kernel finishes its wait, and a zombie is already dead. If `kill -9` appears to do nothing, check the state before sending it again.

### In practice

Stop the report script on `web01`, politely first:

```bash
kill 2210
sleep 5
ps -p 2210
```

If `ps` prints only the header, the process is gone. If the row is still there, force it:

```bash
kill -9 2210
```

Ask `nginx` to reload its configuration without dropping connections, using the oldest matching PID, which is the master process:

```bash
sudo kill -HUP $(pgrep -o nginx)
```

Check before a name-based kill, then send the signal:

```bash
pgrep -a -f build_report.py
pkill -TERM -f build_report.py
```

Practise safely with a harmless process:

```bash
sleep 300 &
kill %1
```

### Common mistakes

- Reaching for `kill -9` first. It skips cleanup and can corrupt data or leave lock files.
- Using `pkill python` on a shared server and stopping other people's scripts.
- Killing a systemd service by PID and being surprised when it returns. Use `systemctl`.
- Sending signals to a database or PID 1 without knowing how they react.
- Expecting `kill` to remove a zombie or free a `D` process.

### Key ideas

- A signal is a message to a process. `kill` sends one; it does not always kill.
- `SIGTERM` (15) asks a process to finish and lets it clean up. It is the default and always comes first.
- `SIGKILL` (9) cannot be caught, ends the process at once and skips cleanup. Use it only after `SIGTERM` fails.
- `SIGHUP` often means "reload configuration" for daemons, and `SIGSTOP` and `SIGCONT` pause and resume.
- `pkill` and `killall` work by name; check with `pgrep -a` first.
- Use `systemctl` for services, and expect no effect on `D` processes or zombies.

### Key terms

- **Signal**: a message sent to a process by the kernel or another process.
- **SIGTERM**: the polite request to terminate, number 15.
- **SIGKILL**: the forced termination that cannot be caught, number 9.
- **SIGHUP**: hang-up, often used to make a daemon reload its configuration.
- **Daemon**: a background service process.

## Lesson 4: Foreground, background, jobs, nohup

Suppose that instead of stopping the report script, you are the one who has to run it, and it takes an hour. You start it over SSH, then your laptop loses Wi-Fi, and when you reconnect the work is gone. Or you start it and realise you cannot type anything else until it finishes. Both problems come from how a shell handles running programs. This lesson explains foreground and background jobs, how to pause and resume them, why they die when you disconnect, and the three ways to make long work survive: `nohup`, a terminal multiplexer, and a proper service.

### Foreground and background

When you run a command normally, it runs in the **foreground**. It owns your terminal: its output appears there, your keyboard input goes to it, and you get your prompt back only when it ends. For a quick `ls` that is fine. For something that takes an hour it ties up your session.

Add an ampersand to run a command in the **background** instead:

```bash
./build_report.sh &
```

The shell prints a job number in brackets and the PID, for example `[1] 4410`, and returns your prompt at once while the program keeps running. Be aware that a background job still writes to your terminal, so its output can appear in the middle of whatever you are typing. Redirect its output (module 8) to a file to avoid this. A background job that tries to read from the keyboard is stopped by the shell until you bring it to the foreground.

### Moving jobs between the two

A running foreground command can be paused with Ctrl+Z, which sends it a stop signal and gives you the prompt back. The job is not ended; it is frozen, shown as `Stopped`. From there you have two choices. `bg` resumes it in the background, and `fg` brings it back to the foreground.

The shell numbers its jobs, and `jobs` lists them. You refer to one with a percent sign: `fg %2`, `bg %1`, `kill %1`. This is why `kill %1` in the last lesson worked on a job without needing its PID. Use `jobs -l` to include PIDs. Remember that jobs belong to one shell. A second terminal window has its own list, and `jobs` shows nothing from it. To see processes system-wide, use `ps`.

### Why jobs die when you disconnect

Each shell tracks its jobs. When your terminal goes away, whether you close the window or your SSH connection drops, the shell receives a hang-up signal, `SIGHUP`, and passes it on to its jobs. Most programs react to `SIGHUP` by exiting. This is sensible for a terminal session, and it is why that hour-long report died with your connection. The signal travels down the chain: the SSH session ends, the kernel signals the shell, and the shell signals every job it started. Background jobs are no exception, because `&` only gives you the prompt back; the job is still attached to that shell. Only programs that ignore the signal, or that were never attached to your shell, carry on.

### Three ways to survive a disconnect

The first is `nohup`, a command that starts another command with `SIGHUP` ignored:

```bash
nohup ./build_report.sh > /tmp/report.log 2>&1 &
```

The program keeps running after you log out. By default, `nohup` writes output to a file called `nohup.out`, but it is better to redirect it yourself as above, so you control where it goes and can read it later. If you forgot `nohup` and the job is already running, `disown -h %1` marks it so the shell will not send it the hang-up. Plain `disown` removes it from the job list, so `jobs` no longer shows it, but the process itself is unaffected and still appears in `ps`.

The second is a **terminal multiplexer** such as `tmux` or `screen`. It runs a session on the server that continues even when you disconnect. You reconnect and re-attach to the same screen, exactly as you left it. For long interactive work on a remote server, this is the better tool, because you can see the output and respond to prompts.

The third is not to use your shell at all. `nohup` and `&` are for one-off tasks. Anything that should always run, such as a service or a scheduled report, belongs in a `systemd` service or timer (later modules). It then restarts after a failure, writes to the system log and starts at boot. Using `nohup` as a service manager means no restart, no log and no start at boot.

### In practice

Start a job, pause it, resume it in the background and bring it back:

```bash
sleep 600
# press Ctrl+Z
bg
jobs
fg %1
```

After Ctrl+Z, the shell prints `[1]+  Stopped  sleep 600`. After `bg`, `jobs` shows it as `Running`. `fg %1` puts it back so Ctrl+C can end it.

Start the report so that it survives your disconnect, and check on it:

```bash
nohup ./build_report.sh > /tmp/report.log 2>&1 &
jobs -l
tail -f /tmp/report.log
```

From another session you can see it with `ps`, without `grep` matching itself, by writing the first letter in brackets:

```bash
ps -ef | grep '[b]uild_report'
```

### Common mistakes

- Starting a long job with `&` and then logging out. Use `nohup`, `tmux` or a `systemd` unit.
- Forgetting to redirect output, so a background job floods the terminal.
- Looking for another session's background jobs with `jobs`. It lists only the current shell's.
- Using `nohup` as a service manager. It will not restart on failure or start at boot.

### Key ideas

- A foreground job owns your terminal; `&` starts a job in the background.
- Ctrl+Z pauses a job, `bg` resumes it in the background and `fg` returns it to the foreground.
- `jobs` lists the current shell's jobs, which you name with `%1`, `%2` and so on.
- When the terminal closes, the shell sends `SIGHUP` to its jobs and most end.
- `nohup`, `disown -h` and `tmux` keep work alive; a systemd service is right for anything permanent.

### Key terms

- **Foreground job**: a job attached to your terminal.
- **Background job**: a job running while you keep using the shell.
- **nohup**: a command that runs another with `SIGHUP` ignored.
- **Job control**: the shell features (`&`, `jobs`, `fg`, `bg`) that manage jobs.
- **tmux**: a terminal multiplexer that keeps sessions alive after you disconnect.

## Lesson 5: Priorities with nice and renice

The report script on `web01` is not broken: the business needs it, and it simply uses all the CPU it can get. Stopping it is not an option, yet while it runs the website is slow. A better answer is to tell the system that the report is less urgent than the website, so the website wins whenever they compete. This lesson explains the scheduler, the nice value that expresses that preference, and the tools `nice`, `renice` and `ionice` that set it.

### How the CPU is shared

A server has a few CPU cores but often hundreds of processes. The **scheduler**, a part of the kernel, decides which process runs on which core at each moment, switching between them many times a second. A process that is asleep, waiting for the network, uses no CPU. When several are ready to run at once, they compete, and the scheduler divides time between them. This competition is called **contention**.

By default the scheduler treats processes about equally. A report script that never waits, because it is working flat out, and a web server handling short requests each receive a fair share. The web server's requests take longer than they should, because it gets only half of a busy core. You cannot make the CPU faster, but you can change the shares.

### The nice value

Every process has a **nice value** from -20 to 19, and most start at 0. It is a hint to the scheduler about how willing the process is to give way. The name helps you remember the direction: a higher number is nicer to others, so it gets less CPU when there is competition. A job at 19 is the most polite. A job at -20 is the most demanding.

Two details prevent surprises. First, nice only matters when the CPU is busy. On an idle server a process at 19 still runs at full speed, because nobody else wants the CPU. Nice is a way of ranking competitors, not a speed limit. Second, ordinary users may only make their own processes nicer. Giving a process a lower value than it had, in particular below 0, needs root, since it takes CPU away from others.

### Starting a command with a nice value

`nice -n 10 command` starts the command with its nice value raised by 10. With no `-n` option, `nice` uses 10. For work you know is heavy and not urgent, such as compressing a backup, a bigger value makes sense. The backup below takes longer than it would at full priority, but anything interactive on the machine keeps responding while it runs, and that trade is nearly always the right one for work nobody is waiting on. The largest value you can give is 19:

```bash
nice -n 19 tar czf /tmp/home-backup.tar.gz /home
```

### Changing a process that is already running

You often discover the problem after the process has started, which is what happened with the report. `renice` changes the value of a running process, identified by PID with `-p`:

```bash
sudo renice -n 15 -p 2210
```

You can then confirm it with `ps -o pid,ni,cmd -p 2210`, where `NI` is the nice value. In `top`, the same number appears in the `NI` column. Do not confuse it with the `PR` column, which is the kernel's resulting priority number, a different scale. The work continues, it is just less aggressive when competing, and the website recovers. Compare that with `kill`, which would have thrown away an hour of work.

### Disk priority is separate

Nice affects only the CPU. A backup can also saturate the disk, and the web server may wait for its files. `ionice` sets the I/O class of a command. `ionice -c 3 command` puts it in the idle class, so it uses the disk only when nothing else wants it. One caution: whether I/O priorities have any effect depends on the I/O scheduler in use (the manual page ties them to the CFQ scheduler), so test the effect and do not assume it. Neither nice nor `ionice` limits how much memory a process uses, and neither sets a hard cap on CPU. For firm limits per service, `systemd` and control groups are the tool, which later modules cover.

### When to use it

Typical uses are backups, compression, report generation, large `find` runs and `rsync` jobs on production servers during working hours. Use it when the work is legitimate and needs to finish but must not hurt interactive services. A good habit is to start any scheduled or manual heavy job with `nice` from the beginning, so you never have to chase it later, and to look at `top` afterwards to confirm the effect rather than assuming it. Do not use it to hide a bug: if a script is stuck in an infinite loop, lowering its priority only makes the problem quieter. Stop it.

### In practice

Run a backup with the lowest CPU and disk priority:

```bash
nice -n 19 ionice -c 3 tar czf /tmp/home-backup.tar.gz /home
```

Lower the priority of the report that is hurting `web01`:

```bash
ps aux --sort=-%cpu | head -3
sudo renice -n 15 -p 2210
ps -o pid,ni,cmd -p 2210
```

The last command should show `15` under `NI`. Watch `top` for a minute: the report's `%CPU` may stay high if nothing else wants the CPU, but the web server's response time should improve when traffic arrives.

### Common mistakes

- Using a negative nice value on a normal job. It can starve the rest of the system, and only root may do it.
- Expecting `nice` to cap CPU use. On a quiet server the process still uses everything it can.
- Confusing the nice value with `PR` in `top`.
- Using `kill` when `renice` would keep the work going.

### Key ideas

- The scheduler divides CPU time between competing processes.
- The nice value, from -20 to 19, ranks them: a higher number is nicer and gets less CPU under contention.
- Nice has no effect on an idle CPU and does not limit memory or disk use.
- `nice -n N command` starts a command with a nice value, and `renice -n N -p PID` changes a running one.
- Ordinary users can only raise the nice value of their own processes.
- `ionice -c 3` lowers disk priority, on I/O schedulers that honour it.

### Key terms

- **Nice value**: a number from -20 to 19 that hints at scheduling priority; higher is nicer.
- **renice**: changes the nice value of a running process.
- **Scheduler**: the kernel component that decides which process uses the CPU next.
- **ionice**: sets a process's disk I/O priority.
- **Contention**: competition between processes for a limited resource, such as CPU.

## Lesson 6: Process states D and Z and reading /proc/<pid>/status

The next morning `web01` is slow again, but this time the CPUs are idle. `top` shows a load average of 14 on four cores, yet nothing is using any CPU. Somewhere, processes are stuck. This lesson teaches you to recognise the two awkward process states, `D` and `Z`, to find out what a stuck process is waiting for, and to decide which problems can actually be fixed from the process side.

### D: uninterruptible sleep

A process in `D` state is waiting inside the kernel, almost always for input or output to finish: a read from a failing disk, a write to a network share such as NFS, or a response from a device. While it waits it normally cannot be interrupted, so signals, including `SIGKILL`, have no visible effect. That is why `kill -9` seems to do nothing: the process cannot act on the signal until the wait ends. The design is deliberate: the kernel must not abandon an operation halfway through, or it could corrupt data.

A single process in `D` for a moment is normal. Every disk read puts a process there briefly. The warning signs are the same PIDs staying in `D` for minutes, or many piling up at once. Because Linux counts `D` processes in the load average, a pile of them explains the puzzle on `web01`: a high load with idle CPUs. The cause is below the processes, in storage or the network, and the fix is to restore what they wait for, not to send more signals.

### Z: zombies

A zombie is a process that has exited but is still listed. When a process ends, the kernel keeps a small record of its exit status until the parent reads it with the `wait` call. Collecting it is called **reaping**. If the parent does not do this, the record stays as a zombie. It uses no memory or CPU, but it still holds a PID. A few are harmless. Thousands could use up the PID table, and a growing count shows a parent with a bug.

Since a zombie is already dead, no signal can kill it. Work on the parent. Find it with `ps -o ppid= -p <PID>`. Sending the parent `SIGCHLD` sometimes prompts it to reap its children. If it does not, restart the parent program. When a parent exits, `systemd` (PID 1) adopts its zombies and reaps them. Inside containers, an application running as PID 1 that never reaps children is a common cause of zombies; Docker's `--init` option adds a small init process that fixes this.

### Reading /proc for one process

Lesson 1 said the kernel shows each process under `/proc/<pid>/`. The most useful file is `status`, a readable summary. Its main fields are `Name`, `State` (shown as `D (disk sleep)` or `Z (zombie)`), `Pid`, `PPid`, `Uid`, `Threads`, `VmRSS` (memory held in RAM) and counters of context switches.

Other files tell you what a process is doing. `cmdline` holds the full command. `fd/` is a folder of links to every file the process has open, which shows which mount it may be stuck on. `wchan` names the kernel function where a sleeping process waits. `stack` shows the kernel call stack. It exists only if the kernel was built with `CONFIG_STACKTRACE`, and reading it needs a ptrace-level permission check, which in practice means root for another user's process. On a `D` process, these often point at NFS or a block device.

### Reading the STAT column

The `STAT` column of `ps` starts with the state letter, and extra characters add detail. `s` means session leader, `+` means in the foreground process group and `<` means high priority. So `Ss` is a sleeping session leader, and `D+` is a foreground process in uninterruptible sleep. The only part you must act on is the first letter; the rest is detail that helps you read the output. Learn to ignore the extra characters until you need them, and you will find `ps` output much easier to scan when you are looking for a `D` or `Z`. `ps` and `top` read the same `/proc` data, so they agree.

### What can be done about a stuck D process

First find out what it waits for, using `wchan`, `fd/` and `stack`. If the open files are on a network share, check the network and the server. A share mounted with the `hard` option waits forever for an unreachable server, by design, so that applications do not see corrupted writes. Restoring the server or network releases every waiting process at once. Forcing the mount away with `umount -f` or `umount -l` may free them, but it risks losing data, so do it only once you understand what the mount holds. Rebooting is the last resort for a process that cannot be released.

### In practice

List the processes in `D` or `Z`, with their parent and what they wait on, on `web01`:

```bash
ps -eo pid,ppid,stat,wchan:20,cmd | awk '$3 ~ /^[DZ]/'
```

Read the summary of one stuck process, here PID 4321:

```bash
grep -E '^(Name|State|Pid|PPid|Uid|Threads|VmRSS)' /proc/4321/status
```

See what it has open and where it sleeps:

```bash
sudo ls -l /proc/4321/fd
cat /proc/4321/wchan; echo
sudo cat /proc/4321/stack
```

If `fd/` shows files under `/mnt/reports` and `wchan` names an NFS function, you know to check the file server, not the process.

Find the parent of a zombie, here PID 5555, and check that it is alive:

```bash
ps -o pid,ppid,stat,cmd -p 5555
ps -o pid,stat,cmd -p "$(ps -o ppid= -p 5555)"
```

Count zombies, wait a minute and count again to see whether the number is growing:

```bash
ps -eo stat | grep -c '^Z'
```

### Common mistakes

- Running `kill -9` again and again on a `D` process. The signal takes effect only when the kernel wait ends, so check storage and the network.
- Trying to kill a zombie. It is already dead; deal with the parent.
- Treating a high load average as proof of a CPU problem without checking for `D` processes.
- Forcing an unmount of a network share without understanding the data risk.
- Reading `/proc/<pid>/stack` as a normal user and concluding there is nothing there. It needs root.

### Key ideas

- `D` is uninterruptible sleep: the process waits in the kernel, usually on storage, and signals have no visible effect until the wait ends.
- Many `D` processes raise the load average with idle CPUs. Fix the storage or network, not the processes.
- `Z` is a zombie: finished, but the parent has not collected its exit status. Fix or restart the parent.
- `/proc/<pid>/status` summarises one process; `wchan`, `fd/` and `stack` show what it waits on.
- `umount -f` and rebooting are last resorts.

### Key terms

- **Uninterruptible sleep (D)**: a kernel wait that ignores signals until it completes.
- **Zombie (Z)**: a finished process whose exit status has not been collected by its parent.
- **Reaping**: a parent collecting a child's exit status with `wait`, which removes the zombie.
- **/proc**: a virtual filesystem where the kernel exposes process and system information.
- **wchan**: the kernel function a sleeping process is waiting in.
