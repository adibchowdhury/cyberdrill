# Module 31: Windows Event Logs

Windows records a great deal about what happens on a machine, and most of it is useful to a defender. This module teaches you to read those records: how the event logs are organised, which Security event IDs matter most for logons, accounts and privileges, what a logon type tells you, how PowerShell and process creation logging expose what ran, and how to query it all with Event Viewer and PowerShell. The aim is investigation and detection on systems you are responsible for.

## Lesson 1: Windows event log structure

On Monday morning the finance manager at Fabrikam Engineering tells the help desk that a file on the server `FS01` was changed over the weekend and nobody admits to it. The only witness is the server itself, and it has been writing down what happened all along. The skill of a Windows investigator starts with knowing where that record is, what one entry in it looks like and why it might be missing. By the end of this lesson you should be able to name the main logs, say what each holds, read the parts of a single event, and explain three reasons evidence may not be there.

### Why Windows keeps several logs

A **log** is an ordered record of events, and Windows keeps many of them instead of one big file. Splitting them means each log can have its own size limit, its own permissions and its own purpose, so a noisy application cannot push security records out. Three classic logs exist on every machine. **Application** holds events from programs. **System** holds events from Windows itself and its drivers and services, such as a service failing to start. **Security** holds audit events: who logged on, what accounts changed, what privileges were used. A fourth, **Setup**, records installation and update work, and **Forwarded Events** holds events collected from other computers.

Below these, under **Applications and Services Logs**, sit hundreds of smaller logs, one per component. Two matter a great deal to defenders. `Microsoft-Windows-PowerShell/Operational` records PowerShell activity (lesson 4). If Sysmon, the Sysinternals monitoring tool, is installed, `Microsoft-Windows-Sysmon/Operational` records detailed process and network events (module 19).

### Who writes to the Security log

The Security log is special. Ordinary programs cannot write to it. Only the Local Security Authority (the Windows component that checks logons) and the audit system can. That gives investigators more trust in it than in an application log, which any program can fill with anything. It also means that reading it needs rights: administrators can read it, and so can members of the **Event Log Readers** group. A standard user who opens it sees an access error, not an empty log.

### Anatomy of one event

Every event, in every log, has the same shape and it pays to learn it once. The **System** part describes the event itself. The **Event ID** is a number that says what kind of thing happened. The **provider** names the component that wrote it. The **level** says how serious it is: Information, Warning or Error. Then come the **time created**, the **computer** name, and for security events a keyword such as Audit Success or Audit Failure. The **EventData** part holds named fields that are specific to the event, such as the account name and the network address a logon came from.

Event IDs are only meaningful together with their provider. The same number can mean different things in different logs, so write "Security 4625", never just "4625". When you report a finding, include the log, the ID and the time, because someone else will want to find the same event.

### Where logs live and why they disappear

Each log is stored as an `.evtx` file, by default in `C:\Windows\System32\winevt\Logs`. Each has a **maximum size**, and by default, when it fills, Windows overwrites the oldest events. The default limit is modest (check the real figure with `Get-WinEvent -ListLog Security`, shown below), and on a busy server a small limit can hold only a few hours. This is the first reason evidence is missing: by the time you look, the weekend has already been overwritten. The remedies are a larger limit and forwarding events to a central system (module 30), so that the record outlives the machine.

### Audit policy decides what exists

The second reason evidence is missing is that the event was never written. What goes into the Security log depends on the **audit policy**, the settings that say which categories of activity are recorded, covered in module 19. If an audit subcategory such as File System is switched off, then changes to files on `FS01` produce no events at all, and no tool can recover what was never recorded. Before an incident, check that the audit policy matches what you will need to know, and write down the settings you chose.

The third reason is deliberate. Someone with administrator rights can clear a log. That action is itself recorded (lesson 2), which is why an empty log with a "cleared" event is a finding in its own right.

### Looking at a log

Open Event Viewer with `eventvwr.msc`. The left tree shows Windows Logs and Applications and Services Logs, matching the description above. Selecting a log shows its events, and selecting an event shows a friendly summary in the General tab and the raw fields in the Details tab. Always read the fields. The summary sentence is built from them and leaves out detail. Selecting an event and copying it as text into your notes keeps the exact wording, and it saves you from relying on memory when you write the report a week later.

### In practice

Starting the Monday investigation, the analyst runs PowerShell as administrator on `FS01` and lists the logs with their size limits and event counts:

```powershell
Get-WinEvent -ListLog Security, System, Application, 'Microsoft-Windows-PowerShell/Operational' |
    Select-Object LogName, RecordCount, MaximumSizeInBytes, IsEnabled
```

`Get-WinEvent -ListLog` describes logs without reading their events. `RecordCount` is how many events are held now and `MaximumSizeInBytes` is the limit. A Security log holding 40,000 events with a 20 MB limit tells her roughly how far back she can look. `IsEnabled` shows whether the log is switched on at all.

To look at the structure of one event, she reads the most recent Security event and prints every property:

```powershell
$e = Get-WinEvent -LogName Security -MaxEvents 1
$e | Format-List *
```

`-MaxEvents 1` returns only the newest event, and `Format-List *` shows all its properties, including `Id`, `ProviderName`, `TimeCreated` and `Message`. Compare these names with the Details tab in Event Viewer.

### Common mistakes

- Looking only in the Application log and concluding "nothing logged".
- Quoting an event ID without the log or provider it came from.
- Forgetting that a full log overwrites old events, so evidence can be gone by the time you look.
- Trying to read the Security log as a standard user. Reading it needs administrator rights or membership of the **Event Log Readers** group.

### Key ideas

- Windows keeps separate logs: Application, Security, System, Setup and Forwarded Events, plus many component logs under Applications and Services Logs.
- Only Windows' own audit system writes to the Security log.
- Every event has an Event ID, provider, level, time, computer and named fields. Quote the log and ID together.
- Logs are `.evtx` files with a size limit and overwrite their oldest events when full.
- If an audit subcategory is not enabled, the events never exist.

### Key terms

- **Event log**: a Windows store of events, kept in an `.evtx` file.
- **Event ID**: the number that identifies a kind of event within a provider.
- **Provider**: the component that wrote the event.
- **Audit policy**: the setting that decides which security events are recorded.

## Lesson 2: Key Security event IDs: logons, accounts and privileges

The Security log on `FS01` holds thousands of events a day and the analyst cannot read them one by one. Fortunately a small set of event IDs answers most of the questions an investigation asks: who logged on, who failed to, which accounts were created or changed, and whether anyone tried to hide it. You do not need to memorise hundreds of events, only this short list and the habit of looking up the rest. By the end you should be able to read a run of Security events and describe in plain words what the account did.

### Logon events

A **logon** is the moment an account is accepted by a machine and a session starts. Event **4624** says an account logged on successfully, and **4625** says a logon failed. Together they are the backbone of most investigations. **4634** and **4647** record the end of a session: 4634 is a logoff, 4647 a logoff the user started.

Two more explain how the logon happened. **4648** means a logon was attempted using explicit credentials, which occurs when someone uses `runas` or connects to a share as another user. **4672** means special privileges were assigned to a new logon. It appears when an account with administrator-level rights signs in, so many successful logons carry one. An unfamiliar account that produces 4672 is worth asking about. Think of 4672 as a flag raised for powerful accounts: it is not a problem by itself, but it narrows a very long list of logons down to those where the account could have changed the system. On `FS01`, the file server, the expected 4672 events come from the administrators and the backup service, so a 4672 for an ordinary accountant is the one that stands out.

### Why a logon failed

A failed logon (4625) includes a **Status** code and a **Sub Status** code explaining the reason. The status is often the general `0xC000006D`, which means "logon failure", and the sub status holds the detail:

| Sub Status | Meaning |
| --- | --- |
| `0xC0000064` | The user name does not exist |
| `0xC000006A` | The user name exists but the password is wrong |
| `0xC0000234` | The account is locked out |
| `0xC0000072` | The account is disabled |

Notice that the table holds only the four codes you will meet most often. Others exist, such as one for an expired password, and the Microsoft reference lists them. The difference between the first two is valuable. Many failures with "name does not exist" suggest someone guessing names. Many failures with "wrong password" for names that do exist suggest someone who already knows who works at the company, perhaps from a staff directory or a previous breach. Both patterns are worth reporting, because they show that someone is probing, and they tell you which list of names the person is using.

### Authentication on domain controllers

In a domain, the **domain controller**, the server that holds the central account database, also records authentication events. **4768** means a Kerberos ticket-granting ticket was requested, which is a user obtaining proof of sign-in. **4769** means a service ticket was requested, which happens when that user reaches a particular server or service. **4776** means the domain controller checked credentials using the older NTLM method. Failures in these events show who is guessing passwords against the whole domain, not just against one machine.

### Account management events

Attackers who get in often create or change accounts to keep their access, because a new account with administrator rights survives a password reset on the one they stole. Defenders also use these events to spot mistakes, such as a leaver whose account stayed enabled. The events that record account changes are these. Treat them as a timeline: an account created at 02:15, added to Administrators at 02:16 and used to log on at 02:20 tells a clear story, while each event alone looks routine.

- **4720** an account was created, and **4726** an account was deleted.
- **4722** an account was enabled, and **4725** an account was disabled.
- **4723** a user tried to change their own password, and **4724** someone tried to reset another account's password.
- **4740** an account was locked out. The event names the computer the bad attempts came from, which is the first clue to follow.
- **4728**, **4732** and **4756** a member was added to a security-enabled global, local or universal group. Additions to Administrators or Domain Admins deserve a second look.

### Tying events together

A **Logon ID** field links the events of one session. The 4624 that opens a session, the 4672 for its privileges and the 4634 that closes it share the same Logon ID, so you can follow what one session did from start to end. This also works across events from other logs that carry the Logon ID, such as process creation (lesson 4). In practice you pick one suspicious 4624, copy its Logon ID, and search for every event with the same value. The result is the whole life of that session in order, which is far easier to explain to a manager than a list of unrelated events. Be careful that Logon IDs are reused after a restart, so always restrict the search to the right time range.

### Hiding the evidence

Event **1102** in the Security log means the Security log was cleared. In the System log, event **104** means another log was cleared. Clearing a log is rarely routine. When you see one, ask who did it, from which session, and what events cover the time just before it. Because the clear is logged as the first entry in the emptied log, you can usually still learn which account did it, and from which session, even though the older events are gone. If the logs are forwarded to a central system, the copies there still hold what the attacker tried to remove, which is the strongest reason to forward them.

### Reading the fields, not the sentence

Each event's message is a sentence built from fields, and the fields are what you filter and count. When a message is unclear, Microsoft's "Windows security auditing" reference documents every event and its fields. Confirm a field there before you write a conclusion. A common slip is reading the wrong account field. A logon event has a subject, who asked for the logon, and a target, whose account is signing in. For a normal interactive logon the subject is the system itself and the target is the person, so reporting the subject name makes every user look like the computer. Read each field's description once, and then rely on the names, which do not change between events of the same kind.

### In practice

The analyst wants the accounts and source addresses behind the failed logons on `FS01` over the last twelve hours. Reading named fields from the event XML is more reliable than guessing property positions:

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

The filter hashtable asks Windows to return only 4625 events from the last twelve hours. For each one, `ToXml()` gives the event as XML, and the script reads the fields called `TargetUserName`, `IpAddress` and `SubStatus`. `Group-Object` counts how many events share an account and source, and the final lines print the ten largest groups. A count of 400 for `jdoe` from one address, with sub status `0xC000006A`, is a password-guessing pattern. A count of 3 for `jdoe` from his own desk is a typing error.

A short list is easier to learn on a card:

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

- 4624 and 4625 record successful and failed logons. 4672 marks admin-level privileges and 4648 explicit credentials.
- The Sub Status in a 4625 tells you why: no such user, wrong password, locked or disabled.
- Domain controllers log Kerberos (4768, 4769) and NTLM (4776) authentication.
- 4720, 4722, 4725, 4726, 4740 and group-membership events (4728, 4732, 4756) track account changes.
- 1102 and 104 mean a log was cleared. Link events with the Logon ID.

### Key terms

- **4624 / 4625**: successful and failed logon events.
- **Sub Status**: the code that gives the specific reason a logon failed.
- **Logon ID**: the identifier that links the events of one logon session.
- **Account lockout**: the account is blocked after too many failed attempts.
- **Domain controller**: the server that holds and checks the domain's accounts.

## Lesson 3: Logon types and what they tell you

Two logon events on `FS01` look identical on the screen: the same account, `svc-backup`, and the same server. One happened at 02:00 when the backup job runs. The other happened at 02:40 from an address in another country. What separates them is a field the previous lesson did not cover, the **Logon Type**, along with the source address. Every 4624 and 4625 event records how the person or service tried to sign in, and that often says more than the account name. By the end of this lesson you should be able to read a logon type, explain what each common type means in normal life, and recognise the patterns of password guessing in a log.

### The common logon types

The logon type is a number, and it is worth knowing the common ones by heart:

| Type | Name | What it means |
| --- | --- | --- |
| 2 | Interactive | Someone at the keyboard or console |
| 3 | Network | Connecting to a resource such as a file share over the network; no interactive session is created |
| 4 | Batch | A scheduled task running as a user |
| 5 | Service | A service starting under its service account |
| 7 | Unlock | Someone unlocked a locked workstation |
| 8 | NetworkCleartext | A network logon where the password was sent in a form the server could read |
| 9 | NewCredentials | A process started with `runas /netonly`, using other credentials for outbound connections only |
| 10 | RemoteInteractive | Remote Desktop (RDP) or a similar remote console session |
| 11 | CachedInteractive | A logon using cached domain credentials, such as a laptop away from the office |

After the table, a few notes on how to read it. Type 3 is by far the most common, because opening a file share triggers one for each connection. Type 8 is unusual on modern systems and worth investigating, since it means a password was exposed to the server in a recoverable form. Type 9 is also worth knowing because it can hide: the account shown in the event is the one running the process, while the credentials used for outbound connections are carried separately, so an attacker can reach other machines under another identity without a new interactive logon on this one.

### From event to story

The logon type changes a raw event into a short story. A type 5 for `svc-backup` at boot is a service starting. A type 10 for the same account at 02:40 means somebody opened a Remote Desktop session with credentials that are supposed to be used only by software. The account name is the same and the meaning is opposite. So the question to ask of any logon is whether this account is expected to sign in this way, from this place, at this time.

### Where the attempt came from

Two fields give the source. **Source Network Address**, recorded as `IpAddress`, is the address the attempt came from. **Workstation Name** is the name of the computer sending it. Local logons usually show `-` or the machine's own address, and these are normal. A remote address that no one recognises, or one in a country where the company has no staff, is the fact that makes a logon worth a closer look. Compare the address with what you know: the staff VPN range, the office range, and the servers that legitimately connect to each other. If your organisation keeps a list of its own address ranges, a source outside all of them for an administrator account is the first thing to report. The workstation name can be forged by the sender, so trust the address more than the name.

### Patterns of password guessing

Three patterns appear repeatedly, and each looks different in the log.

**Brute force** is many guesses against one account. In the log it is a long run of 4625 events for one account name from one or a few sources. **Password spraying** is the opposite shape: one or two common passwords tried against many accounts, a few attempts each, so that no single account is locked out. If you count failures only per account, each account has two or three and nothing looks wrong. Counting failures per source address reveals it, because one address touches dozens of accounts. The third pattern is the one you most want to catch: **success after failures**, a run of 4625 events followed by a 4624 from the same source for the same account. It means the guessing worked.

### Remote Desktop and Network Level Authentication

Remote Desktop has a trap for analysts. If **Network Level Authentication** (NLA) is on, the user is authenticated before the remote session is created. Failed attempts are then typically logged as logon type **3**, not 10, because no session ever started. A filter for type 10 only will miss the guessing and show only the successes. Look for RDP-related failures in both types, and treat the combination of type, account and source address as the signal, not the type alone. Remember also that with NLA on, a successful RDP logon can be recorded twice, once as type 3 when authentication happens and again as type 10 when the session is created, so do not count the pair as two different attempts.

### In practice

To find successful remote logons on `FS01` over the last day, together with how they came in, the analyst reads the same fields as before and keeps only network and Remote Desktop logons from non-local sources:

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

The last `Where-Object` keeps types 3 and 10, and drops the dash and the loopback addresses `::1` and `127.0.0.1`, which stand for the machine itself. The result is the twenty most recent remote logons. For each row ask: is this account expected to sign in from this source, at this time, in this way? Write the answer down, even when it is "yes", so that the next person does not repeat the work. Expect many legitimate type 3 entries, such as laptops opening shares, so look for what does not belong.

### Common mistakes

- Filtering only on type 10 and missing RDP attempts logged as type 3.
- Treating every network logon (type 3) as suspicious. Normal file access creates many of them.
- Ignoring the source address and looking only at the account.
- Counting failures per account only, which hides a password spray.

### Key ideas

- The logon type says how an account signed in: 2 console, 3 network, 4 batch, 5 service, 7 unlock, 8 network cleartext, 9 new credentials, 10 remote desktop, 11 cached.
- The same account with a different type or source can mean something different. Judge account, type, source and time together.
- Brute force is many failures on one account. Password spraying is a few per account across many, so count by source too.
- A successful logon after a run of failures from the same source is the key pattern.
- With NLA on, failed RDP attempts appear as type 3.

### Key terms

- **Logon type**: the method used to sign in.
- **Brute force**: many password guesses against one account.
- **Password spraying**: one or a few passwords tried against many accounts.
- **Network Level Authentication (NLA)**: authenticating before a Remote Desktop session is created.

## Lesson 4: PowerShell and process creation logging

Authentication events tell you who signed in. They do not tell you what that person then did. Back at Fabrikam, the analyst has found that `jdoe` logged on to `FS01` at 02:10 on Sunday from a laptop he does not use at weekends. The next question is what ran in that session, and the answer sits in two logs that are off or limited by default. You must turn them on before an incident, because Windows cannot tell you afterwards what it was never asked to record. By the end of this lesson you should be able to explain what process creation and script block logging record, how to enable them, and how to use them with the logon events you already know.

### Process creation: event 4688

A **process** is a running program. Every program you start, and every program started by another program, becomes a process, and Windows can record each one. Event **4688** in the Security log records that a new process was created: which program, which process started it (its **parent**) and which account ran it. The parent is often the most revealing detail. Word starting a command shell, for example, is a pattern worth investigating, because office programs have no ordinary reason to do that.

By default 4688 does not record the **command line**, the full text including options that the process was started with. Without it you see `powershell.exe` ran but not what it was told to do. To include it, enable the Group Policy setting "Include command line in process creation events" (Computer Configuration, Administrative Templates, System, Audit Process Creation). The audit subcategory Process Creation must also be enabled. Without both, the events are missing or empty.

Command lines can contain passwords or other secrets that administrators typed. Once you turn this on, the logs become sensitive, so restrict who can read them and treat them accordingly.

### PowerShell script block logging: event 4104

PowerShell is the main administration tool on Windows, which also makes it a favourite of attackers, who like using tools already on the machine. Seeing PowerShell run is therefore not suspicious. What matters is what it ran.

**Script block logging** records the code PowerShell runs, as event **4104** in `Microsoft-Windows-PowerShell/Operational`. It records the code as it is executed, so even if an attacker hid it with encoding or built it from pieces at run time, the decoded text is what reaches the log. That is why it is one of the most useful defensive logs on Windows. You enable it with Group Policy: Computer Configuration, Administrative Templates, Windows Components, Windows PowerShell, "Turn on PowerShell Script Block Logging".

Two related features do different jobs. **Module logging** writes event **4103**, which records the pipeline details for modules you choose. **Transcription** saves the input and output of each session into text files, like a recording of the console.

### What to look for

Because administrators use PowerShell every day, look at how it was started and what it did. Suspicious signs include a parent such as Word or a browser, encoded commands using `-EncodedCommand`, downloads of remote content, and unusual accounts or hours. Combine the logs: the 4688 shows the process and its parent, the 4104 shows the code, and the Logon ID on the 4688 connects them to the 4624 that opened the session, so you can say who ran it and how they signed in.

Sysmon, covered in module 19, adds richer process events such as file hashes and the parent's command line. It adds to the built-in logs and does not replace them.

### Keeping the logs alive

Logging is only useful if it survives. An attacker who has administrator rights on a machine can clear its logs. Forward these logs to a central system (module 30), so the copy that matters is not on the machine under attack. Do this at the same time as you turn the logging on, because the volume matters too. Script block logging on a busy server can produce a lot of events, so check the log's size limit and how quickly it fills, and raise it above the default so that a day of activity is not overwritten before anyone looks. Decide in advance how long you keep these logs, since they hold commands and scripts that may include sensitive data. Agree who may read them and write that down, so that an investigation does not become a way to read colleagues' work.

### In practice

The analyst first checks whether `FS01` records command lines, and turns on script block logging for the local machine (in a domain, use Group Policy instead). The registry value `ProcessCreationIncludeCmdLine_Enabled` is the one the Group Policy setting writes:

```powershell
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Policies\System\Audit' -ErrorAction SilentlyContinue
New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -Force | Out-Null
Set-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -Name EnableScriptBlockLogging -Value 1 -Type DWord
```

The first line reads the audit policy key, if it exists, so she can see whether command-line logging is set. The second creates the script block logging policy key, and the third sets `EnableScriptBlockLogging` to 1. These are the same registry values Group Policy would set.

Then she reads recent script blocks:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104} -MaxEvents 5 |
    Select-Object TimeCreated, @{n='Script'; e={ $_.Message.Substring(0, [Math]::Min(200, $_.Message.Length)) }}
```

This returns the five newest 4104 events with the first 200 characters of each script, enough to judge whether the code looks like routine administration. Finally she takes the Logon ID from a 4688 event and finds the 4624 with the same ID to see who ran the process and how they signed in. Remember that these logs only begin when you enable them, so for Sunday's session the answer may be limited to what was already switched on.

### Common mistakes

- Assuming 4688 shows command lines without enabling the policy.
- Turning on script block logging after the incident.
- Leaving these logs on the same machine an attacker might control.
- Treating all PowerShell as malicious, or all of it as safe.

### Key ideas

- 4688 records each new process with its parent and account. Command lines appear only after you enable the policy and the audit subcategory.
- Script block logging (4104) records the PowerShell code that ran, even if obfuscated at the time.
- Module logging (4103) and transcription add detail for chosen modules and whole sessions.
- Judge PowerShell by its parent, its arguments and who ran it, never by the fact that it ran.
- Enable these logs before an incident and forward them off the machine.

### Key terms

- **Process creation (4688)**: the event that records a new process.
- **Script block logging (4104)**: records the PowerShell code that ran.
- **Module logging (4103)**: records pipeline details for chosen modules.
- **Transcription**: saving PowerShell session input and output to a file.
- **Parent process**: the process that started another process.

## Lesson 5: Querying logs with Event Viewer and PowerShell

By now the analyst knows which events matter. The remaining problem is practical: `FS01` holds hundreds of thousands of events, and she needs to find the dozen that tell the story of Sunday morning, then explain exactly how she found them so that someone else can check. Event Viewer is good for looking around. PowerShell and `wevtutil` are better for repeatable, precise queries and for writing down how you found something. By the end of this lesson you should be able to filter logs in Event Viewer, write fast PowerShell queries, export logs as evidence and write up a finding that states what the logs do and do not show.

### Event Viewer for exploring

Event Viewer (`eventvwr.msc`) is the quickest way to get a feeling for a log. Select a log, then choose **Filter Current Log** to narrow it by event ID, level, source and time range. When a filter proves useful, save it as a **Custom View** so it can be reused. Building a few Custom Views, for example one for failed logons and one for account changes, gives a new colleague a head start on the first day of an investigation. Switch to the XML tab on an event whenever the friendly text is unclear, because it shows the exact fields. You can also use Open Saved Log to read a `.evtx` file, which is how you examine logs collected from another machine without touching its live log.

### Get-WinEvent for repeatable queries

`Get-WinEvent` is the PowerShell command for reading event logs. The important habit is to filter at the source with `-FilterHashtable`, which accepts keys such as `LogName`, `Id`, `StartTime` and `EndTime`. Windows then returns only matching events. The slower alternative is to read every event into PowerShell and filter with `Where-Object`, which on a large Security log can take many minutes. The rule is simple: let `-FilterHashtable` do the narrowing, and use `Where-Object` only on the small result. When a field is not available to the hashtable, such as the account name inside the event data, filter the log by ID and time first, and then examine fields in PowerShell. A second practical tip: add `-MaxEvents` while you develop a query, so that a mistake costs seconds, and remove it once you know the query is right.

### wevtutil for queries and exports

`wevtutil` is a command-line tool that works from cmd and PowerShell. `wevtutil qe` (query events) takes an XPath filter, the same kind of expression Event Viewer's XML filter uses. `wevtutil epl` (export log) writes a log to an `.evtx` file. Exporting matters in an investigation: it freezes the evidence at the moment you looked, while the live log keeps changing and eventually overwrites old events. Export into a folder the investigation owns, such as `C:\Evidence`, and note the time and who exported it. If you can, compute a hash of the file with `Get-FileHash` and write it in the note, which lets anyone confirm later that the copy has not been altered. Then do all further work on the copy, never on the original.

### Habits of a good investigator

Technique matters less than habits. Set a **time window** around the incident and be careful with time zones: Windows stores event times in UTC, and some tools show local time, so a window that is off by a few hours finds nothing. **Export** the relevant logs before you change anything on the system, and keep that copy unchanged as evidence. Write down the exact query you ran, so that someone else can repeat it and get the same result. Do not clear or resize a log you are investigating, since either can destroy what you need. If the log is close to its limit, export it first, then ask for the size to be raised. Keep a simple rule for yourself: look at copies, change nothing, and write down every step. And keep your own actions in mind: opening, filtering and exporting are safe, but any change to the machine can alter the evidence and should be recorded.

Finally, report facts and say what you could not see. "No successful logon from that source appears in the Security log, which holds events from the last three days" is a finding, because it states what was checked and the limit of the evidence. "Nobody got in" is a guess, because the log may have been cleared or may not reach back far enough.

### In practice

The analyst starts with `wevtutil`, asking for the twenty newest failed logons from the last 24 hours:

```cmd
wevtutil qe Security /q:"*[System[(EventID=4625) and TimeCreated[timeDiff(@SystemTime) <= 86400000]]]" /c:20 /rd:true /f:text
```

`qe Security` queries the Security log. The `/q` part is the XPath filter: events with ID 4625 created within 86,400,000 milliseconds (24 hours) of now. `/c:20` limits the output to 20 events, `/rd:true` reads newest first, and `/f:text` prints readable text.

Next she exports a copy of the log for the case file, then counts the logons and failures during the early hours of Sunday 20 December in the copy and the live log:

```powershell
wevtutil epl Security C:\Evidence\Security-copy.evtx
Get-WinEvent -FilterHashtable @{
    LogName   = 'Security'
    Id        = 4624, 4625
    StartTime = '2026-12-20T01:00:00'
    EndTime   = '2026-12-20T05:00:00'
} | Measure-Object
```

`Id = 4624, 4625` asks for both event types. `Measure-Object` prints how many matched. To read the exported file instead of the live log, use a `Path`:

```powershell
Get-WinEvent -FilterHashtable @{Path='C:\Evidence\Security-copy.evtx'; Id=4625}
```

She finishes with a short note recording what she queried, the time window and time zone, what she found (events, accounts, sources, outcome) and what the logs could not tell her, such as the first day the Security log covers. The note also gives the file path and the time of the export.

### Common mistakes

- Filtering with `Where-Object` after reading a huge log, which is very slow.
- Confusing UTC and local time, so the window misses the event.
- Investigating on the live log and letting new events overwrite old ones.
- Writing conclusions the logs do not support.

### Key ideas

- Event Viewer is for exploring: Filter Current Log, Custom Views, the XML tab and opening saved `.evtx` files.
- `Get-WinEvent -FilterHashtable` filters at the source and is much faster than `Where-Object` on everything.
- `wevtutil qe` queries with XPath and `wevtutil epl` exports a log as evidence.
- Fix a time window with the right time zone, export before changing anything and record the exact query.
- Report what you found and what the logs could not show.

### Key terms

- **Get-WinEvent**: the PowerShell cmdlet for reading event logs.
- **wevtutil**: the command-line tool to query, export and manage logs.
- **Custom View**: a saved filter in Event Viewer.
- **Evidence copy**: an exported `.evtx` file kept unchanged for the investigation.
