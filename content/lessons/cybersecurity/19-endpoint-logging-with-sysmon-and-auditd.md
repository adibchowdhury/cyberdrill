# Module 19: Endpoint Logging with Sysmon and auditd

You cannot investigate what was never recorded. When an alert fires or a user reports something odd, endpoint logs are the evidence that says what ran, who ran it and where it connected. This module teaches what endpoints should log and why, how Windows audit policy and the Security log work, how Sysmon records process, network and file events, how Linux auditd and journald record activity, and how to forward logs to a central place. It focuses on defence: collecting the evidence you will need on systems you manage.

## Lesson 1: What endpoints should log and why

Imagine a user, Jamie, opens an email attachment on workstation WS-017 on Monday morning. By Friday the security team suspects that something ran on it. They ask a simple set of questions: what started, under whose account, what did it connect to and what did it change? If the workstation recorded none of that, the honest answer is "we cannot tell", and the team has to assume the worst. This lesson explains what an **endpoint** (a laptop, workstation or server) should record so those questions can be answered, and how to avoid the opposite problem of recording so much that nothing can be found. By the end you should be able to write a small logging baseline.

### Logs as a flight recorder

A **log** is a record of an event with a time and some details. A computer's logs work like an aircraft's flight recorder: nobody reads them while all is well, and everybody needs them after something goes wrong. The aim is not to log everything. It is to log the events that answer the questions an investigator will ask.

Those questions are fairly constant. **Who** did it, meaning which account? **What** ran, meaning which program and with which command line? **When** did it happen? **Where from** did it come, meaning which host or network address? And **what changed**, such as files, accounts or settings? A log source is useful in proportion to how many of these it answers.

### The events that matter

A short list of categories covers most investigations. **Logons and logoffs**, both successful and failed, show who reached the machine and how. **Account and group changes** show an attacker creating a new user or adding themselves to the administrators group. **Process creation with the command line** shows every program that started and exactly how it was called; the command line is often more revealing than the program name. **Network connections** show where a program talked to. **File and registry changes in sensitive places** show persistence, which is how an attacker makes sure their program runs again after a reboot. **Service and scheduled task creation** is a common persistence method. **Use of administrator privileges** shows powerful actions. And **log clearing** is worth its own alert, because an honest user almost never does it.

These match what attackers do. MITRE ATT&CK, a public catalogue of attacker techniques, lists many that leave exactly these traces: command and scripting interpreters (T1059), scheduled tasks (T1053) and clearing logs (T1070) are examples. When you decide what to collect, you can work backwards from the techniques you most want to see.

### Too little and too much

With too little logging you have blind spots, and you discover them during an incident. With too much you pay for storage, slow every search and bury the useful events under noise. The practical approach is to start from a trusted published baseline, collect it everywhere, and then tune it based on what you actually see. Public guidance helps: Microsoft publishes audit policy recommendations, the CIS Benchmarks include logging settings, and national agencies such as CISA and the UK's NCSC publish logging guidance.

### Time, protection and retention

Three properties decide whether logs are trustworthy. The first is accurate time. Reconstructing Monday's events means ordering entries from several machines, and that works only if every clock is correct. Every system should keep its clock synchronised to a trusted source using **NTP**, the Network Time Protocol. If WS-017 is eleven minutes wrong, its events will not line up with the firewall's.

The second is protection. An attacker with administrator rights can delete local logs. That is why logs are also copied to a separate system as they are written, covered in lesson 5. The third is **retention**: how long logs are kept. It is set by what investigations need (many intrusions are noticed weeks after they begin), by company policy and by any legal rule. A common pattern is to keep recent logs searchable and move older ones to cheaper storage.

Logs can also contain sensitive data. A command line may include a password typed as an argument, and logon events name real people. Restrict who can read them.

### Answering the Monday question

Apply this to Jamie's workstation. If the baseline above was in place, the team can answer each question. The logon event shows that Jamie's account was in use and when. The process creation event shows that Word started PowerShell and gives the exact command line. The network event shows the address PowerShell contacted, and the scheduled task event shows whether it set itself up to return. Each answer comes from a different source, so a gap in any one weakens the story. That is the test of a logging baseline: not how many events it collects, but whether the chain from first action to last can be rebuilt without guessing.

### In practice

Write a small logging baseline for workstations and servers as a table of what to collect and where it comes from. The numbers in the Windows column are event IDs, explained in lesson 2:

```text
Category                     Windows source              Linux source
Logons / failures            Security 4624, 4625          auth log, auditd, journald
Account and group changes    Security 4720, 4728, 4732    auditd (passwd, group files)
Process with command line    Security 4688, Sysmon 1      auditd execve
Network connections          Sysmon 3                     auditd, firewall logs
Scheduled tasks / services   Security 4698, System 7045   auditd, journald
Log cleared                  Security 1102                auditd, file integrity
```

Check that the time source is healthy on a Windows machine and on Linux:

```powershell
w32tm /query /status
```

```bash
timedatectl status
```

`w32tm /query /status` shows the Windows time service's source and when it last synchronised. `timedatectl status` on Linux shows whether the system clock is synchronised and which time zone it uses.

For any new system, ask: "If this were compromised tomorrow, could we say what happened?" If the answer is no, fix the logging before anything else.

### Common mistakes

- Leaving default settings and finding out during an incident that nothing useful was recorded.
- Turning on every audit option at once on busy servers, filling disks and hiding real events.
- Forgetting that the clock must be right on every system.
- Keeping logs only on the endpoint they describe.

### Key ideas

- Logs should answer who, what, when, where from and what changed.
- Collect logons, account changes, process creation with command lines, network connections, persistence changes, privilege use and log clearing.
- Too little logging causes blind spots; too much costs money and hides the useful events, so start from a baseline and tune.
- Clocks must be synchronised, logs must be copied off the machine and retention must be planned.
- Logs may hold sensitive data, so limit who can read them.

### Key terms

- **Log**: a recorded event with a time and details.
- **Endpoint**: a laptop, workstation or server that users or services run on.
- **Audit**: recording security-relevant actions for later review.
- **Retention**: how long logs are kept.
- **NTP**: Network Time Protocol, used to keep clocks accurate.

## Lesson 2: Windows audit policy and the Security log

On WS-017 the analyst opens Event Viewer and looks in the Security log for Monday's process activity. It is empty. Windows did not record it, because it records only what the audit policy tells it to. This lesson teaches how the Windows event logs are organised, how audit policy switches categories on, which event numbers matter and how to read them. By the end you should be able to turn on useful auditing, find the events that tell a logon story and spot a log being cleared.

### The Windows logs

Windows writes events into several logs. The **Application** log holds messages from programs, the **System** log holds messages from Windows itself and its drivers, and the **Security** log holds audit events such as logons and permission use. Dozens more sit under "Applications and Services Logs". You read them in **Event Viewer**, the Windows tool for browsing logs, or with PowerShell. Every event has an **Event ID**, a number that identifies the type of event, so "4624" always means a successful logon.

### Audit policy decides what is recorded

The Security log is only as full as the audit policy makes it. **Advanced Audit Policy** divides auditing into about sixty subcategories, such as Logon, Process Creation and User Account Management. For each subcategory you choose whether to record **Success**, **Failure** or both. Prefer these to the older nine "basic" audit categories, which are too coarse. If both kinds are set on a machine, enable the policy setting "Audit: Force audit policy subcategory settings" so the advanced settings take priority.

In a domain, you set audit policy once with Group Policy, under Computer Configuration, Windows Settings, Security Settings, Advanced Audit Policy Configuration, and it applies to every machine in the group. Changing audit policy needs administrator rights, which is also why attackers who gain those rights sometimes turn auditing off.

### The events to know

A handful of event IDs tell most stories. A successful logon is **4624** and a failed one is **4625**. Logoff is **4634**, or **4647** when the user initiated it. **4672** records sensitive privileges, such as debugging programs or backing up files, being assigned to a new logon. Administrator logons produce it, and so does every logon of the SYSTEM account, so many of these events are normal. **4688** records that a new process was created. **4720** records a user account being created, and **4728** and **4732** record a member being added to a security-enabled global or local group. **4698** records a scheduled task being created. **1102** says the Security log was cleared, and **104** in the System log says another log was cleared.

The 4688 event has a catch. It records the program's name but shows the command line only if you also enable "Include command line in process creation events". Without it you can see that `powershell.exe` ran but not what it was told to do, which is the most useful part.

### Reading a logon event

Events 4624 and 4625 carry a **logon type**, a number that says how the logon happened. Type 2 is interactive, someone at the keyboard. Type 3 is a network logon, such as reaching a shared folder. Type 10 is Remote Desktop (RemoteInteractive). The same account logging on with type 2 at the office and type 10 from an unfamiliar address at 3 a.m. tells two very different stories, so never treat all logons alike.

Failures are informative too. If many 4625 events for one account come from one source and are then followed by a 4624 for that account, someone may have guessed a password and got in. Pair the two events in your notes and look at what the new session did next.

### Size and overwriting

The Security log has a maximum size, and when it is full, Windows overwrites the oldest events. On a busy server the default size can cover only a few hours. Raise the limit on important systems and forward events to a central collector, so a short local log does not mean lost evidence. As a rough check, look at the oldest event in the log: if the oldest Security event on a server is from this morning, you have no history before then.

### Putting events together

Real investigations join several events. Suppose the Security log on a file server shows ten 4625 failures for the account `jmoreno` from one address within a minute, then a 4624 of type 3 for the same account from that address, then a 4672 for the new session. Read that as a story: someone guessed the password, logged on over the network and received administrator-level privileges. A single event rarely says that. The sequence, the account, the source address and the logon type together do, so write down the event ID, time, account and address of each step while you work.

### In practice

Show the current policy, then turn on process creation and logon auditing:

```powershell
auditpol /get /category:*
auditpol /set /subcategory:"Process Creation" /success:enable
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
```

`auditpol` is the command-line tool for audit policy. The first line lists every subcategory and its state, and the other two switch on what we need.

Include the command line in event 4688. In a domain use Group Policy (Administrative Templates, System, Audit Process Creation); on a single lab machine this registry setting does the same thing:

```powershell
reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Audit" /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
```

Find the last ten failed logons:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 10 |
  Select-Object TimeCreated, Id, Message
```

`Get-WinEvent` reads events, and `-FilterHashtable` asks Windows to filter by log name and ID before returning anything, which is much faster than fetching everything and filtering afterwards. Raise the Security log size to 1 GB (the value is in bytes) and check it:

```powershell
wevtutil sl Security /ms:1073741824
wevtutil gl Security
```

`wevtutil sl` sets log properties and `gl` displays them.

### Common mistakes

- Assuming the Security log records everything by default. Many useful subcategories are off until you set them.
- Enabling process creation auditing without the command line, losing the most useful field.
- Leaving a small log size so events are overwritten within hours.
- Ignoring the logon type and treating all logons alike.

### Key ideas

- Windows has Application, System and Security logs, read with Event Viewer or PowerShell.
- Advanced Audit Policy decides what the Security log records, set per subcategory for success, failure or both, and in a domain by Group Policy.
- Key events: 4624 and 4625 logons, 4672 privileges, 4688 processes, 4720 and 4728 or 4732 account and group changes, 4698 scheduled tasks and 1102 log cleared.
- Process creation shows the command line only when you enable it.
- Logon type shows how someone logged on, and the log size must be large enough to keep events.

### Key terms

- **Advanced Audit Policy**: the detailed set of audit subcategories in Windows.
- **Event ID**: the number that identifies a type of event, such as 4624.
- **Logon type**: a number showing how a logon happened.
- **Event Viewer**: the Windows tool for reading logs.

## Lesson 3: Sysmon: process, network and file events

Even with audit policy tuned, the Windows Security log leaves gaps. It does not tell you which file a program loaded, it has no record of a network connection tied to a process name, and it carries no fingerprint of a file that ran. **Sysmon** (System Monitor) is a free tool from Microsoft's Sysinternals collection that fills those gaps. It adds detailed events to Windows and is widely used for detection and threat hunting. By the end of this lesson you should be able to explain what Sysmon records, read its key events and describe why its configuration file decides whether it is useful.

### How Sysmon works

Sysmon installs as a service and a driver that start at boot. It watches the activity of the whole system and writes what it sees into its own log, **Microsoft-Windows-Sysmon/Operational**, which you read in Event Viewer or with PowerShell like any other log. The driver is what lets Sysmon see activity that ordinary programs cannot, such as every process starting and exiting. What it writes is controlled by an **XML configuration file**. With no configuration you get little that is useful; with a good one you get a precise picture of what ran.

### Following an attack through Sysmon events

Return to Jamie's workstation. An email attachment is opened in Word from Outlook, Word starts PowerShell, and PowerShell connects out to an address on the internet. Follow that chain in the diagram. Sysmon writes an event at each step: two process-created events, with their parent process, then a network connection.

{{visual:office-spawn-chain}}

This is why the **parent-child relationship** is among the best clues in endpoint data. Each process has a parent that started it. Word starting `powershell.exe` is suspicious because Word has no ordinary reason to do that, and so is a web server process starting `cmd.exe`. The Security log's event 4688 names the creating process on Windows 10 and later, and shows the command line only when you enable it, but Sysmon records the parent and the full command line in every process creation event.

### The events worth knowing

Each Sysmon event type has a number. **Event 1** is a process being created, with the full command line, the parent process, the user and **file hashes**. A hash is a fixed-length fingerprint of a file's contents; two files with the same hash are the same file. That lets you check a program against threat intelligence and search every machine for the same file. **Event 3** is a network connection, with process, source and destination address and port; it is off by default and you enable it in the configuration. **Event 5** is a process ending. **Event 7** is a library (DLL) being loaded; it is extremely noisy, so use it only with a tight filter. **Event 8** is CreateRemoteThread, sometimes used for process injection, where one program runs code inside another. **Event 10** is one process accessing another, relevant to credential theft from the memory of the LSASS process. **Event 11** is a file being created. **Events 12, 13 and 14** record registry key and value changes. **Event 22** is a DNS query made by a process, which ties a domain name to the program that looked it up. **Event 23** is a file being deleted, optionally with a copy archived.

### Reading one process event

Open a single event 1 and read it field by field. `UtcTime` says when it happened. `Image` is the full path of the program that started, and `CommandLine` is how it was called. `User` is the account it ran as. `ParentImage` and `ParentCommandLine` say what started it, which is where the Word-to-PowerShell chain shows up. `Hashes` holds fingerprints of the program file. Which algorithms appear depends on the configuration: Sysmon's own default is SHA1, and the `HashAlgorithms` entry can add MD5, SHA256 or IMPHASH, or `*` for all. `ProcessGuid` is a unique identifier for that process instance; it is how you connect an event 1 to the network connection (event 3) or file creation (event 11) that the same process made later, because process ID numbers get reused and GUIDs do not. Following one GUID across events is how you rebuild what a single program did.

### What Sysmon is not

Sysmon is a logging tool, not a protection tool. Newer versions can block some things (events 27 and 28 report blocked creation of executable files and blocked file shredding), but it is no substitute for endpoint protection software. An attacker with administrator rights may try to stop it or alter its configuration. So alert when the Sysmon service stops, and restrict who can change the configuration. Think of Sysmon as the camera and endpoint protection as the lock: you want both, and the camera is what lets you see how someone got past the lock.

### Include and exclude rules

The configuration lists rules per event type. Write **include** rules narrowly, since they say "record only these". Write **exclude** rules carefully, since they say "do not record these", and an over-broad exclusion is a hiding place for an attacker. Lesson 6 covers tuning in depth. A sensible way to begin is with a well-known community configuration that you have read and adjusted for your environment. The reason to be careful is that Sysmon runs on every machine you manage, so a rule that records too much multiplies across thousands of hosts, and a rule that excludes too much blinds all of them at once.

### In practice

Install Sysmon with a configuration from an elevated prompt, using files you downloaded from the official Sysinternals site:

```powershell
sysmon64.exe -accepteula -i sysmonconfig.xml
sysmon64.exe -c sysmonconfig.xml
sysmon64.exe -c
```

The first line installs Sysmon and accepts the licence terms. The second updates the configuration of a running install. The third prints the current configuration, which is how you confirm what a machine is really running.

Here is a tiny configuration fragment that logs network connections made by PowerShell:

```xml
<Sysmon schemaversion="4.90">
  <EventFiltering>
    <NetworkConnect onmatch="include">
      <Image condition="end with">powershell.exe</Image>
    </NetworkConnect>
  </EventFiltering>
</Sysmon>
```

`NetworkConnect` is the event type (event 3). `onmatch="include"` means record only connections that match a rule, and the rule says the program's path ends with `powershell.exe`. The `schemaversion` is the version of the configuration format, which is independent of the Sysmon program version; `sysmon64.exe -? config` prints the current one, so use that rather than copying the number shown here.

Read recent process creation events (event 1):

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=1} -MaxEvents 5 |
  Format-List TimeCreated, Message
```

Practise on your own lab machine. Look for suspicious chains, such as an Office program starting a script host, then check the command line, parent and hash of each step.

### Common mistakes

- Installing Sysmon with no configuration, then drowning in noise or missing key events.
- Copying a community config without reading it.
- Using broad exclusions that hide attacker activity.
- Not monitoring whether the Sysmon service is running.
- Forgetting to update Sysmon and the config over time.

### Key ideas

- Sysmon adds detailed process, network, file, registry and DNS events to Windows in its own log.
- Its XML configuration decides what is recorded, so a good configuration matters more than the install.
- Parent and child processes, command lines and hashes are the most useful fields.
- Sysmon logs rather than protects, and attackers may try to stop it, so monitor the service.

### Key terms

- **Sysmon**: a Sysinternals service that logs detailed Windows activity.
- **Parent process**: the process that started another.
- **Hash**: a fixed-length fingerprint of a file, used to identify it.
- **Configuration file**: the XML that selects what Sysmon records.

## Lesson 4: Linux auditd and journald

Now suppose the company's Linux web server, web01, needs the same visibility. Linux has no single "Security log" like Windows. Instead it has two main sources of security records. **auditd** is the Linux Audit framework: it records system calls and file access according to rules you write. **journald** is the logging service of systemd, collecting messages from services and the system. This lesson teaches what each does, how to write and keep audit rules and how to read both. By the end you should be able to watch an important file, find who changed it and read service logs.

### How auditd works

The Linux kernel contains an audit system that can report certain activity. The **auditd** daemon receives those reports and writes them, by default, to `/var/log/audit/audit.log`. What gets reported depends on **rules** you define, and there are two kinds. A **file watch** records access to a file or directory, for example any write to `/etc/passwd`. A **system call rule** records when a program makes a chosen request to the kernel. A **system call** is how a program asks the kernel to do something on its behalf, and `execve` is the one that starts a program, so a rule on `execve` records every program execution.

Give each rule a **key** with `-k`, a label of your choice such as `identity`. Keys make searching easy: instead of hunting through raw records, you ask for everything with the key `identity`.

### Temporary and permanent rules

A common surprise is that a rule added at the command line with `auditctl` lasts only until the next reboot. To keep rules, save them in a file under `/etc/audit/rules.d/` with a `.rules` ending. At boot, a helper called `augenrules` combines those files into `/etc/audit/audit.rules`, which is loaded. You can run `augenrules --load` yourself after editing to apply changes at once.

Three tools work with auditd. `auditctl` manages rules, `ausearch` searches events, and `aureport` produces summary reports, for example of logins.

### What to watch

Choose a few high-value targets. Changes to `/etc/passwd`, `/etc/shadow`, `/etc/group` and `/etc/sudoers` show account and privilege changes. Changes to `/etc/ssh/sshd_config` show weakening of remote access. Use of `sudo` shows privileged commands, and program execution gives the same picture as Windows process creation. Each of these has a reason. Account files are how an intruder creates a hidden user or changes a password. `sudoers` controls who may become root. The SSH configuration decides whether root or passwords are allowed to log in.

### Reading an audit record

An audit record is a long line of `key=value` pairs, which looks unfriendly at first. For a file watch, a record has a `type=SYSCALL` line saying which program (`comm` and `exe`) made which call, under which user (`auid` is the original login user and survives `sudo`, which makes it the field to trust), and with what result (`success=yes`). It is followed by a `type=PATH` line naming the file and a `type=PROCTITLE` line with the command line in hexadecimal, which `ausearch -i` decodes for you. The `key=` field at the end is your label. So to answer "who changed `/etc/passwd`?", find the key, read the `auid` and the `exe`, and look at the time.

Resist watching everything. auditd can produce a very large volume, which slows the machine, fills disks and makes the useful records impossible to find, so keep rules focused and test the load before rolling out.

### journald and the classic log files

**journald** stores structured log entries from services and the system, and you read them with `journalctl`. A detail to check is that on some systems the journal is kept only in memory and is lost on reboot, which is a poor property for evidence. Enabling **persistent storage** saves it to disk.

Plain text logs still exist too. Authentication events, such as SSH logins and `sudo` use, are in `/var/log/auth.log` on Debian and Ubuntu and `/var/log/secure` on the Red Hat family. Because root can edit local logs, copies should be sent off the machine, as the next lesson explains.

### Which source answers which question

The two systems overlap but have different strengths. Use auditd when the question is about activity: who changed this file, which user ran this program, which system call failed. Use journald and the authentication logs when the question is about services: when did SSH start, who logged in, what error did the web server report. A complete picture of web01 on the night of an incident needs both, plus the forwarded copy, because the journal and the audit log live in different places and have different retention and size limits.

### In practice

Show, add and search rules (as root, on a lab or test machine you own):

```bash
sudo auditctl -l
sudo auditctl -w /etc/passwd -p wa -k identity
sudo auditctl -w /etc/sudoers -p wa -k privilege
sudo ausearch -k identity -i
```

`auditctl -l` lists loaded rules. In `-w /etc/passwd -p wa -k identity`, `-w` names the file to watch, `-p wa` selects write and attribute-change access, and `-k` sets the key. `ausearch -k identity -i` finds events with that key, and `-i` shows readable names instead of numbers.

To keep rules across reboots, put them in a file and load them:

```bash
sudo tee /etc/audit/rules.d/50-identity.rules <<'RULES'
-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/sudoers -p wa -k privilege
-a always,exit -F arch=b64 -S execve -k exec
RULES
sudo augenrules --load
sudo aureport --auth --summary
```

The last rule line records every program execution by 64-bit programs: `-a always,exit` adds a rule that fires when the call finishes, `-F arch=b64` limits it to 64-bit calls and `-S execve` names the call. It is useful for investigations but heavy, so test it on a busy server before using it widely. `aureport --auth --summary` summarises authentication events.

Read journald:

```bash
journalctl -u ssh --since "1 hour ago"
journalctl -p err -b
journalctl --disk-usage
```

`-u ssh` limits output to one service, `--since` limits the time, `-p err` shows messages of priority error and worse, and `-b` limits to the current boot. On some distributions the SSH service is named `sshd` instead of `ssh`. To make the journal persistent, create the folder `/var/log/journal` or set `Storage=persistent` in `/etc/systemd/journald.conf`, then restart `systemd-journald`.

To see failed SSH logins on Debian or Ubuntu:

```bash
sudo grep "Failed password" /var/log/auth.log | tail
```

### Common mistakes

- Adding rules with `auditctl` only and losing them at reboot.
- Auditing everything, then not being able to read the output.
- Leaving journald in memory-only mode, so evidence vanishes when the host restarts.
- Not rotating logs or watching disk space, so a full disk stops logging.
- Forgetting that root can edit local logs.

### Key ideas

- auditd records kernel audit events according to file watch and system call rules, with keys for searching.
- Rules added with `auditctl` are temporary; permanent rules go in `/etc/audit/rules.d/` and load with `augenrules`.
- Watch identity files, sudo configuration, SSH configuration and program execution, and keep rules focused.
- journald holds structured service logs read with `journalctl`, and it must be set to persistent storage to survive reboots.
- Text logs such as `auth.log` or `secure` hold authentication events, and root can edit all local logs.

### Key terms

- **auditd**: the Linux Audit daemon that records rule-based events.
- **System call**: a request from a program to the kernel.
- **journald**: the systemd logging service, read with `journalctl`.
- **Audit key**: a label on a rule for searching.

## Lesson 5: Forwarding endpoint logs centrally

Suppose the intruder on WS-017 got administrator rights. The first thing a careful intruder does is clear the local logs, leaving only a single "log cleared" event, and that sits on the machine they control. Logs kept only on the machine are at risk in other ways too: a dead disk can lose them, and nobody can search ten thousand machines one by one. **Forwarding** copies events to a central system as they are written, where they are kept, searched and alerted on. This lesson teaches what the central system is, the three common ways to send events, and how to keep the pipeline healthy. By the end you should be able to set up basic forwarding on Linux and describe how Windows Event Forwarding works.

### The central system

The usual destination is a **SIEM**, which stands for security information and event management. It collects logs from many sources, normalises them into common fields, stores them and correlates them to raise alerts. Microsoft Sentinel, Splunk, Elastic Security and Wazuh are examples. A simpler log platform that only stores and searches is a good start if no SIEM exists yet. The central system matters for three reasons: logs survive an attack on the endpoint, one search can cover every machine at once, and rules can compare events from different machines, such as a logon on WS-017 followed by a connection from it to the file server a minute later.

### The journey of one event

Follow a single failed logon. The endpoint writes it to its local log. A forwarder reads the new line within moments and sends it over the network, ideally encrypted. A receiver at the central end accepts it, may reshape its fields and stamps it with arrival information. It is then stored in an index, where searches and alert rules can see it, usually within seconds to minutes. Each hop is a place for loss: a stopped agent, a blocked firewall port, a full disk on the receiver or a rule that drops the event. Knowing the route tells you where to look when an expected event does not show up.

### Three ways to forward

An **agent** is a small program on the endpoint that reads logs and sends them: Elastic Agent or Winlogbeat, the Splunk Universal Forwarder, the Wazuh agent and the Azure Monitor Agent are examples. Agents are flexible and can filter before sending, but they must be installed and kept up to date everywhere.

**Windows Event Forwarding (WEF)** is built into Windows and needs no extra agent. Machines send chosen events to a **Windows Event Collector** server, defined by a subscription, and the collector can pass them on to a SIEM. A subscription can work in two ways: the collector contacts the sources and pulls events, or the sources contact the collector and push them. Source-initiated subscriptions suit large domains because new machines join through Group Policy without the collector needing a list of them, which makes WEF practical for thousands of workstations.

**Syslog** is the standard log protocol on Linux and network devices. Sending is handled by a service such as rsyslog or syslog-ng. Plain syslog over UDP can silently lose messages, so prefer TCP, and use TLS (conventionally port 6514) so the logs are encrypted and the server is authenticated.

### Choosing what to send

Send security events, Sysmon, auditd and key service logs. Filtering at the source saves cost, but do not filter out what an investigation might need; it is easier to drop a source later than to recover events you never kept. Plan for **capacity and cost**, since volume grows with every new source. Convert times to a standard form such as UTC, so events from different time zones line up, and **normalise** logs so that fields such as user, host and source address have the same names across sources and one search works on all of them.

### Protecting the pipeline

The central system must be hardened and separate from the machines it watches: tight access, its own administrator accounts protected with multi-factor authentication, and storage that limits deletion where possible. If one administrator account controls both the endpoints and the logs, a single stolen password loses both.

Silence is a signal. If a host stops sending, either the agent broke or someone stopped it. Set up **health checks** that alert when a source goes quiet. Test regularly too: create a known event on an endpoint, confirm it arrives and confirm that the alert you wrote for it fires. A pipeline you have never tested is a guess.

### In practice

Forward all Linux logs to a central host over TCP with rsyslog. Add this line to `/etc/rsyslog.d/90-forward.conf` on the client, using your own log server name:

```text
*.* action(type="omfwd" target="loghost.example.com" port="514" protocol="tcp")
```

`*.*` means all facilities and priorities, `omfwd` is rsyslog's forwarding output, and the remaining fields give the destination and protocol. Then check the syntax, restart the service and send a test message:

```bash
sudo rsyslogd -N1
sudo systemctl restart rsyslog
logger "forwarding test from $(hostname)"
```

`rsyslogd -N1` checks the configuration without running it, and `logger` writes a message into the system log. Check that the message arrived on the log server. In production, use TLS rather than plain TCP, following your rsyslog version's documentation.

For Windows Event Forwarding, prepare the machines and then create a subscription in Event Viewer on the collector:

```powershell
winrm quickconfig
wecutil qc
```

Run `winrm quickconfig` on the source computers, which enables the remote management service the forwarding uses, and `wecutil qc` on the collector, which prepares it to receive events. In a domain, point sources at the collector with Group Policy ("Configure target Subscription Manager"). To forward the Security log, the source machines also need to allow the collector's service to read it, which the Microsoft documentation describes.

A useful first alert in the SIEM, written as plain logic:

```text
IF Security event 1102 (log cleared) OR Sysmon service stopped
THEN raise a high-priority alert for the host owner.
```

### Common mistakes

- Forwarding logs over unencrypted UDP and losing events.
- Collecting everything with no plan, then running out of budget.
- Not checking for hosts that have gone quiet.
- Letting every endpoint administrator also administer the log platform.
- Ignoring time zones, so events from different systems do not line up.

### Key ideas

- Forwarding protects logs from deletion and loss and makes them searchable across many machines.
- Three common methods are agents, Windows Event Forwarding and syslog; prefer TCP with TLS to UDP.
- The central system should be hardened, separate, access-controlled and sized for the volume.
- Normalise fields and times so searches work across sources.
- Alert when hosts go silent, and test the pipeline with known events.

### Key terms

- **SIEM**: a platform that collects and correlates security logs.
- **Syslog**: the standard protocol and format for sending log messages.
- **Windows Event Forwarding**: a built-in Windows feature that sends events to a collector.
- **Normalisation**: converting logs from different sources into common fields.

## Lesson 6: Tuning a Sysmon configuration

After a few weeks, the central log platform is receiving Sysmon events from every Windows machine, and the bill and the search times are climbing. A default Sysmon install with a basic configuration can produce hundreds of thousands of events per host per day. Tuning decides which of those events earn their storage cost and analyst time, without blinding you to real attacks. By the end of this lesson you should be able to read Sysmon rule syntax, find the noisiest sources of events, exclude them safely and control changes to the configuration.

### How Sysmon rules are built

Sysmon filters work per event type. Inside each section, an `onmatch` setting says how the rules are used: `include` records only events that match a rule, and `exclude` records everything except events that match. You cannot assume that an event type with no rules behaves the same as another; which types log by default differs, and `sysmon -c` prints the effective configuration so you can see it.

A rule has three parts. The **field** names what to look at, such as `Image` (the program's path), `ParentImage`, `CommandLine`, `TargetFilename` or `DestinationPort`. The **condition** says how to compare, for example `is`, `contains`, `begin with` or `end with`. The value is what to compare to. A condition that matches the whole value is tighter than `contains`, which matches anywhere. When one rule must match several fields together, wrap the filter in a **rule group** (a `RuleGroup` element) with `groupRelation="and"`; use `"or"` when any one is enough. Without a rule group, rules on the same field combine as OR and rules on different fields as AND, and exclude rules override include rules.

### Start from something reviewed

Do not write a configuration from scratch. Well-known community projects, such as the SwiftOnSecurity `sysmon-config` and the Olaf Hartong `sysmon-modular` project, give you a tested starting point. Read what you deploy. Every line either records something you want or removes something you are choosing to lose, and you should know which. Test it on a small group of machines before wide rollout, because your environment differs from the author's. Software that is normal for you may produce noise they never saw, and software they excluded as harmless may be something you want to watch.

### Find the top talkers

Do not guess what is noisy; measure it. Collect a week of events and count them by program (`Image`) and event ID. A few programs, often backup agents, software updaters and browsers, produce most of the volume. For each, decide whether you need its events at all. This turns tuning from a hunch into a short list. Repeat the count after each change, since removing one noisy source often reveals the next, and keep the numbers. A statement such as "daily volume per host fell by three quarters" is a result you can show, and a baseline to defend when someone proposes adding more rules.

### Exclude narrowly, include high-value behaviour

An exclusion is a decision to go blind to something, so make it as narrow as the problem. Excluding one signed backup agent by its exact path is safe. Excluding the whole `C:\Users\` folder, or every program in a temp folder, creates exactly the hiding place an attacker wants. An exclusion on a program name alone is weak too, because an attacker can name their own program the same.

In the other direction, keep include rules for behaviours that matter: encoded PowerShell command lines, process access to `lsass.exe`, new services, autostart registry keys, file writes in startup folders and DNS queries from unusual processes. These should never be removed to save space. Reduce the noise around them instead.

### Test that you can still see attacks

Tuning can quietly remove the very events a detection depends on, so test after every change. Run a harmless, known action on a lab machine that should be logged, such as running `whoami` from PowerShell, and confirm that the expected events still arrive centrally. If an exclusion makes that test fail, the exclusion is too broad. Writing these checks down turns tuning from a one-way reduction into a controlled change, and lets the next person repeat the same test after they change the configuration months later.

### Control the configuration

Treat the configuration like any other security baseline. Give it a version number, keep it in version control, review changes, test on a small group and record why each exclusion exists. Otherwise, in a year nobody will know whether an exclusion is still needed or whether it is hiding something.

After tuning, check **coverage** again. A host that is quiet may be well tuned, or its Sysmon service may be broken, so also alert when a host sends no Sysmon events at all. And check the log's size: the default Sysmon log is small (64 MB), so either increase it or forward events quickly enough that nothing is overwritten before collection.

### In practice

Find which programs produce the most events in a sample you have collected:

```powershell
Get-WinEvent -LogName 'Microsoft-Windows-Sysmon/Operational' -MaxEvents 50000 |
  ForEach-Object { ([xml]$_.ToXml()).Event.EventData.Data |
    Where-Object Name -eq 'Image' | Select-Object -ExpandProperty '#text' } |
  Group-Object | Sort-Object Count -Descending | Select-Object -First 10 Count, Name
```

This reads up to 50,000 events, converts each to XML to reach its `Image` field, counts how often each program appears and shows the top ten. It is slow on a big log, so run it on a copy or a test host.

Exclude one noisy and trusted program from file-create events, without touching other programs:

```xml
<FileCreate onmatch="exclude">
  <Image condition="is">C:\Program Files\Contoso\Backup\agent.exe</Image>
</FileCreate>
```

Keep one high-value rule that is never excluded: a process creation include for PowerShell launched by Word.

```xml
<RuleGroup groupRelation="and">
  <ProcessCreate onmatch="include">
    <ParentImage condition="end with">winword.exe</ParentImage>
    <Image condition="end with">powershell.exe</Image>
  </ProcessCreate>
</RuleGroup>
```

Apply the change to a test group and compare event volume before and after:

```powershell
sysmon64.exe -c sysmonconfig-v7.xml
```

Write a change note: the configuration version, what was excluded and why, the volume change, who approved it and the next review date.

### Common mistakes

- Copying a community configuration without reading it, then missing events your team needs or keeping noise your team does not.
- Cutting volume with broad excludes such as an entire folder, process name only (which an attacker can copy) or a `contains` match on a short string.
- Using `include` and `exclude` together for one event type without understanding how they combine.
- Tuning once and never reviewing, so the config falls behind new software and new attacker behaviour.
- Letting the log wrap at its default size before events are forwarded.

### Key ideas

- Each event type has an include or exclude list built from field, condition and value rules, and rule groups combine fields with and or or.
- Start from a reviewed community configuration and test it on a small group.
- Measure the top talkers before excluding anything, then exclude as narrowly as possible.
- Keep include rules for high-value behaviour and never exclude them for space.
- Version and review the configuration, alert on silent hosts and size the log so nothing is overwritten.

### Key terms

- **onmatch**: the Sysmon setting that makes a rule list an include list or an exclude list.
- **Rule group**: a set of conditions combined with `and` or `or` so several fields must match together.
- **Top talker**: a process or host that produces a large share of the events.
- **Configuration version**: a number you record so you know which config each host runs.
- **Coverage**: the set of hosts and behaviours that really produce usable logs.
