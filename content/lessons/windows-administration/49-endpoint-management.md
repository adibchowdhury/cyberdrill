# Module 49: Endpoint Management

Module 48 patched computers with WSUS and update rings. Companies also need to install applications, know what is on every machine and prove the machines are set up correctly. An **endpoint** is any device users work on: a desktop, laptop or server. **Endpoint management** is the work of running all of them from one place instead of walking from desk to desk. On-premises, Microsoft's tool for this is **Microsoft Configuration Manager** (often called ConfigMgr, MECM or SCCM, its older name). This module covers what it is made of, how it installs software, how it collects inventory, how you group devices into collections, how it checks compliance, and how it works alongside Microsoft Intune.

## Lesson 1: Configuration Manager overview

Picture Harborline, a company with 400 laptops and desktops and 30 servers. A new accounting application must reach 60 machines this month, the auditor asks how many PCs have less than 8 GB of memory, and the security team wants to know which machines have disk encryption turned off. Doing any of this by hand means hundreds of visits or a tangle of scripts that nobody can see the result of. Configuration Manager exists to answer all three from one console. In this lesson you will learn the pieces it is built from, how a managed device talks to it, and how to tell whether a device is truly managed.

### The server side: a site and its roles

Configuration Manager is organised around a **site**: one installation of the product, identified by a three-character **site code** (letters and digits) such as `HQ1`. A site has a **site server**, the Windows Server that runs the Configuration Manager services, and a **database** in SQL Server where it stores everything it knows: the list of devices, their inventory, the software you can deploy and the results that come back. Most organisations need a single **primary site**, which is the kind of site that manages clients directly. Larger designs add more sites, but starting with one is the usual advice, because every extra site adds work.

A site does not do everything on one machine's single process. It is split into **site system roles**, each a job that a server can be given. Three of them matter from the first day. The **management point** is the role clients contact to receive instructions and to send back reports. The **distribution point** stores the files that clients download, such as installers, so that the site server is not the one serving every download. The **software update point** connects to WSUS, which Module 48 covered, so Configuration Manager can deploy Windows updates. At Harborline, a single server called `HQ-CM01` could hold all of these roles. A bigger company would place distribution points in each office so that a branch laptop downloads a 2 GB installer from the server down the hall instead of across the WAN.

### The client side: the agent on every device

A device is managed only when it runs the **Configuration Manager client**, an agent installed on the machine. The client's main service is `CcmExec`, shown in the Services list as SMS Agent Host. The client works by **pulling**: it periodically asks its management point, "is there anything new for me?" The answer is called **policy**, meaning the list of things this device has been told to do, such as install an application, run an inventory scan or check a setting. By default the client asks for new policy every 60 minutes. It then carries out what the policy says, downloading files from a distribution point when needed, and reports the outcome to the management point, which stores it in the database.

This pull design has two consequences you should remember. First, nothing happens instantly: a deployment you create at 9:00 may not reach a laptop until the next policy check. Second, the client has to be able to find and reach a management point. A client can be told which management point to use when you install it, or it can locate one automatically. Automatic site assignment relies on **boundary groups**, which describe which network locations belong to which site, and clients look for them in information the site publishes to Active Directory, which needs the Active Directory schema extended for Configuration Manager. If that fails, clients can get the boundary group information from a management point. So an unextended schema, a workgroup computer or boundaries that do not cover the client's network can leave a client unable to find the site even though the server is perfectly healthy.

### Finding your way around the console

You work in the **Configuration Manager console**, which has four workspaces. **Assets and Compliance** holds devices, users, collections and compliance settings. **Software Library** holds applications, software updates and operating system images. **Monitoring** shows deployment results, client health and reports. **Administration** is where you configure the site itself: roles, security, and **client settings**.

Client settings deserve a note because they control how every client behaves: how often it inventories, whether it checks compliance, what users see in Software Center, and how often it fetches policy. Default settings apply to every device. When one group needs something different, you create a **custom client setting** and deploy it to a collection, which overrides the default for those devices only. Editing the default for everyone because one team needs a change is a common error.

### Discovered is not the same as managed

The console can list a device that has no working client. Configuration Manager can run **discovery**, which reads Active Directory (and other sources) to learn that computers and users exist. A discovered device appears in the console, but it has no inventory, receives no deployments and shows a blank client version until the client is installed and healthy. When a device seems to ignore your deployment, the first question is always whether it has a working client. The `ClientVersion` and `IsClient` properties tell you.

Configuration Manager is installed on your own servers, so you maintain it. Module 74 covers Intune, the cloud service that does similar work without any servers of your own, and Lesson 6 of this module shows how the two are combined.

### In practice

You are asked why `HQ-PC014` never received an application. Start with the client on the machine itself:

```powershell
Get-Service -Name CcmExec
```

The `Status` column should say `Running`. If the service is missing, the client is not installed. If it is stopped, it cannot fetch policy.

Then ask the site about the device. The console includes a PowerShell module. Open it from the console (Connect via Windows PowerShell), or load it yourself and move into the site's drive, which is named after the site code (if the drive does not exist the first time, create it with `New-PSDrive -Name "HQ1" -PSProvider "CMSite" -Root "HQ-CM01.corp.contoso.com"`):

```powershell
Import-Module "$($env:SMS_ADMIN_UI_PATH)\..\ConfigurationManager.psd1"
Set-Location HQ1:
Get-CMDevice -Name "HQ-PC014" -Fast | Select-Object Name, ClientVersion, IsClient
```

`-Fast` tells the cmdlet not to refresh slow "lazy" properties; without it the cmdlet prints a warning. `IsClient` returning `True` and a real `ClientVersion` means the site sees a working client. If they are empty or `False`, the device is only discovered.

To avoid waiting an hour for policy while you test, open **Configuration Manager** in Control Panel on the client, choose the **Actions** tab, select **Machine Policy Retrieval & Evaluation Cycle** and choose **Run Now**.

### Common mistakes

- Assuming a device in the console is managed. It can be discovered but have no working client.
- Putting every role on one server in production with no plan for growth or failure.
- Changing the default client settings for everyone when one group needs a different setting. Use a custom setting for that group.
- Forgetting that a client must be able to find a site and a management point. Missing Active Directory publishing, workgroup computers, or boundaries that do not cover the client's network can leave a client unmanaged.

### Key ideas

- A site is one Configuration Manager installation with a site code, a site server and a SQL Server database.
- Site system roles split the work: management point for policy and reports, distribution point for files, software update point for updates.
- The client agent (`CcmExec`) pulls policy from the management point on a schedule, 60 minutes by default, and reports results back.
- Client settings control client behaviour. Use custom settings to change one group without changing the defaults.
- A discovered device is not a managed device until its client works.

### Key terms

- **Endpoint**: a device a person or service uses, such as a PC or server.
- **Site code**: the short ID for a Configuration Manager site.
- **Management point**: the role clients contact for policy.
- **Distribution point**: the role that stores deployment files.
- **Client settings**: the rules for how clients behave.

## Lesson 2: Software distribution

Harborline needs its new VPN client on all 300 workstations before Monday. Emailing an installer fails because users are not administrators and half would ignore it. Visiting desks takes a week. Software distribution solves this: you give Configuration Manager the installer once, tell it which devices should have the software and by when, and each client installs it by itself. In this lesson you will build a deployment from the packaged installer to the result report, and learn how Configuration Manager avoids installing something twice.

### Applications and deployment types

The modern unit of software distribution is the **application**. An application is a description of a product, such as "Contoso VPN Client 5.2", not the installer itself. Inside it sit one or more **deployment types**. A deployment type is one way of installing the product: for example, an MSI for 64-bit Windows 11, or a different one for older machines. The client chooses which deployment type fits the device, using rules called requirements. This is why one application can cover a mixed fleet.

Each deployment type carries a **detection method**: a rule that answers "is this software already installed?" The client evaluates detection before installing, and again after. If detection says the software is present, nothing is installed. This prevents repeat installs and it is also how the client knows whether an install really worked. For an MSI installer Configuration Manager can read the MSI product code from the file and use it as the detection rule. For an `.exe` installer you write one yourself, usually by checking for a file and its version, or for a registry key that the installation creates.

The older model, a **package and program**, is just files plus a command line with no detection method. Configuration Manager still supports it, but applications are the newer model and add detection, requirements and state-based reporting, so use applications for new work.

### Content and distribution points

An application's files are its **content**. Before any client can install it, you **distribute** the content to one or more distribution points. A client downloads the content from a nearby distribution point and then runs the installer locally. If the content has not reached a distribution point when the deployment starts, the client reports that content is not available and the install fails. Distributing before deploying is therefore a step you must not skip. Distribution is also why a branch office matters: if you place content on a distribution point in that office, its clients download across the local network, and only the first copy crossed the WAN. Content can be large, so check in **Monitoring** that distribution to each point shows success before you create the deployment.

### Deployments: Available or Required

A **deployment** assigns an application to a **collection**, which is a group of devices or users that Lesson 4 covers in detail. Every deployment has a **purpose**. When the purpose is **Available**, the application appears in **Software Center**, the client program users open from the Start menu, and the user installs it when they want it. When the purpose is **Required**, the client installs it by itself at the **deadline** you set, whether or not the user asks. Choose Available for optional tools and Required for software everyone must have, such as the VPN client or a security agent.

Each deployment type has an **installation behavior**. **Install for system** installs the application once, for all users of the device, while **Install for user** installs it only for the user it is deployed to. A separate **logon requirement** says when the install may run: **Only when a user is logged on** (the default), **Whether or not a user is logged on**, or **Only when no user is logged on**. So for software that must arrive on a laptop that nobody is using, choose Install for system together with Whether or not a user is logged on. An installer that runs for the system should not rely on one user's profile folder or mapped drives, because it is not tied to a particular signed-in user.

### Roll out in rings

Even a correct installer can fail on a particular model of laptop. Deploy first to a small **pilot** collection, check **Monitoring** and **Deployments**, then widen to the department and finally everyone. This is the same ring idea Module 48 used for patches. A mistake caught on 10 machines is a lesson. On 300 it is an outage. A good pilot collection contains a few machines of each hardware model and a few of the more technical users, who will report problems clearly instead of just restarting and hoping.

### What a client does with a deployment

It helps to follow one device through the whole process, because most troubleshooting is finding the step where it stopped. Take the laptop `HQ-PC014`. First, at its next policy check, the client learns from the management point that a Required application is assigned to it. Second, it checks the requirements, such as the operating system, to pick a deployment type. Third, it runs the detection method. The VPN client is not found, so the client continues. Fourth, it asks the management point which distribution points hold the content, picks a nearby one and downloads the installer into its cache. Fifth, at the deadline, it runs the install command. Sixth, it runs detection again, which now finds the product, and reports success to the management point. The deployment's counts in **Monitoring** change after that report, which can lag behind the install.

When a deployment fails, the client logs each of these steps in text files in the `C:\Windows\CCM\Logs` folder. `AppEnforce.log` records the enforcement actions (installs and uninstalls) the client took, including the installer's command line and exit code, and `AppDiscovery.log` records how the client discovered or detected the application, so you can see whether it was the install or the detection check that went wrong.

### In practice

Create an application from an MSI, distribute it and deploy it as Required. The names and paths are examples:

```powershell
New-CMApplication -Name "Contoso VPN Client" -Publisher "Contoso" -SoftwareVersion "5.2"
Add-CMMsiDeploymentType -ApplicationName "Contoso VPN Client" `
    -ContentLocation "\\HQ-CM01\Source\VPN\vpnclient.msi" `
    -InstallationBehaviorType InstallForSystem
Start-CMContentDistribution -ApplicationName "Contoso VPN Client" -DistributionPointName "HQ-CM01.corp.contoso.com"
New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "All Workstations" `
    -DeployAction Install -DeployPurpose Required
```

The first command creates the application. The second adds an MSI deployment type from a file on a network share, installing for the system rather than for one user. The backtick at the end of a line only continues the command on the next line. The third copies the content to the distribution point. The fourth creates the deployment to the `All Workstations` collection with the Required purpose.

Afterwards, open **Monitoring**, then **Deployments**, and select the deployment. You will see how many devices succeeded, are still in progress, have errors or have unknown status. Click a category to see the devices in it and their error text.

### Common mistakes

- Deploying before content reaches the distribution point, then seeing "content not available" errors.
- Writing a weak detection rule, so the app reinstalls every cycle or is reported as failed when it worked.
- Deploying Required to a large group with no pilot and no maintenance window.
- Hard-coding one user's profile folder or mapped drive in an installer command that installs for the system.

### Key ideas

- An application holds deployment types and a detection method. Detection decides whether to install and whether it worked.
- Content must be on a distribution point before the deployment can succeed.
- Available lets users install from Software Center. Required installs at the deadline.
- Install for system installs once for all users, and the logon requirement decides whether a user must be signed in. Installers must not depend on one user's profile.
- Deploy to a pilot first, then widen.

### Key terms

- **Application**: a deployable item with deployment types and detection.
- **Detection method**: the rule that decides whether software is installed.
- **Deployment**: the assignment of software to a collection.
- **Required / Available**: forced install versus install on request.
- **Software Center**: the client app where users see and install deployments.

## Lesson 3: Hardware and software inventory

The auditor's question, "how many of your PCs have less than 8 GB of memory, and which have the old Office version?", is easy to ask and hard to answer by walking around. You cannot manage or secure what you do not know exists. Inventory gives you a searchable record of every client's hardware and software, kept in the site database, so such a question takes minutes. This lesson covers what each kind of inventory collects, how fresh the data is, and how to read it.

### Hardware inventory

**Hardware inventory** is the main collector. The client reads **WMI**, Windows Management Instrumentation, the built-in interface that exposes details about the machine. From it the client records details such as the computer's model, memory, disks, operating system and network adapters, and a list of installed programs. Which classes are collected is configurable in client settings. The installed programs list covers software registered in Programs and Features (Add Remove Programs), and Configuration Manager has reports for exactly that list.

The first report from a client is a full one. After that the client sends only the differences, called a **delta**, so inventory stays light on the network. The schedule is set in client settings and runs every seven days by default, with a random delay of up to 240 minutes (4 hours) by default so that thousands of clients do not report at the same moment. This is the number that explains most confusion: if an engineer installs a program on Tuesday, the console may not show it until the next cycle.

### Software inventory

**Software inventory** looks at files instead of the registry. You tell the client which folders and file types to scan, such as `.exe` files, and it records each file's name, size and version. This is more targeted than the installed programs list and finds portable software that never registered an uninstall entry. It is also noisier, because a scan of every drive produces a lot of data, so scan only the places and file types you need. A typical use is finding an old tool that staff copied into a folder by hand: you scan for that file name and version in the folders where it might sit, then list the devices that returned it. Software inventory runs on its own schedule, every seven days by default.

### Discovery is not inventory

Discovery and inventory are often mixed up. **Discovery** finds that a device or user exists, by reading Active Directory, and works whether or not the device has a client. Inventory comes only from devices that have a working client and have reported. A device that was discovered yesterday and is powered off has no inventory at all. The same applies to a brand-new laptop that has the client installed but has not yet completed its first cycle: it is in the console, with a client, and still has no hardware data.

### Reading the data

You can read inventory in three ways. **Resource Explorer** shows one device's complete record, with hardware and software categories and the time each was last reported. The console's device list shows chosen columns for many devices. **Reports** answer fleet questions, such as which devices have a given program. Reports need a reporting services point, a site system role that runs on a server with SQL Server Reporting Services. You can also use inventory to build query-based collections, such as "all devices with less than 8 GB of memory", which Lesson 4 explains.

Because inventory is a snapshot, a report is only as fresh as the last time each device reported. Check that date before you trust a result, especially for security decisions.

### Answering the auditor's question

Here is how the opening question becomes an answer. You want every PC with less than 8 GB of memory. In the console you create a device collection whose query rule uses the inventory data on installed memory, and the collection fills with matching devices. You look at its member count, and open the list to see names, operating systems and last active times. Devices that last reported weeks ago are suspect: they may have been upgraded since, or be retired. You separate those from the rest and mention the gap in your answer instead of presenting the number as exact.

A second example is a security alert about a vulnerable version of a PDF reader. You use a report or a collection based on installed programs to list the devices that have it, then deploy the fixed version to that collection. Inventory finds the problem, collections target it, and deployment fixes it. That chain is the reason the pieces of this module are taught in this order. The weakness is the delay: a program installed this morning will not be in the data until the next cycle, so for something urgent you trigger a hardware inventory cycle on a handful of devices, or ask users to run it from Control Panel, before you decide.

### In practice

Inventory settings live in **Administration**, **Client Settings**. In the default settings, the **Hardware Inventory** group has **Enable hardware inventory on clients** (on by default) and the schedule. Create a custom setting rather than editing the default when only some devices need a change.

To avoid waiting a week while you test, run the cycle on a client yourself: open the **Configuration Manager** item in Control Panel, choose **Actions**, then run **Hardware Inventory Cycle**. The data appears in the console after the site processes it.

To read one device's record from PowerShell:

```powershell
Get-CMDevice -Name "HQ-PC014" -Fast | Select-Object Name, DeviceOS, LastActiveTime, LastHardwareScan
```

`LastActiveTime` tells you when the device was last seen, and `LastHardwareScan` when its hardware inventory last arrived, which helps you spot machines that are offline and therefore stale in the data.

To answer "who has this program?", use a built-in report such as **Software 02D - Computers with specific software installed** (it lists computers by software registered in Programs and Features), or build a collection of devices with that program. Export the report to Excel or CSV from the report viewer for management.

### Common mistakes

- Trusting inventory that is days old for a decision that needs the current state.
- Collecting everything with software inventory on all drives, which makes data large and noisy.
- Expecting inventory for a device that is not a client or is powered off.
- Treating the installed programs list as complete. It lists programs that register an uninstall entry. Portable apps are missing.

### Key ideas

- Hardware inventory reads WMI and the installed programs list, every seven days by default.
- After the first full report, clients send only deltas.
- Software inventory scans files in folders you choose, and finds portable software.
- Discovery finds devices. Inventory needs a working client that has reported.
- Always check when a device last reported before trusting its data.

### Key terms

- **Hardware inventory**: WMI-based data about a device and its installed programs.
- **Software inventory**: a scan of files on the device.
- **Delta**: only the changes since the last report.
- **Discovery**: finding devices and users to manage.
- **Resource Explorer**: the console view of one device's inventory.

## Lesson 4: Collections

Harborline wants the VPN client on workstations but not on servers, wants the finance team's PCs to receive new software first, and wants a list of machines with too little memory. Each of these is a different group of devices, and the groups change as machines are added and retired. A **collection** is how you name such a group. Almost every action in Configuration Manager, such as a deployment, a client setting or a compliance check, is aimed at a collection, so getting collections right is most of getting targeting right.

### Device collections and user collections

A **device collection** contains computers. A **user collection** contains people. The choice decides whose sign-in or machine triggers the action. Software that belongs to the machine, such as a VPN client or a driver, goes to a device collection, so it installs once per computer, no matter who signs in. Shared machines such as reception PCs make this clear: a device deployment installs the program for everyone who uses them. Software that follows a person, such as a licensed application that should appear on whichever device they use, goes to a user collection.

### The limiting collection

Every collection has a **limiting collection**, which is a parent that bounds it: the new collection can only contain devices that are also in its limiting collection. Configuration Manager provides built-in starting points, including **All Systems**, **All Desktop and Server Clients** and **All Users**. If you pick the wrong limiting collection, the new collection is empty because nothing qualifies, or too wide because it reaches devices you never meant to include. A sensible habit is to limit new collections to a collection you already trust, such as your own `All Workstations`, instead of always starting from **All Systems**. Then a mistake in the rule cannot reach servers.

### Membership rules

Membership rules decide who is in. A **direct rule** names specific devices. It is simple but static: a new laptop will never join by itself. A **query rule** describes devices by a condition, such as "the operating system name contains Workstation", so devices enter and leave as their properties change. An **include rule** adds all members of another collection, and an **exclude rule** removes the members of another. A common design is a broad collection by query, plus exclude rules for exceptions.

### How collections update

A collection's membership is not live. It is recalculated when the collection is evaluated. A **full update** re-evaluates every rule and runs on a schedule you set on the collection (or manually with **Update Membership**). **Incremental updates** look only for new or changed resources, and run at five-minute intervals, so a new device appears quickly. Incremental updates add work for the site, so turn them on only for the few collections that need speed. Some queries cannot be used with incremental updates, for example those that use certain inventory classes.

This explains the classic puzzle: you build a new device, expect it in a collection, and it is not there. Either the device has not been discovered, or it matches the rule but the collection has not been evaluated yet.

### Naming and sprawl

Collections multiply. Use names that say who is in them, such as `All Workstations` or `Pilot - Finance PCs`, and avoid collections whose membership nobody can explain. Each collection with a schedule adds work for the site, and each evaluates its rules on a timer. Retire collections that no deployment uses any more, and write what a collection is for in its comment field, so the person who inherits the console in two years can tell a live collection from a forgotten one.

### A worked example: building a pilot ring

Harborline wants new software to reach the finance department first, then everyone else. You build this from collections instead of lists of names. First, `All Workstations` is created by a query rule, as in the example below. Second, you create `Pilot - Finance PCs`, limited to `All Workstations`, with a query rule that matches the computers' names (for example names that start with `FIN-`), or a direct rule for a handful of volunteers' machines. Third, you create `Broad - All except pilot`, limited to `All Workstations`, with an include rule for `All Workstations` and an exclude rule for the pilot collection. You deploy the new application to the pilot first and watch the results for a few days. When the pilot is clean, you deploy the same application to the broad collection. A new finance laptop that is named correctly joins the pilot after the next collection update, and nobody edits a list. Every later change needs one rule edit instead of hundreds of machine edits, which is the reason collections beat direct lists past a handful of devices.

### In practice

Create a collection of all workstations that re-evaluates itself on a schedule:

```powershell
$schedule = New-CMSchedule -RecurInterval Days -RecurCount 7
New-CMDeviceCollection -Name "All Workstations" `
    -LimitingCollectionName "All Systems" `
    -RefreshType Periodic `
    -RefreshSchedule $schedule
Add-CMDeviceCollectionQueryMembershipRule -CollectionName "All Workstations" `
    -RuleName "Workstation OS" `
    -QueryExpression "select SMS_R_System.ResourceId from SMS_R_System where SMS_R_System.OperatingSystemNameandVersion like '%Workstation%'"
```

The first line builds a schedule object (every 7 days) with `New-CMSchedule`. The second command creates the collection under `All Systems` with `-RefreshType Periodic`, which means a full update on that schedule and no incremental updates (`Continuous` is incremental only, and `Both` combines the two). The third adds a query rule: `SMS_R_System` is the class that holds discovered devices, and the query returns the ID of every device whose operating system text contains `Workstation`.

Check how many devices joined:

```powershell
Get-CMDeviceCollection -Name "All Workstations" | Select-Object Name, MemberCount
```

After deploying to the collection, open **Monitoring**, **Deployments**, and confirm that the number of targeted devices matches what you expect. A count that is much higher than expected means the collection is too wide.

### Common mistakes

- Setting the wrong limiting collection, so the collection is empty or too wide.
- Deploying a Required application to **All Systems**, which includes servers and the site server itself.
- Waiting for a new device to appear in a collection without checking the update schedule.
- Using only direct rules for hundreds of devices, so the collection is out of date within a month.

### Key ideas

- A collection is the group of devices or users that an action targets.
- The limiting collection bounds what a collection can contain.
- Direct rules are static. Query rules keep membership current. Include and exclude rules reuse other collections.
- Full updates run on a schedule you set. Incremental updates run every five minutes by default but add load to the site, so use them sparingly.
- Name collections clearly and keep their number under control.

### Key terms

- **Collection**: a group of devices or users to target.
- **Limiting collection**: the parent that bounds a collection's members.
- **Query rule**: a rule that adds members by a condition.
- **Include / Exclude rule**: borrow or remove another collection's members.
- **Incremental update**: a frequent membership refresh for new matches.

## Lesson 5: Compliance settings

Inventory tells you what is on a machine. It does not tell you whether the machine is set up the way policy says. The security team's question, "is BitLocker on for every laptop?", needs a check against a rule, plus evidence you can show an auditor. **Compliance settings** do that: you describe the configuration you require, the clients evaluate it on a schedule, and the results come back as compliant or not. In this lesson you will build the three layers of a check and learn what it can and cannot do for you.

### Configuration items

The smallest piece is a **configuration item**, or CI. A CI is one setting to look at and the value it must have. The setting can be a registry value, a result from a script, or a WMI value. The CI also holds a **compliance rule**, such as "the result must equal `True`". For example, one CI might check that disk encryption protection is on for the system drive, and another that a service is set to start automatically. A CI can have more than one rule, and a rule can be for information only, such as reading a value so you can report it without calling it wrong.

### Configuration baselines

CIs are grouped into a **configuration baseline**, a set of CIs that you deploy to a collection like software. Baselines are what clients actually evaluate. A "Laptop security baseline" might contain the BitLocker CI, a firewall CI and a screen lock CI. You choose the evaluation schedule, for example daily. In the console, the deployment status for a baseline sorts devices into **Compliant**, **Non-compliant**, **Error** and **Unknown**. Error means the check hit an error, for example because a script crashed. That is different from non-compliant, which means the check ran and the answer was wrong. Unknown means the device has not reported compliance for that baseline. The Configuration Manager item in a client's Control Panel shows the state of each baseline on that device as Compliant, Non-Compliant or Unknown.

**Enable compliance evaluation on clients** has to be set to Yes in client settings for baselines to run, and the same group of settings holds the default schedule for baseline deployments, which you can override for each baseline when you deploy it.

### Detecting versus fixing

A rule can also **remediate**: for registry, WMI and script settings, you can choose **Remediate noncompliant rules when supported** when you deploy the baseline, and then the client sets the value back when it finds it wrong. That is powerful, because drift fixes itself, and risky for the same reason, because it changes machines. Turn remediation on only for settings you have tested on a pilot collection.

Compliance settings are mainly a way to measure. If you need a setting applied everywhere as a standing rule, Group Policy (Module 28) or Intune is the better tool, and a baseline then verifies that the policy took effect. The two work well together.

### Reading the results

Results appear per device and rolled up across the collection in the console and in compliance reports. The roll-up is the evidence a manager or auditor wants: how many devices were evaluated, how many are non-compliant, and which. Read it regularly, and look at the Error and Unknown devices too, because they are the ones whose state you do not know. A baseline nobody reads gives only an illusion of control. Also remember that Compliant means "met the rules written in the baseline", not "is secure". A baseline checks exactly what its CIs say and nothing more.

### One check from start to finish

Follow the BitLocker check across the whole path. You write the script that returns `True` or `False` and put it in a CI as a script-based setting, with the rule "must equal True". You add the CI to a baseline called `Laptop security`. You deploy the baseline to `All Workstations` and set a daily schedule. The next time each client fetches policy, it learns about the baseline and records the schedule. Devices on which a rule is not detected or not applicable are counted as compliant for that rule, so read the rules carefully. When the time comes, the client runs the script on the device, compares the result with the rule and stores the answer locally. It then reports the state back to the site, which stores it in the database, and the baseline's deployment status page in the console shows the totals: for example 360 compliant, 31 non-compliant, 6 unknown and 3 errors.

Now you can act on specifics. The 31 non-compliant devices have encryption off, and you pass the list to whoever owns that policy. The 3 errors are probably a script problem, such as a machine where a cmdlet in the script is missing, so you test the script on one of them. The 6 unknown devices have not reported since the baseline was deployed, perhaps because they are powered off. A week later you read the page again, and the numbers show whether the work is progressing. This repeating loop of measure, act, measure again is what compliance settings are for.

### In practice

A simple BitLocker check can use a script in a CI that returns `True` when protection is on:

```powershell
(Get-BitLockerVolume -MountPoint "C:").ProtectionStatus -eq "On"
```

`Get-BitLockerVolume` (from the BitLocker module) reports the encryption state of a drive, and `ProtectionStatus` is `On` when protection is active. The comparison gives `True` or `False`, which the compliance rule can test.

In the console, go to **Assets and Compliance**, **Compliance Settings**, **Configuration Items**, and create the CI with a script-based setting and a rule that the result must equal `True`. Add it to a **Configuration Baseline**, then **Deploy** the baseline to `All Workstations` with a daily schedule.

Read the result under **Monitoring**, **Deployments**, and select the baseline deployment (**View Status** shows the Compliant, Error, Non-Compliant and Unknown tabs). On a client, open the Configuration Manager item in Control Panel, go to the **Configurations** tab, select the baseline and click **Evaluate** to check right away. The client caches evaluation results for 15 minutes, so a re-evaluation inside that window returns the cached answer. Then send the owner of the policy the count of non-compliant devices and the list that needs follow-up.

### Common mistakes

- Turning on remediation for a setting you have not tested on a pilot collection.
- Writing a script that errors on some Windows versions, so devices report Error instead of a real answer.
- Reading "Compliant" as "secure". The baseline only checks what its rules say.
- Never reviewing the results, so non-compliant devices stay that way for months.

### Key ideas

- A configuration item is one setting plus the value it must have.
- A configuration baseline groups CIs and is deployed to a collection on a schedule.
- Results are Compliant, Non-compliant, Error or Unknown. Error means the check could not run.
- Remediation fixes drift automatically and must be tested first.
- Baselines measure and prove. Group Policy or Intune apply settings as standing rules.

### Key terms

- **Configuration item (CI)**: one setting and the value it must have.
- **Configuration baseline**: a deployable group of CIs.
- **Compliance evaluation**: the client's check against a baseline.
- **Remediation**: automatically setting the value back to the required one.
- **Non-compliant**: a device that failed at least one rule.

## Lesson 6: Co-management with Intune

Harborline's laptops now spend most days at home. They cannot always reach `HQ-CM01`, so deployments stall, while the company is moving other work to Microsoft Intune, the cloud service for managing devices. Replacing Configuration Manager overnight would be risky, so Microsoft supports running both on the same device. **Co-management** means one Windows device is managed by Configuration Manager and Intune together, and you decide which tool is in charge of each kind of work. This lesson explains what a co-managed device needs, how the work is divided, and how to move it step by step.

### What a co-managed device is

A co-managed device has the Configuration Manager client and is also **enrolled in Intune**. To enrol in Intune it must be known to Microsoft Entra ID, the cloud identity service. That happens either because the device is **hybrid joined** (joined to the on-premises domain and also registered with Entra ID) or because it is Entra joined. Co-management also has licensing prerequisites: Microsoft's documentation lists Microsoft Entra ID P1 or P2 and an Intune licence for the administrator, and points to its licensing FAQ for what users need. Devices that are only registered with Entra ID are not supported. You switch co-management on in the Configuration Manager console with the **Cloud Attach Configuration Wizard** (version 2111 and later).

Do not confuse co-management with **tenant attach**. Tenant attach uploads your Configuration Manager devices to the Microsoft Intune admin center so you can see them there and run some actions remotely, and you can use it without enabling automatic enrollment or switching any workloads. Co-management enrols them and lets Intune take over work.

### Workloads and sliders

The work is divided into **workloads**. Microsoft documents these workloads: compliance policies, Windows Update policies, resource access policies, endpoint protection, device configuration, Office Click-to-Run apps and client apps. Resource access policies (VPN, Wi-Fi, email and certificate settings) are no longer supported from Configuration Manager version 2203, and from 2403 the slider is fixed to Intune. For each workload a slider sets who is in charge: **Configuration Manager**, **Pilot Intune** or **Intune**. Switching device configuration also moves the resource access and endpoint protection workloads.

**Pilot Intune** hands a workload to Intune only for devices in a pilot collection, so you can test with a few machines before moving everyone. A workload has one owner at a time. Moving it does not delete what the old tool did. The device follows the new owner's policy from then on.

What happens on the device is worth picturing. Suppose compliance policies are with Configuration Manager. The device evaluates baselines and reports to the site. You move the slider to Pilot Intune and the device is in the pilot collection. The device picks up the new setting and starts taking its compliance rules from Intune and reporting its compliance there. If you move the slider back, the authority returns to Configuration Manager, although Microsoft notes there can be side effects, for example Windows and Office versions that Intune installed stay at the later version. A pilot is still the cheap way to find out. Before you move a workload, compare the two tools' versions of the same policy. A compliance rule that exists in a Configuration Manager baseline needs an equivalent in Intune first, or the device will quietly stop being checked for it. Microsoft's documentation describes an exception for device configuration: on a baseline you can enable **Always apply this baseline even for co-managed clients**, which keeps it running when Intune cannot yet express the setting. Write down every such exception, so that nobody assumes Intune covers it.

### Reaching devices outside the office

A co-managed laptop on a home network cannot contact an on-premises management point. Microsoft states that co-management by itself is not a solution for managing remotely connected systems, because the Configuration Manager client still needs to communicate with its assigned site. To reach the site from the internet you enable a **cloud management gateway** (CMG). A CMG is not required for co-management, and co-management is not required for a CMG, but they can be used together. Without a CMG, anything still owned by Configuration Manager only works when the device can reach the site. Moving workloads to Intune removes this dependency for those workloads, since Intune is reached over the internet. Many companies decide which workloads to move first by asking what hurts most for remote staff: if updates and compliance reports stall at home, those go first, while software that is deployed only in the office can stay with Configuration Manager.

### Planning the move

Co-management is a path, not a deadline, and many teams stay co-managed for a long time. Write down, for each workload, who owns it today and who should own it afterwards. A common first move is compliance policies, then Windows Update policies, because both are easy to test and easy to move back. Tell the help desk which tool owns which workload so they open the right console when troubleshooting. Avoid configuring the same setting in both tools, since the device would receive conflicting instructions.

### In practice

In the console, open **Administration**, **Cloud Services**, **Cloud Attach** and choose **Configure Cloud Attach** to run the wizard (once co-management is enabled, edit its properties to move workloads). On the **Enablement** page, set automatic enrollment to **Pilot**, so that only members of the **Intune Auto Enrollment** collection enrol, and put a few test devices in it. Do not switch any workloads yet.

Before you move any slider, configure the matching policy in Intune. Then edit the co-management properties and move one slider, for example compliance policies, to **Pilot Intune**, with a pilot collection chosen on the **Staging** page. Wait for the pilot devices to pick up the change, then check them in both consoles.

On a pilot device, confirm it shows both kinds of management:

```powershell
dsregcmd /status | Select-String "AzureAdJoined|DomainJoined"
Get-Service CcmExec
```

`dsregcmd /status` prints the device's join state. `AzureAdJoined : YES` with `DomainJoined : NO` means Microsoft Entra joined, `AzureAdJoined : NO` with `DomainJoined : YES` means only domain joined, and both `YES` means Microsoft Entra hybrid joined, which is what co-management of existing clients usually needs. `CcmExec` running proves the Configuration Manager client is present.

After a clean pilot, move the slider to **Intune** for all, and record the date and reason in your change log.

### Common mistakes

- Moving every workload to Intune on day one instead of one workload at a time with a pilot.
- Leaving both tools with overlapping policies for the same setting, so the device gets conflicting results.
- Forgetting that a laptop off the corporate network cannot reach an on-premises Configuration Manager site, so apps and updates stall.
- Treating tenant attach and co-management as the same thing.
- Not telling the help desk which tool now owns which workload, so they troubleshoot in the wrong console.

### Key ideas

- A co-managed device runs the Configuration Manager client and is enrolled in Intune, which needs the device to be Microsoft Entra joined or hybrid joined.
- Work is split into workloads. A slider chooses Configuration Manager, Pilot Intune or Intune for each.
- Pilot Intune tests a workload on a few devices first.
- Tenant attach uploads devices to the Intune admin center. Co-management enrols them in Intune.
- Devices off the network need a cloud management gateway to reach Configuration Manager. Co-management alone does not provide this.

### Key terms

- **Co-management**: managing one Windows device with both Configuration Manager and Intune.
- **Workload**: a group of management tasks, such as compliance policies, whose owner you can switch.
- **Pilot Intune**: a setting that gives a workload to Intune for a pilot collection only.
- **Tenant attach**: uploading Configuration Manager devices to the Intune admin center to see and act on them there.
- **Hybrid joined**: joined to the on-premises domain and also registered with Microsoft Entra ID.
