# Module 17: Mobile and Removable Device Security

Phones, tablets and USB drives hold company data and travel everywhere, outside the office firewall and out of sight. They are easy to lose, easy to mix with personal use and easy to plug into the wrong place. This module teaches the main mobile threats and the bring-your-own-device (BYOD) debate, how mobile device management (MDM) and app control work, how encryption, screen locks and remote wipe protect lost devices, how to handle USB and removable media, and how to write a policy that staff can follow. It focuses on defence for devices you manage.

## Lesson 1: Mobile threats and the BYOD debate

A phone is a computer with a camera, microphone, location, email, authenticator apps and often saved passwords. Losing control of it can mean losing much more than a phone.

### Key ideas
- **Loss and theft** are the most common mobile risks. Without a screen lock and encryption, anyone holding the device can read the data on it.
- **Malicious or over-privileged apps** ask for permissions they do not need. Apps from outside the official stores are a higher risk, especially on Android.
- **Phishing and smishing**: text messages and messaging apps are used to send fake login links, and small screens make it harder to check a link or sender.
- **Unpatched operating systems**: a phone that no longer receives updates keeps known vulnerabilities forever.
- **Unsafe networks**: public Wi-Fi can expose traffic that is not encrypted, and fake hotspots can imitate a real one.
- **Jailbroken or rooted** devices have the built-in protections removed and cannot be trusted with company data.
- **SIM swapping** is when an attacker persuades a carrier to move a number to a new SIM, to receive SMS codes. This is one reason SMS codes are weaker than app-based or hardware keys.
- **BYOD** means staff use personal devices for work. Benefits: lower cost and convenience. Risks: the company does not own the device, it has less control and the data mixes with personal use.
- Common models: **company-owned** (full control), **COPE** (company-owned, personally enabled), and **BYOD** (personal device, limited control). **CYOD** lets staff choose from an approved list.
- Privacy matters: on a personal phone, the company should be able to manage work data but not read personal messages or photos.

### In practice
- Compare the options in a short table for your organisation:

```text
Model          Who owns it   Control   Privacy for user   Typical use
Company-owned  Company       High      Low                Field engineers
COPE           Company       High      Medium             Managers
BYOD           Employee      Limited   High               Sales, contractors
```

- Ask what data the device can reach: only email, or also the CRM, customer files and VPN? That decides how much control is needed.
- Check which phones in use are still supported by their vendor. A device with no security updates should lose access.

### Common mistakes
- Allowing work email on any phone with no requirement at all.
- Treating BYOD as free: it still needs management, support and clear rules.
- Forgetting contractors and shared tablets.
- Relying only on SMS for multi-factor authentication.

### Key terms
- **BYOD**: bring your own device; staff use personal devices for work.
- **COPE**: corporate-owned, personally enabled.
- **Jailbreak / root**: removing a phone's built-in restrictions.
- **SIM swapping**: moving a phone number to an attacker's SIM.

## Lesson 2: Mobile device management and app control

Mobile device management (MDM) lets an organisation enrol devices, set rules and see their state. Most products now sit under the wider label of unified endpoint management (UEM).

### Key ideas
- **Enrolment** connects a device to the management service. Company-owned devices can be enrolled automatically at setup (Apple Automated Device Enrolment, Android Enterprise, Windows Autopilot). Personal devices use a user-driven enrolment with a smaller set of controls.
- A **policy** (or profile) sets rules: minimum OS version, passcode length, encryption on, camera or app restrictions, Wi-Fi and VPN settings.
- **Compliance rules** check a device's state. If it fails (for example, jailbroken or out of date), the platform can mark it non-compliant and **conditional access** can block it from email and company apps until fixed.
- **Mobile application management (MAM)** protects the company's apps and data without managing the whole device. It can stop copy and paste from a work app into a personal one, require a PIN for the app and wipe only work data. This suits BYOD.
- **App control**: allow only approved apps, block known risky ones, deploy required apps and keep them updated. Use the official stores or an internal store, not unknown sources.
- Separate **work profiles** (Android) and **user enrolment** (Apple) keep work and personal data apart.
- Common platforms include Microsoft Intune, Jamf and Workspace ONE.
- The MDM console is powerful, since it can wipe or locate devices, so protect admin accounts with multi-factor authentication and least privilege.
- **Mobile threat defence** tools add malware, risky-network and phishing detection on the phone.

### In practice
- Write the rules for a baseline policy:

```text
Platform        Minimum OS      Passcode            Encryption   Other
iOS / iPadOS    current -1      6 digits, not simple  Yes (default)  Block jailbroken
Android         current -2      6 digits or biometric Required       Block rooted, Play Protect on
```

- Define the **conditional access** rule: "Email and Teams are available only to enrolled, compliant devices with MFA".
- Create separate groups, for example Sales BYOD and Executive company-owned, and assign policy by group.
- Test a policy on a small pilot group before assigning it to everyone.

### Common mistakes
- Using one strict policy for personal and company devices, so staff avoid enrolment.
- Enrolling devices but not enforcing compliance, so the rules are only advice.
- Leaving admin roles on the MDM too broad.
- Forgetting to remove access when a device is retired or a person leaves.

### Key terms
- **MDM**: mobile device management; remote setup and control of devices.
- **MAM**: managing and protecting apps and their data rather than the whole device.
- **Conditional access**: granting access only when device and user conditions are met.
- **Work profile**: a separate, managed area on a personal device.

## Lesson 3: Device encryption, screen locks and remote wipe

If a device is lost, these three controls decide whether the finder gets a pretty phone or your customer list.

### Key ideas
- **Device encryption** scrambles stored data so it cannot be read without the key. Modern iPhones and Android phones encrypt storage by default, with the key protected by the passcode and the device's secure hardware. A strong passcode is therefore what protects the data.
- For laptops, use **full-disk encryption**: BitLocker on Windows, FileVault on macOS and LUKS on Linux. Store recovery keys centrally and securely, such as in Microsoft Entra ID, Active Directory or the MDM.
- **Screen lock**: set a short inactivity timeout and require a PIN or password, with biometrics as a convenience on top. Short numeric PINs can be weak, so require at least six digits.
- Limit failed attempts. After a set number of failures, devices can delay or wipe.
- **Remote wipe**: the MDM sends a command that erases the device (full wipe) or only company data (selective wipe, used for BYOD). It works only if the device is switched on and reaches the internet, so act quickly.
- **Remote lock and locate** can help find a missing device. Lost mode on a managed device can show a contact message.
- Wipe is also used at departure and when a device is retired. Also **revoke tokens and sessions**, because a lost device may remain signed in to apps.
- Keep an **inventory** of devices and who has them, since you cannot wipe a device you do not know about.

### In practice
- Check BitLocker status on a Windows laptop you manage:

```powershell
manage-bde -status C:
Get-BitLockerVolume | Select-Object MountPoint, ProtectionStatus, EncryptionPercentage
```

- On Linux, `lsblk -f` shows whether a volume is `crypto_LUKS`.
- Write a **lost device procedure**:

```text
1. User reports loss to the service desk (24/7 number).
2. Desk marks the device Lost in the MDM and locks it.
3. Revoke the user's sessions and reset the password if needed.
4. Wipe: selective for BYOD, full for company-owned.
5. Record the time, data at risk and whether it was encrypted.
6. Decide if a breach notification is required with the data protection lead.
```

- Encryption turns a lost laptop from a probable data breach into an inconvenience, so record that it was encrypted in the incident note.

### Common mistakes
- Believing a wipe worked without checking the MDM status.
- Not backing up recovery keys, so a user locked out loses the data.
- Allowing weak or no passcodes on devices with company email.
- Waiting a day to report a lost phone.

### Key terms
- **Full-disk encryption**: encrypting the whole storage volume.
- **Remote wipe**: erasing a device by a command sent over the network.
- **Selective wipe**: removing only company data.
- **Recovery key**: a backup key to unlock an encrypted drive.

## Lesson 4: USB and removable media risks

USB drives and similar media are small, cheap and trusted by habit. That makes them useful to attackers and easy to lose.

### Key ideas
- **Malware delivery**: an infected drive can spread malware to any computer it is plugged into. Historic worms spread this way, and the risk remains in offices and industrial sites.
- **Data loss**: staff copy files to a personal stick and lose it or leave with it. Drives are a common route for **data exfiltration** by insiders.
- **Malicious devices**: some USB devices pretend to be a keyboard and type commands as soon as they are plugged in (often called "BadUSB" or HID attacks). A charging cable or "free" gadget from an unknown source can be one.
- **Unknown drives** found in a car park or mailed to staff are a social engineering trick. Staff should hand them to security and never plug them in.
- **Autorun** features that run programs from a drive automatically are disabled by default on modern Windows, but check settings and older systems.
- Controls:
  - **Block or restrict** USB storage by policy, allowing only approved, company-issued encrypted drives.
  - **Device control** in EDR or endpoint tools, to allow by vendor, product or serial number, and set read-only mode.
  - **Encrypt** removable drives (BitLocker To Go).
  - **Scan** any drive that is allowed before opening its files.
  - **Logging**: record when drives are connected and what is copied.
  - Offer a better option, such as approved cloud storage, so staff do not need sticks.
- Physical ports can also be blocked with port locks in high-risk areas.

### In practice
- Block write access to removable storage on Windows with Group Policy: *Computer Configuration > Administrative Templates > System > Removable Storage Access > Removable Disks: Deny write access*. Test on a pilot group first.
- Check from PowerShell which USB storage has been connected to a Windows machine you manage:

```powershell
Get-PnpDevice -Class USB | Select-Object Status, FriendlyName, InstanceId
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Enum\USBSTOR\*\*' | Select-Object FriendlyName
```

- On Linux, `lsusb` lists USB devices, and `udevadm monitor` shows devices as they connect.
- Teach a simple rule: **never plug in a drive you did not get from IT**.
- Define an exception route, for example a loan drive from the service desk for customer data transfers, scanned and encrypted.

### Common mistakes
- Banning USB with no alternative, so staff find workarounds.
- Allowing unencrypted personal drives to hold company data.
- Not logging device use, so a data theft cannot be investigated.
- Treating a charging cable or gift as harmless.

### Key terms
- **Removable media**: portable storage such as USB drives and memory cards.
- **Device control**: allowing or blocking devices by type or identity.
- **HID attack**: a device posing as a keyboard to send commands.
- **Data exfiltration**: unauthorised transfer of data out of the organisation.

## Lesson 5: Writing a policy staff can follow

A control that people do not understand is a control they route around. A policy turns your technical decisions into clear rules, and the technical settings back them up.

### Key ideas
- A good policy is **short, specific and written in plain language**. One page is a good aim for a topic like this.
- Common parts: **purpose**, **scope** (who and which devices), **rules** (allowed and not allowed), **responsibilities**, **what happens when a device is lost**, **consequences**, and **owner and review date**.
- State rules as actions: "Use a passcode of at least six digits", not "Devices must be adequately protected".
- Link each rule to a technical control that enforces it, so the policy is not just advice: MDM compliance, conditional access, encryption, USB device control.
- Be clear on **privacy** for BYOD: what the company can see and do (wipe work data) and what it cannot (read personal messages or photos).
- Explain **why** in a sentence. People follow rules they understand.
- Give a way to ask for **exceptions** and a way to report loss with no blame, so people report quickly.
- Get **approval** from management and tell staff, with a short briefing and a link where they can find it again. Train new starters.
- Review at least once a year, and when the tools or threats change.
- A policy sits alongside standards and procedures: the policy says what and why, the procedure says how.

### In practice
- A draft one-page policy outline:

```text
Mobile and Removable Device Policy - v1.0 - owner: IT Security - review: Dec 2027
Purpose:  Protect customer and company data on phones and USB drives.
Scope:    All staff and contractors using company data on a phone, tablet or USB drive.
Allowed:  Company phones or enrolled personal phones (BYOD); IT-issued encrypted USB drives.
Not allowed: Unenrolled devices for work email; personal USB drives for company files;
             jailbroken or rooted devices.
Required: Passcode of 6+ digits, OS kept up to date, device encryption, company app for work email.
If lost:  Report to the service desk (ext. 100) within one hour. We will lock or wipe work data.
Privacy:  The company can manage work apps and wipe work data. It cannot read personal messages or photos.
Enforced by: MDM compliance, conditional access, USB device control.
Exceptions: Request through the service desk; approved by the security lead and reviewed every 90 days.
```

- Test it on a colleague who has never seen it. If they cannot answer "what do I do if I lose my phone?", rewrite it.

### Common mistakes
- Long legal wording nobody reads.
- Rules with no technical enforcement and no one checking.
- Punishing people for reporting a loss, so they stay quiet.
- Writing a policy once and never updating it.

### Key terms
- **Policy**: a short statement of rules and responsibilities approved by management.
- **Standard / procedure**: the detailed requirements and steps behind a policy.
- **Acceptable use**: rules for how staff may use company systems and devices.
- **Enforcement**: the technical and management controls that make a rule real.
