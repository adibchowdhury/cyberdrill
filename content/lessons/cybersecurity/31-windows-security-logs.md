# Module 31: Windows Event Logs

Windows records a great deal about what happens on a machine, and most of it is useful to a defender. This module teaches you to read those records: how the event logs are organised, which Security event IDs matter most for logons, accounts and privileges, what a logon type tells you, how PowerShell and process creation logging expose what ran, and how to query it all with Event Viewer and PowerShell. The aim is investigation and detection on systems you are responsible for.

## Lesson 1: Windows event log structure

Windows keeps events in several separate logs, each with its own purpose, size limit and permissions. Knowing which log to open is the first skill in any Windows investigation.

### Key ideas
- The classic logs are **Application**, **Security**, **System** and **Setup**. A fifth, **Forwarded Events**, holds events collected from other machines.
- Under **Applications and Services Logs** sit many more logs, one per component. Two matter a lot for security: `Microsoft-Windows-PowerShell/Operational` and, if Sysmon is installed, `Microsoft-Windows-Sysmon/Operational`.
- The **Security** log holds audit events: logons, account changes, privilege use and process creation. Only the Local Security Authority and the audit system write to it, and it needs the right permissions to read.
- Each event has the same shape. The **System** part holds the **Event ID**, the **provider** (the source of the event), the **level** (Information, Warning, Error), the **time created**, the **computer** name and a **keyword** such as Audit Success or Audit Failure. The **EventData** part holds named fields, such as the account name and source address.
- The event ID is only meaningful together with its provider. The same number can mean different things in different logs, so always say "Security 4625", not just "4625".
- Logs are stored as `.evtx` files, by default in `C:\Windows\System32\winevt\Logs`. Each log has a **maximum size** and, by default, overwrites the oldest events when full. The Security log defaults to 20 MB, which can hold only hours of events on a busy server.
- What gets written to the Security log depends on the **audit policy**, which you covered in module 19. If a subcategory is not audited, the events never exist.

### In practice
List the logs on a machine, with their size limits and how many events they hold (run PowerShell as administrator):

```powershell
Get-WinEvent -ListLog Security, System, Application, 'Microsoft-Windows-PowerShell/Operational' |
    Select-Object LogName, RecordCount, MaximumSizeInBytes, IsEnabled
```

Read the most recent Security events and look at the structure of one:

```powershell
$e = Get-WinEvent -LogName Security -MaxEvents 1
$e | Format-List *
```

Open Event Viewer with `eventvwr.msc` and expand Windows Logs, then Applications and Services Logs, to see how the tree matches the list above.

### Common mistakes
- Looking only in the Application log and concluding "nothing logged".
- Quoting an event ID without the log or provider it came from.
- Forgetting that a full log overwrites old events, so evidence can be gone by the time you look.
- Trying to read the Security log as a standard user. Reading it needs administrator rights or membership of the **Event Log Readers** group.

### Key terms
- **Event log**: a Windows store of events, kept in an `.evtx` file.
- **Event ID**: the number that identifies a kind of event within a provider.
- **Provider**: the component that wrote the event.
- **Audit policy**: the setting that decides which security events are recorded.

## Lesson 2: Key Security event IDs: logons, accounts and privileges

You do not need to memorise hundreds of events. A short list covers most of what a junior analyst looks at.

### Key ideas
- **Logons**:
  - **4624**: an account successfully logged on.
  - **4625**: an account failed to log on.
  - **4634** and **4647**: logoff, and a user-initiated logoff.
  - **4648**: a logon was attempted using explicit credentials, for example `runas` or connecting to a share as another user.
  - **4672**: special privileges were assigned to a new logon. It appears when an administrator-level account logs on.
- **Authentication on domain controllers**: **4768** (a Kerberos ticket-granting ticket was requested), **4769** (a service ticket was requested) and **4776** (the domain controller validated credentials using NTLM). Failures here show who is guessing passwords against the domain.
- **Account management**:
  - **4720**: a user account was created. **4726**: an account was deleted.
  - **4722**: an account was enabled. **4725**: an account was disabled.
  - **4723**: a user tried to change their own password. **4724**: someone tried to reset another account's password.
  - **4740**: an account was locked out. The event names the computer the bad attempts came from.
  - **4728**, **4732** and **4756**: a member was added to a security-enabled global, local or universal group. Additions to Administrators or Domain Admins deserve a second look.
- **Cover-up**: **1102** means the Security log was cleared. In the System log, **104** means another log was cleared. Clearing a log is rarely routine.
- A failed logon (4625) carries a **Status** and **Sub Status** code that explain why it failed:
  - `0xC000006D`: logon failure. It is the general status, and the sub status gives the detail.
  - `0xC0000064`: the user name does not exist.
  - `0xC000006A`: the user name exists but the password is wrong.
  - `0xC0000234`: the account is locked out.
  - `0xC0000072`: the account is disabled.
- A **Logon ID** field ties events from one session together. The 4624 that opens a session, the 4672 for its privileges and the 4634 that closes it share the same Logon ID.
- Microsoft documents every Security event in its "Windows security auditing" reference. Use it to confirm a field before you write a conclusion.

### In practice
Count recent failed logons by account name and source address. Reading the named fields from the event XML is more reliable than guessing property positions:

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

A short list of event IDs is easier to learn when you keep it on a card:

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

### Key terms
- **4624 / 4625**: successful and failed logon events.
- **Sub Status**: the code that gives the specific reason a logon failed.
- **Logon ID**: the identifier that links the events of one logon session.
- **Account lockout**: the account is blocked after too many failed attempts.

## Lesson 3: Logon types and what they tell you

Every 4624 and 4625 event has a **Logon Type** field. It says how the person or service tried to sign in, which often says more than the account name.

### Key ideas
- The common logon types:
  - **2, Interactive**: at the keyboard or console.
  - **3, Network**: connecting to a shared resource, such as a file share, over the network. No interactive session is created.
  - **4, Batch**: a scheduled task running as a user.
  - **5, Service**: a service starting under its service account.
  - **7, Unlock**: someone unlocked a locked workstation.
  - **8, NetworkCleartext**: a network logon where the password was sent in a form the server could read. It is unusual on modern systems and worth investigating.
  - **9, NewCredentials**: a process started with `runas /netonly`, using different credentials for outbound connections only.
  - **10, RemoteInteractive**: Remote Desktop (RDP) or a similar remote console session.
  - **11, CachedInteractive**: a logon using cached domain credentials, for example a laptop away from the office.
- The logon type turns a raw event into a story. A logon type 10 for an administrator at 03:00 from an outside address is very different from a type 5 for a service account at boot.
- **Source fields** matter: the **Source Network Address** (`IpAddress`) and **Workstation Name** say where the attempt came from. Local logons usually show `-` or the machine's own address.
- Common attack patterns look different in the log:
  - **Brute force**: many failures against one account from one or a few sources.
  - **Password spraying**: a few attempts per account across many accounts, often one password tried against everyone. Counting failures per account would hide it, so count per source too.
  - **Success after failures**: a run of 4625 events followed by a 4624 from the same source and account is the pattern you most want to catch.
- If Network Level Authentication is on for Remote Desktop, failed RDP attempts are logged as logon type **3**, not 10, because the authentication happens before the session starts. Do not use "type 10" as your only RDP filter.

### In practice
Find successful logons from remote sources, with their logon types, over the last day:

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

For each result, ask: is this account expected to sign in from this source, at this time, in this way? Document the answer, even when it is "yes".

### Common mistakes
- Filtering only on type 10 and missing RDP attempts logged as type 3.
- Treating every network logon (type 3) as suspicious. Normal file access creates many of them.
- Ignoring the source address and looking only at the account.
- Counting failures per account only, which hides a password spray.

### Key terms
- **Logon type**: the method used to sign in.
- **Brute force**: many password guesses against one account.
- **Password spraying**: one or a few passwords tried against many accounts.
- **Network Level Authentication (NLA)**: authenticating before a Remote Desktop session is created.

## Lesson 4: PowerShell and process creation logging

Authentication events show who signed in. Process and PowerShell logs show what they did next. These logs are off or limited by default, so you must turn them on before an incident.

### Key ideas
- **Event 4688** in the Security log records that a new process was created: the process, its parent and the account. By default it does not show the **command line**. Enable the policy "Include command line in process creation events" (Administrative Templates, System, Audit Process Creation) and the audit subcategory Process Creation.
- Command lines may contain passwords or other secrets typed by administrators. Restrict who can read these logs and treat them as sensitive.
- **PowerShell script block logging** records the code PowerShell runs, even when it was obfuscated or built at run time. It writes **event 4104** to `Microsoft-Windows-PowerShell/Operational`. Enable it with Group Policy: Administrative Templates, Windows Components, Windows PowerShell, "Turn on PowerShell Script Block Logging".
- **Module logging** writes **event 4103**, which records pipeline execution details for the modules you choose. **Transcription** saves the input and output of sessions to text files.
- PowerShell is used by administrators every day, so its presence is not suspicious. Look for how it was started: a parent process such as Word or a browser, encoded commands (`-EncodedCommand`), downloads of remote content, or unusual accounts and times.
- **Sysmon** (from Microsoft Sysinternals, module 19) gives richer process events, such as hashes and parent command lines, in `Microsoft-Windows-Sysmon/Operational`. It adds to the built-in logs; it does not replace them.
- Logging is only useful if it survives. Forward these logs to a central system (module 30) so a person with administrator rights on one machine cannot quietly erase the only copy.

### In practice
Check whether command lines are being recorded and turn on script block logging for the local machine (in a domain, set this in Group Policy instead):

```powershell
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Policies\System\Audit' -ErrorAction SilentlyContinue
New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -Force | Out-Null
Set-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging' -Name EnableScriptBlockLogging -Value 1 -Type DWord
```

Then read recent script blocks:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104} -MaxEvents 5 |
    Select-Object TimeCreated, @{n='Script'; e={ $_.Message.Substring(0, [Math]::Min(200, $_.Message.Length)) }}
```

Read the Logon ID on a 4688 event and find the 4624 with the same ID to see who ran the process and how they signed in.

### Common mistakes
- Assuming 4688 shows command lines without enabling the policy.
- Turning on script block logging after the incident.
- Leaving these logs on the same machine an attacker might control.
- Treating all PowerShell as malicious, or all of it as safe.

### Key terms
- **Process creation (4688)**: the event that records a new process.
- **Script block logging (4104)**: records the PowerShell code that ran.
- **Module logging (4103)**: records pipeline details for chosen modules.
- **Transcription**: saving PowerShell session input and output to a file.

## Lesson 5: Querying logs with Event Viewer and PowerShell

Event Viewer is good for looking around. PowerShell and `wevtutil` are better for repeatable, precise queries and for writing down how you found something.

### Key ideas
- **Event Viewer** (`eventvwr.msc`) lets you choose a log, then **Filter Current Log** by event ID, level, source and time range. **Custom Views** save a filter so you can reuse it. You can also open a saved `.evtx` file, which is how you examine logs collected from another machine.
- Event Viewer's XML tab shows the exact fields. Switch to it whenever the friendly view is unclear.
- **`Get-WinEvent`** is the PowerShell tool for event logs. Use `-FilterHashtable` (with `LogName`, `Id`, `StartTime`, `EndTime`) to filter on the server side, which is much faster than reading everything and filtering with `Where-Object`.
- **`wevtutil`** works from cmd and PowerShell. `wevtutil qe` queries events, using XPath filters, and `wevtutil epl` exports a log to an `.evtx` file.
- Investigation habits matter as much as commands:
  - Set a **time window** around the incident, with the correct time zone. Windows stores event times in UTC and tools may show local time.
  - **Export** the relevant logs before you change the system, and keep a copy for evidence.
  - Note the exact query you ran, so someone else can repeat it.
  - Report facts and say what you could not see. "No successful logon from that source appears in the Security log, which holds events from the last three days" is a finding. "Nobody got in" is a guess.
- Avoid destructive commands on evidence: do not clear or resize a log you are investigating.

### In practice
Query failed logons in the last 24 hours with `wevtutil`, newest first:

```cmd
wevtutil qe Security /q:"*[System[(EventID=4625) and TimeCreated[timeDiff(@SystemTime) <= 86400000]]]" /c:20 /rd:true /f:text
```

Export a copy of the Security log for the case file, then filter in PowerShell for a specific account and window:

```powershell
wevtutil epl Security C:\Evidence\Security-copy.evtx
Get-WinEvent -FilterHashtable @{
    LogName   = 'Security'
    Id        = 4624, 4625
    StartTime = '2026-12-16T01:00:00'
    EndTime   = '2026-12-16T05:00:00'
} | Measure-Object
```

To read an exported file instead of the live log, use `Get-WinEvent -FilterHashtable @{Path='C:\Evidence\Security-copy.evtx'; Id=4625}`.

Finish by writing a short note: what you queried, the time window, what you found (events, accounts, sources, outcome) and what the logs could not tell you.

### Common mistakes
- Filtering with `Where-Object` after reading a huge log, which is very slow.
- Confusing UTC and local time, so the window misses the event.
- Investigating on the live log and letting new events overwrite old ones.
- Writing conclusions the logs do not support.

### Key terms
- **Get-WinEvent**: the PowerShell cmdlet for reading event logs.
- **wevtutil**: the command-line tool to query, export and manage logs.
- **Custom View**: a saved filter in Event Viewer.
- **Evidence copy**: an exported `.evtx` file kept unchanged for the investigation.
