# Module 68: Process Internals and Tracing

A vendor binary hangs on startup, support has no source code, and the ticket is yours. This module teaches you to ask a running process what it is doing without reading its source. You start with the `/proc/<pid>` directory, learn to read system calls with `strace`, go one level deeper with `ltrace`, `gdb` and core dumps, understand why zombies and uninterruptible processes cannot simply be killed, and finish by finding disk space held by files that were deleted but are still open. Most commands here need root or `sudo` to inspect processes you do not own, and only trace systems you are authorised to administer.

## Lesson 1: /proc/<pid>: status, fd, maps, limits and stack

Imagine a vendor sends your team a program called `vendor-agent`. It starts, then sits there doing nothing, and the vendor's support line asks for a log file the program never wrote. You have no source code and no debugger yet, but you do have a running process, and Linux will tell you a great deal about any running process if you know where to ask. That place is the `/proc` directory. By the end of this lesson you will be able to read a process's state, command line, open files, memory map and limits, and explain what each one tells you.

### What /proc is and why it is always correct

The `/proc` directory looks like ordinary folders and files, but nothing in it is stored on a disk. It is a **virtual filesystem**: when you read a file there, the kernel builds the answer at that moment from its own data structures. That is why the numbers are never out of date, and why a file such as `/proc/4242/status` can show a size of zero bytes and still print a page of text.

Every running process has its own directory named after its **process ID**, or **PID**, the number the kernel gives each process. Suppose `vendor-agent` on a server called `app01` has PID 4242. Everything the kernel knows about it is under `/proc/4242`. You find the PID with `pgrep -a vendor-agent`, which prints matching PIDs together with their command lines. Because the directory is generated on demand, it disappears the moment the process exits. If a command fails with "No such file or directory" halfway through your investigation, the process probably ended, and that is a fact worth noting rather than a mystery.

### Reading status, cmdline, exe and cwd

Start with `status`, a readable summary. Four fields do most of the work. `State` shows what the process is doing, as a letter and a word: `R` running, `S` sleeping while it waits for something, `D` waiting inside the kernel in a way that cannot be interrupted, `T` stopped, and `Z` a **zombie** (an exited process whose parent has not yet collected its exit status). `PPid` is the PID of the parent process, which is how you find out who started it. `Threads` is the number of threads. `VmRSS` is the resident set size, the amount of physical memory the process is using right now.

The `cmdline` file holds the exact command and arguments that started the program. The items are separated by NUL bytes (a character with value zero) instead of spaces, so `cat` shows them run together. Convert them with `tr '\0' ' ' < /proc/4242/cmdline`. The `environ` file has the same layout for the environment variables the process started with. Only the process owner and root can read it, and it often contains passwords or tokens that were passed in through the environment, so treat it as sensitive.

Two entries are symbolic links, which are small files that point to another path. `exe` points to the program file that is running, and `cwd` points to the directory the process is currently working in. `readlink /proc/4242/exe` is the reliable way to learn which binary is really running, because a process can change the name it shows in `ps`. A program that claims to be `nginx` in `ps` but whose `exe` is `/tmp/.x/nginx` deserves a closer look.

### Open files and the fd directory

When a program opens a file, a network connection or a pipe, the kernel hands it a small number called a **file descriptor**. By convention 0 is standard input, 1 is standard output and 2 is standard error, and new descriptors start at 3. The `fd` directory lists them as symbolic links, one per descriptor. Reading `sudo ls -l /proc/4242/fd` might show `3 -> /var/log/vendor/agent.log`, `4 -> socket:[48213]` and `5 -> /etc/vendor/license.dat`. In one command you learn which files the program has open, which is often the answer to "where is it writing?" and "is it even reading the config I gave it?". You need root to read this directory for processes you do not own.

Descriptors are also the usual cause of the error "Too many open files". Each process has a limit on how many it may hold, and a service that opens connections without closing them eventually reaches it. Count what the process holds with `ls /proc/4242/fd | wc -l` and compare it with the limit, which is the next topic.

### Memory maps, limits and the kernel stack

The `maps` file lists the regions of memory the process has set aside: its own program code, its heap and stack, and every shared library it loaded. Each line gives an address range, the permissions (`r` read, `w` write, `x` execute) and, where there is one, the file behind the region. Running `grep libssl /proc/4242/maps` tells you which copy of a library the process actually loaded, which ends arguments of the form "it should be using the new version".

The `limits` file shows the resource limits that apply to this one process, for example `Max open files 1024 1048576`. The first number is the **soft limit**, which is what is enforced, and the second is the **hard limit**, the ceiling the soft limit may be raised to. When a service is hitting "Too many open files", this file shows the limit it truly has. That limit comes from where the process was started, and a service takes it from its systemd unit file (for example `LimitNOFILE=`) when it starts. Changing a limit in your own shell does not affect a service that is already running.

Finally, two files show where a *sleeping* process is stuck. `wchan` holds the name of the kernel function the process is waiting in, and `stack` holds the full chain of kernel functions it is inside. Reading `stack` needs root, and on some kernels it is not available at all. A process whose stack shows an NFS function is waiting on a network file share; one inside a block-layer function is waiting on a disk. You will use this again when you meet uninterruptible processes in lesson 4.

If a process has several threads, each one has its own directory under `/proc/4242/task/`, named by thread ID, with the same files inside.

### In practice

You are asked why `vendor-agent` on `app01` does nothing after starting. First identify it and read the basics:

```bash
pgrep -a vendor-agent
PID=4242
grep -E 'State|PPid|Threads|VmRSS' /proc/$PID/status
tr '\0' ' ' < /proc/$PID/cmdline; echo
readlink /proc/$PID/exe /proc/$PID/cwd
```

The first command prints the PID and command line. The `grep` line prints four fields from the status file. The next prints the arguments with spaces instead of NUL bytes, and `readlink` prints the real binary and working directory. If `State` is `S` and the process uses almost no memory, it is waiting for something, so look at what it has open and what limits apply:

```bash
sudo ls -l /proc/$PID/fd
grep -i 'open files' /proc/$PID/limits
ls /proc/$PID/fd | wc -l
```

Suppose the listing ends with `7 -> socket:[48213]` and no file under `/etc/vendor/`. The process never opened its configuration, and the arguments from `cmdline` probably point at the wrong path. If the count printed by `wc -l` equals the soft limit, you have found a descriptor leak instead. To see where it sits inside the kernel:

```bash
cat /proc/$PID/wchan; echo
sudo cat /proc/$PID/stack
```

### Common mistakes

- Forgetting that a process can exit between commands. If `/proc/$PID` vanishes, the process ended; check its exit status or the logs instead of retrying.
- Pasting `/proc/<pid>/environ` into a ticket. It often contains passwords and tokens.
- Trusting `cmdline` alone. A process can rewrite its own title, so confirm what is running with `readlink /proc/$PID/exe`.
- Raising a limit in your shell and expecting a running service to change. A service reads its limits from its unit file when it starts, so change the unit and restart it.
- Running these commands as an ordinary user and concluding that `fd` or `stack` is empty. Without root you can only read your own processes.

### Key ideas

- `/proc` is a virtual filesystem. Reading a file there asks the kernel for live data, and every process has a directory named after its PID.
- `status` gives the state, parent, threads and memory; `cmdline` and `environ` give the arguments and environment; `exe` and `cwd` show the real binary and working directory.
- `fd` lists the files, sockets and pipes a process has open, `maps` the memory regions and loaded libraries, and `limits` the soft and hard resource limits.
- `wchan` and `stack` show where a sleeping process is waiting inside the kernel.
- The `State` letters are `R` running, `S` sleeping, `D` uninterruptible sleep, `T` stopped and `Z` zombie.

### Key terms

- **/proc**: virtual filesystem that exposes live kernel and process data.
- **PID**: process ID, the number that names a process.
- **File descriptor (fd)**: a number a process uses to refer to an open file, socket or pipe.
- **Symbolic link**: a small file that points to another path, such as `exe` pointing to the running program.
- **Soft and hard limit**: the enforced value of a resource limit, and the ceiling it can be raised to.
- **Kernel stack**: the chain of kernel functions a process is currently inside.
- **wchan**: "wait channel", the kernel function a sleeping process waits in.

## Lesson 2: System calls and strace for hangs and permission denied

In the last lesson you saw what `vendor-agent` has open, but not what it is trying to do. The program may be failing quietly, retrying forever or waiting on something, and its own log says nothing. This lesson teaches you to watch the one place where a program cannot hide: its conversation with the kernel. You will learn what a system call is, how to read `strace` output, and how to spot a permission error or a hang in it.

### Why every action goes through the kernel

A normal program cannot touch a disk, a network card or another process directly. Only the kernel can, so a program asks it. Each request is a **system call**, often shortened to *syscall*. Opening a file is `openat`, reading is `read`, creating a network connection is `connect`, and waiting for another thread to release a lock is `futex`. Whatever language the program is written in, whatever it prints in its log, these calls are what it actually does.

That is why tracing is so useful when you have no source code. The program may say "starting up", but the system calls say whether it found its configuration file, whether it was allowed to read it and whether it reached the server it was supposed to talk to.

### Reading strace output

`strace` runs a program, or attaches to one that is already running, and prints every system call with its arguments and its result. A typical line looks like this:

```
openat(AT_FDCWD, "/etc/vendor/agent.conf", O_RDONLY) = -1 ENOENT (No such file or directory)
```

Read it from left to right. The call is `openat`, the arguments say "open this path for reading", and after the equals sign comes the result. A successful `openat` returns a file descriptor, a small number such as 3. A failed one returns `-1` followed by an **errno**, an error code with a short name and a message. That single line already explains a failure: the program looked for `/etc/vendor/agent.conf` and it does not exist.

A handful of error names cover most problems. `ENOENT` means the file or directory does not exist. `EACCES` means permission denied by the file's permissions, and `EPERM` means the operation is not permitted at all, which is often a missing capability or a security policy. `ECONNREFUSED` means the address was reachable but nothing is listening on that port. Learn these four and you can read most traces.

One warning before you rely on `ENOENT`. Programs often search several locations on purpose, trying `/usr/local/lib`, then `/usr/lib` and so on, and the first misses are normal. Look for the failure that happens immediately before the program gives up or prints its error, not for the first failure in the file.

### Spotting a hang

A hung program shows up as the last line of the trace, with no result after it. `strace` prints the call before the kernel finishes it, so a call that never returns leaves its line unfinished:

```
connect(5, {sa_family=AF_INET, sin_port=htons(8443), sin_addr=inet_addr("10.20.0.15")}, 16
```

This tells you the process is blocked trying to connect to 10.20.0.15 on port 8443 and the server is not answering. The next step is to test that address from the host, not to reinstall the binary. A last line of `futex(` means a thread is waiting for another thread to release a lock, which points to a deadlock inside the program. A last line of `read(0,` means it is waiting for input on standard input, which in a service started by systemd usually means nobody will ever type it.

### Choosing options so the output is useful

Run the program under strace with options that fit the question:

| Option | What it does |
| --- | --- |
| `-f` | Follow child processes and threads. Without it you may see only the parent while the real work happens in a child. |
| `-tt` | Print a timestamp on each line, so you can see where the pauses are. |
| `-T` | Show the time spent inside each call, in angle brackets at the end of the line. |
| `-o file` | Write the trace to a file instead of the screen. |
| `-p PID` | Attach to a running process instead of starting a new one. |
| `-e trace=%file` | Show only calls that use file names. `%network` shows only network calls. |
| `-c` | Count calls and time instead of printing each one, and print a summary table at the end. |

A full trace of even a small program runs to thousands of lines, so you rarely read it top to bottom. Write it to a file and search it, or filter it at the source with `-e`. The `-c` summary is a quick way to see where a slow program spends its time: if one call dominates the table, that is where to look.

Tracing has a cost. `strace` stops the process at every system call, so the program can run many times slower while it is attached. That is fine on a test host. On a busy production system, trace deliberately and detach with Ctrl-C when you have what you need.

Some systems also limit who may attach. The Yama security module has a setting in `/proc/sys/kernel/yama/ptrace_scope`. At the common default of 1, a process may only trace its own descendants, so attaching to a process you did not start needs root.

### In practice

Back to `vendor-agent`, which exits at once with the message "cannot start". Start it under strace and search for failures:

```bash
strace -f -tt -T -o /tmp/trace.txt ./vendor-agent --start
grep -E 'EACCES|ENOENT|EPERM' /tmp/trace.txt | tail
```

If the last lines show `openat(AT_FDCWD, "/var/lib/vendor/state.db", O_RDWR) = -1 EACCES (Permission denied)`, the service account cannot write its state file. You then check ownership with `ls -l /var/lib/vendor` and fix it with `chown`, rather than guessing. For a program that is already hung, attach to it:

```bash
sudo strace -f -p $PID
```

Watch the last line, and press Ctrl-C to detach. To see only what a program does on the network, or to find which calls cost the most time:

```bash
strace -e trace=%network ./vendor-agent
strace -c ./vendor-agent
```

### Common mistakes

- Tracing without `-f`, then seeing almost nothing because the work happens in a child process.
- Reading every line. Search for the final blocked call or the failure just before the program gives up.
- Treating an `ENOENT` on a library or config search path as the bug, when the program was probably trying alternatives in order.
- Leaving `strace` attached to a production process. Detach when you are finished.
- Pasting a trace into a ticket without checking it for secrets, which can appear in file names and arguments.

### Key ideas

- A system call is a request from a program to the kernel. Everything a program does to files, networks and other processes goes through one.
- `strace` prints each call with its arguments and result. A failure shows `-1` and an error name such as `ENOENT`, `EACCES`, `EPERM` or `ECONNREFUSED`.
- A hang is the last line of the trace with no result: the process is blocked inside that call.
- Use `-f` to follow children, `-tt` and `-T` for timing, `-o` to save, `-e trace=%file` or `%network` to filter and `-c` for a summary.
- Tracing slows the target, and `ptrace_scope` can restrict attaching to processes you did not start.

### Key terms

- **System call**: a request from a program to the kernel.
- **strace**: tool that prints a process's system calls.
- **ptrace**: the kernel facility that debuggers and tracers use.
- **errno**: the error code returned by a failed call, shown by name such as `EACCES`.
- **futex**: a call that threads use to wait for and signal locks.

## Lesson 3: ltrace, gdb attach and core dumps with coredumpctl

Sometimes the system calls look healthy and the program is still stuck, or it crashes with the message "Segmentation fault" and nothing else. `strace` only sees the border between the program and the kernel. To see what happens inside the program, you need tools that look at the libraries it calls and at the chain of functions it is running. This lesson covers `ltrace`, the GNU debugger `gdb` and core dumps, and shows how to get useful answers even from a program you have no source code for.

### Library calls and ltrace

Most programs do not make system calls directly. They call functions in **shared libraries**, files of ready-made code that many programs use. The standard C library, `libc`, provides `malloc` for memory, `getaddrinfo` for looking up names in DNS, and hundreds more. Those functions in turn make the system calls you saw in the last lesson. The lookup `getaddrinfo("db01.example.com")` might become several `socket`, `sendto` and `recvfrom` calls, which are far harder to recognise in a strace than the one library call that caused them.

`ltrace` prints library calls the way `strace` prints system calls. Running `ltrace -f -tt ./vendor-agent` follows child processes and adds timestamps. If the trace ends in `getaddrinfo("license.vendor.example", ...` with no result, the program is waiting on a name lookup, so the problem is DNS and not the program. `ltrace` works on programs that load their libraries dynamically, which most do, and it may not be installed by default. It cannot see calls from a statically linked program, which carries its libraries inside itself.

### Attaching a debugger to a running process

A **debugger** lets you stop a program and look inside it. `gdb`, the GNU debugger, can attach to a process that is already running. The most useful thing to ask is for a **backtrace**: the chain of functions the program was in when you stopped it, with the innermost function first. Each line is one function that called the next one down. Reading from the top tells you where the program is stuck, and reading downwards tells you how it got there.

Without the program's source you can still get value. The binary may be **stripped**, which means the names of its own functions were removed to save space, so its own frames show as raw addresses. But the library functions it calls keep their names. A backtrace that includes `getaddrinfo` and `__poll` tells you the program is stuck waiting for a DNS answer, whatever the program's own functions are called. If the vendor supplies a build with **debug symbols** (the extra information that maps addresses to function names and source lines), the backtrace becomes far more readable.

Attaching stops the process while gdb is connected, so a production service is paused for as long as you look. Take the backtrace in batch mode so the pause is short, and let it go at once:

```bash
sudo gdb -p $PID -batch -ex 'thread apply all bt'
```

The `-p` option attaches to the PID, `-batch` makes gdb run the command and exit, and `thread apply all bt` prints a backtrace for every thread. Exiting detaches and the process continues.

### Core dumps: a snapshot of a crash

A crash is harder than a hang because the process is gone before you can look at it. A **core dump** solves that. When a process crashes from a signal such as `SIGSEGV` (it touched memory it should not have), the kernel can write the contents of its memory to a file. You can open that file in gdb later, as if you had been attached at the moment of the crash, and read the backtrace.

Whether you get one depends on two settings. The first is the process's core file size limit, which is often zero. In a shell, `ulimit -c unlimited` allows dumps for programs started from that shell. The second is `/proc/sys/kernel/core_pattern`, which tells the kernel what to do with a dump. If it begins with `|`, the kernel pipes the dump to a program. On a systemd system it usually starts with `|/usr/lib/systemd/systemd-coredump`, which stores each dump with its details and compresses it. If the pattern is a plain file name, the dump is written into the process's working directory.

On such a system the `coredumpctl` command is how you find and open dumps. `coredumpctl list` shows recent crashes with their times, PIDs and signals, `coredumpctl info vendor-agent` prints the details of the latest one for that program, including the signal and a stack trace if debug information is available, and `coredumpctl debug vendor-agent` opens the dump in gdb. Once inside, `bt` prints the backtrace and `info sharedlibrary` lists the libraries the process had loaded.

A core dump is a copy of everything in the program's memory at the moment it crashed. That can include passwords, keys and customer data. Store dumps with restricted permissions, delete them when the investigation ends, and send one to a vendor only with the owner's approval.

### In practice

`vendor-agent` crashes on `app01` roughly once a day with no log message. First check that dumps are being collected, then look at the latest:

```bash
cat /proc/sys/kernel/core_pattern
coredumpctl list vendor-agent
coredumpctl info vendor-agent
```

If `core_pattern` starts with `|/usr/lib/systemd/systemd-coredump`, systemd is collecting dumps and `list` shows each crash with `SIGSEGV`. Open the newest in gdb, print the backtrace and note the top frames:

```bash
coredumpctl debug vendor-agent
```

Suppose the top frames are in `libssl.so.3` called from the agent's own addresses. You now know the crash happens while it handles a TLS connection, which is something you can pass to the vendor with the library version from `info sharedlibrary`. If instead the agent is merely hung, take a live backtrace as shown earlier and look for library functions that name the thing it waits for.

### Common mistakes

- Leaving gdb attached to a production service. The process stays paused until you quit gdb.
- Expecting readable function names from a stripped binary. Ask the vendor for a build with symbols if the backtrace is not useful.
- Finding no core dump because the size limit is zero, the filesystem is full or `core_pattern` points somewhere unexpected.
- Sharing a core file outside the company without checking what data it contains.
- Using `ltrace` on a statically linked program and concluding that it makes no library calls.

### Key ideas

- Programs call functions in shared libraries, and those functions make system calls. `ltrace` shows the library calls, which are easier to read.
- `gdb` can attach to a running process and print a backtrace, the chain of functions leading to the present point. Attaching pauses the process.
- A stripped binary shows addresses for its own code, but library function names still reveal what it waits for.
- A core dump is a saved copy of a crashed process's memory. On systemd systems `coredumpctl list`, `info` and `debug` find and open them.
- Core dumps can contain secrets and must be protected.

### Key terms

- **Shared library**: a file of code that many programs load, such as libc.
- **ltrace**: tool that prints a program's calls into shared libraries.
- **gdb**: the GNU debugger.
- **Backtrace**: the list of functions leading to the current point in a program.
- **Debug symbols**: information that maps addresses in a binary to function names and source lines.
- **Core dump**: a saved copy of a crashed process's memory.
- **coredumpctl**: command to list and inspect core dumps collected by systemd.

## Lesson 4: Zombies, D-state processes and why kill -9 does not help

Sooner or later you will find a process that will not die. You run `kill`, then `kill -9`, and it is still in the list. Administrators often conclude that Linux is broken, but two specific process states explain almost every case, and each one fails to respond to `kill` for a different reason. This lesson teaches you to recognise zombie processes and uninterruptible sleep, to understand why signals do nothing there, and to fix the real cause instead.

### How a process ends and who is told

When a process finishes, it does not vanish entirely. The kernel keeps a small record, containing its exit status and a few usage figures, until the process's **parent** (the process that started it) has asked for it. The parent does so with a system call named `wait`. That is how a shell knows whether the command you ran succeeded: it reads the exit status that `wait` returns. Once the parent has collected the record, the kernel removes it and the process is gone for good.

Between the exit and the collection, the process is a **zombie**. It shows `Z` in the state column and `<defunct>` after its name in `ps`. A zombie has already finished: it holds no memory, uses no CPU and runs no code, and only its tiny record remains. That is why you cannot kill it. A signal is a message to a running process, and there is nothing running to receive it.

The fix lies with the parent. If the parent is working normally, it will collect the status soon enough and a zombie that appears for a moment is harmless. A zombie that stays means the parent is buggy, hung or ignoring its children. Restarting or fixing the parent solves it. If the parent exits, the orphaned zombie is adopted by process 1 (`systemd` on most systems), which collects the record at once. A few lingering zombies cost nothing, but a program that creates thousands without reaping them can fill the process table, and then the system cannot start new processes.

### Uninterruptible sleep: the D state

The second state looks similar from outside but is a different problem. A process in state `D`, **uninterruptible sleep**, is alive and is waiting inside the kernel for an operation to finish, usually input or output on a disk or a network file share. While it is in that call, the kernel does not deliver signals to it. `SIGKILL` (`kill -9`), the signal that normally cannot be ignored, is queued and takes effect only when the call returns. If the disk or server never answers, the call never returns, and neither does your signal.

The kernel does this on purpose. Some operations must not be abandoned halfway, because that would leave data or kernel structures in an inconsistent state. Normally the wait lasts milliseconds and nobody notices. It becomes visible when the thing the process waits for has failed: a dead NFS server, a failing disk, a storage path that has dropped. A **hard** NFS mount, the default, retries forever by design, so a lost server leaves every process that touches it stuck in `D`.

Processes in `D` state count towards the **load average** even though they use no CPU. That explains a common puzzle: the server feels frozen and `uptime` reports a load of 40, yet `top` shows the CPUs idle. Count the D-state processes before you look for a CPU hog.

### Diagnosing which one you have

List the processes in either state together with what they are waiting for:

```bash
ps -eo pid,ppid,stat,wchan:32,cmd | awk '$3 ~ /^[ZD]/'
```

The `ps` columns are the PID, the parent PID, the state, the kernel function the process waits in and the command. The `awk` filter keeps the rows whose state begins with `Z` or `D`.

For a zombie, look up its parent with the PPID, then check what the parent is and what it is doing. The cause is almost always in the parent. For a D-state process, look at the cause rather than the process. `sudo cat /proc/$PID/stack` shows the kernel function it is inside, which, as you saw in lesson 1, tells you whether it is an NFS call or a disk operation. `dmesg` and `journalctl -k` show the kernel's messages, such as storage errors or "task blocked for more than 120 seconds", and `mount | grep nfs` followed by a test read from the share shows whether a server is dead. As root you can ask the kernel to log every blocked task:

```bash
echo w | sudo tee /proc/sysrq-trigger
dmesg | tail -n 50
```

The first command writes `w` to the magic SysRq trigger, which prints all tasks in uninterruptible sleep, with their stacks, into the kernel log. The second reads the end of that log. The magic SysRq interface can be disabled by configuration, in which case the write has no effect.

### Fixing the cause

Fix the thing the process waits for. Bring the NFS server or the network path back, and the stuck calls complete and the processes carry on or exit. Replace or repair a failing disk. If a dead NFS server will not return, `umount -f` forces the unmount and `umount -l`, a lazy unmount, detaches the mount point immediately and cleans up later. Both have consequences: processes using the share may fail with errors and unwritten data can be lost, so decide that on purpose. If nothing frees the processes, a reboot is the last resort, not the first.

### In practice

On `app01`, users report that the file share is frozen and `uptime` shows a load of 38 on an idle machine. You list the states:

```bash
ps -eo pid,ppid,stat,wchan:32,cmd | awk '$3 ~ /^[ZD]/'
```

Thirty-odd lines show `D` with a wait channel containing `nfs`. You run `mount | grep nfs`, see the share from `fs01`, and confirm with `ping fs01` that the server is down. Killing the processes would achieve nothing. Once the server is back, the calls complete and the load falls. Separately, a monitoring agent shows `Z` with `<defunct>` after its name. Its PPID points at a wrapper script, and the fix is to repair that script so that it collects its children.

### Common mistakes

- Sending `kill -9` repeatedly to a zombie or a D-state process. It cannot work and hides the real problem.
- Killing the parent of many zombies without checking what the parent is. It may be your database or a supervisor.
- Ignoring a high load average because the CPUs look idle. Count the D-state processes.
- Mounting NFS as `hard` without understanding it. Hard mounts retry forever, which is why processes block.
- Forcing an unmount without telling the owners of the data on it.

### Key ideas

- A parent must call `wait` to collect a finished child's exit status. Until it does, the child is a zombie (state `Z`).
- A zombie is already dead, so it cannot be killed. Fix or restart its parent; when the parent exits, process 1 reaps the zombie.
- State `D` is uninterruptible sleep: the process waits in the kernel for I/O, and signals, including `kill -9`, act only when the call returns.
- D-state processes add to the load average without using CPU.
- Diagnose with `ps`, `/proc/PID/stack`, `dmesg` and `journalctl -k`, and fix the disk, server or network the process waits for.

### Key terms

- **Parent process**: the process that started another process and is responsible for collecting its exit status.
- **Zombie process**: an exited process whose parent has not yet collected its exit status.
- **wait**: the call a parent makes to collect a child's exit status.
- **Uninterruptible sleep (D state)**: a state where a process waits in the kernel and cannot be woken by signals.
- **SIGKILL**: signal 9, which cannot be caught or ignored but is delivered only when the process can receive it.
- **Load average**: a measure of how many processes are running or waiting to run, including those in D state.
- **Reaping**: removing a zombie's record by collecting its status.

## Lesson 5: Open files and deleted-but-open space with lsof

One of the most common storage puzzles in Linux runs like this. Monitoring alerts that `/var` is 100% full. You run `du` and add up the big directories, and they come to a fraction of the disk. Somewhere, gigabytes are used by something you cannot see. This lesson explains why that happens, teaches you to find the hidden space with `lsof`, and shows how to free it safely, often without restarting anything.

### Names, data and open descriptors

To see the puzzle, you need to know what "deleting a file" does. On a Linux filesystem, a file's data and its name are separate things. The data lives in blocks on disk and is described by an **inode**, a record holding the file's size, owner, permissions and where its blocks are. A name in a directory is just an entry that points at an inode. When you run `rm`, you remove that entry, and the kernel lowers the inode's **link count**, the number of names pointing to it.

The blocks are freed only when two things are true: the link count is zero and no process still has the file open. If a process holds a file descriptor for it, the blocks stay allocated. A program that opened `/var/log/vendor/agent.log` at start-up and kept it open will carry on writing to it after somebody runs `rm` on it. The name is gone from the directory, but the data keeps growing, and no tool that walks directories will ever find it.

This is why `df` and `du` disagree. `df` asks the filesystem how many blocks are in use, which includes the hidden ones. `du` walks directories and adds up the files it can reach by name, so it cannot see deleted files. A large gap between them is the sign of deleted-but-open files.

### What lsof shows

`lsof`, "list open files", prints every file that processes have open: regular files, directories, sockets, pipes and libraries. On Linux, almost everything is a file, so it is the tool for questions such as "which process has this open?" and "what is using this port?". Each row shows the command, the PID, the user, the descriptor, the type, the size and the name. If a file was deleted, `lsof` shows its old name followed by `(deleted)`.

Run it with `sudo`. Without root, you see only your own processes, and a missing result may only mean you were not allowed to look. Two options appear in nearly every command: `-n` stops `lsof` converting IP addresses into host names and `-P` stops it converting port numbers into service names, and both make it faster.

To find deleted-but-open files directly, use `+L1`. The `+L` option selects files by link count, and `+L1` means "link count less than one", which is exactly the files that have lost every name:

```bash
sudo lsof +L1
```

### Freeing the space

You have several choices, and the right one depends on the process. The best fix is to make the process let go of the file and open a new one. Many daemons reopen their log file when they receive `SIGHUP`, or have a reload command. Restarting the service also works but interrupts it.

If you cannot restart the service, you can empty the file through `/proc`. The file is still reachable as a symbolic link at `/proc/<pid>/fd/<number>`, and truncating through that link frees the blocks while the process keeps its descriptor:

```bash
sudo ls -l /proc/$PID/fd | grep deleted
sudo truncate -s 0 /proc/$PID/fd/7
```

The first command lists descriptors pointing at deleted files and shows the number, 7 in this example. The second sets that file's size to zero. Do this for log files only. Truncating a database file or anything the program needs to read back would corrupt it.

The lasting fix is to stop the problem repeating. Log files should be rotated by `logrotate`, which renames a log, tells the program to reopen it and compresses the old copy, and never deletes a file the program is still writing. To empty a log you want to keep using, truncate it with `truncate -s 0 file` instead of `rm`.

### Other uses of lsof

The same tool answers several everyday questions. `sudo lsof -i :443` shows which process is listening on or using TCP port 443. `sudo lsof -p $PID` shows everything one process has open, which is lesson 1's `fd` directory with more detail. `sudo lsof +D /var/log` lists open files below a directory. This option walks the whole tree, so it is slow on a huge one and you should narrow the path first. `sudo fuser -vm /mnt/data` shows who is using a mount point, which is the answer when `umount` says "target is busy".

### In practice

The alert says `/var` is full. You compare the two views:

```bash
df -h /var
sudo du -xh --max-depth=1 /var | sort -h | tail
```

`df` reports 48 GB used on a 50 GB filesystem, while `du` accounts for only 6 GB. The 42 GB gap points at deleted files. You look for them:

```bash
sudo lsof +L1
```

The output shows `vendor-agent`, PID 4242, holding `/var/log/vendor/agent.log (deleted)` on descriptor 7, size 41 GB. A colleague deleted the file the day before. You confirm with `sudo ls -l /proc/4242/fd | grep deleted`, free the space with `sudo truncate -s 0 /proc/4242/fd/7`, and run `df -h /var` again to see it drop. Then you add a `logrotate` rule for the agent so that it does not return. If writes still fail while `df` shows free space, check `df -i`: the filesystem may have run out of inodes instead of blocks.

### Common mistakes

- Deleting a large log with `rm` instead of truncating it, then wondering why free space does not change.
- Truncating the descriptor of a process you do not understand, such as a database file. Do this only for logs.
- Running `lsof` without `sudo` and seeing only your own processes.
- Using `lsof +D` on a huge tree, which is slow. Narrow the path first.
- Forgetting that a filesystem can also run out of inodes. Check `df -i` when `df` shows free space but writes fail.

### Key ideas

- A file's data stays on disk until its link count is zero and no process has it open. `rm` removes only the name.
- `df` counts allocated blocks and `du` counts files reachable by name, so a big gap means deleted-but-open files.
- `sudo lsof +L1` lists files with no remaining names, and shows `(deleted)` against them.
- Free the space by making the program reopen its log, by restarting it, or for logs by `truncate -s 0 /proc/PID/fd/N`.
- `lsof` also answers who is using a port (`-i`), what a process has open (`-p`) and what blocks an unmount.

### Key terms

- **lsof**: tool that lists open files and the processes using them.
- **Inode**: the filesystem record that describes a file and where its data is.
- **Link count**: number of names that point to an inode; `lsof +L1` finds files with none left.
- **Deleted-but-open file**: a file whose name is gone but whose data stays until the last descriptor closes.
- **logrotate**: tool that rotates and compresses log files on a schedule.
