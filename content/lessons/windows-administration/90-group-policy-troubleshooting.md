# Module 90: Group Policy Troubleshooting

Group Policy is powerful because it is indirect: you set a policy in one place and it reaches thousands of machines. That also makes it hard to debug. When a setting does not arrive, the cause could be a link, a filter, a conflict, a slow network, a replication delay or a client that never asked. This module teaches you to see what a computer actually applied with `gpresult` and Resultant Set of Policy, to resolve conflicts between policies, to read the Group Policy event logs, to find the causes of slow processing, and to fix a problem and prove it is fixed.

## Lesson 1: GPResult and RSOP

Before you change anything, find out what the affected computer really did. **Resultant Set of Policy** (RSOP) is the combined effect of every policy that applied to a user and a computer, and the tools below report it.

### Key ideas
- `gpresult /r` prints a summary: the site, the domain controller used, the last time policy was applied, the **applied** Group Policy Objects (GPOs) and the ones that were **filtered out** with the reason.
- `gpresult /h report.html` produces a detailed HTML report showing every setting and which GPO supplied it. This is the most useful form.
- Policy has two halves, **computer** and **user**. Use `/scope computer` or `/scope user` to show one.
- Reading another user's results needs administrator rights: `gpresult /user <name> /h report.html`. Run it elevated to see the computer part.
- In PowerShell, `Get-GPResultantSetOfPolicy` produces a report, and `Get-GPOReport` shows what a GPO contains.
- The Group Policy Management Console (GPMC) has **Group Policy Results**, which collects the same data from a remote computer, and **Group Policy Modeling**, which predicts the result for a user and computer before you move them.
- Typical reasons given for a GPO that did not apply include **Denied (Security)** (the account lacks Apply permission), **Disabled (Link)** or **Empty**, and **WMI Filter** false.

### In practice
- On the affected machine, from an elevated prompt:

```cmd
gpresult /h C:\Temp\gpreport.html /f
gpresult /r /scope computer
```

- Do the same on a machine where the policy works, and compare the lists of applied GPOs. The difference is where to look.
- Check the first lines: is the computer in the expected site, and did it contact a domain controller? If the "last time policy was applied" is days old, the problem is the refresh, not the policy.
- Use `gpupdate /force` to ask for an immediate refresh, then run the report again.

### Common mistakes
- Reading only the user half of a report when the setting is a computer setting, or the reverse.
- Running `gpresult` without elevation and missing the computer section.
- Changing the policy first, and comparing later, so there is nothing to compare.
- Trusting the GPMC link view instead of what the client reports. The client's report is the truth.

### Key terms
- **Resultant Set of Policy (RSOP)**: the combined settings that apply to a user and computer.
- **gpresult**: the command-line tool that reports applied policy.
- **Group Policy Modeling**: GPMC's what-if analysis for a user or computer.
- **Filtered out**: a GPO that was found but not applied, with a stated reason.

## Lesson 2: Policy conflicts

When two policies set the same setting differently, one wins. Understanding the order explains most "it works for some machines" problems.

### Key ideas
- Policies are processed in order: **local policy**, then **site**, then **domain**, then **organizational units (OUs)** from the top down to the OU holding the object. This is often written **LSDOU**. The **last applied wins**, so a policy linked to the closest OU beats one linked to the domain.
- Several GPOs linked to one container are ordered by **link order**. The one with the lowest number (shown as 1) is processed last and wins.
- **Enforced** on a link means the GPO cannot be overridden by lower policies, and an enforced GPO higher up beats one lower down.
- **Block Inheritance** on an OU stops policy from higher levels, except for enforced GPOs.
- **Security filtering** limits a GPO to chosen users, groups or computers. They need both **Read** and **Apply group policy** permission. Since a Windows update in 2016, a GPO that has had Authenticated Users' Read permission removed will not apply to anyone unless the computers' group or Authenticated Users is given Read.
- **WMI filters** apply a GPO only when a WMI query returns true, for example only on a certain Windows version.
- **Loopback processing** makes user settings follow the computer, which is used on kiosks and Remote Desktop servers. It has two modes, **Merge** and **Replace**, and changes which user settings appear.
- Policies that set the same value from **Computer Configuration** and **User Configuration** are separate settings, so they do not conflict with each other.

### In practice
- Look at the report's list of GPOs and their order, then find the setting in each one. The GPO that lists the setting last in the winning order, or the enforced one, is the one you see in effect.
- In GPMC, select an OU and open the **Group Policy Inheritance** tab to see the full order for that container.
- Check where the computer object actually is. A computer in the default **Computers** container, or in the wrong OU, misses the policies that were meant for it.
- Look for loopback processing in the OU the computer is in, if user settings differ by machine.

### Common mistakes
- Setting the same value in many GPOs, and then not knowing which wins.
- Using Enforced everywhere so that nothing can be overridden.
- Removing Authenticated Users from a GPO's security filtering and leaving no group with Read permission.
- Forgetting to move newly built computers into the right OU.

### Key terms
- **LSDOU**: the processing order of local, site, domain and OU policies.
- **Link order**: the ranking of GPOs linked to one container.
- **Enforced**: a link option that prevents lower policies from overriding the GPO.
- **Security filtering**: restricting a GPO to selected groups.
- **Loopback processing**: a mode where user settings come from the computer's GPOs.

## Lesson 3: Group Policy event logs

The tools in lesson 1 show the result. The event logs show what happened while the client was processing, including errors that never appear on a report.

### Key ideas
- Group Policy processing is logged in the **System** log, with the source **GroupPolicy**. Common events are **1500** (processing completed successfully), **1502** and **1503** (user and computer processing finished with details), and **1030** and **1058** (the client could not read the policy files).
- A more detailed log is **Applications and Services Logs > Microsoft > Windows > GroupPolicy > Operational**. It records each stage, including which domain controller was used, how long each step took, and which extensions processed.
- Each event includes an **activity ID**, which lets you pull out all events from one processing run.
- A client reads policy from two places. The **Group Policy container** in Active Directory holds the links and version. The **Group Policy template** is a folder in **SYSVOL**, holding the settings files. If either is missing or out of step, processing fails.
- Errors 1058 and 1030 usually point at **SYSVOL** access, name resolution (DNS), the network, or a broken SMB path to the domain controller.
- Policy extension events, from **Group Policy Registry**, **Security**, **Preferences** and so on, show which part of a policy failed.
- Failures can also come from the **Group Policy Client service** (`gpsvc`) not running.

### In practice
- Look at recent Group Policy events in the System log:

```powershell
Get-WinEvent -FilterHashtable @{
    LogName      = 'System'
    ProviderName = 'Microsoft-Windows-GroupPolicy'
    StartTime    = (Get-Date).AddDays(-1)
} | Select-Object TimeCreated, Id, LevelDisplayName, Message
```

- Read the Operational log for one run, and look for the domain controller name and any errors.
- When you see 1058, test the basics from the client: can it resolve the domain name, and can it open `\\<domain>\SYSVOL`?

```cmd
nslookup corp.example.com
dir \\corp.example.com\SYSVOL
```

- Check that `gpsvc` is running, and check the time on the client, because a large time difference breaks Kerberos and with it policy access.

### Common mistakes
- Looking at the Application log, which has almost no Group Policy events.
- Fixing the GPO when the real problem is DNS or SYSVOL.
- Ignoring event 1058 because it appears only sometimes.
- Reading a single event without looking at the surrounding ones in the same activity.

### Key terms
- **Group Policy Operational log**: the detailed log of each policy processing run.
- **SYSVOL**: the shared folder on domain controllers where policy files are stored.
- **Group Policy container (GPC)**: the Active Directory object that holds a GPO's links and version.
- **Group Policy template (GPT)**: the SYSVOL folder that holds a GPO's settings.
- **Activity ID**: an identifier that groups all events from one processing run.

## Lesson 4: Slow policy processing

Sometimes the policy arrives but the sign-in takes minutes while Windows says "Applying Group Policy settings". Slow processing is a policy problem that users notice immediately.

### Key ideas
- At **start-up and sign-in**, Windows applies policy in the foreground. Settings that need a restart or a sign-in to take effect, such as software installation and folder redirection, can hold up the screen.
- In the background, policy refreshes every **90 minutes** with a random offset of up to 30 minutes on workstations and servers, and every **5 minutes** on domain controllers.
- **Slow link detection** treats a link slower than a set speed as slow and skips some policy parts, so users on poor connections may miss settings.
- Common causes of slowness are a **slow or wrong domain controller** (for example one in a distant site because the subnet is missing in Active Directory Sites and Services), **DNS problems**, **many GPOs**, **large or complex WMI filters**, **logon scripts**, **drive mappings to unavailable servers**, and **software installation** policies.
- The Group Policy Operational log from lesson 3 has timestamps, so you can see where the time went. A gap between two events points at the slow step.
- **Asynchronous** and **synchronous** processing are different. A synchronous run holds up the desktop until it finishes. Fast logon optimisation makes policy processing asynchronous after the first sign-in on a computer, and some settings need two sign-ins to take effect for this reason.
- Fewer, well-organised GPOs process faster than many tiny ones. Disabling the unused half (user or computer) of a GPO also saves time.

### In practice
- Check which domain controller the client used, from `gpresult /r` or the Operational log. If it is in a different site, check the subnets and sites configuration.
- Find the slowest step from the timestamps in the Operational log, and investigate that component, whether it is a WMI query, a script or a redirected folder.
- Test from a wired computer and a remote one to see whether the link speed matters.
- Count the GPOs that apply to a typical user and combine or remove those that no longer have a purpose.

```powershell
Get-GPO -All | Where-Object { $_.GpoStatus -ne 'AllSettingsEnabled' } |
    Select-Object DisplayName, GpoStatus
```

### Common mistakes
- Adding more GPOs for every small request and never cleaning up.
- Leaving a site with no subnet defined, so clients pick a distant domain controller.
- Using WMI filters on every policy, each running a query at every refresh.
- Blaming the network when a drive mapping or script is waiting for a server that no longer exists.

### Key terms
- **Foreground processing**: policy applied at start-up or sign-in while the user waits.
- **Background refresh**: the periodic policy refresh while the user works.
- **Slow link detection**: logic that skips parts of policy on slow connections.
- **WMI filter**: a query that decides whether a GPO applies.
- **Fast logon optimisation**: a setting that lets the desktop appear before policy finishes.

## Lesson 5: Fix and verify

A fix you have not verified is a guess. This lesson ties the module together into one method, and makes you finish with evidence.

### Key ideas
- Follow the same order every time: **define** the symptom, **collect** facts from an affected and a working computer, **find** the difference, **fix** one thing, **verify**, and **document**.
- Start with the scope. Does it affect one machine, one OU, one site or everyone? The scope points at the cause. One machine suggests the client or its object. One site suggests a domain controller, subnet or replication problem. Everyone suggests the GPO itself.
- Replication matters. A GPO change made on one domain controller reaches others through AD and SYSVOL replication (DFS Replication). A client that talks to a domain controller that has not received the change gets the old policy.
- Change **one thing at a time**, so you know what worked.
- Verification means seeing the setting in effect on the client: the new `gpresult` report, and the setting itself (the screen locks after the set time, or the registry value is present).
- **Documentation** records the symptom, the cause, the fix and the date. It saves the next engineer hours and shows the cause was understood.
- For safe changes, back up the GPO before editing it: `Backup-GPO`. Test changes on a pilot OU before the whole domain.

### In practice
- A worked example for the ticket in this module. A screen-lock policy applies on some PCs, not others. The report from an affected PC lists the GPO under "Denied (Security)". The cause is a security filtering group that does not contain the PCs' accounts. The fix is to add the missing computers' group, or Authenticated Users, with Apply permission.
- Apply the fix and refresh, then confirm on the client:

```cmd
gpupdate /force
gpresult /r /scope computer
```

- Check the actual behaviour, for example that the screen locks after the configured idle time, and record it.
- Check the replication state if different clients disagree, for instance by comparing the GPO's version on each domain controller in GPMC.
- Write the ticket note: what was wrong, the cause, what you changed, how you verified it, and when.

### Common mistakes
- Closing the ticket after seeing the GPO linked, without checking that it applied.
- Making several changes at once and not knowing which one fixed it.
- Editing a production GPO with no backup and no test.
- Forgetting replication delay and declaring that the fix did not work after a minute.

### Key terms
- **Scope**: how many users or computers are affected by a problem.
- **Replication**: copying of changes between domain controllers, including SYSVOL.
- **Pilot OU**: a small group of test objects used to try a change first.
- **Backup-GPO**: the PowerShell command that saves a GPO so it can be restored.
- **Verification**: confirming on the affected system that the fix worked.
