# Module 48: Enterprise Patch Management

Every month Microsoft ships fixes for security holes and bugs, and every month a few of them break something. A patch process is how an organisation gets the fixes without the breakage: it knows what kinds of updates exist, controls which machines get which update and when, tries each update on a few machines first, and can prove afterwards that everything is patched. This module follows one example, a company whose shipping app broke after last month's updates, and builds a process with a WSUS server called HQ-UPD01 and three testing rings.

## Lesson 1: Update types and cadence

Not every update is the same size or the same risk. Knowing the types lets you decide how fast each one should move.

### Key ideas
- **Security updates** fix vulnerabilities. They are the most urgent type, because attackers read the same release notes you do and start using fixed flaws quickly.
- **Cumulative updates** are the normal monthly package for Windows. Each one contains everything from earlier months, so a machine only needs the latest one to be current. Microsoft releases the main monthly set on the second Tuesday of the month, known as **Patch Tuesday**.
- **Definition updates** refresh antivirus signatures. They arrive many times a day, are small, and rarely cause problems.
- **Feature updates** move a client to a new version of Windows. They are large, change behaviour, and need real testing. Windows Server uses a different model, with long-term servicing releases that get monthly cumulative updates but no frequent feature changes.
- **Out-of-band updates** are released outside the monthly schedule to fix a serious problem. Treat them as urgent, then check them like any other update.
- **Driver and firmware updates** come from hardware vendors. They need the same testing as any other change, and a bad one can stop a machine booting.
- A good cadence is a written rule: "Test ring the same week, pilot a few days later, everyone else within a week or two of that, and emergency fixes within days." The exact numbers are a business decision, but they must exist and be written down.

### In practice
- See what a machine has installed:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
```

- Check the operating system build, which tells you which monthly update level the machine is at:

```powershell
Get-ComputerInfo -Property WindowsProductName, OsVersion, OsBuildNumber
```

- Put Patch Tuesday in the team calendar, and put the next two steps beside it: when the test ring gets the update, and when you decide whether to go on.
- Read the release notes for known issues before approving anything. They list problems Microsoft already knows about.

### Common mistakes
- Treating every update as equally urgent, or equally safe.
- Having no written cadence, so each month's patching is decided in a hurry.
- Skipping updates for months because "it works". The next cumulative update then covers many months of change at once.
- Forgetting drivers and firmware, which sit outside Windows Update on many servers.

### Key terms
- **Cumulative update**: a monthly package that includes all earlier fixes.
- **Patch Tuesday**: the second Tuesday of each month, when Microsoft releases its regular updates.
- **Feature update**: an update that moves Windows to a new version.
- **Out-of-band update**: an update released outside the normal monthly schedule.

## Lesson 2: WSUS

**Windows Server Update Services (WSUS)** is a server role that downloads updates from Microsoft once and lets you decide which of your computers install them. Without it, every machine downloads its own updates directly from Microsoft with no central approval. Microsoft has announced that WSUS is no longer getting new features, but it is still supported and widely used, and its ideas carry over to other tools.

### Key ideas
- WSUS downloads the **metadata** (the description of each update) and can store the update files locally. Clients ask your server what is approved, then fetch the files from it, which saves internet bandwidth.
- You choose which **products** (for example Windows Server 2022 or Windows 11) and **classifications** (security, critical, definition and so on) to synchronise. Fewer choices mean a smaller database and less storage.
- **Computer groups** are collections of machines inside WSUS. You approve each update for a group, not for the whole company.
- An update is only installed once it is **approved**. Unapproved updates are never offered to clients.
- WSUS needs a content disk with plenty of free space and a database. It listens on TCP **8530** (HTTP) and **8531** (HTTPS). Use HTTPS in production.
- Clients are pointed at the server with Group Policy: **Computer Configuration > Administrative Templates > Windows Components > Windows Update > Specify intranet Microsoft update service location**. Setting **Enable client-side targeting** in the same place puts each machine in a named WSUS group automatically. This only works if the server allows it: create the groups first, then in the WSUS console open **Options > Computers** and choose **Use Group Policy or registry settings on computers**. The default, **Use the Update Services console**, ignores the policy. The group name in the policy must match the WSUS group name exactly.
- Old and superseded updates build up. Run the cleanup wizard regularly, or the database and disk grow until the console becomes slow.

### In practice
- Install the role, then run the post-install step to tell WSUS where to keep its content:

```powershell
Install-WindowsFeature -Name UpdateServices -IncludeManagementTools
& "C:\Program Files\Update Services\Tools\wsusutil.exe" postinstall CONTENT_DIR=D:\WSUS
```

- Connect to the server from PowerShell and see its state:

```powershell
$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530
$wsus.GetSubscription().GetSynchronizationStatus()
Get-WsusClassification
```

- Start a synchronisation, then confirm the products and classifications you chose are the only ones listed.
- Check on a client that it uses the server and is reporting back:

```cmd
gpresult /r /scope computer
```

- Clean up on a schedule:

```powershell
Invoke-WsusServerCleanup -CleanupObsoleteUpdates -CleanupUnneededContentFiles -DeclineSupersededUpdates
```

### Common mistakes
- Synchronising every product and classification, which fills the disk.
- Placing WSUS content on the C: drive.
- Never running the cleanup, then watching the console time out.
- Approving updates for "All Computers", which skips the testing you planned.
- Leaving clients on HTTP across a network you do not fully control.

### Key terms
- **WSUS**: the Windows Server role that manages update approval and distribution.
- **Computer group**: a set of machines in WSUS that updates are approved for.
- **Approval**: the decision that lets a group install an update.
- **Classification**: the category of an update, such as Security or Definition.
- **Client-side targeting**: machines placing themselves in a WSUS group by Group Policy.

## Lesson 3: Updates with Configuration Manager

**Microsoft Configuration Manager** (often still called by its older name, SCCM or ConfigMgr) is a larger management product for endpoints. It does not replace WSUS's update catalogue: it uses a WSUS server behind the scenes, but adds scheduling, automation and reporting on top. Many large organisations patch through it.

### Key ideas
- Configuration Manager uses a **software update point (SUP)**, a site role that works with WSUS to synchronise update metadata. You do not approve updates in the WSUS console when Configuration Manager manages them.
- You group machines into **collections**, and deploy updates to a collection rather than to a WSUS group.
- An **update group** is a set of updates you deploy together. A **deployment package** holds the update files that clients download from distribution points.
- An **automatic deployment rule (ADR)** creates the monthly update group for you from criteria such as "security updates, released in the last month, for Windows 11". The rule can run on a schedule that follows Patch Tuesday.
- **Maintenance windows** limit when a collection may install updates and restart, so servers patch at night and not during business hours.
- Deployments can be **available** (the user chooses when to install) or **required** (installed by a deadline, with restarts handled as configured).
- Clients report their update status back, which is what makes compliance reporting possible.

### In practice
- A typical monthly flow: the ADR creates a new update group after Patch Tuesday, deploys it to the test collection with no delay, and a later rule or an administrator deploys the same group to the pilot and broad collections on their own schedules.
- Check an update's state on a client from PowerShell, using the Configuration Manager client's WMI classes:

```powershell
Get-CimInstance -Namespace root\ccm\clientsdk -ClassName CCM_SoftwareUpdate |
  Select-Object Name, EvaluationState, Deadline
```

- Set server collections to a maintenance window that matches the business's agreed patch night.
- Keep exceptions on a short, written list, such as a medical device that must not restart automatically.

### Common mistakes
- Approving updates in WSUS directly while Configuration Manager manages the same server.
- Deploying to a collection with no maintenance window and restarting a server in the middle of the day.
- Building ADRs that approve everything with no testing step in front.
- Never cleaning up expired updates, so deployment packages grow without limit.

### Key terms
- **Software update point (SUP)**: the Configuration Manager role that synchronises updates through WSUS.
- **Collection**: a group of devices or users used as a target.
- **Automatic deployment rule**: a rule that builds and deploys update groups on a schedule.
- **Maintenance window**: the time period when updates may install and restart machines.
- **Required deployment**: an update installed by a set deadline.

## Lesson 4: Deployment rings

A **ring** is a group of machines that receive an update at the same stage. The idea is simple: send each update to a small, tolerant group first, watch for problems, and only then send it wider. A bad update then harms five computers, not five hundred.

{{visual:patch-deployment-rings}}

### Key ideas
- A common design has three rings: **Test** (a handful of machines run by IT), **Pilot** (a broader, representative group) and **Broad** (everyone else). Larger organisations add more.
- The rings are separated by **approval delays**: Test gets the update on day 0, Pilot a few days later, Broad about a week after that. The delay is the time you have to notice a problem.
- The Pilot ring must contain the machines that run your **critical applications**. If the shipping app runs on 8 PCs, some of those 8 belong in Pilot, so a break shows up there first.
- Put a few different hardware models and user types in the early rings, so a driver or a software conflict has a chance to appear.
- Decide in advance what counts as a failed ring: a boot failure, a crashed key application, a help desk ticket spike. Have one named person with the authority to **stop the rollout**.
- Servers should use their own rings, with the least critical servers first, and a maintenance window.
- Windows Update for Business (set by Group Policy or Intune) gives you a similar deferral model for clients without a WSUS server, using **deferral periods** for quality and feature updates.

### In practice
- Create the groups and decide membership with Group Policy targeting. Create the three groups in WSUS:

```powershell
$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530
foreach ($name in 'Test','Pilot','Broad') { $wsus.CreateComputerTargetGroup($name) | Out-Null }
```

- Set one **Enable client-side targeting** policy per ring, each linked to the right organisational unit or filtered by a security group, with the matching group name. Remember the server-side switch: in the WSUS console, **Options > Computers > Use Group Policy or registry settings on computers**. Without it the policy is ignored and no machine joins a ring.
- Approve on the schedule, one ring at a time. For example, security updates for Test straight away:

```powershell
Get-WsusUpdate -Classification Security -Approval Unapproved -Status FailedOrNeeded |
  Approve-WsusUpdate -Action Install -TargetGroupName 'Test'
```

- Three days later, after a clean check, approve the same updates for `Pilot`, and a week after that for `Broad`. If you use automatic approval rules instead, set the delay on the rule.
- Write the rollback step: for a bad cumulative update, you uninstall it from the affected machines and decline it in WSUS so it is not offered again.

### Common mistakes
- Making the Test ring so unlike the company that it never finds a problem.
- Leaving the line-of-business application machines out of Pilot.
- Moving to the next ring on a calendar date without looking at whether the last ring was healthy.
- Giving the most important server its patches before any other server.
- No named person, so nobody has the authority to pause a rollout.

### Key terms
- **Ring**: a stage in a staged rollout.
- **Deferral**: a delay before a machine receives an update.
- **Rollback**: removing an update that causes problems.
- **Critical application**: software the business cannot work without.

## Lesson 5: Report compliance

Patching is only finished when you can show it. **Compliance** is the share of machines that have every update they need, and reporting it tells you where the process fails and gives auditors evidence.

### Key ideas
- A machine is **compliant** when no approved update is missing. It is **non-compliant** when an approved update is **needed** or has **failed**, and it is **unknown** when the machine has not reported recently.
- Unknown machines matter as much as failed ones. A laptop that has not reported for 60 days may be missing every update.
- A report should answer three questions: what percentage of machines are current, which ones are not and why, and how long the gap between release and install was.
- Common causes of non-compliance are pending restarts, machines that are off or off the network, a full disk, a broken update client, a firewall blocking the server, and a policy that was never applied.
- Separate the report for **servers** and **workstations**, since they have different targets and different maintenance windows.
- Keep each month's report. A trend over several months shows whether the process is getting better.

### In practice
- In the WSUS console, open **Reports**, choose **Update Status Summary** or **Computer Status Summary**, and filter by computer group. You can also export the result.
- From PowerShell, list computers that still need updates and when they last reported:

```powershell
$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530
Get-WsusComputer -UpdateServer $wsus -ComputerUpdateStatus FailedOrNeeded |
  Select-Object FullDomainName, LastReportedStatusTime |
  Sort-Object LastReportedStatusTime
```

- On one machine, force it to look for updates and report, then find the problem if it will not:

```cmd
usoclient StartScan
```

```powershell
Get-WindowsUpdateLog
```

`Get-WindowsUpdateLog` merges the update client's trace files into a readable log on the desktop.

- For the shipping-app incident, the finished process's report shows: machines per ring, the percentage compliant in each, the machines still failing, and the date each ring received the update. Keep it with the written cadence so the next incident starts from facts.
- Put exceptions in the report with an owner and an expiry date. An exception without an end date becomes permanent.

### Common mistakes
- Reporting only the machines that checked in, which hides the ones that did not.
- Counting a machine as patched while it still waits for a restart.
- Chasing the percentage up by declining the updates that fail.
- Producing the report once and never again.

### Key terms
- **Compliance**: the share of machines that have all the updates they need.
- **Needed**: an update the machine requires but has not installed.
- **Pending restart**: an installed update that is not active until the machine restarts.
- **Exception**: an agreed, documented reason a machine is not patched on schedule.

## Lesson 6: Moving from WSUS to modern update management

Microsoft announced in September 2024 that WSUS is **deprecated**. It is still supported and still ships with Windows Server 2025, but it gets no new features, and Microsoft points customers to cloud-based update management. You will keep meeting WSUS for years, so the skill is not "replace it everywhere now". It is knowing what the modern options are, how a machine decides where to get updates from, and how to move groups of machines in safe steps.

### Key ideas
- **Windows Update for Business** is not a server you install. It is a set of policies (Group Policy, Intune or CSP settings) that make clients get updates straight from Windows Update, using deferral periods and deadlines that work like your rings.
- **Intune update rings** and **feature update policies** deliver those same settings to managed devices from the cloud. **Windows Autopatch** goes further and runs the ringed rollout for you for Microsoft 365 licensed organisations.
- **Azure Update Manager** patches servers, in Azure and on-premises machines connected through Azure Arc, with scheduled maintenance windows. It is the usual modern answer for servers, not for client PCs.
- A machine gets updates from one **scan source** at a time. If a WSUS policy is still applied, the machine scans against WSUS even when you also set Windows Update for Business policies. The mismatch is a classic cause of "the policy is set but nothing happens".
- Group Policy and Intune both offer a policy to choose the scan source separately for quality updates, feature updates, driver updates and other Microsoft products. This lets you move one update type at a time.
- Move in **waves**, the same way you roll out an update: a pilot group first, then a broader one, and the WSUS-only machines last.
- Plan for the machines that cannot move: air-gapped or disconnected networks, and servers with strict change control, may keep WSUS or use a different tool for years.

### In practice
- Inventory first. Find out which machines are domain-joined only, hybrid joined or cloud joined, and which policies currently set their update source:

```powershell
Get-WindowsUpdateLog   # builds a readable WindowsUpdate.log on the machine
reg query "HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate"
```

- Look at `WUServer` in that registry key. If it holds your WSUS address, the machine is still pointed at WSUS by policy.
- Build the new policy set for a pilot group only: quality update deferral, feature update deferral, and a deadline with a grace period before the forced restart. Keep the same ring names you already use (Test, Pilot, Broad) so people and reports stay familiar.
- Decide the scan source for the pilot group. A common stepping stone is to leave updates on WSUS while moving another category, such as Microsoft 365 apps or drivers, to the cloud, then move the rest after it behaves.
- Check that the pilot machines can reach the Windows Update and Delivery Optimization endpoints through your firewall and proxy. A blocked endpoint looks like "no updates found".
- For servers, onboard them to Azure Arc if they are not in Azure, then create a maintenance configuration in Azure Update Manager with a schedule, and check the assessment results before the first scheduled install.
- Keep WSUS running until the last group moves. Use its compliance report and the new reports side by side for a cycle, and only retire the server when the numbers match.

### Common mistakes
- Setting new update policies without removing the old WSUS policy, so the machine silently keeps scanning WSUS.
- Moving every machine in one weekend, so a policy mistake reaches the whole company at once.
- Forgetting the firewall and proxy rules for the cloud update endpoints.
- Treating servers like laptops: servers need maintenance windows and a tested rollback.
- Switching WSUS off before the reports confirm every group is getting updates from the new source.

### Key terms
- **Deprecated**: still supported, but receiving no new features and not recommended for new designs.
- **Windows Update for Business**: policy-based update control that uses Windows Update directly.
- **Windows Autopatch**: a Microsoft service that manages update rings for enrolled devices.
- **Azure Update Manager**: Azure's service for scheduling and tracking updates on servers.
- **Scan source**: where a machine looks to find out which updates it needs.
