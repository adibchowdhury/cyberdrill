# Module 90: Group Policy Troubleshooting

Group Policy is powerful because it is indirect: you set a policy in one place and it reaches thousands of machines. That also makes it hard to debug. When a setting does not arrive, the cause could be a link, a filter, a conflict, a slow network, a replication delay or a client that never asked. This module teaches you to see what a computer actually applied with `gpresult` and Resultant Set of Policy, to resolve conflicts between policies, to read the Group Policy event logs, to find the causes of slow processing, and to fix a problem and prove it is fixed.

The lessons share one scenario. The company domain is `corp.example.com`. A Group Policy Object (GPO) named `Workstation Security Baseline` locks the screen after ten minutes of inactivity. It works on most Windows 11 PCs at head office, but the PCs at the branch office, such as `PC-BR-014`, never lock. The words GPO, OU and domain controller are explained where they first appear below.

## Lesson 1: GPResult and RSOP

When someone says "the policy is not applying", the first mistake is to open the policy and stare at it. The policy only says what was intended. What you need to know is what the affected computer actually did with it. This lesson teaches you to ask the computer, using the `gpresult` command and the reports built into Group Policy tools. By the end you should be able to produce a report from an affected machine, read which policies applied and which were refused, and compare it with a machine that works.

### What Group Policy is, in one paragraph

An **Active Directory** domain is a central directory of users, computers and groups. **Group Policy** lets an administrator define settings, such as password rules or a screen lock, and have every computer and user in scope apply them automatically. A set of settings is saved as a **Group Policy Object (GPO)**. A GPO takes effect only when it is **linked** to a container in the directory: the domain as a whole, an Active Directory **site** (a group of well-connected subnets), or an **organizational unit (OU)**, a folder in the directory that holds computers or users. A GPO has two halves. **Computer Configuration** settings apply to the machine at start-up, whoever signs in. **User Configuration** settings apply to the person at sign-in, on whatever machine they use. Our screen-lock setting is a computer setting, which matters in a moment.

### Resultant Set of Policy

Many GPOs can reach one computer, and some of them disagree. The combined outcome, after every GPO has been applied in order, is the **Resultant Set of Policy (RSoP)**. It is what the computer really ended up with. Microsoft's tools can calculate it in two ways. They can report on what happened, from the computer's own record of its last processing run, or they can predict what would happen if a user or computer were in a different place. The first answers "why did this go wrong?" and the second answers "what will happen if I move it?"

The command-line tool for the first kind is `gpresult`. Run it on the affected machine from an **elevated** prompt, one opened with "Run as administrator". Elevation matters because the computer half of the report is only available to an administrator.

```cmd
gpresult /r /scope computer
```

`/r` prints a summary and `/scope computer` limits it to the computer half. The top of the output tells you the facts you need before anything else: the name of the domain controller the machine used, the site it believes it is in, and the time policy was last applied. Further down is a list of GPOs under two headings, **Applied Group Policy Objects** and **The following GPOs were not applied because they were filtered out**, each with a reason.

For a complete picture, create an HTML report:

```cmd
gpresult /h C:\Temp\gpreport.html /f
```

`/h` writes an HTML report and `/f` overwrites the file if it exists. The report lists every setting that took effect and names the GPO that supplied each one, which is the best way to answer "who set this?". `gpresult /r` is quick to read in a console, and the HTML report is better for looking up a particular setting. To look at what a user got on a computer they are not signed in to, add `/user <name>` and run it elevated. The remote form, `/s <computer>`, needs administrator rights on that computer and firewall access.

### Reading the reasons

In our scenario the report from `PC-BR-014` shows the Workstation Security Baseline in the "filtered out" list with a reason. The reason tells you which of a few causes applies. **Denied (Security)** means the computer account lacks permission to apply the GPO, which is a **security filtering** problem. **Disabled (Link)** means the link from the OU to the GPO has been switched off. **Empty** means the GPO has no settings in the half you asked about. **WMI Filter** means the GPO only applies when a query about the computer returns true, for example "only on Windows 11", and the answer was false. If the GPO is not in either list, it never reached the machine: the computer is probably in a different OU from the one the GPO is linked to.

Equally useful are the first lines. If the report says policy was last applied three days ago, the problem is not the GPO but the refresh: the machine has not contacted a domain controller. If it names a domain controller in a different site, the subnet is probably missing in the directory configuration, which lesson 4 returns to.

### Comparing a working and a failing machine

Troubleshooting is easier by comparison than by theory. Run the same two commands on a machine where the policy works, for example a head office PC, and put the lists side by side. The difference between them, such as one GPO missing or filtered out, is where your search starts. This habit also protects you from reading something harmless as the cause: a GPO that is filtered out on both machines is not your problem.

Two other tools show the same data. In the **Group Policy Management Console (GPMC)**, the administrator's main tool for Group Policy, **Group Policy Results** gathers the report from a remote computer without logging in to it, and **Group Policy Modeling** predicts the result for a user and computer in a chosen OU, before you move anything. In PowerShell, `Get-GPResultantSetOfPolicy` produces the report, and `Get-GPOReport` shows what is inside a particular GPO, which is useful when you suspect the GPO does not contain what you think it does.

### In practice

- The ticket says branch PCs do not lock. On `PC-BR-014`, from an elevated prompt, run `gpresult /h C:\Temp\gpreport.html /f` and open it. In the filtered-out list is `Workstation Security Baseline`, with the reason `Denied (Security)`. That is your lead, found in two minutes.
- Check the top of the report: the last applied time is this morning, so refresh works, and the domain controller is the branch's own. Those are fine, and you can stop suspecting them.
- After you fix something, run `gpupdate /force` to ask for an immediate refresh and run `gpresult` again. The change should show in the report.
- Save a report from a healthy PC too, because it is the comparison you will want on the next ticket.

### Common mistakes

- Reading only the user half of a report when the setting is a computer setting, or the reverse.
- Running `gpresult` without elevation and missing the computer section.
- Changing the policy first and comparing later, so there is nothing left to compare.
- Trusting the GPMC link view instead of what the client reports. The client's report is the truth about what happened.

### Key ideas

- A GPO is a set of settings that takes effect when it is linked to a site, domain or OU and the computer or user falls in its scope.
- RSoP is the combined result of every GPO that applied. `gpresult` reports it from the client's own record.
- `gpresult /r` is a quick summary and `gpresult /h` gives the full HTML report. Run it elevated to see the computer half.
- The report names each GPO that applied and each one that was filtered out, with the reason.
- Compare a failing machine with a working one and start where they differ.

### Key terms

- **Group Policy Object (GPO)**: a named set of Group Policy settings.
- **Organizational unit (OU)**: a directory container that holds users or computers and can have GPOs linked to it.
- **Resultant Set of Policy (RSoP)**: the combined settings that apply to a user and computer.
- **gpresult**: the command-line tool that reports applied policy.
- **Group Policy Modeling**: GPMC's what-if analysis for a user or computer.
- **Filtered out**: a GPO that was found but not applied, with a stated reason.

## Lesson 2: Policy conflicts

The report from `PC-BR-014` told us the baseline GPO was filtered out. But a GPO can also apply successfully and still lose, because another GPO set the same setting differently. Group Policy has strict rules for which one wins, and those rules explain most of the cases where a policy works on some machines and not on others. This lesson teaches the processing order, the options that change it, and the filters that decide whether a GPO applies at all. By the end you should be able to take a setting that has the wrong value and work out which GPO supplied it and why.

### The order policies are applied in

A computer or user can receive GPOs from several places, and Windows applies them in a fixed sequence. First comes the **local policy** stored on the machine itself. Then GPOs linked to the Active Directory **site**, then GPOs linked to the **domain**, and then GPOs linked to **OUs**, working from the top of the OU tree down to the OU that directly contains the object. This order is abbreviated **LSDOU**: local, site, domain, OU.

The rule that makes the sequence useful is that **the last one applied wins** when two of them set the same value. Since the OU closest to the object is applied last, a setting linked to the branch's own OU beats the same setting linked to the domain. That is the point: the domain gets sensible defaults, and a specific group of computers can override them. If a setting is configured in only one GPO, there is no conflict and it simply applies. A GPO that leaves a setting as "Not configured" does not change it either.

Imagine the scenario had gone differently, and the report from `PC-BR-014` had listed the baseline as applied. The domain-linked baseline sets the screen lock to 10 minutes. Someone created a GPO linked to the `Branch Offices` OU that sets the screen-saver timeout to "Disabled" for a reception kiosk and linked it to the whole OU by mistake. Because that OU is closer to the PCs, its value is applied last and wins. The baseline applied fine, and it was overridden.

### Several GPOs on the same container

More than one GPO can be linked to the same OU. They are processed in order of **link order**, shown as numbers in GPMC. The surprise is that the GPO with link order 1 is processed last, so it has the highest precedence and wins. A beginner reads "1" as "first" and gets the result backwards. Moving a GPO up the list gives it more power. In the report you can see the order in which GPOs are listed, and the setting's details tell you which GPO supplied the final value.

### Options that change the rules

Three options can break the simple "closest wins" rule. **Enforced** is set on a link and means the GPO's settings cannot be overridden by GPOs lower in the tree. If the domain baseline were enforced, the branch OU's override would lose, and the lock would work. If two enforced GPOs conflict, the one linked highest wins. **Block Inheritance** is set on an OU or the domain and stops GPOs from higher levels from applying to it, with one exception: enforced links still get through. So a branch administrator who blocks inheritance can shut out the domain's ordinary policies without being able to shut out an enforced one. Enforced is a link property, and it beats the container's block. Use both sparingly: if everything is enforced, nothing can be adjusted, and if every OU blocks inheritance, nobody knows what applies.

**Loopback processing** changes whose settings are used. Normally user settings come from the GPOs that apply to the person's account, wherever they sit. With loopback enabled in a GPO that applies to a computer, the user settings of that computer's GPOs are applied to whoever signs in. It has two modes: **Merge** keeps the user's normal settings and adds the computer's on top, with the computer's winning when they clash, and **Replace** discards the user's own settings entirely. It suits kiosks, classroom PCs and Remote Desktop servers, where the machine should decide how it looks. It also confuses people, because a user's settings seem to change depending on where they sign in.

### Filters that decide whether a GPO applies

Linking a GPO to an OU does not mean it applies to everything in it. Two filters narrow the target. **Security filtering** restricts the GPO to chosen users, groups or computers. By default a GPO applies to the group **Authenticated Users**, which means everything that has signed in to the domain. For a GPO to apply, the account needs two permissions on it: **Read**, so it can see the GPO, and **Apply group policy**. This is the cause behind the `Denied (Security)` from lesson 1.

A change from a June 2016 security update matters here. Windows now retrieves the GPOs for a user using the computer's own account rather than the user's. So if an administrator removes Authenticated Users from the security filtering to target one group, the computers must still have Read permission, or the GPO fails to apply to everyone. The safe pattern is to leave Authenticated Users with Read only and add the target group with Read and Apply.

A **WMI filter** applies the GPO only when a query about the computer is true, for example "the operating system is Windows 11". The query runs on the client at each processing run, so a filter that is wrong, or slow, affects every machine it covers.

One more cause is simply the wrong place. A newly built computer goes into the default **Computers** container, which is not an OU and cannot have GPOs linked to it, so the computer receives only what is linked to the domain or site. Until someone moves it into the correct OU, the policy meant for it never arrives. Also remember that computer and user settings are separate. A GPO's Computer Configuration and User Configuration halves do not conflict with each other even if they cover the same feature.

### Finding the winner

Work backwards from the setting. Open the HTML report from lesson 1 and look up the setting's name. The report shows its value and the name of the **winning GPO**. In GPMC, select the OU and open the **Group Policy Inheritance** tab, which lists every GPO that reaches that container in precedence order. Then open each GPO listed and look at the setting. The one that applied last, or that is enforced, supplied the value you see. Change that GPO, or its scope, rather than adding yet another GPO on top, because each extra layer makes the next conflict harder to untangle.

### In practice

- The baseline applies on `PC-BR-014` but the screen never locks. The HTML report shows the setting's winning GPO is `Branch Kiosk Settings`, linked to `Branch Offices`. Narrow its scope with security filtering to the kiosk computers' group, and the baseline wins on the rest.
- Two GPOs are linked to one OU and the wrong one wins. Open GPMC's Linked Group Policy Objects tab for the OU and look at the numbers. Move the GPO that should win to link order 1.
- A new PC does not get the baseline. `Get-ADComputer PC-BR-014` shows it is in the default Computers container. Move it into `Branch Offices` and run `gpupdate /force`.
- User settings differ by machine only on the reception PCs. Check whether the GPO linked to their OU enables loopback processing.

### Common mistakes

- Setting the same value in many GPOs, and then not knowing which one wins.
- Using Enforced everywhere so that nothing can be overridden, which removes the OU administrators' ability to adjust anything.
- Removing Authenticated Users from a GPO's security filtering and leaving no group with Read permission, so the GPO applies to no one.
- Forgetting to move newly built computers into the right OU.

### Key ideas

- Policies apply in the order local, site, domain, then OUs from top to bottom (LSDOU). The last applied wins.
- On one container, link order 1 is processed last and wins.
- Enforced beats Block Inheritance, and a higher enforced GPO beats a lower one.
- Security filtering needs Read and Apply, and the computer account needs Read as well. WMI filters must evaluate to true.
- Loopback processing makes user settings depend on the computer, in Merge or Replace mode.

### Key terms

- **LSDOU**: the processing order of local, site, domain and OU policies.
- **Link order**: the ranking of GPOs linked to one container. Number 1 wins.
- **Enforced**: a link option that prevents lower policies from overriding the GPO.
- **Block Inheritance**: an option on a container that stops higher GPOs from applying, except enforced ones.
- **Security filtering**: restricting a GPO to selected users, groups or computers.
- **Loopback processing**: a mode where user settings come from the computer's GPOs.

## Lesson 3: Group Policy event logs

`gpresult` shows the outcome of the last processing run. It does not always show why a run failed, and a failed run can leave a report that looks fine because it is out of date. The event logs record what happened while the client was working, including errors that never reach a report. This lesson explains how a client gets its policy, which log to read, and what the most common error events mean. By the end you should be able to find the failed run in the logs and tell whether the cause is the policy, the network, DNS or the domain controller.

### Where a client gets its policy

A GPO is stored in two places, and the client needs both. The **Group Policy container (GPC)** is an object in Active Directory. It holds the GPO's name, its version number and the information about where it is linked. The **Group Policy template (GPT)** is a folder of files holding the actual settings. It lives in **SYSVOL**, a shared folder on every domain controller, reached through a network path such as `\\corp.example.com\SYSVOL`. Changes to both are copied between domain controllers by replication, and the two use different mechanisms, so one can arrive before the other.

When a client starts a processing run, it finds a domain controller using DNS, asks the directory which GPOs apply to it, compares versions with what it already has, and then reads the files for any GPO that changed from SYSVOL over the network. Each step depends on something else: DNS to find the controller, sign-in using the domain's authentication system, Kerberos, which needs the client's clock to be close to the server's, access to the SMB file-sharing port to read SYSVOL, and the Group Policy Client service (`gpsvc`) running on the client. A failure in any of them stops the run, and none is a fault in the GPO itself. That is why the event log matters: it tells you which step failed.

### The two logs

The first place to look is the **System** log, where the Group Policy service records warnings and errors with the source **Group Policy** (the provider is `Microsoft-Windows-GroupPolicy`). Each event names what failed and often lists likely causes. Some you will meet often:

- Event **1058** means Windows tried to read a file from a domain controller (usually from SYSVOL) and could not. The description lists name resolution or network connectivity to the controller, replication delay of the file and a disabled DFS client as causes. Treat it as a SYSVOL or path problem, not a policy problem.
- Event **1030** is the companion that says Windows could not query for the list of GPOs. Together 1030 and 1058 usually point at the same thing.
- Event **1129** means policy failed because the computer had no network connectivity to a domain controller, for example because the LDAP port 389 was blocked. It can be transient, and a success event follows once connectivity returns.
- Events **4016** and **5016** mark the start and end of a client-side extension, the part of the client that handles one kind of setting, such as security settings or preferences. A start without a matching end, or an end with an error code, shows which extension failed.

The second log is more detailed: **Applications and Services Logs > Microsoft > Windows > GroupPolicy > Operational**. It records each stage of a run: which domain controller was chosen, how fast the connection was judged to be, which GPOs were found, and how long each extension took. Every event carries an **activity ID**, a number that is the same for all events of one run. When you pick a failing event, copy its activity ID, filter the operational log by it, and you see that one run from start to finish. Because refreshing policy produces a new run with a new ID, update the ID in your filter each time you run `gpupdate`.

### Reading a run

Read a run as a story in three parts. Before processing, the client finds a domain controller and gathers the list of GPOs. During processing, each client-side extension applies its settings. Afterward it records the result. Look for the first warning or error, because later ones are often consequences of it. Then ask which dependency it points at. A line about not finding a domain controller points at DNS or the network. An access denied reading a file under SYSVOL points at permissions or authentication. A timeout points at the network or a slow server. If everything in the log is fine, but the settings are wrong, you are back to lessons 1 and 2: the policy applied, but not as you intended.

### Checking the dependencies from the client

When an event points at the path, test it from the client instead of guessing:

```cmd
nslookup corp.example.com
dir \\corp.example.com\SYSVOL
nltest /dsgetdc:corp.example.com
```

The first checks that the domain name resolves. The second checks that the client can open SYSVOL, which is exactly what a failed 1058 could not do. The third, `nltest /dsgetdc:`, asks Windows which domain controller it would use, so you can see whether it picks one in the right site. Also confirm that the service is running with `Get-Service gpsvc`, and compare the client's time with the domain controller's. A difference of more than a few minutes breaks Kerberos, and with it access to the policy files.

### In practice

- `PC-BR-014` shows warnings every morning. Pull the last day's Group Policy events:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName      = 'System'
    ProviderName = 'Microsoft-Windows-GroupPolicy'
    StartTime    = (Get-Date).AddDays(-1)
} | Select-Object TimeCreated, Id, LevelDisplayName, Message
```

This lists each event with its time, number and message, so you can see whether 1058 appears at the same time every day. A repeating time points at the network or at a scheduled job.

- Open the Operational log, find the run at that time, filter on its activity ID and note the domain controller name. If it is a controller at head office, not the branch's own, the branch is probably missing from the site configuration (lesson 4).
- Run `dir \\corp.example.com\SYSVOL` from the client. If it fails with "network path not found", the problem is name resolution or SMB access, and the DNS lesson from the previous module applies.
- After fixing, run `gpupdate /force`, find the new run in the log, and confirm it ends without errors.

### Common mistakes

- Looking in the Application log, which has almost no Group Policy events.
- Editing the GPO when the real problem is DNS or SYSVOL access.
- Ignoring event 1058 because it appears only sometimes. A pattern in when it appears is a clue.
- Reading one event without looking at the others in the same activity.

### Key ideas

- A client needs both the GPC in Active Directory and the GPT in SYSVOL, and reaches them through DNS, Kerberos, SMB and the Group Policy Client service.
- The System log shows Group Policy warnings and errors. The Operational log records every stage of a run.
- Events 1030, 1058 and 1129 point at connectivity, DNS or SYSVOL problems, not at the policy itself.
- The activity ID groups all the events of one run. Update it after each refresh.
- Test the dependencies from the client with `nslookup`, `dir \\domain\SYSVOL`, `nltest` and a time check.

### Key terms

- **Group Policy Operational log**: the detailed log of each policy processing run.
- **SYSVOL**: the shared folder on domain controllers where policy files are stored.
- **Group Policy container (GPC)**: the Active Directory object that holds a GPO's links and version.
- **Group Policy template (GPT)**: the SYSVOL folder that holds a GPO's settings.
- **Client-side extension**: the part of the client that applies one kind of setting.
- **Activity ID**: an identifier that groups all events from one processing run.

## Lesson 4: Slow policy processing

A different complaint from the branch: policy does arrive, but sign-in takes several minutes while the screen says "Applying Group Policy settings". Slow processing is a policy problem users feel immediately, and the cause is usually something Group Policy is waiting on. This lesson explains when Windows processes policy, how to find the slow step, and which common causes to check first. By the end you should be able to turn "logon is slow" into a specific step with a time next to it.

### When policy is processed

Policy is processed at two different moments. **Foreground processing** happens when the computer starts, for the computer settings, and when a user signs in, for the user settings. It can be **synchronous**, where Windows does not finish starting or signing in until policy is applied, or **asynchronous**, where the desktop appears while policy is still being applied. Some settings require synchronous processing, notably software installation and folder redirection. A policy containing these can hold up the screen.

After that the system refreshes policy in the background. By default a client or server checks for changes every 90 minutes, plus a random offset of up to 30 minutes so thousands of machines do not all ask at once. Domain controllers check every five minutes. Not everything is refreshed in the background: folder redirection is only processed at sign-in, and software installation only at start-up and sign-in. By default an extension reapplies its settings only if its GPOs changed. This explains why some settings need a restart or a second sign-in before they show up, and why "I changed the GPO and nothing happened" often just means "wait or run `gpupdate`".

### Slow links and distant domain controllers

Windows decides whether the connection to the domain controller is fast or slow, using **slow link detection**. On a slow link some extensions skip processing to save time, so users on poor connections can miss settings even though the policy is correct. The threshold can be changed with a policy setting.

A frequent cause of slow sign-in is that the client talks to the wrong domain controller. Clients choose a controller by looking up their own subnet in **Active Directory Sites and Services**. If the branch's subnet, 192.0.2.0/24, is not defined there, the client cannot tell which site it is in and may be sent to a controller across the wide-area link at head office. Every file read from SYSVOL then crosses a slow connection. The fix is to create the subnet and attach it to the branch site, which costs nothing and often cures the whole problem.

### Other usual causes

Several things can make processing slow, and most of them are not the GPO's fault. A **DNS** problem makes every lookup wait for a timeout before trying another server. A client running many GPOs spends time on each one, even those that contain few settings, so many small GPOs are slower than a few well-organised ones. A **WMI filter** runs a query on the client at every processing run, and a complex or slow query is repeated for every GPO that uses it. **Logon scripts** and **drive mappings** to a server that is slow or no longer exists can make the desktop wait for a timeout. **Software installation** policies install programs during start-up or sign-in. Disabling the half of a GPO that has no settings (user or computer) saves the client from scanning it.

You can see the time spent in the Operational log from lesson 3. Its events have timestamps, so a gap of two minutes between two events shows where the client was waiting. The event just before the gap names the component, such as a client-side extension or the WMI query, and that is the one to investigate.

### Finding the slow step

Work in this order. First check which domain controller the client used and which site it is in:

```cmd
nltest /dsgetsite
nltest /dsgetdc:corp.example.com
```

`nltest /dsgetsite` prints the site the client believes it is in, and `/dsgetdc:` the controller it would use. If the site is head office for a branch PC, fix the subnet. Next open the Operational log for one slow run and find the biggest gap between events. Then investigate the component named there: a WMI query, a script, a drive map or a particular extension. Finally, look at how many GPOs apply:

```powershell
Get-GPO -All | Where-Object { $_.GpoStatus -ne 'AllSettingsEnabled' } |
    Select-Object DisplayName, GpoStatus
```

This lists GPOs that have at least one half disabled. A GPO whose user half is disabled because it holds only computer settings is good practice. A GPO with everything disabled and still linked is clutter you can delete after confirming nobody needs it.

### In practice

- Branch users wait four minutes at sign-in. `nltest /dsgetsite` on `PC-BR-014` returns `HeadOffice`. The branch subnet is missing from Sites and Services. After adding it and restarting the PC, the same sign-in takes forty seconds.
- The Operational log shows a three-minute gap after a drive-mapping extension begins. The mapping points at a file server retired last year. Remove the mapping.
- A WMI filter that queries installed software is attached to fifteen GPOs. Replace it with a cheap check such as the operating system version, or remove it from GPOs that do not need it.
- To compare, sign in from a wired PC and a remote PC over VPN. If only the remote one is slow, slow link detection or the wide-area link is involved.

### Common mistakes

- Adding another GPO for every small request and never cleaning up.
- Leaving a branch subnet undefined so clients pick a distant domain controller.
- Putting a WMI filter on every GPO, each running a query on every refresh.
- Blaming the network when a drive mapping or script is waiting for a server that no longer exists.

### Key ideas

- Foreground processing runs at start-up and sign-in and can hold up the screen. Background refresh runs about every 90 minutes on clients and every five minutes on domain controllers.
- Software installation and folder redirection need foreground processing, which is why they can need a restart or second sign-in.
- A missing subnet in Active Directory Sites and Services sends clients to a distant domain controller.
- DNS problems, many GPOs, WMI filters, scripts and drive mappings are the usual slow steps.
- The timestamps in the Operational log show where the time went.

### Key terms

- **Foreground processing**: policy applied at start-up or sign-in while the user waits.
- **Background refresh**: the periodic policy refresh while the user works.
- **Synchronous processing**: processing that must finish before start-up or sign-in continues.
- **Slow link detection**: logic that skips parts of policy on slow connections.
- **WMI filter**: a query that decides whether a GPO applies.
- **Site**: an Active Directory grouping of subnets joined by fast links, used to choose nearby domain controllers.

## Lesson 5: Fix and verify

You now have the tools: reports, the order of precedence, the event logs and a list of causes of slow processing. A fix you have not verified is still a guess, though, and troubleshooting without a method turns into trying things at random. This lesson ties the module together into one method and finishes the branch scenario with evidence. By the end you should be able to take a Group Policy ticket from the first report to a closed case that a colleague could trust.

### A method that works every time

Follow the same order on every ticket. First **define** the symptom precisely: which setting, on which machines, what the user sees and what was expected. "Policy not working" is not a symptom, but "screen does not lock after ten minutes on branch PCs; head office PCs lock" is. Second, **collect** facts from an affected computer and a working one: the `gpresult` reports and the Group Policy events. Third, **find the difference** between them. Fourth, **fix one thing**. Fifth, **verify** it on the affected machine. Sixth, **document** it.

Start with the **scope**, the question of how many things are affected, because it narrows the cause quickly. If one machine is affected, suspect the client or its computer object: wrong OU, a stopped service, a clock problem. If every machine at one site is affected, suspect something shared there: a domain controller, the subnet configuration, replication or the site link. If everything everywhere is affected, suspect the GPO itself or the domain-wide settings. In our scenario only branch PCs are affected, so the lead is a site or OU difference. Lesson 1's report already gave us the cause: `Denied (Security)` on the baseline.

### Replication and why a fix may not show

A change you save in GPMC is made on one domain controller. It reaches the others by replication, and the two parts of a GPO travel separately. Active Directory replication, which carries the container and the links, usually completes within a minute inside a site. SYSVOL is replicated by DFS Replication (DFSR), typically within about 15 minutes inside a site, and slower between sites on their schedule. A client that talks to a controller that has not yet received the change gets the old policy, or a mismatch between the version in the directory and the files. So after a change, allow time, and when different clients disagree, compare the version of the GPO on each controller in GPMC. A fix is not failed after a minute, and a ticket should not be closed after a minute either.

### Changing safely

Before editing a production GPO, make a copy you can go back to:

```powershell
Backup-GPO -Name "Workstation Security Baseline" -Path C:\GPOBackups
```

`Backup-GPO` saves the GPO's settings and permissions to a folder, and `Restore-GPO` puts them back. If the change affects many machines, try it first on a **pilot OU**, a small OU of test computers, and watch one refresh cycle before linking it widely. Make one change at a time, for the same reason as when troubleshooting a network: when it works, you know which change did it.

### Fixing the branch scenario

The report said `Denied (Security)`. Open the GPO in GPMC and look at its **Delegation** tab, then **Advanced**. The security filtering was changed last month to target only head office computers, by removing Authenticated Users and adding the group `HeadOffice-PCs`. The branch PCs are not in that group, so they cannot apply the GPO. The fix is to add the group `Branch-PCs` with Read and Apply group policy permission, or to restore Authenticated Users, depending on what was intended. Ask who made the change and why before undoing it, because it may have been deliberate.

### Verifying the fix

Verification means seeing the effect on the affected computer, not on your own. Refresh policy and run the report again:

```cmd
gpupdate /force
gpresult /r /scope computer
```

`gpupdate /force` reapplies all settings immediately. The branch baseline should now appear under **Applied Group Policy Objects**. Then check the real behaviour: leave the PC idle for ten minutes and confirm the screen locks, or read the registry value the setting controls. Do it on at least two affected machines, because one success may be luck. Then confirm the working PCs are still fine, so your change did not break them.

### Documenting

Close the ticket with a note: the symptom, the scope, the cause, what you changed, how you verified it and the date. The note for this case reads: "Branch PCs did not apply Workstation Security Baseline. Cause: security filtering limited the GPO to the HeadOffice-PCs group. Fix: added Branch-PCs with Read and Apply. Verified with gpresult and screen lock on two PCs." The next engineer who sees `Denied (Security)` will find this in a minute. If the same mistake could happen again, add a follow-up such as a checklist item "after changing security filtering, check every OU the GPO is meant for."

### In practice

- After editing the GPO on one domain controller, a branch PC still shows the old version. Check the GPO's version numbers on each controller in GPMC. If the branch controller has an older one, wait for replication or investigate it, rather than editing the GPO again.
- You are about to change a GPO that applies to every workstation. Run `Backup-GPO` first, link the change to a pilot OU for a day, then link it to the real OUs.
- You are asked to prove the fix to a manager. Attach the before and after `gpresult` reports and the ticket note.

### Common mistakes

- Closing the ticket after seeing the GPO linked, without checking that it applied on the affected machine.
- Making several changes at once and not knowing which one fixed it.
- Editing a production GPO with no backup and no pilot.
- Forgetting replication delay and declaring the fix failed after a minute, or declaring success from a domain controller that has not replicated.

### Key ideas

- Use one method: define, collect, find the difference, fix one thing, verify, document.
- The scope (one machine, one site or everyone) points at the cause before any detailed work.
- GPO changes reach controllers by two replication mechanisms, so wait and compare versions when clients disagree.
- Back up a GPO before editing it and try changes on a pilot OU first.
- Verify on the affected client with a new report and the real behaviour, then record symptom, cause, fix and proof.

### Key terms

- **Scope**: how many users or computers are affected by a problem.
- **Replication**: copying of changes between domain controllers, including SYSVOL.
- **DFS Replication (DFSR)**: the service that copies SYSVOL between domain controllers.
- **Pilot OU**: a small group of test objects used to try a change first.
- **Backup-GPO**: the PowerShell command that saves a GPO so it can be restored.
- **Verification**: confirming on the affected system that the fix worked.
