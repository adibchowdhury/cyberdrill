# Module 80: Modern Update Management

Patching used to mean a WSUS server, an approval list and a hope that every PC could reach the office network. Today many devices work from home, join through Microsoft Entra ID and are managed from the cloud. Microsoft provides cloud-based ways to control updates for them, and for servers that sit in Azure or are connected through Azure Arc. This module covers Windows Update for Business, Windows Autopatch, Azure Update Manager, how to build update rings, and how to find and fix updates that fail.

## Lesson 1: Windows Update for Business

**Windows Update for Business** is not a server you install. It is a set of policies that tell Windows clients how to use Windows Update directly from Microsoft, instead of getting updates from an internal WSUS server. You set the policies with Intune, Group Policy or a configuration service provider (CSP), and the device does the rest.

### Key ideas
- The device downloads updates **from Microsoft**, not from your network. You control *when* it installs them and *which* it installs, not where the files come from.
- Updates fall into categories you can control separately: **quality updates** (monthly security and bug fixes), **feature updates** (a new Windows version), **driver updates** and **Microsoft product updates**.
- A **deferral** delays an update after Microsoft releases it. A quality update can be deferred for a number of days and a feature update for longer. A deferral gives you time to test before the update reaches users.
- A **deadline** is the opposite: the latest date by which an update must be installed. After the deadline, Windows installs and restarts the device even if the user kept postponing it. A **grace period** gives users a short extra window after a restart is required.
- A **feature update policy** can pin a device to a specific Windows version until you decide to move it, instead of using a plain deferral.
- **Active hours** tell Windows when the user is likely working, so it avoids restarting then.
- Windows Update for Business needs the device to reach Microsoft's update endpoints over the internet. It does not give you a local cache. For sites with poor links, **Delivery Optimization** lets devices share downloaded pieces with each other.

### In practice
- In the Intune admin center, **Devices > Windows > Update rings for Windows 10 and later** creates a ring with the deferral, deadline and restart settings. **Feature updates for Windows 10 and later** pins the Windows version.
- On a single machine you can see which policies applied in **Settings > Windows Update > Advanced options**, which shows a note when your organisation manages updates.
- You can check the policy values on the device:

```powershell
Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\PolicyManager\current\device\Update"
```

- Windows Update for Business suits laptops and desktops that are roaming. Domain controllers and other servers normally use a different tool, covered later in this module.

### Common mistakes
- Setting both WSUS and Windows Update for Business policies without understanding which wins. A device that has a WSUS server configured can ignore parts of the cloud policy, so decide which source you intend each device to use.
- Using a very long deferral as the only protection. Deferring everything for months leaves devices exposed to known vulnerabilities.
- Setting a deadline of zero days with no grace period, so users lose unsaved work to a surprise restart.
- Assuming Windows Update for Business reports compliance by itself. You need a reporting source such as Intune or Update Compliance to see what actually installed.

### Key terms
- **Windows Update for Business**: policies that control how clients get updates directly from Microsoft.
- **Quality update**: a regular security and reliability update for the installed Windows version.
- **Feature update**: an update that moves a device to a new Windows version.
- **Deferral**: a delay between Microsoft releasing an update and the device installing it.
- **Deadline**: the date by which an update must be installed and the device restarted.

## Lesson 2: Windows Autopatch

Windows Update for Business gives you the controls. **Windows Autopatch** gives you a managed service on top of them. Microsoft sets up the update rings, watches the results and pauses a rollout when it sees problems, so a small IT team does not have to run the process by hand.

### Key ideas
- Autopatch manages updates for **Windows**, **Microsoft 365 Apps**, **Microsoft Edge** and **Teams**. It builds on Intune and Windows Update for Business, so devices must be managed by Intune.
- Devices are placed into **groups**, usually called **rings**, which receive each update in order. The first ring is a small **test** group. Later rings receive the update after a set number of days, with the last ring covering the broad population.
- Autopatch **monitors** how updates install. If the data show problems in a ring, Autopatch can **pause** or roll back the release so the next ring does not receive it.
- You choose which devices register: by Microsoft Entra group, and you can move devices between rings when needed. Devices must meet the **prerequisites**, which include being Microsoft Entra joined (or hybrid joined), enrolled in Intune and running a supported edition of Windows.
- You keep control of your own risk. You decide which groups form the test ring and can exclude special devices, such as a kiosk that must never restart mid-day.
- Licensing matters: Autopatch is included with certain Windows and Microsoft 365 enterprise subscriptions. Check the current licence requirements before promising it to a customer.
- The **Windows Autopatch** blade in the Intune admin center shows release status, device readiness and update reports.

### In practice
- Plan the test ring first. Put a few IT staff and a few volunteers from different departments in it, using devices that cover your typical hardware.
- Review the readiness page after registering devices. It lists devices that cannot be updated, for example because they lack a required setting, and tells you what to change.
- Compare the work: with WSUS you approved each update by hand. With Autopatch you review the release schedule and exceptions, and step in only for the cases that need judgement.
- Keep a record of devices you excluded and why, so an exclusion does not become a permanent gap.

### Common mistakes
- Registering every device in one go, including servers and special-purpose machines, before testing with a small group.
- Treating Autopatch as a replacement for knowing your estate. It manages what you enrol, and an unregistered device is still your responsibility.
- Leaving the test ring empty or filled with devices nobody uses, so problems are never detected.
- Ignoring readiness warnings, which later show up as devices stuck on an old build.

### Key terms
- **Windows Autopatch**: a Microsoft service that automates update rings and release monitoring for Intune-managed devices.
- **Ring**: a group of devices that receives an update at a set point in a rollout.
- **Test ring**: the first, small ring that receives each update before anyone else.
- **Readiness**: the checks that show whether a device can be managed by Autopatch.
- **Pause**: stopping a release from reaching later rings when problems appear.

## Lesson 3: Azure Update Manager

Windows Update for Business and Autopatch are for client devices. Servers need a different tool, because you often must patch them in a set order, in a maintenance window, and report on the result. **Azure Update Manager** patches Windows and Linux servers that run in Azure, and servers outside Azure that are connected through Azure Arc.

### Key ideas
- Azure Update Manager is a feature of Azure with no agent of its own to install. For Azure virtual machines it uses the machine's existing guest agent. For on-premises or other-cloud servers, the server must first be **Azure Arc-enabled**.
- **Assessment** checks which updates a server is missing. It can run on a schedule (**periodic assessment**) or on demand.
- **One-time update** installs updates now on chosen machines. This is useful for an emergency fix.
- **Maintenance configurations** schedule recurring patching: which machines, which update classifications (such as Critical and Security), a start time and duration, and what to do about reboots.
- Machines are picked into a configuration by **dynamic scope**, a rule based on subscription, resource group, location or tags. A new server with the right tag joins the schedule without anyone editing it.
- The **update classifications** include Critical, Security, Update Rollups, Feature Packs, Service Packs, Definition and Updates. Choose the ones your policy needs.
- **Reboot settings** decide whether Azure Update Manager restarts the server when needed, never restarts it, or restarts only if required.
- **Azure Policy** can force periodic assessment on all machines, so a server you forgot about still reports.

### In practice
- Tag servers by patch group, for example `PatchGroup=Wave1` for a test server and `PatchGroup=Wave2` for the rest, and build one maintenance configuration for each group.
- Start with assessment only. Turn on installation after you have seen what the reports say.
- Pick a maintenance window that finishes with room to spare. If the window ends before the updates finish, the remaining updates wait for the next run.
- For clustered servers, patch one node at a time. Do not schedule all nodes in a failover cluster in the same window.
- The overview page under **Azure Update Manager** in the portal shows machines that need updates, machines without recent assessment, and the history of past runs.

### Common mistakes
- Connecting servers to Arc but never enabling assessment, so the portal shows nothing useful.
- Scheduling every server in one window, including domain controllers and both nodes of a cluster.
- Allowing automatic reboots on servers that need an application owner to restart services in the right order.
- Forgetting that servers still using WSUS or another source may need that source configured to offer the updates.

### Key terms
- **Azure Update Manager**: an Azure service for assessing and installing updates on servers.
- **Assessment**: a check of which updates a machine is missing.
- **Maintenance configuration**: a schedule and scope for patching.
- **Dynamic scope**: a rule that selects machines for a schedule by tag, location or resource group.
- **Update classification**: a category of update, such as Critical or Security.

## Lesson 4: Update rings

A **ring** is a group of devices that gets an update at the same time. Rings turn "install this on everyone" into a staged rollout where each group acts as a safety check for the next.

### Key ideas
- The idea is the same on every tool: a few devices get the update first, then more, and the final ring covers everything else. Problems are found while few people are affected.
- A common design uses three or four rings: **Test or IT**, **Pilot**, **Broad** and sometimes **Critical** or **VIP** for devices where downtime is costly.
- Ring membership should follow a **real risk difference**, not just alphabet order. The test ring should have varied hardware and software. The last ring holds systems where you want the most confidence before they change.
- Between rings, define a **soak time** (how long to watch before moving on) and a **go or no-go check**: the number of help desk tickets, failed installs and application complaints that would make you stop.
- With **Windows Update for Business**, each ring is an Intune update ring policy assigned to a group, with a different deferral. With **Autopatch**, the service defines rings for you. With **Azure Update Manager**, rings are different maintenance configurations using tags.
- Use **groups** rather than individual devices. A Microsoft Entra group, dynamic when possible, keeps membership up to date as people join and leave.
- **Exclusions** need a written reason and an owner, for example a lab PC that runs a certified application which needs a specific build.

### In practice
- A small organisation with 200 laptops might use: Ring 0, ten IT staff, deferral of 0 days; Ring 1, fifty pilot users from each department, deferral of 7 days; Ring 2, everyone else, deferral of 14 days; with a 5-day deadline in each ring.
- After the monthly quality update, watch ring 0 for a few days. If the failure rate is normal and no new tickets appear, let ring 1 install. Repeat for ring 2.
- Write the go or no-go criteria down before patch day so the decision is not made under pressure.
- For servers, mirror the idea: a test server, then non-critical servers, then business-critical servers.

### Common mistakes
- Making the first ring so large that a bad update affects hundreds of people.
- Using one ring for everyone and calling it staged.
- Moving to the next ring on a fixed date regardless of problems, because nobody looked at the results.
- Putting every executive or every member of one department in the same ring, so one issue affects a whole team at once.

### Key terms
- **Update ring**: a group of devices that receives updates at a defined point in a rollout.
- **Soak time**: the time you watch a ring before moving the update on.
- **Go or no-go check**: the criteria for continuing or stopping a rollout.
- **Pilot**: a ring of real users that tests an update before wide release.
- **Exclusion**: a device deliberately kept out of a ring, with a reason.

## Lesson 5: Report and fix update failures

Even with careful rings, some updates fail. The skill is finding which devices failed, why, and fixing the cause rather than just retrying.

### Key ideas
- Start with the **reports**. Intune shows update ring status and per-device results. Autopatch shows release health. Azure Update Manager shows history for each machine with the error for failed installs. Pull the failures into one list first.
- Look for **patterns**. If one update fails on many devices, suspect the update or a shared setting. If one device fails on every update, suspect that device: disk space, a corrupted component store, or a stuck servicing stack.
- Common causes of install failure are **low disk space**, **pending restart** from an earlier update, **corrupted system files**, **third-party security software** blocking the install and **no access to the update source**, such as a proxy or firewall blocking Microsoft endpoints.
- Windows records every install attempt in the **Windows Update log** and in the event log under **Microsoft-Windows-WindowsUpdateClient/Operational**. The error codes there, such as `0x80070002` (file not found) or `0x800f0922` (a servicing problem), point to the area to investigate.
- Built-in repair tools: the **Windows Update troubleshooter**, `DISM /Online /Cleanup-Image /RestoreHealth` to repair the component store and `sfc /scannow` to repair system files.
- For clients, a **device restart** and a **sync** with the management service often clears a stuck state. For servers, check the maintenance window and reboot settings first.
- A **known issue** from Microsoft may be the real cause. The Windows release health page lists known issues and workarounds. If an update is the problem, pause the rollout or use a **rollback** option rather than uninstalling it from every device by hand.

### In practice
Gather the evidence on a failing device:

```powershell
Get-WindowsUpdateLog
Get-WinEvent -LogName "Microsoft-Windows-WindowsUpdateClient/Operational" -MaxEvents 20 |
    Select-Object TimeCreated, Id, Message
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-PSDrive C
```

If the component store is damaged, repair it, then retry:

```powershell
DISM /Online /Cleanup-Image /RestoreHealth
sfc /scannow
Restart-Computer
```

Then record what you found: the error code, the cause and the fix, so the next technician does not start from zero. For the project in this module, the devices that failed to patch are listed with the reason for each failure.

### Common mistakes
- Re-running the same update many times without reading the error.
- Uninstalling an update everywhere because one device failed.
- Skipping the pending restart check, which blocks the next install.
- Fixing a failure on one device and not asking whether others have the same cause.
- Not keeping a record of the fix, so the same problem is solved again next month.

### Key terms
- **Pending restart**: a state where an earlier change needs a reboot before more updates can install.
- **Component store**: the Windows folder (WinSxS) that holds the files used for servicing.
- **DISM**: a tool that repairs the Windows image and its component store.
- **SFC**: System File Checker, a tool that repairs protected system files.
- **Release health**: Microsoft's published list of known issues with Windows updates.
