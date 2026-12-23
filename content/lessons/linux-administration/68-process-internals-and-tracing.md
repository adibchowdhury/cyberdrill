# Module 68: Process Internals and Tracing

A vendor binary hangs on startup, support has no source code, and the ticket is yours. This module teaches you to ask a running process what it is doing without reading its source. You start with the `/proc/<pid>` directory, learn to read system calls with `strace`, go one level deeper with `ltrace`, `gdb` and core dumps, understand why zombies and uninterruptible processes cannot simply be killed, and finish by finding disk space held by files that were deleted but are still open. Most commands here need root or `sudo` to inspect processes you do not own, and only trace systems you are authorised to administer.

## Lesson 1: /proc/<pid>: status, fd, maps, limits and stack

On the server `app01`, a vendor program called `vendor-agent` has been running for three days, and users say it has stopped answering. You can run `ps` and see that the process exists, but `ps` only tells you that it is there, who owns it and how much CPU it has used. It does not tell you what the process has open, which libraries it loaded, which limits apply to it or where in the kernel it is stuck. All of that is available in a directory the kernel keeps for every process, and by the end of this lesson you will be able to read it and form a first diagnosis.

### What /proc is and why it is always current

Every process on a Linux system has a number, its process ID or PID. The kernel exposes a directory named `/proc/<pid>` for each one, so the process with PID 4242 has `/proc/4242`. This directory does not live on your disk. `/proc` is a virtual filesystem: when you read a file in it, the kernel builds the answer at that moment from its own data structures. That is why the data is never stale, and also why the files report a size of zero and why a directory can disappear between two commands. If the process exits, its directory vanishes with it.

You read these files with ordinary tools such as `cat`, `grep` and `ls`. Reading your own processes needs no special rights, but many files for processes owned by other users, and some files even for your own, need root. In the examples below the shell variable `PID` holds the process ID you found with `pgrep -a vendor-agent`, so that you can reuse it across commands.

### Reading status, cmdline, exe and cwd

The first file to read is `/proc/PID/status`. It is plain text with one `Name:` line per field. The ones you will use most are `State`, which says whether the process is running, sleeping or stuck; `PPid`, the PID of its parent; `Uid`, the user it runs as; `Threads`, how many threads it has; and `VmRSS`, the amount of physical memory it currently occupies. The `State` field starts with a letter: `R` means running or ready to run, `S` means sleeping and waiting for something, `D` means uninterruptible sleep (waiting inside the kernel, usually for disk or network storage), `T` means stopped, and `Z` means zombie. For `vendor-agent` you might see `State: S (sleeping)` with `Threads: 38`. A sleeping process is normal. It tells you the program is not spinning on the CPU, so the hang is a wait, not a loop.

Three more entries tell you what the process really is. `/proc/PID/cmdline` holds the exact command line, but the arguments are separated by NUL bytes instead of spaces, so a plain `cat` runs them together. Converting the NULs to spaces with `tr` makes it readable. `/proc/PID/exe` is a symbolic link to the executable file that was started, and `/proc/PID/cwd` is a symbolic link to its current working directory. Use `exe` rather than `cmdline` when you need to be sure which program you are looking at, because a program can change the name it shows in `ps` but cannot change what `exe` points to. If the binary was replaced on disk by an upgrade while the old version kept running, `exe` shows the path followed by `(deleted)`, which tells you the process is still running the old code and needs a restart.

### Open files and the descriptor limit

A process refers to everything it has open, whether a regular file, a network socket or a pipe, through a small number called a file descriptor. The directory `/proc/PID/fd` has one symbolic link per descriptor, named after that number. Listing it with `sudo ls -l /proc/$PID/fd` shows each descriptor and what it points to: a path for a file, `socket:[48211]` for a network socket, `pipe:[50123]` for a pipe. Counting the entries shows how many descriptors the process is using right now.

That number matters because every process has a limit. `/proc/PID/limits` lists the limits that apply to this specific process, with a soft value, which is what is enforced, and a hard value, which is the ceiling the soft value may be raised to. The row `Max open files` is the one behind the common failure "Too many open files". If `vendor-agent` has a soft limit of 1024 and `ls /proc/$PID/fd | wc -l` prints 1024, the program cannot open another file or accept another connection, and the cause of the hang is found. The cure is to find out why it leaks descriptors and, as a stop-gap, to raise the limit for the service in its systemd unit with `LimitNOFILE=`. Typing `ulimit -n` in your own shell only changes your shell and its future children, never a service that is already running.

### Memory maps and what the process is waiting for

`/proc/PID/maps` lists every region of memory the process has mapped. Each line gives an address range, the permissions (`r-xp` means readable, executable and private), an offset and the file backing the region. Most lines are the program itself and the shared libraries it loaded, so this is the quickest way to prove which library files a running process uses. Running `grep libssl /proc/$PID/maps` might show `/usr/lib/x86_64-linux-gnu/libssl.so.3`, which settles an argument about whether the program picked up the old or the new version of a library.

Two more files show where a stuck process is. `/proc/PID/wchan` holds the name of the kernel function the process is sleeping in, or `0` if it is not in the kernel or you may not see it. `/proc/PID/stack` prints the whole chain of kernel functions the process is inside, but only root may read it, and only if the kernel was built with support for it. If the stack shows functions with names such as `nfs`, `io_schedule` or `blk`, the process is blocked waiting for network storage or a disk, and you should look at that storage instead of the program. If the stack is empty or the process is merely `S` in `poll` or `futex`, it is waiting for a network event or another thread, and the next tool to reach for is `strace`, which is the subject of the next lesson.

Threads have their own directories under `/proc/PID/task/`, named by thread ID. A program with 38 threads has 38 entries there, and you can read `status` or `stack` for each one. This helps when one thread is stuck in `D` state while the others look healthy.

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
ls /proc/$PID/fd | wc -l
grep -i 'open files' /proc/$PID/limits
```

- A line such as `Max open files  1024  524288  files` means a soft limit of 1024 and a hard limit of 524288. If the descriptor count equals the soft limit, the process is out of descriptors.
- See where a stuck process sits in the kernel:

```bash
sudo cat /proc/$PID/stack
cat /proc/$PID/wchan; echo
```

- Check the library version the process really loaded:

```bash
grep libssl /proc/$PID/maps
```

### Common mistakes
- Forgetting that a process can exit between commands. If `/proc/$PID` vanishes, the process ended; check the exit status or logs instead.
- Reading `/proc/<pid>/environ` and posting it in a ticket. It often contains passwords and tokens.
- Trusting `cmdline` alone. A process can rewrite its own title; confirm with `readlink /proc/$PID/exe`.
- Raising a limit in a shell and expecting a running service to change. A service reads its limits from its unit file (`LimitNOFILE=`) at start.

### Key ideas
- `/proc` is a virtual filesystem. Reading a file there asks the kernel for live data; nothing is stored on disk.
- `status` summarises state, parent, user, threads and memory; `cmdline`, `exe` and `cwd` say what the process is.
- `fd/` lists open descriptors and `limits` shows the ceilings that apply to this process.
- `maps` shows loaded libraries; `stack` and `wchan` show where a sleeping process waits in the kernel.
- The `State` letters: `R` running, `S` sleeping, `D` uninterruptible sleep, `T` stopped, `Z` zombie.

### Key terms
- **/proc**: virtual filesystem exposing live kernel and process data.
- **PID**: process ID, the number that names a process.
- **File descriptor (fd)**: a number a process uses to refer to an open file, socket or pipe.
- **Kernel stack**: the chain of kernel functions a process is currently inside.
- **wchan**: "wait channel", the kernel function a sleeping process waits in.

## Lesson 2: System calls and strace for hangs and permission denied

A program on its own can only compute. To read a file, send a packet, wait for a lock or start another program, it must ask the kernel, and each of those requests is a system call. This means that if you can see a program's system calls, you can see everything it does to the outside world, whatever the program claims in its logs. `strace` prints those calls, and with it you can answer two questions that come up constantly: why does a program say "permission denied" or "file not found" without telling you which file, and where exactly is it stuck when it hangs?

### What a system call is

Your programs run in user mode, where they cannot touch hardware or other processes directly. The kernel runs in a privileged mode and offers a fixed list of services. A system call, or syscall, is a request for one of them. `openat` asks the kernel to open a file and return a descriptor. `read` and `write` move data through a descriptor. `connect` starts a network connection, `execve` starts another program, and `futex` waits for, or wakes, another thread. Library functions such as `fopen` in the C library are wrappers that end up making these calls.

Each call returns a result. On success it is usually a number, such as a new descriptor or a count of bytes. On failure it returns -1 and sets an error code called errno, which `strace` prints as a name. A few names cover most of what you will meet. `ENOENT` means the path does not exist. `EACCES` means the file permissions deny the access. `EPERM` means the operation is not permitted at all, which often points to a missing capability or a security policy such as SELinux. `ECONNREFUSED` means the address answered but nothing is listening on that port. A program that reports only "failed to start" has almost certainly received one of these and thrown the name away, and `strace` recovers it.

### Running strace

`strace` is a tool that uses the kernel's `ptrace` facility to watch another process and print each system call with its arguments and its result. You can start a program under it, or attach to a process that is already running. Start with the options you will use almost every time:

```bash
strace -f -tt -T -o /tmp/trace.txt ./vendor-agent --start
```

The `-f` option follows child processes and threads, which matters because many programs do their real work in a child. `-tt` puts a timestamp with microseconds on each line, `-T` appends the time spent inside each call, and `-o` writes the trace to a file so it does not mix with the program's own output. To watch something that is already running, use `sudo strace -f -p $PID`, and press Ctrl-C to detach when you are done. Detaching leaves the process running.

A traced line looks like this: `openat(AT_FDCWD, "/etc/vendor/agent.conf", O_RDONLY) = -1 ENOENT (No such file or directory)`. Read it from left to right. The call is `openat`, the file is `/etc/vendor/agent.conf`, it was opened read-only, and the kernel answered that the file does not exist. In one line you know which config file the program wanted and did not find, which no log told you.

A full trace can run to thousands of lines, so narrow it. The `--trace` option (also written `-e trace=`) takes a set of calls, and the percent forms name useful groups: `%file` traces every call that takes a file name, `%network` traces the socket calls, and `%process` traces creating and ending processes. The option `-c` suppresses the lines and prints a summary table of how often each call ran, how much time it took and how many failed, which is a quick way to find a program that is spending its time in one call.

### Finding the cause of "permission denied"

Suppose `vendor-agent` exits at once with "cannot initialise". Run it under `strace -f -o /tmp/trace.txt` and then search the file for failures: `grep -E 'EACCES|EPERM|ENOENT' /tmp/trace.txt | tail`. Look at the failures nearest the end, because those are the ones just before the program gave up. If the last failed line is `openat(AT_FDCWD, "/var/lib/vendor/state.db", O_RDWR) = -1 EACCES (Permission denied)`, the program runs as a user that cannot write that file. You can now check the owner and mode of `/var/lib/vendor`, and the account in the service unit, with `ls -ld` and `systemctl cat`, and fix the real problem rather than guessing.

Be careful to tell a real failure from a normal one. Programs often search several places for a library or configuration file and fail on the first few, so a trace is full of harmless `ENOENT` lines. What matters is the failure the program does not recover from, which is usually followed by a write to the error output and the call that ends the process.

### Finding where a program hangs

A hang looks different in a trace. The output simply stops, and the final line has no result because the call has not returned. The process is blocked inside that call, so the call tells you what it is waiting for. A last line of `connect(5, {sa_family=AF_INET, sin_port=htons(8443), sin_addr=inet_addr("10.20.0.15")}, 16` means the program is waiting for a server at 10.20.0.15 port 8443 to answer, so you test that address from the host with a tool such as `nc` or `curl` instead of reinstalling the binary. A last line of `futex(0x7f3c1c0009d0, FUTEX_WAIT_PRIVATE, 0, NULL` means a thread is waiting for another thread to release a lock, which suggests a deadlock inside the program, a question for the vendor. A last line of `read(0,` means it is waiting for input on standard input, such as a prompt nobody answered. With `-T` you can also spot calls that returned but took a long time, such as a `connect` that needed 30 seconds before it failed.

There are two limits to know. Tracing slows the target noticeably, because the kernel stops it at every call, so use it on production with care. And some systems restrict who may attach. With the Yama security module's `ptrace_scope` setting at its default of 1 on many distributions, an ordinary user can trace only their own child processes, whereas root, or a process with the `CAP_SYS_PTRACE` capability, can attach to any process. You can read the setting in `/proc/sys/kernel/yama/ptrace_scope`.

### In practice

- Trace a failing start and find the first real error:

```bash
strace -f -tt -T -o /tmp/trace.txt ./vendor-agent --start
grep -E 'EACCES|ENOENT|EPERM' /tmp/trace.txt | tail
```

- Show only file calls, only network calls, or a summary:

```bash
strace -f --trace=%file ./vendor-agent
strace -f --trace=%network ./vendor-agent
strace -c -f ./vendor-agent
```

- Attach to a hung process and read the last line:

```bash
sudo strace -f -p $PID
```

- If the last line is a `connect` to 10.20.0.15 port 8443, test it from the host: `nc -vz 10.20.0.15 8443`.
- If attaching fails with "Operation not permitted", use `sudo` and check `/proc/sys/kernel/yama/ptrace_scope`.

### Common mistakes
- Tracing without `-f`, so you only see the parent while the real work happens in a child.
- Reading every line. Search for the first `ENOENT`, `EACCES` or the final blocked call.
- Treating `ENOENT` on library or config search paths as a bug. Programs often try several locations and fail on the first few normally.
- Leaving `strace` attached to a production process. Detach with Ctrl-C when finished.
- Pasting traces into tickets without removing secrets that appear in file names or arguments.

### Key ideas
- A program reaches the outside world only through system calls, so a trace shows what it really does.
- Each failed call carries an error name such as `ENOENT`, `EACCES`, `EPERM` or `ECONNREFUSED` that explains why.
- Use `-f -tt -T -o file` for most traces and narrow with `--trace=%file` or `%network`.
- A hang shows as a last line with no result: that call is what the process waits for.
- Tracing slows the process, and attaching may need root because of `ptrace_scope`.

### Key terms
- **System call**: a request from a program to the kernel.
- **strace**: tool that prints a process's system calls.
- **ptrace**: the kernel facility debuggers and tracers use.
- **errno**: the error code returned by a failed call, shown as a name like `EACCES`.
- **futex**: a call used to wait for and signal locks between threads.

## Lesson 3: ltrace, gdb attach and core dumps with coredumpctl

Sometimes the system calls look fine and the program still misbehaves. It might sit for a minute inside a name lookup, or crash with "Segmentation fault" after a particular request. System calls only show the boundary with the kernel, so you need tools that look at the program's own library calls and at its internal call chain. This lesson covers three: `ltrace`, which prints library calls, `gdb`, a debugger that can show what a running program is doing, and core dumps, which let you study a crash after it has happened.

### Library calls with ltrace

Most programs do not call the kernel directly. They call functions in shared libraries, mainly the C library, and those functions call the kernel when needed. `getaddrinfo` looks up a host name, `malloc` asks for memory, and `SSL_connect` starts a TLS handshake. `ltrace` prints these library calls with their arguments and return values, in the same style `strace` uses for system calls. If `vendor-agent` hangs, `strace` might show only a `poll` that never ends, while `ltrace` shows that the last call was `getaddrinfo("license.vendor.example", ...)`, and you now know it is waiting for a name lookup.

You run it much like `strace`: `ltrace -f -tt ./vendor-agent`. The `-f` follows children and `-tt` adds timestamps. The tool is not installed by default on many distributions, and it works best on programs that are dynamically linked against shared libraries. A statically linked program carries its libraries inside itself, so there are no library calls to catch, and some modern programs defeat it in other ways. When `ltrace` shows nothing useful, move on to `gdb`.

### Looking inside a running program with gdb

`gdb`, the GNU debugger, can attach to a running process, pause it, and show where each thread is. The key output is a backtrace: the chain of function calls that led to the current point, innermost first. Reading it from the top tells you what the thread is doing now, and reading down tells you who called that function. A backtrace that starts at `poll`, then `getaddrinfo`, then `resolve_license_server`, then `main` says in plain words that the program called its license server lookup, which called the resolver, which is waiting in the kernel.

To see all threads without staying attached, run one command in batch mode: `sudo gdb -p $PID -batch -ex 'thread apply all bt'`. The `-p` option attaches to the process, `-batch` makes gdb run the commands and exit, `-ex` supplies a command, and `thread apply all bt` prints a backtrace of every thread. When gdb exits it detaches and the process continues. While gdb is attached, the process is stopped, so a long gdb session on a production service looks like an outage. Take the backtraces and leave.

Function names in a backtrace come from symbols. A binary built with debug information also shows file names and line numbers, but vendor programs are usually stripped, so you see only the names exported by libraries and plain addresses for the program's own code. That is often still enough. Names such as `getaddrinfo`, `pthread_mutex_lock`, `recv` or `SSL_read` identify the kind of wait, and that is what you pass to the vendor, together with the backtrace. If the addresses are all you get, ask the vendor for a build with symbols or for their debug package.

### Core dumps and coredumpctl

A crash is harder because the process is gone before you can attach. A core dump solves that: when a process dies from a signal such as `SIGSEGV` (invalid memory access) or `SIGABRT` (the program aborted itself), the kernel can save a copy of its memory and registers in a file. You can open that file in gdb later, on any machine that has the same binary, and see the backtrace of the moment of the crash.

Where the dump goes is decided by `/proc/sys/kernel/core_pattern`. On most systemd distributions this file starts with a pipe, as in `|/usr/lib/systemd/systemd-coredump %P %u %g %s %t %c %h`, which hands the dump to `systemd-coredump`. That service stores the dump, either as a file under `/var/lib/systemd/coredump` or inside the journal, along with metadata such as the PID, the user and the signal. The `coredumpctl` command reads those records. `coredumpctl list` shows the recorded crashes, with a column that says whether the core file is still available. `coredumpctl info vendor-agent` shows details for the latest crash of a matching program, including the signal and, when available, a stack trace. `coredumpctl debug vendor-agent` opens the dump in gdb, where `bt` prints the backtrace of the crashing thread and `thread apply all bt` prints all of them. `coredumpctl dump -o /tmp/core.vendor` writes the dump to a file you can copy to another system.

If you do not find a dump after a crash, check the usual causes. If `core_pattern` is a plain file name instead of a pipe, the kernel itself writes the file, and in that case the per-process limit set by `ulimit -c` applies, so a value of 0 means no file; for a shell-started test, `ulimit -c unlimited` allows it. With a pipe to `systemd-coredump`, that kernel limit is not enforced, and the service has its own size limits in `/etc/systemd/coredump.conf`, such as `ProcessSizeMax=` and `ExternalSizeMax=`, so a very large process may be truncated or not stored. A full filesystem also stops the dump.

A core file contains the whole memory of the process, which can include passwords, keys and customer data. Treat it as sensitive: keep it readable only by administrators, delete it when finished, and do not send it to a vendor without the owner's approval.

### In practice

- Library calls of a hanging program:

```bash
ltrace -f -tt ./vendor-agent
```

- If the last line is `getaddrinfo("license.vendor.example", ...`, check DNS with `getent hosts license.vendor.example`.
- Take backtraces of a running process and let it continue:

```bash
sudo gdb -p $PID -batch -ex 'thread apply all bt'
```

- Look at crashes collected by systemd:

```bash
coredumpctl list
coredumpctl info vendor-agent
coredumpctl debug vendor-agent
```

- In the gdb prompt opened by `coredumpctl debug`, `bt` prints the backtrace and `info sharedlibrary` lists the libraries that were loaded.
- Check where dumps go: `cat /proc/sys/kernel/core_pattern`. A value starting with `|/usr/lib/systemd/systemd-coredump` means systemd handles them.

### Common mistakes
- Running gdb on a production service and leaving it paused while it sits attached.
- Expecting readable function names from a stripped binary. Ask the vendor for a build with symbols if the backtrace is not useful.
- Finding no core dump because the limit is zero, the filesystem is full, or `core_pattern` points somewhere unexpected.
- Sharing a core file outside the company without checking what data it contains.

### Key ideas
- `ltrace` shows calls into shared libraries, which often names the exact wait that `strace` hides.
- `gdb -p` attaches to a running process; a backtrace shows the chain of functions behind the current point, and the process is paused while gdb is attached.
- Without symbols you still get library function names, which usually identify the kind of problem.
- A core dump is the saved memory of a crashed process; `coredumpctl` lists and opens the ones systemd collected.
- Core files can contain secrets and must be protected.

### Key terms
- **ltrace**: tool that prints a program's calls into shared libraries.
- **gdb**: the GNU debugger.
- **Backtrace**: the list of functions leading to the current point in a program.
- **Core dump**: a saved copy of a crashed process's memory.
- **coredumpctl**: command to list and inspect core dumps collected by systemd.

## Lesson 4: Zombies, D-state processes and why kill -9 does not help

Sooner or later you will meet a process that will not die. You send `kill -9`, the signal that is supposed to be unstoppable, and the process is still in the list. This is not a bug in `kill`. It happens in two different situations with two different causes, and the right fix for one is useless for the other. Learning to tell them apart takes one look at the process state, and it saves you from rebooting a server that did not need it.

### How a process ends and what a zombie is

When a process finishes, the kernel does not erase it immediately. It frees the memory and closes the files, but it keeps a small entry in the process table holding the process ID and the exit status. The reason is that the parent, the process that started it, may want to learn how it ended. The parent collects that information by calling `wait()` (or one of its relatives), and only then is the entry removed. This step is called reaping.

Between the child's exit and the parent's `wait()`, the child is a zombie. In `ps` it shows state `Z` and the name `<defunct>`. A zombie uses no CPU and no memory apart from that table entry, and it holds no files. You cannot kill it because it is already dead: signals are meant for running processes, and there is nothing left to receive one. A few zombies for a short time are normal. A growing pile means the parent has a bug and never calls `wait()`. The only thing a zombie really uses is a process ID, and since the number of IDs is limited, thousands of zombies can eventually stop the system from starting new processes.

The fix is always in the parent. If you restart or repair the parent program so that it reaps its children, the zombies go away. If the parent exits, its zombie children are adopted by PID 1 (`systemd` on most systems), which reaps them at once. Before you kill a parent, find out what it is. If it is your database or a supervisor with many healthy children, restarting it to clear a few zombies may do far more harm than the zombies do.

### Uninterruptible sleep: the D state

The second case is a live process in state `D`, uninterruptible sleep. Here the process is inside the kernel, waiting for an operation to finish, almost always input or output on a disk or a network filesystem. While it waits, the kernel does not let signals interrupt it, because stopping halfway through some I/O operations could leave data or kernel structures in a bad state. A signal such as `SIGKILL` is queued and acted on when the call returns. So `kill -9` appears to do nothing, and it will keep doing nothing for as long as the I/O does not finish or fail.

The most common cause is storage that has stopped answering. Suppose `app01` mounts `/data` from an NFS server at 10.20.0.30, and that server crashes. NFS mounts are by default hard mounts: the client retries forever instead of giving up, so that applications do not receive corrupted or missing data. Every process that touches `/data`, including a harmless `ls`, gets stuck in `D` state. Other causes are a failing disk or controller, a stuck iSCSI or multipath connection, and a hung virtual-machine disk.

D-state processes have a second effect that confuses people. Linux counts them in the load average, even though they use no CPU. A server whose load average is 40 while the CPU sits 95% idle very often has a pile of processes waiting on one dead storage path. When load looks high and CPU looks low, count the D-state processes before you look anywhere else.

### Finding the cause instead of the process

Treat D state as a symptom of the storage or network beneath, and look there. List the processes in the two states with their parent and the kernel function they wait in: `ps -eo pid,ppid,stat,wchan:32,cmd | awk '$3 ~ /^[ZD]/'`. For a zombie, the `PPID` column names the parent you need to fix. For D state, the `wchan` column and `sudo cat /proc/$PID/stack` tell you which part of the kernel it is stuck in. Names that start with `nfs` or `rpc` point to a network filesystem, and names that start with `blk` or `scsi` point to a disk.

Then confirm in the logs. `dmesg | tail` and `journalctl -k` often show messages such as `nfs: server 10.20.0.30 not responding, still trying` or `task blocked for more than 120 seconds`, which the kernel prints for a task that has been stuck for that long. As root you can ask the kernel to log the stacks of all blocked tasks by writing `w` to the SysRq trigger, `echo w | sudo tee /proc/sysrq-trigger`, and then read them with `dmesg`. This works only if the sysrq function is enabled on that system.

Fix the cause you found. If the NFS server is down, bring it back, and the stuck processes will finish by themselves and then die from the signals that were waiting for them. If the network path is lost, restore it. If a disk is failing, replace it. When a server is gone for good, you can force the mount off with `umount -f`, or detach it lazily with `umount -l`, which removes it from the namespace at once and cleans up when processes stop using it. Both can lose data that was in flight, so use them only when you accept that. A reboot is the last resort when nothing frees the process, and even a reboot can hang if it waits on the same dead storage.

### In practice

- List processes that are zombies or in D state:

```bash
ps -eo pid,ppid,stat,wchan:32,cmd | awk '$3 ~ /^[ZD]/'
```

- A zombie: find its parent and see what the parent is.

```bash
ps -o pid,ppid,stat,cmd -p $PID
ps -o pid,stat,cmd -p $PPID
```

- A D-state process: read where it waits and look for storage errors.

```bash
sudo cat /proc/$PID/stack
dmesg | tail
mount | grep nfs
```

- Ask the kernel to log all blocked tasks, then read the log:

```bash
echo w | sudo tee /proc/sysrq-trigger
dmesg | tail -n 50
```

- Fix the cause: restore the NFS server or network path, replace the failing disk, or for a dead NFS mount use `umount -f` or a lazy unmount (`umount -l`) once you accept the consequences.

### Common mistakes
- Sending `kill -9` repeatedly to a zombie or a D-state process. It cannot work and only hides the real problem.
- Killing the parent of many zombies without checking what the parent is. It may be your database or a supervisor.
- Ignoring a rising load average because CPU looks idle. Count D-state processes.
- Using a hard NFS mount without understanding it. Hard mounts retry forever by design, which is why processes block.

### Key ideas
- A zombie has exited; only its table entry remains until the parent calls `wait()`. Fix the parent, not the zombie.
- A D-state process is alive but waiting inside the kernel, usually for storage, and signals are held until the call returns.
- D-state processes raise the load average without using CPU.
- Find the cause with `wchan`, `/proc/PID/stack`, `dmesg` and the mounts, then fix the storage or network.
- Forced or lazy unmounts and reboots are last resorts.

### Key terms
- **Zombie process**: an exited process whose parent has not yet collected its exit status.
- **wait()**: the call a parent makes to collect a child's exit status.
- **Uninterruptible sleep (D state)**: a state where a process waits in the kernel and cannot be woken by signals.
- **SIGKILL**: signal 9, which cannot be caught but is delivered only when the process can receive it.
- **Reaping**: removing a zombie's entry by collecting its status.

## Lesson 5: Open files and deleted-but-open space with lsof

The monitoring system pages you at 02:10: `/var` on `app01` is 100% full. You log in and run `du -sh /var/*`, but the figures add up to 6 GB on a 50 GB filesystem. The tools disagree, nothing looks big, and the service is failing because it cannot write. This puzzle has a very common answer, and the tool for solving it, `lsof`, also answers two other questions you will ask daily: which process is using this network port, and what is stopping me from unmounting this disk?

### Why a deleted file can still use space

To understand the puzzle you need to know how Linux stores a file. The file's data and details (size, owner, permissions) are kept in a structure called an inode. A name in a directory is only a link to an inode, and the same inode can have several names. Deleting a file with `rm` removes one name and lowers the inode's link count by one. The data blocks are released only when two conditions hold at once: the link count has reached zero, and no process has the file open.

Now imagine the vendor program has been writing to `/var/log/vendor/agent.log` for months, and it has grown to 40 GB. Someone, trying to free space, runs `rm /var/log/vendor/agent.log`. The name is gone and the link count is zero, but the program still holds a file descriptor for it and keeps writing. The blocks stay allocated, the file can no longer be seen with `ls`, and the space does not come back until the program closes it or exits. This explains the mismatch: `df` asks the filesystem how many blocks are in use, and counts these 40 GB, while `du` walks the directory tree and adds up the files it can reach by name, and cannot see the deleted one. A large gap between the two is the signature of deleted-but-open files.

### Finding them with lsof

`lsof` stands for "list open files". In Unix almost everything is a file: regular files, directories, devices, network sockets and pipes. So `lsof` can show everything that processes have open, and for each entry it prints the command, PID, user, descriptor, type, size and name. Run it as root, because without `sudo` it shows only your own processes.

The option that solves the puzzle is `+L1`. The option `+L` shows the link count of each open file, and a number after it restricts the output to files whose link count is below that number, so `+L1` selects open files that have been unlinked, meaning deleted. Run `sudo lsof +L1` and you might see a line for `vendor-agent`, PID 4242, descriptor `7w` (the `w` means open for writing), size 40 GB, and the name `/var/log/vendor/agent.log (deleted)`. That is the file, the process holding it and its size, in one line.

You have two ways to get the space back. The proper way is to make the program release the file: restart the service, or signal it to reopen its log files (many daemons do that on `SIGHUP`, but check the documentation of that program first). If a restart is not possible right now, you can empty the file through the `/proc` interface. Every open descriptor is visible as a link under `/proc/PID/fd`, even for a deleted file, so `sudo truncate -s 0 /proc/4242/fd/7` sets the size of that file to zero and releases the blocks while the program keeps running. Do this only for log files. Truncating a database file or any file whose contents matter destroys it.

The lasting fix is to stop the problem from coming back. Log files should be rotated by `logrotate`, which renames or copies the log and then either signals the program to reopen it or truncates it in place (the `copytruncate` option), and nobody should delete a live log by hand. After a deletion, remember that space returns only when the last descriptor is closed.

### Other questions lsof answers

Because it sees every open file, `lsof` is the quickest tool for several everyday problems. To find which process is using a port, run `sudo lsof -i :443`. The `-i` option selects network files, and `:443` limits them to port 443. Adding `-nP` stops `lsof` from translating addresses to host names and ports to service names, which makes it faster and the output exact. To list everything one process has open, use `sudo lsof -p 4242`. To see what is open under a directory, use `sudo lsof +D /var/log`, which walks the whole tree and is slow on big ones, so use it on a narrow path. When `umount /mnt/data` fails with "target is busy", `sudo lsof +D /mnt/data` or `sudo fuser -vm /mnt/data` names the processes holding it, and you can stop them or ask their owners to.

One more check belongs with this lesson. A filesystem can refuse to create new files even though `df` shows free blocks, because it has run out of inodes, the records that describe files. `df -i` shows inode use. If `IUse%` is 100%, you have too many small files, not too much data, and the answer is different: find and remove the directory full of tiny files, such as old session or mail queue files.

### In practice

- Compare what the filesystem says with what the files add up to:

```bash
df -h /var
sudo du -xsh /var
```

- Find deleted files that are still held open (link count below one):

```bash
sudo lsof +L1
sudo lsof -nP | grep '(deleted)'
```

- Look at the descriptor and the size:

```bash
sudo ls -l /proc/$PID/fd | grep deleted
```

- Free the space without restarting the process by truncating the open file through `/proc`, for a log file only:

```bash
sudo truncate -s 0 /proc/$PID/fd/7
```

- Better in the long run: restart or signal the process so it reopens its log, and configure `logrotate` correctly.
- Other useful forms:

```bash
sudo lsof -i :443          # who uses TCP port 443
sudo lsof +D /var/log      # open files under a directory
sudo lsof -p $PID          # everything one process has open
sudo fuser -vm /mnt/data   # who blocks an unmount
df -i /var                 # inode use when writes fail but space is free
```

### Common mistakes
- Deleting a big log file instead of truncating it, then wondering why free space does not change.
- Truncating a descriptor of a process you do not understand, such as a database file. Do this only for logs.
- Running `lsof` without `sudo` and seeing only your own processes.
- Using `lsof +D` on a huge tree, which is slow. Narrow the path first.
- Forgetting that a filesystem can also run out of **inodes**; check `df -i` when `df` shows free space but writes fail.

### Key ideas
- A file's data is freed only when its link count is zero and no process has it open.
- A big gap between `df` and `du` points to deleted-but-open files.
- `sudo lsof +L1` finds them; restart the process or truncate its descriptor under `/proc/PID/fd` to release the space.
- `lsof -i :PORT`, `lsof -p PID` and `fuser -vm` answer "who uses this port, process or mount".
- Use `logrotate` so logs are never deleted by hand, and check `df -i` for inode exhaustion.

### Key terms
- **lsof**: tool that lists open files and the processes using them.
- **Deleted-but-open file**: a file whose name is gone but whose data stays until the last descriptor closes.
- **Link count**: number of names a file has; `lsof +L1` finds files with none left.
- **Inode**: the filesystem record that describes a file.
- **logrotate**: tool that rotates and compresses log files on a schedule.
