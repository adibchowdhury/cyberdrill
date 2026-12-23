# Module 31: Windows Event Logs

Windows records a great deal about what happens on a machine, and most of it is useful to a defender. This module teaches you to read those records: how the event logs are organised, which Security event IDs matter most for logons, accounts and privileges, what a logon type tells you, how PowerShell and process creation logging expose what ran, and how to query it all with Event Viewer and PowerShell. The aim is investigation and detection on systems you are responsible for.

## Lesson 1: Windows event log structure

Suppose a manager at Lakeside Accounting tells you that a file on the finance server was deleted overnight and asks who did it. On the server, Windows has probably written hundreds of thousands of events since yesterday. The first skill in any Windows investigation is knowing which log to open and how to read what is in it. This lesson explains how Windows organises its logs, what one event looks like inside, where the files live, and why some evidence never exists. By the end you should be able to list the logs on a machine, pick the right one for a question, and say what an event is made of.

### Several logs, each with a purpose

Windows does not keep one big diary. It keeps many separate logs, each with its own purpose, size limit and permissions. The classic ones, which appear under **Windows Logs** in Event Viewer, are **Application** (events from installed programs), **System** (events from Windows itself, such as services starting and drivers failing), **Security** (audit events) and **Setup** (installation and update events). A fifth, **Forwarded Events**, holds events collected from other computers, which becomes useful once you gather logs centrally.

Below these, under **Applications and Services Logs**, sit many more logs, one for each component. Two matter a great deal to defenders. `Microsoft-Windows-PowerShell/Operational` records what PowerShell ran, if logging is turned on. `Microsoft-Windows-Sysmon/Operational` holds Sysmon events, if the Sysmon tool from Microsoft Sysinternals is installed. Both come up again in Lesson 4.

The **Security** log is the one most investigations start with. It holds audit events: logons, account changes, use of privileges and, if enabled, process creation. Only the Local Security Authority, the part of Windows that handles logons, and the audit system can write to it, and reading it needs administrator rights or membership of the **Event Log Readers** group. That protection exists because the log is evidence, so a normal user must not be able to read or change it.

### The anatomy of an event

Every event has the same two-part shape. The first part describes the event. It contains the **Event ID**, a number that identifies the kind of event; the **provider**, the component that wrote it; the **level**, such as Information, Warning or Error; the **time created**, stored in UTC; the **computer** name; and, for security events, a **keyword** that says Audit Success or Audit Failure. The second part, **EventData**, holds named fields specific to this kind of event, such as the account name and the address a logon came from.

An event ID only makes sense together with its provider. The same number can mean different things in different logs, so write "Security 4625", not just "4625". When you report a finding, name the log and the ID, and a colleague can find the same event.

### Where the logs live and how they fill

Logs are stored in files with the extension `.evtx`, by default in `C:\Windows\System32\winevt\Logs`. Each log has a **maximum size**. When it is full, the default behaviour is to overwrite the oldest events. The Security log's default size is about 20 MB on many Windows versions, and on a busy server that holds only hours of events, so by the time you investigate, the evidence from last night can already be gone. Raising the size, and forwarding events to another system, are part of preparing for investigations, not extras.

You can see the effect on the finance server. If its Security log holds only the last six hours, a question about last night's deletion cannot be answered from that machine alone, however skilled the analyst. A log collector that has been receiving the events since yesterday can answer it. This is why log size is a decision to make before an incident, with the same care as backups.

### Audit policy decides what exists

The most important idea in this lesson is that Windows does not record everything. What the Security log contains depends on the **audit policy**, which switches categories of events on or off, and which module 19 covered. If a category such as "Audit Process Creation" is not enabled, the matching events are never written, and no amount of searching will find them. Before you conclude that "nothing happened", check that the policy would have recorded it. That check turns "I found nothing" into either a finding or an honest statement of what the logs could not show.

### In practice

- List the logs on a machine, with their size limits and event counts. Run PowerShell as administrator. `Get-WinEvent -ListLog` describes the logs themselves rather than their events, and the properties selected show how full each one is:

```powershell
Get-WinEvent -ListLog Security, System, Application, 'Microsoft-Windows-PowerShell/Operational' |
    Select-Object LogName, RecordCount, MaximumSizeInBytes, IsEnabled
```

- Read the newest Security event and look at every property, to see the structure for yourself:

```powershell
$e = Get-WinEvent -LogName Security -MaxEvents 1
$e | Format-List *
```

- Open Event Viewer with `eventvwr.msc` and expand Windows Logs, then Applications and Services Logs. The tree matches the list in this lesson.

### Common mistakes

- Looking only in the Application log and concluding "nothing logged".
- Quoting an event ID without the log or provider it came from.
- Forgetting that a full log overwrites old events, so evidence can be gone by the time you look.
- Trying to read the Security log as a standard user. Reading it needs administrator rights or membership of the **Event Log Readers** group.

### Key ideas

- Windows keeps separate logs: Application, System, Security, Setup, Forwarded Events and many component logs.
- The Security log holds audit events and is protected.
- An event has a descriptive part (ID, provider, level, time, computer) and named data fields.
- Quote the log and event ID together.
- Logs are `.evtx` files with a size limit, and old events are overwritten when full.
- Audit policy decides which security events are written at all.

### Key terms

- **Event log**: a Windows store of events, kept in an `.evtx` file.
- **Event ID**: the number that identifies a kind of event within a provider.
- **Provider**: the component that wrote the event.
- **Audit policy**: the setting that decides which security events are recorded.

## Lesson 2: Key Security event IDs: logons, accounts and privileges

You do not need to memorise hundreds of event IDs. A short list covers most of what a junior analyst looks at, and learning it by story, not by number, makes it stick. This lesson follows an imaginary incident at Lakeside: someone guesses a password for the account `jsmith`, signs in, creates a second account and adds it to the Administrators group. At each step the logs record something. You will see which IDs they are, what the fields mean and what looks normal. By the end you should be able to read a run of Security events as a sequence of actions.

### The story of a logon

Every sign-in to a Windows machine produces events on the machine that was accessed. **4624** means an account was successfully logged on. **4625** means a logon attempt failed. When the user signs out, **4634** records the logoff, and **4647** records a logoff that the user started. **4648** means a logon was attempted using explicit credentials, which happens when someone uses `runas` or connects to a share as a different user, so it shows a person supplying another set of credentials. **4672** means special privileges were assigned to a new logon; it appears when an administrator-level account signs in, because such accounts carry powerful rights.

These events are linked by a **Logon ID**, a hexadecimal value that identifies one logon session. The 4624 that opens a session, the 4672 for its privileges, and later events caused by that session carry the same Logon ID, and that lets you follow one session through the log. Microsoft documents each field in its Windows security auditing reference, and you should check it before writing a conclusion.

### Why a logon failed

A 4625 event carries a **Status** and **Sub Status** code that say why. `0xC000006D` is the general "logon failure" status, and the sub status then gives the detail. `0xC0000064` means the user name does not exist, which, in a run of events, can indicate someone guessing names. `0xC000006A` means the user name exists but the password is wrong. `0xC0000234` means the account is locked out, and `0xC0000072` means it is disabled. Reading these codes turns "many failures" into a story: unknown names suggest a guess at account names, wrong passwords for a real name suggest guessing at that account.

### Domain controller events

On a domain controller, which holds the directory and checks logons for the whole domain, three events matter. **4768** records a request for a Kerberos ticket-granting ticket, the first ticket a user gets after proving who they are. **4769** records a request for a service ticket, issued when a user wants to use a particular service. **4776** records the domain controller validating credentials using NTLM, the older challenge-and-response protocol. Failures here show who is guessing passwords against the domain, even when the attempts never reach a particular server.

### Account and group changes

Account management events record changes to who exists and what they can do. **4720** records an account being created and **4726** one being deleted. **4722** and **4725** record an account being enabled and disabled. **4723** is a user changing their own password, and **4724** is someone resetting another account's password. **4740** records a lockout and names the computer the bad attempts came from, which usually leads you to the real cause. **4728**, **4732** and **4756** record a member being added to a security-enabled global, local or universal group. An addition to Administrators or Domain Admins deserves a second look every time.

Then there is the cover-up. **1102** means the Security log was cleared; **104** in the System log means another log was cleared. Clearing a log is rarely routine, so treat it as a lead and find out who did it and why. In the Lakeside story, the attacker's last act might be to clear the Security log to hide the new account. The 1102 event is the log's own record of that, and it names the account that did it. A defender who sees 1102 at 03:12 and a 4720 shortly before it has already learned two things: an account was created, and someone tried to hide it.

Remember also that none of these events proves intent. A 4724 password reset is exactly what the help desk does a dozen times a week. The skill is to compare each event with what is normal for that account, that machine and that hour.

### In practice

- Count recent failed logons by account and source address. Reading the named fields from the event XML is more reliable than guessing property positions. This command gathers 4625 events from the last 12 hours, pulls out four fields, and groups them so the biggest offenders appear first:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddHours(-12)} |
  ForEach-Object {
    $d = ([xml]$_.ToXml()).Event.EventData.Data
    [pscustomobject]@{
      Time    = $_.TimeCreated
      Account = ($d | Where-Object Name -eq 'TargetUserName').'#text'
      Source  = ($d | Where-Object Name -eq 'IpAddress').'#text'
      SubStat = ($d | Where-Object Name -eq 'SubStatus').'#text'
    }
  } | Group-Object Account, Source | Sort-Object Count -Descending | Select-Object -First 10 Count, Name
```

- Keep a short card of the IDs you use most:

```text
4624 logon OK          4625 logon failed      4672 admin-level logon
4720 account created   4740 account locked    4732 added to local group
1102 Security log cleared
```

### Common mistakes

- Treating one 4625 as an attack. People mistype passwords, and services use expired credentials. Look at counts, sources and timing.
- Ignoring 4672. Many successful logons carry it, but an unfamiliar account with admin-level logons is worth a question.
- Assuming a lockout (4740) means an attack. A phone with a stale saved password can lock an account on its own.
- Reading the message text instead of the fields. The fields are what you filter and count.

### Key ideas

- 4624 and 4625 are successful and failed logons; 4672 marks admin-level privileges.
- The Logon ID ties together the events of one session.
- Status and Sub Status codes say why a logon failed.
- 4768, 4769 and 4776 are authentication events on domain controllers.
- 4720, 4722, 4725, 4740 and group-change events track account changes.
- 1102 and 104 mean a log was cleared and need an explanation.

### Key terms

- **4624 / 4625**: successful and failed logon events.
- **Sub Status**: the code that gives the specific reason a logon failed.
- **Logon ID**: the identifier that links the events of one logon session.
- **Account lockout**: the account is blocked after too many failed attempts.

## Lesson 3: Logon types and what they tell you

Two successful logons by the same account can mean completely different things. One is an accountant sitting at a desk. The other is a stranger connected over the network at three in the morning. Both are event 4624, and the account name is the same. What separates them is the **Logon Type** field, which says how the sign-in happened. This lesson explains the types, how the source fields add context, and how common attack patterns look in the log. By the end you should be able to turn a raw logon event into a sentence a manager can understand.

### The logon types

The Logon Type is a number in every 4624 and 4625 event. The common ones are in the table below, and each describes how the session was created, not how trusted the person is. A table is useful here because you will look values up often, and with practice you will recognise the first few without checking. Types 0 (System), 12 and 13 also exist but are rare in day-to-day investigations.

| Type | Name | What happened |
| --- | --- | --- |
| 2 | Interactive | Someone logged on at this computer's keyboard |
| 3 | Network | Connection to a shared resource over the network, such as a file share; no interactive session is created |
| 4 | Batch | A scheduled task running as a user |
| 5 | Service | The Service Control Manager started a service under its service account |
| 7 | Unlock | A locked workstation was unlocked |
| 8 | NetworkCleartext | A network logon where the password reached the authentication package unhashed |
| 9 | NewCredentials | A process was started with different credentials for outbound connections only, as `runas /netonly` does |
| 10 | RemoteInteractive | Remote Desktop (RDP) or a similar remote console session |
| 11 | CachedInteractive | A logon using credentials cached on the computer, for example a laptop away from the office |

Type 8 deserves a note. Microsoft's description says the built-in authentication packages hash credentials before sending them, so the password is not necessarily readable on the wire, but the server's authentication package received it in unhashed form. It is unusual on modern systems, so a type 8 logon is worth explaining. Ask which application accepted the password and whether it should.

### Reading an event as a story

The logon type turns the event into a story. Type 5 for a service account at boot is routine: a service started. Type 10 for an administrator at 03:00 from an outside address is not routine, and needs a reason. Type 3 appears constantly in normal use, because every file-share access creates one, so a type 3 on its own proves little.

The **source fields** add the other half. `IpAddress`, shown in Event Viewer as Source Network Address, and the **Workstation Name** say where the attempt came from. Local logons usually show `-` or a local address such as `127.0.0.1` or `::1`. Some fields are empty depending on the protocol: Microsoft notes that Kerberos network logons may have no workstation name, and NTLM logons may have no network details, so an empty field is not always suspicious. Read the pair of fields together with the time. A type 3 logon from the finance workstation's own address is a colleague opening a share; a type 3 logon from an address on a different network segment that never connects to finance is a question.

Do not read the account name in isolation either. Service accounts are designed for types 4 and 5. If a service account appears with type 10, someone is using an account meant for software as a person's login, which is a strong signal because service accounts often have powerful rights and weak oversight. Likewise an administrator account used for type 2 on a workstation, day after day, suggests staff are signing in with more power than they need.

### Patterns in failed logons

Attacks leave recognisable shapes. **Brute force** is many failed attempts against one account, from one source or a few. **Password spraying** is the opposite: one or a few common passwords tried against many accounts, a couple of attempts each, so that no single account reaches the lockout limit. If you count failures per account only, a spray looks like a scatter of single mistakes. Counting failures per source address exposes it, because one address appears against dozens of accounts. Real spraying may also be slow, with a few attempts every half hour, to stay under alert thresholds, so look across a long window, such as a full day, and not only the last few minutes.

The pattern most worth catching is **success after failures**: a run of 4625 events against an account, followed by a 4624 from the same source for the same account. That sequence suggests a guess finally worked.

### A caution about Remote Desktop

Remote Desktop with **Network Level Authentication (NLA)** checks the user's credentials before the full session is created. Many analysts report that failed Remote Desktop attempts in that case appear as logon type 3 rather than type 10, because authentication happens before the session starts. Microsoft's field reference does not spell this out, so confirm the behaviour on your own systems by making one failed attempt and reading the resulting event. Remember too that a successful NLA connection still produces a 4624, so check which type your environment records for a good logon before you build a filter. The practical lesson is simple: do not use "type 10" as your only filter for Remote Desktop activity.

### In practice

- Find successful logons from remote sources in the last day. This pulls each 4624, extracts account, logon type and source, then keeps types 3 and 10 whose source is not local:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624; StartTime=(Get-Date).AddDays(-1)} |
  ForEach-Object {
    $d = ([xml]$_.ToXml()).Event.EventData.Data
    [pscustomobject]@{
      Time      = $_.TimeCreated
      Account   = ($d | Where-Object Name -eq 'TargetUserName').'#text'
      LogonType = ($d | Where-Object Name -eq 'LogonType').'#text'
      Source    = ($d | Where-Object Name -eq 'IpAddress').'#text'
    }
  } | Where-Object { $_.LogonType -in '3','10' -and $_.Source -notin '-','::1','127.0.0.1' } |
  Sort-Object Time | Select-Object -Last 20
```

- For each result, ask: is this account expected to sign in from this source, at this time, in this way? Write down the answer, even when it is "yes".

### Common mistakes

- Filtering only on type 10 and missing RDP attempts logged as type 3.
- Treating every network logon (type 3) as suspicious. Normal file access creates many of them.
- Ignoring the source address and looking only at the account.
- Counting failures per account only, which hides a password spray.

### Key ideas

- The logon type says how someone signed in: keyboard, network, service, unlock, remote desktop and so on.
- Interpret type together with account, time and source address.
- Brute force hits one account many times; spraying hits many accounts a few times.
- Failures followed by a success from the same source are the pattern to catch.
- Remote Desktop failures may appear as type 3, so do not filter only on type 10.

### Key terms

- **Logon type**: the method used to sign in.
- **Brute force**: many password guesses against one account.
- **Password spraying**: one or a few passwords tried against many accounts.
- **Network Level Authentication (NLA)**: authenticating before a Remote Desktop session is created.

## Lesson 4: PowerShell and process creation logging

Authentication events show who signed in. They do not show what that person did next. Returning to the incident at Lakeside: the attacker who signed in as `jsmith` then ran a few commands to create an account. Without process and PowerShell logs, you know the door opened but not what happened inside. These logs are off or limited by default, so someone must turn them on before an incident, not after. This lesson explains the two main sources, what they record, how to enable them and how to protect them. By the end you should be able to say what is recorded on a machine and what is not.

### Process creation, event 4688

**Event 4688** in the Security log records that a new process was created. It names the new process, the account that started it and the parent, meaning the process that launched it. This is valuable because parent and child relationships reveal oddities: Word starting PowerShell is rarely something an accountant meant to do.

By default the event leaves the **command line** empty, so you see that `powershell.exe` ran, but not what it was told to do. To record it, enable the Group Policy setting "Include command line in process creation events", found under Administrative Templates, System, Audit Process Creation. The audit subcategory Process Creation must also be turned on. The command line then appears in the event. Because administrators sometimes type passwords or tokens into commands, command-line logs may contain secrets, so restrict who can read these logs and treat them as sensitive.

### PowerShell script block logging, event 4104

PowerShell is a normal tool that administrators use daily, and it is also a favourite of attackers. **Script block logging** records the code PowerShell actually runs, including code that was disguised or assembled on the fly, because the log captures the script block at the moment PowerShell processes it. It writes **event 4104** to the `Microsoft-Windows-PowerShell/Operational` log. You enable it with Group Policy under Administrative Templates, Windows Components, Windows PowerShell, "Turn on PowerShell Script Block Logging", or by setting a registry value. Once enabled, new PowerShell sessions log their script blocks.

Two companion features exist. **Module logging** writes **event 4103**, which records pipeline execution details for modules you choose. **Transcription** saves the input and output of PowerShell sessions to text files. Script block logging gives the best value for the least noise. Module logging can produce a very large volume, because it records pipeline details, so enable it for the modules you care about rather than all of them. Transcription output is stored as text files, so protect the folder it writes to, ideally a share that users cannot read or edit.

One limit to remember: logging records what runs on that machine. It cannot show activity that never touched it, and an attacker who uses a different tool altogether leaves fewer traces in PowerShell logs. Defence therefore combines several sources: authentication events, process creation, PowerShell logs and, where possible, Sysmon.

### Reading PowerShell activity fairly

Because administrators use PowerShell daily, its presence proves nothing. Look at how it was started. A parent process such as Word or a web browser is suspicious. So are encoded commands, passed with `-EncodedCommand` and used to hide what runs, downloads of remote content, and unusual accounts or times. Equally, do not assume that PowerShell activity must be malicious; ask whether the account, time and task fit what that administrator does. One approach is to learn a baseline: which accounts run PowerShell on which servers, and what scripts they run regularly. Anything outside the baseline stands out, and what is inside it can usually be ignored. Ask the administrator too, since a quick message often settles in a minute what an hour of log reading would not.

### Sysmon and keeping logs safe

Sysmon, from Microsoft Sysinternals and introduced in module 19, records richer process events than the built-in logs, such as file hashes and the parent's command line, in `Microsoft-Windows-Sysmon/Operational`. It adds to the built-in logs and does not replace them.

Logging is useful only if it survives. An attacker with administrator rights on a machine can clear its logs, which is what event 1102 reports. Forward these logs to a central system, as module 30 described, so that the copy an attacker can reach is not the only one. Microsoft also describes Protected Event Logging, which encrypts sensitive content in logs so that only the central collector can read it; consider it when script logging may capture secrets.

### In practice

- Turn on script block logging for the local machine. In a domain, set this in Group Policy instead. This registry value is the one the policy writes for Windows PowerShell:

```powershell
New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -Force | Out-Null
Set-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -Name EnableScriptBlockLogging -Value 1 -Type DWord
```

- Check whether command lines are being recorded. The policy setting is stored under this key; if it is missing, the field will be empty:

```powershell
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Policies\System\Audit' -ErrorAction SilentlyContinue
```

- Read recent script blocks, trimmed to 200 characters each:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104} -MaxEvents 5 |
    Select-Object TimeCreated, @{n='Script'; e={ $_.Message.Substring(0, [Math]::Min(200, $_.Message.Length)) }}
```

- Note the Logon ID on a 4688 event (the creator's `SubjectLogonId`) and find the 4624 with the same ID, to see who ran the process and how they signed in.

### Common mistakes

- Assuming 4688 shows command lines without enabling the policy.
- Turning on script block logging after the incident.
- Leaving these logs on the same machine an attacker might control.
- Treating all PowerShell as malicious, or all of it as safe.

### Key ideas

- 4688 records new processes; the command line is empty unless you enable the policy.
- Command lines can hold secrets, so protect these logs.
- Script block logging (4104) records PowerShell code as it runs.
- Module logging (4103) and transcription add detail.
- Judge PowerShell by how it started, with what parent, from which account.
- Forward logs centrally so attackers cannot erase the only copy.

### Key terms

- **Process creation (4688)**: the event that records a new process.
- **Script block logging (4104)**: records the PowerShell code that ran.
- **Module logging (4103)**: records pipeline details for chosen modules.
- **Transcription**: saving PowerShell session input and output to a file.

## Lesson 5: Querying logs with Event Viewer and PowerShell

You now know which events matter. The remaining skill is finding them quickly in a log of hundreds of thousands, and recording how you found them so someone else can check your work. Event Viewer suits looking around. PowerShell and `wevtutil` suit repeatable, precise queries. This lesson shows when to use each, how to filter by time and event ID, how to examine a copy of a log safely, and what a good investigation note looks like. By the end you should be able to answer "who failed to log on between 01:00 and 05:00?" and prove it.

### Event Viewer for exploring

Open Event Viewer with `eventvwr.msc`, choose a log, and use **Filter Current Log** to narrow it by event ID, level, source and time range. A filter you like can be saved as a **Custom View**, so that you can return to it. You can also open a saved `.evtx` file, which is how you look at logs collected from another machine without touching it. When the friendly description is unclear, switch to the XML tab on an event: it shows the exact field names and values, which is what you will need in scripts. If the filter box is awkward, the same filter can be written as an XPath query and pasted into the XML tab of a Custom View, which is a handy way to move from clicking to scripting.

### Get-WinEvent for precise queries

`Get-WinEvent` is the PowerShell command for reading event logs. The key habit is to use `-FilterHashtable`, a set of conditions such as `LogName`, `Id`, `StartTime` and `EndTime`, so that Windows does the filtering itself and sends back only matching events. Reading everything and filtering afterwards with `Where-Object` forces PowerShell to load every event first, which can take minutes on a large log. Once you have the matching events, read the named fields from the XML, as Lessons 2 and 3 showed, rather than relying on message text.

### wevtutil for queries and exports

`wevtutil` is a command-line tool, usable from cmd or PowerShell, for querying and managing logs. Its `qe` (query-events) command reads events, and its `/q:` option takes an XPath filter. `/c:` limits the number of events, `/rd:true` returns the newest first, and `/f:text` prints readable text. Its `epl` (export-log) command saves a log to an `.evtx` file, which is how you make an evidence copy. Be careful: the same tool can clear logs with `cl`, so never run it casually on a machine you are investigating. Choosing the right tool is mostly convenience: `wevtutil` is available on every Windows machine with nothing to install, so it works in a minimal recovery shell or a remote session, while PowerShell is better for grouping, counting and exporting results to a spreadsheet. Many analysts use `wevtutil` to make the evidence copy and PowerShell to examine it.

A practical example: to answer "who failed to log on between 01:00 and 05:00?", first export the Security log, then query the copy for 4625 in that window, then group the result by account and source. The answer, the query and the copy together are the evidence. If a colleague or an auditor later asks how you know, you can show them rather than describe it from memory.

### How to investigate

Habits matter as much as commands. First, set a **time window** around the incident, and check the time zone: Windows stores event times in UTC, and tools may show local time, so a window that is an hour off can miss the event entirely. Second, **export** the relevant logs before you change anything, and work from the copy so that new events and overwriting cannot disturb the evidence. Third, write down the exact query you ran, so that someone else can repeat it and get the same answer.

Finally, report only what the logs support. "No successful logon from that address appears in the Security log, which holds events from the last three days" is a finding. "Nobody got in" is a guess, because the log may not go back far enough or the audit policy may not have recorded it. Say what you could not see. Never clear or resize a log you are investigating.

A short note at the end of the work makes the result usable by others. Write the question you were asked, the logs and time window you examined, the queries, what you found and what remains unknown, for example that the audit policy did not record file deletions on that server. That last line often leads to the most useful change, which is turning on the missing auditing before the next incident.

### In practice

- Query failed logons from the last 24 hours with `wevtutil`, newest first, 20 events. The number `86400000` is a day in milliseconds, and `timeDiff(@SystemTime)` measures how old each event is:

```cmd
wevtutil qe Security /q:"*[System[(EventID=4625) and TimeCreated[timeDiff(@SystemTime) <= 86400000]]]" /c:20 /rd:true /f:text
```

- Export a copy of the Security log for the case file, then count the logons and failures in a window:

```powershell
wevtutil epl Security C:\Evidence\Security-copy.evtx
Get-WinEvent -FilterHashtable @{
    LogName   = 'Security'
    Id        = 4624, 4625
    StartTime = '2026-12-16T01:00:00'
    EndTime   = '2026-12-16T05:00:00'
} | Measure-Object
```

- Read the exported copy instead of the live log by naming the file:

```powershell
Get-WinEvent -FilterHashtable @{Path='C:\Evidence\Security-copy.evtx'; Id=4625}
```

- Finish with a short note: what you queried, the time window, what you found (events, accounts, sources, outcome) and what the logs could not tell you.

### Common mistakes

- Filtering with `Where-Object` after reading a huge log, which is very slow.
- Confusing UTC and local time, so the window misses the event.
- Investigating on the live log and letting new events overwrite old ones.
- Writing conclusions the logs do not support.

### Key ideas

- Event Viewer is for exploring; Custom Views save filters and `.evtx` files can be opened.
- `Get-WinEvent -FilterHashtable` filters at the source and is much faster.
- `wevtutil qe` queries and `wevtutil epl` exports logs.
- Set a time window, mind UTC against local time, export evidence first and record the query.
- State findings and limits honestly, and never clear a log under investigation.

### Key terms

- **Get-WinEvent**: the PowerShell cmdlet for reading event logs.
- **wevtutil**: the command-line tool to query, export and manage logs.
- **Custom View**: a saved filter in Event Viewer.
- **Evidence copy**: an exported `.evtx` file kept unchanged for the investigation.
