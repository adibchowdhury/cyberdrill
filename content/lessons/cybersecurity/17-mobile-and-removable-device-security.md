# Module 17: Mobile and Removable Device Security

Phones, tablets and USB drives hold company data and travel everywhere, outside the office firewall and out of sight. They are easy to lose, easy to mix with personal use and easy to plug into the wrong place. This module teaches the main mobile threats and the bring-your-own-device (BYOD) debate, how mobile device management (MDM) and app control work, how encryption, screen locks and remote wipe protect lost devices, how to handle USB and removable media, and how to write a policy that staff can follow. It focuses on defence for devices you manage.

## Lesson 1: Mobile threats and the BYOD debate

Meet Tomás, a sales manager at Redwood Supplies, a company of 120 people. His phone holds work email, the customer relationship system, the authenticator app that approves his sign-ins, photos of his family and the saved passwords for his banking. On Friday evening he leaves it on a train. Nothing was hacked, and the company's firewall never saw a thing, yet customer data has left the building in a stranger's pocket. This lesson explains the main risks that mobile devices bring, and the choice every organisation has to make about who owns the phone. By the end you should be able to list the threats and compare the ownership models.

### Why a phone is worth protecting

A phone is a full computer with extras: a camera, a microphone, location tracking, mobile data and a permanent connection to the owner's identity. Many people sign in to work through it, and it often receives the codes used for multi-factor authentication. So a phone is not just a thing that holds some data. It is a key to other systems. Losing control of it can mean losing much more than the handset.

Unlike an office computer, a phone also lives in the open. It moves between home, café, train and hotel networks, is shared with children, and mixes work and personal use. The security tools that protect the office, such as the network firewall, cannot see it. The protection has to be on the device and in the way it is managed.

### The main threats

**Loss and theft** are the most common. If the device has no screen lock and no encryption, anyone holding it can read its contents. This is why Tomás's lost phone is the likeliest problem Redwood will actually face.

**Malicious and over-privileged apps** are the next. An app asks for permissions, such as access to contacts, microphone or messages, and some ask for far more than their job needs. A torch app that wants your contacts is suspicious. Apps installed from outside the official stores are a higher risk, especially on Android, where installing from other sources is possible, and a malicious one can read data or watch what you type.

**Phishing on a small screen** is harder to spot. **Smishing** is phishing by text message, and links also arrive through messaging apps. On a phone the full web address is often hidden and the sender's details are cut short, so checking where a link really leads takes effort few people make at the bus stop.

**Out-of-date software** matters because a phone that no longer receives updates keeps its known vulnerabilities forever. Vendors stop supporting models after a number of years, and from that day each newly found flaw stays open.

**Unsafe networks** include public Wi-Fi, where traffic that is not encrypted can be read, and **fake hotspots**, where an attacker names their own network after a real one in the hope that phones connect to it. Most modern apps encrypt their traffic, which limits the damage, but not all do.

**Jailbroken or rooted devices** are phones whose owners removed the built-in restrictions to install things the vendor does not allow. The same restrictions are what protect the system from malicious apps, so a jailbroken or rooted phone cannot be trusted with company data.

**SIM swapping** is when an attacker persuades the phone company to move the victim's number onto a SIM card the attacker holds. Calls and text messages then go to the attacker, including SMS codes used for sign-in. That is one reason SMS codes are weaker than codes from an authenticator app or a hardware key.

### Who owns the device

The oldest question about mobile security is not technical: whose phone is it? The answer decides how much control the organisation can reasonably have.

| Model | Who owns it | Control | Privacy for the user |
| --- | --- | --- | --- |
| Company-owned | Company | High | Low |
| COPE (company-owned, personally enabled) | Company | High | Medium |
| CYOD (choose your own device) | Company or employee, from an approved list | Medium to high | Medium |
| BYOD (bring your own device) | Employee | Limited | High |

**BYOD** is attractive because it costs the company less and staff like using their own phone. Its risks are real: the company does not own the device, it can only manage part of it, work data mixes with personal data, and the device may be old or unpatched. **COPE** gives more control and lets staff use the phone for personal things too. With **CYOD**, staff pick from a list of models the company knows how to support, which keeps the number of platforms to manage small.

Privacy is the other side of control. On a personal phone, the company has a legitimate interest in the work email and files, but no right to read personal messages or photos. A good arrangement lets the company manage and remove work data only, and says so in writing. When staff trust that, they enrol their devices. When they fear surveillance, they avoid it, and the data ends up on unmanaged phones anyway.

### Choosing for your organisation

There is no single right model. Start from what the device can reach: if it only reads email, the risk is much smaller than if it also opens the customer system, stores customer files and holds a VPN connection. Then decide how much control that risk needs, and which ownership model gives it at an acceptable cost. A field engineer with sensitive plans may need a company-owned phone, while a contractor who checks email twice a week may be fine with BYOD and a work profile. Whatever you pick, include contractors and shared tablets, which are easy to forget.

### In practice

Redwood's IT lead compares the models for each group, and writes the result down:

```text
Model          Who owns it   Control   Privacy for user   Typical use
Company-owned  Company       High      Low                Field engineers
COPE           Company       High      Medium             Managers
BYOD           Employee      Limited   High               Sales, contractors
```

Read it as a set of trade-offs. Tomás, in sales, uses BYOD, so Redwood can protect work apps and wipe work data, but cannot control the whole phone. Also list what each group can reach: only email, or the customer system and VPN too? That decides how much control is needed. And check which phones in use are still supported by their vendor. A device that no longer receives security updates should lose access to company data, however convenient it is for its owner.

### Common mistakes

- Allowing work email on any phone with no requirement at all.
- Treating BYOD as free: it still needs management, support and clear rules.
- Forgetting contractors and shared tablets.
- Relying only on SMS for multi-factor authentication.

### Key ideas

- Phones are keys to other systems, live outside the office defences, and mix work with personal use.
- The main threats are loss and theft, risky apps, phishing on small screens, unpatched systems, unsafe networks, jailbroken or rooted devices and SIM swapping.
- Ownership models (company-owned, COPE, CYOD, BYOD) trade control against cost and privacy.
- On personal phones the company should manage work data only, and say so clearly.
- Decide by what the device can reach, and remove access from unsupported devices.

### Key terms

- **BYOD**: bring your own device; staff use personal devices for work.
- **COPE**: corporate-owned, personally enabled.
- **CYOD**: choose your own device from an approved list.
- **Jailbreak / root**: removing a phone's built-in restrictions.
- **SIM swapping**: moving a phone number to an attacker's SIM.
- **Smishing**: phishing carried out by text message.

## Lesson 2: Mobile device management and app control

Redwood Supplies now has 90 phones and tablets, a mix of company-owned and personal. The IT lead asks three questions that she cannot answer from a spreadsheet: which devices are out of date, which have a screen lock, and which can still read company email? Answering them by asking each person is slow and unreliable. Mobile device management (MDM) answers them from a console, and applies the rules as well. This lesson explains how devices join management, how rules and compliance work, how to protect work apps without taking over a personal phone, and how to keep control of the control itself.

### What MDM does

**Mobile device management (MDM)** lets an organisation enrol devices, set rules for them and see their state. Most products now sit under the wider label of **unified endpoint management (UEM)**, because they also manage laptops and desktops. Common platforms include Microsoft Intune, Jamf and Workspace ONE. They share a model: a device is enrolled, receives policies, reports back its status, and can be acted on from the console. This also gives you the inventory a spreadsheet never will, because the console lists every enrolled device with its owner, model, operating system version and last check-in time.

### Enrolment

**Enrolment** connects a device to the management service. How it happens depends on who owns the device. Company-owned devices can be enrolled automatically at first setup: Apple has Automated Device Enrollment, Android has Android Enterprise, and Windows has Autopilot. The device contacts the vendor's service when it is first switched on, finds out it belongs to the company, and enrols itself before the user reaches the home screen. That way no company device exists without management.

Personal devices use a user-driven enrolment. The user installs a company app and signs in, and they get a smaller set of controls. Apple calls its version User Enrollment, and Android uses a **work profile**. A work profile is a separate, managed area on a personal phone with its own apps and data, which the company controls, while the rest of the phone belongs to the user. That separation is what makes BYOD acceptable to the owner.

### Policies and compliance

A **policy**, sometimes called a profile, sets rules for the device: a minimum operating system version, a passcode length, encryption turned on, restrictions on the camera or certain apps, and the Wi-Fi and VPN settings the device needs. Policies are assigned to groups, so sales staff and executives can have different rules.

**Compliance rules** check the device's state against requirements. If a phone is jailbroken, out of date or has no passcode, the platform marks it **non-compliant**. By itself a label does little. The enforcement comes from **conditional access**, which grants access only when conditions are met: for example, "email and Teams are available only to enrolled, compliant devices with multi-factor authentication". When Tomás's phone falls out of date, it loses access to email until he updates it, and nobody has to chase him. Without that link, compliance rules are only advice.

### Protecting apps, not just devices

Sometimes the company does not want to manage the whole device, only its own data. **Mobile application management (MAM)** protects the company's apps and the data inside them. It can require a PIN to open the work email app, block copy and paste from a work app into a personal one, prevent saving work files to personal storage, and wipe only the work data. This suits BYOD well, because it protects what the company owns without touching the rest.

**App control** decides which apps may be on managed devices. Typical rules are to deploy required apps and keep them updated, allow approved apps, block known risky ones, and install only from the official stores or an internal one. Installing from unknown sources is the risk to avoid.

**Mobile threat defence** tools add another layer: an app on the phone that detects malware, risky networks and phishing links, and reports its findings to the MDM so that compliance rules can act on them.

### Protecting the console

An MDM console can lock, locate and wipe every enrolled device. That power makes it a target. Protect admin accounts with multi-factor authentication, give people only the rights they need, and keep the number of full administrators small. Log what administrators do. If an attacker gets into the console, they can wipe the company's phones in one click, or push a malicious app to all of them. Consider requiring a second administrator to approve bulk actions such as wiping many devices at once, and review the list of administrators every few months, removing anyone who has changed role.

### In practice

Redwood's IT lead writes the baseline rules in a table that anyone can check:

```text
Platform        Minimum OS      Passcode              Encryption     Other
iOS / iPadOS    current -1      6 digits, not simple  Yes (default)  Block jailbroken
Android         current -2      6 digits or biometric Required       Block rooted, Play Protect on
```

"Current minus one" means the newest major version or the one before it, which allows for staged updates. She then writes the conditional access rule in plain words, and creates groups such as Sales BYOD and Executive company-owned, assigning policy by group. Before assigning a new policy to everyone, she tests it on a small pilot group, because a rule that blocks sign-in for 90 people at once is a bad way to find a mistake.

Retiring devices is part of management too. When a phone is replaced or a person leaves, remove the device from groups, revoke its access and wipe or retire it in the console, so that old devices do not keep their keys.

### Common mistakes

- Using one strict policy for personal and company devices, so staff avoid enrolment.
- Enrolling devices but not enforcing compliance, so the rules are only advice.
- Leaving admin roles on the MDM too broad.
- Forgetting to remove access when a device is retired or a person leaves.

### Key ideas

- MDM or UEM enrols devices, assigns policies and reports state; company devices enrol automatically, personal devices use lighter enrolment.
- Compliance rules mark devices non-compliant, and conditional access turns that into blocked access.
- MAM protects work apps and data without managing the whole device, which suits BYOD.
- App control, work profiles and mobile threat defence add layers.
- Protect the MDM console and remove devices from management when they are retired.

### Key terms

- **MDM**: mobile device management; remote setup and control of devices.
- **UEM**: unified endpoint management; MDM extended to all device types.
- **MAM**: managing and protecting apps and their data rather than the whole device.
- **Conditional access**: granting access only when device and user conditions are met.
- **Work profile**: a separate, managed area on a personal device.
- **Compliance rule**: a requirement a device must meet to be marked compliant.

## Lesson 3: Device encryption, screen locks and remote wipe

On Monday morning, Tomás reports the lost phone to the Redwood service desk. Whether this is a minor annoyance or a reportable data breach depends on three controls that were set up months earlier: whether the phone's storage was encrypted, whether the screen was locked with a strong passcode, and whether the desk can erase it remotely. This lesson explains how each works, how they depend on each other, and the order of actions to take when a device goes missing.

### Encryption: making stored data unreadable

**Device encryption** scrambles stored data so that it cannot be read without the key. If someone removes the storage chip and reads it directly, they see noise. Modern iPhones and Android phones encrypt their storage by default, and the key is protected by the passcode together with the device's secure hardware. This has an important consequence: the passcode is what protects the data. A phone with encryption and a four-digit PIN is protected only as well as that PIN holds up.

For laptops, use **full-disk encryption**, which scrambles the whole drive: BitLocker on Windows, FileVault on macOS and LUKS on Linux. Each has a **recovery key**, a backup way to unlock the drive. Store recovery keys centrally and securely, for example in Microsoft Entra ID, Active Directory or the MDM, because a user who loses a password or has a hardware fault will otherwise lose the data.

### The screen lock

Encryption is only as good as the lock in front of it. A **screen lock** requires a PIN, password or biometric to use the device. Set a short inactivity timeout, so that a phone left on a desk locks itself after a minute or two. Biometrics such as fingerprint or face recognition are a convenience on top of a PIN or password, not a replacement for them. Short numeric PINs can be guessed, so require at least six digits, and block simple patterns such as 123456.

Also limit failed attempts. Devices can slow down after repeated failures, or erase themselves after a set number, which defeats someone who tries every PIN. That limit should be set with care, because a child pressing the screen can trigger it, which is one more reason to keep backups. Weigh it against the data: an erase-after-ten-failures rule suits a phone that holds customer data, and is a poor fit for a shared tablet that dozens of people tap each day.

A related detail is when the encryption key is available. Phones keep the key locked until the first unlock after switching on, so a freshly restarted phone is better protected than one that has been unlocked all day.

### Remote lock, locate and wipe

When a device is lost, the MDM can take several actions. **Remote lock** locks it at once. **Locate** shows its last known position. **Lost mode** on a managed device can display a message with a phone number for the finder. And **remote wipe** erases it. There are two kinds:

| Action | What it removes | Typical use |
| --- | --- | --- |
| Full wipe | Everything on the device, returning it to factory state | Company-owned devices |
| Selective wipe | Only work apps and work data | BYOD and personal devices |

Choose the kind by ownership. A company would be wrong to erase an employee's family photos, and would be foolish to leave a company-owned phone's data in place. Tell staff in the policy which kind applies to them before anything is lost, so that a selective wipe on a personal phone is expected rather than a shock. After any wipe, check the console to see that the device acknowledged it, because a command that has been sent but not received has not protected anything yet.

The key limit of remote wipe is that it works only when the device is switched on and reaches the internet. A phone whose thief has turned it off, or put it in a foil bag, never receives the command, and wipes only when it reconnects. That is why you act quickly, and why the controls that do not need a connection, encryption and the passcode, matter most.

### Tokens, sessions and inventory

A lost device may remain signed in to apps. Wiping the phone does not necessarily end a session that the attacker could use from elsewhere, so also **revoke tokens and sessions**: sign the user out of every app, and reset the password if needed. Wipe is also used when a person leaves the company and when a device is retired.

Finally, keep an **inventory** of devices and who has them. You cannot lock, locate or wipe a device you do not know exists, and you cannot tell the data protection lead what was on a phone you cannot identify. The MDM's device list is the inventory, but only for devices that are enrolled, so check it against purchasing and HR records.

### In practice

To check disk encryption on a Windows laptop you manage:

```powershell
manage-bde -status C:
Get-BitLockerVolume | Select-Object MountPoint, ProtectionStatus, EncryptionPercentage
```

`manage-bde -status` reports whether the volume is encrypted and how. `ProtectionStatus` of `On` means protection is active, and `EncryptionPercentage` of 100 means the whole drive is encrypted. On Linux, `lsblk -f` lists volumes and their file systems, and a volume shown as `crypto_LUKS` is encrypted.

Redwood's service desk follows a written **lost device procedure**:

```text
1. User reports loss to the service desk (24/7 number).
2. Desk marks the device Lost in the MDM and locks it.
3. Revoke the user's sessions and reset the password if needed.
4. Wipe: selective for BYOD, full for company-owned.
5. Record the time, data at risk and whether it was encrypted.
6. Decide if a breach notification is required with the data protection lead.
```

Step 5 matters. If the phone was encrypted with a strong passcode, the note says so, and a lost device becomes an inconvenience, not a probable breach. Whether you must notify anyone depends on the law that applies to your data, which is why the data protection lead decides, not the service desk.

### Common mistakes

- Believing a wipe worked without checking the MDM status.
- Not backing up recovery keys, so a user locked out loses the data.
- Allowing weak or no passcodes on devices with company email.
- Waiting a day to report a lost phone.

### Key ideas

- Encryption makes stored data unreadable; on phones the passcode protects the key, so it must be strong.
- Laptops need full-disk encryption (BitLocker, FileVault, LUKS), with recovery keys stored centrally.
- Set a short lock timeout, at least six digits, and limit failed attempts.
- Remote wipe is full for company devices and selective for BYOD, and works only when the device is online.
- Revoke sessions, keep an inventory, and record whether the device was encrypted.

### Key terms

- **Full-disk encryption**: encrypting the whole storage volume.
- **Remote wipe**: erasing a device by a command sent over the network.
- **Selective wipe**: removing only company data.
- **Recovery key**: a backup key to unlock an encrypted drive.
- **Lost mode**: a managed-device state that locks it and shows a contact message.

## Lesson 4: USB and removable media risks

A cleaner at Redwood's warehouse finds a USB stick in the car park, labelled "Payroll 2026". Curious, she plugs it into the office computer by the door. Within seconds, a hidden program runs. Nothing about the stick looked dangerous, which is exactly why this trick works. USB drives and similar media are small, cheap and trusted by habit, which makes them useful to attackers and easy to lose. This lesson explains the three ways removable media cause harm, why the trick is so effective, and what controls reduce the risk without making work impossible.

### How removable media cause harm

Three different risks hide behind the same small object.

**Malware delivery.** An infected drive can spread malware to any computer it is plugged into. Before the internet was everywhere, this was how many viruses travelled, and worms such as Conficker used USB drives as one route. The risk remains in offices and in industrial sites where machines are kept off the network, because a USB stick is then the only way to get data in, and so the only way for malware to get in.

**Data loss.** Staff copy files to a personal stick, and then lose it, or leave the company with it. A drive holding customer lists is easy to lose and hard to track. Removable media is also a common route for **data exfiltration**, meaning the unauthorised transfer of data out of the organisation, because an insider can copy a large amount in minutes without touching the network, where monitoring would see it.

**Malicious devices.** Some USB devices pretend to be something else. A **HID attack** uses a device that presents itself to the computer as a keyboard, a human interface device. A computer trusts keyboards, so the device can type commands at machine speed the moment it is plugged in, without any file needing to be scanned. This kind of attack is often called BadUSB. It means that even a charging cable or a "free" gadget from an unknown source can be a threat, because what matters is what the device claims to be, not what it looks like.

### Why curiosity works

The stick in the car park is a **social engineering** trick: leave drives where people will find them, and rely on curiosity or helpfulness ("maybe I can find the owner") to do the work. A label such as "Payroll" or "Confidential" increases the pull. The defence is a simple rule that needs no judgement: staff never plug in a drive they did not get from IT. They hand found drives to security instead.

Some systems once ran programs from a drive automatically, using a feature called **autorun**. Microsoft discourages it for removable drives because it is an easy way to spread viruses. It only works when the drive has AutoRun-compatible drivers and an `Autorun.inf` file and AutoRun has not been disabled in the registry, so check that it is disabled on the machines you manage.

Keep in mind that the person who plugs in the drive is rarely careless in general. They are usually trying to be helpful, curious or quick, and the attacker is counting on that. Training that mocks people for falling for it makes them hide mistakes. Training that explains the trick, and gives them an easy next step, such as a box at reception for found drives, works better.

### Controls that work

No single measure is enough, because each one fails somewhere. Blocking stops most drives but not a keyboard device, scanning misses new malware, and encryption does nothing against a drive that arrives already infected. Combine several.

- **Block or restrict** USB storage by policy, allowing only approved, company-issued encrypted drives.
- **Use device control** in EDR or endpoint tools, so that devices are allowed by vendor, product or serial number, or are limited to read-only. This also reduces HID risk, because you can allow keyboards only if they are already known.
- **Encrypt** removable drives, for example with BitLocker To Go, so that a lost stick is unreadable.
- **Scan** any drive that is allowed before opening its files.
- **Log** when drives are connected and what is copied, so that a theft can be investigated.
- **Offer a better option**, such as approved cloud storage or a secure file transfer, so staff have no reason to carry sticks.

The last point decides whether the others succeed. A blanket ban with nothing in its place pushes people to personal email, personal drives and other workarounds, which are worse. Where ports in public areas or high-risk rooms need extra protection, physical port locks can close them.

### Exceptions

Some work needs removable media, for example a customer who sends data on a stick, or equipment that updates from USB. Provide an exception route: a loan drive from the service desk, scanned and encrypted, whose use is logged. An exception route with an owner is better than staff inventing their own. For example, when Redwood's finance team must receive payroll data from a bank on a stick, the service desk lends a drive, scans what arrives on an isolated machine, copies the file to the finance share, and wipes the drive before it goes back on the shelf. Each step is simple, and the record of it is what an auditor will ask to see.

### In practice

On Windows, Group Policy can block writing to removable disks. The setting is under Computer Configuration > Administrative Templates > System > Removable Storage Access, and is called "Removable Disks: Deny write access". Test it on a pilot group first, because it affects anyone who saves files to a stick, and decide who gets an exception. To see which USB devices a Windows machine you manage has seen:

```powershell
Get-PnpDevice -Class USB | Select-Object Status, FriendlyName, InstanceId
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Enum\USBSTOR\*\*' | Select-Object FriendlyName
```

`Get-PnpDevice -Class USB` lists devices in the USB class, including some that are no longer connected, which appear with a status of Unknown. The registry key `USBSTOR` records the storage devices Windows has seen, with the vendor and product name, which helps an investigation. On Linux, `lsusb` lists connected USB devices and `udevadm monitor` shows devices as they connect or disconnect.

Teach the rule in one sentence: **never plug in a drive you did not get from IT**.

### Common mistakes

- Banning USB with no alternative, so staff find workarounds.
- Allowing unencrypted personal drives to hold company data.
- Not logging device use, so a data theft cannot be investigated.
- Treating a charging cable or gift as harmless.

### Key ideas

- Removable media can deliver malware, leak data and impersonate keyboards (HID attacks).
- Found drives are a social engineering trick; staff should hand them in and never plug them in.
- Combine blocking or restricting USB, device control, encryption, scanning and logging.
- Offer a better alternative and an exception route so staff do not work around the rules.
- Check autorun and write-access settings on older systems.

### Key terms

- **Removable media**: portable storage such as USB drives and memory cards.
- **Device control**: allowing or blocking devices by type or identity.
- **HID attack**: a device posing as a keyboard to send commands.
- **Data exfiltration**: unauthorised transfer of data out of the organisation.
- **Autorun**: a feature that runs a program from a drive automatically.

## Lesson 5: Writing a policy staff can follow

After the lost phone and the car-park stick, Redwood's managing director asks the IT lead for "a policy so this does not happen again". The technical controls are in place, but they only cover what staff are told to do. A control that people do not understand is a control they route around. A policy turns your technical decisions into clear rules for people, and the technical settings back it up. This lesson explains what a good policy contains, how to word it so it works, and how to roll it out.

### What a policy is for

A **policy** is a short statement of rules and responsibilities, approved by management. It answers three questions for the people who must follow it: what may I do, what may I not do, and what happens if something goes wrong? It also gives the security team authority: a rule that management has approved can be enforced.

Policies sit in a family. The policy says what and why. A **standard** sets detailed requirements, such as the exact passcode length. A **procedure** gives step-by-step instructions, such as the lost device procedure from earlier in this module. Keep the policy short, and put the detail in the other documents.

### What goes in it

Good policies are **short, specific and in plain language**. One page is a sensible target for a topic like this. A one-page policy that people read beats a twenty-page one that nobody opens. Writing it short is harder than writing it long, because you have to decide what matters most. If a sentence does not change what a person does, cut it. If a word needs a lawyer to explain it, replace it. The usual parts are:

- **Purpose**: why the policy exists, in a sentence.
- **Scope**: who it applies to and which devices.
- **Rules**: what is allowed and what is not.
- **Responsibilities**: what the user does and what IT does.
- **What to do when a device is lost**: who to tell, and how fast.
- **Privacy**: for BYOD, what the company can see and do.
- **Consequences, exceptions, owner and review date.**

Word rules as actions a person can carry out. "Use a passcode of at least six digits" can be followed and checked. "Devices must be adequately protected" cannot, because nobody knows what adequate means.

### Make every rule enforceable

A rule that nothing enforces is only advice, and people notice. Link each rule to a technical control that makes it real: MDM compliance rules for passcodes and updates, conditional access for access to email, encryption policy for laptops, and USB device control for removable drives. When the policy and the controls agree, staff meet the rule at the same moment as the control, so it feels like part of the system, not an extra task. When they disagree, for instance the policy says six digits but the MDM accepts four, people believe the control and ignore the document. So after writing the policy, walk through each rule and name the control behind it. If none exists, either build one or mark the rule as honour-based and accept that risk knowingly.

Also be honest about privacy. For BYOD, say clearly what the company can do, such as manage work apps and wipe work data, and what it cannot do, such as read personal messages or photos. People accept rules they understand, so add a sentence of reasoning to the important ones. "We require a six-digit passcode because a lost phone with a short PIN can be unlocked" takes seconds to read and makes the rule stick.

### Reporting without blame

The most valuable behaviour a policy can encourage is fast reporting. If staff fear punishment for losing a phone, they wait, hope it turns up, and the company loses a day in which it could have wiped the device. So write the policy to reward speed: report within an hour, no blame for an honest loss. Give a way to ask for **exceptions** as well, with an approver and a review date, so people do not invent their own. Say plainly that deliberate misuse has consequences, but that reporting a loss quickly is never punished.

### Rolling out and keeping it alive

A policy nobody has heard of does nothing. Get **approval** from management, then tell staff with a short briefing and a link to where they can find the policy again. Train new starters on day one, and give each person a short sign-off so that you know they have seen it. Keep a record of who was told and when, because an organisation that cannot show it informed staff will struggle to enforce a rule later. Collect feedback, too: the people who bend a rule are showing you where it does not fit their work. Review the policy at least once a year, and also when the tools or the threats change, such as when the company adopts a new MDM or begins to allow personal phones.

### In practice

Here is the draft Redwood's IT lead produces:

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

Check it against what you have learned. Each rule is an action. "Enforced by" names the controls from lessons 2 to 4. The privacy line is explicit, and the loss rule gives a deadline and a number. Then test it on a colleague who has never seen it. If they cannot answer "what do I do if I lose my phone?" after reading it, rewrite it until they can.

### Common mistakes

- Long legal wording nobody reads.
- Rules with no technical enforcement and no one checking.
- Punishing people for reporting a loss, so they stay quiet.
- Writing a policy once and never updating it.

### Key ideas

- A policy is a short, management-approved statement of rules and responsibilities; standards and procedures hold the detail.
- Cover purpose, scope, rules, responsibilities, loss reporting, privacy, exceptions, owner and review date.
- Write rules as actions people can follow and check, and explain why in a sentence.
- Link each rule to a technical control, so it is enforced and not only advice.
- Make reporting fast and blame-free, brief staff, and review at least yearly.

### Key terms

- **Policy**: a short statement of rules and responsibilities approved by management.
- **Standard / procedure**: the detailed requirements and steps behind a policy.
- **Acceptable use**: rules for how staff may use company systems and devices.
- **Enforcement**: the technical and management controls that make a rule real.
