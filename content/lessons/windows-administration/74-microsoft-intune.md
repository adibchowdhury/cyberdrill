# Module 74: Microsoft Intune

Microsoft Intune is the cloud service that manages company laptops, phones and tablets. Instead of a device having to sit on the office network and talk to a domain controller, it checks in with Intune over the internet, receives its settings and apps, and reports whether it follows company rules. This module covers the core cycle of cloud device management: bringing devices in, configuring them, checking compliance, deploying apps, taking remote actions, and removing local administrator rights.

## Lesson 1: Device enrollment

Northwind Traders has 120 staff, half of them working from home, and it buys a batch of new laptops. With a classic domain, IT would unpack each one, join it to the domain at the office and install software before handing it over. That does not work when the laptop goes straight to a courier and the person who will use it lives two hundred kilometres away. The answer is **enrollment**: a device connects itself to the company's Intune tenant over the internet, and from then on the company can configure and check it from the cloud. This lesson explains what enrollment actually does, the main ways to enroll company and personal devices, and how to roll it out without locking anyone out.

### What enrollment does

Windows has a management feature built in called **MDM**, short for mobile device management. It lets an outside service send settings to the device and receive reports from it, using a standard protocol over HTTPS. Intune is such a service. Enrollment is the act of telling the device "this is your management service", and giving it a certificate it uses to prove itself on later visits. Until a device is enrolled, Intune cannot see it, configure it or install anything.

After enrollment the device **checks in** with Intune regularly, and also whenever the user signs in or you press Sync. Right after enrollment the check-ins are frequent (every few minutes at first, then every quarter of an hour for a couple of hours), and after that a Windows device checks in about every eight hours. A change you make in the admin center, such as assigning a profile, also notifies online devices to sync, though the notice can take anywhere from moments to a few hours to arrive. Each visit it asks "is there anything new for me?", applies the policies and apps waiting for it, and reports its state back. Nothing has to be inside the office, because the device calls out to the service. That is the big difference from Group Policy, which needs a line of sight to a domain controller.

### Joined to the cloud directory

Enrollment depends on the device having an identity in **Microsoft Entra ID**, the cloud directory the previous modules described. A device can have a work identity in one of several ways. It can be **Entra joined**, which means it signs in with a work account directly and is not part of an on-premises domain. It can be **Entra hybrid joined**, which means it is joined to your on-premises Active Directory and also registered in Entra ID. Or it can be only **Entra registered**, which is what happens when someone adds a work account to a personal device. The first two are company-owned setups, and the third is the usual choice for personal devices.

### Windows Autopilot for company devices

The standard way to prepare new company laptops is **Windows Autopilot**. It is a set of cloud services that turns a laptop straight from the box into a configured one with no IT hands on it. For the classic Autopilot method, the device must first be registered with your tenant using its **hardware hash**, a unique fingerprint of the machine. The supplier can often register the hash for you when you buy. You create a **deployment profile**, which says how the setup should behave, and assign it to a group of devices.

Then the user's experience is simple. They unbox the laptop, connect to Wi-Fi and the device contacts Microsoft. It recognises its hash, learns which company owns it, shows that company's sign-in page, and the user signs in with their work account. The device joins Entra ID, enrolls in Intune automatically, and installs whatever you have assigned. Microsoft also offers a newer method called **Autopilot device preparation**. It adds the device to a chosen security group at the moment it enrolls, so the apps and scripts you assigned to that group arrive straight away, and it shows the user a percentage progress bar during setup. It supports only Entra join and recent builds of Windows 11, so check the current documentation to see which method fits your devices, because the options keep developing.

During that first setup with classic Autopilot, an **Enrollment Status Page** can hold the user at a progress screen until the required apps and policies have arrived. That avoids the problem of someone starting to work on a half-configured laptop.

### Automatic enrollment and personal devices

A device that is already joined to Entra ID, or hybrid joined, can enroll without Autopilot. If you turn on **automatic MDM enrollment** and set its scope to the right users, the device enrolls the moment its user signs in. The scope can be "all", "some" (a chosen group) or "none", and starting with "some" lets you test before everyone is affected.

Personal phones and laptops are different. People will not accept a company taking over their own device, and you should not want to. A user adds their work account through Settings, and the company manages the work apps and data on that device, not the whole device. If someone leaves, you remove the work data and the person keeps their photos.

### Controls and groups

You can set **enrollment restrictions** to decide which platforms may enroll and how many devices a user may have. Everything after enrollment is **targeted at groups** in Entra ID. A group can contain users or devices, and profiles, apps and policies are all assigned to groups. Designing a few sensible groups at the start, such as "All staff laptops" and "Pilot laptops", pays off in each later lesson.

Finally, check licensing. Users need a licence that includes Intune, such as Microsoft 365 Business Premium or Microsoft 365 E3, before their devices can enroll.

### In practice

In the Intune admin center, open **Devices** and then **Enrollment**. Check **Automatic Enrollment** and set the MDM user scope to a pilot group first, before widening it.

For Autopilot, import the hardware hashes (the supplier can often provide them), create a **deployment profile** and assign it to a device group. Add an Enrollment Status Page so the user waits at setup until required apps and policies arrive.

On an enrolled test device, check the connection from a command prompt:

```cmd
dsregcmd /status
```

`dsregcmd /status` prints the device's join state. Look in the **Device State** section for `AzureAdJoined : YES`, and in the **Tenant Details** section for the tenant and the MDM URL. Then open **Settings**, **Accounts**, **Access work or school** to see the connected work account and its management information.

### Common mistakes

- Turning on automatic enrollment for everyone before testing with a pilot group.
- Forgetting licensing: users need an Intune-capable licence such as Microsoft 365 Business Premium or E3.
- Registering a device with the wrong tenant, so it cannot be reassigned easily.
- Treating a BYOD phone like a company laptop and asking for a full wipe.

### Key ideas

- Enrollment connects a device to Intune over the internet so it can be configured and checked from the cloud.
- Devices need an identity in Entra ID: joined, hybrid joined or registered.
- Autopilot prepares company laptops with no IT hands; personal devices enroll in a lighter way.
- Everything is targeted at groups, and a pilot group comes first.

### Key terms

- **Enrollment**: connecting a device to Intune so it can be managed.
- **Autopilot**: a service for setting up company Windows devices with no IT touch.
- **Hardware hash**: a unique device identifier used to register it with Autopilot.
- **MDM**: the management channel built into Windows and mobile operating systems.
- **Entra join**: giving a device an identity in Entra ID, with no on-premises domain.

## Lesson 2: Configuration profiles

Once Northwind's laptops are enrolled, the next question is how to make them behave: turn on disk encryption, switch the firewall on, lock the screen after five minutes. In a domain you would write Group Policy objects. Intune does the same job through **configuration profiles**, which reach devices on any network. This lesson explains how a profile is built, how it reaches a device, and how to read the result so you know a setting really arrived.

### What a profile is

A **configuration profile** is a named group of settings, together with a list of who receives it. You write it once in the admin center, assign it to a group, and every enrolled device in that group applies it at its next check-in. The settings can be as small as one switch or as broad as a full security baseline. Because the device calls Intune, it does not matter whether the laptop is in the office, at home or in a cafe.

Intune offers two main ways to build one. **Templates** are ready-made profiles for common jobs, such as endpoint protection or device restrictions, with a short list of options. The **settings catalog** is a single searchable list of thousands of Windows settings. If you know the setting you want, the catalog is usually the right place, because new settings appear there first and you pick exactly what you need rather than adjusting a template.

### How a setting actually reaches the device

Behind every setting there is a Windows component that applies it, called a **configuration service provider**, or **CSP**. A CSP is the part of Windows that receives a setting from the management service and writes it into the operating system. The Intune profile says "BitLocker, require encryption", Intune delivers it over the MDM channel, and the relevant CSP changes the device. You rarely deal with CSPs directly, but the name is useful because documentation and logs refer to it.

Many settings are the same ones Group Policy sets, with the same effect, and Intune can import ADMX templates for settings that have no built-in equivalent. If your company has years of Group Policy, you do not have to start from nothing: **Group Policy analytics** in Intune reads an exported GPO and reports which settings have an Intune equivalent and which do not. That tells you how much of the old estate you can move.

### Assigning a profile

An assignment names a group and says whether to **include** or **exclude** it. You can include "All staff laptops" and exclude "Kiosk laptops". An **assignment filter** narrows the target further by device properties, for example only devices that run Windows 11 or belong to a certain manufacturer. A profile that has no assignment does nothing, which is a common reason a setting appears not to work.

Choose carefully between targeting users and targeting devices. A setting about the machine, such as BitLocker or the firewall, belongs on a device group. If you target a user group, the setting follows the person to every device they sign in on, including ones where it was never intended, such as a shared meeting-room PC.

### Reading the result

Never assume that a setting applied just because the profile exists. For each profile Intune shows a per-device status. **Succeeded** means the device applied the setting. **Error** means it tried and failed. **Conflict** means two profiles set the same item to different values, so neither takes effect cleanly. **Not applicable** means the setting does not suit that device, for example a Windows 11 setting on Windows 10. Open the profile, look at the devices in error or conflict, and read the detail.

Conflicts usually come from overlapping profiles, such as one for the finance team and one for all staff that both set the screen lock. Designing profiles so that each setting is set in only one place avoids most of this. The same advice applies to hybrid-joined devices, where Group Policy and Intune might both set the same item. Decide which one is the source for each setting and leave the other alone, or the winner may not be the one you expect.

### Testing before you roll out

A mistake in a profile reaches every targeted device quickly, and some settings, such as a firewall rule or an encryption requirement, can make a laptop unusable. So assign a new profile to a small pilot group first, read the per-device status, force a sync on one device to see the effect immediately, and only then widen the assignment. A good pilot group is a handful of willing people from different teams, plus a few IT laptops, so that you see how the change behaves on varied hardware and with varied habits. If the pilot shows a problem, remove the assignment, which stops the profile applying. What happens to the setting on the device depends on the CSP behind it: some CSPs remove the setting and some leave it in place, which Microsoft calls tattooing, so check one device afterwards. That is still far easier than repairing hundreds of devices.

### In practice

Create a profile in the admin center: **Devices**, **Configuration**, **Create**, **New policy**, choose **Windows 10 and later** and **Settings catalog**. Search and add the BitLocker, Windows Firewall and screen lock timeout settings, then assign it to a pilot group. Watch the per-device status on the profile's page.

On a test device, force a sync with **Settings**, **Accounts**, **Access work or school**, select the work account, then **Info**, then **Sync**. Read what happened in Event Viewer under **Applications and Services Logs**, **Microsoft**, **Windows**, **DeviceManagement-Enterprise-Diagnostics-Provider**, **Admin**. Errors in this log name the setting and the error code.

### Common mistakes

- Creating several overlapping profiles, then spending hours debugging conflicts.
- Targeting a user group for a device-level setting, so the setting follows the user to unrelated devices.
- Skipping a pilot. A bad BitLocker or firewall setting reaches every device within the hour.
- Assuming a setting applied because the profile exists. Always read the device status.

### Key ideas

- A configuration profile is a set of settings plus an assignment, applied at each check-in.
- The settings catalog is the searchable list of Windows settings, and templates cover common jobs.
- Assign device settings to device groups, and read Succeeded, Error, Conflict and Not applicable for each device.
- Set each setting in one place only, and pilot every new profile.

### Key terms

- **Configuration profile**: a set of settings assigned to devices or users.
- **Settings catalog**: the searchable list of all configurable Windows settings.
- **CSP**: the Windows component that receives and applies a setting.
- **Assignment filter**: a rule that narrows who receives a profile.
- **Group Policy analytics**: an Intune tool that compares existing GPOs with Intune settings.

## Lesson 3: Compliance policies

A configuration profile pushes settings. But how does Northwind know that every laptop really is encrypted, patched and protected, and what should happen if one is not? A **compliance policy** answers that. It describes a healthy device, checks each enrolled device against that description, and marks the result **compliant** or **noncompliant**. On its own, that is just a report. Its real value comes when it is tied to access control, so that a laptop that fails the check cannot open company mail. This lesson explains how to write the rules, how noncompliance is handled over time, and how to connect the result to Conditional Access safely.

### Checking, not changing

The difference from the previous lesson is worth stating clearly. A configuration profile **changes** the device. A compliance policy only **evaluates** it. If a compliance rule says BitLocker must be on and a user has turned it off, the policy does not turn it back on. It reports the device as noncompliant, and something else, such as the profile that enforces BitLocker, or the user, has to fix it. The usual design uses both: profiles to apply settings, and a compliance policy to verify that they are still in place.

### What a policy can check

For Windows, a compliance policy can require a minimum operating system version, BitLocker encryption, Secure Boot, a working firewall and antivirus, and a password of a minimum strength. It can also set the highest acceptable **device threat level**, a score Microsoft Defender for Endpoint calculates from the threats found on the device. If a laptop is found with malware that has not been cleaned up, its threat level rises, and the compliance policy can mark it noncompliant even though all its settings are correct.

Start with a few rules that matter and that you know the devices can meet. A policy that fails every laptop on its first day teaches people to ignore it. Add stricter rules in later versions once the first set is stable, and tell users before each change, so that a rule such as a higher minimum Windows build arrives with a reminder rather than a surprise.

### What happens when a device fails

Every compliance policy has a default action, **mark device noncompliant**, which cannot be removed and is set to happen at day 0, immediately. You can add **actions for noncompliance** and set a schedule for each, from 0 to 365 days after the device is first marked noncompliant. The other actions include sending an email to the user and, on Windows, **add device to retire list**. That last one does not retire anything by itself: it puts the device on a list in the admin center, and an administrator must choose to retire it. A fair arrangement for Northwind is to give the user a **grace period** by moving the mark-noncompliant action from day 0 to a later day, to send an email on day 1 asking them to fix the problem, and to add the device to the retire list after thirty days if nothing changes, so that an administrator can review it. The grace period matters because a user who lets Windows updates slip by a day should be reminded, not locked out in the middle of a customer call.

### Connecting compliance to access

The compliance state becomes powerful when **Conditional Access** uses it. Conditional Access is the part of Entra ID that decides, at each sign-in, whether to allow, block or challenge the user, using conditions such as who they are, where they are and what device they use. One of the available requirements is "require device to be marked as compliant". With it, a user on a compliant laptop opens Microsoft 365 as normal, and a user on a noncompliant or unmanaged device is turned away.

This is also where mistakes become costly. If the policy requires compliant devices before any compliance policy exists, every device is unevaluated and everyone is locked out. A safer order is to create the compliance policy first, assign it, let devices report, check how many are compliant, and only then create the Conditional Access policy. Start it in **report-only** mode, which records what would have happened without blocking anyone, and review the results before you enforce it. Always exclude one or two **emergency access accounts** from the policy so that a mistake cannot lock the administrators out too.

### Gaps and timing

Two details catch people out. First, compliance depends on the device checking in. A laptop that has been switched off for two weeks keeps the state it last reported until it connects again, so a compliant label can be out of date. A tenant setting, the **compliance status validity period**, limits this: a device that has not reported within it (30 days by default, configurable from 1 to 120) is treated as noncompliant. Second, there is a tenant-wide setting that says how to treat devices that have **no compliance policy assigned**. The default treats them as compliant. Changing it to noncompliant means a device with no policy cannot slip through, which is a safer choice once your policies cover everyone. You find it under **Endpoint security**, **Device compliance**, **Compliance policy settings**, as **Mark devices with no compliance policy assigned as**.

### In practice

Create a policy under **Devices**, **Compliance**, **Create policy**, platform **Windows 10 and later**. Require BitLocker, Secure Boot and a minimum OS build. Under **Actions for noncompliance**, keep the immediate **Mark device noncompliant** action, add a second action to send an email to the user after one day, and add an **Add device to retire list** action after thirty days if you want an administrator to review old failures.

In the Entra admin center, under **Protection**, **Conditional Access**, create a policy that grants access to Microsoft 365 only when the device is marked compliant, and switch it to **Report-only** first. Exclude the emergency access accounts.

To investigate, open **Devices**, **Monitor**, **Noncompliant devices**, then choose a device to see exactly which setting failed.

### Common mistakes

- Turning on a Conditional Access requirement before devices have a compliance policy, locking everyone out.
- Setting no grace period, so users are blocked while a fix is on its way.
- Forgetting the emergency access accounts when writing the Conditional Access policy.
- Reading "compliant" as "secure". It only means the checked rules passed.

### Key ideas

- Profiles change devices; compliance policies only check them and report compliant or noncompliant.
- Actions for noncompliance run on a schedule (the retire action only lists the device; an administrator does the retiring), so a grace period and reminders come before blocking.
- Conditional Access can require a compliant device, and it should start in report-only mode.
- Compliance state can be out of date until a device checks in again.

### Key terms

- **Compliance policy**: rules that define a healthy managed device.
- **Noncompliant**: a device that fails at least one required rule.
- **Conditional Access**: Entra ID policy that grants or blocks access based on conditions.
- **Grace period**: time allowed to fix a problem before access is blocked.
- **Device threat level**: a risk score from Microsoft Defender for Endpoint.

## Lesson 4: App deployment

Every laptop at Northwind needs the same things: Microsoft 365 Apps, a web browser, the VPN client, and for the finance team an accounting package. In the old model, a technician installed these, or the user hunted for installers and asked for permission. With Intune you describe each app once, say who should have it, and the device installs it at its next check-in. This lesson explains the types of app Intune can deploy, how the most common type, the Win32 app, is packaged, and how to know whether an installation really worked.

### Choosing the app type

Intune supports several kinds of app, and the right choice depends on what you are installing. **Microsoft Store apps** come from the Store. **Microsoft 365 Apps** and **Microsoft Edge** have their own built-in entries, with options for the channel and the languages. A **web link** adds a shortcut to a website. A **line-of-business (LOB) app** is a single installer package, such as an MSI file, that you upload as it is. And a **Win32 app** is Intune's name for a traditional Windows program, such as an `.exe` installer or a more complex MSI with options. It is the most flexible and the most common type, and the rest of this lesson uses it.

### Packaging a Win32 app

Intune does not take a raw installer. It takes a package in a format called `.intunewin`, which you create with the **Microsoft Win32 Content Prep Tool**. The tool collects the installer and its files into one encrypted package that Intune can store and deliver. After uploading the package, you give Intune four pieces of information.

The **install command** is what the device runs, such as `msiexec /i setup.msi /qn`. The `/qn` means no user interface, which is essential: Intune installs apps with no one present, so a command that opens a window hangs forever. The **uninstall command** removes the app later, and without it you cannot retire the app cleanly. The **detection rule** tells Intune whether the app is installed, which matters more than it first seems. It can check for a file, a registry key, an MSI product code, or the result of a PowerShell script you supply, and when you add several rules, all of them must be met for the app to count as detected. Intune runs the detection before installing, to skip devices that already have the app, and after installing, to decide whether it succeeded. If a required app is later found missing, Intune offers it again within about 24 hours. Finally, requirements such as minimum Windows version stop the app being offered to devices that cannot run it.

A weak detection rule is the commonest source of trouble. If it looks for a folder that exists before the install, Intune thinks the app is present and never installs it. If it looks for something the installer never creates, Intune reports failure after a perfect install.

### Who gets the app and how

An **assignment** names a group and an intent. **Required** means the app installs automatically with no user action. **Available for enrolled devices** puts it in the **Company Portal**, an app on the device where users browse and install optional software themselves. **Uninstall** removes it. A single app can have several assignments, for example required for finance and available for everyone else.

Apps can also depend on each other. You can set a **dependency**, so that a required runtime is installed first, and **supersedence**, so version 2 replaces version 1 and the old one is removed. These save a lot of manual ordering when you update software.

### How the install runs on the device

Win32 apps are installed by a small agent called the **Intune Management Extension**. Intune puts it on the device automatically when you assign it a Win32 app or a PowerShell script. The agent checks in with Intune on a regular cycle, downloads the package, runs the install command, evaluates the detection rule and reports the result. The agent itself runs as **System**, the high-privilege account Windows services use, and System has no desktop. Each app also has an install behavior of System or User; most installers are set to System. Microsoft states that Intune does not support interactive installations, so an installer that expects a user to click Next will wait until it times out (60 minutes by default). It is also why you should test your install command as System before you deploy it, which is possible with a tool such as PsExec on a test machine.

### Rolling out sensibly

Large apps and many devices create load. If you make a big application required for everyone at once at nine in the morning, the network and the help desk both feel it. Assign to a pilot group first, then widen in stages, for example ten percent of devices a day. Also think about when users are affected: an install that closes their browser or restarts the machine in the middle of the morning is a poor experience, so choose restart behaviour in the app settings that fits, such as allowing the user to postpone. After the pilot, check the app's **Device install status** page in Intune, which lists the devices that succeeded, failed or are pending, with an error code.

### In practice

Package the VPN client on your admin PC. `-c` is the folder holding the installer files, `-s` is the setup file and `-o` is where to put the result:

```cmd
IntuneWinAppUtil.exe -c C:\Source\VPN -s setup.msi -o C:\Output
```

In **Apps**, **Windows**, **Add**, choose **Windows app (Win32)**, upload the `.intunewin` file, and enter `msiexec /i setup.msi /qn` as the install command and the matching uninstall command. Add the MSI product code as the detection rule and assign the app as **Required** to a pilot group.

Check progress under the app's **Device install status**. On a failing device, read the agent's log:

```powershell
Get-Content "C:\ProgramData\Microsoft\IntuneManagementExtension\Logs\IntuneManagementExtension.log" -Tail 50
```

`-Tail 50` shows the last 50 lines, which is where the most recent install attempt and its error appear.

### Common mistakes

- A weak detection rule that reports success when the install failed, or fails when it succeeded.
- Installer commands that show a window. They hang because System has no desktop.
- Making a large app Required to everyone at 9am. Stagger large deployments.
- Forgetting an uninstall command, so the app cannot be removed later.

### Key ideas

- Intune deploys several app types, and Win32 is the flexible choice for traditional installers.
- A Win32 app is packaged as `.intunewin` with an install command, an uninstall command and a detection rule.
- Required installs automatically, Available appears in the Company Portal, and Uninstall removes the app.
- The Intune Management Extension runs installs as System, so commands must be silent.

### Key terms

- **Win32 app**: a traditional installer packaged for Intune as `.intunewin`.
- **Detection rule**: a check that tells Intune whether an app is installed.
- **Required and Available**: automatic install versus user choice in the Company Portal.
- **Intune Management Extension**: the device agent that installs Win32 apps and runs scripts.
- **Company Portal**: the app where users install optional apps and see their device.

## Lesson 5: Remote device actions

It is Friday evening and a Northwind salesperson phones to say her laptop was left on a train. It contains customer data. Or a laptop is frozen and the owner is in another city, or a colleague is leaving and returning a laptop that must be wiped for the next person. In each case IT cannot touch the device, but Intune can still reach it. A **remote action** is a command you send from the admin center, and the device carries it out the next time it checks in. This lesson explains the actions available, how to choose between the destructive ones, and why a command to a lost laptop may not do anything yet.

### Everyday actions

Most remote actions are mild and useful in daily support. **Sync** tells the device to check in now, which speeds up testing a new policy. **Restart** reboots it, for example to finish an update. **Remote lock** locks the screen until the user enters a code or password, which is the right first reaction when a device is lost and may be found again. **Collect diagnostics** gathers logs from the device for you to read, so you can troubleshoot without a remote session. **Rotate BitLocker recovery keys** replaces the stored recovery key with a new one, which you do after someone has used the old key. You can also start a **Microsoft Defender scan** and **update the definitions** remotely.

### Retire and wipe

The two serious actions look similar and have very different consequences, so learn them carefully. **Retire** removes the company's presence from the device. It unenrolls the device from Intune, removes the settings and certificates Intune delivered, uninstalls the apps Intune installed (with exceptions: Microsoft 365 Apps stay, and Win32 apps installed by the Intune Management Extension are not uninstalled), and leaves personal files alone. This is the right action when someone leaves and their own phone or laptop was enrolled, because you remove only what belongs to the company. On a Windows device that is Entra joined it also unjoins the device, so nobody can sign in with a work account afterwards; use it on a company laptop only when you mean it.

**Wipe** resets the device to its factory state and deletes everything, including personal data. That is the right action for a company-owned laptop that is lost or stolen, or that is being reused by someone else. Two related actions are lighter. **Fresh Start** removes the apps the manufacturer pre-installed. If you tick **Retain user data on this device**, the device stays Entra joined, re-enrolls when a work user signs in, and the contents of the user's Home folder are kept; if you do not, the device returns to the finished out-of-box state. **Autopilot Reset** removes personal files, apps and settings but keeps the device enrolled and joined, which suits a laptop being passed to a new user. The Windows wipe also has options, such as keeping the enrollment and user account, or continuing the wipe even if the device loses power.

Matching the action to the device is the main decision. A company-wipe on a personal phone deletes the owner's photos, and that is the standard way to turn a small incident into a large complaint.

### The command waits for the device

All remote actions work the same way: Intune records the command, and the device runs it when it next connects to the internet. For a laptop in a drawer, that may be immediately. For a laptop left on a train with its Wi-Fi off, the command waits until someone connects it, and may never run. The admin center shows the action as pending until the device responds.

This has two consequences. First, a wipe is not a guarantee of protection for a lost device, so the other defences matter: disk encryption (BitLocker) means the data is unreadable even if nobody ever connects the device, and Entra ID lets you **disable the user's account and revoke their sessions**, which stops a thief from using signed-in apps. Do these in addition to the wipe. Second, **never delete the device record from Intune before the wipe has finished**. For a managed device, deleting the record hides it from the admin center and starts a retire, not a wipe, and Microsoft notes that retire, wipe and delete override other pending actions. A lost laptop would then lose its company management but keep its data. Delete the record afterwards.

### Controlling who can act

A wipe is destructive and cannot be undone, so not everyone in IT should be allowed to send one. Intune uses **role-based access control**: a built-in or custom role lists the permitted actions, and you assign it to people. Give the permission to wipe to a small help desk role, and give other technicians a role that can sync and restart. Every action is recorded in the **audit log** with who sent it and when, which is useful when someone asks why their laptop restarted at lunch time.

### Recovering from a lock-out

Remote actions also help when a user cannot get in. If a laptop asks for a BitLocker recovery key, perhaps after a firmware update, the help desk can look up the key from the device's page in Intune, read it to the user and, once the device is back in use, rotate it. This removes most reasons to keep recovery keys in a spreadsheet. Because the key is looked up on the device's own page, access to it is controlled by the same roles and recorded in the same audit log as the other actions, and a user who reads a key aloud on the phone cannot reuse it later once you have rotated it. Give the permission to view recovery keys to the help desk role and to nobody else.

### In practice

Open **Devices**, **All devices**, pick the laptop and choose **Sync** to make a new policy arrive sooner.

For a lost laptop, send **Remote lock** first if it may be found, then **Wipe** if not. In Entra ID, disable the user's sign-in and revoke their sessions. Confirm in the device's page that the action shows as pending and later as complete.

To help a user locked out of a drive, open the device in Intune and choose **Recovery keys**. After they have used it, send **Rotate BitLocker recovery keys**.

Restrict the wipe permission to a small help desk role under **Tenant administration**, **Roles**.

### Common mistakes

- Wiping a personal phone with a corporate wipe, deleting the owner's photos.
- Deleting the device record before the wipe has finished.
- Believing an offline device is protected. The command waits until it connects.
- Letting every technician perform wipes.

### Key ideas

- A remote action is a command the device carries out when it next checks in.
- Retire removes company data and keeps personal data; wipe erases everything.
- A lost device might never receive the command, so also use encryption and disable the account.
- Do not delete the device record until the wipe is finished, and limit who may wipe.

### Key terms

- **Retire**: remove company data and management but keep personal data.
- **Wipe**: erase the device back to factory settings.
- **Remote lock**: lock the screen until the user enters a passcode.
- **Autopilot Reset**: return a device to its enrolled, ready state.
- **Fresh Start**: remove pre-installed apps while keeping the user's data.

## Lesson 6: Endpoint Privilege Management and removing local admin

Suppose a Northwind employee, Sam, is a local administrator on his laptop because years ago he needed to install a printer driver. One afternoon he opens a malicious attachment. The malware inherits Sam's rights, so it can turn off antivirus, install itself permanently and read other people's credentials from memory. Had Sam been a standard user, most of this would have failed. Removing local administrator rights is among the most effective hardening steps there is, and also among the most disliked, because people still need to run a few tasks that require elevation. This lesson shows how to take the rights away and how **Endpoint Privilege Management** lets people do the approved few things safely.

### Why standing admin rights are dangerous

A **standard user** can run programs and change their own settings, but cannot change the system for everyone: no installing drivers, no disabling security tools, no editing protected areas. A **local administrator** can do all of that. Anything the user runs gets the same rights, whether the user meant to run it or not, which is why malware is happiest on an administrator's laptop. Also, administrator rights on a laptop let an attacker harvest credentials, and if the laptop also holds a privileged cloud or domain sign-in, the damage spreads.

The principle that applies is **least privilege**: give people only the rights the job needs. Nearly everybody at Northwind needs to run office applications, and nearly nobody needs to administer the machine.

### The problem with just taking it away

If you remove admin rights on a Monday, by Monday afternoon the help desk is full. A user cannot install a new version of a tool, a driver update prompts for an administrator password, a developer cannot run a utility that needs elevation. People respond by asking for admin back, and the project is abandoned. What is needed is a way to allow a **specific action** by a standard user without making the user an administrator. Think of a hotel: guests do not get the master key, but the desk can open one particular room for one particular guest when there is a good reason. EPM plays the part of the desk, and the rules are the list of rooms it may open.

### How Endpoint Privilege Management works

**Endpoint Privilege Management (EPM)** is the Intune feature that does exactly this. A standard user keeps standard rights. When they need to run a particular application that requires elevation, EPM runs that one application with elevated rights, according to a rule you wrote. Only the named file gets the rights, and only for that run. The user does not become an administrator, and nothing else they run gets the rights.

EPM is not in the base Intune plan. It is licensed as part of Intune's advanced capabilities, so check the licensing in your tenant before planning around it. Licences change over time, so confirm in current Microsoft documentation. EPM can elevate `.exe` files, `.msi` installers and `.ps1` scripts. It elevates through a virtual account that is not added to the local Administrators group, except for the **elevate as current user** type.

You use two kinds of policy. An **elevation settings policy** turns EPM on for a group of devices, sets the default behaviour for elevation requests, and controls whether elevations are reported. **Elevation rules policies** then describe specific files and what should happen when someone runs them.

### Choosing the elevation type

A rule picks one of several behaviours. **User confirmed** lets the user approve the elevation, with a click, and may require a business reason or a sign-in; it works well for common, low-risk tools. **Automatic** elevates a trusted file silently, which suits a signed installer that the company already vets. **Support approved** sends a request to the help desk, who approve or deny it first, which suits rarely used and riskier tasks. There are two more: **Elevate as current user**, for apps that need the signed-in user's own profile, which Microsoft says widens the attack surface and should be used only when virtual-account elevation fails, and **Deny**, which blocks a known file from ever running elevated. Start with user confirmed and justification for most tools, and move to automatic only for software you fully trust.

### Identifying the file safely

A rule must say which file it covers, and this is where care matters. You can identify a file by its name, its **hash** (a fingerprint of its exact contents), its **publisher certificate** (who digitally signed it) or its path. A file name alone is weak: an attacker can save a harmful program called `setup.exe` and it would match the rule. A hash or publisher is much stronger, because the attacker cannot forge either. Never write a rule that elevates a general tool such as `cmd.exe` or PowerShell, because anyone could use it to do anything with admin rights, which defeats the whole purpose.

### Going further: reports and removing the group

EPM records every elevation. After a few weeks of reports you can see which applications people actually ask for and add rules for them, so the rule list grows from evidence instead of guesses. When the rules cover real needs, take the users out of the local **Administrators** group. Intune can set the membership of local groups with an **Account protection** policy. For the built-in administrator account that remains on each laptop, use **Windows LAPS** (Local Administrator Password Solution), which gives every device a different password and changes it automatically, so a password stolen from one laptop is useless on another. A shared local admin password that is identical on every laptop is one of the most common ways an attack spreads across a company.

### Rolling it out

The usual order is to turn on EPM in audit mode for a pilot group, collect reports, build rules for the common tasks, tell users what will change, and then remove the admin rights in stages while the help desk is ready. Doing it all on one day, before rules exist, is how the project fails. Keep a way back for each person, such as an approved request path through support, so that a genuine need on a Tuesday afternoon does not turn into a permanent exception. Review the reports again after the change, because new needs appear when people stop having admin rights, and a short list of rules that is kept current is worth more than a long one that nobody has read for a year.

### In practice

Turn on EPM under **Endpoint security**, **Endpoint Privilege Management**: create an **elevation settings policy** and assign it to a pilot group. Then create an **elevation rules policy** for a signed installer, set to **User confirmed** with a required justification.

Remove local admin by setting the local Administrators group membership with an Account protection policy, then check a test device:

```powershell
Get-LocalGroupMember -Group "Administrators"
```

`Get-LocalGroupMember` lists who belongs to the local Administrators group. After the policy applies, you should see only the accounts you intended, such as the built-in administrator managed by LAPS, and not the everyday users.

Review the EPM reports for a week and turn the most common requests into rules.

### Common mistakes

- Making a broad rule, such as allowing `cmd.exe` or PowerShell to elevate automatically. That gives users admin.
- Removing admin rights for all users on the same day with no rules prepared.
- Using a file name alone to identify an app.
- Keeping a shared local admin password that is the same on every laptop.

### Key ideas

- Standing admin rights let malware do anything the user can, so standard users are safer.
- EPM lets a standard user run one approved file elevated, without becoming an administrator.
- Rules should identify files by hash or publisher, and start with user-confirmed elevation.
- Windows LAPS gives each device its own rotating local administrator password.

### Key terms

- **EPM**: Intune feature that lets standard users run approved apps elevated.
- **Elevation rule**: a rule that decides which file may run elevated.
- **Windows LAPS**: Windows feature that rotates the local administrator password on each device.
- **Least privilege**: giving only the access needed for the job.
- **Hash**: a fingerprint of a file's exact contents.
