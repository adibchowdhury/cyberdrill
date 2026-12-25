# Module 66: Incident Response

A security incident is any event that threatens the confidentiality, integrity or availability of your systems or data: a stolen password used from another country, ransomware on a file server, a rogue administrator account. Detecting it is only the start. **Incident response** is the disciplined work that follows: working out what happened, stopping it from spreading, removing the attacker and getting the business running again, while keeping a record you can trust. This module walks through the lifecycle for a Windows environment and gives you the commands and habits for each stage.

## Lesson 1: The incident response lifecycle

At 2:10 a.m. a monitoring tool at Contoso, a fictional company with an Active Directory domain, raises an alert: the service account `svc-backup` has just signed in to an application server called HQ-APP01 from an address outside the company, 203.0.113.50. The on-call administrator is half asleep. Should they unplug the server, call the manager, reset the password, or go back to bed because it is probably nothing? People who improvise at that hour miss things, so security teams agree on an order of work before anything happens. That order is the **incident response lifecycle**. By the end of this lesson you should be able to name its phases, say what belongs in each, and explain why most of the success is decided before the alert ever fires.

### Events, incidents and false alarms

Three words are used loosely and mean different things. An **event** is anything observable on a system: a logon, a file change, a service starting. Millions occur each day. An **incident** is an event, or a group of events, that breaks policy or causes harm, such as an attacker using a stolen account. An alert is a tool's guess that something is an incident, and many alerts turn out to be harmless. An alert for something harmless is a **false positive**. Investigating the `svc-backup` alert and finding that the account was used by a contractor on an approved VPN is a perfectly good outcome. The point of the lifecycle is to find that out quickly and in a repeatable way.

### The four phases

Most organisations base their process on the US National Institute of Standards and Technology (NIST) incident handling guide, SP 800-61. The second revision, published in 2012, describes four phases, and they are the vocabulary you will hear at work. NIST has since withdrawn it: the third revision, published in April 2025, supersedes it and ties incident response to the functions of the NIST Cybersecurity Framework 2.0. The activities are the same ones, and many teams still use the four-phase names.

| Phase | What happens | At Contoso |
| --- | --- | --- |
| Preparation | Plans, contacts, logging and tools exist before anything happens | Central logs, a written plan, an on-call list |
| Detection and analysis | Confirm the alert is real and decide how big it is | Is `svc-backup` really being misused, and where else? |
| Containment, eradication and recovery | Stop the spread, remove the attacker, restore service | Disable the account, isolate HQ-APP01, rebuild it |
| Post-incident activity | Write up what happened and fix the weaknesses | Report, review meeting, new controls |

The next five lessons follow this order. Treat it as a loop, not a straight line. While you contain one server, analysis may show a second infected one, and you go back to find its extent.

### Why preparation decides the outcome

The phase that takes place before the incident matters most, because a responder can only use what exists. If Windows was never configured to record logons, nobody can tell when the attacker first arrived. If the backups were never tested, restoring may fail. Useful preparation includes sending event logs from all servers to a central place, keeping tested backups, keeping a contact list of who must be told, naming an **incident lead** who makes the decisions, and writing down who has the authority to take a server offline. That last point sounds minor and is not. At 2 a.m. nobody wants to ask permission from a person who is asleep.

### Judging how serious it is

Once you confirm something is real, rate it. **Severity** is a rating of the business impact: how many systems are affected, what data is involved, and whether the attacker is still active. A single laptop with adware is low severity. A domain administrator account used by a stranger is the highest. Severity matters because it decides who is woken up and how much of the business may be disrupted to contain it. Agree on the scale in the plan, so the on-call administrator does not have to invent it at night. A typical scale has four levels, from low (one workstation, no sensitive data) to critical (a privileged account or the domain controllers, or data leaving the company). What matters is that the levels are written down and that each one names who must be called.

### Keeping notes from the first minute

Start a written log immediately: what was reported, by whom, when, and what you did next. Use UTC, or note the time zone, so entries from several machines line up. These notes become the timeline in the final report. They also protect you: if someone later asks why a server went offline at 2:40, you can show the decision and the reason. As you learn them, also keep a list of **indicators of compromise (IOCs)**, observable signs of the attack such as the address 203.0.113.50, a file hash, or an unexpected scheduled task name. You will use that list in later lessons to search for the attacker on other machines.

### In practice

- Before you touch the suspect server, open a plain text log or the ticket and write down the time, the reporter and what was reported.
- Check the clock on the affected machine, because every timestamp in the logs depends on it:

```powershell
Get-Date -Format o
w32tm /query /status
```

`Get-Date -Format o` prints the current time in a standard sortable format. `w32tm /query /status` shows the time service's state and the source it is synchronising from. A clock that is minutes or hours wrong makes it hard to line up evidence from different systems.

- Decide early who needs to know: your manager, the security team, and possibly legal or HR. Many regulations set deadlines for reporting a breach, so ask who owns that decision.

### Common mistakes

- Starting to "clean up" before understanding the scope, which destroys evidence and misses other infected machines.
- Having no written plan, so every decision is argued from scratch during the incident.
- Trusting the clock on a compromised or badly synchronised machine without checking it.
- Closing the ticket after recovery and skipping the review, so the same weakness is used again.

### Key ideas

- The lifecycle is preparation, detection and analysis, containment, eradication and recovery, and post-incident activity, treated as a loop.
- An event is anything observable; an incident is an event that causes harm; a false positive is a harmless alert.
- Preparation decides how the incident goes: central logs, tested backups, contacts, a named lead and clear authority.
- Severity decides urgency and who is told.
- Keep a timed log from the first minute and a list of IOCs.

### Key terms

- **Incident**: an event that threatens security or causes harm.
- **Indicator of compromise (IOC)**: an observable sign of an attack, such as a hash, IP address or account name.
- **Severity**: a rating of an incident's impact that sets how urgently it is handled.
- **False positive**: an alert that turns out to be harmless.
- **Incident lead**: the person who coordinates the response and makes the calls.

## Lesson 2: Collect evidence

The 2:10 a.m. alert about `svc-backup` has been confirmed as real. The administrator's instinct is to reboot HQ-APP01 and hope the problem goes away. That would be the worst move available, because the server holds the only record of what the attacker did. Evidence tells you how the attacker got in, what they touched and whether they are still there, and the later steps of a response destroy some of it. If you reboot, the running processes and memory are gone. If you rebuild, the disk is gone. So you collect first, in a sensible order, and you record how you did it. This lesson teaches what to collect, in what order, and how to keep it trustworthy.

### Collect the short-lived data first

Not all data lives equally long. The **order of volatility** is a rule of thumb: collect what disappears fastest first. Memory holds running programs, network connections and sometimes decrypted data, and it vanishes at power-off. Next are the live network connections and the list of signed-in users. Then come the files on disk, which persist until overwritten. Finally come the logs, which roll over when they fill and which an attacker can clear. Working in this order means that by the time you copy slow data, you have already saved the fast data.

Every command you run changes the system a little: it creates files, uses memory and adds to logs. So aim for the **smallest footprint**. Run tools from a trusted USB drive or a network share instead of installing software on the suspect machine, and write the results to a separate destination, never to the machine's own disk. Saving evidence onto the compromised disk overwrites data and puts the files where the attacker can find them.

### Memory and live state

A **memory capture** is a copy of the machine's RAM that can be analysed later. It needs a dedicated tool such as WinPmem or Magnet RAM Capture, and a destination with free space roughly equal to the installed memory. For one suspect process, the Sysinternals tool ProcDump can save just that process's memory instead. For the quick overview of what is running and connected, the PowerShell commands in the practice section save the process list with each program's full command line, the established network connections and who is signed in. A process whose command line shows an unfamiliar script, or a connection to an address you do not know, becomes your first IOC.

If the server is a virtual machine, a **snapshot** that includes memory captures disk and RAM in one step. Ask the virtualisation team before relying on it, since not every platform preserves everything.

### Event logs: the main source on a Windows host

The Windows event logs are usually the richest evidence. A few event IDs are worth knowing by heart. Event 4624 is a successful logon, and its fields show the account, the logon type (for example 3 for a network logon and 10 for Remote Desktop) and the source address. Event 4625 is a failed logon, and a burst of them suggests password guessing. Event 4672 means special privileges were assigned to a new logon, which happens when an administrator signs in. Event 4720 means a user account was created, 4732 means a member was added to a local group, 4698 means a scheduled task was created, and 7045 in the System log means a service was installed. Attackers need accounts, tasks and services to stay in, so these events mark the steps of an intrusion.

Two events are warnings by themselves: 1102 (the Security log was cleared) and 104 (another log was cleared). Attackers clear logs to hide, so a cleared log is itself evidence. Many of these events appear only if the matching audit policy was turned on beforehand, which is one more reason preparation matters. Collect the logs from other systems too, such as the domain controller, the VPN and the firewall, because they saw the same activity from other angles.

### Proving the evidence is intact

Evidence is only useful if you can show nobody changed it. A **hash** is a fixed-length fingerprint of a file: change one byte and the hash changes completely. Take a hash of each file you collect and store the list beside the files. **Chain of custody** is the written record of who handled each item and when. Even if the case never reaches court, the same discipline protects you when your manager asks how sure you are about what happened.

### In practice

- Capture the volatile state first and save it to a share or USB drive:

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

The first part lists each process with its parent and command line. The second lists open connections and the process that owns each (match `OwningProcess` to `ProcessId`). `quser` lists signed-in users.

- Export the event logs as `.evtx` files, which keep every field:

```cmd
wevtutil epl Security E:\IR\HQ-APP01\Security.evtx
wevtutil epl System E:\IR\HQ-APP01\System.evtx
wevtutil epl "Microsoft-Windows-PowerShell/Operational" E:\IR\HQ-APP01\PowerShell.evtx
```

`wevtutil epl` exports a named log to a file.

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

### Common mistakes

- Rebooting or shutting the machine down "to be safe" before capturing memory.
- Saving evidence onto the compromised disk, which overwrites data and puts the files where the attacker may find them.
- Collecting nothing about the time and the person who did the collecting, so the evidence cannot be defended later.
- Forgetting to export logs from other systems, such as the domain controller, VPN and firewall, that saw the same activity.

### Key ideas

- Collect in order of volatility: memory, connections and sessions, files, then logs.
- Keep your footprint small and save evidence away from the suspect machine.
- Event IDs 4624, 4625, 4672, 4720, 4732, 4698 and 7045 tell the story of an intrusion; 1102 and 104 mean logs were cleared.
- Hash every file and record who handled it.

### Key terms

- **Order of volatility**: collecting the most short-lived data first.
- **Memory capture**: a copy of a machine's RAM for analysis.
- **Chain of custody**: the record of who held evidence and when.
- **Hash**: a fixed-length fingerprint used to show a file has not changed.
- **`.evtx`**: the Windows event log file format.

## Lesson 3: Contain the incident

The evidence from HQ-APP01 is safe, and it shows that someone using `svc-backup` has been moving around for at least an hour. Every minute the attacker stays connected, they can read more data or reach more machines. **Containment** is the work of stopping the damage from growing while you work out the rest. It is a trade. The faster and harder you cut the attacker off, the more of the business you may cut off with them. This lesson explains the choices you have, how to pick between them, and the special care needed when the attacker may control the whole domain.

### Short-term and long-term containment

Responders usually think in two steps. **Short-term containment** stops the harm right now: disable an account, block an address, pull a network cable. It is fast and blunt. **Long-term containment** is a stable state you can hold for days while you prepare the cleanup, such as moving suspect machines to a **quarantine network**, a restricted segment where they cannot reach production systems but can still be examined. Short-term actions buy time; long-term containment keeps the business running while you do the careful work.

The difference shows at Contoso. Disabling `svc-backup` at 2:30 a.m. is short-term containment: it takes a minute and cuts off the attacker's identity. Moving HQ-APP01 into a quarantine VLAN for the next week, so the evidence stays available and the rest of the company is safe, is long-term containment. A good plan names both, so that the on-call administrator knows which quick actions they may take alone and which need approval.

### The options, from gentle to drastic

Containment actions run from least to most disruptive, and the sensible approach is to use the gentlest one that works.

1. **Disable the compromised account and end its sessions.** This cuts off the attacker's identity without touching any server.
2. **Block the attacker's addresses** at the firewall, which stops further connections from outside.
3. **Isolate the host** from the network, using an endpoint detection tool's isolate button, a quarantine VLAN or a firewall rule. The machine stays powered on.
4. **Power off or disconnect the machine.** This is the last resort, used when speed matters more than evidence, for example when ransomware is actively encrypting files.

Prefer isolating to powering off whenever you can. A running, network-isolated machine keeps its memory, so any capture you have not finished is still possible. The cost of each step is different. Disabling an account may break a job that uses it, which is why you check what the account is used for first. Blocking an address is almost free but easy for an attacker to get around by using another. Isolating a server stops its users from reaching it, so someone must tell them. Powering off loses evidence and may corrupt data that was being written. Weigh what you would lose against what you would stop.

### Finding how far it spread

An attacker rarely stays on one machine. If they used the stolen `svc-backup` account, then every system that account touched is suspect, not just HQ-APP01. Search the logon events (4624) across servers for that account name and for your IOCs. This movement from system to system is called **lateral movement**. If you contain only the first machine you find, the attacker keeps working from the others. The IOC list you started in lesson 1 grows here, and each new item sends you to search again.

### When the whole domain is in doubt

If the attacker may hold **domain administrator** rights, the whole domain is in scope, and ordinary measures are not enough. Every Kerberos ticket-granting ticket in the domain is signed with the secret of one special account called **krbtgt**. An attacker who has copied that secret can forge tickets that stay valid after you reset every user's password. The fix is to reset the krbtgt account's password twice, because Active Directory keeps the current and previous values, so one reset still accepts forged tickets made with the older one. Microsoft's guidance says to wait at least the maximum ticket lifetime between the two resets, which is 10 hours by default, so that legitimate tickets expire first. This is a domain-wide operation that affects every ticket, so do it only on the security team's plan, never casually.

### Tell people what is happening

Contain quietly but not secretly. The help desk and the affected users need to know that an outage is deliberate, or they will invent workarounds, such as copying files to personal drives, that spread the problem. A short message to the people affected, with a contact for questions, avoids that. Say what is unavailable, roughly when it should return and who to contact, and leave out technical details the attacker could use if the message leaks. Also tell the help desk what to expect, because they will take the first calls and should not guess. If the incident may involve personal data, also ask the security lead whether legal or privacy staff must be told, since some rules set short deadlines for that.

### In practice

- Disable the account and reset its password in Active Directory:

```powershell
Disable-ADAccount -Identity svc-backup
Set-ADAccountPassword -Identity svc-backup -Reset `
    -NewPassword (Read-Host -AsSecureString "New password")
```

Disabling stops new sign-ins. The reset makes the old password useless. Existing sessions are not ended by either, so end them next.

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

Do this from the console or a management network, not over the remote session you are using, or you will cut yourself off.

### Common mistakes

- Containing one machine and missing the second and third that the same account reached.
- Resetting a password while the attacker's session is still open, so they keep access.
- Disabling the network adapter on the session you are working over.
- Alerting the attacker too early on a machine you want to study, when a quiet block would have been enough.

### Key ideas

- Short-term containment stops harm now; long-term containment holds a stable state during cleanup.
- Use the gentlest effective action: disable account, block addresses, isolate host, power off last.
- Isolate rather than power off to keep memory.
- Assume every system a stolen account touched is suspect, and search for lateral movement.
- Domain-wide compromise may need the krbtgt password reset twice, with a wait between, on the security team's plan.

### Key terms

- **Containment**: limiting an incident's spread.
- **Isolation**: cutting a host's network access while keeping it running.
- **Quarantine network**: a restricted VLAN or segment for suspect machines.
- **krbtgt**: the account whose key signs every Kerberos ticket-granting ticket in a domain.
- **Lateral movement**: an attacker moving from one system to another.

## Lesson 4: Eradicate the threat

HQ-APP01 is isolated and `svc-backup` is disabled. The attacker can no longer reach the server, but the incident is not over. While they were inside, they may have created a hidden way back. **Eradication** removes everything the attacker left behind. The aim is not just to delete the malware you found, but to remove every way the attacker can return, and to fix the weakness that let them in. One missed foothold and the incident starts again next week.

### What attackers leave behind

A foothold that survives a reboot or a password change is called **persistence**, and attackers deliberately set it up in places administrators rarely look. On Windows the usual places are these:

- **New or changed accounts**, including new members of the Administrators group, which give a way back in under a name that looks routine.
- **Scheduled tasks and services** that run a payload at startup or at a set time. These are the events 4698 and 7045 from lesson 2.
- **Registry Run keys and the Startup folder**, which run a program every time someone signs in.
- **WMI event subscriptions**, hidden triggers that run code when a condition occurs, such as a particular time. They show nothing in the usual lists of services or tasks.
- **Changed remote access**, such as a new firewall exception for Remote Desktop, an added SSH key or a legitimate remote tool the attacker installed.
- **Backdoored legitimate files**, such as a script an administrator runs every day that now also does something else.

Your evidence from lesson 2 tells you where to look first, and your IOC list tells you what to search for on every other machine.

It helps to see why each place is attractive. Accounts survive because administrators rarely review who is in the Administrators group. Scheduled tasks and services survive because they restart automatically after a reboot, with no one signed in. Run keys start a program every time a user signs in, so they give the attacker a foothold in that person's session. WMI event subscriptions are favoured because few administrators know to look at them. Each of these is a legitimate Windows feature used in an illegitimate way, which is why the check is always the same: find what was added recently, and ask whether anyone can explain it.

### Find the root cause

Persistence is the symptom. The **root cause** is how the attacker got in: a weak password on a service account, an unpatched service exposed to the internet, a phishing email. If you remove the malware but leave that weakness, the attacker uses it again, and you have only reset the clock. Finding the root cause is part of analysis, and fixing it is part of eradication. In the Contoso case, the evidence shows that `svc-backup` had a short password and no limits on where it could sign in from, so the fix includes a long random password and restricting where it may be used.

### Clean or rebuild

Once an attacker has had administrator rights on a machine, you cannot prove that you found everything they changed. Therefore the safe standard is to **rebuild** the machine from a trusted image and restore the data, not the programs. Cleaning in place is acceptable for low-impact cases, such as adware on a user's laptop, but not for a server the attacker controlled. A rebuild feels expensive, but it is cheaper than a second incident. A rebuild also gives you a known state. Because you reinstall from an image you trust, you can say with confidence what is on the machine, and that statement is far stronger than "we cleaned it and found nothing". Restore only data files, and scan them before use, since a document or script can itself carry the payload. If the server's configuration was changed by hand over the years, a rebuild is the moment to automate it, so that the next rebuild takes minutes.

### Reset every credential the attacker could have seen

Anything stored on or typed into a compromised machine is considered known to the attacker. Reset the compromised accounts, but also the service accounts used on that host, any accounts that signed in to it, and any secrets or keys it held. Missing one service account that stored a password on the machine is a classic way for attackers to return. The same holds for secrets such as API keys, certificates with private keys, and passwords in scripts and configuration files. Work through a list: which accounts signed in here, which services run under which accounts, which files hold secrets. Reset them in an order that does not break the system, and update the applications that use them. At Contoso, resetting the `svc-backup` password means also changing it in the backup software that uses it, or the backups will fail the next night.

### Search everywhere

Use the IOC list to search the rest of the environment for the same files, scheduled task names, account names and addresses. The goal is to find footholds you have not yet discovered on machines you have not yet examined. Record every removal, with the time and who did it. That record has two uses. If a removal breaks something, you can undo it. And at the end you can show exactly what was found and removed, which feeds the incident report. Search methodically: run the same checks you ran on HQ-APP01 on each machine that the stolen account touched, and search the event logs of the domain controllers and the firewall for the attacker's address and account names. Expect to find at least one more machine than you first thought.

### In practice

- List new accounts and recent group changes:

```powershell
Get-LocalUser | Select-Object Name, Enabled, LastLogon
Get-LocalGroupMember -Group Administrators
Get-ADUser -Filter {Created -gt "2026-12-01"} -Properties Created |
    Select-Object SamAccountName, Created
```

The first two list local accounts and who is a local administrator. The third finds domain accounts created after a date you pick, which should be shortly before the incident began.

- Review scheduled tasks and non-Microsoft services:

```powershell
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' } |
    Select-Object TaskName, TaskPath, State
Get-CimInstance Win32_Service |
    Where-Object { $_.PathName -notlike '*\Windows\*' } |
    Select-Object Name, StartMode, PathName
```

These filter out the tasks and services Windows ships with, so what is left is what someone added.

- Check the common autorun locations:

```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
Get-ItemProperty 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
Get-CimInstance -Namespace root\subscription -ClassName __EventFilter
```

The last command lists WMI event filters; on a clean system there are usually few or none, so any unfamiliar one deserves a closer look.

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

### Key ideas

- Persistence is how an attacker stays: accounts, tasks, services, Run keys, WMI subscriptions, remote access and altered files.
- The root cause must be found and fixed, or the incident returns.
- Rebuild from a trusted image any machine the attacker controlled with administrator rights.
- Reset every credential the attacker could have seen, and use the IOC list to search the whole environment.

### Key terms

- **Persistence**: a method that keeps an attacker's access after a reboot or password change.
- **Eradication**: removing the attacker's tools and access.
- **Root cause**: the weakness that let the incident happen.
- **WMI event subscription**: a hidden trigger that runs code when a condition occurs.
- **Rebuild**: reinstalling from a trusted image instead of cleaning in place.

## Lesson 5: Recover systems

The attacker's footholds are gone, and HQ-APP01 has been rebuilt from a trusted image. Staff are asking when the application will be back. **Recovery** returns systems to normal service, safely. The danger here is hurry: restoring a backup that already contains the attacker's changes, or reconnecting a rebuilt server to a network where the original hole is still open. Done carelessly, recovery simply restarts the incident. This lesson covers the order to recover in, how to choose what to restore, and how to confirm a system is safe before it goes back into service.

### Decide what comes first

You will rarely recover everything at once, so work in order of business priority and dependency. Identity services come first, because almost everything depends on them: if the domain controllers are not trustworthy, nothing signing in to other systems can be trusted. After those come the systems that other systems rely on, such as databases and file servers, and then the rest. Agree the order with the business owners, because only they know that payroll must run on Friday and the intranet can wait. Write the order down as a list with an expected time for each system, which also gives managers something to tell staff. Remember that recovering the domain controllers may be a special case. If the attacker had domain administrator rights, the directory itself is suspect, and the plan from containment, including the double krbtgt reset, applies before dependent systems are trusted again.

### Choose a clean restore point

A backup is only useful if it predates the attacker. Your evidence tells you the earliest malicious activity. **Dwell time** is how long an attacker was present before being found, and it sets your restore point: if the evidence shows the first suspicious logon three weeks ago, last night's backup is tainted, and you must go back further than that date. Restoring older data loses recent work, so it is a cost the business has to accept knowingly.

A second choice is what to restore. If the system image might contain the attacker's changes, restore only the data and reinstall the operating system and applications from trusted media. That is the same principle as rebuilding in lesson 4.

### Verify before you reconnect

A rebuilt server is not ready just because it boots. Before it returns to the network, check that it is fully patched, that your **hardened configuration**, the secured baseline you apply to every new server, has been applied, that the persistence items from lesson 4 are absent, and that every credential it uses has been reset. Fix the original weakness first. Reconnecting a recovered server to a network where the same vulnerability still exists invites a repeat. It is also worth scanning the rebuilt server with a vulnerability scanner or reviewing its open ports, to confirm that it exposes only what the application needs. Compare its configuration against the baseline rather than relying on memory of what you installed. Ask a second administrator to review the checks, because a fresh pair of eyes catches the step the first person skipped while tired.

### Bring systems back in stages and watch

Restore service in stages, not all at once, and keep recovered machines in a restricted network segment for a short observation period before returning them to production. During that time, turn up logging. **Enhanced monitoring** means temporary extra logging and alerting, for example the audit policies for logon, process creation and scheduled task changes that were missing during the incident, with logs sent to a central place the attacker cannot reach. Set alerts for the IOCs on your list. An attacker who left something behind will usually return within days, and good monitoring turns that into a quick alert instead of a second long incident.

### Confirm with the business

Technical checks are not the end. Ask the application owner to confirm that data and functions work as expected. Record the time service was restored, because the time between detection and restoration is the incident's measured impact, and it goes into the final report. Re-enable disabled accounts only after their passwords are changed and multifactor authentication is on where it was missing. A sensible last step is a short written sign-off: the technical lead confirms the checks above, and the business owner confirms the service works. That sign-off marks the end of the recovery phase and the start of the report.

### In practice

- Check available restore points for a server in Windows Server Backup:

```powershell
Get-WBBackupSet | Select-Object VersionId, BackupTime
```

This lists the backup sets with the time each was taken. Compare those times to the earliest malicious activity in your timeline and choose one that is earlier.

- Confirm the rebuilt machine is patched and protected before it rejoins the network:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusSignatureLastUpdated
```

`Get-HotFix` shows the most recently installed updates. `Get-MpComputerStatus` shows whether Microsoft Defender Antivirus is running and how fresh its signatures are.

- Run a check for the persistence items from lesson 4 and search for your IOCs before you declare the machine clean.
- Turn up logging for a while and check the logs reach a central place.
- Re-enable accounts only after their passwords are changed and multifactor authentication is on.

### Common mistakes

- Restoring from last night's backup when the attacker had been present for three weeks.
- Reconnecting a server before the original vulnerability is fixed.
- Declaring victory the day service returns and watching nothing afterward.
- Re-enabling accounts with the old, compromised passwords.

### Key ideas

- Recover by business priority, with identity services first.
- Choose a restore point earlier than the first malicious activity, and restore data rather than a tainted system image.
- Verify patching, hardening, absence of persistence and reset credentials before reconnecting.
- Bring systems back in stages with enhanced monitoring, and confirm with the business owner.

### Key terms

- **Recovery**: restoring systems and data to normal operation.
- **Restore point**: the backup date you restore from.
- **Dwell time**: how long an attacker was present before being found.
- **Hardened configuration**: a secured baseline applied to a rebuilt system.
- **Enhanced monitoring**: temporary extra logging and alerting after recovery.

## Lesson 6: Write the incident report

Service is back, and everyone wants to move on. But the work is not finished until it is written down. The incident report is the permanent record. It tells management what happened and what it cost, tells the next responder what worked, and drives the fixes that stop a repeat. If you write it while the details are fresh, it takes an hour or two. If you write it three weeks later from memory, it takes longer and will be wrong. This lesson shows what a good report contains, how to build the timeline from your evidence, and how to run the review that turns an incident into improvements.

### What the report must answer

A good report answers six questions: what happened, when, how far it spread, what it cost, how it was fixed, and what changes next. Notice that those questions suit different readers. An executive wants the first, the third, the fourth and the last. The technical team wants the detail of the second and the fifth. Therefore the report is layered: a short summary at the top for everybody, and the detail below for those who need it. The summary matters most, since many readers stop there, so write it last, once you know the whole story, and test it by asking whether a person with no technical background could repeat it accurately.

### The sections

| Section | What it holds |
| --- | --- |
| Summary | Two or three plain sentences for non-technical readers |
| Timeline | Dated, timed events in UTC from first compromise to return to service |
| Scope and impact | Affected hosts, accounts and data, and the business effect |
| Root cause | How the attacker got in |
| Actions taken | Containment, eradication and recovery steps, and who did them |
| Lessons and recommendations | Each fix with an owner and a date |

The timeline is the backbone, so build it carefully. Use UTC, so entries from different systems sort correctly. Mark which entries you observed directly in a log, and which you inferred. "03:12 first failed logons from 203.0.113.50" is an observation from the event log. "The attacker probably guessed the password" is an inference, and it must be labelled as one.

The scope and impact section deserves care. List the hosts and accounts affected, say which data was involved and whether any left the company, and state the business effect in plain terms such as hours of downtime or number of users affected. If you could not determine something, for example whether data was copied out, say so plainly, and explain what evidence would settle it. An honest "unknown" is more useful than a confident guess, because other people will make decisions from what you write. The root cause section should say how the attacker got in and also why the defences did not stop them, since that second answer is what leads to fixes.

### Facts, assumptions and blame

State facts, label assumptions, and do not assign blame. If the report says that a named administrator caused the incident by choosing a weak password, staff learn to hide problems next time, and then you lose the early warning that made quick detection possible. Ask instead why the system let a weak password exist: there was no password policy for service accounts, and no alert on sign-ins from new addresses. A process gap can be fixed. A person's mistake only repeats.

### The lessons-learned meeting

Hold a short review meeting soon after recovery, while memories are fresh and while people still care. Invite everyone who took part, and ask a few plain questions: what worked, what slowed us down, what did we not have that we needed, and what would we change in the plan, the tools or the logging. Write the answers into the report as recommendations. A recommendation without an owner and a due date is a wish. Assign each to a person and a date, and track them until they are done, because the report only helps if the fixes happen.

### Feeding the next incident

Finally, update the incident response plan itself with what you learned: a contact that was missing, a step that was unclear, a log you wished you had enabled. Store the report and the evidence folder, with its hash list, where the security team can find them later. The next responder who meets a similar alert will start far ahead of where you did at 2:10 a.m. Track the plan changes like any other change, with a date and an owner, so the improvements are actually in place the next time an alert fires. Many teams also keep a short library of past reports, with names and sensitive details removed, to use in training new responders. Reading three real cases teaches more about the lifecycle than any checklist.

### In practice

- Build the timeline from your notes and the exported logs. Pull the key events into one sorted list:

```powershell
Get-WinEvent -Path "E:\IR\HQ-APP01\Security.evtx" |
    Where-Object { $_.Id -in 4624,4720,4732 } |
    Select-Object TimeCreated, Id, Message |
    Sort-Object TimeCreated |
    Export-Csv "E:\IR\HQ-APP01\timeline.csv" -NoTypeInformation
```

This reads the exported Security log, keeps the logon, account creation and group change events, sorts them by time and saves a file you can paste from. Check the time zone of the timestamps against your notes before you rely on them.

- Use a simple report skeleton:

```text
Incident INC-2057: compromised service account on HQ-APP01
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

### Key ideas

- The report answers what happened, when, how far, what it cost, how it was fixed and what changes.
- Layer it: a plain summary on top, a UTC timeline and detail below.
- Separate observed facts from assumptions, and look for process gaps, not culprits.
- Hold a lessons-learned meeting and give every recommendation an owner and a date.
- Update the plan and store the report with the evidence.

### Key terms

- **Incident report**: the written record of an incident and its handling.
- **Timeline**: the ordered list of what happened and when.
- **Root cause analysis**: working out the underlying reason an incident occurred.
- **Lessons learned**: the review that turns an incident into improvements.
- **Recommendation**: a specific fix with an owner and a due date.
