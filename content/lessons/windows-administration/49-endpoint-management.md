# Module 49: Endpoint Management

Module 48 patched computers with WSUS and update rings. Companies also need to install applications, know what is on every machine and prove the machines are set up correctly. An **endpoint** is any device users work on: a desktop, laptop or server. **Endpoint management** is the work of running all of them from one place instead of walking from desk to desk. On-premises, Microsoft's tool for this is **Microsoft Configuration Manager** (often called ConfigMgr, MECM or SCCM, its older name). This module covers what it is made of, how it installs software, how it collects inventory, how you group devices into collections, and how it checks compliance.

## Lesson 1: Configuration Manager overview

Configuration Manager has a **site server** that holds the database (SQL Server) and runs the services, plus a **client** installed on every managed device. The client talks to the site, downloads policy (the list of things it should do) and reports back. You work in the **Configuration Manager console**, or in PowerShell.

### Key ideas
- A **site** is one Configuration Manager installation with a three-letter **site code**, such as `HQ1`. Most organizations need one **primary site**. Larger designs add more, but start simple.
- **Site system roles** are the services a site uses. The common ones: the **management point** (clients get policy and send data to it), the **distribution point** (stores the files clients download) and the **software update point** (connects to WSUS for updates).
- The **client** is the Configuration Manager agent. Its service is `CcmExec` (SMS Agent Host). Clients check for new policy on a schedule, by default every 60 minutes.
- The console has four workspaces: **Assets and Compliance** (devices, collections, compliance), **Software Library** (applications and updates), **Monitoring** (status and reports) and **Administration** (sites, security, client settings).
- **Client settings** control how clients behave: how often they inventory, whether they run compliance checks, and what users see in Software Center. Default settings apply to everyone, and you can override them for a collection.
- Configuration Manager stays on-premises. Module 74 covers Intune, the cloud-based equivalent, and the two can be combined.

### In practice
- Check the client on a managed PC:

```powershell
Get-Service -Name CcmExec
```

- The console includes a PowerShell module. Open it from the console (Connect via Windows PowerShell), or load it yourself and move to the site's drive:

```powershell
Import-Module "$($env:SMS_ADMIN_UI_PATH)\..\ConfigurationManager.psd1"
Set-Location HQ1:
Get-CMDevice -Name "HQ-PC014" | Select-Object Name, ClientVersion, IsClient
```

- On a client, open the **Configuration Manager** item in Control Panel and use the **Actions** tab to trigger a policy check right away (Machine Policy Retrieval & Evaluation Cycle).

### Common mistakes
- Assuming a device in the console is managed. The device can be discovered but have no working client.
- Putting every role on one server in production with no plan for growth or failure.
- Changing the default client settings for everyone when one group needs a different setting. Use a custom setting for that group.
- Forgetting that a client finds its management point through Active Directory or other published information, so a broken DNS or AD site setup breaks clients.

### Key terms
- **Endpoint**: a device a person or service uses, such as a PC or server.
- **Site code**: the short ID for a Configuration Manager site.
- **Management point**: the role clients contact for policy.
- **Distribution point**: the role that stores deployment files.
- **Client settings**: the rules for how clients behave.

## Lesson 2: Software distribution

Software distribution gets an application onto many machines without anyone visiting them. You package the application, copy the files to distribution points, then **deploy** it to a group of devices or users.

### Key ideas
- An **application** is the modern deployment type. It holds one or more **deployment types** (for example, an MSI for 64-bit Windows) and a **detection method**, a rule that says whether the software is already installed. The client runs the detection first, so it does not reinstall something that is present and it can report success honestly.
- A **package and program** is the older model: files plus a command line, with no detection. Use applications for new work.
- **Content** is the source files. You **distribute** it to one or more distribution points, and clients download it from the nearest one. Content must be on a distribution point before the deployment can succeed.
- A deployment has a **purpose**. **Available** means users can choose to install it from **Software Center**. **Required** means the client installs it at the deadline you set, whether or not the user asks.
- Installation can run as the system account, which is what you want for most software, and can run without a user signed in.
- Test on a small collection first, then widen the deployment, the same ring idea you used for patches.

### In practice
- Create an application from an MSI and deploy it as Required (the file path and names are examples):

```powershell
New-CMApplication -Name "Contoso VPN Client" -Publisher "Contoso" -SoftwareVersion "5.2"
Add-CMMsiDeploymentType -ApplicationName "Contoso VPN Client" `
    -ContentLocation "\\HQ-CM01\Source\VPN\vpnclient.msi" `
    -InstallationBehaviorType InstallForSystem
Start-CMContentDistribution -ApplicationName "Contoso VPN Client" -DistributionPointName "HQ-CM01.corp.contoso.com"
New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "All Workstations" `
    -DeployAction Install -DeployPurpose Required
```

- For an MSI, Configuration Manager reads the product code and builds the detection method for you. For an .exe, write the detection rule yourself, such as a file version or a registry key.
- In **Monitoring**, open **Deployments** to see how many devices succeeded, are in progress or failed.

### Common mistakes
- Deploying before content reaches the distribution point, then seeing "content not available" errors.
- Writing a weak detection rule, so the app reinstalls every cycle or is reported as failed when it worked.
- Deploying Required to a large group with no pilot and no maintenance window.
- Hard-coding a user's profile or drive in an installer command that runs as the system account.

### Key terms
- **Application**: a deployable item with deployment types and detection.
- **Detection method**: the rule that decides whether software is installed.
- **Deployment**: the assignment of software to a collection.
- **Required / Available**: forced install versus install on request.
- **Software Center**: the client app where users see and install deployments.

## Lesson 3: Hardware and software inventory

You cannot manage or secure what you do not know exists. Inventory gives you a searchable record of every client's hardware and software, stored in the site database.

### Key ideas
- **Hardware inventory** reads WMI classes on the client: computer model, memory, disks, operating system, BIOS, network adapters and the **installed programs** list. It runs on a schedule, by default every 7 days.
- Only changes are sent after the first full report (a **delta**), so inventory stays light on the network.
- **Software inventory** scans files, such as `.exe` files in chosen folders, and records their name, size and version. It is more targeted than the installed-programs list and is configured in client settings.
- **Discovery** finds devices and users (for example from Active Directory). Inventory comes only from devices that have a working client.
- You can read inventory in **Resource Explorer** for one device, in the console's device list, or in **reports**. Reports need a reporting services point, which uses SQL Server Reporting Services.
- Inventory is a snapshot. If a report looks wrong, check when the device last reported hardware inventory.

### In practice
- Turn inventory on or change its schedule in **Administration**, **Client Settings**, **Hardware Inventory**. A custom setting is better than editing the default.
- Force a client to inventory now instead of waiting a week. On the client, open the **Configuration Manager** control panel item, **Actions**, and run **Hardware Inventory Cycle**.
- Read a device's record from PowerShell, for example its operating system and when it was last active:

```powershell
Get-CMDevice -Name "HQ-PC014" -Fast | Select-Object Name, DeviceOS, LastActiveTime
```

- To answer "who has this program installed", use a built-in report such as **Software 08A**, or build a collection of devices with that program (see Lesson 4).
- Export a report to Excel or CSV from the report viewer for leadership.

### Common mistakes
- Trusting inventory that is days old for a decision that needs the current state.
- Collecting everything with software inventory on all drives, which makes data large and noisy.
- Expecting inventory for a device that is not a client or is powered off.
- Treating the installed programs list as complete. It lists programs that register an uninstall entry. Portable apps are missing.

### Key terms
- **Hardware inventory**: WMI-based data about a device and its installed programs.
- **Software inventory**: a scan of files on the device.
- **Delta**: only the changes since the last report.
- **Discovery**: finding devices and users to manage.
- **Resource Explorer**: the console view of one device's inventory.

## Lesson 4: Collections

A **collection** is a group of devices (or users) that you target. Almost every action in Configuration Manager, such as a deployment, an inventory change or a compliance check, goes to a collection.

### Key ideas
- A **device collection** holds computers. A **user collection** holds people. Deploy to devices when software belongs to the machine, such as a VPN client or driver.
- Every collection has a **limiting collection**. Its members can only come from that parent. The built-in starting points are **All Systems**, **All Desktop and Server Clients** and **All Users**.
- **Membership rules** fill a collection:
  - **Direct rule**: you pick named devices.
  - **Query rule**: a query, such as "operating system name contains Workstation", so devices join and leave on their own.
  - **Include** and **Exclude** rules: add or remove the members of another collection.
- A collection refreshes on a schedule (a **full update**, by default every 7 days) or with **incremental updates**, which add new matches within minutes. Incremental updates cost performance, so use them on few collections.
- Do not use too many collections, and avoid collections whose membership you cannot explain. Name them clearly, for example `All Workstations`, `Pilot - Finance PCs`.

### In practice
- Create a collection of all workstations that updates itself:

```powershell
New-CMDeviceCollection -Name "All Workstations" `
    -LimitingCollectionName "All Systems" `
    -RefreshType Periodic
Add-CMDeviceCollectionQueryMembershipRule -CollectionName "All Workstations" `
    -RuleName "Workstation OS" `
    -QueryExpression "select SMS_R_System.ResourceId from SMS_R_System where SMS_R_System.OperatingSystemNameandVersion like '%Workstation%'"
```

- Check how many devices joined:

```powershell
Get-CMDeviceCollection -Name "All Workstations" | Select-Object Name, MemberCount
```

- Check **Monitoring**, **Deployments** after you deploy to the collection, and confirm the count matches what you expect.

### Common mistakes
- Setting the wrong limiting collection, so the collection is empty or too wide.
- Deploying a Required application to **All Systems**, which includes servers and the site server itself.
- Waiting for a new device to appear in a collection without checking the update schedule.
- Using only direct rules for hundreds of devices, so the collection is out of date within a month.

### Key terms
- **Collection**: a group of devices or users to target.
- **Limiting collection**: the parent that bounds a collection's members.
- **Query rule**: a rule that adds members by a condition.
- **Include / Exclude rule**: borrow or remove another collection's members.
- **Incremental update**: a frequent membership refresh for new matches.

## Lesson 5: Compliance settings

Software and inventory tell you what is there. **Compliance settings** check that devices are configured the way policy says, and can fix some drift. For example, you can require that BitLocker is on.

### Key ideas
- A **configuration item (CI)** is one rule: a setting to check (a registry value, a script result, a WMI value) and the value it must have.
- A **configuration baseline** is a set of CIs you deploy to a collection. The client evaluates the baseline on a schedule you choose, then reports **Compliant**, **Non-compliant**, **Error** or **Unknown**.
- A rule can **remediate**: write the correct value back when it finds the wrong one. Remediation changes the machine, so test on a small group first.
- Compliance settings are for proving and measuring. To set a value on many machines as a standing rule, use Group Policy (Module 28) or Intune, and use a baseline to check that it worked.
- You see results per device and across the collection in the console and in compliance reports. This is the evidence an auditor or manager asks for.
- Compliance evaluation must be enabled in client settings (it is on by default) for the client to run baselines.

### In practice
- A simple BitLocker check can use a script in a CI that returns `True` when protection is on:

```powershell
(Get-BitLockerVolume -MountPoint "C:").ProtectionStatus -eq "On"
```

- In the console, go to **Assets and Compliance**, **Compliance Settings**, **Configuration Items**, create the CI with a script-based setting and a compliance rule that says the result must equal `True`. Add it to a **Configuration Baseline**, then **Deploy** the baseline to `All Workstations` with a daily schedule.
- Read the result under the baseline's **Deployments** tab, or on a client in the Configuration Manager control panel, **Configurations** tab, where the user or admin can click **Evaluate**.
- Report the number of non-compliant devices to the owner of the policy and list who needs follow-up.

### Common mistakes
- Turning on remediation for a setting you have not tested on a pilot collection.
- Writing a script that errors on some Windows versions, so devices report Error instead of a real answer.
- Reading "Compliant" as "secure". The baseline only checks what its rules say.
- Never reviewing the results, so non-compliant devices stay that way for months.

### Key terms
- **Configuration item (CI)**: one setting and the value it must have.
- **Configuration baseline**: a deployable group of CIs.
- **Compliance evaluation**: the client's check against a baseline.
- **Remediation**: automatically setting the value back to the required one.
- **Non-compliant**: a device that failed at least one rule.

## Lesson 6: Co-management with Intune

Many organisations now manage the same Windows devices with both Configuration Manager and Microsoft Intune. **Co-management** is the supported way to do that: both tools manage one device, and you choose which tool is in charge of each kind of task.

### Key ideas
- A co-managed device has the **Configuration Manager client** and is also **enrolled in Intune**. It must be joined to Microsoft Entra ID, either hybrid joined (domain joined and registered with Entra ID) or Entra joined, depending on how it was set up.
- Co-management is switched on in the Configuration Manager console, using the cloud attach settings. Intune licences are needed for the users or devices that are enrolled.
- Work is split into **workloads**, such as compliance policies, resource access policies, device configuration, endpoint protection, Windows Update policies, Office Click-to-Run apps and client apps. For each workload you choose who is in charge: **Configuration Manager**, **Pilot Intune** or **Intune**.
- **Pilot Intune** moves a workload to Intune for a pilot collection only. It lets you test with a few devices before moving everything.
- A workload is owned by one tool at a time. Moving it does not delete the old tool's work, but the device follows the new owner's policy from then on.
- **Tenant attach** is different. It uploads your Configuration Manager devices to the Intune admin center so you can see them there and run some actions remotely, without enrolling them in Intune.
- Co-management is a path, not a deadline. Many teams stay co-managed for a long time, moving one workload at a time.
- Devices away from the office need a way to reach Configuration Manager over the internet, such as a cloud management gateway or an internet-based setup, or they can only be managed by Intune.

### In practice
- Plan before you click. Write down, per workload, who owns it today and who should own it after. A common first move is **compliance policies**, then **Windows Update policies**, because they are easy to test and easy to move back.
- In the console, open **Administration**, **Cloud Services**, **Co-management** and run the configuration wizard. Pick the **Pilot** collection first, such as `Pilot Intune Devices`, and leave every workload on Configuration Manager.
- Move one workload slider to **Pilot Intune**, wait for the pilot devices to take the new policy, and check them in both consoles.
- On a pilot device, confirm that it reports both management tools:

```powershell
dsregcmd /status | Select-String "AzureAdJoined|DomainJoined"
Get-Service CcmExec
```

- After a clean pilot, move the slider to **Intune** for everyone, and record the date and the reason in your change log.

### Common mistakes
- Moving every workload to Intune on day one instead of one workload at a time with a pilot.
- Leaving both tools with overlapping policies for the same setting, so the device gets conflicting results.
- Forgetting that a laptop off the corporate network cannot reach an on-premises Configuration Manager site, so apps and updates stall.
- Treating tenant attach and co-management as the same thing.
- Not telling the help desk which tool now owns which workload, so they troubleshoot in the wrong console.

### Key terms
- **Co-management**: managing one Windows device with both Configuration Manager and Intune.
- **Workload**: a group of management tasks, such as compliance policies, whose owner you can switch.
- **Pilot Intune**: a setting that gives a workload to Intune for a pilot collection only.
- **Tenant attach**: uploading Configuration Manager devices to the Intune admin center to see and act on them there.
- **Hybrid joined**: joined to the on-premises domain and also registered with Microsoft Entra ID.
