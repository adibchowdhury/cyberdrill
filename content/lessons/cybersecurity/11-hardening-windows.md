# Module 11: Hardening Windows

A fresh Windows install is built to be easy to use, not locked down. Hardening is the work of reducing what an attacker can use: fewer admin rights, fewer open doors, stronger defaults and logs that show what happened. This module explains what hardening and baselines are, how to control accounts and UAC, how security and audit policy work, how to set up BitLocker, the firewall and Defender, and how to check a machine against a baseline and record the result. Every command here is for machines you own or administer, ideally a lab VM first.

## Lesson 1: What hardening means and why baselines help

Hardening means changing a system's configuration so it has a smaller attack surface and fails more safely. Doing it by memory, one machine at a time, produces machines that differ. A baseline fixes that.

### Key ideas
- The **attack surface** is every way in: open ports, running services, installed software, enabled accounts and weak settings. Hardening removes or tightens what the job does not need.
- A **security baseline** is a documented, agreed set of settings for a type of machine, for example "finance workstation". It turns "secure" into a checklist that can be applied and tested.
- Common sources are the **CIS Benchmarks** (consensus guidance from the Center for Internet Security, with Level 1 for broadly safe settings and Level 2 for stricter, higher-impact ones) and the **Microsoft security baselines** shipped in the Microsoft Security Compliance Toolkit. DISA STIGs are used in US government systems.
- A baseline is a starting point. Test each setting on a pilot group, because a strict setting can break an application. Record exceptions with an owner and a reason.
- Hardening is a **configuration management** task: apply the same settings through Group Policy, Intune or a script, not by hand, so drift can be spotted and fixed.
- Remove what you do not need: unused roles and features, old software, shared and guest accounts, and services that start automatically but serve no purpose.

### In practice
- Start from the role: what does a finance workstation need to do? Everything else is a candidate to turn off.
- Keep a hardening record with one row per setting: name, baseline value, current value, reason.

```text
Setting                     Baseline   Current   Reason
Local admins                1 named    4         Limit privilege
Disk encryption (C:)        On         Off       Protect lost laptops
Windows Firewall (Public)   On         On        Block inbound by default
```

### Common mistakes
- Applying a baseline to production without a pilot and breaking a line-of-business application.
- Hardening once and never rechecking, so settings drift back.
- Changing settings with no record of why, so nobody can defend or reverse them later.

### Key terms
- **Hardening**: reducing attack surface through configuration.
- **Baseline**: an agreed, testable set of settings for a machine type.
- **CIS Benchmark**: a published, consensus hardening guide with levels.
- **Drift**: a machine moving away from its baseline over time.

## Lesson 2: Windows accounts, UAC and local admin control

Most Windows compromises become serious once the attacker has administrator rights. Controlling who is an administrator is among the highest-value hardening steps.

### Key ideas
- **Least privilege**: people do daily work as standard users and use an admin account only for admin tasks. Separate admin accounts are better than adding a person's daily account to Administrators.
- The built-in **Administrator** account is disabled by default on Windows client editions. Leave it disabled unless you have a reason, and never share one local admin password across machines.
- **Windows LAPS** (Local Administrator Password Solution) is built into current Windows versions. It sets a unique, regularly changed password for the local admin account on each machine and stores it in Active Directory or Microsoft Entra ID. This stops one stolen password working everywhere.
- **User Account Control (UAC)** makes administrators run with a standard token until they approve an elevation prompt. This limits what a program can do silently. Keep it on, and prefer the setting that prompts on the secure desktop.
- The **Guest** account should stay disabled. Remove old accounts for people who have left.
- Audit membership of the local **Administrators** group regularly. Unexpected members are a finding.

### In practice
List and tidy local administrators in an elevated PowerShell window:

```powershell
Get-LocalGroupMember -Group "Administrators"
Remove-LocalGroupMember -Group "Administrators" -Member "CONTOSO\jsmith"
Get-LocalUser | Select-Object Name, Enabled, LastLogon
Disable-LocalUser -Name "Guest"
```

The older `net localgroup Administrators` shows the same group from cmd. Before removing anyone, check the ticket or owner: an account may be used by a service or a support tool.

### Common mistakes
- Making a person's everyday account an administrator "to save time".
- Reusing the same local admin password on every machine.
- Turning UAC down because the prompts are annoying, instead of fixing the software that needs it.
- Removing an account without checking what depends on it.

### Key terms
- **Least privilege**: giving only the rights a task needs.
- **UAC**: the prompt that separates standard and elevated use.
- **LAPS**: automatic, unique local admin passwords per machine.
- **Elevation**: temporarily running with administrator rights.

## Lesson 3: Security policy, audit policy and Group Policy for security

Settings are applied at scale with policy, and **audit policy** decides what gets written to the Security event log. Without it, an investigation has nothing to read.

### Key ideas
- **Local Security Policy** (`secpol.msc`) holds account policies (password and lockout rules), local policies (audit, user rights, security options) and the firewall. **Group Policy** pushes the same settings to many domain-joined machines from a GPO.
- **Password policy** guidance in NIST SP 800-63B favours length over complexity rules: a long minimum length, checking passwords against lists of known-breached ones, and no forced periodic changes unless there is evidence of compromise. Multi-factor authentication matters more than any password rule.
- **Account lockout** slows online guessing: a threshold of failed attempts, a lockout duration and a reset window. Set it so an attacker is slowed without letting anyone lock out every user.
- **Advanced audit policy** has subcategories such as Logon, Account Lockout, Process Creation and Security Group Management. Turn on success and failure for the ones your baseline names.
- **Process creation** events (Event ID 4688) are far more useful when command-line logging is also enabled. Logon events are 4624 (success) and 4625 (failure).
- **Security options** include disabling old protocols such as SMBv1 and restricting anonymous access.
- Choose log sizes so the Security log does not overwrite itself in hours, and forward important events to a central place (module 30 onward covers logging).

### In practice
Check and set audit policy from an elevated prompt, and check what a GPO applied:

```powershell
auditpol /get /category:*
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
net accounts
gpupdate /force
gpresult /r
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
```

Export the local security settings to a file you can compare later: `secedit /export /cfg C:\Temp\before.inf`. Record the value before and after each change.

### Common mistakes
- Setting complex rotation rules that push users toward predictable passwords.
- Enabling auditing everywhere with tiny logs, so the evidence is overwritten.
- Editing local policy on a domain machine, where a GPO silently overwrites it at the next refresh.
- Setting an account lockout threshold so low that an attacker can lock out any user on purpose.

### Key terms
- **GPO**: a set of policy settings applied to computers or users.
- **Audit policy**: which events are written to the Security log.
- **Account lockout**: temporary block after repeated failed logons.
- **Event ID 4625**: a failed logon.

## Lesson 4: BitLocker, Windows Firewall and Defender settings

Three built-in controls cover three risks: a lost device, unwanted network traffic and malware.

### Key ideas
- **BitLocker** encrypts a whole volume so a stolen or lost disk cannot be read. With a **TPM**, the key is released only when the boot files are unchanged. Add a PIN for higher assurance.
- Always save the **recovery key**, to Active Directory, Microsoft Entra ID or a safe location, before relying on BitLocker. Without it a hardware change can lock the owner out. Windows 11 uses XTS-AES 128 by default; XTS-AES 256 is a policy choice.
- **Windows Defender Firewall** has Domain, Private and Public profiles. Keep all three on, block inbound connections by default, and allow only named programs or ports. Public should be the strictest.
- **Microsoft Defender Antivirus** provides real-time protection, cloud-delivered protection and **tamper protection**, which stops malware or a user turning those off. Keep it on and updated. Attack surface reduction rules can block risky behaviour such as Office apps starting child processes; test in audit mode first.
- If a third-party endpoint product is the main protection, Defender steps back to passive mode, but the settings should still be known and recorded.

### In practice
Check state first, then change it:

```powershell
manage-bde -status C:
Get-BitLockerVolume
Enable-BitLocker -MountPoint "C:" -RecoveryPasswordProtector
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True
Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected
```

`Enable-BitLocker` on a system volume needs a TPM or a configured policy and may require a restart; confirm the recovery password is stored before you finish. Test on a lab VM first.

### Common mistakes
- Turning on BitLocker without backing up the recovery key.
- Disabling the firewall to "fix" a connection problem instead of adding a specific allow rule.
- Adding broad Defender exclusions (whole folders or drives), which attackers then use.
- Assuming disk encryption protects a machine that is switched on and unlocked. It protects data at rest only.

### Key terms
- **BitLocker**: Windows full-volume encryption.
- **TPM**: a chip that stores keys and checks boot integrity.
- **Recovery key**: the backup way to unlock an encrypted volume.
- **Tamper protection**: stops security settings being turned off.

## Lesson 5: Checking a machine against a baseline

Hardening is only done when it has been checked and written down.

### Key ideas
- **Compare, do not trust.** Read the current value of each baseline setting from the machine, not from the policy you think you applied.
- Tools: `auditpol`, `secedit`, `gpresult`, `Get-*` cmdlets, the Microsoft **Policy Analyzer** (compares baselines and local settings) and **LGPO.exe** (applies and exports local policy), both in the Security Compliance Toolkit. Scanners such as CIS-CAT report a score against a benchmark.
- Treat each deviation as one of three things: fix it, accept it as a documented exception with an owner, or note that the baseline is wrong for this role and ask for a change.
- **Evidence** is a command output or screenshot with a date. A report that says "compliant" without evidence will not satisfy an auditor.
- Re-run the check after patching and after major changes, since updates and software installs can alter settings.

### In practice
Write the finding in a form someone else can act on:

```text
Setting:    BitLocker on C:
Baseline:   On, TPM + recovery key saved
Found:      Off
Action:     Enabled 15 Dec, recovery key saved to Entra ID
Evidence:   manage-bde -status output attached
```

Finish with a short summary: how many settings checked, how many passed, what was fixed, which exceptions are open and who owns them.

### Common mistakes
- Marking a setting as passed because the policy was linked, without reading the real value.
- Fixing everything silently and keeping no before-and-after evidence.
- Treating a benchmark score as the goal instead of the risk each setting reduces.

### Key terms
- **Compliance check**: comparing actual settings with a baseline.
- **Exception**: an accepted, documented deviation.
- **Evidence**: dated proof of a setting's state.
- **Deviation**: a setting that differs from the baseline.
