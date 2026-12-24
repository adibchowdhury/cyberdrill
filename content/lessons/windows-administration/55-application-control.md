# Module 55: Application Control

Antivirus tries to recognise bad software. **Application control** works the other way round: it decides which software is allowed to run at all, and blocks the rest. If an unapproved installer, a downloaded tool or a ransomware binary is not on the list, it does not start. This module covers the two Windows features that do this, **AppLocker** and **App Control for Business**, how rules are built, how to roll a policy out safely in audit mode, and how to deal with the apps it blocks.

## Lesson 1: AppLocker

Priya works in Harborline's finance team. One morning she opens an email attachment, a file named `invoice_viewer.exe` lands in her Downloads folder, and she double-clicks it. If that file is ransomware, antivirus has to recognise it by its signature or behaviour, and a brand-new variant may not be known yet. Now imagine the computer has a different rule: only programs from approved locations and approved publishers may run. The file in Downloads matches neither, so Windows refuses to start it, and nobody needs to know what it was. That is the idea behind application control, and **AppLocker** is the feature Windows has offered for it since Windows 7. In this lesson you will learn how AppLocker is organised, how its rules behave, what it needs to work, and where its limits are.

### Rule collections: one list per kind of file

AppLocker does not have one big list of rules. It has **rule collections**, one for each kind of file it controls. The **Executable** collection covers programs (`.exe` and `.com`). The **Windows Installer** collection covers `.msi`, `.msp` and `.mst` files. The **Script** collection covers `.ps1`, `.bat`, `.cmd`, `.vbs` and `.js`. The **Packaged app** collection covers apps from the Microsoft Store and in the MSIX format. The **DLL** collection covers libraries (`.dll` and `.ocx`).

Keeping them separate lets you control each kind on its own schedule. The DLL collection is off by default, because a running program loads many libraries, and checking every load costs performance. Most organisations start with Executable, Windows Installer and Script, which stops the commonest ways of running unwanted code, and consider DLLs later, after measuring the cost.

### How rules decide

Each rule is an **allow** or a **deny**, and it applies to a user or group, such as `Everyone` or `Finance-Users`. The behaviour that surprises beginners is what happens when a collection is enforced: anything that is **not matched by an allow rule is blocked**. You are not listing what to ban, you are listing what to permit. A deny rule exists for exceptions, and a deny always wins over an allow, so a program that matches both is blocked.

This has a trap. If you switch on enforcement for a collection that has no allow rules at all, everything in that collection is blocked, including parts of Windows itself. The next lessons show how default rules and audit mode prevent that.

### The service that makes it work

AppLocker rules are evaluated by the **Application Identity** service, whose name is `AppIDSvc`. If that service is not running, AppLocker enforces nothing, however good the policy is. This is the most common reason that a new policy seems to be ignored, and it should be the first thing you check. On recent builds of Windows 10 and 11 the service is protected, so the usual `sc.exe` commands may be refused. In that case you set it to start automatically through the Group Policy **System Services** setting.

### Where the policy lives

You manage AppLocker in Group Policy, which means the policy reaches every computer in an OU the way other policies do (Module 28). On a single machine you can use the Local Security Policy console, `secpol.msc`, which has the same node. The path is **Computer Configuration > Policies > Windows Settings > Security Settings > Application Control Policies > AppLocker**. Which editions of Windows can apply AppLocker policies is limited, and Microsoft documents the requirements, so check them before you plan a rollout on machines that run the Pro edition.

### What AppLocker is and is not

AppLocker helps stop users running software they should not. Microsoft is clear that it is not classed as a security boundary in the way App Control for Business is, and that it now receives security fixes but no new features. Microsoft's guidance is to use App Control where you can, and AppLocker where you need different rules for different users on one computer, or where you manage older versions of Windows that App Control does not support in the same way. An administrator can change or remove the policy, so AppLocker constrains standard users and does not protect against someone who already has administrator rights. Lesson 2 compares the two.

### A worked example: the Downloads folder

Return to Priya and `invoice_viewer.exe`. Harborline's AppLocker policy has allow rules for the Windows and Program Files folders, and a publisher rule for the accounting vendor. When Priya double-clicks the file in `C:\Users\priya\Downloads`, Windows asks AppLocker whether the file may run for her. It checks the Executable collection: the path is not under Windows or Program Files, the file is unsigned, and no hash rule names it. No allow rule matches, so enforcement blocks it and she sees a message that the program is blocked by Group Policy. Notice what the policy did not need to know: it never identified the file as malicious. It only failed to find a reason to trust it. That is the strength of an allow list, and also the reason you must test it carefully: a legitimate program that nobody listed gets the same treatment.

### In practice

On the file server `HQ-FS01`, you want to confirm that AppLocker can work. First, make sure the Application Identity service starts automatically and is running:

```powershell
sc.exe config appidsvc start= auto
Start-Service AppIDSvc
```

The space after `start=` is required by `sc.exe`. If these commands are refused on a current Windows build, set the service to start automatically with the Group Policy **System Services** setting, or restart the machine and check the service afterwards.

In the AppLocker node, choose **Configure rule enforcement** and tick the collections you want to control. Start with Executable, Windows Installer and Script. Then view the policy that actually applies to this machine, which merges local and domain policy:

```powershell
Get-AppLockerPolicy -Effective | Select-Object -ExpandProperty RuleCollections
```

An empty result means no AppLocker rules are in effect, and it is the first place to look when someone says "AppLocker does nothing". One limit: this cmdlet only sees policy delivered by Group Policy. If you deliver AppLocker policy through Intune (the AppLocker configuration service provider), the cmdlet can return wrong data, so check the device in Intune instead.

### Common mistakes

- Creating rules but never starting the Application Identity service.
- Enforcing a collection with no allow rules, which blocks everything including parts of Windows.
- Treating AppLocker as protection against an administrator. Administrators can change the policy, so it constrains standard users.
- Enabling the DLL collection on every machine on day one and not measuring the slowdown.

### Key ideas

- AppLocker keeps one rule collection per file type: executables, installers, scripts, packaged apps and DLLs.
- Once a collection is enforced, anything not allowed by a rule is blocked, and a deny rule beats an allow rule.
- The Application Identity service must run for AppLocker to enforce anything.
- AppLocker is managed through Group Policy and is a guardrail for standard users, not a boundary against administrators.
- Microsoft recommends App Control for Business for new work, and AppLocker only receives security fixes.

### Key terms

- **AppLocker**: Windows feature that allows or blocks apps, scripts and installers by rule.
- **Rule collection**: a group of rules for one file type.
- **Application Identity service**: the service AppLocker relies on to evaluate rules.
- **Deny rule**: an explicit block that overrides any allow rule.

## Lesson 2: App Control for Business

AppLocker applies rules to users and groups, and it works in the part of Windows where programs start. That raises two problems for a security team. A malicious driver loads into the Windows kernel, below the level where AppLocker looks. And an attacker who gets administrator rights can change an AppLocker policy. Microsoft built a second feature to answer both, called **App Control for Business**, which was previously named Windows Defender Application Control, or WDAC. In this lesson you will learn how it differs from AppLocker, how its policies are built and deployed, and how to choose between the two. The example is Harborline deciding how to control software on its laptops and servers.

### A device-wide control, built into the kernel

App Control uses the **code integrity** system of Windows, the part that decides whether code may be loaded. Because it works there, it can control more than programs: it controls drivers and the Windows kernel as well as user-mode software, and it can restrict libraries and scripts run by supported engines. Microsoft designed it as a security feature that it services as a boundary, which is the difference from AppLocker that matters most.

A policy applies to the **whole device**, to every user on it. There is no "Finance may run this and Interns may not". If you need that, you use AppLocker alongside it. Because the policy applies to administrators too, an administrator cannot casually run something the policy forbids, which is the protection AppLocker could not give.

### How you recognise an application

Like AppLocker, App Control needs rules that say how to recognise software, and it offers more choices. A rule can be based on the **signer**, meaning attributes of the code-signing certificate used to sign the program. It can be based on **file attributes** that come from the file's signed metadata, such as its original file name and version, or on the file's **hash**. It can use the **file path**. It can also use Microsoft's **Intelligent Security Graph**, a reputation service that treats software with a good reputation as trusted. And it supports a **managed installer**, a setting that marks software deployed by a trusted tool, such as Configuration Manager (Module 49), as allowed automatically. That last option solves a real problem: you do not have to write a rule for every package the deployment tool installs.

### Policies, base and supplemental

An App Control policy is an XML file that describes the rules. You convert it to a binary file and deploy that. A **base policy** is the main allow list for the device. A **supplemental policy** extends a base policy for one team or set of applications, without editing the base. This keeps a clean division: security owns the base, and a team that needs one extra tool gets a small supplemental policy that adds it. Without supplemental policies, every exception means changing the base policy and redeploying it everywhere.

You rarely start from nothing. Windows includes example base policies in `C:\Windows\schemas\CodeIntegrity\ExamplePolicies`. `DefaultWindows` allows Windows itself, third-party drivers and Store apps. `AllowMicrosoft` includes that and adds software signed by Microsoft's product root certificate. Both come in audit and enforced versions. Microsoft provides them as examples, so you must test whatever you deploy.

### How it is deployed

You can deploy policies with a management tool such as Microsoft Intune or Configuration Manager, with a script, or through Group Policy. Group Policy is limited to the older single-policy format, which matters if you want several policies. Policies can be created and applied on any client edition of Windows 10 or 11, and on Windows Server 2016 and later, so the edition limits that apply to AppLocker are not the same here. In practice, a team with Intune usually deploys the binary policy from the Intune console, while a team that runs Configuration Manager can do it from there, and both let you target a pilot group first. Whichever you choose, deploy the audit version first, as Lesson 4 describes.

### Choosing between them

Microsoft's advice is to use App Control where you can, and to use AppLocker to fine-tune, for example to stop one user group running an extra tool on a shared computer. The two can run together: App Control gives the strict device-wide baseline, and AppLocker adds user-specific rules on top. The decision usually comes down to two questions: do you need to control drivers and have a hard boundary, and do you need different rules for different users on the same machine? If the first answer is yes, use App Control. If only the second is yes, AppLocker is the simpler tool. If both are yes, use both. The table below gives rules of thumb.

| Need | Better fit |
| --- | --- |
| Different rules for different users on one shared PC | AppLocker |
| Strong, device-wide control including drivers | App Control for Business |
| Quick guardrail on a mixed fleet that includes older Windows | AppLocker |
| New deployment on Windows 11 or recent Windows Server | App Control for Business |

### In practice

You decide to build Harborline's first App Control policy from an example. Copy the template, then convert it:

```powershell
Copy-Item "C:\Windows\schemas\CodeIntegrity\ExamplePolicies\AllowMicrosoft.xml" C:\Policies\Base.xml
ConvertFrom-CIPolicy -XmlFilePath C:\Policies\Base.xml -BinaryFilePath C:\Policies\Base.cip
```

The first command copies the Microsoft example into a working folder so you never edit the original. The second compiles the XML into the binary policy file that devices read. You do not deploy this yet: a policy straight from a template does not know about Harborline's own software, so it would block it. Lesson 4 shows how to test it in audit mode first.

### Common mistakes

- Picking App Control because it is newer without checking that the team can manage the signing and deployment it needs.
- Deploying a device-wide policy straight to enforcement with no audit period.
- Forgetting that a base policy applies to everyone on the device, including administrators.
- Editing the base policy for every exception instead of using supplemental policies.

### Key ideas

- App Control for Business is device-wide, works in the kernel's code integrity system and can control drivers.
- Microsoft treats it as a security boundary, and it also applies to administrators.
- Rules can use the signer, file attributes or hash, path, reputation or a managed installer.
- Base policies are the main allow list, and supplemental policies extend them without editing them.
- It can run alongside AppLocker, which adds per-user rules.

### Key terms

- **App Control for Business**: device-wide application control, formerly WDAC.
- **Code integrity policy**: the XML policy that App Control enforces.
- **Supplemental policy**: an extension to a base policy.
- **Managed installer**: a trusted deployment tool whose installs are automatically allowed.

## Lesson 3: Rule types

Every allow rule answers one question: **how do we recognise this application?** Harborline wants its accounting program, `Ledger.exe`, to run, and does not want a file with the same name in Priya's Downloads folder to run. The answer to "how do we recognise it" decides whether the rule is safe, and how much work it creates every time the program is updated. AppLocker offers three answers, and App Control uses similar ones. In this lesson you will learn what each one checks, where each fails, and how the default rules and exceptions fit in.

### Publisher rules

Software from a reputable vendor is usually **digitally signed**: the vendor used a certificate to sign the file, and Windows can verify that the file came from that vendor and was not changed afterwards. A **publisher rule** matches on that signature. You can be as wide as "everything signed by this publisher", or narrow it down to one product, one file name, or one version and above. Because the signature stays valid when the vendor releases an update, a publisher rule carries on working across versions, which makes it the best default for signed software.

A publisher rule has a limit: it trusts the signer, not the file. If you allow "any publisher", you trust every signed program, including ones an attacker signed with a cheap certificate. So allow named publishers you trust, not signed code in general.

### Path rules

A **path rule** matches the location of a file or folder, such as `%PROGRAMFILES%\*`, which means everything under the Program Files folder. It is easy to write and it works for unsigned software. Its safety depends entirely on who can write to that location. A standard user cannot put a file into Program Files, so allowing that path trusts only what administrators installed. A standard user can write to their own profile folder, so allowing `C:\Users\*` lets them run anything they can download. A path they can write to is a path they can run anything from.

### File hash rules

A **file hash rule** matches the exact file, by a fingerprint calculated from its contents. It works for unsigned software and is the strictest of the three, because any change to the file changes the hash. That is also its cost: every update to the program breaks the rule until you create a new one, and you maintain these by hand. Use hash rules for the few unsigned tools you cannot match any other way, and record who owns each one.

The order in which to prefer them follows from this. Use publisher rules first. Use path rules for locations only administrators can write to. Use hash rules for the unsigned leftovers.

### Default rules

Each AppLocker collection offers **default rules**. They allow everyone to run files in the Windows folder and the Program Files folders, and they let local administrators run anything. They exist to keep Windows working, and they are a starting point for your own rules, not a finished policy. Microsoft's documentation points out a catch: the default rule for the Windows folder is a path rule, and that folder contains a `Temp` subfolder where standard users can create files. Allowing programs to run from there may conflict with your security policy, so review the default rules, and consider adding exceptions.

### Exceptions

An **exception** carves a file out of a rule. You might allow everything signed by Microsoft, and add an exception for one tool that standard users should not run. Exceptions keep rules broad where they can be and strict where they must be, and avoid a long list of one-off rules. Be careful not to let exceptions pile up inside one rule until nobody can read it: if a rule needs more than two or three exceptions, the rule is probably too broad, and it is better to replace it with narrower ones.

### Putting the three together for Harborline

Here is how the three types combine for the accounting program and its friends. The accounting vendor signs `Ledger.exe`, so Harborline writes a publisher rule for that vendor, limited to the product name and to versions from the current one upward, which survives monthly updates. Windows and the standard applications live in the Windows and Program Files folders, which standard users cannot write to, so the default path rules cover them. The finance team also uses a small unsigned tool a colleague wrote years ago. It has no signature, and it sits in a folder on a file share, which standard users could change, so a path rule would be unsafe. Harborline writes a hash rule for that exact file, notes the owner in the exception register, and plans to replace the tool. Three types, each used where it is strongest, and nothing allowed by location alone in a place users can write to.

### In practice

In the AppLocker node, right-click a collection and choose **Create Default Rules**. Then choose **Automatically Generate Rules** to scan a reference machine or a folder of software and build rules from what is found. You can do the same from PowerShell. This example reads the executables under Contoso's folder, builds publisher rules where it can and hash rules for the rest, and merges them into the local policy of this computer (add `-Ldap` with a GPO path to target a Group Policy Object instead):

```powershell
$info = Get-ChildItem "C:\Program Files\Contoso" -Recurse -Include *.exe |
        Get-AppLockerFileInformation
$policy = New-AppLockerPolicy -FileInformation $info -RuleType Publisher, Hash -User Everyone -Optimize
Set-AppLockerPolicy -PolicyObject $policy -Merge
```

Always read the generated rules before you apply them. Then test a file against the policy before you enforce anything:

```powershell
Test-AppLockerPolicy -PolicyObject (Get-AppLockerPolicy -Effective) -Path "C:\Tools\scan.exe" -User Everyone
```

The result says whether the file would be allowed or denied for that user, and which rule decided it.

### Common mistakes

- Allowing a path that standard users can write to, such as `C:\Users\*` or `C:\ProgramData\*`.
- Writing hash rules for software that updates monthly and then being surprised when it breaks.
- Allowing "any publisher" and so trusting every signed program, including ones an attacker signed with a cheap certificate.
- Removing the default rules and breaking Windows itself.

### Key ideas

- A publisher rule matches the digital signature and survives updates. It is the best default for signed software.
- A path rule is safe only where standard users cannot write.
- A hash rule matches one exact file and must be redone after every update.
- Default rules keep Windows running and are a starting point. Review them.
- Exceptions narrow a broad rule instead of adding many small rules.

### Key terms

- **Publisher rule**: matches the digital signature.
- **Path rule**: matches a file or folder location.
- **File hash rule**: matches one exact file.
- **Default rules**: built-in allow rules that keep Windows working.

## Lesson 4: Start in audit mode

A policy that is wrong blocks real work. If Harborline switched on enforcement on Monday morning, the finance team's month-end tool, a scheduled task that runs a script, and the receptionist's label printer software might all stop, and the help desk would find out from angry phone calls. The way to avoid this is never to start with enforcement. **Audit mode** applies the policy and records what would have been blocked, without blocking anything. In this lesson you will learn how to run audit mode, how long to run it, how to read its events and how to move to enforcement in stages.

### What audit mode does

In audit mode the policy is evaluated for every program that runs. If a program matches an allow rule, it runs and nothing special is logged for it, or an allowed event is. If it would have been blocked, it still runs, and Windows writes an event saying so. The events are your evidence: a list of every program that the draft policy does not yet cover, with the file, the user and the reason.

AppLocker has three settings for each collection: **Not configured**, **Enforce rules** and **Audit only**. Be careful with the first one: Microsoft's documentation says a collection whose enforcement setting is Not configured is still enforced, so choose **Audit only** on purpose instead of leaving the setting empty. App Control for Business has an Audit mode option inside the policy itself. Both give the same result: nothing is blocked, and everything that would have been blocked is recorded.

### How long to audit

Audit for long enough to see the whole business cycle. A week is the minimum, because people use some tools only on certain days. Month-end matters: the finance team may run a specialised tool only once a month, and an audit that ends before then will not see it, and enforcement will break it. Services and scheduled tasks need attention too, because they often run unusual programs at odd hours and nobody notices them until they fail. A backup job that runs a script at 02:00 on Sunday will never appear in a daytime review, but it will fail on the first Sunday after you enforce, so look at the events recorded overnight and at weekends as well.

### Reading the events

AppLocker writes to **Event Viewer > Applications and Services Logs > Microsoft > Windows > AppLocker**. It has separate logs: **EXE and DLL**, **MSI and Script**, and **Packaged app**. In the **EXE and DLL** log the event IDs to learn are 8002, for a file that was allowed, 8003, a file that would have been blocked in audit mode, and 8004, a file that was blocked in enforce mode. The **MSI and Script** log uses 8005, 8006 and 8007 for the same three outcomes.

App Control for Business writes to **Microsoft > Windows > CodeIntegrity > Operational**. Event **3076** is the audit-mode event, meaning the file would have been blocked, and event **3077** means it was blocked in enforce mode.

Each audit event names the file, the user and the rule outcome. Many events repeat, because the same program runs on many machines, so group them by file path and publisher before you start, and you will find that a few hundred events collapse into a few dozen programs. Work through them like a to-do list: for each program, decide whether it is legitimate, and if it is, add the narrowest safe rule. When an audit run finishes with no unexplained events, the policy is ready for a trial of enforcement. Remember that an audit only proves the policy against the programs that ran during it. A tool that nobody opened during the audit window will be blocked for the first time in production, so ask department heads for a list of the specialised tools their teams use and check each one appears in the audit data or has a rule. Repeat the audit after major software changes, such as a new version of the accounting package, because a new signing certificate can turn yesterday's allowed program into today's block.

### Moving to enforcement in stages

Do not enforce everywhere at once. Pick a small **pilot group** of friendly users and devices, switch only them to enforcement, and watch for 8004 or 3077 events and for help desk calls. Move one rule collection at a time, for example Executable first, then Script, then Windows Installer. Keep a way back in: a documented way to switch a machine back to audit mode, so a wrong rule never leaves people unable to work. Tell users before the pilot starts what a block looks like and whom to call. A pilot group that knows the plan reports problems quickly, and one that is surprised reports them angrily. Send events to a central place, such as a log collector, because audit evidence scattered across hundreds of laptops is nearly useless.

### In practice

To read the AppLocker audit events for programs that would have been blocked:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8003 } -MaxEvents 50 |
    Select-Object TimeCreated, Message
```

`-FilterHashtable` asks the log for only events with ID 8003, and `-MaxEvents 50` returns the latest fifty. The message includes the file path, which is what you need to decide on a rule.

To turn the App Control policy you built in Lesson 2 into an audit policy and rebuild it:

```powershell
Set-RuleOption -FilePath C:\Policies\Base.xml -Option 3
ConvertFrom-CIPolicy -XmlFilePath C:\Policies\Base.xml -BinaryFilePath C:\Policies\Base.cip
```

`-Option 3` turns on the Audit Mode rule option. Deploy the rebuilt file to the pilot devices and watch for event 3076. When the audit log has no unexplained entries, change AppLocker's **Audit only** to **Enforce rules** for the pilot group, or deploy the enforced version of the App Control policy, and watch for 8004 and 3077 events.

### Common mistakes

- Enforcing on day one "to be secure" and finding out by help desk calls.
- Auditing for one day and missing the monthly or quarterly tools.
- Ignoring audit events from service accounts and scheduled tasks, which often run unusual programs.
- Not forwarding events to a central place, so the audit evidence stays scattered across laptops.

### Key ideas

- Audit mode applies the policy and records what would be blocked, without blocking.
- Run it for at least a week and across a month-end, so rare tools show up.
- AppLocker events 8003 and 8004 and App Control events 3076 and 3077 are the ones to read.
- Treat audit events as a to-do list of apps that need a rule.
- Enforce one collection and one pilot group at a time, with a way back.

### Key terms

- **Audit mode**: records what would be blocked without blocking.
- **Enforce mode**: blocks anything not allowed.
- **Pilot group**: a small first group used to test a policy.
- **Event 8003 / 3076**: the audit-mode "would have been blocked" events.

## Lesson 5: Handle blocked apps

Even a careful policy will block something legitimate sooner or later. A new version of a tool is signed with a different certificate, a manager buys software that nobody told IT about, or an application update drops a file somewhere unexpected. When it happens, a user is staring at an error and cannot work. What matters is how fast and how safely you respond. In this lesson you will learn what the user sees, how to find the cause, who should approve an exception, and how to keep exceptions from slowly dismantling your policy. The example is Priya asking IT why her new reporting tool will not start.

### What the user sees

When AppLocker blocks a program, the user sees a message that the program is blocked by Group Policy. For AppLocker you can set a help link with the Group Policy setting "Set a support web page link", so that users know where to go. This is worth doing, because a blocked user with nowhere to turn will find a workaround. For App Control for Business, do not assume the same option exists, and check what the user sees in your own environment.

### Find the cause, not the off switch

The wrong response is to turn the policy off for that machine or user. The right response is to find the event for the blocked file, work out why no rule matched, and add the smallest rule that is safe. The event tells you the file path, the publisher and the hash, and those three facts decide which rule type to use. A signed program from a known vendor gets a publisher rule. An unsigned in-house tool gets a hash rule, with a named owner, and updates need a new one.

### Who approves

A good exception request is short and specific: the app's name, the business reason, the publisher, where the installer came from and who needs it. Decide in advance **who approves** requests. It should be the security team or the IT manager, not whoever picks up the ticket, because the person closest to the user feels the most pressure to say yes. The approver also checks the file itself: the publisher, a scan, and whether the software is really needed. Often the answer to a request is "we already have a tool that does that", and the request ends without a new rule. Writing down the decision, whether yes or no, means the next person who asks the same question gets the same answer.

### Keeping exceptions under control

Each approved exception is a hole in the policy, so record it in an **exception register** with the date, the owner and a review date. At each review, ask whether the application is still used and whether it can be matched by a better rule. Without reviews the allow list only grows, and in a year nobody knows why a hundred rules exist. Grant exceptions to the narrowest group that needs them. If one person needs the tool, do not give the rule to `Everyone`.

### The routine path

Most blocks should never happen. If new software goes through an approval process before it is deployed, it arrives with its rule already written, tested and recorded, and the user never sees a block. A request that arrives after the software is already bought is the failure of that process, not of the policy. Build the habit that a purchase or a download request for a new program comes to IT first, with the vendor's name and the installer, so the publisher rule can be written and tested in audit mode on a pilot machine before the software reaches users. The help desk can then answer "is this allowed?" from the register instead of from guesswork.

### A way back in

A wrong rule can lock out the very people who must fix it. Keep a **break-glass** route: a local administrator account with a documented, protected password, or a way to remove or relax the policy on one machine from outside. Test that route before you need it. Practise it on a lab machine: break a policy on purpose, then recover using only the documented steps. If the steps depend on a password that nobody can find, or on a console that the broken policy also blocks, you want to discover that in a rehearsal and not during an outage. Keep the break-glass credentials in a protected place with access logged, and change them after each use.

### In practice

When a user reports a block, find the event on their device:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8004 } -MaxEvents 20 |
    Format-List TimeCreated, Message
```

Event 8004 means AppLocker blocked a file in enforce mode. The message names the file path, the publisher and the hash. Use them to choose the rule type, then add the rule in the policy, update the GPO, and run `gpupdate /force` on the device to test.

A simple exception process works like this:

1. The user submits a request with the app name, reason and a download or installer location.
2. IT checks the publisher, scans the file and confirms it is needed.
3. The approver agrees and a rule is added for the narrowest group that needs it.
4. The rule is logged in the exception register with a review date.

### Common mistakes

- Granting an exception to `Everyone` when one person needs the app.
- Letting the help desk add path rules to user-writable folders to close a ticket quickly.
- Never reviewing exceptions, so the allow list only ever grows.
- Having no way to fix a broken policy on the machine that broke it.

### Key ideas

- Fix a block by finding its event and adding the smallest safe rule, never by turning the policy off.
- The event gives the path, publisher and hash, which decide the rule type.
- Security or the IT manager approves exceptions, based on a short, specific request.
- Record every exception with an owner and a review date, and review them.
- Keep a tested break-glass route, and send new software through approval before deployment.

### Key terms

- **Exception register**: the record of every approved exception, owner and review date.
- **Break-glass access**: an emergency route to repair a machine locked out by policy.
- **Narrowest rule**: the rule that allows only what the request needs.
- **`gpupdate /force`**: refreshes Group Policy on a device immediately.
