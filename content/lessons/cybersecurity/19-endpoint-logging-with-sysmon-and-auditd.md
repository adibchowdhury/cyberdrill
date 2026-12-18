# Module 19: Endpoint Logging with Sysmon and auditd

You cannot investigate what was never recorded. When an alert fires or a user reports something odd, endpoint logs are the evidence that says what ran, who ran it and where it connected. This module teaches what endpoints should log and why, how Windows audit policy and the Security log work, how Sysmon records process, network and file events, how Linux auditd and journald record activity, and how to forward logs to a central place. It focuses on defence: collecting the evidence you will need on systems you manage.

## Lesson 1: What endpoints should log and why

Logs are the flight recorder of a computer. The goal is not to log everything, but to log the events that answer the questions an investigator will ask.

### Key ideas
- An investigation asks: **who** did it (account), **what** ran (process, command line), **when** (time), **where from** (host, address) and **what changed** (files, accounts, settings).
- Useful event categories: **logons and logoffs** (successful and failed), **account and group changes**, **process creation with the command line**, **network connections**, **file and registry changes in sensitive places**, **service and scheduled task creation**, **use of administrator privileges** and **log clearing**.
- Attackers leave traces in the same places defenders look. MITRE ATT&CK describes many techniques, such as command and scripting interpreters (T1059), scheduled tasks (T1053) and clearing logs (T1070), and each maps to events you can collect.
- **Too little** logging means blind spots. **Too much** costs storage and money and buries the useful events. Start with a baseline from a trusted guide, then tune.
- Logs only help if they are **accurate in time**. Every system should sync its clock to a trusted source (NTP), or events from different machines cannot be put in order.
- Logs on the machine can be **deleted by an attacker** with admin rights. This is why logs are also sent to a separate system (Lesson 5).
- Plan **retention**: how long to keep logs, driven by investigation needs, company policy and any legal rule. Many organisations keep recent logs searchable and older ones archived.
- Logs can contain personal data and sometimes passwords typed in command lines. Restrict who can read them.
- Public guidance helps you choose settings: Microsoft's audit policy recommendations, the CIS Benchmarks and national logging guidance from agencies such as CISA and the NCSC.

### In practice
- Write a small logging baseline for workstations and servers:

```text
Category                     Windows source              Linux source
Logons / failures            Security 4624, 4625          auth log, auditd, journald
Account and group changes    Security 4720, 4728, 4732    auditd (passwd, group files)
Process with command line    Security 4688, Sysmon 1      auditd execve
Network connections          Sysmon 3                     auditd, firewall logs
Scheduled tasks / services   Security 4698, System 7045   auditd, journald
Log cleared                  Security 1102                auditd, file integrity
```

- Check the time source on a Windows machine and on Linux:

```powershell
w32tm /query /status
```

```bash
timedatectl status
```

- Ask of any new system: "If this were compromised tomorrow, could we say what happened?" If not, fix the logging first.

### Common mistakes
- Leaving default settings and finding out during an incident that nothing useful was recorded.
- Turning on every audit option at once on busy servers, filling disks and hiding real events.
- Forgetting that the clock must be right on every system.
- Keeping logs only on the endpoint they describe.

### Key terms
- **Log**: a recorded event with a time and details.
- **Audit**: recording security-relevant actions for later review.
- **Retention**: how long logs are kept.
- **NTP**: Network Time Protocol, used to keep clocks accurate.

## Lesson 2: Windows audit policy and the Security log

Windows records security events in the **Security** log, but only for the categories you have switched on. Audit policy decides what is recorded.

### Key ideas
- The main logs are **Application**, **System** and **Security**, viewed in Event Viewer or with PowerShell. Many more logs sit under "Applications and Services Logs".
- **Advanced Audit Policy** has about 60 subcategories (such as Logon, Process Creation and Account Management), each set to record **Success**, **Failure** or both. Prefer these to the older nine basic categories. If both are set, turn on the setting "Audit: Force audit policy subcategory settings" so the advanced ones win.
- In a domain, audit policy is set with **Group Policy** under Computer Configuration, Windows Settings, Security Settings, Advanced Audit Policy Configuration. Configure it once and apply it to a group of machines.
- Key events to know:
  - **4624**: successful logon. **4625**: failed logon. **4634** and **4647**: logoff.
  - **4672**: special privileges assigned to a new logon (an administrator-level logon).
  - **4688**: a new process was created. It only shows the command line if you also enable "Include command line in process creation events".
  - **4720**: a user account was created. **4728** and **4732**: a member was added to a security-enabled global or local group.
  - **4698**: a scheduled task was created.
  - **1102**: the Security log was cleared. **104** in the System log means another log was cleared.
- The **logon type** field in 4624 and 4625 matters: 2 is interactive (at the keyboard), 3 is network, 10 is Remote Desktop (RemoteInteractive).
- The Security log has a maximum size and old events are overwritten when it fills. Increase it on important systems and forward events centrally.
- Changing audit policy needs administrator rights.

### In practice
Show the current policy and turn on process creation and logon auditing:

```powershell
auditpol /get /category:*
auditpol /set /subcategory:"Process Creation" /success:enable
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
```

Include the command line in event 4688 (in a domain use Group Policy: Administrative Templates, System, Audit Process Creation):

```powershell
reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Audit" /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
```

Find the last ten failed logons:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 10 |
  Select-Object TimeCreated, Id, Message
```

Raise the Security log size to 1 GB (the value is in bytes, so 1073741824) and check it:

```powershell
wevtutil sl Security /ms:1073741824
wevtutil gl Security
```

Many failures (4625) from one source followed by a success (4624) for the same account can mean a password-guessing attack that worked. Pair the two events in your investigation notes.

### Common mistakes
- Assuming the Security log records everything by default. Many useful subcategories are off until you set them.
- Enabling process creation auditing without the command line, losing the most useful field.
- Leaving a small log size so events are overwritten within hours.
- Ignoring the logon type and treating all logons alike.

### Key terms
- **Advanced Audit Policy**: the detailed set of audit subcategories in Windows.
- **Event ID**: the number that identifies a type of event, such as 4624.
- **Logon type**: a number showing how a logon happened.
- **Event Viewer**: the Windows tool for reading logs.

## Lesson 3: Sysmon: process, network and file events

Sysmon (System Monitor) is a free tool from Microsoft Sysinternals that adds detailed endpoint events to Windows. It fills gaps that the built-in audit policy leaves, and it is widely used in detection and threat hunting.

In the diagram, an attachment opens in Word from Outlook, Word starts PowerShell, and PowerShell connects out. Sysmon writes an event at each step: two process-created events (ID 1) with their parent process, then a network connection (ID 3).

{{visual:office-spawn-chain}}

### Key ideas
- Sysmon runs as a service and a driver, starting at boot, and writes to its own log: **Microsoft-Windows-Sysmon/Operational**.
- Its behaviour comes from an **XML configuration file** that decides which events to include or exclude. A good starting point is a well-known community configuration, reviewed and tuned for your environment.
- Important event IDs:
  - **1**: process created, with the full command line, parent process, user and **file hashes**.
  - **3**: network connection (process, source and destination address and port). Off by default; enable it in the config.
  - **5**: process terminated.
  - **7**: image (DLL) loaded. It is very noisy, so use it only with a tight filter.
  - **8**: CreateRemoteThread, sometimes used for process injection.
  - **10**: process access, such as one process reading another (relevant to credential theft from LSASS memory).
  - **11**: file created. **12**, **13** and **14**: registry key and value changes.
  - **22**: DNS query made by a process.
  - **23**: file deleted, optionally with the file archived.
- The **parent-child** relationship is one of the best clues. A Word document should not start `powershell.exe`, and a web server process should not start `cmd.exe`.
- The **hash** in event 1 lets you check a file against threat intelligence and search all machines for the same file.
- Sysmon is a **logging** tool. Its blocking options are limited (Sysmon 14 and later can block some executable file creation and file shredding) and are no substitute for endpoint protection. An attacker with administrator rights may try to stop or tamper with it. Alert if the service stops and protect the config.
- Write **include** rules narrowly and **exclude** rules carefully: an over-broad exclusion is a hiding place.

### In practice
Install Sysmon with a configuration, from an elevated prompt, using files downloaded from the official Sysinternals site:

```powershell
sysmon64.exe -accepteula -i sysmonconfig.xml
sysmon64.exe -c sysmonconfig.xml
sysmon64.exe -c
```

The first line installs and accepts the licence terms. The second updates the configuration of a running install. The third prints the current configuration.

A tiny configuration fragment that logs network connections made by PowerShell:

```xml
<Sysmon schemaversion="4.90">
  <EventFiltering>
    <NetworkConnect onmatch="include">
      <Image condition="end with">powershell.exe</Image>
    </NetworkConnect>
  </EventFiltering>
</Sysmon>
```

The `schemaversion` must match your Sysmon version, so check the documentation for your release.

Read recent process creation events (ID 1):

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Sysmon/Operational'; Id=1} -MaxEvents 5 |
  Format-List TimeCreated, Message
```

Practise on your own lab machine. Look for suspicious chains such as an Office program starting a script host, then check the command line, parent and hash of each step.

### Common mistakes
- Installing Sysmon with no configuration, then drowning in noise or missing key events.
- Copying a community config without reading it.
- Using broad exclusions that hide attacker activity.
- Not monitoring whether the Sysmon service is running.
- Forgetting to update Sysmon and the config over time.

### Key terms
- **Sysmon**: a Sysinternals service that logs detailed Windows activity.
- **Parent process**: the process that started another.
- **Hash**: a fixed-length fingerprint of a file, used to identify it.
- **Configuration file**: the XML that selects what Sysmon records.

## Lesson 4: Linux auditd and journald

Linux has two main sources of security logs. **auditd** is the Linux Audit framework: it records system calls and file access based on rules you write. **journald** is the logging service of systemd, collecting messages from services and the system.

### Key ideas
- **auditd** is a user-space daemon that receives events from the kernel's audit system and writes them, by default, to `/var/log/audit/audit.log`.
- You define **rules**. A **file watch** records access to a file or directory. A **system call rule** records when a program makes a chosen kernel call, such as `execve`, which starts a program.
- Rules carry a **key** (`-k`), a label that makes searching easy.
- Rules saved in `/etc/audit/rules.d/*.rules` are loaded at boot (compiled into `/etc/audit/audit.rules` by `augenrules`). Rules added with `auditctl` last only until the next reboot.
- Tools: `auditctl` (manage rules), `ausearch` (search events), `aureport` (summary reports).
- **journald** stores structured logs and is read with `journalctl`. On some systems the journal is kept only in memory and lost on reboot unless **persistent storage** is enabled.
- Traditional text logs still exist on many systems: authentication events in `/var/log/auth.log` (Debian and Ubuntu) or `/var/log/secure` (Red Hat family).
- Useful things to watch: changes to `/etc/passwd`, `/etc/shadow`, `/etc/group` and `/etc/sudoers`; use of `sudo`; SSH logins; program execution; and changes to `/etc/ssh/sshd_config`.
- auditd can log a huge volume if you watch too much. Keep rules focused and test the load.
- Root can change local logs, so send copies off the machine.

### In practice
Show, add and search rules (as root, on a lab or test machine you own):

```bash
sudo auditctl -l
sudo auditctl -w /etc/passwd -p wa -k identity
sudo auditctl -w /etc/sudoers -p wa -k privilege
sudo ausearch -k identity -i
```

In `-p wa`, `w` is write and `a` is attribute change. `-i` shows readable names.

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

The last rule records every program execution, which is useful for investigations but can be heavy. Test it on a busy server before using it widely.

Read journald:

```bash
journalctl -u ssh --since "1 hour ago"
journalctl -p err -b
journalctl --disk-usage
```

On some distributions the SSH unit is named `sshd` instead of `ssh`. To make the journal persistent, create `/var/log/journal` or set `Storage=persistent` in `/etc/systemd/journald.conf`, then restart `systemd-journald`.

Failed SSH logins on Debian or Ubuntu:

```bash
sudo grep "Failed password" /var/log/auth.log | tail
```

### Common mistakes
- Adding rules with `auditctl` only and losing them at reboot.
- Auditing everything, then not being able to read the output.
- Leaving journald in memory-only mode, so evidence vanishes when the host restarts.
- Not rotating logs or watching disk space, so a full disk stops logging.
- Forgetting that root can edit local logs.

### Key terms
- **auditd**: the Linux Audit daemon that records rule-based events.
- **System call**: a request from a program to the kernel.
- **journald**: the systemd logging service, read with `journalctl`.
- **Audit key**: a label on a rule for searching.

## Lesson 5: Forwarding endpoint logs centrally

Logs kept only on the machine are at risk: an attacker can clear them, a dead disk can lose them and nobody can search ten thousand machines one by one. Forwarding copies events to a central system, such as a **SIEM** or log platform, where they are kept, searched and alerted on.

### Key ideas
- A **SIEM** (security information and event management) collects, normalises, stores and correlates logs. Examples include Microsoft Sentinel, Splunk, Elastic Security and Wazuh.
- Ways to forward:
  - **Agent** on the endpoint: Elastic Agent or Winlogbeat, the Splunk Universal Forwarder, the Wazuh agent or the Azure Monitor Agent.
  - **Windows Event Forwarding (WEF)**: built into Windows. Machines send chosen events to a **Windows Event Collector** server, with no extra agent. The collector can then forward onward.
  - **Syslog**: the standard on Linux and network devices, sent over the network with rsyslog or syslog-ng.
- Syslog over UDP can lose messages. Prefer **TCP**, and use **TLS** (commonly port 6514) so logs are encrypted and the server is authenticated.
- Choose what to send: security events, Sysmon, auditd and key service logs. Filtering at the source saves cost, but do not filter out what you may need in an investigation.
- The central system should be **hardened and separate**: tight access, its own admin accounts with MFA, and limited-delete storage where possible. If the same admin account controls endpoints and logs, one compromise loses both.
- **Normalise** logs into common fields (user, host, source address) so searches work across sources, and store timestamps in a standard form such as UTC.
- Set up **health checks**: alert when a host stops sending logs. Silence can mean a broken agent or an attacker.
- Test regularly: generate a known event on an endpoint and confirm it arrives and triggers the expected alert.
- Plan **capacity and cost**, since volume grows with every new source.

### In practice
Forward all Linux logs to a central host over TCP with rsyslog. Add this to `/etc/rsyslog.d/90-forward.conf` on the client, using your own log server name:

```text
*.* action(type="omfwd" target="loghost.example.com" port="514" protocol="tcp")
```

Then check the syntax, restart and send a test message:

```bash
sudo rsyslogd -N1
sudo systemctl restart rsyslog
logger "forwarding test from $(hostname)"
```

Check the message arrived on the log server. In production, use TLS rather than plain TCP, following your rsyslog version's documentation.

For Windows Event Forwarding, prepare the machines and then create a subscription in Event Viewer:

```powershell
winrm quickconfig
wecutil qc
```

Run `winrm quickconfig` on the source computers and `wecutil qc` on the collector. In a domain, point sources to the collector with Group Policy ("Configure target Subscription Manager").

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

### Key terms
- **SIEM**: a platform that collects and correlates security logs.
- **Syslog**: the standard protocol and format for sending log messages.
- **Windows Event Forwarding**: a built-in Windows feature that sends events to a collector.
- **Normalisation**: converting logs from different sources into common fields.

## Lesson 6: Tuning a Sysmon configuration

A default Sysmon install with a basic configuration can produce hundreds of thousands of events per host per day. Tuning decides which of those events earn their storage cost and analyst time, without blinding you to real attacks.

### Key ideas
- Sysmon filters work per event type. Each event section has an `onmatch` setting: `include` logs only what matches the rules, `exclude` logs everything except what matches. An event type with no rules at all follows its default, which for most types is to log everything and for network connections is to log nothing.
- A rule has a **field** (such as `Image`, `ParentImage`, `CommandLine`, `TargetFilename`, `DestinationPort`), a **condition** (`is`, `contains`, `begin with`, `end with`, `image` and others) and a value. Conditions that match a whole value are tighter than `contains`.
- **Rule groups** with `groupRelation="and"` or `"or"` let one rule need several fields to match together, for example a `ParentImage` and a `CommandLine`.
- Start from a reviewed community configuration, such as the SwiftOnSecurity `sysmon-config` or the Olaf Hartong `sysmon-modular` project. Read it before deploying, and test it on a small group.
- Reduce noise from the **top talkers** first. Count events by `Image` and event ID over a week, find the few programs producing most of the volume, and decide for each whether it needs excluding.
- **Exclude narrowly.** Excluding a signed browser updater by its full path and publisher is safe. Excluding `C:\Users\` or every `.exe` in a temp folder gives attackers a place to hide.
- Keep **include rules for high-value behaviour**: command lines with encoded PowerShell, process access to `lsass.exe`, new services, autostart registry keys, file writes in startup folders and DNS queries from unusual processes.
- Every change goes through **change control**: a version number in the config, a review, a test group, and a record of why each exclusion exists.
- After tuning, check **coverage** again. A quiet host may be well tuned or may have a broken service, so also alert when a host sends no Sysmon events at all.
- Size matters. Increase the Sysmon log size (the default is 64 MB), or forward events fast enough that nothing is overwritten before collection.

### In practice
- Find which images produce most events from a collected sample:

```powershell
Get-WinEvent -LogName 'Microsoft-Windows-Sysmon/Operational' -MaxEvents 50000 |
  ForEach-Object { ([xml]$_.ToXml()).Event.EventData.Data |
    Where-Object Name -eq 'Image' | Select-Object -ExpandProperty '#text' } |
  Group-Object | Sort-Object Count -Descending | Select-Object -First 10 Count, Name
```

- Exclude one noisy and trusted program from file-create events, without touching other programs:

```xml
<FileCreate onmatch="exclude">
  <Image condition="is">C:\Program Files\Contoso\Backup\agent.exe</Image>
</FileCreate>
```

- Keep one high-value rule that is never excluded: a process creation include for PowerShell launched by Office.

```xml
<ProcessCreate onmatch="include">
  <Rule groupRelation="and">
    <ParentImage condition="end with">winword.exe</ParentImage>
    <Image condition="end with">powershell.exe</Image>
  </Rule>
</ProcessCreate>
```

- Apply the change to a test group and compare event volume before and after:

```powershell
sysmon64.exe -c sysmonconfig-v7.xml
```

- Write a change note: the config version, what was excluded and why, the volume change, who approved it and the next review date.

### Common mistakes
- Copying a community configuration without reading it, then missing events your team needs or keeping noise your team does not.
- Cutting volume with broad excludes such as an entire folder, process name only (which an attacker can copy) or a `contains` match on a short string.
- Using `include` and `exclude` together for one event type without understanding that the exclude rules apply on top of the includes.
- Tuning once and never reviewing, so the config falls behind new software and new attacker behaviour.
- Letting the log wrap at its default size before events are forwarded.

### Key terms
- **onmatch**: the Sysmon setting that makes a rule list an include list or an exclude list.
- **Rule group**: a set of conditions combined with `and` or `or` so several fields must match together.
- **Top talker**: a process or host that produces a large share of the events.
- **Configuration version**: a number you record so you know which config each host runs.
- **Coverage**: the set of hosts and behaviours that really produce usable logs.
