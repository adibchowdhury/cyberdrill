# Module 80: Modern Update Management

Patching used to mean a WSUS server, an approval list and a hope that every PC could reach the office network. Today many devices work from home, join through Microsoft Entra ID and are managed from the cloud. Microsoft provides cloud-based ways to control updates for them, and for servers that sit in Azure or are connected through Azure Arc. This module covers the Windows Update client policies (formerly called Windows Update for Business), Windows Autopatch, Azure Update Manager, how to build update rings, and how to find and fix updates that fail. One company runs through all five lessons: Contoso, with 200 Intune-managed laptops and a mix of Azure and on-premises servers, where last month's update left 14 devices behind.

## Lesson 1: Windows Update for Business

Think about a laptop that lives at an employee's kitchen table. It rarely touches the office network, so an update server in the server room cannot reach it, and nobody walks past it to check that it patched. Yet it holds company data and is exposed to the same vulnerabilities as any other machine. **Windows Update for Business** is Microsoft's answer: instead of a server you run, it is a set of policies telling a Windows client how to use the Windows Update service on the internet. Microsoft now calls the feature **Windows Update client policies**, and you will still see the older name in many articles and in Intune. By the end of this lesson you should be able to explain what these policies control, what deferrals, deadlines and active hours do, and why they suit roaming devices.

### Updates come from Microsoft, you control the timing

With WSUS, your own server held the update files and you approved each update by hand. With Windows Update client policies, the device downloads updates straight from Microsoft, wherever it is, and you do not store anything. What you control is which kinds of update the device is offered and when it may install them. You apply the policies through Intune, Group Policy or, in other management tools, a configuration service provider (CSP), which is the interface Windows exposes so a management service can set a policy. The policies work on Windows Pro, Education and Enterprise editions. The service itself is free.

Because Windows asks Microsoft directly, the device must be able to reach Microsoft's update endpoints. Microsoft also recommends that devices have at least 10 GB of free disk space and are used regularly, because a laptop that is switched off for weeks cannot update.

### The kinds of update

The policies separate updates into four types, because you usually want different handling for each.

| Update type | What it is | Default |
| --- | --- | --- |
| Quality updates | Monthly security and reliability fixes, normally released on the second Tuesday of the month | Offered |
| Feature updates | A new version of Windows with new features | Offered |
| Driver updates | Updates for non-Microsoft drivers | On, can be turned off |
| Microsoft product updates | Updates for other Microsoft products installed with Windows Installer | Off, can be turned on |

Contoso's laptops need quality updates every month, which are urgent because they close security holes, so Contoso keeps their deferral short. Feature updates arrive about once a year and change far more, such as menus, settings and sometimes how applications behave, so Contoso wants to test them before a wide release and can defer them much longer. Treating the two types separately is what lets you be fast with the first and careful with the second.

### Deferrals: time to test

A **deferral** tells a device to wait a number of days after Microsoft releases an update before it offers it. Microsoft documents the maximums: up to 30 days for quality updates and up to 365 days for feature updates. If you set a quality update deferral of 7 days, a device that sees an update released on Tuesday will not install it until the following Tuesday. During that week, a small group with no deferral has already installed it, and if it breaks something, you know before everyone else is affected.

You can also **pause** updates. If the first group reports a problem, pausing stops installation for up to 35 days from the date you set. When a feature update is paused, quality updates still arrive so devices stay secure. Pause is the emergency brake; a deferral is the planned delay.

A long deferral is not a safe default. A device that defers everything for months is exposed to vulnerabilities that attackers already know about. Defer only as long as your testing needs.

### Deadlines and restarts

Deferrals delay the start; a **deadline** sets the end. A deadline is the number of days after an update is released by which it must be installed. Once it passes, Windows installs the update and restarts the device even if the user kept clicking "later". A **grace period** adds a few days between installation and the forced restart, which helps a person returning from holiday with a laptop that has been shut for two weeks: it updates quietly, then they have a little time before the restart is forced.

Deadlines are what make an update policy meaningful. Without them, users can postpone indefinitely. With a deadline of zero days and no grace period, they lose unsaved work to a surprise restart. A balance such as a few days is typical. **Active hours** tell Windows when the user is probably working, so it avoids restarting then. Microsoft says Windows Update already has built-in intelligence for timing, so fewer controls usually give a better experience than many.

### Where policies come from and what wins

A device can be told about updates from more than one place. If a WSUS server is also configured, parts of the cloud policy can be ignored, which is the most common reason a policy "does not work". Decide for each group of devices which source you intend, and remove the other. Reporting is separate too: the policies do not tell you what installed. You use Intune reports or the Windows Update for Business reports service in the Azure portal for that.

For offices with poor internet links, **Delivery Optimization** lets devices on the same network share downloaded pieces of an update with each other, so the link carries each file once.

### In practice

- In the Intune admin center, go to Devices > By platform > Windows > Manage updates > Windows updates. The **Update rings** tab creates a ring, which holds the deferral, deadline, grace period and restart settings; the **Feature updates** tab holds a policy that keeps devices on a chosen Windows version.
- On one device, Settings > Windows Update > Advanced options shows a note when an organisation manages updates.
- To see the policy values that reached a device, read the registry location where the update policies land:

```powershell
Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\PolicyManager\current\device\Update"
```

Each property is one setting, such as the quality update deferral in days. If the value is missing, the policy has not arrived.

- Servers normally use a different tool, covered later in this module.

### Common mistakes

- Setting both WSUS and cloud policies without deciding which wins, so the device ignores part of the cloud policy.
- Using a very long deferral as the only protection, leaving devices exposed.
- Setting a deadline of zero days with no grace period, so users lose unsaved work.
- Assuming the policies report compliance by themselves. You need Intune or Windows Update for Business reports to see what installed.

### Key ideas

- The device downloads updates from Microsoft; you control which updates and when.
- Quality, feature, driver and Microsoft product updates are managed separately.
- A deferral delays an update (up to 30 days for quality, 365 for feature); a pause stops it for up to 35 days.
- A deadline forces installation; a grace period delays the forced restart.
- Decide whether WSUS or the cloud is the update source for each device.

### Key terms

- **Windows Update for Business**: the older name for Windows Update client policies, which control how clients get updates directly from Microsoft.
- **Quality update**: a regular security and reliability update for the installed Windows version.
- **Feature update**: an update that moves a device to a new Windows version.
- **Deferral**: a delay between Microsoft releasing an update and the device installing it.
- **Deadline**: the date by which an update must be installed.
- **Grace period**: days between installation and a forced restart.
- **CSP**: configuration service provider, the interface a management service uses to set a policy on Windows.

## Lesson 2: Windows Autopatch

The policies in the last lesson give you the controls, but someone still has to decide what the rings are, watch whether updates are installing and react when something breaks. In a small IT team that someone is often the same person who also answers the help desk. **Windows Autopatch** is a Microsoft cloud service that takes over that routine work. It builds on Intune and the Windows Update client policies, so you are not replacing them; you are letting Microsoft run them for you. By the end of this lesson you should be able to say what Autopatch manages, how its groups and rings work, what devices need before they can join, and what remains your responsibility.

### What it manages

Autopatch automates updates for Windows, Microsoft 365 Apps for enterprise, Microsoft Edge and Microsoft Teams. For Windows it covers quality updates, feature updates and also drivers and firmware. It aims to keep most devices current: Microsoft's documentation states an objective of at least 95% of up-to-date devices on the latest quality update, and at least 90% of eligible devices on a supported version of the Monthly Enterprise Channel for Microsoft 365 Apps. Those figures are goals of the service, not a promise for each customer, and a device that is switched off still misses updates.

Contoso's laptops are all managed by Intune, so they qualify. If Contoso still approved updates by hand on WSUS, a person would read each month's list, approve some, and then find out later which laptops missed them. With Autopatch, devices are sorted into groups, and the service moves each update through them in order.

### Autopatch groups and rings

Autopatch organises devices into **Autopatch groups**. An Autopatch group is a container that joins together Microsoft Entra groups of devices and the update policies applied to them. Inside it, devices are placed in **rings**, which receive each update one after another. The first ring is a small test ring, and later rings receive the update after a set delay, with the final ring covering the main population. You choose which devices join each ring through their Entra groups, so you control, for example, which people are in the test ring.

Autopatch also watches. It looks at how an update installs, and if signals in one ring show problems, it can pause the release so that later rings do not receive it. This is the same staged-rollout idea you will study in lesson 4, but the monitoring and the pause are done for you. A release can be paused or rolled back without you touching each device.

### What a device needs to join

A device has to be managed by Intune, joined to Microsoft Entra ID (or hybrid joined) and running a supported edition of Windows. Licensing matters: Microsoft documents that since April 2025, Autopatch features are available with Microsoft 365 Business Premium and with Windows Enterprise E3 and above, and some features, such as submitting support requests to the service team, need an E3 or higher licence. Licence rules change, so check the current documentation before promising Autopatch to a customer.

Joining is an action you take, not something that happens by itself. After devices are enrolled, the Intune admin center shows a readiness view that lists devices that cannot be managed yet and tells you what to change, for instance a missing setting or an unsupported edition. Read these warnings every time you add devices: ignored readiness problems turn into devices stuck on an old build, and you find out a month later when a security scan reports them.

### What stays with you

Autopatch does not know your business. You decide which devices are in the test ring, and a good test ring has a few IT staff and volunteers from different departments, on varied hardware. You decide which special devices must never be updated unattended, such as a kiosk that cannot restart mid-day, and you exclude them. You also keep a record of each exclusion and why, because an exclusion is a hole in your patching, and without a note it quietly becomes permanent.

Autopatch also does not cover devices that are not registered. A laptop outside Autopatch is still your responsibility, and servers are handled by a different tool, Azure Update Manager, which the next lesson covers. Start with a small group, confirm that updates flow, and then add more.

### In practice

- Plan the test ring before registering devices. Pick people who will report problems, not devices nobody uses.
- Review readiness after registering and fix the listed problems.
- Note the difference in daily work. With WSUS you approved each update by hand. With Autopatch you review the release schedule and the exceptions, and step in only for cases that need judgement.
- Keep a list of exclusions with an owner and a reason for each.

### Common mistakes

- Registering every device at once, including servers and special-purpose machines, before testing with a small group.
- Treating Autopatch as a reason to stop knowing your estate. It manages what you enrol.
- Leaving the test ring empty or filled with devices nobody uses, so problems are never detected.
- Ignoring readiness warnings.

### Key ideas

- Autopatch is a service built on Intune and the Windows Update client policies.
- It covers Windows, Microsoft 365 Apps, Edge and Teams, with drivers and firmware.
- Devices sit in groups with rings that receive updates in order, and a problem can pause the rollout.
- You choose the test ring and the exclusions; the devices must be Intune-managed and Entra-joined.
- Licence rules change, so check them.

### Key terms

- **Windows Autopatch**: a Microsoft service that automates update rollout and monitoring for Intune-managed devices.
- **Autopatch group**: a container of device groups and update policies.
- **Ring**: a group of devices that receives an update at a set point in a rollout.
- **Test ring**: the first, small ring that receives each update.
- **Readiness**: the checks that show whether a device can be managed by Autopatch.

## Lesson 3: Azure Update Manager

Laptops can be patched quickly because the worst case is one person unable to work for an hour. Servers are different. A file server, a domain controller or a database must be patched in a planned window, in a certain order, with someone ready to check that the service came back. Windows Update client policies and Autopatch are for client devices. **Azure Update Manager** is the Azure service for servers: it checks which updates machines are missing and installs them on a schedule you set. By the end of this lesson you should be able to explain what machines it supports, how assessment differs from installation, how maintenance configurations and dynamic scopes schedule patching, and what to watch for when you set a window.

### Which machines it can patch

Update Manager works on Windows and Linux servers. That includes virtual machines in Azure, and servers outside Azure, such as machines in your own datacentre or in another cloud, once they are connected through **Azure Arc**. Azure Arc is a Microsoft service that registers an outside server in Azure so it can be managed from the portal like an Azure machine. Contoso has servers in both places, and Update Manager gives a single view across them. It does not need an agent of its own to install; Azure VMs use their existing guest agent, and Arc machines use the Arc agent. Microsoft documents that it can also apply updates that are published to WSUS, so an existing WSUS server can remain the source of updates.

### Assessment first

**Assessment** asks each machine which updates it is missing, without installing anything. You can run it on demand for one machine, or turn on **periodic assessment**, which checks every 24 hours. Starting with assessment is the sensible order: it shows you the real picture before anything restarts. Contoso might learn that three of its twelve servers have been missing updates for two months.

Azure Policy can switch periodic assessment on for every machine in a subscription, so a server that someone forgot to configure still reports.

### Installing updates now, or on a schedule

For an urgent fix, a **one-time update** installs chosen updates on chosen machines immediately. For routine monthly patching, you use a **maintenance configuration**, which is a saved schedule. A maintenance configuration says which updates to install, such as the Critical and Security classifications, when to start, how long the window lasts, how often it repeats (daily, weekly or monthly) and what to do about reboots. The reboot choices are to restart if the updates require it, to never restart, or to always restart.

A maintenance window is a limit, not a promise. The longest window the portal allows is 3 hours 55 minutes. Update Manager does not install an update unless enough time remains: for a Windows update it needs about 15 minutes left, for a service pack 20 minutes, and a reboot needs 10 minutes. If the window ends before everything is done, in-progress updates continue but the rest wait for the next run. That is why you choose a window with room to spare.

Update Manager can show driver updates during assessment, but it does not install them. Servers get operating system and application updates through it, and drivers are handled separately, usually by the hardware vendor's tools. Also note that restart behaviour can come from outside Update Manager: Microsoft warns that registry settings for Windows Update can restart a machine even when the schedule says never to reboot, so check those settings on servers where an unplanned restart would hurt.

### Choosing machines with dynamic scopes

You could attach every server to a schedule by hand, but servers come and go. A **dynamic scope** selects machines by a rule: subscription, resource group, location, operating system or tag. A **tag** is a label you attach to an Azure resource, a name and a value such as `PatchGroup` and `Wave1`. If you give each new server the right tag, it joins the right schedule automatically with nobody editing the schedule. The reverse is also true: a server that someone forgets to tag silently stays unpatched, so make tagging part of how servers are created, and use assessment reports to find machines with no schedule.

### Servers need ordering

The reason servers need their own tool is order. Domain controllers should not all restart together, or sign-in fails across the company. Both nodes of a failover cluster should not be patched at once, or the service goes down. Microsoft also notes that machines in one availability set are not updated at the same moment and that overlapping schedules for them can fail, so splitting such machines across different schedules is the safer plan. A wave design, with a test server first and critical servers last, applies the ring idea from the next lesson to servers.

### In practice

- Tag servers by patch group, for example `PatchGroup=Wave1` for test servers and `PatchGroup=Wave2` for the rest, and make one maintenance configuration per group.
- Run assessment only for the first month. Turn on installation after you have seen the reports.
- Pick a window with room to spare, and a day after the patch release, so you patch what you tested.
- In the portal, Azure Update Manager > Overview shows machines needing updates, machines with no recent assessment and past runs.

### Common mistakes

- Connecting servers to Arc but never enabling assessment, so the portal shows nothing useful.
- Scheduling every server in one window, including domain controllers and both cluster nodes.
- Allowing automatic reboots on servers that need an application owner to restart services in order.
- Setting a window too short, so updates are skipped and the machine stays behind.

### Key ideas

- Update Manager patches Windows and Linux servers in Azure, and elsewhere through Azure Arc.
- Assessment finds missing updates; installation is a separate step, one-time or scheduled.
- A maintenance configuration holds the schedule, window, update types and reboot setting.
- Dynamic scopes pick machines by tag, group or location.
- Updates are installed only if enough window time remains; plan for that.

### Key terms

- **Azure Update Manager**: an Azure service for assessing and installing updates on servers.
- **Azure Arc**: a service that registers outside servers in Azure so they can be managed there.
- **Assessment**: a check of which updates a machine is missing.
- **Maintenance configuration**: a saved patching schedule and scope.
- **Dynamic scope**: a rule that selects machines for a schedule.
- **Tag**: a name and value label attached to an Azure resource.

## Lesson 4: Update rings

Imagine sending a bad update to 200 laptops at once. Everyone's work stops on the same morning and the help desk phone does not stop ringing. Now imagine sending it to ten laptops first: ten people have a bad day, you notice the problem and the other 190 never see it. That is the whole idea of a **ring**: a group of devices that receives an update at the same point in a rollout, so that each group acts as a safety check for the next. By the end of this lesson you should be able to design a set of rings, explain what goes in each, decide when to move on, and see how the same plan applies to laptops, to Autopatch and to servers.

### The principle

Every update tool you have met in this module can do staged rollout, and the idea is the same each time: a few devices first, then more, and the last ring covers everyone else. Problems are found while few people are affected. The rings are only useful if they are different from each other in a meaningful way. A test ring made of ten identical laptops in one office will not reveal problems that only occur on older hardware or with a particular application.

### Designing the rings

A common design uses three or four rings.

| Ring | Who is in it | Purpose |
| --- | --- | --- |
| Test (ring 0) | IT staff and volunteers, with varied hardware | Find obvious breakage fast |
| Pilot (ring 1) | A sample of real users from every department | Find problems in real daily work |
| Broad (ring 2) | Everyone else | The main rollout |
| Critical or VIP (optional last) | Systems where downtime costs the most | Update last, with the most evidence |

Membership should follow real risk differences. Do not place every member of the finance department in the pilot ring: one bad update would stop an entire team on the same day. Spread pilot users across departments. Put devices where downtime is expensive, such as the machines that run payroll, at the end, so they receive the update when it has the longest track record. Also include the odd devices in an early ring on purpose: the oldest laptop model, the one with the special scanner driver, the machine running the finance application. These are the devices most likely to break, and you would rather learn that from ten people than from two hundred.

### Moving between rings

A ring needs a rule for when to move on. Define a **soak time**, which is how long you watch the ring before the next one starts, and a **go or no-go check**, which are the facts that decide. These might be the number of failed installs, new help-desk tickets mentioning the update, and reports from application owners. Write the criteria down before patch day. Decisions made under pressure, with users complaining, tend to be too hasty or too fearful. Do not move to the next ring just because the calendar says so. A date-based rollout with nobody looking at the results is a staged rollout in name only.

### Rings in each tool

The same plan is expressed differently in each tool.

- With Windows Update client policies in Intune, each ring is an **update ring policy** assigned to a device group, with its own deferral. Ring 0 has a deferral of zero days and the later rings a longer one. Microsoft also notes that when devices are managed by Autopatch, you generally should not assign your own update rings to them.
- With Autopatch, the service defines the rings inside an Autopatch group, and you decide which devices go in which.
- With Azure Update Manager, each ring is a separate maintenance configuration, usually chosen by tag, scheduled a few days apart.

Each of these tools needs to know who belongs in which ring, so keep that membership somewhere you can change quickly. Whichever tool you use, assign by **group** rather than by individual device. A Microsoft Entra group, dynamic if possible, keeps membership correct as people join and leave. Intune's own guidance is to assign update rings to device groups, which also means a policy applies without anyone having to sign in first.

### Pausing, rolling back and exclusions

When a ring shows a problem, the first action is to pause. In Intune you can pause an update ring for up to 35 days, so later rings do not receive the update, and you can use the Uninstall action to roll back the latest quality or feature update from a ring. Feature updates can only be uninstalled within a limited period set in the ring, between 2 and 60 days, because Windows removes the old files after that. Pausing buys time to investigate; uninstalling is a stronger step, and you should use it for a real fault, not a single device's problem.

An **exclusion** is a device deliberately kept out of a ring, such as a lab PC that runs a certified application needing a specific Windows build. Every exclusion needs a named owner and a written reason, or it becomes a permanent unpatched machine nobody remembers.

### A worked example for Contoso

For its 200 laptops, Contoso might choose: ring 0 with ten IT staff and no deferral; ring 1 with fifty pilot users across departments, deferred 7 days; ring 2 with everyone else, deferred 14 days; and a deadline of 5 days in each ring so every device is current within a known time. After each monthly quality update, the help desk watches ring 0 for a few days. If the failure rate is normal and no new tickets appear, ring 1 installs, and the same check repeats before ring 2. For its servers, Contoso mirrors this: a test server, then non-critical servers, then business-critical ones.

### In practice

- Write down each ring's members, deferral and the go or no-go criteria before the first patch cycle.
- Check ring 0 results before ring 1 installs, and record the decision.
- If a ring shows a problem, pause the later rings first, then investigate.
- Review exclusions every month and remove any without an owner.

### Common mistakes

- Making the first ring so large that a bad update affects hundreds of people.
- Using one ring for everyone and calling it staged.
- Moving to the next ring on a fixed date regardless of problems.
- Putting every member of one department in the same ring.

### Key ideas

- A ring is a group that receives an update at one point in a rollout, so earlier rings protect later ones.
- Rings should differ in real risk: varied hardware in the test ring, a cross-section in the pilot, critical systems last.
- Soak time and a written go or no-go check decide when to move on.
- Each tool expresses rings differently, but assign by group.
- Pause stops a problem spreading; every exclusion needs an owner and a reason.

### Key terms

- **Update ring**: a group of devices that receives updates at a defined point in a rollout.
- **Soak time**: the time you watch a ring before the update moves on.
- **Go or no-go check**: the criteria for continuing or stopping a rollout.
- **Pilot**: a ring of real users that tests an update before wide release.
- **Exclusion**: a device deliberately kept out of a ring, with a reason.

## Lesson 5: Report and fix update failures

However careful the rings, some updates fail, and a month later you find a list of devices that are still behind, as Contoso found with 14 devices. The skill is not retrying until it works. It is finding which devices failed, spotting what they have in common, and fixing the cause. By the end of this lesson you should be able to collect failure reports, tell a shared cause from a single bad device, read the Windows Update logs and error codes, use the standard repair commands in the right order, and record the fix.

### Start from the reports

Each tool tells you where to look. Intune shows the status of an update ring policy and per-device results. Autopatch has reports of devices that are not up to date, with alerts explaining why. Azure Update Manager keeps a history for every machine, including the error for failed installs. Pull every failure into one list first, with the device name, model, location, the update and the error. A spreadsheet is enough. You cannot spot a pattern in single tickets, but with fourteen rows side by side the common model, office or error code often stands out immediately.

### Look for patterns

Two patterns point to different causes. If one update fails on many devices, suspect the update itself or something they share, such as a driver, a security product, or a policy. In that case check Microsoft's **release health** page, which lists known issues and workarounds, before changing anything on the devices. If one device fails every update, suspect that device: low disk space, a damaged component store, or a servicing problem.

Look at the 14 devices at Contoso. If they all have less than 10 GB free, the cause is disk space, and it is cheaper to free space than to reinstall. If they are all in one office, suspect a network or proxy blocking Microsoft's update endpoints. If all are the same model, suspect a driver. The common thread is the fix.

### The usual causes

The causes you will meet most often are these. **Low disk space** stops an update unpacking; Microsoft's guidance is at least 10 GB free. A **pending restart** from an earlier change blocks the next install, since Windows will not stack installs on top of an unfinished one. **Damaged system files** or a damaged **component store**, the folder (called WinSxS) from which Windows builds updates, make servicing fail. **Security software** can lock files the installer needs; Microsoft lists error `0x80070020` as a file being used by another process, often an antivirus or backup program scanning it. And **no route to the update source** happens when a proxy or firewall blocks Microsoft's endpoints, producing errors in the `0x8024402C` family for names that cannot be resolved.

### Reading logs and error codes

Windows records each attempt. Windows Update writes trace files, and the `Get-WindowsUpdateLog` cmdlet merges them into one readable `WindowsUpdate.log`. That file is a snapshot made when you run the command, and it does not keep updating, so run it again after a new attempt. The Windows Update client event log, `Microsoft-Windows-WindowsUpdateClient/Operational`, is the quickest way to see recent events. For installation problems, the servicing log `CBS.log` under `C:\Windows\Logs\CBS` shows what the servicing stack did.

Error codes are your best clue. Microsoft publishes a list of Windows Update error codes by component. A few useful ones: `0x80240034` is a download that failed, `0x80240022` means the operation failed for all updates, `0x80240016` means an install was blocked because another installation was in progress or a restart was pending, and `0x8024001F` is no network connection. Look the code up in the official list before guessing.

### Repairing, then retrying

Repair in order, from the least to the most invasive. First free disk space and restart the device, which clears a pending restart. Run the Windows Update troubleshooter if the problem is the update client itself. If system files are damaged, `DISM /Online /Cleanup-Image /RestoreHealth` repairs the component store by fetching good copies, and `sfc /scannow` then checks protected system files against that store. Microsoft offers `sfc /scannow` as a quick check and DISM for repairing the store itself. Running DISM first and SFC afterwards is a common order, because SFC takes its good copies from that store. Restart, then ask the device to check for updates again and watch the result. For clients, a sync with the management service can clear a stuck state; for servers, check the maintenance window and reboot settings first.

If the update itself is the problem, do not uninstall it from devices one by one. Pause the rollout or use the ring's uninstall action, and wait for Microsoft's fix.

### Close the loop

When a device is fixed, write down the error code, the cause and the fix. When the same cause may affect other devices, check them before they fail. This record is what lets the next technician solve the next case in minutes. Keep it where the help desk can search it, and note the date, because the cause of a failure can change with a new Windows build. At the next monthly cycle, check whether devices that failed this time succeeded, and whether the fix needs to become a standard step, such as a free-space check before patch day.

### In practice

Gather evidence on a failing device. The first command builds the readable log, the second lists recent Windows Update events with their ids, the third shows the latest installed updates, and the fourth shows free space on C:

```powershell
Get-WindowsUpdateLog
Get-WinEvent -LogName "Microsoft-Windows-WindowsUpdateClient/Operational" -MaxEvents 20 |
    Select-Object TimeCreated, Id, Message
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-PSDrive C
```

If the component store is damaged, repair it, then retry. DISM needs a connection to Windows Update to fetch good files unless you point it at a source:

```powershell
DISM /Online /Cleanup-Image /RestoreHealth
sfc /scannow
Restart-Computer
```

For the project in this module, a list of the devices that failed to patch is given with the reason for each failure; match each reason to its fix.

### Common mistakes

- Re-running the same update many times without reading the error.
- Uninstalling an update everywhere because one device failed.
- Skipping the pending restart check, which blocks the next install.
- Fixing one device and not asking whether others have the same cause.
- Not recording the fix, so the same problem is solved again next month.

### Key ideas

- Collect failures from the reports into one list, then look for what they share.
- A shared failure points at the update or a common setting; a single device points at that device.
- Common causes: low disk space, pending restart, damaged files, blocking software and no route to Microsoft.
- Logs and the official error code list tell you which area to investigate.
- Repair gently first, then DISM before SFC, and record every fix.

### Key terms

- **Pending restart**: a state where an earlier change needs a reboot before more updates can install.
- **Component store**: the Windows folder (WinSxS) that holds the files used for servicing.
- **DISM**: a tool that repairs the Windows image and its component store.
- **SFC**: System File Checker, a tool that checks and repairs protected system files.
- **Release health**: Microsoft's published list of known issues with Windows updates.
