# Module 75: Windows Autopilot

Setting up a new laptop by hand takes an hour of a technician's time: image it, join it to the domain, install apps, apply settings, hand it over. **Windows Autopilot** removes most of that work. The device ships from the manufacturer straight to the user, and the first time it connects to the internet it configures itself from the cloud. This module covers how Autopilot works, how to register devices, how to build deployment profiles, how the Enrollment Status Page keeps users from reaching an unfinished desktop, how to troubleshoot a deployment that stalls, and how the newer Autopilot device preparation compares with classic profiles. Autopilot is part of Microsoft Intune, so you need an Intune-licensed tenant to follow along.

## Lesson 1: How Autopilot works

Think about what happens when a company hires ten people in a month. Each one needs a laptop with the right apps, security settings and company sign-in, and the IT team's usual answer is to build every laptop by hand. Autopilot replaces that with a cloud service that finishes the job after the laptop is in the user's hands. By the end of this lesson you will be able to describe the steps a device goes through, name the deployment modes, and decide which choices you must make before you roll Autopilot out at a company. Our running example is Northwind Traders, a fictional company hiring a salesperson, Priya Nair.

### The old way and what Autopilot changes

The traditional method is **imaging**. A technician takes a standard copy of Windows with the company's software already installed, called an image, and writes it to each new laptop. It works, but someone must handle every device, the image goes out of date as updates appear, and every laptop model needs its own drivers.

Autopilot takes a different route. The laptop leaves the manufacturer with a clean, up-to-date copy of Windows already installed. Autopilot does not replace that Windows. It **customises it in the cloud**: it joins the device to your organisation, enrols it in Intune, which is Microsoft's cloud tool for managing devices, and delivers the apps and settings you chose. Nobody from IT touches the device, so the laptop can ship directly from the supplier to Priya's home.

### The four steps

Follow the sequence in the diagram. A vendor registers the new laptop, ships it sealed, and at home it asks Autopilot who owns it. Intune then pushes apps and policies while the setup progress fills.

{{visual:autopilot-provisioning}}

In words, there are four steps:

1. **Registration.** Before the device is switched on, its identity is added to Northwind's Autopilot list. The next lesson covers how.
2. **Profile assignment.** A **deployment profile**, which is a set of choices about how setup should behave, is assigned to the device.
3. **Out-of-box experience.** Priya turns the laptop on and goes through the **out-of-box experience (OOBE)**, the first-run screens that ask for language, network and sign-in.
4. **Configuration.** Intune delivers the apps and policies while a progress screen runs.

What happens in step 3 is the clever part. When the laptop first reaches the internet during OOBE, it contacts the Windows Autopilot service and asks whether it is registered. If it is, the service answers with the tenant and the profile, and the laptop shows Northwind's own sign-in page instead of the generic screens. Priya signs in with her work account and multi-factor authentication, and the device joins Microsoft Entra ID, Northwind's cloud identity system, and enrols in Intune as part of that sign-in.

### Deployment modes

Not every device has a person waiting at it, so Autopilot has several **deployment modes**. In **user-driven** mode the device is set up for the person who signs in, which suits Priya. **Self-deploying** mode needs no user during setup, which suits a kiosk or a shared device in a shop; the device proves who it is using its TPM 2.0 chip, a security chip built into the hardware. **Pre-provisioning** lets IT, or a partner, do the device half of setup in advance, so the user only completes the part that depends on them, which shortens what the user waits for.

### Entra joined or hybrid joined

A device can be **Microsoft Entra joined**, meaning it is known only to the cloud directory, or **Microsoft Entra hybrid joined**, meaning it is also joined to on-premises Active Directory. Hybrid join exists for companies that still depend on old domain features. It needs extra pieces: the Intune Connector for Active Directory, which creates the computer account, and a network route to a domain controller while the device is being set up. If Priya's laptop is on her home internet with no VPN, a hybrid join cannot reach the domain controller and the deployment stalls. Choose Entra join unless you have a reason not to.

### What must be true before you start

Autopilot only works for devices that are registered, either by you or by a hardware vendor or reseller who registers them for you when you buy. It also needs an Intune licence for the users, automatic MDM enrolment turned on, and permission for users to join devices to Entra ID. Missing any of these makes the first deployment fail in confusing ways, and the error is shown to the new user, not to you. A good habit is to run one test laptop all the way through, using a test account that has the same licences as a real hire, before ordering a batch. If the test works, the tenant settings are right; if it fails, you find out while nobody is waiting for a laptop. After deployment, Autopilot can also reset a device and hand it to a new user without a full reinstall.

### In practice

- A new hire's laptop is registered when ordered. On day one the user connects it to Wi-Fi, signs in with their work account and MFA, waits while apps install, and lands on a configured desktop.
- When you plan a rollout, decide first: user-driven or self-deploying, Entra joined or hybrid joined, and who registers the devices. These choices decide almost everything else.
- You manage Autopilot in the **Microsoft Intune admin center** under **Devices > Windows > Enrollment**. Devices, profiles and the Enrollment Status Page live there.

### Common mistakes

- Expecting Autopilot to build an image. It configures the installed Windows, it does not replace it.
- Choosing hybrid join without checking that new devices can reach a domain controller (for example over VPN or on the office network) during setup.
- Starting a rollout before the Intune licence, automatic MDM enrolment and Entra join permissions are in place.
- Mixing up a registered device with an enrolled one. A device can be registered with Autopilot long before it has ever been turned on.

### Key ideas

- Autopilot customises the Windows already on the device, from the cloud, with no imaging step.
- The flow is registration, profile assignment, OOBE, then configuration by Intune.
- During OOBE the device asks the Autopilot service who owns it, and a registered device shows the company sign-in.
- Deployment modes are user-driven, self-deploying and pre-provisioning.
- Entra join is simpler than hybrid join, which needs the Intune Connector and a path to a domain controller.
- Licences, automatic MDM enrolment and join permissions come first.

### Key terms

- **Windows Autopilot**: a set of cloud services that configure new Windows devices for you.
- **OOBE (out-of-box experience)**: the first-run setup screens a device shows when it is turned on.
- **Deployment profile**: the settings that decide how a registered device behaves during OOBE.
- **User-driven mode**: a deployment mode where a user signs in and the device is tied to them.
- **Self-deploying mode**: a mode with no user sign-in during setup, using TPM attestation.
- **Pre-provisioning**: doing the device phase of setup ahead of time, before the user receives the device.

## Lesson 2: Register devices

Autopilot can only help a laptop it recognises. If Northwind buys a laptop from a shop and Priya switches it on, the Autopilot service has never heard of it and shows the ordinary Windows setup. Registration is how you tell the service "this device belongs to us". This lesson explains what identifies a device, the three ways to register it, how to put the right devices in the right groups, and how registration is undone. You will be able to register a device yourself and check that it is ready.

### What identifies a device

The service recognises a device by its **hardware hash**: a long string, built from details of the hardware, that is unique to that machine. Registering a device means giving Autopilot its serial number and its hardware hash. Because the hash comes from the hardware, you can only collect it by running a tool on the device itself, or you can let a supplier supply it. The serial number travels with it so that you can tell which row belongs to which laptop. Treat the hash as sensitive: Microsoft advises that it belongs with the device's owner, which is one reason it prefers vendor registration through Partner Center over uploading hashes yourself.

### Three ways to register

The first way is to buy from a vendor or reseller that registers devices to your tenant when it sells them. Microsoft recommends this for real rollouts, since nobody at your company has to switch on and collect from every box. The second is to import a **CSV file** of hashes into Intune. The third is the **Get-WindowsAutopilotInfo** script, which can upload a hash straight to your tenant with its `-Online` option. The manual methods need the device switched on and booted into Windows, so they suit testing and small numbers, not hundreds of laptops. For a test, running the script with `-Online` during OOBE is quick: you press Shift+F10, start PowerShell, run the script, sign in with an Intune administrator account and the hash uploads at once.

The CSV has to be exactly right. Its header row must be `Device Serial Number,Windows Product ID,Hardware Hash,Group Tag,Assigned User`, with one device per line. Microsoft's rules are strict: no extra columns, no quotation marks, plain ANSI text rather than Unicode, and headers that match case. Edit it in a plain-text editor such as Notepad, because saving it from Excel produces a file Intune will not accept. One file can hold up to 500 devices, and you should check one batch has registered before you send the next.

### Group tags and groups

When you register a device you can give it a **group tag**, a label such as `Sales` or `Kiosk`. A tag is useful because groups and profiles can look at it. Northwind can tag Priya's laptop `Sales` and have a rule send every `Sales` device the same profile, without anyone handling each device.

A deployment profile is assigned through a group, so the next step is a group that contains your registered devices. A **dynamic device group** does this automatically: it contains every device that matches a rule. After registration, devices appear in the Autopilot devices list under **Devices > Windows > Enrollment > Devices**. Press **Sync** and wait a few minutes, because imports and syncs are not instant. The profile status moves from *Unassigned* to *Assigning* to *Assigned*, and you should wait for *Assigned* before you hand the device to anyone. If a laptop is switched on before that, it may cache an empty profile and show the ordinary setup, and you will need to restart it to try again.

### Removing a device

Deleting is more involved than it looks. A registered device leaves behind records in three places: Autopilot, Intune and Entra ID. Microsoft's guidance is to work in order: first delete the device from Intune, then deregister it from Autopilot in the admin center (the Autopilot list only lets you delete devices that are not enrolled in Intune). Deleting only the Intune record does not remove the Autopilot registration. The Entra device object that is created when you import a device is also Autopilot's anchor for group membership. Microsoft advises against deleting it by hand, because joining may then fail. If that happens, delete the device and import it again.

Replacing a motherboard changes the hardware hash. Intune can notice this and show **Fix pending** or **Attention required** while it tries to register the new hardware; if the repaired device does not get its profile, deregister and register it again.

### In practice

- Collect the hash from a test device. This installs the script from the PowerShell Gallery and writes a CSV with that device's serial number and hash:

```powershell
Install-Script -Name Get-WindowsAutopilotInfo -Force
Get-WindowsAutopilotInfo -OutputFile C:\Temp\AutopilotHWID.csv
```

- To collect from many devices, combine the files into one CSV with a single header row, then import it in the admin center.
- Add `-GroupTag Sales` to set the group tag when you collect.
- A dynamic device group for all Autopilot devices uses this membership rule, which matches the identifier Autopilot stores on every registered device:

```text
(device.devicePhysicalIDs -any (_ -startsWith "[ZTDid]"))
```

- And for one group tag, for example `Sales`:

```text
(device.devicePhysicalIds -any (_ -eq "[OrderID]:Sales"))
```

- Check that the device list shows the correct profile status after assignment.

### Common mistakes

- Importing a CSV with extra columns, an empty serial number or two header rows, which makes the import fail.
- Editing the CSV in Excel, which saves it in a format Intune rejects.
- Forgetting to assign the deployment profile to a group that contains the registered devices.
- Deleting a device in Intune and expecting it to leave Autopilot. Remove it from every list.
- Using a hash taken before a motherboard replacement without checking that the device was re-registered.

### Key ideas

- A device is recognised by its serial number and hardware hash.
- Register through a vendor, a CSV import or the script. Manual methods suit testing.
- A CSV needs the exact header, no extra columns or quotes, plain text and at most 500 rows.
- Group tags and dynamic groups route different devices to different profiles.
- A profile applies only through a group, and status takes time to reach Assigned.
- Removing a device means deleting its Autopilot, Intune and Entra records.

### Key terms

- **Hardware hash**: the identifier Autopilot uses to recognise a specific device.
- **Group tag**: a label stored with the device registration that you can use in dynamic groups.
- **Dynamic device group**: an Entra ID group whose members are chosen by a rule.
- **Registered device**: a device known to the Autopilot service; not necessarily enrolled yet.

## Lesson 3: Deployment profiles

A registered laptop still needs instructions: should Priya see the licence agreement, will she be an administrator of her own laptop, what will the laptop be called in the inventory? A deployment profile holds those answers. This lesson walks through the choices on a profile, explains the trade-offs behind the important ones, and shows how a device ends up with exactly one profile. You will finish able to create a sensible profile for a group of office staff.

### What a profile controls

A **deployment profile** tells a registered device how to behave during the out-of-box experience. It decides which screens appear, how the device is joined, what kind of account the user receives and what the device is named. In Intune it is created under **Devices > Windows > Enrollment > Windows Autopilot > Deployment Profiles**, and you choose **Windows PC** as the type. Think of it as the answers to every question OOBE would otherwise ask the user, written down in advance by IT. Fewer questions means fewer chances for a new employee to choose something the company would not have chosen, and a faster start for the user.

### The three main choices

The first is the **deployment mode**: user-driven when a person signs in, self-deploying for a device with no user. A profile cannot do both, so a kiosk and a salesperson's laptop need different profiles.

The second is the **join type**, Microsoft Entra joined or Microsoft Entra hybrid joined. The previous lesson explained the difference. For the hybrid case the profile also depends on a **Domain Join** configuration profile in Intune, which supplies the domain and the computer naming.

The third is the **user account type**, which is administrator or standard. Choose **standard** unless you have a clear reason; choosing administrator makes the user who joins the device a member of the local Administrators group. A standard user cannot install system software or change security settings, so malware that runs as Priya cannot take over the machine as easily, and IT is not asked to support software Priya has installed herself.

### Smaller options

The profile also lets you hide the privacy settings page and the page for changing account options, apply a language and region, and set the keyboard layout automatically (these language and keyboard options need a wired Ethernet connection during setup), which saves users from choosing things that IT would rather decide. A further option, **allow pre-provisioned deployment**, switches on the technician phase of pre-provisioning, in which IT or a partner prepares the device before the user receives it. Hiding the privacy settings page also turns location services off by default, so enable them with an Intune policy if the device needs them. Hiding pages is not only convenience. A user who changes the language or region halfway through may end up with settings that conflict with company policy, and some policies that lock these choices do not work during OOBE, so Microsoft's advice is to hide the pages in the profile instead.

### Naming devices

A **device name template** gives every device a predictable name. Two placeholders are available: `%SERIAL%` inserts the device's serial number and `%RAND:x%` inserts x random digits. A Windows computer name can be at most 15 characters, which creates a trap. A template of `NW-%SERIAL%` seems tidy, but a manufacturer whose serial numbers are 14 characters long gives a 17-character name, and it cannot be used as it is. If your suppliers use long serials, shorten the prefix or use `%RAND:x%` instead. For hybrid joined devices, the name template on the Autopilot profile is ignored: the name comes from the Domain Join profile.

### One profile per device

A profile is **assigned to groups**, and a device can be in more than one. If a device matches more than one profile, Intune applies the oldest created profile, so the result can look surprising unless you plan for it. Keep groups from overlapping: use a group tag, or separate groups for kiosks and people, so every device falls in exactly one. Before a rollout, open the assigned groups of each profile and check that no device appears in two. A device that quietly receives the wrong profile, for example a self-deploying one meant for a kiosk, is hard to diagnose later, because every setting looks valid on its own. Naming profiles after the audience they serve, such as `Office staff - user-driven - Entra joined`, makes such mistakes visible at a glance.

When users sign in, the page shows the company's logo and name only if **company branding** is set up in Entra ID. Without it Priya sees a generic Microsoft page and may wonder whether the laptop is genuine, so set the branding before the first rollout.

### In practice

- Create the profile for the new-hire scenario in this module's project: **User-driven**, **Microsoft Entra joined**, user account type **Standard**, and a name template of `HL-%SERIAL%`.
- Assign it to the dynamic group that contains the registered devices.
- Check the length of your name template against typical serial numbers. If one manufacturer uses 14-character serials, `HL-%SERIAL%` will not fit, and you will need a shorter prefix or `%RAND%`.
- Tell users what to expect: the sign-in screen will show your company name and logo, if you configured **company branding** in Entra ID.

### Common mistakes

- Using one profile for kiosks and for people. Kiosks need self-deploying, people need user-driven.
- Leaving the user as a local administrator by accident.
- Forgetting company branding, so users see a generic sign-in page and wonder if the device is legitimate.
- Assuming the device name template applies to hybrid joined devices.

### Key ideas

- A profile sets the mode, join type, account type, screens and name.
- Choose standard users unless there is a reason not to.
- A computer name is limited to 15 characters, so test templates against real serial numbers.
- Hybrid joined devices are named by the Domain Join profile, not the Autopilot profile.
- Keep groups from overlapping so each device gets one profile.
- Set company branding so users recognise the sign-in page.

### Key terms

- **Join type**: whether the device joins only Entra ID or is also joined to on-premises Active Directory.
- **Device name template**: a pattern, with `%SERIAL%` and `%RAND:x%`, that names each device.
- **Company branding**: the logo and text shown on the Entra ID sign-in page.
- **Domain Join profile**: the Intune profile that supplies the domain and naming for hybrid joined devices.

## Lesson 4: The Enrollment Status Page

Imagine Priya signs in and the desktop appears after two minutes, but her security software is still downloading, the VPN client is missing and her policies have not arrived. She starts working on a laptop that is not yet protected, and then the installs interrupt her. The Enrollment Status Page prevents this by showing a progress screen and holding the user back until the important things are done. This lesson explains what the page tracks, the two phases it runs in, what blocking means, and how to keep the wait short.

### What the page does

The **Enrollment Status Page (ESP)** appears after sign-in during an Autopilot deployment. It lists progress for the device and the user, and it can stop the user from reaching the desktop until what you marked as required has finished. You control it with an ESP profile in Intune, and the default profile applies to everyone unless you create others. The ESP does not wait for PowerShell scripts, so do not rely on it to finish a script before an app installs. The page does two jobs at once: it protects the user from an unfinished device, and it gives IT a single point where it can insist that the device is safe before it is used. Without it, setup carries on in the background after sign-in, and there is nothing to stop a user from working on a device that has no security policy yet.

### Two phases

The ESP shows progress in phases, and the difference matters when something fails. For self-deploying and pre-provisioned devices there is a short **device preparation** phase first, in which the device proves its identity with its TPM, joins Entra ID and enrols in Intune; for user-driven deployments the sign-in has already done this. Then come two parts that every deployment has.

The **device setup** phase tracks what is targeted at the device: security policies, certificates, network profiles such as Wi-Fi, and apps assigned to devices. It runs as soon as the device has enrolled, before the user's account settings. The **account setup** phase runs after the user is signed in and tracks what is targeted at the user: user-assigned apps and policies. If a required app is assigned to a user group but you expected it in the device phase, the page will not wait for it where you expect, and it will arrive late.

### Blocking and the apps it waits for

The key decision is whether to **block device use until all apps and profiles are installed**. With blocking on, Priya sees the progress screen until the tracked items finish. With blocking off, she reaches the desktop at once and installs continue in the background.

You can have the ESP track all targeted apps or only a **selected list**. Only apps assigned as **Required** are tracked, so an app marked **Available** is never waited for, because the user chooses whether to install it. Each blocking app adds minutes before Priya can work, and one slow or failing app holds up everyone. Intune lets you list up to 100 blocking apps. Block only on what the user needs on day one, usually the security agent, the VPN client and the core Microsoft 365 apps. A large design tool that she will not open until next week should install after the page closes.

One technical restriction is worth knowing: the ESP does not support mixing line-of-business (LOB) apps and Win32 apps in the same deployment, because both use the Windows installer service that allows only one installation at a time. When both try to install together you see the error "Another installation is in progress, please try again later." Package your apps the same way, or install one type after the ESP finishes.

### Timeouts and what happens on failure

The ESP waits for a limited time. The **timeout** is 60 minutes by default. When it runs out the page shows an error, and you choose in the profile whether the user may **reset the device** or **continue anyway**. Resetting returns the laptop to its start so the process can run again, while continuing lets the user in with an unfinished device. You can also show a custom message, show progress for each app and profile, and turn on **log collection**, so that a user who hits an error can gather diagnostics for you. On Windows 11 this also enables a diagnostics page that opens with Ctrl+Shift+D.

### Choosing what to block

A practical test is to ask what would be unsafe or confusing if it were missing at first sign-in. Missing protection is unsafe, so block on it. A missing optional app is only inconvenient, so do not. Then run a clean device through the process and time it, using the same network speed a new employee will have at home, because a slow connection makes every download longer than it was in the office. If the whole thing takes much longer than 30 to 40 minutes, people will give up and call the help desk, so reduce what blocks.

### In practice

- Create an ESP profile in **Devices > Windows > Enrollment > Enrollment Status Page**. Turn on **Show app and profile configuration progress**, set **Block device use until all apps and profiles are installed** to Yes, and select the few apps the user truly needs on day one.
- Apps that are not needed straight away should install after the ESP finishes. Leave them out of the blocking list.
- Test with a clean device and time the whole process.

### Common mistakes

- Blocking on every app. One slow or failing install holds up the whole device.
- Assigning an app as **Available** and then wondering why the ESP does not wait for it.
- Targeting a required app to a user group while expecting it in the device phase.
- Leaving the timeout at the default without checking how long the apps actually take.
- Mixing LOB and Win32 apps in one ESP deployment.

### Key ideas

- The ESP holds the user back until required items are done.
- Device setup tracks device-targeted items; account setup tracks user-targeted items.
- Only Required apps are tracked; each blocking app adds waiting time.
- The timeout is 60 minutes by default, and you choose between reset and continue on failure.
- Do not mix LOB and Win32 apps in one ESP deployment.
- Block on what is needed on day one and time a clean run.

### Key terms

- **Enrollment Status Page (ESP)**: the progress screen shown while a new device is being configured.
- **Device setup phase**: the ESP phase that installs device-targeted settings and apps.
- **Account setup phase**: the ESP phase that installs user-targeted settings and apps.
- **Blocking app**: a required app the ESP waits for before letting the user in.

## Lesson 5: Troubleshoot provisioning

Priya calls: her new laptop shows a spinning circle, or a plain Microsoft sign-in with no Northwind logo, or an error with a code. Autopilot problems look alike from the user's chair, but the causes differ a lot. The way to work through them is to know the order in which setup happens and to find the stage where it stops. This lesson teaches that order, the usual cause at each stage, and the tools that show what the device saw.

### The order of events

Microsoft describes the flow in six steps. The device first gets a network connection, by Wi-Fi or Ethernet. It then downloads its Autopilot profile from the Autopilot service as soon as the connection is up, and again after each restart. The user authenticates with their Entra credentials. The device joins Entra ID. It enrols in Intune automatically, because the Entra join triggers MDM enrolment. Finally settings are applied, mostly while the ESP is shown. A failure belongs to one of these stages, and the stage tells you where to look. Asking the user "what was on the screen when it stopped?" is usually the most useful first question, because the screen identifies the stage: the generic setup means the profile never arrived, a branded sign-in that fails points at licences and permissions, and a progress page that never finishes points at the ESP.

### Before sign-in: registration, profile and network

If the device shows the generic setup, instead of your branded page, it did not get a profile. Check that it is registered, that its profile status is **Assigned**, and that it has had network access for long enough to download it. A profile assigned a minute ago may not have reached the device, and a device that downloaded an empty profile before you assigned one keeps it until it restarts. During OOBE, press **Shift+F10** to open a command prompt, and restart with `shutdown.exe /r /t 0` to fetch a fresh profile. A wrong date and time also breaks the secure connections Autopilot uses, so check the clock and the network from that prompt.

### At sign-in: licences and permissions

Failures at sign-in are mostly about the person, not the device. The user may have no **Intune licence**, which can show the message that it cannot connect to the MDM terms of use URL. **Automatic MDM enrolment** may not be turned on for them. They may not be allowed to join devices to Entra ID, which Microsoft names as the most common join problem, or they may have reached the default limit of 50 joined devices. An enrolment restriction may also block Windows MDM enrolment. Each has a fix in the tenant, not on the laptop, so reinstalling Windows will not help. Microsoft also notes that a deleted Entra device object can cause join failures, because Autopilot depends on it for group membership. If that has happened, delete the device from Autopilot and import it again, which recreates the object.

### During the ESP: apps, policies and certificates

When the ESP stops with a timeout, the Intune reports show which item was still running. Under **Devices > Monitor** you will find **Enrollment failures** and the per-device **Autopilot deployment** report, which list the phase and the app or profile that failed. Fix it or take it off the blocking list. Some policies cause trouble on their own, for example a password policy that forces a restart during the ESP, or a policy that turns off the Microsoft Account sign-in assistant service that Autopilot needs to fetch its profile.

### Logs and tools on the device

Autopilot writes to the Windows event log. Open Event Viewer and go to **Applications and Services Logs > Microsoft > Windows > ModernDeployment-Diagnostics-Provider > Autopilot**. Useful errors there include event 807 (the device is not registered), 809 (the profile assigned to the device no longer exists) and 815 (no profile is assigned and the tenant has no default profile), and 908 (the recorded serial number does not match the hardware). On Windows 11 in user-driven mode, the diagnostics page opens with Ctrl+Shift+D if the ESP profile turns on log collection and the diagnostics page, and can export logs. You can also create a diagnostics package from the command line. If a device is stuck in a bad state, **Autopilot Reset** or a full reset returns it to OOBE without reimaging. If a self-deploying or pre-provisioned device that was used before fails with error 0x80180014, Intune blocks reuse until you select the device in the Autopilot list and choose **Unblock device**.

### In practice

- A device shows the generic Microsoft sign-in instead of your branded one: check that it is registered, the profile status is **Assigned**, and the device has had network access long enough to sync. Restart and retry.
- The ESP stops at "Device setup" with a timeout: open the deployment report, find the app or profile marked failed or still in progress, fix or remove it from the blocking list.
- Collect logs from the failed device. The tool gathers management diagnostics for the Autopilot area into one cabinet file you can send for analysis:

```cmd
mdmdiagnosticstool.exe -area Autopilot -cab C:\Temp\autopilot.cab
```

- Check the time and network from the OOBE command prompt. The first command shows whether the clock is synchronised, the second whether the network answers:

```cmd
w32tm /query /status
ping 8.8.8.8
```

### Common mistakes

- Reimaging the device at the first error. The cause is usually in the tenant, not on the device.
- Retrying a failed deployment repeatedly without reading the report. Each retry may fail the same way.
- Forgetting that profile assignment takes time after registration, so a device registered a minute ago may not be ready.
- Ignoring the date and time. A wrong clock breaks the secure connections Autopilot depends on.

### Key ideas

- Setup runs in order: network, profile download, sign-in, Entra join, Intune enrolment, settings.
- No branded page usually means no profile yet: check registration, assignment and network.
- Sign-in failures are mostly licences, enrolment settings, join permissions and limits.
- ESP failures are found in the Intune enrolment and deployment reports.
- On the device, use Shift+F10, the Autopilot event log and collected diagnostics.
- Reset the device rather than reimaging it.

### Key terms

- **Enrollment failures report**: an Intune report listing failed device enrolments and their causes.
- **Autopilot deployment report**: a per-device report that shows each deployment phase and the app that failed.
- **Autopilot Reset**: a reset that returns a device to OOBE while keeping it joined and managed.
- **Diagnostics package**: a collection of logs created for troubleshooting.

## Lesson 6: Autopilot device preparation vs classic profiles

Classic Autopilot has several moving parts: collect or buy hardware hashes, keep them registered, make groups, write profiles and tune an ESP. Microsoft has built a second method, **Autopilot device preparation**, which reaches the same result with fewer parts. This lesson explains how the newer method works, what it requires, what it cannot do yet, and how to choose between the two for Northwind.

### How classic Autopilot differs in design

Classic Autopilot starts from the device. You register each device's hardware hash, assign it a deployment profile and rely on an Enrollment Status Page. The device is known to Microsoft's service before it is switched on, and everything follows from that identity: its profile, its join type and its tags. That is a strength, because you can plan exactly what each device will do, and a cost, because every device must be registered before use. Because the device is known in advance, classic Autopilot supports the widest range of situations: self-deploying mode, pre-provisioning and hybrid join.

### How device preparation works

Device preparation starts from the user and does not need hardware hash registration. A **device preparation policy** is assigned to a **user group**. When a user in that group signs in during setup, the device is added at enrolment to a **device group** you named in the policy. This is **enrollment time grouping**: the device lands in the group while it is being enrolled, so the apps and scripts assigned to that group arrive straight away, faster than with a dynamic group that has to be recalculated.

The policy lists the apps and PowerShell scripts that must finish before the user reaches the desktop. The ESP is not used. Instead the user sees a simple progress percentage, and you get a deployment report with the status of each app and script, which makes failures easier to find than in the ESP. Apps and scripts you listed install during setup; anything else assigned to the device group installs afterwards. Microsoft's newer desktop onboarding experience in Company Portal can continue to show progress after the user reaches the desktop. A side benefit is that, by default, users are standard users rather than administrators.

### Requirements and limits

Device preparation is for **Windows 11** (24H2 or later, or 23H2 and 22H2 with the March 2024 update KB5035942), and **only Microsoft Entra join is supported**, so a hybrid join needs classic Autopilot. The device group must be an assigned (not dynamic) security group whose owner is the **Intune Provisioning Client** service principal, so that Intune is allowed to add devices to it. Mistakes there are the commonest reason devices fail to be added. Microsoft documents two scenarios: user-driven Entra join, and an automatic mode for Windows 365 Cloud PCs. Pre-provisioning, self-deploying kiosks and hybrid join are not among them, and Microsoft keeps adding scenarios, so check the current documentation before choosing it for anything else. The method also takes the device as it comes: it transforms the manufacturer's Windows rather than reimaging it, exactly as classic Autopilot does, so the same rule applies that a custom image is not part of the process.

### When both methods meet

A device can be known to both. Microsoft states that if a device is registered for classic Autopilot but not associated with the tenant, the classic profile takes precedence. If it is associated, the device preparation deployment runs. To use device preparation on a registered device without associating it, deregister the device first. The practical lesson is not to point both methods at the same devices without understanding which will win. When a pilot of device preparation seems to be ignored, a classic registration left on the device is the first thing to check, and removing that registration is what makes the new policy take effect.

### Choosing between them

Ask two questions. Does the scenario need anything classic alone provides: hybrid join, self-deploying kiosks, pre-provisioning by a partner, or devices that a vendor already registers for you? Then use classic profiles. Are the devices Windows 11, Entra joined and user-driven, and is collecting hashes a burden, as for a small company buying from a shop? Then device preparation fits. Many organisations run both for a while, each on different devices, and compare the deployment reports. Judge them on measurable things: how long users wait, how many deployments fail, and how many support calls follow. Switch a group of devices to the other method only when the numbers favour it and its limits do not apply to them.

### In practice

- Choose **device preparation** when devices are Windows 11, Entra joined and user-driven, and you want to skip hash collection.
- Choose **classic profiles** when you need hybrid join, self-deploying kiosks, pre-provisioning by a partner, or a vendor already registers your devices.
- To pilot device preparation, create the user group, create the device group, create the policy, list the apps and scripts that must finish, assign the policy to the user group, and test with a reset device.
- Compare results in the deployment reports and keep whichever approach gets users to a ready desktop faster and with fewer failures.

### Common mistakes

- Moving all deployments to the new method without checking that your scenario is supported.
- Registering a device for classic Autopilot and also targeting its user with a device preparation policy, so the two overlap.
- Listing too many apps as required. As with the ESP, every blocking item adds waiting time.
- Treating the group setup as optional. Wrong group ownership or type stops devices from being added.

### Key ideas

- Classic Autopilot is device-first: hash, profile, ESP. It covers every scenario.
- Device preparation is user-first: a policy on a user group, a device group, and a list of required apps and scripts.
- Enrollment time grouping puts the device in its group during enrolment.
- Device preparation needs Windows 11 and Entra join, and does not cover hybrid join.
- Which method runs on a registered device depends on whether it is associated with the tenant.

### Key terms

- **Autopilot device preparation**: the newer provisioning method that uses groups and policies instead of registered hardware hashes.
- **Device preparation policy**: the policy that lists the apps and scripts to install during setup.
- **Classic Autopilot**: the original model built on registered devices, deployment profiles and the ESP.
- **Enrollment time grouping**: placing the device in a group at enrolment so that policies can target it right away.
