# Module 68: Process Internals and Tracing

A vendor binary hangs on startup, support has no source code, and the ticket is yours. This module teaches you to ask a running process what it is doing without reading its source. You start with the `/proc/<pid>` directory, learn to read system calls with `strace`, go one level deeper with `ltrace`, `gdb` and core dumps, understand why zombies and uninterruptible processes cannot simply be killed, and finish by finding disk space held by files that were deleted but are still open. Most commands here need root or `sudo` to inspect processes you do not own, and only trace systems you are authorised to administer.

## Lesson 1: /proc/<pid>: status, fd, maps, limits and stack

Every running process has a directory under `/proc` named after its process ID. The kernel generates it on demand, so it is always current, and it is the first place to look when `ps` is not enough.

### Key ideas
- `/proc` is a virtual filesystem. Reading a file there asks the kernel for live data; nothing is stored on disk.
- The files you use most:
  - `status`: human-readable summary, including `State`, `PPid`, `Uid`, `Threads`, and memory figures such as `VmRSS`.
  - `cmdline` and `environ`: the exact arguments and environment, with NUL bytes between items. `environ` is readable only by the owner and root.
  - `exe` and `cwd`: symbolic links to the running binary and its current working directory.
  - `fd/`: one symbolic link per open file descriptor, pointing to a file, socket or pipe.
  - `maps`: the memory regions of the process, including the shared libraries it loaded.
  - `limits`: the resource limits applied to this process, such as the maximum open files.
  - `stack`: the kernel stack of the process, showing where it is inside the kernel. Reading it needs root.
  - `wchan`: the kernel function the process is sleeping in.
- Each thread has its own entry under `/proc/<pid>/task/<tid>`.
- The `State` field uses letters: `R` running, `S` sleeping, `D` uninterruptible sleep, `T` stopped, `Z` zombie.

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

### Key terms
- **/proc**: virtual filesystem exposing live kernel and process data.
- **PID**: process ID, the number that names a process.
- **File descriptor (fd)**: a number a process uses to refer to an open file, socket or pipe.
- **Kernel stack**: the chain of kernel functions a process is currently inside.
- **wchan**: "wait channel", the kernel function a sleeping process waits in.

## Lesson 2: System calls and strace for hangs and permission denied

A process can only affect the outside world by asking the kernel through system calls: open a file, read a socket, wait for a lock. `strace` prints each call and its result, so you see what the program really does instead of what it claims.

### Key ideas
- A **system call** (syscall) is a request to the kernel, such as `openat`, `read`, `connect` or `futex`.
- `strace` uses the `ptrace` facility to watch a process. Each line shows the call, its arguments and the return value; a failure shows a negative result and an error name such as `ENOENT` or `EACCES`.
- Common error names:
  - `ENOENT`: file or directory does not exist.
  - `EACCES`: permission denied by file permissions.
  - `EPERM`: operation not permitted, often a capability or security policy.
  - `ECONNREFUSED`: nothing is listening at that address.
- A hang shows up as the last line of output with no return value: the process is blocked inside that call, for example `connect(...` to an address that never answers, or `futex(...` waiting for another thread.
- Tracing slows the target noticeably, so use it deliberately on production systems.

### In practice
- Start a command under strace, or attach to a running process:

```bash
strace -f -tt -T -o /tmp/trace.txt ./vendor-agent --start
sudo strace -f -p $PID
```

- `-f` follows child processes and threads, `-tt` adds timestamps, `-T` shows time spent in each call.
- Narrow the output with `-e trace=`:

```bash
strace -e trace=file ./vendor-agent       # open, stat, access and similar
strace -e trace=network ./vendor-agent    # socket, connect, bind
strace -c ./vendor-agent                  # summary table of calls and time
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

### Key terms
- **System call**: a request from a program to the kernel.
- **strace**: tool that prints a process's system calls.
- **ptrace**: the kernel facility debuggers and tracers use.
- **errno**: the error code returned by a failed call, shown as a name like `EACCES`.
- **futex**: a call used to wait for and signal locks between threads.

## Lesson 3: ltrace, gdb attach and core dumps with coredumpctl

When system calls do not explain the problem, look at library calls and at the program's own code paths. `ltrace` shows library calls, `gdb` can inspect a running or crashed program, and a core dump is a saved snapshot of a crash you can study later.

### Key ideas
- **Library calls** are calls into shared libraries such as libc (`malloc`, `getaddrinfo`). `ltrace` prints them; it works best on dynamically linked programs and may not be installed by default.
- **gdb**, the GNU debugger, can attach to a running process, pause it and print a **backtrace**: the chain of functions that led to the current point.
- Without debug symbols, a backtrace shows only function names from libraries and addresses for the program itself. That is still often enough to see "stuck in `getaddrinfo`, so DNS".
- A **core dump** is a file holding the memory of a process when it crashed. On systemd systems, `systemd-coredump` collects dumps and `coredumpctl` lists and opens them.
- Attaching with gdb stops the process while you look. Do not do it on a production process unless you accept a pause.

### In practice
- Library calls:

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
coredumpctl gdb vendor-agent
```

- Inside `coredumpctl gdb`, `bt` prints the backtrace and `info sharedlibrary` lists loaded libraries.
- Check that dumps are collected: `cat /proc/sys/kernel/core_pattern`. A value starting with `|/usr/lib/systemd/systemd-coredump` means systemd handles them. For a shell-started test, `ulimit -c unlimited` allows the dump in that shell.
- A core file can be as large as the process's memory and can contain secrets, so store it with restricted permissions and send it to a vendor only with the owner's approval.

### Common mistakes
- Running gdb on a production service and leaving it paused while it sits attached.
- Expecting readable function names from a stripped binary. Ask the vendor for a build with symbols if the backtrace is not useful.
- Finding no core dump because the limit is zero, the filesystem is full, or `core_pattern` points somewhere unexpected.
- Sharing a core file outside the company without checking what data it contains.

### Key terms
- **ltrace**: tool that prints a program's calls into shared libraries.
- **gdb**: the GNU debugger.
- **Backtrace**: the list of functions leading to the current point in a program.
- **Core dump**: a saved copy of a crashed process's memory.
- **coredumpctl**: command to list and inspect core dumps collected by systemd.

## Lesson 4: Zombies, D-state processes and why kill -9 does not help

Two process states make administrators reach for `kill -9` and find it does nothing. They fail for different reasons, and the fixes are different too.

### Key ideas
- A **zombie** (state `Z`, shown as `<defunct>`) has already exited. Only its entry in the process table remains, holding its exit status until the **parent** reads it with `wait()`. A zombie uses no CPU and almost no memory, so you cannot kill it: it is already dead.
- Fix zombies by fixing the parent. If the parent never calls `wait()`, restart or fix the parent. When the parent exits, the zombie is adopted by PID 1, which reaps it.
- A few zombies are harmless. Thousands can exhaust the process table.
- **D state** is uninterruptible sleep: the process waits inside the kernel for I/O, often a disk, a hung NFS mount or a failing storage path. Signals, including `SIGKILL`, are only handled when the call returns, so `kill -9` has no effect until the I/O completes or fails.
- D-state processes count toward load average even though they use no CPU, which explains a high load on an idle machine.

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

### Key terms
- **Zombie process**: an exited process whose parent has not yet collected its exit status.
- **wait()**: the call a parent makes to collect a child's exit status.
- **Uninterruptible sleep (D state)**: a state where a process waits in the kernel and cannot be woken by signals.
- **SIGKILL**: signal 9, which cannot be caught but is delivered only when the process can receive it.
- **Reaping**: removing a zombie's entry by collecting its status.

## Lesson 5: Open files and deleted-but-open space with lsof

A common puzzle: `df` says the disk is full but `du` cannot find the space. Often a program deleted a big log file while a process still held it open. The name is gone, the data remains, and the space stays used.

### Key ideas
- On Linux a file's data lives until **no name and no open descriptor** refers to it. Deleting a name removes a directory entry; if a process still has the file open, the blocks stay allocated.
- `lsof` ("list open files") shows which process holds which files, sockets and directories. Its output includes a `(deleted)` marker for removed files.
- `df` counts blocks the filesystem has allocated, while `du` adds up the sizes of files it can reach by name. A large gap between them suggests deleted-but-open files.
- The same data is reachable as a link under `/proc/<pid>/fd`, so you can inspect or free it without restarting the process.
- `lsof` is also the quick answer to "which process is using this port or mount point?".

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

- Free the space without restarting the process by truncating the open file through `/proc`:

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

### Key terms
- **lsof**: tool that lists open files and the processes using them.
- **Deleted-but-open file**: a file whose name is gone but whose data stays until the last descriptor closes.
- **Link count**: number of names a file has; `lsof +L1` finds files with none left.
- **Inode**: the filesystem record that describes a file.
- **logrotate**: tool that rotates and compresses log files on a schedule.
