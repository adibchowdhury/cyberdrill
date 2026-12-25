# Module 48: Enterprise Patch Management

Every month Microsoft ships fixes for security holes and bugs, and every month a few of them break something. A patch process is how an organisation gets the fixes without the breakage: it knows what kinds of updates exist, controls which machines get which update and when, tries each update on a few machines first, and can prove afterwards that everything is patched. This module follows one example, Fabrikam Logistics, a company whose shipping app broke after last month's updates. Fabrikam has about 300 computers and builds a process with a WSUS server called HQ-UPD01 and three testing rings. The names are examples.

## Lesson 1: Update types and cadence

Last month, Fabrikam's help desk arrived on a Wednesday to find the shipping desk unable to print labels. The cause was a monthly update that had installed overnight on every computer at once. Nobody had tried it first, nobody had decided when it should arrive, and nobody could say quickly which machines had it. Patching is not "turn updates on". It is a routine with decisions in it, and the first decision is what kind of update you are looking at, because the kinds differ in size, urgency and risk. This lesson names the kinds of update you will meet, explains Microsoft's monthly rhythm, and shows how to turn that into a written cadence for your own organisation.

### Why unpatched machines are a risk

Software has mistakes in it, and some of those mistakes let an attacker take over a computer. When Microsoft fixes such a mistake, it publishes a description of the flaw along with the fix. That helps administrators decide how urgent the fix is, but it also tells attackers exactly where to look. People who write attack tools study each month's fixes and, in many cases, have working code for the worst flaws within days. A computer that is a month behind is not merely missing improvements. It may be running software with a published, well-understood hole. This is why patching is a security job and not just housekeeping.

The opposite risk is just as real. An update changes files on thousands of computers at once, and your business software was written against the old files. Occasionally the two do not agree, which is what happened to Fabrikam's label printing. A good patch process manages both risks together: it moves quickly enough that attackers do not get long, and carefully enough that a bad update harms a few machines and not all of them.

### The kinds of update

**Security updates** fix vulnerabilities. They are the most urgent kind, and the one most worth moving quickly on. **Cumulative updates** are the normal monthly package for Windows. "Cumulative" means each one contains everything from the earlier months, so a machine needs only the latest one to be fully current, and you do not have to install a year of updates in order. A cumulative update usually combines security fixes with ordinary bug fixes.

**Definition updates** refresh the signatures that antivirus software uses to recognise malware. They arrive very often (many organisations deploy them daily), are small, and rarely cause trouble, so it is normal to approve them automatically. **Feature updates** move a Windows client to a new version, with new behaviour and settings. They are large and can change how things work, so they need real testing. Windows Server follows a different model: Server releases get monthly cumulative updates, but no frequent feature changes.

**Out-of-band updates** are released outside the normal monthly schedule, usually because a serious flaw is being attacked or a previous update caused a serious problem. Treat them as urgent, and still check them as you would any other update. Finally, **driver and firmware updates** come from hardware makers, often outside Windows Update. They deserve the same testing as everything else, because a bad firmware update can stop a computer starting at all.

### Patch Tuesday and the monthly rhythm

Microsoft releases its regular monthly security updates on the second Tuesday of every month, commonly called **Patch Tuesday** (it is an informal name, not an official product term). Updates can also be released at other times. Because the date is predictable, you can plan around it. Administrators typically mark Patch Tuesday in the team calendar and put the next steps next to it: the day the first test machines get the update, the day the team reviews the results, and the day the rest of the company follows.

Before approving anything, read the release notes. Microsoft lists known issues there, meaning problems it already knows about, sometimes with a workaround. Ten minutes of reading can tell you that a particular update affects print servers or a certain driver, which is exactly the kind of fact that would have saved Fabrikam's shipping desk.

### Turning it into a written cadence

A **patch cadence** is your organisation's rule for how quickly each kind of update reaches each kind of machine. It needs to be written down and agreed by the people who own the business risk, not decided in a hurry each month. Fabrikam's might read: "Test machines get cumulative updates the day after Patch Tuesday. The pilot group gets them three days later if the test machines are healthy. Everyone else gets them within two weeks of release. Out-of-band security fixes for flaws that are being attacked go to all rings within three days. Servers patch in their monthly maintenance window."

The exact numbers are a business decision. A hospital may accept a slower pace for equipment that cannot be rebooted, and an online shop may demand a faster one. What matters is that numbers exist, that people can see them, and that you can later measure yourself against them, which Lesson 5 returns to.

### In practice

- See what a machine has installed. `Get-HotFix` lists installed updates, and sorting by date shows the newest first:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
```

The `HotFixID` column shows names like `KB5000000` (an example), which you can look up in the release notes. `Get-HotFix` reads the `Win32_QuickFixEngineering` class, which lists only updates delivered through Component Based Servicing (CBS). It does not list updates installed by Windows Installer (MSI) or every update that came from Windows Update, so a missing entry is a reason to check further and not proof that an update is absent.
- Check the Windows build, which tells you the monthly update level the machine is at. The build number rises with each cumulative update:

```powershell
Get-ComputerInfo -Property WindowsProductName, OsVersion, OsBuildNumber
```

- Put Patch Tuesday in the team calendar, and put the next steps beside it: when the test ring gets the update, and when you decide whether to go on.
- Read the release notes for known issues before approving anything.

### Common mistakes

- Treating every update as equally urgent, or equally safe.
- Having no written cadence, so each month's patching is decided in a hurry.
- Skipping updates for months because "it works". The next cumulative update then covers many months of change at once, and the machine was exposed in the meantime.
- Forgetting drivers and firmware, which sit outside Windows Update on many servers.

### Key ideas

- Fixes publish flaws as well as closing them, so delay gives attackers time. A careless rollout can also break your own software, so you manage both risks.
- Security, cumulative, definition, feature, out-of-band and driver updates differ in urgency and risk.
- A cumulative update contains all earlier fixes, so the latest one is enough.
- Patch Tuesday is the second Tuesday of the month. Plan the test, pilot and broad steps around it and read the release notes first.
- A written cadence, agreed with the business, makes patching predictable and measurable.

### Key terms

- **Cumulative update**: a monthly package that includes all earlier fixes.
- **Patch Tuesday**: the informal name for the second Tuesday of each month, when Microsoft releases its regular security updates.
- **Feature update**: an update that moves Windows to a new version.
- **Out-of-band update**: an update released outside the normal monthly schedule.
- **Patch cadence**: the written rule for how quickly each kind of update reaches each kind of machine.

## Lesson 2: WSUS

If all 300 of Fabrikam's computers download updates straight from Microsoft, three things go wrong. The same large files cross the internet link 300 times. Nobody can pause an update that looks risky, because each machine decides for itself. And nobody can say, without visiting each machine, who has what. **Windows Server Update Services (WSUS)** is a Windows Server role that solves all three. It downloads updates from Microsoft once, keeps them on your own server, and lets you decide which of your computers install which update. This lesson explains how it works, how to set it up, and how to point clients at it. Microsoft has stopped adding new features to WSUS (Lesson 6 covers what comes next), but it is still supported, it is widely used, and the ideas carry over to other tools.

### How WSUS works

WSUS has two jobs. First, it **synchronises** with Microsoft Update. It downloads the **metadata** (the description of each update: what it fixes, which products it applies to, and its category) and can also download the update files themselves and store them locally. Second, it answers clients. A client computer asks the server which updates are approved for it, installs those, and reports back what happened. Because clients fetch the files from your server, they do not each use the internet link, and the report they send is how you later see who is patched.

The key idea is **approval**. An update is only offered to clients once an administrator approves it, and approvals are made for groups of computers, not for the whole company at once. Updates you have not approved are never installed. This is what gives you control, and it is the foundation of the rings in Lesson 4.

### Choosing what to download

Microsoft publishes updates for a vast range of products, and downloading them all would fill your disk. During setup you choose three things. **Products** limit synchronisation to what you actually run, for example Windows Server 2022 and Windows 11. **Classifications** are the categories of update, such as security, critical, definition and feature. And **languages** limit downloads to those your computers use. Fewer choices mean a smaller database, less storage and faster synchronisation. The setup wizard lets you set a synchronisation schedule too; Microsoft's example is four synchronisations a day starting at 03:00.

WSUS needs a content disk with plenty of free space, and a database. It listens on TCP **8530** for HTTP and **8531** for HTTPS by default. Microsoft's documentation says you should use TLS (the encryption protocol behind HTTPS) to protect the update information. Be aware of how it works: WSUS encrypts the **metadata**, which tells clients what to install, and it does not require TLS for the update files. Those files are protected differently: each is digitally signed, and clients check the signature and a hash before installing. If an attacker altered the metadata in transit, they could trick clients into installing something harmful, which is why the metadata connection must be encrypted.

### Computer groups and approval

Inside WSUS, machines belong to **computer groups**. Two exist by default: All Computers and Unassigned Computers. You create your own, such as Test, Pilot and Broad. Microsoft's advice is to create at least one group to test updates before you deploy them more widely. You then approve each update for a group. Approving for All Computers means every machine gets it, which skips your testing, so avoid it for anything but definition updates.

There are two ways to put a computer in a group. With **server-side targeting**, the default, you move computers between groups yourself in the WSUS console. With **client-side targeting**, each computer puts itself in a group, using a Group Policy setting. The second scales better because new computers join the right group on their own.

### Pointing clients at the server

By default, computers use Windows Update on the internet. You change that with Group Policy, under **Computer Configuration > Administrative Templates > Windows Components > Windows Update**. The policy **Specify intranet Microsoft update service location** takes the address of your server in two boxes. Include the port, for example `https://wsus.contoso.com:8531` if you use HTTPS on the default port. On Windows 10 and 11 the policy sits under **Manage updates offered from Windows Server Update Service**.

For client-side targeting, you also set **Enable client-side targeting** and type the group name in **Target group name for this computer**. Two conditions catch people out. The groups must already exist, because you create them in the WSUS console even when clients join them by policy. And the server must allow it: in the console, open **Options > Computers** and choose **Use Group Policy or registry settings on computers**. If the server is left on its default, **Use the Update Services console**, it ignores the client policy. New computers appear in the console only after their first successful scan, usually within about 20 minutes.

### Keeping WSUS healthy

Over time WSUS collects old and superseded updates, and the database and disk grow until the console becomes slow. Running the cleanup on a schedule prevents this, and so does declining updates you will never need, such as updates for products you retired or for languages you do not use. The cleanup removes obsolete updates and the files nobody needs any more. Treat it as routine upkeep, like clearing a mailbox, and put it in the calendar so it does not depend on someone remembering that the console has become slow. It also helps to check the content disk's free space each month, because a full disk stops synchronisation without any dramatic warning.

### In practice

- Install the role, then run the post-install step to tell WSUS where to keep its content. Use a separate data disk (here D:), not C:

```powershell
Install-WindowsFeature -Name UpdateServices -IncludeManagementTools
& "C:\Program Files\Update Services\Tools\wsusutil.exe" postinstall CONTENT_DIR=D:\WSUS
```

`Install-WindowsFeature` adds the role, and `wsusutil postinstall` finishes setup and sets the content folder. The configuration wizard then runs from **Server Manager > Tools > Windows Server Update Services**.
- Connect to the server from PowerShell and look at its state:

```powershell
$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530
$wsus.GetSubscription().GetSynchronizationStatus()
Get-WsusClassification
```

`Get-WsusServer` returns an object for the server. The next line asks it whether synchronisation is running. `Get-WsusClassification` lists the classifications, so you can confirm that you chose only the ones you meant to.
- Check on a client that it picked up the policy and where it reports:

```cmd
gpresult /r /scope computer
```

Look for the WSUS Group Policy object in the applied list. Run `gpupdate /force` first if the policy is new.
- Clean up on a schedule:

```powershell
Invoke-WsusServerCleanup -CleanupObsoleteUpdates -CleanupUnneededContentFiles -DeclineSupersededUpdates
```

### Common mistakes

- Synchronising every product and classification, which fills the disk.
- Placing WSUS content on the C: drive.
- Never running the cleanup, then watching the console time out.
- Approving updates for "All Computers", which skips the testing you planned.
- Setting client-side targeting in Group Policy but leaving the server on its default targeting option, so the policy has no effect.
- Pointing clients at an `http://` address when you intended HTTPS, or leaving out the port.

### Key ideas

- WSUS downloads updates once and lets you approve them per computer group, so you control what installs and can see who is patched.
- Limit products, classifications and languages to what you use. Keep content on its own disk and run the cleanup regularly.
- Ports 8530 (HTTP) and 8531 (HTTPS) are the defaults. TLS protects the metadata, and each update file is checked by its signature and hash.
- Computer groups are created in the console. Clients join them by server-side or client-side targeting, and the server must be set to accept the policy.
- Group Policy points clients at the server, with the port in the address.

### Key terms

- **WSUS**: the Windows Server role that manages update approval and distribution.
- **Metadata**: the description of an update, such as what it fixes and which products it applies to.
- **Computer group**: a set of machines in WSUS that updates are approved for.
- **Approval**: the decision that lets a group install an update.
- **Classification**: the category of an update, such as Security or Definition.
- **Client-side targeting**: machines placing themselves in a WSUS group by Group Policy.

## Lesson 3: Updates with Configuration Manager

Fabrikam has grown to the point where WSUS alone strains. Patch nights need to start at different times for the warehouse servers and the office servers. The auditor wants a monthly report of exactly which machines are missing which updates. And the team is tired of approving the same set of updates by hand every month. **Microsoft Configuration Manager** (often still called by its older names, SCCM or ConfigMgr) is a larger management product that adds scheduling, automation and reporting on top of the update catalogue. Many large organisations patch through it. This lesson explains how it relates to WSUS and the parts you work with.

### How it relates to WSUS

Configuration Manager does not replace the WSUS update catalogue. It uses WSUS behind the scenes. A site role called the **software update point (SUP)** runs alongside WSUS, tells WSUS to synchronise with Microsoft Update, and copies the update metadata into the Configuration Manager database. From then on you do your work in the Configuration Manager console, not in the WSUS console. Microsoft's documentation says the software update point cannot be installed on a server that already serves as a standalone WSUS server or manages WSUS clients directly, so keep the two jobs apart: on a server that Configuration Manager manages, work in the Configuration Manager console and not in the WSUS console.

When the software update point is installed, clients receive a policy telling them that software updates are enabled, and they use the Windows Update Agent to scan against the WSUS server on the software update point. The results are reported back, which is what makes detailed compliance reporting possible.

### Collections, update groups and packages

Configuration Manager deploys to **collections**: groups of devices (or users) that you define, for example "All servers" or "Pilot laptops". A collection takes the place of a WSUS computer group and can be built by rules, such as "every computer in this organisational unit".

Updates are gathered into an **update group** (called a software update group), a set of updates that you deploy together. The update files themselves are held in a **deployment package**, a shared folder that Configuration Manager copies to its **distribution points**, the servers clients download from. After the files are on the distribution points, a deployment says "this update group, to this collection, with these settings".

### Automating the monthly cycle

The most useful feature for a busy team is the **automatic deployment rule (ADR)**. An ADR builds the monthly update group for you from criteria, for example "security updates and critical updates, for Windows 11 and Windows Server 2022, released in the last week". When the rule runs, it adds matching updates to an update group, downloads the files, copies them to distribution points, and deploys the group to the target collection. Microsoft's documentation describes using ADRs for the monthly Patch Tuesday updates and for definition updates. You schedule the rule to run shortly after Patch Tuesday.

ADRs fit naturally with rings. A common pattern is to point the rule at the test collection first, check the result, and then add further deployments for the pilot and broad collections, each with its own start time and deadline.

### Controlling when machines install and restart

Two ideas keep servers safe from badly timed restarts. A **deployment** can be **available**, meaning the user chooses when to install, or **required**, meaning it installs automatically by a **deadline**. For servers you almost always use required deployments with a deadline, because nobody is sitting at the console to click Install.

A **maintenance window** is a period that you attach to a collection when updates may install and restart machines. A deployment runs only if it fits inside the window, and by default restarts caused by a deployment are not allowed outside it. The deployment's deadline-behaviour setting can override this when you choose it, so check that setting before you rely on the window. Fabrikam's warehouse servers might have a window from 02:00 to 05:00 on Sundays. Restarts after installation can also be suppressed for servers, so a person decides when to reboot.

### How clients prove they are patched

Clients scan against the software update point on a schedule and report one of four states for each update. **Required** means the update applies and is not installed yet. **Installed** means it applies and is installed. **Not Required** means it does not apply to this machine. **Unknown** means the site has not received a state message from the machine, typically because the machine's scan did not succeed or because its state message has not yet been processed on the site server. Microsoft's documentation also notes that a machine shows as Required while it is waiting for a restart to finish an installation. Clients also re-evaluate their deployments regularly (every seven days by default) and reinstall an update that has gone missing.

### In practice

- A typical monthly flow: the ADR creates a new update group after Patch Tuesday and deploys it to the test collection. A person checks the test collection's results, and then the same group is deployed to the pilot and broad collections on their own schedules.
- Check an update's state on a client from PowerShell, using the Configuration Manager client's WMI classes. `Get-CimInstance` reads them, and `Select-Object` picks the useful columns:

```powershell
Get-CimInstance -Namespace root\ccm\clientsdk -ClassName CCM_SoftwareUpdate |
  Select-Object Name, EvaluationState, Deadline
```

`Name` is the update, `EvaluationState` is a number that shows where the client is in downloading and installing it, and `Deadline` is when it must install.
- Set server collections to a maintenance window that matches the business's agreed patch night, and confirm it on a test server before relying on it.
- Keep exceptions on a short written list, such as a medical device that must not restart automatically, with an owner for each.

### Common mistakes

- Approving updates in WSUS directly while Configuration Manager manages the same server.
- Deploying to a collection with no maintenance window and restarting a server in the middle of the day.
- Building ADRs that approve everything with no testing step in front.
- Never cleaning up expired updates, so deployment packages grow without limit.

### Key ideas

- Configuration Manager uses WSUS through a software update point and adds scheduling, automation and reporting. Manage updates in Configuration Manager, not in the WSUS console.
- Devices are grouped into collections. Updates are grouped into update groups, whose files are held in deployment packages on distribution points.
- An automatic deployment rule builds and deploys the monthly update group for you, and can feed the rings one after another.
- Required deployments install by a deadline. Maintenance windows limit when installation and restarts happen.
- Clients report Required, Installed, Not Required or Unknown for each update.

### Key terms

- **Software update point (SUP)**: the Configuration Manager role that synchronises updates through WSUS.
- **Collection**: a group of devices or users used as a target.
- **Update group**: a set of updates deployed together.
- **Automatic deployment rule**: a rule that builds and deploys update groups on a schedule.
- **Maintenance window**: the time period when updates may install and restart machines.
- **Required deployment**: an update installed by a set deadline.

## Lesson 4: Deployment rings

Back to the Wednesday morning when Fabrikam's label printing stopped. The update was fine for most of the world, and it was only wrong for one printer driver in one department. If it had reached five computers first, someone would have noticed within a day and the other 295 would never have had the problem. That is the whole idea of **deployment rings**. A ring is a group of machines that receive an update at the same stage. You send each update to a small, tolerant group first, watch what happens, and only then send it wider. A bad update harms five computers, not five hundred. This lesson shows how to design rings, move an update through them, and decide when to stop.

{{visual:patch-deployment-rings}}

Follow the diagram from the left: an update enters the first ring, and only moves to the next one after the check at the end of each stage.

### Designing the rings

A common design has three. **Test** is a handful of machines run by IT staff, who can cope with problems and know how to report them. **Pilot** is a broader group that represents the company: some people from each department. **Broad** is everybody else. Large organisations add more rings, but three is enough to start.

The rings are separated by **approval delays**. Test gets the update on day 0, Pilot a few days later, and Broad about a week after that. The gap is the time you have to notice a problem, so it must be long enough for people to use the update on a normal working day, including the end-of-month tasks if those matter. Fabrikam's shipping desk prints labels every morning, so a three-day gap before the broad ring would have been enough for that problem to show up.

### Who goes in which ring

The most important rule concerns **critical applications**, the software the business cannot work without. If the shipping app runs on 8 computers, some of them belong in Pilot, so that if the update breaks the app, it breaks it in front of a few people and not everyone. If Pilot contains only office laptops, it will not find the problem.

Variety matters in the early rings. Include different hardware models, because drivers and firmware differ between them. Include different kinds of user, such as someone in finance, someone on the warehouse floor and someone who travels. A Test ring made of identical, lightly used machines will pass every update, which looks reassuring and means nothing.

Servers use their own rings, with the least critical servers first and the most critical last, and always inside their maintenance windows. The domain controllers and database servers should not receive an update before a less important server has run it successfully.

### Deciding when to stop

A ring only protects you if someone looks at the result before the next ring starts. Decide in advance what counts as a failed ring: a machine that will not boot, a key application that crashes, or a jump in help desk calls. Write it down. Then name one person with the authority to **stop the rollout**. If nobody has that authority, the update proceeds on its calendar date because nobody wants to be the one who halts it.

Stopping is easy to say and needs a plan for the machines that already have the update. The **rollback** step is written in advance: uninstall the bad update from the affected machines, then **decline** it in WSUS (or remove it from the deployment) so it is not offered again. Remember that a cumulative update can sometimes be removed and sometimes not, so test the rollback in the Test ring too. A rollback you have never tried is the same kind of guess as a backup you have never restored. Record how long it took and which machines needed a restart, so that when you do need it under pressure, the steps and the time are already known.

### Rings without a WSUS server

If you do not use WSUS, **Windows Update for Business** gives you a similar model for Windows clients. (Microsoft Learn now calls this feature Windows Update client policies; the older name is still widely used.) It is a set of policies (set by Group Policy or Intune) that make clients get updates directly from Windows Update. Instead of approving an update for a group, you set **deferral periods** that delay quality and feature updates by a number of days (up to 30 days for quality updates and 365 days for feature updates), and you assign different deferrals to different groups. Lesson 6 covers it further. The principle is the same either way: the earliest ring takes the risk, and the later rings benefit from what it learned.

### In practice

- Create the three groups in WSUS from PowerShell. `CreateComputerTargetGroup` is a method on the server object, and `Out-Null` hides the output:

```powershell
$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530
foreach ($name in 'Test','Pilot','Broad') { $wsus.CreateComputerTargetGroup($name) | Out-Null }
```

- Set one **Enable client-side targeting** policy per ring, each linked to the right organisational unit or filtered by a security group, with the matching group name typed exactly. Remember the server-side switch: in the WSUS console, **Options > Computers > Use Group Policy or registry settings on computers**. Without it the policy is ignored and no machine joins a ring.
- Approve on the schedule, one ring at a time. For example, approve unapproved security updates for the Test group straight away:

```powershell
Get-WsusUpdate -Classification Security -Approval Unapproved -Status FailedOrNeeded |
  Approve-WsusUpdate -Action Install -TargetGroupName 'Test'
```

`Get-WsusUpdate` finds the updates that match, and `Approve-WsusUpdate` approves them for a single group. The `-Action` can be `Install`, `Uninstall` or `NotApproved`.
- Three days later, after a clean check, run the same approval with `-TargetGroupName 'Pilot'`, and a week after that for `Broad`. If you use automatic approval rules, set the delay on the rule.
- To roll back, approve the update with `-Action Uninstall` for the affected group, and decline it in the console.

### Common mistakes

- Making the Test ring so unlike the company that it never finds a problem.
- Leaving the line-of-business application machines out of Pilot.
- Moving to the next ring on a calendar date without looking at whether the last ring was healthy.
- Giving the most important server its patches before any other server.
- No named person, so nobody has the authority to pause a rollout.

### Key ideas

- A ring is a stage in a staged rollout. Send an update to a small group first, and widen it only after checking.
- Test, Pilot and Broad are separated by approval delays long enough to notice a problem.
- Pilot must contain the critical-application machines, and the early rings need varied hardware and users.
- Define failure in advance, name one person who can stop the rollout, and write the rollback.
- Without WSUS, deferral periods in Windows Update for Business do a similar job.

### Key terms

- **Ring**: a stage in a staged rollout.
- **Deferral**: a delay before a machine receives an update.
- **Rollback**: removing an update that causes problems.
- **Critical application**: software the business cannot work without.

## Lesson 5: Report compliance

Fabrikam's auditor asks one question: "Are your computers patched?" "Yes" is not an answer. The answer is a number, with a list of exceptions and the date. Patching is only finished when you can show it. **Compliance** is the share of machines that have every update they need, and reporting it does two jobs. It tells you where the process is failing, and it gives auditors and managers evidence. This lesson explains what the states mean, what a useful report contains, and how to find out why a machine is not compliant.

### What compliant means

A machine is **compliant** when no approved update is missing from it. It is **non-compliant** when an approved update is **needed**, meaning it applies and is not installed, or has **failed** to install. A third state is easy to overlook: **unknown**. A machine whose last report was a long time ago has not told you anything. WSUS and Configuration Manager both show the last time each machine reported. A laptop that has not reported for 60 days might be missing every update since then, and counting only the machines that reported would hide it.

One more subtle case is the **pending restart**. Many updates are not active until the computer restarts. A machine that installed the update on Tuesday but has been running without a restart since is still exposed, even though the update is "installed". Good reports show these separately.

### What a report should answer

A useful report answers three questions. What percentage of machines are current? Which machines are not, and why not? And how long did it take, from the day an update was released to the day it was installed? The third is the measure of your cadence from Lesson 1: if your rule says two weeks and your machines average five, you know the process is slow, and the report shows where.

Report **servers** and **workstations** separately. They have different targets and different maintenance windows, and mixing them hides problems: 98 percent overall might mean every workstation is fine and half the servers are not. Keep each month's report as well. Several months side by side show whether you are getting better.

### Why machines fall out of compliance

The causes repeat, so it helps to know them. A pending restart is the most common. Machines that are switched off, or away from the network, cannot receive anything. A full disk prevents installation. The update client on the machine can be broken. A firewall can block the machine from reaching the server. A policy may never have been applied, so the machine is still talking to the internet and is not in WSUS at all. Each cause has a different fix, which is why a list of non-compliant machines is only useful if you also find the reason.

### Finding the problem on one machine

When a single machine will not update, work from the log. The Windows Update client writes trace files in a format people cannot read directly. The `Get-WindowsUpdateLog` command merges them into a readable `WindowsUpdate.log`, saved on the desktop by default. In it you can see which server the machine contacted, and what error it received. Typical findings are that it is using the wrong server (a policy problem) or that it cannot reach the server (a network problem). Fix the cause on one machine, confirm that it reports as compliant at its next scan, and then check whether other machines share the same cause, because a mistake in one Group Policy object usually affects a whole group, not a single computer.

You can also ask a machine to look for updates now. On Windows 10, Windows 11 and Windows Server the Windows Update page in **Settings** has a **Check for updates** button, and the Windows Update Agent can be asked from PowerShell:

```powershell
(New-Object -ComObject Microsoft.Update.AutoUpdate).DetectNow()
```

`DetectNow()` tells the update agent to start a scan, and it is the supported way to trigger one from a script.

### Exceptions

Some machines cannot follow the normal schedule. A production-line controller may be restarted only at an annual shutdown. List such machines as **exceptions**, with the reason, the owner and an end date. An exception with no end date quietly becomes permanent, and the report then shows a figure you cannot explain. Review the exception list each month. When an exception expires, either the machine is patched or somebody with authority renews it with a new reason and a new date, and the renewal is recorded. This keeps the list short and honest, and it gives the auditor a trail they can follow.

### In practice

- In the WSUS console, open **Reports**, choose **Update Status Summary** or **Computer Status Summary**, and filter by computer group. You can export the result.
- From PowerShell, list computers that still need updates or have failed, with the time they last reported, oldest first:

```powershell
$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530
Get-WsusComputer -UpdateServer $wsus -ComputerUpdateStatus FailedOrNeeded |
  Select-Object FullDomainName, LastReportedStatusTime |
  Sort-Object LastReportedStatusTime
```

`-ComputerUpdateStatus FailedOrNeeded` limits the list to computers with a failed or missing update. The oldest report times are the machines to chase first.
- Build the readable log on a machine that will not update, and read the end of it:

```powershell
Get-WindowsUpdateLog
```

- For the shipping-app incident, the finished process's report shows machines per ring, the percentage compliant in each, the machines still failing, and the date each ring received the update. Keep it with the written cadence, so the next incident starts from facts.
- Put exceptions in the report with an owner and an expiry date.

### Common mistakes

- Reporting only the machines that checked in, which hides the ones that did not.
- Counting a machine as patched while it still waits for a restart.
- Chasing the percentage up by declining the updates that fail, so they stop showing as missing.
- Producing the report once and never again.

### Key ideas

- Compliant, non-compliant and unknown are different states. A machine that has not reported is a risk, not a pass.
- A pending restart means the update is installed but not yet protecting the machine.
- A report answers: how many machines are current, which are not and why, and how long installation took.
- Report servers and workstations separately and keep each month's report to see the trend.
- Find the cause for each machine, using the update log, before you try fixes. Give every exception an owner and an end date.

### Key terms

- **Compliance**: the share of machines that have all the updates they need.
- **Needed**: an update the machine requires but has not installed.
- **Pending restart**: an installed update that is not active until the machine restarts.
- **Exception**: an agreed, documented reason a machine is not patched on schedule.

## Lesson 6: Moving from WSUS to modern update management

Fabrikam's new IT manager reads that Microsoft has deprecated WSUS, and asks the obvious question: "Do we have to throw it all away?" No. In September 2024 Microsoft announced that WSUS is deprecated. That means it is still supported and still ships with Windows Server 2025, but it gets no new features, and Microsoft points customers to cloud-based update management (Windows Autopatch and Intune for clients, Azure Update Manager for servers). Microsoft's feature-removal page also says the WSUS server role is planned to be removed in Windows Server 2028, while WSUS stays available and supported on earlier releases, including Windows Server 2025, for the length of their support lifecycle. That page describes 2028 as a preview, so plans can still change. You will keep meeting WSUS for years, so the skill is not replacing it everywhere now. It is knowing what the modern options are, how a machine decides where to get its updates, and how to move groups of machines in safe steps.

### The modern options

**Windows Update for Business** (Microsoft Learn now calls it Windows Update client policies) is not a server that you install. It is a free set of policies for Windows 10 and 11 Pro, Education and Enterprise editions, delivered by Group Policy, Intune or other device management, that make clients get updates straight from Windows Update. Instead of approving an update for a group, you control timing with **deferral periods** (how many days to wait after release) and **deadlines** (the number of days after an update is published by which it must be installed, with a grace period before a forced restart). These settings play the part of your rings.

**Intune** can deliver those settings to managed devices from the cloud as update rings and feature update policies. **Windows Autopatch** goes further: for organisations with the right Microsoft 365 licences, it runs the staged rollout for you across enrolled devices. **Azure Update Manager** is the option for servers. It schedules and tracks updates on servers in Azure and on servers elsewhere that are connected through Azure Arc, using maintenance windows. It is the usual modern answer for servers, not for client PCs.

### How a machine decides where to look

A computer scans for updates against one **scan source** at a time, and what decides it depends on the Windows version. With no policies set, updates come from Windows Update. If only the WSUS server policy is set, all updates come from WSUS. On Windows 11, a WSUS server policy still wins over deferral policies unless you also set the scan source policy. On Windows 10, a WSUS server plus deferral policies can send scans to Windows Update through an older behaviour called dual scan, which Microsoft no longer recommends and does not support on Windows 11. When a WSUS server and the scan source policy are both set, the scan source policy decides. A leftover WSUS policy or a missing scan source policy is therefore a common reason for "the policy is set, but nothing happens". Before you change anything, find out where each machine is looking.

Group Policy (and, through configuration service provider settings, Intune) can set the scan source separately for different kinds of update: feature updates, quality updates, drivers and firmware, and other Microsoft products. That lets you move one kind at a time, which is a gentle way to migrate.

### What you gain and what you must plan for

The cloud options remove servers you must patch and disk space you must manage, and they work for laptops that never visit the office, which a WSUS server on the office network reaches poorly. They bring costs of their own. Intune and Autopatch depend on licences and on devices being enrolled, and Azure Update Manager depends on servers being reachable from Azure. Machines now download updates from the internet, so the link out of each office carries the traffic that WSUS used to serve locally. Windows has a feature called **Delivery Optimization** that lets computers share downloaded update pieces with each other, which can reduce that load, and you should test how it behaves on your network before relying on it.

Reporting changes too. Your WSUS reports will stop describing machines that moved, so decide early which report will be the source of truth for each group, and tell the people who read them, including the auditor, when a group's figures move from one tool to another.

### Moving in waves

Treat the migration like an update rollout. Take a **pilot group**, move it, watch it for a full monthly cycle, and then move a broader group. The machines that depend on WSUS go last. Keep WSUS running while any group still depends on it, and compare its compliance report with the new reports side by side until the figures agree. Only then remove the old policy from the last group and retire the server.

Some machines cannot move. A network with no internet access, or a server under strict change control, may keep WSUS or use another tool for years. Planning for them is part of the job. Write down which machines stay on WSUS, why, and who reviews that decision. For Fabrikam, the label printers' workstations in the warehouse might stay on WSUS for another year because the shipping app vendor certifies only a slow update pace, while the office laptops move first. Having two methods side by side is untidy but acceptable when each machine's method is recorded and its owner knows the reason.

### In practice

- Inventory first. Find out which machines are domain joined only, hybrid joined (joined to Active Directory and registered in the cloud) or cloud joined, and which policy sets their update source. On a machine, read the policy registry key:

```cmd
reg query "HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate"
```

If the `WUServer` value holds your WSUS address, the machine is still pointed at WSUS by policy.
- Build the new policy set for a pilot group only: a quality-update deferral, a feature-update deferral, and a deadline with a grace period before a forced restart. Keep the same ring names (Test, Pilot, Broad) so people and reports stay familiar.
- Decide the scan source for the pilot group. A common stepping stone is to leave quality updates on WSUS while moving another category, such as drivers, to the cloud, then move the rest after it behaves.
- Check that pilot machines can reach the Windows Update endpoints through your firewall and proxy. A blocked endpoint looks like "no updates found".
- For servers, connect them to Azure Arc if they are not in Azure, then create a maintenance configuration in Azure Update Manager with a schedule. Check the assessment results before the first scheduled install.
- Keep WSUS running until the last group has moved.

### Common mistakes

- Setting new update policies without removing the old WSUS policy, so the machine silently keeps scanning WSUS.
- Moving every machine in one weekend, so a policy mistake reaches the whole company at once.
- Forgetting the firewall and proxy rules for the cloud update endpoints.
- Treating servers like laptops. Servers need maintenance windows and a tested rollback.
- Switching WSUS off before the reports confirm every group is getting updates from the new source.

### Key ideas

- WSUS is deprecated but supported. It receives no new features, and Microsoft recommends cloud-based management for new designs.
- Windows Update for Business uses deferrals and deadlines in place of approvals. Intune and Windows Autopatch deliver and run it from the cloud. Azure Update Manager handles servers.
- A machine has one scan source. A leftover WSUS server policy, with no scan source policy to override it, can keep a machine on WSUS (always on Windows 11), which is a common reason for silent failure.
- Move in waves, starting with a pilot group, and keep WSUS and its reports until the last group has moved.
- Some machines will stay on WSUS or another tool, and you plan for them.

### Key terms

- **Deprecated**: still supported, but receiving no new features and not recommended for new designs.
- **Windows Update for Business**: policy-based update control that uses Windows Update directly (now called Windows Update client policies on Microsoft Learn).
- **Windows Autopatch**: a Microsoft service that manages update rings for enrolled devices.
- **Azure Update Manager**: Azure's service for scheduling and tracking updates on servers.
- **Scan source**: where a machine looks to find out which updates it needs.
