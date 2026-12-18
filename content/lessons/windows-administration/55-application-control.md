# Module 55: Application Control

Antivirus tries to recognise bad software. **Application control** works the other way round: it decides which software is allowed to run at all, and blocks the rest. If an unapproved installer, a downloaded tool or a ransomware binary is not on the list, it does not start. This module covers the two Windows features that do this, **AppLocker** and **App Control for Business**, how rules are built, how to roll a policy out safely in audit mode, and how to deal with the apps it blocks.

## Lesson 1: AppLocker

**AppLocker** lets you write rules that allow or deny applications, scripts and installers for specific users and groups. It is managed through Group Policy or the Local Security Policy console and has been part of Windows since Windows 7 and Windows Server 2008 R2.

### Key ideas
- AppLocker groups rules into **rule collections**, one per kind of file:
  - **Executable**: `.exe` and `.com`.
  - **Windows Installer**: `.msi`, `.msp` and `.mst`.
  - **Script**: `.ps1`, `.bat`, `.cmd`, `.vbs` and `.js`.
  - **Packaged app**: Store and MSIX apps.
  - **DLL**: `.dll` and `.ocx`. This collection is off by default because checking every library load costs performance.
- Each rule is an **allow** or **deny** and applies to a user or group, such as `Everyone` or `Finance-Users`.
- Once a collection is enforced, anything **not matched by an allow rule is blocked**. A deny rule always wins over an allow rule.
- The **Application Identity** service (`AppIDSvc`) must be running on the client. Without it AppLocker does nothing, which is the most common reason a new policy seems to be ignored.
- AppLocker rules are enforced on Windows Enterprise and Education and on Windows Server. Check Microsoft's current edition table before you plan a rollout on Windows Pro.
- AppLocker is a **guardrail for standard users**, not a hard security boundary. Microsoft now recommends App Control for Business for new deployments and treats AppLocker as a feature that receives security fixes only.

### In practice
- Open the policy in Group Policy Management: **Computer Configuration > Policies > Windows Settings > Security Settings > Application Control Policies > AppLocker**. For one machine, run `secpol.msc` and go to the same node.
- Set the Application Identity service to start automatically and start it:

```powershell
sc.exe config appidsvc start= auto
Start-Service AppIDSvc
```

On some current Windows 10 and 11 builds `AppIDSvc` is a protected service, so these commands can be refused. If that happens, set the service to start automatically with the Group Policy **System Services** setting, or restart the machine and check that the service is running.

- On the AppLocker node, choose **Configure rule enforcement** and tick the collections you want to control. Start with Executable, Windows Installer and Script.
- View the policy that actually applies to a machine:

```powershell
Get-AppLockerPolicy -Effective | Select-Object -ExpandProperty RuleCollections
```

### Common mistakes
- Creating rules but never starting the Application Identity service.
- Enforcing a collection with no allow rules, which blocks everything including parts of Windows.
- Treating AppLocker as protection against an administrator. Administrators can change the policy, so it constrains standard users.
- Enabling the DLL collection on every machine on day one and not measuring the slowdown.

### Key terms
- **AppLocker**: Windows feature that allows or blocks apps, scripts and installers by rule.
- **Rule collection**: a group of rules for one file type.
- **Application Identity service**: the service AppLocker relies on to evaluate rules.
- **Deny rule**: an explicit block that overrides any allow rule.

## Lesson 2: App Control for Business

**App Control for Business** (formerly **Windows Defender Application Control**, or WDAC) is the newer application control feature, built into the Windows kernel and code integrity system. Microsoft treats it as a real security boundary and recommends it for new deployments.

### Key ideas
- App Control uses **code integrity policies** written in XML, converted to a binary file and deployed to the device. Policies apply to the whole device, not to individual users, which is the main difference from AppLocker.
- It controls drivers and the Windows kernel as well as user-mode programs, and it can block DLLs and scripts hosted by supported engines.
- Rules can be based on the **signer** (the certificate that signed the file), the **file hash**, the **file path**, or Microsoft's **Intelligent Security Graph**, which trusts software with a good reputation.
- A **managed installer** setting can mark software deployed by a trusted tool such as Configuration Manager as allowed automatically.
- Policies can be **base policies** (the main allow list) or **supplemental policies** that extend a base policy for one team or app set without editing the base.
- Microsoft ships example base policies, such as the `AllowMicrosoft`, `DefaultWindows` and `SignedAndReputable` templates (files like `DefaultWindows_Audit.xml` and `DefaultWindows_Enforced.xml`), in `C:\Windows\schemas\CodeIntegrity\ExamplePolicies`.
- Deploy with Microsoft Intune, Configuration Manager, Group Policy (single policy format) or a script, depending on your tooling.

### In practice
- Which feature to use:

| Need | Better fit |
|---|---|
| Different rules for different users on one shared PC | AppLocker |
| Strong, device-wide control including drivers | App Control for Business |
| Quick guardrail on a mixed fleet of Enterprise machines | AppLocker |
| New deployment on Windows 11 or recent Windows Server | App Control for Business |

- The two can run together. App Control sets the device-wide baseline and AppLocker adds per-user rules on top.
- Build a policy from an example template and convert it:

```powershell
Copy-Item "C:\Windows\schemas\CodeIntegrity\ExamplePolicies\AllowMicrosoft.xml" C:\Policies\Base.xml
ConvertFrom-CIPolicy -XmlFilePath C:\Policies\Base.xml -BinaryFilePath C:\Policies\Base.cip
```

### Common mistakes
- Picking App Control because it is newer without checking that the team can manage the signing and deployment it needs.
- Deploying a device-wide policy straight to enforcement with no audit period.
- Forgetting that a base policy applies to everyone on the device, including administrators.
- Editing the base policy for every exception instead of using supplemental policies.

### Key terms
- **App Control for Business**: device-wide application control, formerly WDAC.
- **Code integrity policy**: the XML policy that App Control enforces.
- **Supplemental policy**: an extension to a base policy.
- **Managed installer**: a trusted deployment tool whose installs are automatically allowed.

## Lesson 3: Rule types

Every allow rule answers one question: **how do we recognise this application?** AppLocker offers three answers, and App Control uses similar ones. Choosing the right type decides how much you maintain afterwards.

### Key ideas
- **Publisher rule**: matches the digital signature of the file. You can allow everything from one publisher, one product, one file name or one version and above. Because the signature stays valid across updates, this is the best default for signed software.
- **Path rule**: matches a folder or file location, such as `%PROGRAMFILES%\*`. Easy to write, but only safe if standard users **cannot write** to that location. A path a user can write to is a path they can run anything from.
- **File hash rule**: matches the exact file. Works for unsigned software, but every update changes the hash and breaks the rule, so you maintain it by hand.
- Use publisher rules first, path rules for locations only administrators can write to, and hash rules for the unsigned leftovers.
- **Default rules** exist for each collection. They allow everyone to run files in `%WINDIR%` and `%PROGRAMFILES%`, and let local administrators run anything. They keep Windows working and are the starting point for your own rules.
- **Exceptions** let you carve a file out of a rule, for example "allow everything from Microsoft except one tool".

### In practice
- Right-click the collection and choose **Create Default Rules**, then **Automatically Generate Rules** to scan a reference machine or a software folder and build rules from what it finds.
- Generate rules from a folder with PowerShell, review them, then apply them:

```powershell
$info = Get-ChildItem "C:\Program Files\Contoso" -Recurse -Include *.exe |
        Get-AppLockerFileInformation
$policy = New-AppLockerPolicy -FileInformation $info -RuleType Publisher, Hash -User Everyone -Optimize
Set-AppLockerPolicy -PolicyObject $policy -Merge
```

- Test a file against the policy before enforcing it:

```powershell
Test-AppLockerPolicy -PolicyObject (Get-AppLockerPolicy -Effective) -Path "C:\Tools\scan.exe" -User Everyone
```

### Common mistakes
- Allowing a path that standard users can write to, such as `C:\Users\*` or `C:\ProgramData\*`.
- Writing hash rules for software that updates monthly and then being surprised when it breaks.
- Allowing "any publisher" and so trusting every signed program, including ones an attacker signed with a cheap certificate.
- Removing the default rules and breaking Windows itself.

### Key terms
- **Publisher rule**: matches the digital signature.
- **Path rule**: matches a file or folder location.
- **File hash rule**: matches one exact file.
- **Default rules**: built-in allow rules that keep Windows working.

## Lesson 4: Start in audit mode

An application control policy that is wrong blocks real work, so you never start by enforcing it. **Audit mode** applies the policy and records what would have been blocked, without blocking anything. You fix the policy from that evidence and only then enforce.

### Key ideas
- AppLocker has three settings per collection: **Not configured**, **Enforce rules** and **Audit only**.
- App Control for Business has an **Audit mode** policy option. Files that break the policy still run and an event is logged.
- Run audit mode for long enough to cover the business cycle: at least a week, and across a month-end if finance uses special tools.
- Audit events tell you the file, the user and the rule that did or did not match. They are your list of apps that need a rule.
- Start with a small **pilot group** of friendly users and devices before the whole organisation.
- Move to enforcement in stages: one collection at a time, one group at a time, with a way back.

### In practice
- AppLocker writes to **Event Viewer > Applications and Services Logs > Microsoft > Windows > AppLocker**. The logs are named **EXE and DLL**, **MSI and Script** and **Packaged app**. Useful event IDs:
  - **8003**: would have been blocked in audit mode.
  - **8004**: blocked in enforce mode.
  - **8002**: allowed.
- App Control for Business writes to **Microsoft > Windows > CodeIntegrity > Operational**:
  - **3076**: audit-mode event, the file would have been blocked.
  - **3077**: blocked in enforce mode.
- Read the AppLocker audit events from PowerShell:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8003 } -MaxEvents 50 |
    Select-Object TimeCreated, Message
```

- Turn an App Control policy into an audit policy and rebuild it:

```powershell
Set-RuleOption -FilePath C:\Policies\Base.xml -Option 3
ConvertFrom-CIPolicy -XmlFilePath C:\Policies\Base.xml -BinaryFilePath C:\Policies\Base.cip
```

- Once the audit log has no unexplained entries, change **Audit only** to **Enforce rules** for the pilot group and watch for 8004 events.

### Common mistakes
- Enforcing on day one "to be secure" and finding out by help desk calls.
- Auditing for one day and missing the monthly or quarterly tools.
- Ignoring audit events from service accounts and scheduled tasks, which often run unusual programs.
- Not forwarding events to a central place, so the audit evidence stays scattered across laptops.

### Key terms
- **Audit mode**: records what would be blocked without blocking.
- **Enforce mode**: blocks anything not allowed.
- **Pilot group**: a small first group used to test a policy.
- **Event 8003 / 3076**: the audit-mode "would have been blocked" events.

## Lesson 5: Handle blocked apps

Even a good policy blocks something legitimate sooner or later. What matters is that the user knows what happened, the request goes to the right person, and the fix is quick, reviewed and recorded rather than a panic exception.

### Key ideas
- A blocked user sees a message such as "This program is blocked by group policy" for AppLocker. For AppLocker you can also set a custom help link with the Group Policy setting "Set a support web page link", so users know who to ask. Do not promise the same for App Control for Business.
- Never fix a block by turning the policy off. Find the event, work out why no rule matched, and add the smallest rule that is safe.
- Decide **who approves** an exception. A good request names the app, the business reason, the publisher and who needs it. Security or the IT manager approves; the help desk does not.
- Prefer a **publisher rule** for the vendor. Use a hash only for a single unsigned tool, and write down who owns it.
- Record every exception with its date, owner and a review date. Exceptions that nobody reviews become the permanent hole in the policy.
- Plan the **routine path** too: new software goes through the approval process before it is deployed, so it arrives with its rule already in place.

### In practice
- When a user reports a block, find the matching event on their device:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8004 } -MaxEvents 20 |
    Format-List TimeCreated, Message
```

- The message names the file path, the publisher and the hash. Use it to decide the rule type, then add the rule in the policy, update the GPO and run `gpupdate /force` on the device to test.
- A simple exception process:
  1. The user submits a request with the app name, reason and a download or installer location.
  2. IT checks the publisher, scans the file and confirms it is needed.
  3. The approver agrees and a rule is added for the narrowest group that needs it.
  4. The rule is logged in the exception register with a review date.
- Keep a **break-glass** path: a local administrator account, or a documented way to remove a policy from one machine, so that a wrong rule never locks out the people who must fix it.

### Common mistakes
- Granting an exception to `Everyone` when one person needs the app.
- Letting the help desk add path rules to user-writable folders to close a ticket quickly.
- Never reviewing exceptions, so the allow list only ever grows.
- Having no way to fix a broken policy on the machine that broke it.

### Key terms
- **Exception register**: the record of every approved exception, owner and review date.
- **Break-glass access**: an emergency route to repair a machine locked out by policy.
- **Narrowest rule**: the rule that allows only what the request needs.
- **`gpupdate /force`**: refreshes Group Policy on a device immediately.
