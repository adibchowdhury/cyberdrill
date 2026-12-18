# Module 66: Incident Response

A security incident is any event that threatens the confidentiality, integrity or availability of your systems or data: a stolen password used from another country, ransomware on a file server, a rogue administrator account. Detecting it is only the start. **Incident response** is the disciplined work that follows: working out what happened, stopping it from spreading, removing the attacker and getting the business running again, while keeping a record you can trust. This module walks through the lifecycle for a Windows environment and gives you the commands and habits for each stage.

## Lesson 1: The incident response lifecycle

Responders who improvise under pressure miss things. A **lifecycle** gives you a fixed order of work so that, when the alert fires at 2 a.m., you already know what comes next. Most organisations base theirs on the NIST incident handling guide (SP 800-61), which describes four phases.

### Key ideas
- The four phases are:
  1. **Preparation**: the plans, contacts, logging and tools in place before anything happens.
  2. **Detection and analysis**: confirming that an alert is a real incident and judging how big it is.
  3. **Containment, eradication and recovery**: stop the spread, remove the attacker, restore service.
  4. **Post-incident activity**: write up what happened and fix the weaknesses it exposed.
- The phases are a loop, not a straight line. Analysis often continues while you contain, and new findings (a second infected server) send you back to scope.
- **Preparation decides how the incident goes.** Useful preparation includes central event logs, working backups, a contact list, a named incident lead and a written plan that says who can take a server offline.
- Not every alert is an incident. An **event** is anything observable; an **incident** is an event that breaks policy or causes harm. A **false positive** is an alert for something harmless, and confirming one is a valid outcome.
- Rate each incident by **severity**, usually from the business impact: how many systems, what data, whether the attacker is still active. Severity decides who gets woken up.
- Write down what you do and when, from the first minute. Your notes become the timeline in the final report.

### In practice
- Before you touch a suspect server, open a plain text log (or the ticket) and record the time, who reported the incident and what was reported. Use UTC, or note the time zone, so entries from different machines line up.
- Check the time on the affected machine against a trusted source, because log timestamps are only as good as the clock:

```powershell
Get-Date -Format o
w32tm /query /status
```

- Keep a list of **indicators of compromise (IOCs)** as you learn them: file hashes, IP addresses, account names, scheduled task names. You will use the list to search other machines.
- Decide early who needs to know: your manager, the security team, and possibly legal or HR. Many regulations set deadlines for reporting a breach, so ask who owns that decision.

### Common mistakes
- Starting to "clean up" before understanding the scope, which destroys evidence and misses other infected machines.
- Having no written plan, so every decision is argued from scratch during the incident.
- Trusting the clock on a compromised or badly synchronised machine without checking it.
- Closing the ticket after recovery and skipping the review, so the same weakness is used again.

### Key terms
- **Incident**: an event that threatens security or causes harm.
- **Indicator of compromise (IOC)**: an observable sign of an attack, such as a hash, IP address or account name.
- **Severity**: a rating of an incident's impact that sets how urgently it is handled.
- **False positive**: an alert that turns out to be harmless.
- **Incident lead**: the person who coordinates the response and makes the calls.

## Lesson 2: Collect evidence

Evidence tells you what the attacker did, and the later steps in this module destroy some of it. If you reboot a server, running processes and memory are gone. If you rebuild it, the disk is gone. Collect first, in a sensible order, and record how you did it.

### Key ideas
- **Order of volatility** means collecting the data that disappears fastest first:
  1. Memory and running processes.
  2. Network connections and logged-on sessions.
  3. Files and the disk.
  4. Logs, especially ones that roll over or that an attacker can clear.
- Collect with the **smallest footprint** you can. Every command you run changes the system a little. Run tools from a trusted USB drive or a network share rather than installing software on the suspect machine.
- **Memory capture** needs a dedicated tool, such as WinPmem or Magnet RAM Capture, and a destination with enough free space for roughly the machine's RAM. For one suspect process, Sysinternals ProcDump can save just that process's memory.
- **Event logs** are the main source on a Windows host. Useful event IDs include 4624 (successful logon), 4625 (failed logon), 4672 (special privileges assigned to a new logon), 4720 (user account created), 4732 (member added to a local group), 4698 (scheduled task created) and 7045 (service installed, in the System log). Many of these appear only if the matching audit policy was turned on beforehand, one more reason preparation matters.
- Event ID 1102 (Security log cleared) and 104 (other logs cleared) are warning signs on their own, because attackers clear logs to hide.
- **Chain of custody** is a record of who handled each piece of evidence and when. Take a **hash** of each file you collect so you can later show it has not changed.

### In practice
- Capture the volatile state first and save it to a share or USB drive, not to the machine's own disk:

```powershell
$out = "E:\IR\HQ-APP01"
New-Item -ItemType Directory -Path $out -Force | Out-Null
Get-CimInstance Win32_Process |
    Select-Object ProcessId, ParentProcessId, Name, CommandLine, CreationDate |
    Export-Csv "$out\processes.csv" -NoTypeInformation
Get-NetTCPConnection -State Established |
    Select-Object LocalAddress, LocalPort, RemoteAddress, RemotePort, OwningProcess |
    Export-Csv "$out\connections.csv" -NoTypeInformation
quser > "$out\sessions.txt"
```

- Export the event logs as `.evtx` files, which keep every field:

```cmd
wevtutil epl Security E:\IR\HQ-APP01\Security.evtx
wevtutil epl System E:\IR\HQ-APP01\System.evtx
wevtutil epl "Microsoft-Windows-PowerShell/Operational" E:\IR\HQ-APP01\PowerShell.evtx
```

- Search for the signs above before you leave the machine:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4720,4732; StartTime=(Get-Date).AddDays(-7)} |
    Select-Object TimeCreated, Id, Message
```

- Hash everything you collected and keep the list with the files:

```powershell
Get-FileHash -Path "E:\IR\HQ-APP01\*" -Algorithm SHA256 |
    Export-Csv "E:\IR\HQ-APP01\hashes.csv" -NoTypeInformation
```

- If the server is a virtual machine, a **snapshot** taken with memory included can preserve both disk and RAM in one step. Ask the virtualisation team before you rely on it.

### Common mistakes
- Rebooting or shutting the machine down "to be safe" before capturing memory.
- Saving evidence onto the compromised disk, which overwrites data and puts the files where the attacker may find them.
- Collecting nothing about the time and the person who did the collecting, so the evidence cannot be defended later.
- Forgetting to export logs from other systems, such as the domain controller, VPN and firewall, that saw the same activity.

### Key terms
- **Order of volatility**: collecting the most short-lived data first.
- **Memory capture**: a copy of a machine's RAM for analysis.
- **Chain of custody**: the record of who held evidence and when.
- **Hash**: a fixed-length fingerprint used to show a file has not changed.
- **`.evtx`**: the Windows event log file format.

## Lesson 3: Contain the incident

**Containment** stops the damage from growing while you work out the rest. It trades speed against disruption: isolating a server stops the attacker but also stops the business.

### Key ideas
- Choose between **short-term containment** (stop the harm now: unplug, disable, block) and **long-term containment** (a stable state while you prepare to clean up, such as a quarantine network).
- Containment options, from least to most disruptive:
  - **Disable the compromised account** and end its sessions.
  - **Block the attacker's addresses** at the firewall.
  - **Isolate the host** from the network, using the EDR console, a quarantine VLAN or a firewall rule.
  - **Power off or disconnect** the machine, when speed matters more than evidence.
- Isolate rather than power off when you can. A powered-on, network-isolated machine keeps its memory.
- If the attacker used one stolen account, assume every system that account touched is suspect. Search for its logons (event 4624) across servers, not just the first one found.
- If an attacker may hold **domain administrator** rights, the whole domain is in scope. Resetting the **krbtgt** account password (twice) is part of recovery in that case, because forged Kerberos tickets survive ordinary password resets.
- Tell users and the help desk what is happening. An unexplained outage creates workarounds that spread the problem.

### In practice
- Disable the account and reset its password in Active Directory:

```powershell
Disable-ADAccount -Identity jsmith
Set-ADAccountPassword -Identity jsmith -Reset `
    -NewPassword (Read-Host -AsSecureString "New password")
```

- End the account's sessions on a server. Find the session ID with `quser`, then:

```cmd
logoff 3 /server:HQ-APP01
```

- Block an attacker address outbound from a server, using Windows Firewall:

```powershell
New-NetFirewallRule -DisplayName "IR block 203.0.113.50" -Direction Outbound `
    -Action Block -RemoteAddress 203.0.113.50
```

- Cut a server off from the network while keeping it powered on:

```powershell
Get-NetAdapter | Disable-NetAdapter -Confirm:$false
```

Do this from the console or a management network, not over a remote session you are using, or you will cut yourself off.
- If a domain-wide compromise is suspected, reset the `krbtgt` password twice, waiting between resets for replication and for the maximum ticket lifetime to pass. Follow Microsoft's published guidance and the security team's plan before doing this, because it affects every Kerberos ticket in the domain.

### Common mistakes
- Containing one machine and missing the second and third that the same account reached.
- Resetting a password while the attacker's session is still open, so they keep access.
- Disabling the network adapter on the session you are working over.
- Alerting the attacker too early on a machine you want to study, when a quiet block would have been enough.

### Key terms
- **Containment**: limiting an incident's spread.
- **Isolation**: cutting a host's network access while keeping it running.
- **Quarantine network**: a restricted VLAN or segment for suspect machines.
- **krbtgt**: the account whose key signs every Kerberos ticket-granting ticket in a domain.
- **Lateral movement**: an attacker moving from one system to another.

## Lesson 4: Eradicate the threat

**Eradication** removes everything the attacker left behind. The goal is not just to delete the malware you found, but to remove every way the attacker can get back in. One missed foothold and the incident starts again next week.

### Key ideas
- Attackers leave **persistence**: ways to survive reboots and password resets. Common Windows places:
  - New or modified **local and domain accounts**, and new members of Administrators.
  - **Scheduled tasks** and **services** that run a payload.
  - **Registry Run keys** and the Startup folder.
  - **WMI event subscriptions**.
  - Changed **remote access**: new RDP exceptions, SSH keys, remote tools.
  - Backdoored legitimate files, such as a modified script an admin runs daily.
- **Find the root cause.** If the attacker came in through a weak password, an unpatched service or a phishing email, removing the malware without fixing that entry point only resets the clock.
- **Rebuilding beats cleaning** for any machine the attacker controlled with administrator rights. You cannot prove a cleaned system is clean, so rebuild it from a trusted image and restore data, not programs.
- Reset **every credential** the attacker could have seen: the compromised accounts, service accounts used on affected hosts, and any secrets stored on them.
- Search the rest of the environment using your IOC list, so you remove the footholds you have not found yet.

### In practice
- List new accounts and recent group changes:

```powershell
Get-LocalUser | Select-Object Name, Enabled, LastLogon
Get-LocalGroupMember -Group Administrators
Get-ADUser -Filter {Created -gt "2026-12-01"} -Properties Created |
    Select-Object SamAccountName, Created
```

- Review scheduled tasks and non-Microsoft services:

```powershell
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' } |
    Select-Object TaskName, TaskPath, State
Get-CimInstance Win32_Service |
    Where-Object { $_.PathName -notlike '*\Windows\*' } |
    Select-Object Name, StartMode, PathName
```

- Check the common autorun locations:

```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
Get-ItemProperty 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
Get-CimInstance -Namespace root\subscription -ClassName __EventFilter
```

- Remove what you have confirmed is malicious, and record each removal:

```powershell
Unregister-ScheduledTask -TaskName "UpdateCheck" -Confirm:$false
Remove-LocalUser -Name "svc_backup2"
```

- Close the way in: patch the exploited service, enforce a strong password and multifactor authentication on the abused account, and remove any internet exposure that was not needed.

### Common mistakes
- Deleting the malware file but leaving the scheduled task that downloads it again.
- Cleaning an administrator-level compromise instead of rebuilding.
- Fixing the symptom and never finding how the attacker got in.
- Resetting the one password you know about and missing service accounts that stored credentials on the machine.

### Key terms
- **Persistence**: a method that keeps an attacker's access after a reboot or password change.
- **Eradication**: removing the attacker's tools and access.
- **Root cause**: the weakness that let the incident happen.
- **WMI event subscription**: a hidden trigger that runs code when a condition occurs.
- **Rebuild**: reinstalling from a trusted image instead of cleaning in place.

## Lesson 5: Recover systems

**Recovery** returns systems to normal service, safely. The risk here is hurry: restoring a backup that already contains the attacker's changes, or putting a rebuilt server back on a network where the original hole is still open.

### Key ideas
- Recover in order of **business priority**: identity services first (domain controllers), then the systems that other things depend on, then the rest.
- Restore from a backup taken **before** the compromise began. Your evidence tells you the earliest malicious activity, so choose a restore point earlier than that date. Restore data, then re-install applications from trusted media instead of restoring the whole system image if the image may be tainted.
- **Verify before reconnecting**: patch the system, apply the hardened configuration, confirm the persistence you found is absent and check that credentials have been reset.
- Bring systems back in stages and **monitor closely**. Heightened logging and a watch for the IOCs on your list catches a return visit quickly.
- Keep recovered machines in a restricted network segment for a short observation period before returning them to production.
- Confirm with the business owner that data and services work, and record the time service was restored. That time is part of the incident's impact.

### In practice
- Check available restore points for a server in Windows Server Backup:

```powershell
Get-WBBackupSet | Select-Object VersionId, BackupTime
```

- Confirm the rebuilt machine is patched and healthy before it rejoins the network:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusSignatureLastUpdated
```

- Run a check for the persistence items from lesson 4 and a search for your IOCs before you declare the machine clean.
- Turn up logging for a while: enable the audit policies that were missing during the incident (logon, process creation, scheduled task changes), and make sure the logs ship to a central location the attacker cannot reach.
- Re-enable accounts only after their passwords are changed and multifactor authentication is on where it was missing.

### Common mistakes
- Restoring from last night's backup when the attacker had been present for three weeks.
- Reconnecting a server before the original vulnerability is fixed.
- Declaring victory the day service returns and watching nothing afterward.
- Re-enabling accounts with the old, compromised passwords.

### Key terms
- **Recovery**: restoring systems and data to normal operation.
- **Restore point**: the backup date you restore from.
- **Dwell time**: how long an attacker was present before being found.
- **Hardened configuration**: a secured baseline applied to a rebuilt system.
- **Enhanced monitoring**: temporary extra logging and alerting after recovery.

## Lesson 6: Write the incident report

The incident report is the permanent record. It tells management what happened, tells the next responder what worked, and drives the fixes that stop a repeat. Writing it while the details are fresh is part of the response, not an optional extra after it.

### Key ideas
- A good report answers: **what happened, when, how far it spread, what it cost, how it was fixed and what changes next.**
- The core sections are:
  - **Summary**: two or three plain sentences for non-technical readers.
  - **Timeline**: dated, timed events in UTC, from the first sign of compromise to the return to service. Distinguish what you observed from what you inferred.
  - **Scope and impact**: affected hosts, accounts and data, and the business effect.
  - **Root cause**: how the attacker got in.
  - **Actions taken**: containment, eradication and recovery steps, with who did them.
  - **Lessons learned and recommendations**: each tied to a person and a date.
- State **facts**, label **assumptions** and avoid blame. A report that finds fault in people teaches staff to hide problems next time.
- Hold a short **lessons-learned meeting** soon after, while memories are fresh. Ask what worked, what slowed you down and what you would change in the plan, tools or logging.
- Update the **incident response plan** with what you learned, and track the recommendations until they are done.
- The audience decides the detail. Executives need the summary and impact; the technical team needs the timeline and indicators.

### In practice
- Build the timeline from your notes and the exported logs. Pull the key events into one sorted list:

```powershell
Get-WinEvent -Path "E:\IR\HQ-APP01\Security.evtx" |
    Where-Object { $_.Id -in 4624,4720,4732 } |
    Select-Object TimeCreated, Id, Message |
    Sort-Object TimeCreated |
    Export-Csv "E:\IR\HQ-APP01\timeline.csv" -NoTypeInformation
```

- Use a simple report skeleton:

```text
Incident INC-2057: compromised account on HQ-APP01
Summary:        ...
Timeline (UTC): 2026-12-10 03:12  first failed logons from 203.0.113.50 ...
Scope/impact:   1 server, 2 accounts, no data exfiltration found ...
Root cause:     Weak password on a service account, no MFA ...
Actions:        Account disabled, host isolated, task removed, server rebuilt ...
Follow-up:      Enforce MFA (owner, date); audit service account passwords (owner, date)
```

- Attach, or point to, the evidence folder and its hash list, and store the report where the security team can find it later.

### Common mistakes
- Writing the report weeks later from memory.
- Mixing guesses with confirmed facts in the timeline.
- Recommending fixes with no owner or date, so nothing changes.
- Assigning blame to a person instead of finding the process gap.

### Key terms
- **Incident report**: the written record of an incident and its handling.
- **Timeline**: the ordered list of what happened and when.
- **Root cause analysis**: working out the underlying reason an incident occurred.
- **Lessons learned**: the review that turns an incident into improvements.
- **Recommendation**: a specific fix with an owner and a due date.
