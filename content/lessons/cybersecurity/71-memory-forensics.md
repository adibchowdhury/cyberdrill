# Module 71: Memory Forensics

A disk shows what was saved. Memory shows what was running. Some malware never touches the disk, and almost all of it leaves traces in memory that the disk does not hold: the processes that were running, the network connections that were open, the commands that were typed and the code injected into legitimate programs. This module covers what lives only in memory, how to capture it without ruining it, how to read it with the open-source Volatility 3 framework, how to spot process hollowing and injection, and how to turn findings into indicators of compromise (IOCs) others can search for. Work only on systems and images you are authorised to examine.

## Lesson 1: What lives only in memory

Random access memory (RAM) holds everything a computer is doing right now, and most of it is gone when the power is. That makes it the most valuable and the most fragile evidence on a machine.

### Key ideas
- **Running processes and their loaded modules.** The list of processes, their parents, their command lines and the libraries each one has loaded.
- **Network state.** Open and recently closed connections and listening ports, with the process that owns each.
- **Code that never reached the disk.** Fileless malware, injected code and decrypted payloads exist in memory, often as the only copy.
- **Secrets in use.** Encryption keys, passwords, session tokens and clipboard contents sit in memory while in use. This is also why attackers read memory, and why defenders protect it.
- **Command history and artefacts.** Recent commands, open files and registry data cached by the operating system.
- **Order of volatility** (module 69): the CPU and RAM change fastest, then network state and processes, then disk, then logs and backups. Collect the most fragile evidence first.
- Memory forensics answers questions the disk cannot: "what was that process really doing?", "where was it connecting?" and "was something hiding?"

### In practice
- Decide early in an incident whether memory is worth capturing. A host with an active intruder, an unexplained outbound connection or suspected fileless malware usually is.
- Before powering anything off, ask: would we lose evidence? A shutdown clears memory. Isolating the host from the network (module 67) keeps it running and keeps the evidence.

### Common mistakes
- Rebooting or "cleaning up" a suspect machine before capturing memory.
- Assuming the disk holds the whole story.
- Capturing memory late, after the attacker's process has exited.

### Key terms
- **RAM**: the working memory of a computer, cleared at power off.
- **Volatile data**: data that is lost when power is lost.
- **Fileless malware**: malicious code that runs from memory without a normal file on disk.
- **Process**: a running program.

## Lesson 2: Acquisition tools and pitfalls

Capturing memory is called **acquisition**. The tool you run changes the machine, so the aim is to change as little as you can and to record exactly what you did.

### Key ideas
- Common acquisition tools: **WinPmem**, **Magnet RAM Capture** and **DumpIt** for Windows; **AVML** and **LiME** for Linux. Virtual machines can be captured from the hypervisor by suspending the machine and taking its memory file, which causes no tool to run inside the guest.
- Windows also keeps memory-related files on disk: **hiberfil.sys** (the hibernation file) and **pagefile.sys** (swapped-out memory). They are useful secondary sources.
- **Run the tool from external, trusted media** and write the image to a different drive. Do not install anything on the suspect machine and do not save the image to the machine's own disk.
- **Acquisition changes memory.** Running the tool loads it into memory and the system keeps running while the copy is made, so the image can contain inconsistencies, called **smear**. Write down the tool, the version, the time and who ran it.
- **Size.** An image is as large as the installed RAM (32 GB of RAM means a 32 GB file), so plan storage and transfer time.
- **Disk encryption.** Keys for full disk encryption (such as BitLocker) live in memory. Capturing memory before power off may be the only way to recover them. Powering off first loses them.
- **Attackers fight back.** Some malware detects analysis tools or hides from them. A kernel-level capture tool is harder to fool than one that asks the operating system to cooperate.
- After capture, calculate a **hash** of the image and store the original read-only (module 69). Work on copies.

### In practice
- On an authorised test machine, an acquisition with WinPmem looks like this, and the hash comes straight after:

```powershell
.\winpmem_mini_x64.exe E:\evidence\host01-memory.raw
Get-FileHash E:\evidence\host01-memory.raw -Algorithm SHA256
```

- Record in the case notes: host name, time in UTC, tool and version, who ran it, where the image is stored and its SHA-256 hash.
- For a cloud virtual machine, check what your provider supports for memory capture before an incident.

### Common mistakes
- Writing the memory image to the suspect machine's own disk.
- Using a tool nobody has tested, on a machine you cannot afford to crash.
- Not recording the tool, time and hash.
- Forgetting that the capture itself is a change to the system and must be documented.

### Key terms
- **Acquisition**: making a forensic copy of evidence.
- **Memory image**: a file containing a copy of a machine's memory.
- **Smear**: inconsistency in an image caused by memory changing while it is copied.
- **hiberfil.sys / pagefile.sys**: Windows files that hold memory contents on disk.

## Lesson 3: Volatility 3: processes, network, handles and injected code

**Volatility 3** is an open-source framework that reads a memory image and presents it as the operating system's own structures: processes, connections, files and more. Each kind of question has a **plugin**.

### Key ideas
- Volatility 3 identifies the operating system and builds its view from symbol tables. The first step is always to confirm what it sees with `windows.info`.
- **Process plugins**: `windows.pslist` walks the operating system's list of active processes. `windows.pstree` shows the parent-child relationships. `windows.psscan` searches memory for process structures directly, so it can also find processes that have exited or that were removed from the normal list (a sign someone is hiding one).
- **Command lines**: `windows.cmdline` shows the arguments each process was started with, often the most revealing field.
- **Network**: `windows.netscan` lists connections and listening sockets with their owning process, so an unexpected outbound connection can be tied to a program.
- **Handles and files**: `windows.handles` lists what a process has open (files, registry keys, mutexes). `windows.filescan` finds file objects in memory. `windows.dlllist` lists the libraries a process loaded.
- **Injected code**: `windows.malfind` looks for memory regions that are readable, writable and executable and not backed by a file on disk. These regions are rare in normal programs and common where code has been injected.
- Linux images have the same idea with `linux.pslist`, `linux.bash` and others, given matching symbol tables.
- A plugin's output is evidence, not a verdict. Always check a finding against another source.

### In practice
- A first pass over an image of a workstation where a user reported odd behaviour:

```bash
vol -f host01-memory.raw windows.info
vol -f host01-memory.raw windows.pstree
vol -f host01-memory.raw windows.cmdline
vol -f host01-memory.raw windows.netscan
```

- Look for a process with an odd parent (a document viewer starting a shell), a command line with an encoded or hidden script, or a connection from a process that should never use the network. Compare `pslist` against `psscan` for anything that appears in only one.
- Save the output of every command to a file with the case number, so another analyst can repeat your work.

### Common mistakes
- Running every plugin and reading none of the output closely.
- Trusting `pslist` alone, which a rootkit can alter.
- Skipping `windows.info` and using the wrong operating system profile or symbols.
- Treating one odd process as proof of compromise without context.

### Key terms
- **Volatility 3**: an open-source memory forensics framework.
- **Plugin**: a Volatility module that answers one kind of question about an image.
- **Handle**: a reference a process holds to an open object such as a file or registry key.
- **Mutex**: a named object programs use to coordinate, which malware often uses as a marker.
- **Symbol table**: data that describes the operating system's internal structures.

## Lesson 4: Spotting process hollowing and injection

Attackers hide inside legitimate processes so that a list of programs looks normal. Memory analysis exposes the mismatch between what a process claims to be and what it contains.

### Key ideas
- **Code injection** places attacker code inside another running process. **Process hollowing** starts a legitimate program in a suspended state, replaces its code in memory with the attacker's, and lets it run. To a casual look, it is still `svchost.exe` or `explorer.exe`. Both are techniques in MITRE ATT&CK (module 40) under process injection.
- The signs in memory:
  - **Executable memory with no file behind it.** `windows.malfind` flags private regions marked readable, writable and executable. A region that starts with the `MZ` header of a Windows executable inside a process that should not hold one is a strong clue.
  - **Wrong parent.** On Windows, `svchost.exe` is normally started by `services.exe`, and `services.exe` by `wininit.exe`. An `svchost.exe` started by anything else, or running from outside `C:\Windows\System32`, is suspect.
  - **Wrong behaviour.** A process that normally makes no network connections, but has an outbound one in `windows.netscan`.
  - **Mismatch with disk.** The image on disk is a normal file, while the memory contents are different.
- Normal software can also use executable memory, such as just-in-time compilers in browsers and some security products. Check the process name, the parent and the surrounding evidence before deciding.
- Use more than one signal. A hit from `malfind` alone is a lead. A hit plus an odd parent plus an outbound connection is a finding.

### In practice
- Work from the lead outward:

```bash
vol -f host01-memory.raw windows.malfind
vol -f host01-memory.raw windows.pstree --pid 3128
vol -f host01-memory.raw windows.netscan
```

- Dump the suspect region or process for study in a safe analysis environment (module 72):

```bash
vol -f host01-memory.raw -o ./out windows.pslist --pid 3128 --dump
```

- Write down for each finding: process name and ID, parent, command line, region address, why it is suspicious and what else supports it.

### Common mistakes
- Treating every `malfind` result as malware.
- Looking only at process names. Attackers choose names that blend in.
- Running a dumped file on a normal machine instead of an isolated analysis one.
- Stopping at "injected" without asking what it connected to and what it did.

### Key terms
- **Process injection**: running code inside the memory of another process.
- **Process hollowing**: replacing a legitimate process's code in memory with malicious code.
- **Private memory region**: memory that belongs to one process and is not mapped to a file.
- **Parent process**: the process that started another process.

## Lesson 5: Turning memory findings into IOCs

Findings in one image are useful. Findings turned into **indicators of compromise (IOCs)** let the whole organisation check whether the same thing happened anywhere else.

### Key ideas
- IOCs from memory: IP addresses and domain names from network connections, file names and paths, hashes of dumped files, mutex names, registry keys, command-line patterns and strings found in injected code.
- Not all IOCs are equal. A hash of one malware sample is precise, but trivial for the attacker to change. A behaviour pattern, such as an office program starting a shell with an encoded command, lasts longer. This is the idea of the pyramid of pain (module 38).
- **YARA** rules describe patterns in files or memory, so you can scan other hosts' memory or files for the same code. Volatility 3 can apply YARA rules to memory with plugins such as `windows.vadyarascan`.
- Write each IOC with its **context**: where it was seen, when, how confident you are and what it was tied to. An address with no context becomes a blocklist entry that someone later cannot explain.
- **Check before you block.** Test indicators against normal traffic so you do not block a shared service or a legitimate address (module 38).
- Share indicators in structured formats (such as STIX) with your SIEM and threat intelligence tools (module 34), so detections can be built from them.
- Feed the finding back: add a detection rule for the technique, not only the single sample.

### In practice
- Build a table of IOCs from the case, using only addresses in documentation ranges for the example:

| Type | Value | Source | Confidence |
|---|---|---|---|
| IP address | `203.0.113.77` | `windows.netscan`, PID 3128 | High |
| Mutex | `Global\example-mutex` | `windows.handles`, PID 3128 | Medium |
| SHA-256 | (hash of dumped module) | `windows.pslist --dump` | High |

- Search other hosts' logs and endpoint data for each indicator, and record every host that matches.
- Turn the behaviour into a detection: for example, an alert on a document viewer spawning a shell that then makes an outbound connection.

### Common mistakes
- Blocking an indicator with no checking or context.
- Sharing only hashes, which change with the next build.
- Keeping IOCs in one analyst's notes instead of the team's tools.
- Forgetting to expire old indicators that no longer mean anything.

### Key terms
- **IOC (indicator of compromise)**: a piece of evidence that a system may have been compromised.
- **YARA**: a rule language for matching patterns in files and memory.
- **STIX**: a standard format for sharing threat intelligence.
- **Confidence**: how sure you are that an indicator is malicious.
