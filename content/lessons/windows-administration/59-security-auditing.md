# Module 59: Security Auditing

The earlier security modules prevent bad things: strong passwords, firewalls, encryption, application control. Prevention is never perfect, so you also need a record of what happened. **Auditing** makes Windows write an entry to the Security log whenever a chosen action succeeds or fails: someone signs in, opens a file, deletes a file, or changes an account. In this module you will turn on the right audit settings, learn the events that matter, audit a sensitive folder, track account changes, and then read the evidence to answer the question every incident starts with: who did what, and when?

## Lesson 1: Advanced audit policy

Imagine the finance manager tells you that the payroll spreadsheet changed overnight and nobody admits to touching it. Windows can only answer "who?" if, before the change happened, someone told it to keep a record. By default it records very little. An **audit policy** is the set of instructions that says which kinds of action Windows should write down. By the end of this lesson you will know where those settings live, how to read and change them, and how to choose settings that keep the evidence you need without burying it in noise.

### What an audit policy decides

Every action on a Windows computer passes through the operating system: a sign-in, a file being opened, a user account being created, a service starting. For each kind of action, the audit policy holds a switch with two positions that can be turned on independently. **Success** means "write an entry when the action is allowed and happens". **Failure** means "write an entry when the action is refused". Both, one or neither can be on.

The two positions tell different stories. A success entry says that an account really did the thing. A failure entry says that someone tried and was stopped, which on a server nobody should be touching is often the first sign of probing. A policy that records only successes will miss every blocked attempt, so most settings you choose will have both switched on.

The entries are written to the **Security log**, which is one of the Windows event logs. The next lesson explains how to read it. This lesson is about the switches themselves.

### Basic policy and advanced policy

Windows has two generations of these settings. The older **basic audit policy** has nine broad categories, such as "Audit logon events" and "Audit object access". Each category is one switch, so turning on "Audit account management" records every kind of account change at once, whether you care about it or not.

The newer **Advanced Audit Policy Configuration** splits those nine areas into about sixty **subcategories**. Under the category Logon/Logoff, for example, you will find the separate subcategories Logon, Logoff, Account Lockout, and several more. This precision matters in practice. If you want to know who opened files in one folder you can turn on the File System subcategory and leave the rest of Object Access off, rather than recording registry reads, kernel objects and everything else the basic category would bring with it.

Both sets of settings can exist on the same computer, and they can disagree. To make sure the detailed settings win, enable the security option **Audit: Force audit policy subcategory settings (Windows Vista or later) to override audit policy category settings**. Modern Windows Server images usually have it on, but a lesson you only half-apply is the usual reason an audit "does not work", so check it.

### Where the settings live

On one computer you can set the advanced policy with a tool called **auditpol**, which we will meet below. On a real network you set it with **Group Policy**, the Windows feature that pushes settings from a central server to many computers. The path inside a Group Policy Object (GPO) is **Computer Configuration > Policies > Windows Settings > Security Settings > Advanced Audit Policy Configuration > Audit Policies**. The categories you will see there are Account Logon, Account Management, Detailed Tracking, DS Access, Logon/Logoff, Object Access, Policy Change, Privilege Use and System.

The policy applies to a computer, not to a user, so link the GPO to the OU that holds the computers you want to audit. A file server records who touched its files, so the audit settings for file access belong on the file server. Domain controllers need their own settings for account and directory events because the directory lives on them. A local change made with `auditpol` is useful for a test, but the next Group Policy refresh overwrites it with whatever the GPO says, so anything meant to last belongs in a GPO.

### Choosing what to audit

It is tempting to turn everything on "to be safe". The result is a log that fills in hours. The Security log has a fixed size, and when it is full Windows overwrites the oldest entries, so a log full of noise throws away exactly the history you wanted. Auditing too little has the opposite flaw: when the incident happens, the evidence was never written.

A practical route is to start from a published baseline. Microsoft publishes security baselines for Windows Server, and their audit settings cover the subcategories that most investigations need, such as Logon, Account Management and Audit Policy Change. Start there, then add specific extras for your own sensitive assets, such as File System on the payroll folder in Lesson 3. Review how fast the log grows after each change and adjust.

### In practice

You are asked to confirm what a new file server audits. Open PowerShell as administrator and display the effective policy:

```powershell
auditpol /get /category:*
```

The output lists each subcategory with its current setting, for example `Logon    Success and Failure` or `File System    No Auditing`. Read down the list and note the gaps.

Turn on success and failure auditing for the Logon subcategory:

```powershell
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
```

Check a single subcategory, then back up the whole policy to a file before you experiment, so you can put it back:

```powershell
auditpol /get /subcategory:"File System"
auditpol /backup /file:C:\Temp\audit-backup.csv
```

Restore it later with `auditpol /restore /file:C:\Temp\audit-backup.csv`. On a real network, make the lasting change in a GPO and run `gpupdate /force` on the target computer so the new setting applies straight away.

### Common mistakes

- Setting the policy on the wrong computer. Auditing a file share is configured on the file server, not on the admin's workstation.
- Leaving basic and advanced policy both configured with the override setting off, then wondering why subcategories do not apply.
- Turning on every subcategory "to be safe" and filling the log in hours.
- Auditing only successes. Repeated failures are often the first sign of an attack.

### Key ideas

- Audit policy tells Windows which actions to record, as Success, Failure, both or neither.
- Advanced Audit Policy has about sixty subcategories, so you can record precisely what you need.
- Set it in Group Policy for lasting effect, on the computer that holds the thing you want to watch.
- Too much auditing loses old evidence to log rollover, and too little leaves no evidence at all.

### Key terms

- **Audit policy**: the settings that decide which actions Windows records.
- **Advanced Audit Policy Configuration**: the detailed set of audit subcategories.
- **Subcategory**: one specific audited behaviour, such as Logon or File System.
- **auditpol**: the command-line tool that reads and sets audit policy.

## Lesson 2: Security log events

Once auditing is on, Windows starts writing entries, and a busy server can produce thousands an hour. Nobody reads them top to bottom. You search for the few entries that answer your question, and that is only possible because every entry carries a number that says what kind of event it is. This lesson teaches you where the Security log is, how an event is laid out, and the sign-in events you will use most.

### Where the entries go and how they are shaped

The **Security log** is one of the Windows event logs, the files where Windows and its programs record what happens. Open it in **Event Viewer** under **Windows Logs > Security**. You need administrator rights to read it, because it contains account names, addresses and other sensitive details.

Every entry has the same parts. The **event ID** is a number that names the kind of event, so 4624 always means "an account was successfully logged on" no matter which computer wrote it. The entry also records the time, the computer, and a set of named fields that depend on the event. For a sign-in event these include the account name, the machine the user signed in from and how they signed in. You do not need to memorise hundreds of IDs. A short list, which you will meet across this module, covers most investigations.

### The sign-in events

Sign-ins are the entries you will look at most. **4624** means an account logged on successfully. **4625** means a logon failed. **4634** and **4647** mean a session was logged off. **4648** means someone signed in using explicit credentials, for example by typing a different user's name and password into a "run as" prompt. **4672** means the new session was given special privileges, which marks an administrator-level sign-in.

One field in 4624 and 4625 deserves special attention: the **Logon Type**. It records how the person signed in. Type **2** is interactive, at the keyboard. Type **3** is a network logon, such as opening a file on a share. Type **4** is batch, which is how scheduled tasks sign in. Type **5** is a service. Type **10** is a Remote Desktop session. The same account name means very different things depending on the type. An administrator at the console is type 2. A burst of type 3 failures from one source address is someone guessing passwords against a share. A type 10 success at 3 a.m. from an unfamiliar address deserves a phone call.

### Reading one failed sign-in

Take a worked example. A failed logon event on a file server named FS01 contains an account name of `jsmith`, a logon type of 3, and a source network address of 10.0.4.57. Event 4625 also has a **Status** and a **Sub Status** code that explain why: one code means the user name does not exist, another means the password was wrong. Together these tell you that someone on the machine at 10.0.4.57 tried to open a share as `jsmith` and gave the wrong password.

Whether that matters depends on the context. A single event like this is almost always a typing mistake. Fifty of them in one minute from the same address, each using a different account name, is a guessing attack. The skill in reading the log is therefore not recognising one event but recognising the pattern formed by several.

### The Logon ID: tying actions to a sign-in

Each successful sign-in creates a **logon session**, and Windows gives the session a number called the **Logon ID**. Later events in the log, for example a file being opened, record the Logon ID of the session that did it. That number is how you work backwards from "someone deleted a file" to "this sign-in, from this address, at this time". Lesson 5 uses it for a complete investigation.

Logon IDs are only unique on one computer and only until it restarts, so always read them together with the computer name and the time. They look like `0x3E7A1`, a number written in hexadecimal, and you can paste that text straight into a search.

### What the log cannot tell you

An event exists only if the matching audit subcategory was turned on beforehand. If you search for an event and find nothing, "nothing happened" is only one of several possible reasons. Perhaps the subcategory was off, or the event happened on a different computer. Domain sign-ins are recorded on the domain controllers as well as on the computer the person used, so you may need to look in both places.

A related trap is time. If the log has rolled over, the oldest entries are gone, and the first thing to check when the evidence you expect is missing is the date of the oldest event in the log. If the log starts after the time you are interested in, the answer is no longer there, however well auditing was set up.

### In practice

Show the 10 most recent failed logons on a server with PowerShell. The `-FilterHashtable` parameter asks Windows to do the filtering, which is much faster than reading the whole log and filtering afterwards:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625 } -MaxEvents 10 |
    Select-Object TimeCreated, Id, Message
```

Filter by a time window instead of reading the whole log:

```powershell
$since = (Get-Date).AddHours(-12)
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624, 4625; StartTime = $since }
```

The `Message` text is awkward to search. Pull the named fields out of an event as data instead:

```powershell
$e = Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624 } -MaxEvents 1
([xml]$e.ToXml()).Event.EventData.Data | Select-Object Name, '#text'
```

This prints one row per field, such as `TargetUserName` and `LogonType`. In Event Viewer, use **Filter Current Log** and type the event IDs, or create a **Custom View** for the IDs you check often.

### Common mistakes

- Reading the Security log on a workstation when the sign-in happened on a domain controller. Domain account sign-ins are recorded on the domain controllers as well as on the computer used.
- Treating one failed logon (4625) as an attack. Users mistype passwords. Look for patterns: many failures, one source, many accounts.
- Ignoring the Logon Type and mixing up an admin at the console with a remote connection.
- Forgetting that an event only exists if the matching subcategory was audited. No event does not mean nothing happened.

### Key ideas

- The Security log holds audit entries, and each has an event ID that names what happened.
- 4624 and 4625 are successful and failed logons, and 4672 marks an administrator-level sign-in.
- The Logon Type says how someone signed in: 2 at the keyboard, 3 over the network, 10 by Remote Desktop.
- The Logon ID links later actions to the sign-in that made them.

### Key terms

- **Security log**: the Windows event log that holds audit entries.
- **Event ID**: the number that identifies the kind of event.
- **Logon Type**: a number that says how an account signed in, such as 2, 3 or 10.
- **Logon ID**: the identifier of one logon session, used to link events together.

## Lesson 3: File access auditing

Back to the payroll spreadsheet. To find out who changed a file you need audit settings at two levels. The computer must be told to record file access, and the folder must be told which accesses are worth recording. Turn on only one of them and you get no events at all, which is the most common reason file auditing "does not work". This lesson explains both levels, how to set them, and how to read the resulting events.

### Why two settings are needed

A file server handles thousands of file operations a minute. Recording all of them would be useless, so Windows records only the ones that match a rule attached to the specific file or folder. Each file and folder on an NTFS volume carries two lists. The **DACL** (discretionary access control list) is the ordinary permissions list that says who may do what. The **SACL** (system access control list) is the audit list. It does not allow or deny anything. It only says "write an entry when this account does this thing".

For a SACL rule to produce an event, the computer must also have the **Audit File System** subcategory turned on (Lesson 1). Think of the subcategory as the main switch and the SACL as the list of individual lights it powers. Rules without the main switch do nothing, and the main switch without any rules has nothing to record.

### Building an audit rule

You build the rule in the folder's properties, under **Security > Advanced > Auditing > Add**. You choose three things. The **principal** is who to watch, for example the group Everyone. The **type** is Success, Fail, or All. The **permissions** are the actions to watch, such as Write and Delete. You also choose where the rule applies: this folder only, or this folder with its subfolders and files. For a payroll folder you want the second, otherwise files created inside it later are not covered.

The art is in keeping the rule narrow. Auditing Write and Delete on a sensitive folder for everyone captures every change and stays quiet otherwise. Auditing Read on a busy share, or Full Control for everyone, produces huge numbers of events, because even listing a folder counts, and the log rolls over before anyone looks at it.

A good habit is to write down, for every audit rule you add, the question it answers, such as "who deletes files from Payroll?". If you cannot state the question, the rule probably generates noise rather than evidence. Review the rules every few months and remove the ones nobody reads.

### Reading the events

When someone modifies a file that matches a rule, Windows writes event **4663**, "an attempt was made to access an object". It names the account that did it (the Subject), the **Logon ID** of their session, the full path of the file under Object Name, the program used under Process Name, and the access that was used. If the file was deleted, event **4660**, "an object was deleted", is also written. One detail from Microsoft's documentation corrects a common assumption: 4663 means access was actually used, so it is a success event only. Event **4656**, "a handle to an object was requested", is the one that records a refused attempt, and it only appears when the rule's type includes Fail.

The events appear on the computer that holds the file, which is the file server, not the user's PC. NTFS auditing happens inside the file system, so the user is recorded however they reached the file: through a share, over Remote Desktop, or at the console.

### Worked example

Suppose `D:\Finance\Payroll` on server FS01 has a rule watching Write and Delete for Everyone. At 22:14, event 4663 appears with Subject `CONTOSO\jsmith`, Object Name `D:\Finance\Payroll\march.xlsx`, Process Name `excel.exe`, and a Logon ID of `0x3E7A1`. That tells you which account changed the file, which file, with what program. It does not yet tell you from where `jsmith` signed in. That needs the 4624 event with the same Logon ID, which Lesson 5 covers.

It also tells you what to check next. Was `jsmith` allowed to change that file in the first place, or did a permissions mistake let it happen? The DACL answers that, and the audit trail and the permissions together tell you whether the problem is a person or a configuration. Fixing only one of them leaves the other open.

### In practice

Turn on file system auditing for success and failure on the file server:

```powershell
auditpol /set /subcategory:"File System" /success:enable /failure:enable
```

Add an audit rule to the folder with PowerShell, to record any account writing to or deleting inside it. The `-Audit` switch is what makes `Get-Acl` include the SACL:

```powershell
$path = 'D:\Finance\Payroll'
$acl  = Get-Acl -Path $path -Audit
$rule = New-Object System.Security.AccessControl.FileSystemAuditRule(
    'Everyone', 'Write,Delete', 'ContainerInherit,ObjectInherit', 'None', 'Success')
$acl.AddAuditRule($rule)
Set-Acl -Path $path -AclObject $acl
```

Check that the rule exists:

```powershell
(Get-Acl -Path $path -Audit).Audit
```

After a test change, look for 4663 events that mention the folder:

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
- Expecting 4663 to show refused attempts. Those are event 4656, and only if the rule audits failures.

### Key ideas

- File auditing needs the File System subcategory on and a SACL rule on the folder.
- The SACL says what to record. The DACL says who is allowed.
- Event 4663 shows who used which access to which file, and event 4660 shows a deletion.
- The events are written on the server that holds the file.

### Key terms

- **SACL**: the list on a file or folder that says what to audit.
- **DACL**: the list that says who may do what.
- **Audit File System**: the subcategory that records file and folder access.
- **Event 4663**: the event for a successful use of access on an audited object.

## Lesson 4: Audit account changes

Attackers who get in once want to be able to get in again. The easiest way is to change the accounts: create a new user, reset a password, or add an existing account to the Administrators group. Each of those is an ordinary administrative action, so only the audit log can tell a legitimate change from a malicious one. This lesson shows how to audit account and group changes, and how to read who changed what.

### Which settings record account changes

Account changes belong to the **Account Management** category of the advanced audit policy. Two subcategories do most of the work. **Audit User Account Management** records the life of user accounts, and **Audit Security Group Management** records changes to security groups. Turn on Success for both, and Failure too if you want to see people trying and failing.

Where you set them depends on where the accounts live. Domain accounts are stored on the domain controllers, so the policy must apply to them, usually through a GPO linked to the Domain Controllers OU. Local accounts, the ones stored only on one computer, are recorded on that computer.

Think about what each choice buys you. Auditing success shows you the changes that took effect, which is what you need to reconstruct what an intruder built. Auditing failure shows attempts that were refused, such as an ordinary user trying to add themselves to Domain Admins and being denied. Those are rare in a healthy network, so a single one is worth reading. The most common mistake is to audit a member server and then expect to see domain account changes there.

### The events to know

Each action has its own ID. For user accounts: **4720** an account was created, **4722** enabled, **4725** disabled, **4726** deleted, **4723** a user tried to change their own password, **4724** an administrator tried to reset someone's password, **4738** an account was changed, and **4740** an account was locked out. For groups: **4728** a member was added to a security-enabled global group, **4732** to a local group, **4756** to a universal group, and **4729**, **4733** and **4757** for the removals.

Not all of these matter equally. The ones that deserve the most attention are additions to powerful groups such as **Domain Admins** and **Administrators**, because those grant the most control. A new account created at midnight and added to Domain Admins ten minutes later is one of the clearest warning patterns you can see.

Not every change is an attack, and the log cannot tell intent. Most 4720 events are the help desk onboarding a new colleague. Your job is to compare the log with the changes that were requested. If every account creation matches a ticket, the log is quiet. If one has no ticket, you have found something to ask about. This is why account auditing works best when the audit events and the change records are compared on a schedule rather than only after a problem.

### Subject and Target

Every one of these events records two accounts, and mixing them up is the classic reading error. The **Subject** is the account that carried out the change. The **Target** is the account the change was done to. In an event 4728 where the Subject is `CONTOSO\helpdesk1` and the Target is `CONTOSO\jsmith`, the help desk user added jsmith to a group. Reading only the Target tells you who gained power. Reading the Subject tells you who gave it, which is usually what the investigation needs.

### Seeing which attribute changed

Event 4738 says a user account was changed, but it summarises. To see exactly which attribute changed on a directory object, for example a changed `member` list or a modified description, turn on **Audit Directory Service Changes** under the DS Access category. It writes event **5136**, which shows the attribute, the old and new values, and the account that did it. It also needs an audit rule on the object, because it works like file auditing: the subcategory plus a SACL.

A worked example: someone adds a user to the group HR-Payroll. Event 4728 records the addition. If you want to know who removed a different user from a group last month, you need 4729 from that month, which depends on how long the log is kept. Directory-level auditing on sensitive objects, such as the Domain Admins group itself, gives you a second, more detailed record of the same change.

Finally, audit **Audit Policy Change**. If an attacker wants to hide their work, turning off auditing is a logical step, and event **4719** is how you find out that the policy itself was altered. Microsoft documents that 4719 is always logged, whatever the Audit Policy Change setting says, so you can rely on it being there.

### In practice

Show recent additions to a group on a domain controller:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4728, 4732, 4756 } -MaxEvents 20 |
    Select-Object TimeCreated, Id, Message
```

Find accounts created in the last 7 days:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName = 'Security'; Id = 4720; StartTime = (Get-Date).AddDays(-7)
} | Select-Object TimeCreated, Message
```

Cross-check against Active Directory itself, which stores the creation time on every account. If an account appears here with no matching 4720 event, the log was cleared or auditing was off at the time:

```powershell
Get-ADUser -Filter * -Properties Created |
    Where-Object { $_.Created -gt (Get-Date).AddDays(-7) } |
    Select-Object SamAccountName, Created
```

For privileged groups, set up an alert on 4728, 4732 and 4756 so the security team hears about a change as it happens. A change nobody expected is worth a phone call.

### Common mistakes

- Configuring auditing on a member server and expecting domain account changes to appear there.
- Reading only the **Target** account and missing who made the change in the **Subject** fields.
- Forgetting to audit failures, which hides someone trying and failing to add themselves to a group.
- Checking group changes only when something goes wrong, instead of reviewing them on a schedule.

### Key ideas

- Account Management auditing records user and group changes, and must be set where the accounts live.
- 4720 is a new account, 4724 a password reset, and 4728, 4732 and 4756 are group additions.
- Every event names a Subject, who acted, and a Target, who was changed.
- 5136 shows attribute-level changes, and 4719 shows tampering with the audit policy.

### Key terms

- **Account Management**: the audit category for user, group and computer account changes.
- **Subject**: the account that carried out an action, as shown in an event.
- **Target account**: the account the action was done to.
- **Event 5136**: records a change to an attribute on a directory object.

## Lesson 5: Review audit data

Audit data is only useful when someone reads it and turns it into an answer. Reading it well is a skill of its own: finding the right event, working out who was behind it and where they came from, being honest about what the evidence does and does not prove, and making sure the evidence is still there tomorrow. This lesson walks through a complete investigation using the payroll example.

### Start from what you know

You rarely start with the log. You start with a complaint: the payroll file changed between 18:00 and 23:00. So start there and search narrowly. For a changed file, search events 4663 and 4660 for that path in that time window. For a suspicious account, search by account name instead. Starting from a known object or time keeps the search small. Starting by reading the whole log means you will drown.

Write the question down first, in one line, for example "which account changed march.xlsx between 18:00 and 23:00, and from where?". Every search you run should serve that line. When you notice yourself reading events that do not, stop and narrow the query.

### Link the events with the Logon ID

Say a 4663 event shows that `CONTOSO\jsmith` wrote to `march.xlsx` at 22:14, with Subject Logon ID `0x3E7A1`. That tells you who and what, but not how they got there. Search for the **4624** event whose **New Logon > Logon ID** is the same value. That entry is the sign-in that started the session, and it records the account, the time, the **Logon Type**, and the source IP address or workstation name. Together the two events say: jsmith signed in over the network at 21:58 from 10.0.4.57 and wrote to the file at 22:14. Matching related events like this is called **correlation**, and it is the core technique of every log investigation.

Look around that moment too. If the same Logon ID or account produced a **4672** event, the session had administrator-level privileges. If the same address appears in a run of 4625 failures just before the success, the account may have been guessed.

### Time and clocks

Event Viewer shows times in the computer's local time zone, although the events are stored in UTC. When you correlate events across several machines, mismatched clocks make the story impossible to line up: the file server says 22:14 and the domain controller says 22:09 for the same action. This is why Module 37 covers time synchronisation. Confirm the clocks and the time zone before you trust any ordering of events.

Also decide which time zone your report will use and say so in it. Mixing local time from one server with UTC from another is a quick way to produce a timeline that is an hour wrong and to be told so by a manager reading it later.

### Keeping the evidence

The Security log has a maximum size, and when it is full the oldest entries are overwritten. The default size is modest (check it with `wevtutil gl Security` rather than assuming), so on a busy server it may hold only a few hours of events. Increase the size, and forward events to a central collector so a copy survives elsewhere. Module 85 covers centralised logging.

Protect what you find. Restrict who may clear the log, watch for event **1102**, which records a cleared Security log, and export the events you rely on so you work from a copy and the original stays untouched.

If the incident may lead to a disciplinary or legal process, record when you exported the file and where it is kept. This is called keeping a chain of custody, and the simple version is a note saying who copied what, when, and who has access to it. Clearing or changing logs during an investigation destroys the evidence you are trying to use.

### Say what the data shows, no more

An event proves that an account did something. It does not prove who was sitting at the keyboard. The password may be shared, stolen, or the session may have been left unlocked. A good finding states the fact and the limit: "The account jsmith wrote to the file at 22:14 from 10.0.4.57. These events do not show who was using the account." Overstating the evidence is the quickest way to lose trust in it.

The opposite error also happens. If three independent events all agree, such as the file event, the sign-in from the matching address and a badge record for that person, you may say the conclusion is strongly supported. Describe how sure you are and why, and let the reader decide how to act.

### In practice

Find who changed files in the Payroll folder, using the 4663 events from the last 12 hours. The loop turns each event's XML into a small set of named fields, because the message text is hard to filter:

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

Take a `LogonId` from the result, then find the matching sign-in:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624 } |
    Where-Object { $_.Message -like '*0x3E7A1*' } |
    Select-Object TimeCreated, Message
```

Replace `0x3E7A1` with the Logon ID from your own result. Then check the log's size, enlarge it, and save a copy as evidence with `wevtutil`, the command-line tool for event logs:

```powershell
wevtutil gl Security
wevtutil sl Security /ms:536870912
wevtutil epl Security C:\Evidence\security-export.evtx
```

`gl` shows the log's configuration, `sl` sets it (the `/ms` value is the maximum size in bytes, so `536870912` is 512 MB), and `epl` exports the log to a file. Finally write a short finding: what changed, which account, from which computer, at what time, which events prove it, and what you could not prove.

### Common mistakes

- Stopping at the first event without linking it to a sign-in, so you know the account but not where it came from.
- Assuming the account name proves the person. Shared passwords, stolen credentials and sessions left open all break that link.
- Finding that the log has rolled over past the incident, because no one set the size or forwarded events.
- Changing or clearing the log while investigating, and so destroying the evidence.

### Key ideas

- Start from the changed object or the time window and search narrowly.
- Link a file event to its sign-in through the Logon ID to learn who and from where.
- Clocks and time zones must agree before events from several machines can be ordered.
- Size the log, forward it, export a copy, and state only what the events prove.

### Key terms

- **Logon ID**: the value that ties an action to the logon session that performed it.
- **Correlation**: matching related events from different logs or event IDs to build the story.
- **Log retention**: how long events are kept before being overwritten.
- **Evidence**: data kept, unchanged, in support of a finding.

## Lesson 6: The event IDs every admin should know

The earlier lessons introduced event IDs one at a time, as the investigation needed them. This lesson gathers them into a reference and adds the ones for domain controllers, new processes and tampering. It also shows how to read the events as a group, because no single event proves much on its own. Treat it as a map of the Security log you can return to.

### How the IDs are grouped

The IDs fall into families that match the questions you ask. Who signed in? Who changed an account? What ran on the system? Did anyone interfere with the evidence? Knowing the family lets you jump straight to the right IDs during an incident rather than searching the whole list.

Remember the rule from Lesson 2: an event ID only appears if its audit subcategory is on. Most of the events below need Success, Failure or both enabled in Advanced Audit Policy. If an expected event is missing, check the policy before you conclude that nothing happened.

### Sign-ins and accounts

**4624** is a successful logon and **4625** a failed one, each with its Logon Type. **4634** and **4647** are logoffs. **4648** means explicit credentials were used, and **4672** means a sign-in received sensitive privileges. For accounts, **4720** created, **4722** enabled, **4725** disabled, **4726** deleted, **4723** and **4724** password change and reset attempts, and **4740** lockout. Group additions are **4728**, **4732** and **4756** for global, local and universal groups.

Together these answer most questions about who has access. If an account appears in 4720 and then in 4728 for a privileged group within minutes, and no ticket explains it, that sequence is more informative than either event alone. Keep in mind that 4723 and 4724 record attempts, so a matching success or failure detail inside the event tells you whether it worked.

### Kerberos and NTLM on domain controllers

On a domain, sign-ins use a protocol called **Kerberos**, in which the domain controller hands out tickets that prove who you are, or the older **NTLM** challenge-and-response protocol. Domain controllers log these steps. **4768** is a request for a ticket-granting ticket, which is the ticket you get when you first sign in. **4769** is a request for a service ticket, the ticket for using one service such as a file share. **4771** is a failed Kerberos pre-authentication, which usually means a bad password. **4776** is an NTLM credential check. These events are written on the domain controllers, not on the member server, so a domain sign-in investigation needs the domain controllers' logs.

### Changes to the system

**4688** records a new process starting. By default it does not show the command line, which is where the useful detail is, so you also enable the setting "Include command line in process creation events". **4697** records a service being installed (it needs the Audit Security System Extension subcategory), and **7045** is the equivalent in the System log. **4698** records a scheduled task being created, a favourite way for an intruder to make sure their program runs again after a reboot. **4719** says the audit policy itself was changed. **5136** records a directory object being modified, and needs the Directory Service Changes subcategory and a SACL on the object.

### Evidence tampering

**1102** in the Security log and **104** in the System log both mean a log was cleared. Legitimate clearing happens, but rarely, so alert on every instance and check that someone can say why.

Clearing a log is one of the oldest ways to hide activity, and it leaves its own trace. Windows writes 1102 as the first event in the newly emptied log, naming the account that did it. This is why centrally forwarded copies matter: the intruder can empty the local log, but not the copy already sent elsewhere. If you see 1102, treat the earlier history on that machine as unreliable and look for the same period on your central log collector.

### Reading events as a group

One event is a clue and a pattern is evidence. One 4625 is a typo, but fifty 4625s from one address in a minute is a guessing attempt. A 4624 on its own says an account signed in, but a 4624 followed by 4672, then 4720 and 4728, is an administrator-level sign-in that created an account and added it to a group. Always read an event together with those around it, and ask what normal looks like on that server first.

### In practice

Count the main sign-in outcomes in the last day on a server:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624, 4625; StartTime = (Get-Date).AddDays(-1) } |
    Group-Object Id | Select-Object Name, Count
```

List recent changes to privileged group membership. Run this on a domain controller:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4728, 4732, 4756; StartTime = (Get-Date).AddDays(-7) } |
    Select-Object TimeCreated, Id, Message | Format-List
```

Check whether anyone has cleared the logs. `-ErrorAction SilentlyContinue` hides the "no events found" error when the answer is the good one:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 1102 } -MaxEvents 5 -ErrorAction SilentlyContinue
Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 104 } -MaxEvents 5 -ErrorAction SilentlyContinue
```

Turn on command-line logging for event 4688 and confirm the audit subcategory:

```cmd
auditpol /set /subcategory:"Process Creation" /success:enable
reg add HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Audit /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
auditpol /get /subcategory:"Process Creation"
```

In a real domain, set these through Group Policy rather than on one machine at a time. Then build a short cheat sheet for your team: event ID, meaning, log, the audit subcategory that creates it, and what you do when you see it.

### Common mistakes

- Searching for an event ID that was never enabled and concluding the activity did not happen.
- Treating one event as proof. A 4624 on its own says an account signed in, not that anything was wrong.
- Reading only the member server's log for a domain account. Domain sign-ins and Kerberos events (4768, 4769) are logged on the **domain controllers**.
- Alerting on every 4625. Failed sign-ins are normal background noise, so alert on patterns such as many failures followed by a success.
- Forgetting that 4688 has no command line unless that setting is enabled.

### Key ideas

- IDs group into sign-ins, accounts, domain controller authentication, system changes and tampering.
- An ID is only written if its audit subcategory is on, so check the policy first.
- Kerberos and NTLM events are on the domain controllers.
- Read events as patterns, and alert on every cleared log (1102 and 104).

### Key terms

- **Event ID**: the number that identifies a type of event within a log.
- **Logon Type**: the field in 4624 and 4625 that says how the sign-in happened, such as interactive, network or remote desktop.
- **Audit subcategory**: a single setting in Advanced Audit Policy that controls whether a group of events is written.
- **Privileged group**: a group such as Domain Admins whose members can change almost anything, so changes to it are always worth reviewing.
