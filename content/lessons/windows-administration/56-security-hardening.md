# Module 56: Security Hardening

Module 55 controlled which programs may run. **Hardening** goes further: it reduces a system's attack surface by turning off what is not needed and tightening what is left. A default Windows install favors compatibility, so it keeps some old, weak settings. Nobody should invent a hardening list from memory. Respected organizations publish **baselines**, which are tested lists of recommended settings. This module covers what a baseline is, the three you will meet most often (CIS Benchmarks, DISA STIGs and Microsoft Security Baselines) and how to apply a baseline without breaking the server.

## Lesson 1: Security baselines

A **security baseline** is a documented set of configuration settings, each with a recommended value, that a system should meet. Instead of arguing about every setting, you adopt a baseline, apply it, measure against it and record the exceptions.

### Key ideas
- Hardening means fewer open doors: disable unused services and old protocols, require stronger authentication, log what matters and limit who can do what.
- A baseline gives you a **standard** (what "secure enough" means here), a way to **measure** (a server either meets a setting or does not) and a **record** for auditors.
- The baseline sources differ in who writes them and why. CIS is a community nonprofit and is widely used by businesses. DISA writes for the US Department of Defense. Microsoft writes baselines for its own products.
- No baseline fits every server. A baseline for a file server differs from one for a domain controller, and some settings break applications. Expect to document **exceptions**: a setting you chose not to apply, with the reason and who approved it.
- Hardening is not a one-time job. **Configuration drift** is when a server slowly stops matching its baseline after changes. Re-measure on a schedule.

### In practice
- Start by reading the current state before changing anything. Two quick checks of settings that most baselines cover:

```powershell
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, EnableSMB2Protocol, RequireSecuritySignature
auditpol /get /category:*
```

- Keep a simple record for each server: baseline name and version, date applied, and a list of exceptions with reasons.

### Common mistakes
- Applying a whole baseline to a production server with no testing.
- Treating the baseline as the goal. The goal is a secure system that still does its job.
- Having exceptions but no record of them. An undocumented exception looks the same as a mistake in an audit.
- Using an old baseline for a newer Windows Server version. Settings and defaults change between versions.

### Key terms
- **Hardening**: reducing attack surface by removing or tightening configuration.
- **Baseline**: a recommended set of settings and values.
- **Exception**: a documented decision not to apply a baseline setting.
- **Configuration drift**: gradual change away from the approved configuration.

## Lesson 2: CIS Benchmarks

The **Center for Internet Security (CIS)** publishes **CIS Benchmarks**: detailed, consensus-built hardening guides for hundreds of products, including each supported version of Windows Server. The Benchmark PDFs can be downloaded for free after registering on the CIS website.

### Key ideas
- A Benchmark lists numbered recommendations. Each one has a description, the reason it matters, the exact setting and value, and how to audit and remediate it (often with the Group Policy path and the registry key).
- Windows Server Benchmarks have separate profiles for a **Domain Controller** and a **Member Server**. Pick the one that matches the role.
- **Level 1** settings are meant to be practical, with little effect on how the server works. **Level 2** adds stricter settings for higher-security needs, and some can break functionality. Most organizations start at Level 1.
- Recommendations are marked **Scored** or **Not Scored** in older Benchmark versions, and as **Automated** or **Manual** in newer ones. Automated ones can be checked by a tool. Manual ones need a person to judge.
- CIS also offers assessment tools (such as CIS-CAT) and ready-made hardened images and configuration packages. Some of these require a paid CIS SecureSuite membership, so check what your organization has before planning around them.

### In practice
- A typical recommendation is a setting under **Computer Configuration > Windows Settings > Security Settings > Local Policies > Security Options**, such as **Network security: LAN Manager authentication level**, set to send NTLMv2 responses only and refuse LM and NTLM.
- Check one setting by hand to see how an audit works. The registry value behind that policy is `LmCompatibilityLevel`, and 5 means "send NTLMv2 response only, refuse LM and NTLM":

```powershell
Get-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Lsa" -Name LmCompatibilityLevel
```

If the value is missing, the Windows default applies, so read the Benchmark's audit steps rather than assuming it is wrong.

### Common mistakes
- Using a Member Server profile on a domain controller, or the reverse.
- Starting at Level 2 and breaking applications that nobody tested.
- Reading a registry value, finding it missing and assuming the setting is off. Some settings have a default that is not stored in the registry.
- Copying settings one by one by hand instead of using Group Policy, so servers differ.

### Key terms
- **CIS Benchmark**: a consensus hardening guide for one product version.
- **Level 1 / Level 2**: the practical profile and the stricter profile.
- **Profile**: the set of recommendations for a role, such as Member Server.
- **Audit and remediation**: the steps to check a setting and to fix it.

## Lesson 3: DISA STIGs

The **Defense Information Systems Agency (DISA)** publishes **Security Technical Implementation Guides (STIGs)**: configuration standards for systems used by the US Department of Defense. They are public, and many government contractors and other regulated organizations follow them. You may be asked to meet a STIG even if you never work in government.

### Key ideas
- A STIG is a list of **rules**. Each has an ID, a title, a **check** (how to find out if the system complies) and a **fix** (how to make it comply).
- Every rule has a severity category. **CAT I** is the most serious (could directly lead to a compromise), **CAT II** is medium and **CAT III** is lowest. Fix CAT I findings first.
- STIGs exist for a specific product version, such as Windows Server 2022. Use the STIG that matches your server and check that it is the current release, because DISA updates them regularly.
- A STIG covers the operating system and also separate products, such as IIS and Microsoft Defender Antivirus, each with its own guide.
- Results are tracked in a **checklist** file opened with the DISA **STIG Viewer**. Each rule is marked Open (not compliant), Not a Finding, Not Applicable or Not Reviewed. Some rules can be checked automatically with **SCAP** content, while others need manual review.
- DISA also publishes a package of Group Policy backups for the Windows STIGs, so you can import most of the policy settings instead of typing them.

### In practice
- Work in this order: find the right STIG, import the policy package into a test GPO, scan or review the server, then fix or document each Open item.
- A STIG rule often checks one registry value or policy. For example, a check might confirm that SMBv1 is not installed:

```powershell
Get-WindowsFeature -Name FS-SMB1
```

On Windows Server, `Installed` should be `False`. Remove the feature with `Uninstall-WindowsFeature -Name FS-SMB1` (a restart is needed).

### Common mistakes
- Following a STIG for a different Windows Server version.
- Marking a rule "Not a Finding" without testing it.
- Treating Not Applicable as a shortcut. It must be true for this system.
- Applying the full DISA policy package to a non-government server without reading what it changes. Some settings are strict.

### Key terms
- **STIG**: a DISA configuration standard for a product.
- **CAT I / II / III**: severity categories for STIG rules.
- **SCAP**: a standard for automated configuration checks.
- **Checklist**: the file that records each rule's status.

## Lesson 4: Microsoft Security Baselines

Microsoft publishes **security baselines** for Windows, Windows Server, Microsoft 365 apps and Microsoft Edge. They are written by the product teams, based on feedback from security experts and customers, and are free to download in the **Security Compliance Toolkit (SCT)**.

### Key ideas
- A baseline download contains documentation, an Excel workbook of every setting and its value, and **GPO backups** that you can import into Group Policy.
- Windows Server baselines have separate GPOs for **Domain Controller**, **Member Server** and **Domain Security** settings. The Domain Security settings (such as account lockout and password policy) are applied at the domain level.
- The SCT includes tools that help you use the baselines:
  - **Policy Analyzer** compares sets of GPOs, or a GPO against a computer's current local policy and registry, and shows differences.
  - **LGPO.exe** (Local Group Policy Object utility) applies or exports policy on a computer, including one that is not joined to a domain.
  - **GPO to Policy Rules** converts GPOs for use with other tools.
- Microsoft baselines are a starting point and are not always identical to CIS or STIG. Where they disagree, decide by your requirements: a contract may require the STIG, a customer may ask for CIS.
- Microsoft also provides baselines as security baseline profiles in Intune for managed devices (module 74).

### In practice
- Download the toolkit, then use Policy Analyzer to see how far the server is from the baseline before you change anything.
- Import a baseline GPO backup into Group Policy Management (do this in a test OU first). The `GroupPolicy` module can do it from PowerShell:

```powershell
Import-GPO -BackUpId "<backup-id>" -Path "C:\Baselines\GPOs" -TargetName "Baseline - Member Server" -CreateIfNeeded
```

- Apply a policy file to one stand-alone server with LGPO.exe:

```cmd
LGPO.exe /g "C:\Baselines\GPOs\{backup-guid}"
```

### Common mistakes
- Linking the baseline GPO to the whole domain on day one.
- Applying the Domain Controller GPO to member servers, or the reverse.
- Not checking whether another GPO already sets the same value. The winning setting follows Group Policy precedence (module 28).
- Forgetting that local policy applied with LGPO.exe can be overwritten by a domain GPO.

### Key terms
- **Security Compliance Toolkit**: Microsoft's download of baselines and tools.
- **Policy Analyzer**: the tool that compares policy sets.
- **LGPO.exe**: the tool for applying local policy from a GPO backup.
- **GPO backup**: an exported copy of a Group Policy Object.

## Lesson 5: Apply and test hardening

Applying a baseline is a change to a production server, so treat it as one: plan it, test it, apply it in stages, measure the result and keep the way back.

### Key ideas
- Follow a repeatable order: **inventory** the server's role and applications, **choose** the baseline, **test** in a lab or test OU, **apply** to a small pilot, **measure**, then **roll out** wider.
- Take a backup first: a system state or VM snapshot and `Backup-GPO` for the GPOs. A hardening change that breaks sign-in needs a quick way back.
- Common legacy items to remove or refuse: **SMBv1**, **NTLMv1** and LM authentication (see `LmCompatibilityLevel`), and anonymous enumeration of accounts and shares.
- **Audit policy** matters as much as blocking. Baselines turn on **advanced audit policy** subcategories (logon, account management, policy change). If the legacy audit settings are also in force, set **Audit: Force audit policy subcategory settings** so the advanced settings win.
- Measure before and after. A compliance score (settings met out of settings checked) shows progress, and the list of exceptions shows risk you accepted.

### In practice
- Disable SMBv1 and confirm:

```powershell
Set-SmbServerConfiguration -EnableSMB1Protocol $false -Confirm:$false
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
```

- Enable and check an audit subcategory:

```cmd
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
auditpol /get /subcategory:"Logon"
```

- Confirm which policies actually reached the server, and from which GPO:

```powershell
gpupdate /force
gpresult /r /scope computer
```

- After applying, test the real jobs: users can reach shares, backups run, the application starts, administrators can still connect remotely. For each failure, find the setting, decide whether to fix the application or take an exception, and write it down.

### Common mistakes
- Testing only that the server boots. Test what the server is for.
- Changing many settings at once, so you cannot tell which one broke something.
- Disabling a protocol without first checking who still uses it. Enable SMB auditing or review logs before you turn SMBv1 off for a server that old devices reach.
- Ending with a score but no exception list, or an exception list with no reasons and no approver.

### Key terms
- **Pilot**: applying a change to a small group first.
- **Compliance score**: the share of checked settings that meet the baseline.
- **Advanced audit policy**: the detailed audit subcategories set with `auditpol`.
- **Rollback**: returning to the state before a change.

## Lesson 6: Rolling out a baseline safely

Lesson 5 applied hardening to one server and tested it. A real organization has hundreds of servers, each with its own role. A baseline that is correct for a file server can break a domain controller, a web server or an application server running old software. This lesson covers the rollout: how to scope it, stage it, watch it and undo it.

### Key ideas
- **Roles differ.** Keep a separate baseline per server role (for example member server, domain controller, and so on) and a small, documented set of **role-specific overrides**. Do not apply one GPO to every server.
- **Link to the right place.** Put servers in organizational units (OUs) by role and link each baseline GPO to its OU. Use security filtering or WMI filters only when OUs cannot express the scope, because filters are harder to troubleshoot.
- **Rings.** Roll out in stages: a lab or test OU, then a small pilot ring of low-risk production servers, then wider rings, with a wait between each (a week or a full business cycle is common) so monthly and overnight jobs have run at least once.
- **Audit before enforce.** Many settings can first be observed. Examples: enable SMB auditing before turning SMBv1 off, and use the NTLM audit and restrict policies to see who still uses NTLM before you block it. The logs show you what would break.
- **Backups and rollback.** Before a change, back up the GPO and note how to undo each setting. A GPO setting set to "Not Configured" does not always revert the registry value that was applied, since some settings are only removed when the policy is unlinked or explicitly set to the opposite value, so test the rollback in the lab, not on the day you need it.
- **Exceptions are managed.** Each exception has an owner, a reason, a risk note and a review date. Where possible, put the exception in an override GPO linked only to the affected servers, instead of weakening the baseline for everyone.
- **Measure drift.** Settings can be changed back by an administrator or an installer. Re-run your compliance check on a schedule and report the score and the exceptions.

### In practice
Back up a GPO before you change it, and check what is linked where:

```powershell
Backup-GPO -Name "Baseline - Member Server" -Path C:\GPOBackups
Get-GPInheritance -Target "OU=Servers,DC=contoso,DC=com"
```

Create the pilot ring as its own OU, link the GPO there first, then check what actually applied on a pilot server:

```powershell
New-GPLink -Name "Baseline - Member Server" -Target "OU=Pilot,OU=Servers,DC=contoso,DC=com"
gpresult /r /scope computer
Get-GPResultantSetOfPolicy -Computer FS01 -ReportType Html -Path C:\Reports\FS01.html
```

Rollback means unlinking the GPO (or restoring a previous backup) and then refreshing policy. Confirm the registry values you expect to revert:

```powershell
Remove-GPLink -Name "Baseline - Member Server" -Target "OU=Pilot,OU=Servers,DC=contoso,DC=com"
gpupdate /force
```

After each ring, check the event logs and the helpdesk queue for new failures before you start the next ring. Write down the date, the ring, the result and who approved moving on.

### Common mistakes
- Linking a new baseline to the whole domain or a large OU on day one.
- Applying a workstation or member-server baseline to a domain controller.
- Waiting only a day between rings, so the weekly or monthly job that breaks has not yet run.
- Having no tested way back, or assuming that unlinking a GPO reverts every setting.
- Making an exception by editing the shared baseline, which silently weakens it for every server.
- Treating the rollout as finished at the first good score and never checking for drift.

### Key terms
- **Ring**: one stage of a staged rollout, such as pilot or broad.
- **Role-specific override**: a small GPO that changes a baseline setting for one kind of server.
- **Drift**: the gradual difference between the intended configuration and the real one.
- **GPO backup**: a saved copy of a GPO's settings that can be restored.
- **Exception register**: the list of approved deviations, each with an owner, reason and review date.
