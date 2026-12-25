# Module 71: Memory Forensics

A disk shows what was saved. Memory shows what was running. Some malware never touches the disk, and almost all of it leaves traces in memory that the disk does not hold: the processes that were running, the network connections that were open, the commands that were typed and the code injected into legitimate programs. This module covers what lives only in memory, how to capture it without ruining it, how to read it with the open-source Volatility 3 framework, how to spot process hollowing and injection, and how to turn findings into indicators of compromise (IOCs) others can search for. Work only on systems and images you are authorised to examine.

## Lesson 1: What lives only in memory

Suppose the help desk at Larkspur Analytics (an invented company) reports that a finance workstation, `WS-FIN-07`, is sending traffic to an address nobody recognises. An analyst looks at its disk and finds nothing unusual: no strange programs, no new files. Yet the traffic is real. The explanation is often in memory, the part of a computer that holds what it is doing right now. This lesson explains what memory holds that the disk does not, why it disappears so easily, and how that should shape the first minutes of an investigation. By the end you should be able to decide whether capturing memory is worth doing and say what you would lose by getting the order wrong.

### Two kinds of storage

A computer has long-term storage, the disk, which keeps files after the power goes off. It also has **random access memory (RAM)**, the fast working space where programs are loaded and run. When you open a program, its code and data are copied from disk into RAM, and the processor works on them there. RAM is **volatile**: when the power is cut, its contents vanish within seconds.

This difference matters to an investigator because the disk holds what was *saved*, while RAM holds what is *happening*. A program that has been started has a **process**, which is the operating system's record of one running program, and everything about that process (its code, its data, the network connections it has opened, the passwords it is holding) lives in RAM.

### What memory holds that the disk does not

The first thing is the live list of processes: which programs are running, which program started each one (its **parent**), the command line each was given, and which libraries each has loaded. A single odd command line, such as a script launched with a long encoded argument, can explain an entire intrusion.

The second is network state. The operating system keeps a table of open and recently closed connections and listening ports, and records which process owns each. That is how an analyst ties a suspicious connection to a particular program rather than just to a computer.

The third, and the most important for modern attacks, is code that never reached the disk. **Fileless malware** runs entirely from memory, often loaded by a legitimate tool such as PowerShell, so no malicious file exists to scan. Even malware that does start from a file frequently **unpacks** itself in memory: the file on disk is scrambled, and the real code appears only after it runs. The unpacked copy in memory is the one you want to study, and it may exist nowhere else.

The fourth is secrets in use. Programs that handle passwords, encryption keys and session tokens must hold them in memory while they work. Keys for full-disk encryption, such as BitLocker, are held in memory while the disk is unlocked. This is exactly why attackers try to read memory, and why defenders protect it. It also means that memory can hold the very key that makes an encrypted disk readable.

Finally the operating system caches recent activity in memory: commands that were typed in a console, files that were open, and pieces of the registry. These are often richer than the logs on disk.

### The order of volatility

Forensic practice ranks evidence by how fast it disappears, a principle called the **order of volatility** (module 69). From most fragile to most durable it runs roughly: processor registers and cache, then RAM, then network state and running processes, then disk, then logs, then backups. The rule is to collect the most fragile evidence first. For a suspected intruder on a live machine, that places memory above the disk. If you image the disk first and the attacker's process exits or the machine is rebooted in the meantime, the most valuable evidence is gone.

This order has a consequence people find unintuitive. The usual instinct on finding a compromised machine is to pull the plug. For a forensic investigator, that is the worst move, because a shutdown erases everything in this lesson. Instead, isolate the machine from the network (module 67) so the attacker cannot reach it or steal more, but leave it powered on so memory can be captured. Keeping the machine running has a cost: the attacker's code may still be running too. That is a trade-off for the incident lead to make, which is why the decision belongs in the early minutes, not after the fact.

### What memory analysis can answer

Memory forensics lets you ask questions the disk cannot answer. What was that process really doing? Where was it connecting, and who started it? Was something hiding from the process list? Which code was actually running, regardless of what the file on disk says? Lessons 3 and 4 show how to ask these with Volatility 3. The first question, though, is whether to capture at all. A machine with an active intruder, an unexplained outbound connection, or suspected fileless malware usually deserves a memory capture. A machine that simply had a known-bad file quarantined by antivirus usually does not.

### In practice

- Decide early. When an alert says a workstation is talking to an unknown address, the analyst's first question to the incident lead should be "do we capture memory before we do anything else?"
- Before powering anything off, ask what would be lost. A shutdown clears memory, and so can a reboot after patching.
- Isolating the host from the network keeps it running and keeps the evidence. For `WS-FIN-07`, that means disabling its network port or applying a quarantine rule in the endpoint tool, not turning it off.

### Common mistakes

- Rebooting or "cleaning up" a suspect machine before capturing memory.
- Assuming the disk holds the whole story.
- Capturing memory late, after the attacker's process has exited.

### Key ideas
- RAM holds what a computer is doing now: processes, command lines, network connections, loaded code and secrets in use. It is cleared when power is lost.
- Fileless malware and unpacked malware may exist only in memory.
- Disk encryption keys and other secrets are in memory while in use.
- The order of volatility says to collect memory before disk, logs and backups.
- Isolate a suspect host from the network but leave it running until memory is captured.

### Key terms
- **RAM**: the working memory of a computer, cleared at power off.
- **Volatile data**: data that is lost when power is lost.
- **Fileless malware**: malicious code that runs from memory without a normal file on disk.
- **Process**: a running program.

## Lesson 2: Acquisition tools and pitfalls

Capturing memory is called **acquisition**. It is unusual among forensic tasks because the thing you are copying is changing while you copy it, and the tool you run to copy it is itself loaded into that memory. This lesson explains how acquisition works, which tools do it, and how to make the capture defensible. By the end you should be able to plan a capture of a Windows machine, a Linux machine and a virtual machine, and write down what a later reviewer would need.

### What acquisition produces

The result of acquisition is a **memory image**, a single file that holds a copy of the machine's memory. If the machine has 32 GB of RAM, the image is about 32 GB, so storage and transfer time have to be planned in advance. A laptop with 16 GB of RAM fills most of a small flash drive, and copying a server image over a slow link can take hours. Keep a fast external drive with plenty of free space in the incident kit, and check its free space before you start, because a capture that fails halfway leaves you nothing useful. The image is later opened with analysis software, which reads the operating system's structures out of it (lesson 3).

### Tools by platform

On Windows, common acquisition tools include **WinPmem**, **Magnet RAM Capture** and **DumpIt**. On Linux, the usual tools are **AVML**, which captures from a running system as a single static program without needing a custom kernel module (it cannot capture when the kernel's lockdown feature is enabled), and **LiME**, a kernel module that must be built to match the running kernel. All of them work by reading physical memory at a low level, which is more reliable than asking the operating system politely for its memory, because a hostile program can lie to the operating system but has a harder time lying to a driver that reads the hardware.

Virtual machines have an easier route. Because a VM's memory is a file or a block of the hypervisor's memory, the hypervisor can **suspend** the machine or take a snapshot that includes memory, which produces a memory file (for VMware, a `.vmem` file) without running any tool inside the guest. This leaves the guest operating system and any malware in it untouched, and it is the preferred method where you control the hypervisor. For a cloud VM, check in advance what your provider offers, because the options differ and some need to be set up before an incident.

Windows also keeps memory on disk in two places. **hiberfil.sys**, the hibernation file, holds a copy of memory saved when the machine hibernates. **pagefile.sys**, the paging file, holds pieces of memory that the system swapped out to make room. Neither is as complete or current as a live capture, but both are valuable secondary sources, especially when a live capture was not possible.

### Why acquisition changes the machine

Running a tool on the suspect machine changes it. The tool is loaded into memory, using space that may have held evidence. While the tool copies memory, which can take minutes, the system keeps running, so a page copied at the start and a page copied at the end may belong to different moments. The image can therefore contain inconsistencies, called **smear**, where related structures do not match. Smear is normal, and analysts learn to recognise it, but it means a capture is a close approximation, not a perfect photograph.

Because the act of capture is a change, the rule is to minimise it and document it. Run the tool from external, trusted media such as a USB drive or a network share, never install it onto the suspect machine, and write the image to a different drive, never the suspect's own disk. Writing a 32 GB image to the machine's own disk would overwrite data in unallocated space that may hold deleted evidence.

### Attackers fight back

Some malware detects analysis tools, or hides its memory from the operating system's normal view. A capture tool that works inside the operating system's ordinary interfaces can be fooled. A tool that loads its own driver and reads physical memory directly is harder to fool, though still not immune. If an acquisition fails or the tool is blocked, that is a clue about the malware, so note it. If your first tool fails, try a second one from your kit rather than giving up, and record each attempt. In the worst case, a hypervisor-level capture or the hibernation file may still give you something to analyse.

### Keep the evidence credible

Immediately after capture, calculate a **hash** of the image, a SHA-256 fingerprint of its contents (module 69). Record the hash, store the original image read-only, and work on copies. When a copy is made for an analyst, hash it too and check that the two hashes match, so a corrupted transfer is caught at once instead of producing strange results hours into the analysis. If anyone later asks whether the image changed between capture and report, the hash answers the question. Record also the host name, the time in UTC, the tool and its version, who ran it, and where the image is stored.

### In practice

On an authorised test machine, an acquisition with WinPmem looks like this, with the hash immediately after:

```powershell
.\winpmem_mini_x64.exe E:\evidence\host01-memory.raw
Get-FileHash E:\evidence\host01-memory.raw -Algorithm SHA256
```

The first command runs the tool from the current folder (which should be your external media) and writes the image to the second argument, the `E:` drive, which is separate from the suspect's disk. The second prints the SHA-256 hash for your notes. Exact tool names and options differ between WinPmem releases, so check the version you downloaded with its help output before an incident, not during it.

For `WS-FIN-07`, the case notes would read: host `WS-FIN-07`, captured at 2026-12-10T14:32Z, WinPmem (version noted), run by the on-call analyst, image on the evidence drive, SHA-256 recorded. The same notes should say that the machine was isolated from the network first.

Practise the acquisition on a test machine, so your first real capture is not also your first attempt. Check that your evidence drive has more free space than the RAM size.

### Common mistakes

- Writing the memory image to the suspect machine's own disk.
- Using a tool nobody has tested, on a machine you cannot afford to crash.
- Not recording the tool, time and hash.
- Forgetting that the capture itself is a change to the system and must be documented.

### Key ideas
- Acquisition copies memory into an image file about as large as the installed RAM.
- Common tools: WinPmem, Magnet RAM Capture and DumpIt on Windows, AVML and LiME on Linux. A hypervisor can capture a VM without running anything inside it.
- `hiberfil.sys` and `pagefile.sys` hold memory contents on disk and are useful secondary sources.
- Run the tool from external trusted media and write the image to a different drive.
- The capture changes the machine and the image can have smear, so document the tool, time and hash.
- Capture before power off, because disk encryption keys live in memory.

### Key terms
- **Acquisition**: making a forensic copy of evidence.
- **Memory image**: a file containing a copy of a machine's memory.
- **Smear**: inconsistency in an image caused by memory changing while it is copied.
- **hiberfil.sys / pagefile.sys**: Windows files that hold memory contents on disk.

## Lesson 3: Volatility 3: processes, network, handles and injected code

You now have a memory image of `WS-FIN-07`, a file of many gigabytes. On its own it is just bytes. This lesson introduces **Volatility 3**, the open-source memory forensics framework that turns those bytes into the operating system's own view: processes, connections, files and more. By the end you should be able to run a first pass over an image, read the main plugins' output, and say which question each plugin answers and where it can mislead you.

### How Volatility reads an image

Every operating system keeps its own bookkeeping in memory: a data structure for each process, one for each network connection, one for each open file. The layout of these structures differs between versions of the operating system. Volatility 3 handles this with **symbol tables**, data that describes where each structure's fields sit for a particular operating system build. It uses them to find the structures in the image and read them correctly. If the symbols do not match the operating system in the image, the output is empty or wrong, so the first step is always to confirm what Volatility sees.

You run it from the command line, giving the image with `-f` and then the name of a **plugin**, a module that answers one kind of question. The general form is `vol -f <image> <plugin>`. Depending on how you installed it, the command may be `vol`, `vol.py` or `python3 vol.py`. To see which plugins your version has, run its help. Plugin names have changed between releases: the injected-code plugin is now `windows.malware.malfind`, and the older name `windows.malfind` is a deprecated alias that the project scheduled for removal in June 2026, so older tutorials may use a name your version no longer has. Check the names in your own version before relying on a tutorial.

### Processes: what was running

Three plugins list processes, and the differences between them are worth understanding.

`windows.pslist` walks the operating system's own list of active processes, the same list the Task Manager uses. It is quick and usually correct. `windows.pstree` presents the same information as a tree, with each process indented under its parent, which makes the question "who started this?" easy to answer at a glance. `windows.psscan` works differently: instead of following the operating system's list, it searches the whole image for the pattern of a process structure. That means it can find processes that have exited but whose structure is still in memory, and processes that malware has removed from the official list to hide. A process that appears in `psscan` but not in `pslist` deserves attention.

`windows.cmdline` shows the command line each process was started with, and it is often the most revealing field in the whole image: a script run with a long encoded argument, or a program started from an unusual folder.

### Network and handles

`windows.netscan` lists network connections and listening sockets found in memory, each with the process that owns it, the local and remote address, and the state. It answers "where was that process talking to?"

A **handle** is a reference a process holds to an open object: a file, a registry key, another process, or a **mutex**, a named object programs use to coordinate and that malware often creates as a marker so it does not infect the same machine twice. `windows.handles` lists a process's handles, `windows.filescan` finds file objects in memory, and `windows.dlllist` lists the libraries a process has loaded. Together they show what a process was touching.

### Injected code

`windows.malware.malfind` (often called just `malfind`) looks for memory regions that are readable, writable and executable, and that are not backed by a file on disk. Ordinary programs seldom need memory like this, but code injected into a process by an attacker often lives in it. Lesson 4 explains how to judge these hits. For now, remember that the plugin reports where it found suspicious memory, not that the memory is malicious: it hands you a process, an address and the first bytes of the region, and the judgement is yours. Each hit should be followed by the process tree, the command line and the network view for the same process.

Linux images work on the same principle, with plugins such as `linux.pslist` and `linux.bash`, provided you have symbol tables that match the kernel.

### Reading output with care

A plugin's output is evidence, not a verdict. A rootkit can alter the data a plugin reads, which is why you compare more than one plugin. An unusual process may be a legitimate administration tool. Look for a combination: a strange parent, a suspicious command line and an unexpected connection, and write down where each fact came from. If two plugins disagree, say so in your notes rather than choosing the answer you prefer, because the disagreement is itself a finding. Also keep in mind that the image is a snapshot taken at one moment: a process that is missing may have exited before the capture, and a connection that is missing may have closed. Absence in an image is weaker evidence than presence.

### In practice

A first pass over the image from `WS-FIN-07`, where a user had reported odd behaviour:

```bash
vol -f host01-memory.raw windows.info
vol -f host01-memory.raw windows.pstree
vol -f host01-memory.raw windows.cmdline
vol -f host01-memory.raw windows.netscan
```

`windows.info` confirms Volatility has identified the operating system and prints its version and the time of the capture. The others then answer in turn: what was running and under which parent, how each process was started, and what it was connected to. A tree like the following (invented, trimmed) tells a story at once:

| PID | Process | Parent | Note |
| --- | --- | --- | --- |
| 4120 | explorer.exe | (logon session) | Normal desktop |
| 5316 | winword.exe | explorer.exe | User opened a document |
| 3128 | svchost.exe | winword.exe | Unexpected parent |

A `svchost.exe` started by Word is wrong, because Windows starts `svchost.exe` from its services process. Follow it with `windows.netscan` to see if PID 3128 holds a connection, and compare `pslist` with `psscan` for anything that appears in only one. Save the output of every command to a file named with the case number, so another analyst can repeat your work and check your conclusions.

### Common mistakes

- Running every plugin and reading none of the output closely.
- Trusting `pslist` alone, which a rootkit can alter.
- Skipping `windows.info` and using the wrong operating system profile or symbols.
- Treating one odd process as proof of compromise without context.

### Key ideas
- Volatility 3 reads an image using symbol tables and answers questions through plugins, run as `vol -f <image> <plugin>`.
- `pslist` and `pstree` show the operating system's process list and parent relationships. `psscan` searches memory and can find hidden or exited processes.
- `cmdline` shows how each process was started, and `netscan` ties connections to processes.
- `handles`, `filescan` and `dlllist` show what a process had open or loaded.
- `malfind` flags executable memory with no file behind it, and its hits are leads, not verdicts.
- Plugin names vary by version, and one plugin's output should always be checked against another.

### Key terms
- **Volatility 3**: an open-source memory forensics framework.
- **Plugin**: a Volatility module that answers one kind of question about an image.
- **Handle**: a reference a process holds to an open object such as a file or registry key.
- **Mutex**: a named object programs use to coordinate, which malware often uses as a marker.
- **Symbol table**: data that describes the operating system's internal structures.

## Lesson 4: Spotting process hollowing and injection

Attackers want their code to run, but not to be noticed. One of the oldest tricks is to run it inside a program the system already trusts, so that a list of processes shows a familiar name. This lesson explains two such techniques, how they work in principle, and what they leave behind in memory that an analyst can see. By the end you should be able to examine a suspect process in an image, weigh the evidence, and write a finding that separates a lead from a conclusion. The aim is recognition and defence, not building these techniques.

### Injection and hollowing in plain terms

Every process has its own private area of memory. **Code injection** is any technique that places attacker code inside another process's memory and gets it to run there, so the code borrows that process's name, permissions and network access. MITRE ATT&CK (module 40) catalogues the family under Process Injection (T1055).

**Process hollowing** (T1055.012) is one specific method. As ATT&CK describes it, the attacker starts a legitimate program, for example `svchost.exe`, in a **suspended** state, meaning created but not yet running. They then empty out the program's real code from its memory, write their own code into the space, point the process at it, and let it run. From outside, it still looks like `svchost.exe`: same name, same entry in the process list. Inside, it is something else entirely. The hollowed process normally inherits the security rights of whoever created it, so the technique hides the attacker rather than raising their privileges.

### The signs memory exposes

The deception works at the level of names, and memory analysis works at the level of contents, so the mismatch shows up. Four signs are worth knowing.

The first is **executable memory with no file behind it**. Normally, a process's code is loaded from a file, and the operating system knows which file. Injected code was written into the process directly, so it sits in a **private memory region** with no file behind it, and that region is marked as readable, writable and executable. This is exactly what `windows.malfind` searches for. A region that begins with the letters `MZ`, the header of a Windows executable, inside a process that should not hold another program, is a strong clue.

The second is the **wrong parent**. Legitimate Windows processes have predictable parents. `svchost.exe` is normally started by `services.exe`, which is started by `wininit.exe`. A `svchost.exe` that was started by `winword.exe` or by `explorer.exe`, or one whose image path is not `C:\Windows\System32`, is suspect. The process tree from lesson 3 shows this immediately.

The third is **wrong behaviour**. A process that normally makes no network connections, but holds an outbound connection in `windows.netscan`, has changed its purpose.

The fourth is **mismatch with disk**. The file on disk is a genuine, correctly signed program, while the contents in memory differ from it. Comparing the two is how you confirm hollowing.

### Why one signal is not enough

Normal software uses executable memory too. Web browsers and other programs with **just-in-time compilers** generate code as they run, and some security products inject their own code into other processes to monitor them. A `malfind` hit on a browser may be perfectly innocent. So the discipline is to combine signals: a hit from `malfind` alone is a lead, but a hit plus the wrong parent plus an unexpected outbound connection is a finding. Write each finding with the process name and ID, its parent, its command line, the region address, why it looks wrong and what else supports it.

In the `WS-FIN-07` case, PID 3128 is named `svchost.exe`, has Word as its parent, has a private executable region starting `MZ`, and holds a connection to `203.0.113.77` on port 443 (an example address from a documentation range). Each fact alone has an innocent explanation. Together they describe a process doing something `svchost.exe` should never do.

### Going further safely

When you need to study the injected code, extract it and examine it in an isolated analysis environment (module 72), never on a normal workstation. A dumped file is potentially live malware. After you identify the code, the question that matters to the investigation is what it did: what it connected to, what it read, what else it started. Stopping at "it was injected" leaves the story half told. Tie the memory finding back to the other evidence you hold, such as proxy logs showing the same address, or the email that delivered the document, so the timeline from first contact to injection is complete.

Defenders can also use this knowledge before an incident. Endpoint security tools can be configured to block the behaviour sequence of hollowing, which ATT&CK lists as a mitigation, and to alert when a system process is created in a suspended state and then modified.

### In practice

Work from the lead outward:

```bash
vol -f host01-memory.raw windows.malware.malfind
vol -f host01-memory.raw windows.pstree --pid 3128
vol -f host01-memory.raw windows.netscan
```

`malfind` lists suspect regions with the process, address and the first bytes of each. `pstree --pid 3128` narrows the tree to that process and its relatives, so you can see where it came from. `netscan` then shows what it connected to. To extract the process for study, many Volatility 3 plugins accept a `--dump` option that writes files to the output folder you give with `-o`:

```bash
vol -f host01-memory.raw -o ./out windows.pslist --pid 3128 --dump
```

Run `vol -h` with the plugin name for your version to confirm which options it supports. Keep the dumped files in the analysis environment and record their hashes straight away.

### Common mistakes

- Treating every `malfind` result as malware.
- Looking only at process names. Attackers choose names that blend in.
- Running a dumped file on a normal machine instead of an isolated analysis one.
- Stopping at "injected" without asking what it connected to and what it did.

### Key ideas
- Injection runs attacker code inside another process. Hollowing starts a legitimate program suspended and replaces its code in memory.
- Signs in memory: executable private regions with no file behind them, a wrong parent, unexpected behaviour such as a network connection, and a mismatch with the file on disk.
- Normal software, such as browsers and security tools, also uses executable memory, so one signal is only a lead.
- Combine several signals before calling it a finding, and record process, parent, command line, address and reasons.
- Study dumped code only in an isolated environment, and follow it to what it did.

### Key terms
- **Process injection**: running code inside the memory of another process.
- **Process hollowing**: replacing a legitimate process's code in memory with malicious code.
- **Private memory region**: memory that belongs to one process and is not mapped to a file.
- **Parent process**: the process that started another process.

## Lesson 5: Turning memory findings into IOCs

A finding in one memory image helps one investigation. The same finding, turned into something other people can search for, helps the whole organisation. An **indicator of compromise (IOC)** is a piece of evidence that a system may have been compromised: an address, a file hash, a name. This lesson shows how to extract indicators from what you found, how to judge their value, and how to share and use them. By the end you should be able to build an IOC table from a case, say which entries will last and which will not, and turn the behaviour you saw into a detection.

### Where indicators come from in memory

Every earlier lesson produced raw material. `netscan` gave an IP address and port. The injected region and the dumped module give a file hash and strings inside the code, such as a configuration with a server name. `handles` gave a mutex name. `cmdline` gave a command-line pattern. The registry keys and file paths the process touched add more. Each can become an indicator, but they are not equally useful. In the `WS-FIN-07` case you would also note which user was logged on, which document was open, and the time the injected process first appeared, because those details tie each indicator to a place and a moment, which is what lets someone else decide whether a match on their own machine is the same incident.

### Precise indicators and lasting indicators

A hash of one malware sample is precise: it matches that exact file and nothing else. It is also easy for an attacker to defeat, since changing one byte and recompiling gives a new hash. An IP address is similarly cheap to change. Behaviour is harder to change. An attacker can change a hash in seconds but needs real effort to stop an office program starting a shell or to change how their code injects itself. This is the idea of the pyramid of pain (module 38): the higher up the pyramid an indicator sits, from hashes up through addresses, names, tools and finally behaviour, the more pain it causes the attacker to change it.

So collect all of them, but invest in the lasting ones. Use hashes and addresses to find *this* attack on other machines now, and behaviours to catch the *next* one.

### Giving an indicator context

An address with no explanation becomes a blocklist entry that someone later cannot justify and is afraid to remove. Write each indicator with its **context**: where it was seen (which plugin, which process), when, how sure you are, and what it was tied to. **Confidence** matters because indicators are not equally reliable: an address seen in a live connection from an injected process is high confidence, while a mutex name guessed from one string is lower.

Check indicators before you block them. Test an address and domain against normal traffic, so you do not block a content delivery network or a legitimate service shared with thousands of others. Remove indicators that have gone stale. An address used by an attacker today may belong to someone else next month.

### Searching with YARA

**YARA** is a rule language for describing patterns in files or memory: a set of strings or byte sequences and a condition for matching them. A YARA rule built from distinctive strings in the injected code lets you scan other machines' memory or files for the same malware, even when the file name and hash differ. Volatility 3 can apply YARA rules to the memory of processes with plugins such as `windows.vadyarascan`, and endpoint tools can run them across many hosts.

### Sharing and using the indicators

Keep indicators where the team's tools can use them, not in one analyst's notes. A common standard for exchanging threat information is **STIX**, a structured format that security information and event management systems (SIEMs, module 34) and threat intelligence platforms can import, so that detections can be built from it. Search logs and endpoint data for each indicator and record every host that matches: that is how a single memory image grows into an assessment of how far the attack spread.

Finally, feed the lesson back into detection. The most valuable output of the case is not the list of addresses but a rule for the technique: an alert when a document viewer starts a shell, or when `svchost.exe` has an unexpected parent and a network connection.

### In practice

Build a table of IOCs from the case. The example uses only addresses from documentation ranges:

| Type | Value | Source | Confidence |
| --- | --- | --- | --- |
| IP address | `203.0.113.77` | `windows.netscan`, PID 3128 | High |
| Mutex | `Global\example-mutex` | `windows.handles`, PID 3128 | Medium |
| SHA-256 | (hash of dumped module) | `windows.pslist --dump` | High |

Search other hosts' logs and endpoint data for each indicator, and record every host that matches. Then write the behaviour as a detection: an alert on `winword.exe` starting `svchost.exe`, or on any Office program that starts a shell and then makes an outbound connection. Test the new alert against a week of normal data to see how often it fires, and tune it before it reaches the on-call analyst's queue. Record the date you added each indicator and the person who owns it, and review the list on a schedule so that old entries are removed. A defender who treats the case as finished once the report is written wastes most of its value.

### Common mistakes

- Blocking an indicator with no checking or context.
- Sharing only hashes, which change with the next build.
- Keeping IOCs in one analyst's notes instead of the team's tools.
- Forgetting to expire old indicators that no longer mean anything.

### Key ideas
- Memory yields addresses, hashes, mutex names, file paths, command-line patterns and strings from injected code.
- Hashes and addresses find this attack quickly but are easy to change. Behaviour lasts longer (pyramid of pain).
- Record context and confidence with every indicator, and test it against normal traffic before blocking.
- YARA rules match patterns in files and memory, and Volatility 3 can apply them.
- Share indicators in structured formats such as STIX, and turn the behaviour into a detection rule.

### Key terms
- **IOC (indicator of compromise)**: a piece of evidence that a system may have been compromised.
- **YARA**: a rule language for matching patterns in files and memory.
- **STIX**: a standard format for sharing threat intelligence.
- **Confidence**: how sure you are that an indicator is malicious.
