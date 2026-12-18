# Module 59: Security Auditing

The earlier security modules prevent bad things: strong passwords, firewalls, encryption, application control. Prevention is never perfect, so you also need a record of what happened. **Auditing** makes Windows write an entry to the Security log whenever a chosen action succeeds or fails: someone signs in, opens a file, deletes a file, or changes an account. In this module you will turn on the right audit settings, learn the events that matter, audit a sensitive folder, track account changes, and then read the evidence to answer the question every incident starts with: who did what, and when?

## Lesson 1: Advanced audit policy

Windows decides what to record using an **audit policy**. There are two sets of settings. The older **basic audit policy** has nine broad categories. The **Advanced Audit Policy Configuration** splits them into about sixty **subcategories**, so you can record exactly what you need without drowning in noise.

### Key ideas
- Advanced audit policy lives in Group Policy under **Computer Configuration > Policies > Windows Settings > Security Settings > Advanced Audit Policy Configuration > Audit Policies**. The categories include Account Logon, Account Management, Detailed Tracking, DS Access, Logon/Logoff, Object Access, Policy Change, Privilege Use and System.
- Each subcategory can audit **Success**, **Failure**, both, or neither. A success event says an action was allowed. A failure event says it was refused, which often points to someone probing.
- Basic and advanced policies can conflict. To make sure the advanced settings win, enable **Audit: Force audit policy subcategory settings (Windows Vista or later) to override audit policy category settings** under **Security Options**. Modern Windows Server images usually have this on, but check.
- Audit more than you can read and the log fills with noise and rolls over quickly. Audit less and the evidence is not there when you need it. Start from a published baseline, such as the Microsoft security baselines, and adjust.
- The policy applies to a computer, so link the GPO to the OU that holds the servers or workstations you want to audit. Domain controllers need their own settings for account and directory events.

### In practice
- Show the current effective policy on a computer (run PowerShell as administrator):

```powershell
auditpol /get /category:*
```

- Turn on success and failure auditing for the **Logon** subcategory:

```powershell
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
```

- Check one subcategory, then back up the whole policy to a file before experimenting:

```powershell
auditpol /get /subcategory:"File System"
auditpol /backup /file:C:\Temp\audit-backup.csv
```

- On a real network, set these in a GPO and run `gpupdate /force` on the target, so the setting is applied everywhere and survives a reboot. A local `auditpol` change is overwritten the next time Group Policy refreshes.

### Common mistakes
- Setting the policy on the wrong computer. Auditing a file share is configured on the file server, not on the admin's workstation.
- Leaving basic and advanced policy both configured with the override setting off, then wondering why subcategories do not apply.
- Turning on every subcategory "to be safe" and filling the log in hours.
- Auditing only successes. Repeated failures are often the first sign of an attack.

### Key terms
- **Audit policy**: the settings that decide which actions Windows records.
- **Advanced Audit Policy Configuration**: the detailed set of audit subcategories.
- **Subcategory**: one specific audited behaviour, such as Logon or File System.
- **auditpol**: the command-line tool that reads and sets audit policy.

## Lesson 2: Security log events

Audit entries are written to the **Security log**, one of the Windows event logs. Each entry has an **event ID** that says what happened. You do not need to memorise hundreds. A short list covers most investigations.

### Key ideas
- Open the log in **Event Viewer** under **Windows Logs > Security**. Reading it requires administrator rights, because it contains sensitive information.
- Important sign-in events: **4624** (an account logged on), **4625** (an account failed to log on), **4634** (an account logged off), **4672** (special privileges assigned to a new logon, which means an administrator-level sign-in) and **4648** (a logon was attempted using explicit credentials).
- Other useful events: **4688** (a new process was created, only if Audit Process Creation is on), **4719** (the audit policy was changed) and **1102** (the audit log was cleared). Clearing the log is a classic way to hide activity, so treat **1102** as a red flag.
- Every logon event includes a **Logon Type**. Type **2** is interactive at the keyboard, **3** is a network logon such as opening a file share, **4** is batch (scheduled task), **5** is a service, and **10** is Remote Desktop. A burst of type 3 failures from one source is a guessing attack on a share. A type 10 success outside business hours deserves a look.
- Events also include a **Logon ID**. It is a number that identifies one logon session, and it is how you tie later actions back to the sign-in that made them.
- Event **4625** has a **Status** and **Sub Status** code that explain the failure, such as a bad password or an unknown user name.

### In practice
- Show the 10 most recent failed logons with PowerShell:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625 } -MaxEvents 10 |
    Select-Object TimeCreated, Id, Message
```

- Filter by a time window instead of reading the whole log:

```powershell
$since = (Get-Date).AddHours(-12)
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624, 4625; StartTime = $since }
```

- Pull named fields out of an event instead of reading the message text:

```powershell
$e = Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624 } -MaxEvents 1
([xml]$e.ToXml()).Event.EventData.Data | Select-Object Name, '#text'
```

- In Event Viewer, use **Filter Current Log** and type the event IDs, or create a **Custom View** for the IDs you check often.

### Common mistakes
- Reading the Security log on a workstation when the sign-in happened on a domain controller. Domain account sign-ins are recorded on the domain controllers as well as on the computer used.
- Treating one failed logon (4625) as an attack. Users mistype passwords. Look for patterns: many failures, one source, many accounts.
- Ignoring the Logon Type and mixing up an admin at the console with a remote connection.
- Forgetting that an event only exists if the matching subcategory was audited. No event does not mean nothing happened.

### Key terms
- **Security log**: the Windows event log that holds audit entries.
- **Event ID**: the number that identifies the kind of event.
- **Logon Type**: a number that says how an account signed in, such as 2, 3 or 10.
- **Logon ID**: the identifier of one logon session, used to link events together.

## Lesson 3: File access auditing

To find out who touched a file, you need two things: the **Audit File System** subcategory turned on, and an **audit rule** on the folder itself. Turning on only one gives you no events.

### Key ideas
- Audit rules are stored in the **SACL** (system access control list) of a file or folder. The normal permissions list is the **DACL**. The SACL does not allow or deny anything. It only says what to record.
- Set the rule in the folder's properties: **Security > Advanced > Auditing > Add**. Choose a principal, the type (**Success** or **Fail**), the permissions to watch, and where it applies (this folder, subfolders and files).
- Audit only what you need. Using **Everyone** as the principal with **Write** and **Delete** on a sensitive folder captures changes by anyone. Auditing **Read** on a busy share generates huge numbers of events.
- The event you want is **4663** (an attempt was made to access an object). It names the account, the object name, the process used, and the access requested. When a file or folder is deleted, event **4660** (an object was deleted) is also logged.
- Events are written on the computer that holds the file, which is the file server, not the user's PC.
- NTFS auditing works on NTFS volumes only. It records access through the file system, whichever way the user reached the file: a share, Remote Desktop or the console.

### In practice
- Turn on file system auditing for success and failure:

```powershell
auditpol /set /subcategory:"File System" /success:enable /failure:enable
```

- Add an audit rule to a folder with PowerShell, to record any account writing to or deleting inside it:

```powershell
$path = 'D:\Finance\Payroll'
$acl  = Get-Acl -Path $path -Audit
$rule = New-Object System.Security.AccessControl.FileSystemAuditRule(
    'Everyone', 'Write,Delete', 'ContainerInherit,ObjectInherit', 'None', 'Success')
$acl.AddAuditRule($rule)
Set-Acl -Path $path -AclObject $acl
```

- Check that the rule exists (the `-Audit` switch is needed to see the SACL):

```powershell
(Get-Acl -Path $path -Audit).Audit
```

- After a test change, look for 4663 events that mention the folder:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4663 } -MaxEvents 20 |
    Where-Object { $_.Message -like '*Payroll*' } |
    Select-Object TimeCreated, Message
```

### Common mistakes
- Adding the audit rule but forgetting to enable the File System subcategory, or the other way round. Either way, no events appear.
- Setting the rule on the wrong folder, or without inheritance, so files inside it are not covered.
- Auditing **Full Control** or **Read** for everyone on a large share and flooding the log.
- Looking for the events on the client PC instead of the server.

### Key terms
- **SACL**: the list on a file or folder that says what to audit.
- **DACL**: the list that says who may do what.
- **Audit File System**: the subcategory that records file and folder access.
- **Event 4663**: the event for an access attempt on an audited object.

## Lesson 4: Audit account changes

Accounts and groups are what attackers change to keep access: a new user, a reset password, or an extra member in an administrators group. Auditing these changes shows when an account was created, modified or given more power, and by whom.

### Key ideas
- Turn on **Audit User Account Management** and **Audit Security Group Management** under **Account Management** in the advanced audit policy. On a domain, set them in a GPO that applies to the domain controllers, because domain accounts are changed there. Local accounts are recorded on the computer that holds them.
- Common user events: **4720** (a user account was created), **4722** (enabled), **4725** (disabled), **4726** (deleted), **4723** (a user tried to change their own password), **4724** (an administrator tried to reset a password), **4738** (a user account was changed) and **4740** (an account was locked out).
- Common group events: **4728** (a member was added to a security-enabled global group), **4732** (added to a security-enabled local group), **4756** (added to a universal group), and **4729**, **4733** and **4757** for removal. Additions to **Domain Admins**, **Administrators** and similar groups are the most important to watch.
- Each of these events records the **Subject** (who made the change) and the **Target** (the account that was changed). Read both.
- To see which *attributes* changed on an Active Directory object, you also need **Audit Directory Service Changes** under **DS Access**. It writes event **5136**.
- Also audit **Audit Policy Change**, so event **4719** shows if someone weakens the audit settings.

### In practice
- Show recent additions to a group, on a domain controller:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4728, 4732, 4756 } -MaxEvents 20 |
    Select-Object TimeCreated, Id, Message
```

- Find accounts created in the last 7 days:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName = 'Security'; Id = 4720; StartTime = (Get-Date).AddDays(-7)
} | Select-Object TimeCreated, Message
```

- Compare to Active Directory itself, which stores creation time as well:

```powershell
Get-ADUser -Filter * -Properties Created |
    Where-Object { $_.Created -gt (Get-Date).AddDays(-7) } |
    Select-Object SamAccountName, Created
```

- Alert the security team about 4728, 4732 and 4756 events for privileged groups. A change nobody expected is worth a phone call.

### Common mistakes
- Configuring auditing on a member server and expecting domain account changes to appear there.
- Reading only the **Target** account and missing who made the change in the **Subject** fields.
- Forgetting to audit failures, which hides someone trying and failing to add themselves to a group.
- Checking group changes only when something goes wrong, instead of reviewing them on a schedule.

### Key terms
- **Account Management**: the audit category for user, group and computer account changes.
- **Subject**: the account that carried out an action, as shown in an event.
- **Target account**: the account the action was done to.
- **Event 5136**: records a change to an attribute on a directory object.

## Lesson 5: Review audit data

Audit data is only useful when someone reads it. This lesson puts the earlier ones together: find the event, identify the account, link it to the sign-in, and make sure the evidence will still be there tomorrow.

### Key ideas
- **Start from the object or the time.** For a changed file, search 4663 and 4660 events for that path in the time window. For a suspicious account, search by account name.
- **Link the events using the Logon ID.** Event 4663 shows a Subject **Logon ID**. The 4624 event with the same value as its **New Logon > Logon ID** shows how that session signed in: the account, the time, the **Logon Type** and the source IP address or workstation name. That answers "who" and "from where".
- Check what else the same Logon ID or account did around that time. A matching **4672** event means the sign-in had administrator-level privileges.
- **Time zones matter.** Event Viewer shows time in the computer's local time zone, but the events are stored in UTC. Make sure the time zone and clocks are right (Module 37). Wrong clocks make evidence hard to line up.
- **Log size and retention.** The Security log is limited by size, and the default is small (20 MB on current Windows Server). When it is full, the oldest events are overwritten. Increase the size, and forward events to a central collector so they are kept elsewhere (see Module 85, Centralized Logging).
- **Protect the evidence.** Restrict who can clear the log. Watch for event **1102**, and export evidence you rely on, so the original is preserved.
- **Report what the data shows, no more.** An event proves an account did something. It does not prove who was at the keyboard. The account may have been shared or stolen. Say that in the report.

### In practice
- Find who changed files in a folder, from 4663 events:

```powershell
$events = Get-WinEvent -FilterHashtable @{
    LogName = 'Security'; Id = 4663; StartTime = (Get-Date).AddHours(-12)
}
$events | ForEach-Object {
    $d = @{}
    ([xml]$_.ToXml()).Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
    if ($d.ObjectName -like '*Payroll*') {
        [pscustomobject]@{
            Time    = $_.TimeCreated
            User    = $d.SubjectUserName
            File    = $d.ObjectName
            LogonId = $d.SubjectLogonId
        }
    }
}
```

- Take a `LogonId` from the result, then find the matching sign-in:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624 } |
    Where-Object { $_.Message -like '*0x3E7A1*' } |
    Select-Object TimeCreated, Message
```

(Replace `0x3E7A1` with the Logon ID from your own result.)

- Check and enlarge the Security log, then save a copy as evidence:

```powershell
wevtutil gl Security
wevtutil sl Security /ms:536870912
wevtutil epl Security C:\Evidence\security-export.evtx
```

The `/ms` value is in bytes, so `536870912` is 512 MB.

- Write a short finding: what changed, which account, from which computer, at what time, which events prove it, and what you could not prove.

### Common mistakes
- Stopping at the first event without linking it to a sign-in, so you know the account but not where it came from.
- Assuming the account name proves the person. Shared passwords, stolen credentials and sessions left open all break that link.
- Finding that the log has rolled over past the incident, because no one set the size or forwarded events.
- Changing or clearing the log while investigating, and so destroying the evidence.

### Key terms
- **Logon ID**: the value that ties an action to the logon session that performed it.
- **Correlation**: matching related events from different logs or event IDs to build the story.
- **Log retention**: how long events are kept before being overwritten.
- **Evidence**: data kept, unchanged, in support of a finding.

## Lesson 6: The event IDs every admin should know

The Security log holds hundreds of event IDs, but a small set answers most day-to-day questions. This lesson is a reference you can come back to: what each event means, which log it is in, and which audit subcategory must be enabled for it to exist.

### Key ideas
- **An event ID only appears if its audit subcategory is on.** Most of the events below need **Success**, **Failure** or both turned on in Advanced Audit Policy (Lesson 1). If an event is missing, check the policy before you assume nothing happened.
- **Sign-in events.** **4624** is a successful logon and **4625** is a failed one. Both record a **Logon Type** (for example 2 interactive, 3 network, 10 remote interactive). **4634** and **4647** are logoff events. **4648** means someone signed in with explicitly supplied credentials. **4672** means a sign-in was given sensitive privileges, which marks an administrator-level session.
- **Account and group changes.** **4720** account created, **4722** enabled, **4725** disabled, **4726** deleted, **4723** and **4724** password change and password reset attempts, **4740** account locked out. **4728**, **4732** and **4756** mean a member was added to a security-enabled global, local or universal group. Watch these for privileged groups such as Domain Admins.
- **Kerberos and NTLM on domain controllers.** **4768** is a Kerberos ticket-granting ticket request, **4769** is a service ticket request, **4771** is a failed Kerberos pre-authentication, and **4776** is an NTLM credential validation.
- **Changes to the system.** **4688** is a new process (it shows the command line only if you also enable "Include command line in process creation events"). **4697** and **7045** record a service being installed (7045 is in the **System** log). **4698** is a scheduled task created. **4719** means the audit policy itself was changed.
- **Directory changes.** **5136** is a directory service object being modified, and needs "Audit Directory Service Changes" and a SACL on the object.
- **Evidence tampering.** **1102** in the Security log and **104** in the System log mean a log was cleared. These deserve an alert every time.
- **Context beats a single ID.** One 4625 is a typo. Fifty 4625s from one address in a minute is a guessing attempt. Always read the event together with the ones around it.

### In practice
- Count the main sign-in outcomes in the last day on a server:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624, 4625; StartTime = (Get-Date).AddDays(-1) } |
    Group-Object Id | Select-Object Name, Count
```

- List recent changes to privileged group membership (run on a domain controller):

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4728, 4732, 4756; StartTime = (Get-Date).AddDays(-7) } |
    Select-Object TimeCreated, Id, Message | Format-List
```

- Check whether anyone has cleared the logs:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 1102 } -MaxEvents 5 -ErrorAction SilentlyContinue
Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 104 } -MaxEvents 5 -ErrorAction SilentlyContinue
```

- Turn on command-line logging for event 4688 and confirm the audit subcategory:

```cmd
auditpol /set /subcategory:"Process Creation" /success:enable
reg add HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Audit /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
auditpol /get /subcategory:"Process Creation"
```

In a real domain, set these through Group Policy rather than on one machine at a time.

- Build a short cheat sheet for your team: event ID, meaning, log, the audit subcategory that creates it, and what you do when you see it.

### Common mistakes
- Searching for an event ID that was never enabled and concluding the activity did not happen.
- Treating one event as proof. A 4624 on its own says an account signed in, not that anything was wrong.
- Reading only the member server's log for a domain account. Domain sign-ins and Kerberos events (4768, 4769) are logged on the **domain controllers**.
- Alerting on every 4625. Failed sign-ins are normal background noise, so alert on patterns such as many failures followed by a success.
- Forgetting that 4688 has no command line unless that setting is enabled.

### Key terms
- **Event ID**: the number that identifies a type of event within a log.
- **Logon Type**: the field in 4624 and 4625 that says how the sign-in happened, such as interactive, network or remote desktop.
- **Audit subcategory**: a single setting in Advanced Audit Policy that controls whether a group of events is written.
- **Privileged group**: a group such as Domain Admins whose members can change almost anything, so changes to it are always worth reviewing.
