# Module 75: Windows Autopilot

Setting up a new laptop by hand takes an hour of a technician's time: image it, join it to the domain, install apps, apply settings, hand it over. **Windows Autopilot** removes most of that work. The device ships from the manufacturer straight to the user, and the first time it connects to the internet it configures itself from the cloud. This module covers how Autopilot works, how to register devices, how to build deployment profiles, how the Enrollment Status Page keeps users from reaching an unfinished desktop, how to troubleshoot a deployment that stalls, and how the newer Autopilot device preparation compares with classic profiles. Autopilot is part of Microsoft Intune, so you need an Intune-licensed tenant to follow along.

## Lesson 1: How Autopilot works

Autopilot does not install an image. It takes the Windows that the manufacturer already put on the device and **customises it in the cloud**: it joins the device to your organisation, enrols it in Intune and applies the apps and settings you chose. The device is the same one that came out of the box, so there is no imaging step and no technician touching it.

In the diagram, a vendor registers a new laptop and ships it sealed. At home it asks Autopilot who owns it, then Intune pushes apps and policies while the setup progress fills.

{{visual:autopilot-provisioning}}

### Key ideas
- The flow has four steps: the device is **registered** with your tenant, a **deployment profile** is assigned to it, the user turns it on and goes through the **out-of-box experience (OOBE)**, and Intune then delivers apps and policies.
- During OOBE the device connects to the internet and asks the Windows Autopilot service whether it is registered. If it is, the service returns the tenant and the profile, and the device shows your company's sign-in page instead of the generic setup screens.
- Autopilot has several **deployment modes**. **User-driven** mode ties the device to the person who signs in. **Self-deploying** mode needs no user at all, which suits kiosks and shared devices, and relies on the device's TPM 2.0 chip to prove its identity. **Pre-provisioning** lets an IT team or a partner do the device part of setup in advance, so the user only finishes the user part.
- A device can be **Microsoft Entra joined** (cloud only) or **Microsoft Entra hybrid joined** (joined to on-premises Active Directory as well). Hybrid join needs the Intune Connector for Active Directory and a line of sight to a domain controller during setup.
- Autopilot only works for devices you register, either yourself, or through a hardware vendor or reseller that registers them for you at purchase.
- Autopilot can also reset a device later (Autopilot Reset) and can reuse a device for a new user without a full reinstall.

### In practice
- A new hire's laptop is registered when ordered. On day one the user connects it to Wi-Fi, signs in with their work account and MFA, waits while apps install, and lands on a configured desktop.
- When you plan a rollout, decide first: user-driven or self-deploying, Entra joined or hybrid joined, and who registers the devices. These choices decide almost everything else.
- You manage Autopilot in the **Microsoft Intune admin center** under **Devices > Windows > Enrollment**. Devices, profiles and the Enrollment Status Page live there.

### Common mistakes
- Expecting Autopilot to build an image. It configures the installed Windows, it does not replace it.
- Choosing hybrid join without checking that new devices can reach a domain controller (for example over VPN or on the office network) during setup.
- Starting a rollout before the Intune licence, automatic MDM enrolment and Entra join permissions are in place.
- Mixing up a registered device with an enrolled one. A device can be registered with Autopilot long before it has ever been turned on.

### Key terms
- **Windows Autopilot**: a set of cloud services that configure new Windows devices for you.
- **OOBE (out-of-box experience)**: the first-run setup screens a device shows when it is turned on.
- **Deployment profile**: the settings that decide how a registered device behaves during OOBE.
- **User-driven mode**: a deployment mode where a user signs in and the device is tied to them.
- **Self-deploying mode**: a mode with no user sign-in during setup, using TPM attestation.
- **Pre-provisioning**: doing the device phase of setup ahead of time, before the user receives the device.

## Lesson 2: Register devices

A device cannot join Autopilot until the service recognises it. Recognition uses a **hardware hash**: a long string that identifies the specific device, built from hardware details. Registering a device means giving Autopilot its serial number and hardware hash.

### Key ideas
- Three ways to register: buy from a vendor or reseller who registers devices to your tenant for you, import a **CSV file** of hashes into Intune, or use the **Get-WindowsAutopilotInfo** script (with its `-Online` option) to upload the hash directly.
- The CSV has the columns **Device Serial Number**, **Windows Product ID** (can be blank), **Hardware Hash**, and optionally **Group Tag** and **Assigned User**. Intune accepts a file of up to 500 devices at a time.
- A **group tag** is a label you give a device when you register it, such as `Sales` or `Kiosk`. Groups and profiles can use it, so you can send different profiles to different devices without handling each one.
- Registered devices appear in **Devices > Windows > Enrollment > Devices** (the Windows Autopilot devices list). After an import, give the list a few minutes and sync it.
- A **profile is only assigned through a group**, so create a device group that contains your registered devices first. A **dynamic device group** can add every Autopilot device, or only those with a certain group tag, without manual work.
- Registration is permanent until you **delete** the device from the list. Deleting a device from Intune or Entra ID alone does not remove its Autopilot registration, and the device will register itself back the next time it goes through OOBE.

### In practice
- Collect the hash from a test device on a reference machine:

```powershell
Install-Script -Name Get-WindowsAutopilotInfo -Force
Get-WindowsAutopilotInfo -OutputFile C:\Temp\AutopilotHWID.csv
```

- To collect from many devices, combine the files into one CSV with a single header row, then import it in the admin center.
- Add `-GroupTag Sales` to set the group tag when you collect.
- A dynamic device group for all Autopilot devices uses this membership rule:

```text
(device.devicePhysicalIds -any (_ -contains "[ZTDId]"))
```

- And for one group tag, for example `Sales`:

```text
(device.devicePhysicalIds -any (_ -eq "[OrderID]:Sales"))
```

- Check that the device list shows the correct profile status after assignment. The profile status changes from *Not assigned* to *Assigning* to *Assigned*, which can take a while.

### Common mistakes
- Importing a CSV with extra columns, an empty serial number or two header rows, which makes the import fail.
- Forgetting to assign the deployment profile to a group that contains the registered devices.
- Deleting a device in Intune and expecting it to leave Autopilot. Remove it from the Autopilot devices list as well.
- Registering a device with a hardware hash taken before a motherboard replacement. The hash changes with the hardware, so the repaired device must be registered again.

### Key terms
- **Hardware hash**: the identifier Autopilot uses to recognise a specific device.
- **Group tag**: a label stored with the device registration that you can use in dynamic groups.
- **Dynamic device group**: an Entra ID group whose members are chosen by a rule.
- **Registered device**: a device known to the Autopilot service; not necessarily enrolled yet.

## Lesson 3: Deployment profiles

A **deployment profile** tells a registered device how to behave during OOBE. It decides which screens appear, how the device is joined, what the user's account type is, and what the device is named.

### Key ideas
- The main choices are: **deployment mode** (user-driven or self-deploying), **join type** (Microsoft Entra joined or Microsoft Entra hybrid joined), and **user account type** (administrator or standard).
- Standard is the safer choice for **user account type**: the first user becomes a normal user, not a local administrator.
- Options on the profile include hiding the privacy settings page, hiding the option to change account options, applying a language and region, setting the keyboard layout automatically, and **allowing pre-provisioned deployment**.
- A **device name template** gives each device a predictable name. It supports **%SERIAL%** (the serial number) and **%RAND:x%** (x random digits). The name can be at most 15 characters, so a prefix like `HL-` plus a long serial number may be too long and gets truncated.
- For hybrid joined devices, the name comes from a **Domain Join** configuration profile in Intune, not from the Autopilot profile.
- A profile is **assigned to groups**. If a device matches more than one profile, Intune uses only one, so keep the groups from overlapping.

### In practice
- Create a profile in **Devices > Windows > Enrollment > Windows Autopilot > Deployment Profiles > Create profile > Windows PC**. For the new-hire scenario in this module's project: **User-driven**, **Microsoft Entra joined**, user account type **Standard**, and a name template of `HL-%SERIAL%`.
- Assign it to the dynamic group that contains the registered devices.
- Check the length of your name template against typical serial numbers. If one manufacturer uses 14-character serials, `HL-%SERIAL%` will not fit, and you will need a shorter prefix or `%RAND%`.
- Tell users what to expect: the sign-in screen will show your company name and logo, if you configured **company branding** in Entra ID.

### Common mistakes
- Using one profile for kiosks and for people. Kiosks need self-deploying, people need user-driven.
- Leaving the user as a local administrator by accident.
- Forgetting company branding, so users see a generic sign-in page and wonder if the device is legitimate.
- Assuming the device name template applies to hybrid joined devices.

### Key terms
- **Join type**: whether the device joins only Entra ID or is also joined to on-premises Active Directory.
- **Device name template**: a pattern, with `%SERIAL%` and `%RAND:x%`, that names each device.
- **Company branding**: the logo and text shown on the Entra ID sign-in page.
- **Domain Join profile**: the Intune profile that supplies the domain and naming for hybrid joined devices.

## Lesson 4: The Enrollment Status Page

If the user could reach the desktop the moment sign-in finished, they would see a half-configured device while apps and policies were still installing. The **Enrollment Status Page (ESP)** shows a progress screen and holds the user back until the important things are done.

In the diagram, a vendor registers a new laptop and ships it sealed. At home it asks Autopilot who owns it, then Intune pushes apps and policies while the setup progress fills.

{{visual:autopilot-provisioning}}

### Key ideas
- The ESP has two phases. **Device setup** tracks what is targeted at the device: security policies, certificates, network profiles such as Wi-Fi, and apps assigned to devices. **Account setup** runs after the user signs in and tracks what is targeted at the user.
- You choose whether the ESP **blocks device use** until required apps are installed. Without blocking, the user can reach the desktop while installs continue.
- Required apps can be all targeted apps, or a **selected list** you pick. Only apps assigned as **Required** are tracked, not Available ones.
- A **timeout** (60 minutes by default) decides how long the ESP waits. After that it shows an error, and you decide whether the user may **reset the device** or **continue anyway**.
- You can show a custom message, show app and profile progress, and turn on **log collection** so the user can collect diagnostics after an error.
- The default ESP applies to everyone. Create more profiles, assign them to groups, and use priority when more than one matches.
- Keep the list of blocking apps short. Every blocking app adds minutes before the user can work.

### In practice
- Create an ESP profile in **Devices > Windows > Enrollment > Enrollment Status Page**. Turn on **Show app and profile configuration progress**, set **Block device use until all required apps and profiles are installed** to Yes, and select the few apps the user truly needs on day one (for example the endpoint protection agent, the VPN client and Microsoft 365 apps).
- Apps that are not needed straight away, such as a large design tool, should install after the ESP finishes. Leave them out of the blocking list.
- Test with a clean device and time the whole process. If it takes more than 30 to 40 minutes, reduce what blocks.

### Common mistakes
- Blocking on every app. One slow or failing install holds up the whole device.
- Assigning an app as **Available** and then wondering why the ESP does not wait for it.
- Targeting a required app to a user group while expecting it in the device phase.
- Leaving the timeout at the default without checking how long the apps actually take.

### Key terms
- **Enrollment Status Page (ESP)**: the progress screen shown while a new device is being configured.
- **Device setup phase**: the ESP phase that installs device-targeted settings and apps.
- **Account setup phase**: the ESP phase that installs user-targeted settings and apps.
- **Blocking app**: a required app the ESP waits for before letting the user in.

## Lesson 5: Troubleshoot provisioning

Autopilot problems look alike from the user's chair: a spinning circle, an error screen or a screen that never appears. A short checklist finds most causes.

### Key ideas
- Start where the failure appears. Before sign-in: registration, profile assignment, network and time. At sign-in: licences, user permissions and enrolment restrictions. During the ESP: apps, certificates and policies.
- Common causes include a device **not registered** or **profile not assigned** yet, no internet access to the Autopilot and Intune service addresses, a wrong date and time on the device, a user without an **Intune licence**, **automatic MDM enrolment** not set for the user, a **device limit** or enrolment restriction that blocks the device, and a user not allowed to join devices to Entra ID.
- During OOBE you can press **Shift+F10** to open a command prompt. That lets you test networking and collect logs without leaving the setup.
- The Event Viewer logs under **Applications and Services Logs > Microsoft > Windows > ModernDeployment-Diagnostics-Provider > Autopilot** record the Autopilot steps. Intune enrolment details are under **DeviceManagement-Enterprise-Diagnostics-Provider > Admin**.
- A diagnostics package can be created from the command line and opened or sent for analysis.
- In the Intune admin center, **Devices > Monitor > Enrollment failures** and the per-device **Autopilot deployment** report show which phase and which app failed.
- If a device is in a bad state, **Autopilot Reset** or a full reset gets it back to OOBE without reimaging.

### In practice
- A device shows the generic Microsoft sign-in instead of your branded one: check that it is registered, the profile status is **Assigned**, and the device has had network access long enough to sync. Restart and retry.
- The ESP stops at "Device setup" with a timeout: open the deployment report, find the app or profile marked failed or still in progress, fix or remove it from the blocking list.
- Collect logs from the failed device:

```cmd
mdmdiagnosticstool.exe -area Autopilot -cab C:\Temp\autopilot.cab
```

- Check the time and network from the OOBE command prompt:

```cmd
w32tm /query /status
ping 8.8.8.8
```

### Common mistakes
- Reimaging the device at the first error. The cause is usually in the tenant, not on the device.
- Retrying a failed deployment repeatedly without reading the report. Each retry may fail the same way.
- Forgetting that profile assignment takes time after registration, so a device registered a minute ago may not be ready.
- Ignoring the date and time. A wrong clock breaks the secure connections Autopilot depends on.

### Key terms
- **Enrollment failures report**: an Intune report listing failed device enrolments and their causes.
- **Autopilot deployment report**: a per-device report that shows each deployment phase and the app that failed.
- **Autopilot Reset**: a reset that returns a device to OOBE while keeping it joined and managed.
- **Diagnostics package**: a collection of logs created for troubleshooting.

## Lesson 6: Autopilot device preparation vs classic profiles

Microsoft has added a second way to provision Windows devices: **Autopilot device preparation**. It aims at the same result, a ready device after sign-in, with less setup work for the administrator. Many tenants run both while the newer option matures.

### Key ideas
- **Classic Autopilot** relies on **registering each device's hardware hash**, a **deployment profile**, and an **Enrollment Status Page**. It supports the widest range of scenarios: self-deploying mode, pre-provisioning and hybrid join.
- **Autopilot device preparation** does not need hardware hash registration. The user's account is placed in a **user group** that is targeted by a **device preparation policy**, and the device is added to a **device group** you create. The policy then installs the apps and scripts you list.
- It replaces the Enrollment Status Page with a list of **required apps and scripts** (a limited number) that must finish before the user reaches the desktop. It also reports progress per app and script, which makes failures easier to see.
- The device and user groups must exist and be configured as the guide describes, including an ownership setting on the device group so Intune can add devices to it. Mistakes here are the commonest cause of failure.
- It targets **Windows 11** devices that join **Microsoft Entra ID**, with user-driven setups the main case. Microsoft keeps adding scenarios, so check the current documentation before you choose it for hybrid join, self-deploying, shared or pre-provisioned devices; classic Autopilot remains the safe choice for those.
- Because there is no registration step, it is simpler for bring-your-own purchases and small businesses. If you need to restrict who can enrol, use enrolment restrictions and the policy's user group.
- Both approaches can coexist, but a device that is registered for classic Autopilot follows the classic profile, so avoid targeting the same devices with both.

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

### Key terms
- **Autopilot device preparation**: the newer provisioning method that uses groups and policies instead of registered hardware hashes.
- **Device preparation policy**: the policy that lists the apps and scripts to install during setup.
- **Classic Autopilot**: the original model built on registered devices, deployment profiles and the ESP.
- **Enrollment time grouping**: placing the device in a group at enrolment so that policies can target it right away.
