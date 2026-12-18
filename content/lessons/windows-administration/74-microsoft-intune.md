# Module 74: Microsoft Intune

Microsoft Intune is the cloud service that manages company laptops, phones and tablets. Instead of a device having to sit on the office network and talk to a domain controller, it checks in with Intune over the internet, receives its settings and apps, and reports whether it follows company rules. This module covers the core cycle of cloud device management: bringing devices in, configuring them, checking compliance, deploying apps, taking remote actions, and removing local administrator rights.

## Lesson 1: Device enrollment

A device is not managed until it is **enrolled**. Enrollment links the device to your Intune tenant and installs the management connection (the MDM channel), so policy and apps can reach it.

### Key ideas
- **MDM** (mobile device management) is the built-in Windows feature that Intune uses. Enrolled devices receive settings from the cloud service.
- **Windows Autopilot** is the main route for company devices. A new device is registered by its hardware hash, the user signs in with a work account at first start, and the device joins **Microsoft Entra ID** and enrolls automatically. No IT person has to touch it.
- **Automatic enrollment** works for devices already joined to Entra ID or Entra hybrid joined: with automatic MDM enrollment switched on for the right users, they enroll when they sign in.
- **Bring-your-own devices** enroll in lighter ways, such as adding a work account in Settings. The company then manages the work data rather than the whole device.
- Use **enrollment restrictions** to limit device types, and set a device limit per user.
- Assign devices to **groups** in Entra ID. Everything else in Intune (profiles, apps, policies) is targeted at groups.

### In practice
- In the Intune admin center, open Devices > Enrollment. Check **Automatic Enrollment** and set the MDM user scope to a pilot group first.
- For Autopilot, import hardware hashes (a vendor can supply them), then create a **deployment profile** and assign it to a device group.
- Add the Enrollment Status Page so the user waits at setup until required apps and policies arrive.
- On an enrolled test device, confirm the connection:

```cmd
dsregcmd /status
```

Look for `AzureAdJoined : YES` and the MDM URL in the output, then check Settings > Accounts > Access work or school.

### Common mistakes
- Turning on automatic enrollment for everyone before testing with a pilot group.
- Forgetting licensing: users need an Intune-capable licence such as Microsoft 365 Business Premium or E3.
- Registering a device with the wrong tenant, so it cannot be reassigned easily.
- Treating a BYOD phone like a company laptop and asking for a full wipe.

### Key terms
- **Enrollment**: connecting a device to Intune so it can be managed.
- **Autopilot**: a service for setting up company Windows devices with no IT touch.
- **Hardware hash**: a unique device identifier used to register it with Autopilot.
- **MDM**: the management channel built into Windows and mobile operating systems.

## Lesson 2: Configuration profiles

A **configuration profile** is a group of settings that Intune pushes to devices: turn on BitLocker, enable the firewall, lock the screen after five minutes. It replaces much of what Group Policy did, and it works on devices that are not on the corporate network.

### Key ideas
- Profiles can be built from the **settings catalog**, which lists thousands of Windows settings in one searchable place, or from **templates** for common jobs such as endpoint protection and device restrictions.
- Intune settings use the Windows **configuration service providers (CSPs)** and the same underlying settings as many Group Policy options. Intune can also import ADMX templates, and **Group Policy analytics** shows which of your existing GPOs map to Intune settings.
- A profile is **assigned** to a device or user group. It can **include** and **exclude** groups, and filters narrow the target further.
- A device reports **Succeeded**, **Error**, **Conflict** or **Not applicable** for each setting. A conflict means two profiles set the same setting differently.
- Where both Group Policy and Intune set the same item on a hybrid-joined device, the result can be confusing. Pick one source for each setting.

### In practice
- In the admin center: Devices > Configuration > Create > New policy > Windows 10 and later > Settings catalog. Add settings for BitLocker, Windows Firewall and a screen lock timeout.
- Assign it to a pilot group, then watch the per-device status on the profile's page.
- Force a sync on the device with Settings > Accounts > Access work or school > Info > **Sync**, then read the results in Event Viewer under Applications and Services Logs > Microsoft > Windows > DeviceManagement-Enterprise-Diagnostics-Provider > Admin.

### Common mistakes
- Creating several overlapping profiles, then spending hours debugging conflicts.
- Targeting a user group for a device-level setting, so the setting follows the user to unrelated devices.
- Skipping a pilot. A bad BitLocker or firewall setting reaches every device within the hour.
- Assuming a setting applied because the profile exists. Always read the device status.

### Key terms
- **Configuration profile**: a set of settings assigned to devices or users.
- **Settings catalog**: the searchable list of all configurable Windows settings.
- **CSP**: the Windows component that receives and applies a setting.
- **Assignment filter**: a rule that narrows who receives a profile.

## Lesson 3: Compliance policies

A configuration profile pushes settings. A **compliance policy** checks them. It defines what a healthy device looks like and marks each device **compliant** or **noncompliant**. On its own that is just a report. Its value comes from linking to access control.

### Key ideas
- Typical Windows rules: minimum OS version, BitLocker encryption on, Secure Boot on, firewall and antivirus on, a device threat level no higher than a chosen limit (from Microsoft Defender for Endpoint), and a password requirement.
- Each rule can have **actions for noncompliance**: mark noncompliant immediately or after a grace period, email the user, then retire the device after a set number of days.
- **Conditional Access** in Microsoft Entra ID can require a **compliant device** before a user opens Microsoft 365 or other cloud apps. This is how a noncompliant laptop is stopped from reading company mail.
- Compliance state depends on the device checking in. A device that is off or offline keeps its last reported state until it syncs.
- There is a built-in setting for devices with **no compliance policy assigned**, which can mark them noncompliant. Turning it on is a safer default.

### In practice
- Create a policy: Devices > Compliance > Create policy > Windows 10 and later. Require BitLocker, Secure Boot and a minimum OS build.
- Add an action to mark devices noncompliant after one day and send the user an email.
- In Entra admin center > Protection > Conditional Access, create a policy that grants access to Microsoft 365 only when the device is marked compliant. Start in **report-only** mode.
- Open Devices > Monitor > Noncompliant devices, then pick a device to see which setting failed.

### Common mistakes
- Turning on a Conditional Access requirement before devices have a compliance policy, locking everyone out.
- Setting no grace period, so users are blocked while a fix is on its way.
- Forgetting the emergency access accounts when writing the Conditional Access policy.
- Reading "compliant" as "secure". It only means the checked rules passed.

### Key terms
- **Compliance policy**: rules that define a healthy managed device.
- **Noncompliant**: a device that fails at least one required rule.
- **Conditional Access**: Entra ID policy that grants or blocks access based on conditions.
- **Grace period**: time allowed to fix a problem before access is blocked.

## Lesson 4: App deployment

Intune can install, update and remove apps without anyone visiting the desk. You choose the app, choose who gets it, and say whether it is required or optional.

### Key ideas
- App types include **Microsoft Store apps**, **Microsoft 365 Apps**, **Microsoft Edge**, **web links**, **line-of-business (LOB) MSI files** and **Win32 apps**. Win32 is the usual choice for most traditional installers.
- A Win32 app is packaged into a `.intunewin` file with the **Microsoft Win32 Content Prep Tool**. You give it an install command, an uninstall command and a **detection rule** (for example a file, a registry key or an MSI product code) so Intune knows whether the app is already there.
- Assignment types: **Required** (installs automatically), **Available for enrolled devices** (appears in the Company Portal) and **Uninstall**.
- Dependencies and supersedence let you install a prerequisite first, or replace version 1 with version 2.
- The **Intune Management Extension** runs on the device to install Win32 apps. Its logs are in `C:\ProgramData\Microsoft\IntuneManagementExtension\Logs`.
- Test the install command as the **System** account, because that is how Intune runs it.

### In practice
- Package the VPN client:

```cmd
IntuneWinAppUtil.exe -c C:\Source\VPN -s setup.msi -o C:\Output
```

- In Apps > Windows > Add > Windows app (Win32), upload the `.intunewin`, enter `msiexec /i setup.msi /qn` as the install command, add the MSI product code as the detection rule, and assign it as **Required** to a pilot group.
- Check progress under the app's Device install status, and read the log on a failing device:

```powershell
Get-Content "C:\ProgramData\Microsoft\IntuneManagementExtension\Logs\IntuneManagementExtension.log" -Tail 50
```

### Common mistakes
- A weak detection rule that reports success when the install failed, or fails when it succeeded.
- Installer commands that show a window. They hang because System has no desktop.
- Making a large app Required to everyone at 9am. Stagger large deployments.
- Forgetting an uninstall command, so the app cannot be removed later.

### Key terms
- **Win32 app**: a traditional installer packaged for Intune as `.intunewin`.
- **Detection rule**: a check that tells Intune whether an app is installed.
- **Required and Available**: automatic install versus user choice in the Company Portal.
- **Intune Management Extension**: the device agent that installs Win32 apps and runs scripts.

## Lesson 5: Remote device actions

When a laptop is lost, frozen or being handed to someone else, you do not need to touch it. **Remote actions** send a command through Intune that the device carries out the next time it checks in.

### Key ideas
- Common actions: **Sync** (check in now), **Restart**, **Remote lock**, **Collect diagnostics**, **Rotate BitLocker recovery keys**, **Run a Microsoft Defender scan** and **Update definitions**.
- **Retire** removes company data, apps and policies but leaves personal data. Use it for BYOD or when someone leaves. **Wipe** returns the device to a factory state and deletes everything, so use it for a lost company device. **Fresh Start** removes pre-installed apps. **Autopilot Reset** returns a device to a ready-to-use state while keeping it enrolled.
- Wipe and retire apply only when the device connects to the internet. Lost devices may never reconnect, so also disable the user's sign-in and revoke sessions in Entra ID.
- Devices can be **deleted from Intune** after a retire or wipe. Deleting first loses the ability to send the command.
- Actions are logged under the device's **Audit logs**, and role-based access control limits who may wipe.

### In practice
- Open Devices > All devices > pick the laptop > **Sync** to speed up a policy test.
- For a lost laptop: **Remote lock** first if it may be found, **Wipe** if not. Confirm the status says the action is pending and later complete.
- Retrieve a BitLocker recovery key to help a user locked out of a drive: device > **Recovery keys**.
- Restrict the permission to wipe devices to a small helpdesk role.

### Common mistakes
- Wiping a personal phone with a corporate wipe, deleting the owner's photos.
- Deleting the device record before the wipe has finished.
- Believing an offline device is protected. The command waits until it connects.
- Letting every technician perform wipes.

### Key terms
- **Retire**: remove company data and management but keep personal data.
- **Wipe**: erase the device back to factory settings.
- **Remote lock**: lock the screen until the user enters a passcode.
- **Autopilot Reset**: return a device to its enrolled, ready state.

## Lesson 6: Endpoint Privilege Management and removing local admin

When users are local administrators, malware that runs as them can disable security tools and steal credentials. But removing admin rights causes complaints when users need to install a tool or update a driver. **Endpoint Privilege Management (EPM)** in Intune lets standard users run approved tasks with elevated rights without being administrators.

### Key ideas
- EPM is part of the **Intune Suite** or available as a separate add-on licence. It is not in the basic Intune plan.
- You create an **elevation settings policy** to turn EPM on and set the default behaviour, and **elevation rules policies** for specific files or apps.
- Elevation types include **user confirmed** (the user clicks and may have to give a business reason), **automatic** (elevated with no prompt for trusted files) and **support approved** (a help desk approves a request first).
- A rule identifies a file by its **file name, hash, publisher certificate** or path. Prefer publisher and hash to a file name alone, which an attacker could copy.
- EPM reports every elevation, so you can see which apps people really need and tighten rules over time.
- To remove standing admin rights, take users out of the local **Administrators** group with an **Account protection** policy, and manage the built-in admin with **Windows LAPS** so each device has its own rotating password.

### In practice
- Turn on EPM: Endpoint security > Endpoint Privilege Management > create an elevation settings policy, and assign it to a pilot group.
- Add an elevation rule for a signed installer, set to **User confirmed**, and require a justification.
- Remove local admin with a policy that sets the local Administrators group membership, then verify on a test device:

```powershell
Get-LocalGroupMember -Group "Administrators"
```

- Review the Endpoint Privilege Management reports for a week and turn the common requests into rules.

### Common mistakes
- Making a broad rule, such as allowing `cmd.exe` or PowerShell to elevate automatically. That gives users admin.
- Removing admin rights for all users on the same day with no rules prepared.
- Using a file name alone to identify an app.
- Keeping a shared local admin password that is the same on every laptop.

### Key terms
- **EPM**: Intune feature that lets standard users run approved apps elevated.
- **Elevation rule**: a rule that decides which file may run elevated.
- **Windows LAPS**: Windows feature that rotates the local administrator password on each device.
- **Least privilege**: giving only the access needed for the job.
