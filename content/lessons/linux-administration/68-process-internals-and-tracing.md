# Module 68: Process Internals and Tracing

A vendor binary hangs on startup, support has no source code, and the ticket is yours. This module teaches you to ask a running process what it is doing without reading its source. You start with the `/proc/<pid>` directory, learn to read system calls with `strace`, go one level deeper with `ltrace`, `gdb` and core dumps, understand why zombies and uninterruptible processes cannot simply be killed, and finish by finding disk space held by files that were deleted but are still open. Most commands here need root or `sudo` to inspect processes you do not own, and only trace systems you are authorised to administer.

## Lesson 1: /proc/<pid>: status, fd, maps, limits and stack

When a program misbehaves, `ps` tells you little more than its name, its state and how much CPU it has used. The kernel knows far more: which files the program has open, which libraries it loaded, what limits apply to it, even which kernel function it is waiting inside. All of this is published in a directory named after the process, under `/proc`. By the end of this lesson you will be able to find a process, read its identity, open files, limits and memory map, and see where a stuck process is waiting. The running example is a vendor program called `vendor-agent` that fails with "Too many open files".

### What /proc is and why it is always current

Every running process has a number, its **process ID** or **PID**. For each one, the kernel provides a directory `/proc/<pid>`, so process 4242 is described under `/proc/4242`. This directory is not stored on disk. `/proc` is a **virtual filesystem**: when you read a file there, the kernel produces the answer at that moment from its own data. That is why the content is always current and why the files show a size of zero. It also means the directory vanishes the instant the process exits, so if a command suddenly says "No such file or directory" for a path that worked a second ago, the process has probably ended.

You find the PID with `pgrep -a vendor-agent`, which prints the PID and full command line of every process whose name matches. From here on, the examples use `PID=4242` as a shell variable so you can paste each command.

### Who the process is and what it was started with

The file `status` is a readable summary. The lines you will use most are `State`, `PPid` (the parent's PID), `Uid` (the user it runs as), `Threads` (how many threads it has) and `VmRSS` (the amount of physical memory it currently occupies). The `State` field uses a letter: `R` for running, `S` for sleeping while it waits for something, `D` for uninterruptible sleep, `T` for stopped and `Z` for a zombie. Lesson 4 explains the last two special cases.

Two more files record how the process was started. `cmdline` holds the exact command and arguments, and `environ` holds its environment variables. In both files the items are separated by NUL bytes, which is why the examples pass them through `tr '\0' ' '` to turn them into readable text. The kernel decides who may read `environ` with the same permission check it uses for attaching a debugger, which in practice means the process's owner and root. You should treat it as sensitive, because programs often receive passwords and tokens through the environment.

The entries `exe` and `cwd` are symbolic links: `exe` points to the program file being executed and `cwd` to its current working directory. Prefer `readlink /proc/$PID/exe` over `cmdline` when you need to be sure which binary is running, because a process can change the name it displays but cannot change what `exe` points to.

### Open files and limits

On Linux, a **file descriptor** is a small number a process uses to refer to something it has open. It might be a regular file, a network socket or a pipe. The directory `fd/` contains one symbolic link for each descriptor, pointing to what it refers to, so `sudo ls -l /proc/$PID/fd` shows everything the process holds. The count of entries is the number of descriptors in use.

Why does the count matter? Every process has resource limits, and one of them is the maximum number of open files. The file `limits` lists all of them, and the line `Max open files` shows this one. If `vendor-agent` has a limit of 1024 and `ls /proc/$PID/fd | wc -l` prints 1024, the next attempt to open a file or accept a connection fails with "Too many open files". Raising the limit in your own shell does not help a service that is already running, because a service takes its limits from its systemd unit file, with the setting `LimitNOFILE=`, at the moment it starts. You change the unit and restart the service.

### Memory map and libraries

The file `maps` lists every region of memory the process has mapped, including the program itself and each shared library it loaded, with the path of the file behind it. This settles arguments about which version of a library a program really uses. If someone claims `vendor-agent` is using an old OpenSSL, `grep libssl /proc/$PID/maps` shows the exact file path that was loaded, with no guessing. The same list also shows the memory the program set aside for its own data, labelled `[heap]` and `[stack]`, which is why `maps` is where you look when a program's memory use seems oddly large and you want to know which part of it is growing.

### Where a stuck process is waiting

Two files describe a sleeping process. `wchan`, short for "wait channel", holds the name of the kernel function the process is sleeping in. `stack` goes further and prints the whole chain of kernel functions the process is currently inside. It exists only when the kernel was built with stack tracing support, and the kernel lets only privileged users read it, so use `sudo`. A process stuck in an NFS function tells you the storage server is the problem; one stuck in a block layer function points to the disk. Each thread has its own subdirectory under `/proc/<pid>/task/<tid>`, which matters for multi-threaded programs where only one thread is stuck.

### In practice

- Find the process, then read its basics:

```bash
pgrep -a vendor-agent
PID=4242
grep -E 'State|PPid|Threads|VmRSS' /proc/$PID/status
tr '\0' ' ' < /proc/$PID/cmdline; echo
readlink /proc/$PID/exe /proc/$PID/cwd
```

- See what it has open and which limits apply:

```bash
sudo ls -l /proc/$PID/fd
grep -i 'open files' /proc/$PID/limits
```

- A process with 1024 descriptors open and a limit of 1024 will fail with "Too many open files". Compare the count with `ls /proc/$PID/fd | wc -l`.
- See where a stuck process sits in the kernel:

```bash
sudo cat /proc/$PID/stack
cat /proc/$PID/wchan; echo
```

- `grep libssl /proc/$PID/maps` shows which version of a library the process really loaded, which settles "it uses the wrong library" arguments quickly.

### Common mistakes

- Forgetting that a process can exit between commands. If `/proc/$PID` vanishes, the process ended; check the exit status or logs instead.
- Reading `/proc/<pid>/environ` and posting it in a ticket. It often contains passwords and tokens.
- Trusting `cmdline` alone. A process can rewrite its own title; confirm with `readlink /proc/$PID/exe`.
- Raising a limit in a shell and expecting a running service to change. A service reads its limits from its unit file (`LimitNOFILE=`) at start.

### Key ideas

- `/proc` is a virtual filesystem. Reading a file there asks the kernel for live data; nothing is stored on disk.
- `status` summarises the process, `cmdline` and `environ` show how it was started, and `exe` and `cwd` are links to its binary and working directory.
- `fd/` lists open file descriptors, `maps` lists memory regions and loaded libraries, and `limits` shows the resource limits.
- `stack` and `wchan` show where a sleeping process waits inside the kernel.
- The `State` letters are `R`, `S`, `D`, `T` and `Z`.

### Key terms

- **/proc**: virtual filesystem exposing live kernel and process data.
- **PID**: process ID, the number that names a process.
- **File descriptor (fd)**: a number a process uses to refer to an open file, socket or pipe.
- **Kernel stack**: the chain of kernel functions a process is currently inside.
- **wchan**: "wait channel", the kernel function a sleeping process waits in.

## Lesson 2: System calls and strace for hangs and permission denied

A program that hangs or fails with "permission denied" often gives no clue as to why: the log says nothing, and the error message names no file. `strace` solves this by showing every request the program makes to the operating system and what answer it got. By the end of this lesson you will understand what a system call is, be able to run `strace` on a command or attach it to a running process, and read the output to find the file that cannot be opened or the server that never answers. The example is `vendor-agent`, which hangs when it starts.

### What a system call is

A normal program cannot touch the disk, the network or another process directly. Only the kernel can, so the program asks the kernel to do it on its behalf. Each kind of request is a **system call**, usually shortened to syscall. Opening a file is `openat`, reading from it is `read`, connecting to a server is `connect`, and waiting for a lock held by another thread is `futex`. Whatever language the program is written in, whatever its documentation says, everything it does to the outside world becomes a series of these calls. That is why watching them is such a reliable way to find out what a program really does.

### Reading strace output

`strace` attaches to a process using a kernel facility called `ptrace`, and prints one line for each system call: the name, its arguments and the return value. A successful call returns a number, such as the file descriptor of a newly opened file. A failed call returns -1 followed by an error name and a short explanation. For example, a line ending in `-1 ENOENT (No such file or directory)` means the program tried to open a path that does not exist.

A small set of error names explains most problems.

| Error | Meaning |
| --- | --- |
| `ENOENT` | The file or directory does not exist. |
| `EACCES` | Permission denied by the file's permissions. |
| `EPERM` | Operation not permitted, often a missing capability or a security policy. |
| `ECONNREFUSED` | Nothing is listening at that address and port. |

When `vendor-agent` prints only "cannot start" and exits, a trace that shows `openat(AT_FDCWD, "/etc/vendor/license.key", O_RDONLY) = -1 ENOENT` has just told you the missing file by name.

### Finding a hang

A hang looks different. If the process is blocked inside a system call, the last line of the trace has no return value yet, because the call has not finished. The line might end with `connect(5, {sa_family=AF_INET, sin_port=htons(8443), sin_addr=inet_addr("10.20.0.15")}, 16` and then nothing. That tells you precisely what the program is waiting for: an answer from 10.20.0.15 on port 8443. The next step is to test that address from the host, for example by checking whether the firewall blocks it, and not to reinstall the program. A last line of `futex(...` means the thread is waiting for another thread, which points to a deadlock inside the program.

### Running strace

You can start a command under `strace`, or attach to one that is already running. The useful options are:

- `-f` follows child processes and threads. Without it you only see the parent, and the real work often happens in a child.
- `-tt` adds a timestamp to each line, and `-T` shows the time spent inside each call, which highlights slow calls.
- `-o file` writes the trace to a file, which is much easier to search than the terminal.
- `-p PID` attaches to an existing process.

A raw trace can have thousands of lines, so narrow it. The option `-e trace=` selects groups of calls. The man page names groups with a leading percent sign: `-e trace=%file` shows calls that take a file name, and `-e trace=%network` shows calls related to networking. Older notes show the same groups without the percent sign, which still works on many systems but is documented as deprecated. And `strace -c` runs the program and then prints a summary table of how many calls of each kind it made and how much time they took.

### Reading a trace efficiently

Do not read every line. Search for the first failure that is not expected. Programs often try several locations for a configuration file and fail on the first few, so an `ENOENT` for a library path early in the trace is normal. The failure that matters is the one close to the point where the program gives up, or the last line, if it hangs. Working backwards from there is quicker than reading forwards: look at the ten lines before the exit or the hang, and you will usually see the file or address it was dealing with, together with the timestamps from `-tt` that show how long each step took. Use `grep -E 'EACCES|ENOENT|EPERM' /tmp/trace.txt | tail` to see the last failures.

### Cautions

Tracing slows the target noticeably, because the kernel stops it at every system call, so use it deliberately on a production service and detach with Ctrl-C when you are done. Some systems restrict attaching to processes you did not start: with the Yama security module, the file `/proc/sys/kernel/yama/ptrace_scope` controls this, and root can usually attach. A trace also records file names and arguments, which can include secrets, so remove them before pasting a trace into a ticket. If the program is run by a service manager and you want a trace of its start-up, stop the service and run the same command by hand under `strace` as the same user, because a trace taken as a different user may succeed where the real run fails, for the very permission reasons you are trying to find.

### In practice

- Start a command under strace, or attach to a running process:

```bash
strace -f -tt -T -o /tmp/trace.txt ./vendor-agent --start
sudo strace -f -p $PID
```

- `-f` follows child processes and threads, `-tt` adds timestamps, `-T` shows time spent in each call.
- Narrow the output with `-e trace=`:

```bash
strace -e trace=%file ./vendor-agent       # open, stat, access and similar
strace -e trace=%network ./vendor-agent    # socket, connect, bind
strace -c ./vendor-agent                   # summary table of calls and time
```

- Find permission problems by searching the trace for failures:

```bash
grep -E 'EACCES|ENOENT|EPERM' /tmp/trace.txt | tail
```

- Example of a hang: the last line is `connect(5, {sa_family=AF_INET, sin_port=htons(8443), sin_addr=inet_addr("10.20.0.15")}, 16`. The process is waiting for a server at 10.20.0.15 port 8443, so the next step is to test that address from the host, not to reinstall the binary.
- On systems with the Yama security module, attaching to a process you did not start may be blocked unless you use root; check `/proc/sys/kernel/yama/ptrace_scope`.

### Common mistakes

- Tracing without `-f`, so you only see the parent while the real work happens in a child.
- Reading every line. Search for the first `ENOENT`, `EACCES` or the final blocked call.
- Treating `ENOENT` on library or config search paths as a bug. Programs often try several locations and fail on the first few normally.
- Leaving `strace` attached to a production process. Detach with Ctrl-C when finished.
- Pasting traces into tickets without removing secrets that appear in file names or arguments.

### Key ideas

- A system call is a request to the kernel, such as `openat`, `read`, `connect` or `futex`.
- `strace` prints each call, its arguments and its return value; failures show an error name such as `ENOENT`, `EACCES`, `EPERM` or `ECONNREFUSED`.
- A hang shows as a last line with no return value: the process is blocked inside that call.
- Use `-f`, `-tt`, `-T`, `-o`, `-p`, `-e trace=%file` or `%network`, and `-c`.
- Tracing slows the target, so use it deliberately on production systems.

### Key terms

- **System call**: a request from a program to the kernel.
- **strace**: tool that prints a process's system calls.
- **ptrace**: the kernel facility debuggers and tracers use.
- **errno**: the error code returned by a failed call, shown as a name like `EACCES`.
- **futex**: a call used to wait for and signal locks between threads.

## Lesson 3: ltrace, gdb attach and core dumps with coredumpctl

Sometimes the system calls do not explain a problem. A program may be stuck in its own code, or it may crash with a message as unhelpful as "Segmentation fault". This lesson covers three tools that look closer: `ltrace` for calls into shared libraries, `gdb` for seeing where a running program is right now, and core dumps for studying a crash after it has happened. By the end you will be able to produce a backtrace from a hung or crashed program and tell which part of it, or which library, is involved.

### Library calls and what ltrace shows

Most programs do not call the kernel directly for everything. They use **shared libraries**, collections of ready-made functions loaded when the program starts. The best known is the C library, libc, which provides functions such as `malloc` for asking for memory and `getaddrinfo` for looking up a hostname. Many system calls are made on the program's behalf inside these functions. `ltrace` prints the calls a program makes into its libraries, just as `strace` prints its system calls. It is useful when the library call name is more meaningful than the system calls beneath it: seeing a call to `getaddrinfo("license.vendor.example")` that never returns tells you the program is waiting for a DNS answer. `ltrace` works best on dynamically linked programs, which use shared libraries, and it may not be installed by default.

### Seeing where a program is with gdb

`gdb`, the GNU debugger, is the standard tool for looking inside a running program. It can attach to a process by its PID, pause it and report a **backtrace**: the chain of function calls that led to the point where the program currently is, with the most recent call first. With several threads, you ask for the backtrace of every thread. The command in the practice section does exactly this and detaches afterwards.

Even without the program's source code, a backtrace is often enough. If the thread's most recent calls are inside `getaddrinfo` and `__poll`, you know the program is waiting for a name lookup. This works because the shared libraries carry function names. The program's own functions may appear only as addresses if the vendor removed its debug information, which is called **stripping**. Debug **symbols** map addresses to function names and line numbers, so a stripped program gives a poorer trace. In that case you can ask the vendor for a build with symbols.

Attaching stops the program while you look. A hung program does not mind, but a busy production service will freeze for as long as gdb is attached, so do it quickly and with the system owner's agreement.

### Core dumps: studying a crash afterwards

When a program crashes, the kernel can save a **core dump**: a file containing the program's memory at the moment it died. You can open it in gdb later and see the backtrace of the crash, even though the process no longer exists. Whether a dump is saved depends on three things. The size limit set with `ulimit -c` must be above zero, so a test in a shell needs `ulimit -c unlimited`. The target filesystem must have room. And the setting in `/proc/sys/kernel/core_pattern` decides where the dump goes. If the value starts with `|/usr/lib/systemd/systemd-coredump`, systemd's collector handles the dumps. Newer systemd and kernel versions put the path of a socket there instead, and the same collector still receives the dump.

On systemd systems, `coredumpctl` is how you use them. `coredumpctl list` shows the recorded crashes, `coredumpctl info vendor-agent` shows details of the most recent one for that program, including the signal that killed it and a stack trace if available, and `coredumpctl debug vendor-agent` opens it in gdb. Older systemd versions called that command `coredumpctl gdb`. Inside gdb, `bt` prints the backtrace and `info sharedlibrary` lists the libraries that were loaded.

### Handling dumps carefully

A core file can be as large as the memory the program was using, and it holds whatever the program had in memory: passwords, keys, customer data. Store dumps with restricted permissions, delete them when you are finished, and send one to a vendor only with the data owner's approval. Keep a record of who received the file, and delete your own copy when the investigation ends, because a crash dump of a service that handles customer data is itself customer data. If the vendor needs evidence quickly and you cannot send the dump, a backtrace pasted from `coredumpctl debug` usually contains no customer data and is often all support needs to identify the faulty function.

### In practice

- Trace library calls, following child processes and adding timestamps:

```bash
ltrace -f -tt ./vendor-agent
```

- Attach, print where every thread is, then let it go:

```bash
sudo gdb -p $PID -batch -ex 'thread apply all bt'
```

- Work with crashes collected by systemd:

```bash
coredumpctl list
coredumpctl info vendor-agent
coredumpctl debug vendor-agent
```

- Inside the debugger, `bt` prints the backtrace and `info sharedlibrary` lists loaded libraries.
- Check that dumps are collected: `cat /proc/sys/kernel/core_pattern`. A value starting with `|/usr/lib/systemd/systemd-coredump` means systemd handles them. For a shell-started test, `ulimit -c unlimited` allows the dump in that shell.
- A core file can be as large as the process's memory and can contain secrets, so store it with restricted permissions and send it to a vendor only with the owner's approval.

### Common mistakes

- Running gdb on a production service and leaving it paused while it sits attached.
- Expecting readable function names from a stripped binary. Ask the vendor for a build with symbols if the backtrace is not useful.
- Finding no core dump because the limit is zero, the filesystem is full, or `core_pattern` points somewhere unexpected.
- Sharing a core file outside the company without checking what data it contains.

### Key ideas

- Library calls are calls into shared libraries such as libc. `ltrace` prints them and works best on dynamically linked programs.
- `gdb` can attach to a running process and print a backtrace, the chain of functions that led to the current point.
- Without debug symbols a backtrace shows library function names and only addresses for the program itself, which is still often useful.
- A core dump is a saved copy of a crashed process's memory. On systemd systems `coredumpctl` lists and opens them.
- Attaching with gdb pauses the process, so do it only when that is acceptable.

### Key terms

- **ltrace**: tool that prints a program's calls into shared libraries.
- **gdb**: the GNU debugger.
- **Backtrace**: the list of functions leading to the current point in a program.
- **Core dump**: a saved copy of a crashed process's memory.
- **coredumpctl**: command to list and inspect core dumps collected by systemd.

## Lesson 4: Zombies, D-state processes and why kill -9 does not help

Sooner or later you meet a process that will not die. You run `kill -9`, the strongest signal there is, and the process is still there. Two process states cause this, and they fail for completely different reasons, so the fixes are different too. By the end of this lesson you will recognise a zombie and a process in uninterruptible sleep in the process list, understand why a signal cannot remove either of them, and know what to do instead.

### How a process normally ends

When a process finishes, it does not vanish at once. The kernel keeps a small entry for it in the **process table**, holding its exit status, until the **parent** process, the one that started it, asks for that status with a call named `wait()`. This lets a parent learn whether its child succeeded. Normally the parent collects the status immediately and the entry disappears. Collecting it is called **reaping** the child. You can see the relationship in the process list: the `PPid` field in `/proc/<pid>/status` names the parent, and every process except the very first has one. A shell is the parent of the commands you start from it, and a service manager such as systemd is the parent of the services it starts.

### Zombies

If the parent never calls `wait()`, the finished child stays in the table as a **zombie**. The process list marks its state as `Z` and shows `<defunct>` after the name. A zombie has already exited: it holds no memory worth mentioning, uses no CPU and has no code left to run. Only its entry remains. That is why `kill -9` cannot help: the signal is meant for a living process, and there is nothing left to receive it.

The way to remove a zombie is to deal with its parent. If the parent is buggy and forgets to call `wait()`, fixing or restarting the parent clears the zombies. When a parent exits, any zombie children it leaves behind are adopted by the first process on the system, PID 1, which reaps them. A handful of zombies is harmless. The danger is a program that creates them without limit, because the process table has a fixed size and when it fills no new process can start. Before restarting a parent, find out what it is. If the parent of your zombies is the database, restarting it to remove zombies may cause a bigger outage than the zombies ever would.

### Uninterruptible sleep, the D state

The second case is a process in state `D`. A process is in **uninterruptible sleep** when it is inside the kernel waiting for an input or output operation, typically a read from a disk or from a network share, and it cannot be woken until that operation finishes or fails. Signals, including `SIGKILL`, are only acted on when the process returns from the kernel, so `kill -9` is queued and has no effect until the I/O completes. A hung NFS server, a failing disk or a broken storage path can leave processes stuck like this for a long time. These tasks use no CPU, but they count towards the load average, which is why a server with an idle CPU can show a load of 20 (Module 67, Lesson 1).

The right response is to find and fix what the process is waiting for. Look at what the kernel says: `sudo cat /proc/$PID/stack` shows the function it is in, and one that mentions NFS or the block layer names the subsystem. `dmesg` and `journalctl -k` may show storage errors or the message "task blocked for more than 120 seconds", which is the kernel's warning about exactly this state. For a network share, a test read from the mount shows whether the server answers. As root you can ask the kernel to log all blocked tasks with `echo w | sudo tee /proc/sysrq-trigger` and then read `dmesg`. Writing to `/proc/sysrq-trigger` as root is always allowed, even when the `kernel.sysrq` setting limits the keyboard shortcuts. If only a header appears in the output, the kernel documentation says the log level is almost certainly too low, and `echo 8 | sudo tee /proc/sysrq-trigger` raises it temporarily.

### Fixing the cause

Restoring the thing being waited for usually releases the processes at once: bring the NFS server or the network path back, or replace the failing disk. For a dead NFS mount you can try to unmount it with `umount -f` (force) or `umount -l` (lazy, which detaches the mount from the filesystem tree and cleans up later), but understand that you may lose data waiting to be written, and that `umount -f` is not guaranteed to avoid a hang on an unreachable server. The manual page recommends `umount -l` mainly to stop shutdown from hanging on an unreachable network share, and it expects a reboot soon afterwards. Many NFS mounts are **hard** mounts, which by design retry forever instead of returning an error, because losing data silently is considered worse than waiting. That is the reason processes block instead of failing. When nothing else frees them, a reboot is the last resort.

### In practice

- List processes in these states and what they wait for:

```bash
ps -eo pid,ppid,stat,wchan:32,cmd | awk '$3 ~ /^[ZD]/'
```

- For a zombie, find the parent and see what it is doing:

```bash
ps -o pid,ppid,stat,cmd -p $PID
ps -o pid,stat,cmd -p $PPID
```

- For D state, check the cause rather than the process:
  - `sudo cat /proc/$PID/stack` shows the kernel function, for example an NFS or block-layer call.
  - `dmesg | tail` and `journalctl -k` show storage errors or "task blocked for more than 120 seconds".
  - `mount | grep nfs` and a test read from the share show a dead server.
- As root you can ask the kernel to log all blocked tasks:

```bash
echo w | sudo tee /proc/sysrq-trigger
dmesg | tail -n 50
```

- Fix the cause: restore the NFS server or network path, replace the failing disk, or for a dead NFS mount use `umount -f` or a lazy unmount (`umount -l`) once you accept the consequences. A reboot is the last resort when nothing else frees the process.

### Common mistakes

- Sending `kill -9` repeatedly to a zombie or a D-state process. It cannot work and only hides the real problem.
- Killing the parent of many zombies without checking what the parent is. It may be your database or a supervisor.
- Ignoring a rising load average because CPU looks idle. Count D-state processes.
- Using a hard NFS mount without understanding it. Hard mounts retry forever by design, which is why processes block.

### Key ideas

- A zombie (state `Z`, `<defunct>`) has exited and only its process table entry remains until its parent reads the exit status with `wait()`. It cannot be killed because it is already dead.
- Fix zombies by fixing or restarting the parent. When the parent exits, PID 1 adopts and reaps them.
- D state is uninterruptible sleep in the kernel, usually waiting for I/O. Signals, including `SIGKILL`, take effect only when the call returns.
- D-state processes raise the load average without using CPU.
- Find the cause (storage, network share) and fix it, instead of attacking the process.

### Key terms

- **Zombie process**: an exited process whose parent has not yet collected its exit status.
- **wait()**: the call a parent makes to collect a child's exit status.
- **Uninterruptible sleep (D state)**: a state where a process waits in the kernel and cannot be woken by signals.
- **SIGKILL**: signal 9, which cannot be caught but is delivered only when the process can receive it.
- **Reaping**: removing a zombie's entry by collecting its status.

## Lesson 5: Open files and deleted-but-open space with lsof

Here is a puzzle that fills help desk queues. A monitoring alert says `/var` is 100 percent full. You run `du` and add up the files you can see, and they use only a fraction of the disk. The space is missing. Often the cause is a program that kept a large log file open after someone deleted it. This lesson explains why deleted files can still occupy space, how to find them with `lsof`, and how to free the space safely. By the end you will also use `lsof` to answer "which process is using this port or mount?".

### How a file can be deleted and still exist

On a Linux filesystem, a file's name and its data are separate things. The name is an entry in a directory that points to the file's **inode**, the record that describes the file and where its data blocks are. Deleting a file with `rm` removes the directory entry, which lowers the inode's **link count**. The data is released only when the link count is zero and no process has the file open. If a service such as `vendor-agent` has its log open and an administrator runs `rm /var/log/vendor/agent.log`, the name is gone and `ls` no longer shows it, but the process still writes into the same blocks, and the space stays allocated.

This explains the disagreement between two tools. `df` reports the blocks the filesystem has allocated, including the hidden file. `du` adds up the sizes of the files it can reach through names, so it cannot see it. A large gap between `df` and `du` for the same filesystem is the classic sign of deleted-but-open files.

### Finding the files with lsof

`lsof`, "list open files", prints which process has which file, directory, socket or pipe open. Run as root, it covers every process; without `sudo` you see only your own. The option `+L1` selects open files whose link count is below one, which means deleted files that are still held open. Each result shows the command, PID, the size and the file name followed by `(deleted)`. In our example `lsof +L1` might show `vendor-agent` with PID 4242 holding a deleted 38 GB log. Another way is `sudo ls -l /proc/$PID/fd | grep deleted`, which shows the descriptor number, such as 7, that points to the deleted file. Start from the numbers in your own situation: `df -h /var` says how much is used, `sudo du -xsh /var` says how much you can account for, and the difference, 38 GB in this example, is what to look for in the `lsof` list. When the sizes in the `lsof` output add up to the missing space, you have found the cause.

### Getting the space back

The space returns only when the last descriptor closes. The tidy solution is to make the process close and reopen its log. Many daemons do this when sent the `SIGHUP` signal or on a service reload, and restarting the service always works. If you cannot restart it, there is a shortcut for logs: the open descriptor is still reachable as a file under `/proc`, so `sudo truncate -s 0 /proc/$PID/fd/7` empties the data and frees the blocks while the process keeps running. Use it only for log files, never for a database file or anything whose content matters. The lasting fix is to configure `logrotate`, the tool that rotates and compresses logs on a schedule, so that it tells the program to reopen its log after rotation, and to truncate or rotate a log in future instead of deleting it.

### Other uses of lsof

The same tool answers several everyday questions. `sudo lsof -i :443` shows which process is using TCP port 443, which is how you find what already occupies a port when a service refuses to start. `sudo lsof +D /var/log` lists every open file below a directory, and `sudo lsof -p $PID` shows everything one process has open. When an unmount fails with "target is busy", `sudo fuser -vm /mnt/data` or `lsof` on the mount shows who is blocking it. Be careful with `+D` on a very large directory tree, because it walks the whole tree and is slow.

One more cause of "disk full" that `lsof` does not find is running out of inodes. If `df -h` shows free space but programs cannot create files, check `df -i`.

### In practice

- Find deleted files that are still held open (link count below one):

```bash
sudo lsof +L1
sudo lsof -nP | grep '(deleted)'
```

- Look at the descriptor and the size:

```bash
sudo ls -l /proc/$PID/fd | grep deleted
```

- Free the space without restarting the process by truncating the open file through `/proc`. Here `7` is the descriptor number from the previous command:

```bash
sudo truncate -s 0 /proc/$PID/fd/7
```

- Better in the long run: restart or signal the process so it reopens its log (many daemons reload on `SIGHUP`), and configure `logrotate` correctly.
- Other useful forms:

```bash
sudo lsof -i :443          # who uses TCP port 443
sudo lsof +D /var/log      # open files under a directory
sudo lsof -p $PID          # everything one process has open
sudo fuser -vm /mnt/data   # who blocks an unmount
```

### Common mistakes

- Deleting a big log file instead of truncating it, then wondering why free space does not change.
- Truncating a descriptor of a process you do not understand, such as a database file. Do this only for logs.
- Running `lsof` without `sudo` and seeing only your own processes.
- Using `lsof +D` on a huge tree, which is slow. Narrow the path first.
- Forgetting that a filesystem can also run out of **inodes**; check `df -i` when `df` shows free space but writes fail.

### Key ideas

- A file's data lives until no name and no open descriptor refers to it. Deleting a name while a process holds the file open leaves the space allocated.
- `lsof` shows which process holds which files, sockets and directories, and marks removed files with `(deleted)`.
- `df` counts allocated blocks and `du` adds up reachable files, so a big gap suggests deleted-but-open files.
- The data is reachable under `/proc/<pid>/fd`, so a log can be truncated without restarting the process.
- `lsof -i :PORT` and `fuser -vm` answer "who is using this port or mount?".

### Key terms

- **lsof**: tool that lists open files and the processes using them.
- **Deleted-but-open file**: a file whose name is gone but whose data stays until the last descriptor closes.
- **Link count**: number of names a file has; `lsof +L1` finds files with none left.
- **Inode**: the filesystem record that describes a file.
- **logrotate**: tool that rotates and compresses log files on a schedule.
