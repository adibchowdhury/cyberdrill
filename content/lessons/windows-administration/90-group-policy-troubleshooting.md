# Module 90: Group Policy Troubleshooting

Group Policy is powerful because it is indirect: you set a policy in one place and it reaches thousands of machines. That also makes it hard to debug. When a setting does not arrive, the cause could be a link, a filter, a conflict, a slow network, a replication delay or a client that never asked. This module teaches you to see what a computer actually applied with `gpresult` and Resultant Set of Policy, to resolve conflicts between policies, to read the Group Policy event logs, to find the causes of slow processing, and to fix a problem and prove it is fixed. One problem runs through all five lessons. Contoso has a Group Policy Object (GPO) named "Workstation Security" that locks the screen after ten minutes of inactivity. It works on most PCs, but the screen on `PC-BR-04` at the branch office never locks.

## Lesson 1: GPResult and RSOP

When a policy does not work on one PC, the natural reaction is to open the GPO and stare at it. That is the wrong place to start, because the GPO shows what you intended, not what the computer did. A Group Policy Object is a bundle of settings stored in Active Directory and on the domain controllers. It is **linked** to a container such as a site, the domain or an organizational unit (OU), and a computer or user receives it only if it is inside that container and passes the filters. The client does the work: it asks a domain controller which GPOs apply, downloads them and applies the settings. So the evidence you need is on the client. This lesson teaches you to ask the client what it applied and why, and to read the answer.

### The question to ask the client

The combined effect of every policy that applied to a user and a computer is called the **Resultant Set of Policy**, or **RSOP**. The tool that reports it is `gpresult`, which is built into Windows. It answers three questions at once: which GPOs were applied, which were found but not applied, and, for each setting, which GPO supplied the winning value.

Policy has two halves, and the report keeps them apart. **Computer Configuration** settings apply to the machine when it starts, and they do not care who signs in. **User Configuration** settings apply to the person when they sign in, wherever they sign in. Our screen-lock policy sits in the computer half. If you read only the user half of a report, you will see nothing wrong and learn nothing, which is the most common reading mistake. `gpresult /scope computer` or `/scope user` shows one half.

Run `gpresult` from an elevated prompt, meaning a window opened with "Run as administrator". Without elevation Windows shows only the user half, because reading the computer half needs administrator rights.

### Reading the report

Start with `gpresult /r`, the short text form. Its first lines are a sanity check, and they often solve the case before you reach the GPO list. Look at the site name, the domain controller it contacted and the "Last time Group Policy was applied". If that last time is three days ago, the problem is not the content of any policy: the computer has not refreshed, perhaps because it cannot reach a domain controller. If the site is wrong, the computer may be talking to a distant domain controller.

Further down, the report lists the **Applied Group Policy Objects** and then the objects that were **filtered out**, each with a reason. The reasons are specific and tell you where to look:

| Reason shown | What it means |
| --- | --- |
| Denied (Security) | The computer or user does not have the permission needed to apply this GPO |
| Disabled (Link) or Empty | The link is switched off, or the GPO contains no settings |
| Denied (WMI Filter) | A WMI query attached to the GPO returned false on this machine |

For the full detail, use the HTML form: `gpresult /h report.html`, with `/f` to overwrite an old file. It lists every setting, which GPO supplied it and whether it was applied. This is the most useful form when you want to know which GPO is responsible for a specific value, because when two GPOs set the same thing the report names the winner, which is the one the computer actually obeys. You cannot combine `/h` with `/r`; they are alternatives.

On the branch PC, the short report shows "Workstation Security" under the filtered-out list with the reason "Denied (Security)". You have not changed anything, and you already know the cause is a permission, not the setting.

### Other ways to get the same answer

You do not have to sit at the affected machine. `gpresult /s PC-BR-04 /user CONTOSO\jsmith /h report.html` collects the data from a remote computer for a given user, if your account has rights there. The Group Policy Management Console (GPMC) offers the same through **Group Policy Results**, which collects the data from a remote computer and shows it in a friendly tree. Its sibling, **Group Policy Modeling**, does not read a real computer at all. It predicts what would happen if a user and computer were placed in a certain OU, which is the right tool before you move machines or link a new GPO.

In PowerShell, `Get-GPResultantSetOfPolicy` produces a report in the same spirit, and `Get-GPOReport` prints the contents of a GPO rather than its effect.

The best technique is comparison. Run the report on a PC where the policy works and on one where it does not, and compare the two lists of applied GPOs. The difference between them is where to look.

### In practice

- On the affected machine, from an elevated prompt. The first command writes the full report, and the second prints the computer half to the screen:

```cmd
gpresult /h C:\Temp\gpreport.html /f
gpresult /r /scope computer
```

- Do the same on a machine where the policy works, and compare.
- Check the first lines: is the computer in the expected site, and did it contact a domain controller? If "last time policy was applied" is days old, the problem is the refresh, not the policy.
- Ask for an immediate refresh, then run the report again. `gpupdate /force` reapplies all settings and not only the changed ones:

```cmd
gpupdate /force
```

### Common mistakes
- Reading only the user half of a report when the setting is a computer setting, or the reverse.
- Running `gpresult` without elevation and missing the computer section.
- Changing the policy first, and comparing later, so there is nothing to compare.
- Trusting the GPMC link view instead of what the client reports. The client's report is the truth.

### Key ideas
- A GPO is linked to a container. The client decides what applies and does the work, so the evidence is on the client.
- RSOP is the combined result of all policy for a user and a computer, and `gpresult` reports it.
- Policy has a computer half and a user half. Run `gpresult` elevated to see the computer half.
- `/r` gives a summary, `/h` a full HTML report. The report lists applied GPOs and filtered-out GPOs with a reason.
- Check the last refresh time, the site and the domain controller before looking at any GPO.
- GPMC's Group Policy Results reads a real computer. Group Policy Modeling predicts.
- Compare a working machine with a failing one.

### Key terms
- **Resultant Set of Policy (RSOP)**: the combined settings that apply to a user and computer.
- **gpresult**: the command-line tool that reports applied policy.
- **Group Policy Modeling**: GPMC's what-if analysis for a user or computer.
- **Filtered out**: a GPO that was found but not applied, with a stated reason.

## Lesson 2: Policy conflicts

The report on `PC-BR-04` said "Denied (Security)". Before you fix that, you need to understand the other ways a policy can fail to win, because in a large domain many GPOs apply to one machine and some of them set the same thing differently. When two policies disagree, one wins, and the rules for which are fixed. If you know them, you can predict the result and explain why some machines behave differently from others. This lesson teaches the order in which policies are applied, the options that change it, and the filters that decide whether a GPO applies at all.

### The order policies are applied

Windows applies policy in a fixed order, remembered as **LSDOU**. First comes the **local** policy stored on the computer itself. Then policies linked to the Active Directory **site**, then to the **domain**, and then to each **OU**, from the top of the tree down to the OU that holds the object. The rule is simple: the settings applied last win. Because OU policy comes last, a GPO linked to the OU that contains the computer beats one linked to the domain, and a GPO linked to a child OU beats its parent's.

Imagine Contoso links a GPO to the domain that locks the screen after 15 minutes, and the "Workstation Security" GPO, linked to the Workstations OU, locks it after ten. A PC in the Workstations OU gets ten, because the OU is processed after the domain.

When several GPOs are linked to the same container, **link order** decides. Each link has a number, and the one with the lowest number has precedence, so link order 1 is applied last and wins. A conflict only matters for the settings that are *configured* in both GPOs. A setting that one GPO leaves "Not configured" never overrides anything.

### Options that bend the order

Three options change the simple rule. **Enforced** is set on a link, and it means the GPO cannot be overridden by policy lower in the tree. An enforced domain GPO beats an OU's GPO even though the OU is processed later. **Block Inheritance** is set on an OU, and it stops policy from the site and higher levels from reaching that OU, except for enforced GPOs, which pass through the block. Microsoft's documentation says enforced is a link property and takes precedence over block inheritance, a container property.

Both options are strong, and they cause trouble when overused. If every GPO is enforced, nothing below can ever adjust anything, and the order becomes impossible to reason about. Use them for a few rules that must hold, and keep the rest ordinary.

**Loopback processing** is a different kind of exception. Normally, user settings come from the GPOs that apply to the user's account. With loopback enabled in a computer's GPO, user settings come from the GPOs that apply to the computer, whoever signs in. It is meant for shared machines such as kiosks, classroom PCs and Remote Desktop servers. It has two modes: **Replace** discards the user's own settings, and **Merge** combines them with the computer's, the computer's winning on conflict. If a user's settings differ from machine to machine, look for loopback.

### Filters decide whether a GPO applies at all

Even a GPO that sits in the right place only applies if the computer or user passes its filters. **Security filtering** limits a GPO to chosen users, groups or computers. To apply, the target needs both **Read** and **Apply group policy** permission on the GPO. By default, the GPO is filtered to Authenticated Users, meaning every account. If someone narrows it to a group and the group does not contain the right computers, those computers show "Denied (Security)", exactly as `PC-BR-04` did. A related point: since a security update in 2016, user policy is read using the computer's own security context, so when an administrator removes Authenticated Users from the filter, a group that holds the computers must still be given Read, or the GPO can stop applying to everyone. Check Read as well as Apply if a GPO suddenly applies to nobody.

A **WMI filter** is a query attached to a GPO, evaluated on the target computer each time policy is processed. The GPO applies only if the query is true, for example "the operating system is Windows 11". WMI filters are useful but slow if overused, which lesson 4 returns to.

Finally, check **where the object is**. A new computer joins the domain in the default Computers container, which is not an OU and cannot have policy linked to it. If nobody moved the PC to the Workstations OU, none of the OU policy reaches it, and it looks as though the GPO is broken.

### In practice

- Look at the report's list of applied GPOs and their order, then find the setting in each one. The GPO later in the winning order, or the enforced one, is the one in effect.
- In GPMC, select an OU and open the **Group Policy Inheritance** tab to see the full order for that container.
- Check where the computer object really is, and look at the GPO's **Delegation** tab to see who has Read and Apply permissions. In PowerShell, `Get-GPPermission` lists them:

```powershell
Get-ADComputer PC-BR-04 | Select-Object DistinguishedName
Get-GPPermission -Name "Workstation Security" -All
```

- Look for loopback processing in the OU the computer is in, if user settings differ by machine.

### Common mistakes
- Setting the same value in many GPOs, and then not knowing which wins.
- Using Enforced everywhere so that nothing can be overridden.
- Removing Authenticated Users from a GPO's security filtering and leaving no group with Read permission.
- Forgetting to move newly built computers into the right OU.

### Key ideas
- Policy is applied in the order local, site, domain, OU (LSDOU). The last applied wins, so the closest OU beats the domain.
- For several GPOs on one container, the lowest link order number wins.
- Only configured settings conflict. A "Not configured" setting overrides nothing.
- Enforced beats lower-level policy and passes through Block Inheritance.
- Loopback processing takes user settings from the computer's GPOs, in Merge or Replace mode.
- A GPO applies only if the target has Read and Apply permission, and passes its WMI filter.
- A computer in the wrong container never receives the policy meant for it.

### Key terms
- **LSDOU**: the processing order of local, site, domain and OU policies.
- **Link order**: the ranking of GPOs linked to one container.
- **Enforced**: a link option that prevents lower policies from overriding the GPO.
- **Security filtering**: restricting a GPO to selected groups.
- **Loopback processing**: a mode where user settings come from the computer's GPOs.

## Lesson 3: Group Policy event logs

Suppose the branch PC's report did not say "Denied (Security)" but instead showed that policy had not been applied for three days. A report shows the result, but it cannot say why a refresh failed, because nothing was processed to report on. For that you read the event logs, where the Group Policy service writes down what it tried and what went wrong. This lesson explains how Group Policy reads its data, where it records problems and how to follow one processing run from start to finish. By the end you will recognize the most common failure, the client that cannot read policy files from a domain controller, and know the three things to check.

### Where policy comes from

A GPO lives in two places, and a client needs both. The **Group Policy container** is an object in Active Directory that holds the GPO's name, its links and a version number. The **Group Policy template** is a folder on the domain controllers inside **SYSVOL**, a shared folder that every domain controller holds a copy of. The folder contains the settings files, and a small file called `gpt.ini` that records the version.

When a computer processes policy, it asks a domain controller which GPOs apply, then opens `\\<domain>\SYSVOL\<domain>\Policies\{GUID}\gpt.ini` and the other files to read the settings. The two places are copied between domain controllers by different mechanisms: Active Directory's own replication handles the container, and DFS Replication handles SYSVOL. Either can lag behind the other. If a client finds the container but not the template, processing fails even though the GPO looks fine in the console.

Every step of that depends on the basics: the client must find a domain controller through DNS, and it must reach it over the network. What looks like a Group Policy problem is often a DNS or connectivity problem in disguise.

### Which logs to read

The Group Policy service is called the **Group Policy Client** (`gpsvc`). It writes problems to the **System** log, with the source Group Policy. An event in the System log is the headline: the processing failed, and here is the error code. Open it, and read the **Details** tab for the code and its description, because the headline alone is vague. Three events are worth knowing:

| Event ID | What it says |
| --- | --- |
| 1058 | The client tried to read a file, such as `gpt.ini`, from a domain controller and failed. Causes in Microsoft's guidance: name resolution or network connectivity to the domain controller, file replication latency (the file has not reached that domain controller yet) and the DFS client being disabled |
| 1030 | The client could not retrieve the list of new settings for the user or computer. The Details tab holds an error code. A timeout code often points at DNS |
| 1129 | Processing failed because of no network connectivity to a domain controller, for example when LDAP port 389 is blocked |

For the full story, open **Applications and Services Logs > Microsoft > Windows > GroupPolicy > Operational**. This log records each stage of a run: which domain controller was used, which GPOs were found, which were denied and why, and how long each part took. Every event in one run shares the same **activity ID**, so you can filter the log down to a single run and read it in order. Microsoft's guidance is to find the run that failed, filter to its activity ID, and then investigate every warning and error in it. The error codes on the Details tab are shown as decimal numbers, and the description beside each one saves a lookup. Microsoft's guidance, for example, treats code 258, a timeout, as a sign that the DNS configuration may be wrong, and suggests confirming that the domain's `_ldap._tcp` records exist and point to the right servers. Note that refreshing policy with `gpupdate` starts a new run with a new activity ID, so update your filter after each attempt.

### A first response to event 1058

Event 1058 includes the full path of the file the client could not read. That makes the first test easy: try to open the same path yourself from the client. If the file opens, the problem was brief, and the next refresh may succeed. If it does not, work through the three causes. Can the client resolve the domain name and find a domain controller? Does the domain controller hold a current copy of the file, or has replication not delivered it yet? Is the client's own system healthy: is `gpsvc` running, and is the clock correct? A clock more than a few minutes wrong breaks Kerberos, the authentication protocol, and with it access to SYSVOL.

At the branch, the client could not resolve the domain name because of the retired DNS server that module 88 uses as its example. That ties this case back to name resolution, and fixing the DNS server on the adapter fixed Group Policy with no change to any GPO.

### In practice

- Look at recent Group Policy events in the System log, with the time, the ID and the message:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName      = 'System'
    ProviderName = 'Microsoft-Windows-GroupPolicy'
    StartTime    = (Get-Date).AddDays(-1)
} | Select-Object TimeCreated, Id, LevelDisplayName, Message
```

- Read the Operational log for one run, and look for the domain controller name and any errors.
- When you see 1058, test the basics from the client: can it resolve the domain name, and can it open the share where policy files live?

```cmd
nslookup corp.example.com
dir \\corp.example.com\SYSVOL
```

- Check that `gpsvc` is running with `Get-Service gpsvc`, and check the client's clock.

### Common mistakes
- Fixing the GPO when the real problem is DNS or SYSVOL.
- Ignoring event 1058 because it appears only sometimes.
- Reading a single event without looking at the surrounding ones in the same activity.
- Forgetting that each refresh creates a new activity ID, and so reading an old run.

### Key ideas
- A GPO has a container in Active Directory and a template in SYSVOL. A client needs both, and they replicate separately.
- Group Policy depends on DNS, the network and time, so many failures are not policy problems.
- The System log, source Group Policy, holds the headline events. Read the Details tab for the error code.
- 1058 means a file could not be read from a domain controller. 1030 means the settings list could not be retrieved. 1129 means no connectivity to a domain controller.
- The GroupPolicy Operational log shows each stage, and the activity ID separates one run from another.
- Test by opening the same SYSVOL path the event names.

### Key terms
- **Group Policy Operational log**: the detailed log of each policy processing run.
- **SYSVOL**: the shared folder on domain controllers where policy files are stored.
- **Group Policy container (GPC)**: the Active Directory object that holds a GPO's links and version.
- **Group Policy template (GPT)**: the SYSVOL folder that holds a GPO's settings.
- **Activity ID**: an identifier that groups all events from one processing run.

## Lesson 4: Slow policy processing

After the DNS fix, the branch PC's policy applies, but a new complaint arrives: signing in takes three minutes, and the screen sits on "Applying Group Policy settings". Slow processing is a policy problem that every user notices immediately. This lesson explains when Windows processes policy, why some processing makes the user wait and others does not, and how to find the slow step with the timestamps you already know how to read. You will leave knowing what usually causes slowness and which settings to review first.

### When policy is applied, and who waits

Windows applies policy at two moments. The first is **foreground processing**: computer settings are applied at start-up and user settings at sign-in. In the foreground, processing can be **synchronous**, which means that the start-up or sign-in does not finish until policy has been applied. This is what the user sees as waiting. Some settings need synchronous processing because they cannot be applied to a running session, software installation and folder redirection being the usual examples. By default, Windows can also process in **asynchronous** mode, a behavior called **fast logon optimisation**, in which the desktop appears while policy finishes, when no setting needs the wait. That is why some changes need two sign-ins to appear: the first one applies them quietly after the desktop is up, and the second finds them in place.

The second moment is the **background refresh**. While a computer is running, it checks for changes to policy by default every 90 minutes, with a random offset of up to 30 minutes so that thousands of computers do not all ask at the same moment. Domain controllers check every five minutes. Background refresh is asynchronous, so the user does not wait, and by default a client extension reapplies settings only if it detects a change.

So a slow sign-in is a foreground, synchronous problem, and the places to look are the things that processing waits for.

### What makes processing slow

Most slowness comes from one of a handful of causes. The first is **talking to the wrong domain controller**. A client picks its domain controller by its site, which Active Directory works out from the client's IP subnet. If the branch's subnet is not defined in Active Directory Sites and Services, its PCs may be sent to a domain controller at head office across a slow link, and every file read crosses that link.

The second cause is **name resolution**. Every step that needs a domain controller needs DNS first, and a DNS timeout adds many seconds each time.

The third is **how much there is to process**: a long list of GPOs, because each is evaluated and has files to read, and **WMI filters**, because each runs a query on the client at every refresh. Others are things that policy triggers: logon scripts, drive mappings to servers that have gone, and software installation.

A different effect looks like slowness but is deliberate. **Slow link detection** checks the speed to the domain controller, and when it falls below a threshold, by default 500 kilobits per second, Windows applies only part of the policy, mainly the registry-based settings from Administrative Templates and security settings, and skips the rest. A user on a poor connection may then lack some settings that a user in the office receives.

### Finding the slow step

The Operational log from the previous lesson has a timestamp on each event. Open one run, read down the times and look for the biggest gap. A gap of 40 seconds between "starting" a stage and its end names the guilty stage: a WMI filter being evaluated, a script running or a drive map waiting. You then investigate that single component instead of changing policy at random. Compare also a wired PC at the office with a remote one, to see whether link speed is the cause.

Here is how that looks in practice. Suppose the log for one sign-in shows the domain controller being found within a second, the list of GPOs arriving in two seconds, and then nothing for 45 seconds before the folder redirection stage ends. The delay is not in Group Policy's own work at all: the redirected folder points at a file server that answers slowly or not at all. Fixing the GPO would change nothing, while repairing the path to that server removes the wait. The same reading applies to a long gap before a logon script or a software installation step, and in each case the timestamps send you to the owner of the slow component.

Review the structure as well. A few well-planned GPOs process faster than many tiny ones, because each GPO costs a lookup and file reads. If a GPO contains only computer settings, disable its user half in the GPO's status, so that clients do not process it for nothing.

### In practice

- Check which domain controller the client used, from `gpresult /r` or the Operational log. If it is in a different site, check the subnets and sites configuration in Active Directory Sites and Services.
- Find the slowest step from the timestamps in the Operational log, and investigate that component, whether it is a WMI query, a script or a redirected folder.
- Test from a wired computer and a remote one to see whether the link speed matters.
- Count the GPOs that apply to a typical user and combine or remove those that no longer have a purpose. This command lists GPOs that have parts switched off or are disabled, which are the easy ones to review:

```powershell
Get-GPO -All | Where-Object { $_.GpoStatus -ne 'AllSettingsEnabled' } |
    Select-Object DisplayName, GpoStatus
```

### Common mistakes
- Adding more GPOs for every small request and never cleaning up.
- Leaving a site with no subnet defined, so clients pick a distant domain controller.
- Using WMI filters on every policy, each running a query at every refresh.
- Blaming the network when a drive mapping or script is waiting for a server that no longer exists.

### Key ideas
- Foreground processing happens at start-up and sign-in. When it is synchronous, the user waits.
- Background refresh is asynchronous: every 90 minutes plus up to 30 minutes random on clients, every five minutes on domain controllers.
- Some settings need two sign-ins because asynchronous processing applies them after the desktop appears.
- Slowness usually comes from the wrong domain controller, DNS, too many GPOs, WMI filters, scripts, drive maps and software installation.
- Slow link detection (500 kbps by default) deliberately skips part of the policy.
- The timestamps in the Operational log show which step took the time.

### Key terms
- **Foreground processing**: policy applied at start-up or sign-in while the user waits.
- **Background refresh**: the periodic policy refresh while the user works.
- **Slow link detection**: logic that skips parts of policy on slow connections.
- **WMI filter**: a query that decides whether a GPO applies.
- **Fast logon optimisation**: a setting that lets the desktop appear before policy finishes.

## Lesson 5: Fix and verify

By now the branch PC has had three different faults: a security filter, a DNS server and a missing subnet. Each was found by a different tool. This last lesson ties the tools into one method you can follow every time, and ends with the step people skip: proving that the fix worked. A fix you have not verified is a guess. By the end you will be able to work from a vague complaint to a documented, confirmed solution, and to change a production GPO without risking everyone.

### A method for every case

Follow the same order each time. First **define the symptom** in one sentence: "the screen does not lock after ten minutes on PC-BR-04". Second, **collect facts** from an affected machine and a working one: the `gpresult` report from each and the recent Group Policy events. Third, **find the difference** between them. Fourth, **fix one thing**. Fifth, **verify**. Sixth, **document**. Changing one thing at a time matters: if you correct the filter, the DNS server and the OU in one go and the screen locks, you do not know which one mattered.

Begin the facts with **scope**, because it points at the cause. If one computer is affected, suspect that computer: its object, its DNS or its clock. If a whole site is affected, suspect something that site shares: a domain controller, a missing subnet or a replication delay. If everyone is affected, suspect the GPO itself or a change to it. In the branch case, the first PC was affected and the others at the branch were fine, so a single-machine cause was likely, and the report confirmed it.

### Replication and patience

A change you make is saved on one domain controller. Other domain controllers receive it through replication: Active Directory replication for the container, usually within a minute inside one site, and DFS Replication for the SYSVOL files. A client that talks to a domain controller that has not yet received the change gets the old policy. So if you change a GPO and a PC at another site does not pick it up, do not conclude that the fix failed. Compare the GPO's version number on each domain controller in GPMC, and wait. Then remember the refresh: a client only asks again at its next refresh, at most about two hours away, unless you run `gpupdate`.

### Change safely

A GPO edit takes effect for everyone it applies to, so it deserves the care you would give any production change. **Back up** the GPO before editing, so you can restore the old version. Make the change first in a **pilot OU**, a small group of test computers, and confirm there that it works and breaks nothing. Only then link it more widely. This protects you from a typo in a security setting reaching a thousand computers. A pilot works best when it is a real cross-section: include one machine of each common type, so that a setting that breaks a laptop or a server role shows up on a test machine and not in production. If you need to know what a change would do before you make it, Group Policy Modeling from lesson 1 predicts the result for a chosen user and computer without touching anything.

### Verify with evidence

Verification means seeing the setting in effect on the affected client, not seeing the GPO. Refresh policy, run a new `gpresult` report and check that the GPO is now in the applied list. Then check the real behavior: the screen locks after the configured idle time, or the registry value is present. Both matter, because a report can say "applied" while an overriding setting still wins in practice, and a working screen can hide that the GPO was not the reason.

At the branch, the fix was a security filtering group that did not include the PCs' accounts. The change was to add the missing computers' group with the Apply permission. After a refresh, the report listed the GPO as applied, and the screen locked on schedule.

### Document

Finish by writing down the symptom, the cause, the change and how you verified it, with the date. A good note lets the next engineer find the fix in a minute instead of repeating the investigation, and it shows that the cause was understood and not guessed. It also tells you whether the fault will recur elsewhere: if one PC was missing from a group, are others? Check for that pattern before you close the case, because the same cause is often waiting on machines nobody has reported yet. A short search for computers that match the same conditions turns one repaired PC into a prevented ticket queue. And write the note where the next person will actually look, which is usually the ticket itself, linked from your team's knowledge base.

### In practice

- Back up the GPO, then make the change on a pilot OU first:

```powershell
Backup-GPO -Name "Workstation Security" -Path C:\GPOBackups
```

- Apply the fix and refresh, then confirm on the client:

```cmd
gpupdate /force
gpresult /r /scope computer
```

- Check the actual behavior, for example that the screen locks after the configured idle time, and record it.
- Check the replication state if different clients disagree, for instance by comparing the GPO's version on each domain controller in GPMC.
- Write the ticket note: what was wrong, the cause, what you changed, how you verified it, and when.

### Common mistakes
- Closing the ticket after seeing the GPO linked, without checking that it applied.
- Making several changes at once and not knowing which one fixed it.
- Editing a production GPO with no backup and no test.
- Forgetting replication delay and declaring that the fix did not work after a minute.

### Key ideas
- Follow one method: define, collect facts, find the difference, fix one thing, verify, document.
- Scope points at the cause: one machine, one site or everyone.
- Changes reach other domain controllers by replication, and clients by their next refresh, so allow time or run `gpupdate`.
- Back up a GPO and try changes on a pilot OU before wide use.
- Verify on the client with a new report and the real behavior, not only the console.
- Document the symptom, cause, fix and verification.

### Key terms
- **Scope**: how many users or computers are affected by a problem.
- **Replication**: copying of changes between domain controllers, including SYSVOL.
- **Pilot OU**: a small group of test objects used to try a change first.
- **Backup-GPO**: the PowerShell command that saves a GPO so it can be restored.
- **Verification**: confirming on the affected system that the fix worked.
