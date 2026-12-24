# Module 56: Security Hardening

Module 55 controlled which programs may run. **Hardening** goes further: it reduces a system's attack surface by turning off what is not needed and tightening what is left. A default Windows install favors compatibility, so it keeps some old, weak settings. Nobody should invent a hardening list from memory. Respected organizations publish **baselines**, which are tested lists of recommended settings. This module covers what a baseline is, the three you will meet most often (CIS Benchmarks, DISA STIGs and Microsoft Security Baselines) and how to apply a baseline without breaking the server.

## Lesson 1: Security baselines

Picture a new file server called FS01. It is installed, joined to the domain and sharing files, and everyone is pleased. Is it secure? Nobody can say, because "secure" has not been defined. One administrator would turn off the old file-sharing protocol SMBv1, another would never think of it. One would turn on logging of failed sign-ins, another would leave it off. A **security baseline** removes that guesswork. It is a documented list of configuration settings, each with a recommended value, that a system should meet. By the end of this lesson you should be able to explain what hardening and a baseline are, why you adopt one instead of writing your own, and what it takes to keep a server at the baseline over time.

### What hardening means

A computer has many ways in: network services that listen for connections, old protocols kept for compatibility, accounts with more rights than they need, and settings that are off when they should be on. Together they are the **attack surface**. **Hardening** is the work of shrinking it. You switch off services and protocols nobody uses, require stronger authentication, make sure the system records the events that matter, and limit what each account can do.

Windows ships with defaults that favour working everywhere. That is sensible for a product used by millions of different organisations, but it means a fresh server keeps some settings that a security-conscious organisation would change. Hardening is how you change them on purpose instead of by accident.

### Why use a published baseline

You could decide setting by setting. Hundreds of settings, though, each with side effects, are more than one person can weigh from memory, and every administrator would end up with a different answer. A baseline gives you three things. It defines a **standard**: what "secure enough" means in your organisation. It gives you a way to **measure**, because a server either meets a given setting or it does not, which turns an opinion into a score. And it creates a **record** that an auditor can read to see what you decided and when.

The sources differ in who writes them and why. The **Center for Internet Security (CIS)** is a community nonprofit whose consensus guides are widely used by businesses. The **Defense Information Systems Agency (DISA)** writes for the US Department of Defense, and many government contractors follow its guides. **Microsoft** publishes baselines for its own products. The next three lessons take them in turn.

### A small example of the whole idea

Take one setting to see how the pieces fit. SMBv1 is an old version of the file-sharing protocol with known weaknesses, and every baseline in this module tells you to turn it off. Without a baseline, whether FS01 has it on depends on who built the server and when. With a baseline, the answer is in writing: the setting is required, you can check it in one line, and a server that still has it on is a finding with an owner and a date to fix it. If an old scanner needs SMBv1, the baseline does not break; you record an exception for that one server, name who accepted the risk, and review it again later. Everything else in hardening is the same loop applied to many more settings.

### Baselines are not one size

A baseline for a file server differs from one for a domain controller, because the two do different jobs and need different things open. Some settings also break applications: an old accounting program that needs a legacy protocol will stop working the day you disable that protocol. So every real hardening project produces **exceptions**: settings you decided not to apply, each written down with the reason and the name of the person who approved it. An undocumented exception looks exactly like a mistake when an auditor finds it.

Choosing a baseline for the right version matters too. Settings and defaults change between versions of Windows Server, so a baseline written for an older server may name settings that no longer exist, or miss new ones.

### Hardening is never finished

Imagine FS01 meets its baseline on the day it is built. Over the next year someone installs software that re-enables a service, another administrator changes a setting to fix a problem and forgets to change it back, and a new update adds a feature with its own defaults. The server slowly stops matching the baseline. This is **configuration drift**, and it is why hardening needs to be measured again on a schedule, not once. The reading you take today is only a photograph of today.

### In practice

Read the current state before changing anything. Two quick checks of settings that most baselines cover show whether the old SMBv1 protocol is on, whether SMB signing is required, and what the audit policy records:

```powershell
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, EnableSMB2Protocol, RequireSecuritySignature
auditpol /get /category:*
```

`EnableSMB1Protocol : True` on a server nobody has reviewed is exactly the kind of finding a baseline exists to catch. Windows Server 2019 through 2025 do not install SMBv1 by default, so a server of those versions that still has it was either set up that way on purpose or upgraded from an older build. Keep a simple record for each server: the baseline name and version, the date applied, and a list of exceptions with reasons.

### Common mistakes

- Applying a whole baseline to a production server with no testing.
- Treating the baseline as the goal. The goal is a secure system that still does its job.
- Having exceptions but no record of them. An undocumented exception looks the same as a mistake in an audit.
- Using an old baseline for a newer Windows Server version. Settings and defaults change between versions.

### Key ideas

- Hardening shrinks the attack surface by removing what is not needed and tightening what remains.
- A baseline gives a standard, a way to measure and a record for auditors.
- CIS, DISA and Microsoft write baselines for different audiences and are not identical.
- Roles differ, so expect exceptions, and write each one down with a reason and an approver.
- Drift means servers move away from the baseline, so measure on a schedule.

### Key terms

- **Hardening**: reducing attack surface by removing or tightening configuration.
- **Baseline**: a recommended set of settings and values.
- **Exception**: a documented decision not to apply a baseline setting.
- **Configuration drift**: gradual change away from the approved configuration.

## Lesson 2: CIS Benchmarks

Suppose a customer asks your company to show that its servers meet "an industry standard". Pointing at a document you wrote yourself is weak. Pointing at a guide that hundreds of security practitioners agreed on is much stronger, and that is what a CIS Benchmark is. The **Center for Internet Security (CIS)** publishes **CIS Benchmarks**: detailed, consensus-built hardening guides for many products, including each supported version of Windows Server. The Benchmark PDFs can be downloaded free of charge after registering on the CIS website. This lesson shows how a Benchmark is organised, how its profiles and levels work, and how to check one recommendation by hand, so you can read a Benchmark without being lost in it.

### How a Benchmark is organised

A Benchmark is a long numbered list of recommendations, grouped by area, for example account policies, local policies, event log, services and Windows Firewall. Each recommendation follows the same pattern, which is what makes the document usable. It has a description of the setting, a rationale that explains why it matters, the exact value to configure, instructions to **audit** it (check what the server has now) and instructions to **remediate** it (change it). The audit and remediation steps usually give the Group Policy path and the registry key behind the setting, so you can verify one by hand or with a tool.

Because the reasons are written down, a Benchmark teaches as well as instructs. When someone challenges a setting, the rationale tells you what it protects against.

### Profiles and levels

The Windows Server Benchmarks have separate profiles for a **Domain Controller** and a **Member Server**, because the two have different jobs. A domain controller must accept the logons that a member server should not accept, for instance. Always pick the profile that matches the role of the server in front of you, and never the other.

Inside a profile, recommendations are split into **Level 1** and **Level 2**. Level 1 settings are meant to be practical, with little effect on how the server works, and most organisations begin there. Level 2 adds stricter settings for environments with higher security needs. Some Level 2 settings can break functionality, so you apply them with testing and only where the risk justifies the cost. Starting with Level 2 on a production server with no test is a recipe for an outage.

### Automated and manual recommendations

Not every recommendation can be checked by software. Older Benchmark versions mark each as **Scored** or **Not Scored**, and newer ones as **Automated** or **Manual**. An automated recommendation has a definite correct value that a tool can read, such as a registry value. A manual one needs a person to judge, for example whether a list of accounts is appropriate. When you count compliance, make sure you know which of your numbers came from a tool and which came from a person.

CIS also offers an assessment tool (CIS-CAT) and ready-made hardened images and configuration packages. Some of these need a paid CIS SecureSuite membership, so check what your organisation already has before planning a project around them.

### Checking one recommendation by hand

Work through one example to see how an audit works. A typical recommendation sits under **Computer Configuration > Windows Settings > Security Settings > Local Policies > Security Options**, and is **Network security: LAN Manager authentication level**. The recommended value is to send NTLMv2 responses only and refuse the older LM and NTLM. NTLM is the challenge-response sign-in protocol covered in module 50, and the old versions are weak. Behind the policy is a registry value called `LmCompatibilityLevel`, and the value 5 means "send NTLMv2 response only, refuse LM and NTLM". The point of reading the registry yourself is that you now understand what the tool is doing when it reports "pass" or "fail".

A missing registry value is not the same as a wrong one. Some settings have a Windows default that is never written to the registry, so read the Benchmark's own audit steps before deciding the server fails.

### Using a Benchmark in a real project

A realistic project starts with scope. You decide which servers the Benchmark covers, pick the Member Server profile at Level 1, and read the recommendations that your tooling cannot check automatically. You then compare the server with the recommendations, apply them through a test Group Policy Object and record every one you decided not to apply. At the end you can say, truthfully, "FS01 meets the CIS Level 1 Member Server profile with three documented exceptions", which is a far more useful statement than "it is hardened". Keep the Benchmark version in the record too, since CIS releases a new version when Microsoft changes the operating system.

### In practice

Check the setting directly:

```powershell
Get-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Lsa" -Name LmCompatibilityLevel
```

If the value is 5, the server meets that recommendation. If it is missing, the Windows default applies, so follow the Benchmark's audit steps rather than assuming a failure. In production, apply Benchmark settings with Group Policy so every server gets the same result, and record any recommendation you decide not to apply.

### Common mistakes

- Using a Member Server profile on a domain controller, or the reverse.
- Starting at Level 2 and breaking applications that nobody tested.
- Reading a registry value, finding it missing and assuming the setting is off. Some settings have a default that is not stored in the registry.
- Copying settings one by one by hand instead of using Group Policy, so servers differ.

### Key ideas

- A CIS Benchmark is a consensus guide with numbered recommendations, each with a rationale, a value, an audit step and a remediation step.
- Pick the profile for the role: Domain Controller or Member Server.
- Level 1 is practical and the usual start, and Level 2 is stricter and can break things.
- Automated recommendations are checked by tools and manual ones by people.
- Verify one setting by hand to understand what tools report.

### Key terms

- **CIS Benchmark**: a consensus hardening guide for one product version.
- **Level 1 / Level 2**: the practical profile and the stricter profile.
- **Profile**: the set of recommendations for a role, such as Member Server.
- **Audit and remediation**: the steps to check a setting and to fix it.

## Lesson 3: DISA STIGs

Some organisations do not get to choose their hardening standard. A company that supplies software to the US Department of Defense, for example, may find a contract clause that says its servers must comply with the relevant **Security Technical Implementation Guide**. The **Defense Information Systems Agency (DISA)** publishes these STIGs as configuration standards for systems the Department uses. They are public, and many government contractors and other regulated organisations follow them, so you may be asked to meet one even if you never work in government. This lesson explains how a STIG is built, how severity works, how compliance is tracked and a sensible order of work. You should be able to open a STIG and know what to do with it.

### What a STIG contains

A STIG is a list of **rules**. Each rule has an ID, a title, a **check** that tells you how to find out whether the system complies, and a **fix** that tells you how to make it comply. A check is written as steps a person can follow, for example "open this policy and confirm the value is X, or read this registry key", and a fix names the setting and the value. Because the steps are specific, two different administrators reach the same verdict.

A STIG covers a specific product version, such as Windows Server 2022, and separate products have their own guides: IIS, SQL Server, Microsoft Defender Antivirus and others. Use the one that matches your server and check that it is the current release, because DISA updates them regularly and an old copy can contain rules that have since been changed.

### Severity categories

Every rule carries a category that says how serious a failure is. **CAT I** is the most serious: a failure could directly lead to a compromise of the system. **CAT II** is medium, and **CAT III** is the lowest. This gives you an order of work. If you have two hundred open findings and one week, you fix the CAT I findings first, because they are the ones an attacker could use most easily, and you plan the CAT II and CAT III findings behind them.

### How compliance is tracked

Results are recorded in a **checklist** file, which you open with the DISA **STIG Viewer**. Each rule gets a status. **Open** means the system does not comply. **Not a Finding** means it does. **Not Applicable** means the rule does not apply to this system, and **Not Reviewed** means nobody has looked yet. Automated checks use **SCAP** (Security Content Automation Protocol), a standard that lets a scanner test many settings at once. Not every rule can be tested that way, so some need a person to follow the check steps.

These statuses are claims, and an assessor may ask you to prove each one. Marking a rule "Not a Finding" without testing it, or "Not Applicable" because the work looks inconvenient, is the quickest way to lose an assessor's trust. If a rule is Not Applicable, it must be true for this system, and you write down why.

### Using the Group Policy package

Typing hundreds of settings is slow and error-prone. DISA also publishes a package of Group Policy backups for the Windows STIGs, so you can import most of the policy settings instead of entering them. Importing is only the start: some rules cannot be set by policy, and the package has settings that are strict, so you read what it changes before linking it anywhere. Strict means a few settings can break a server that is outside government use, such as one needing a legacy sign-in method.

### A sensible order of work

Work in the same order each time. Find the right STIG for the server's role and version. Import the policy package into a **test** GPO. Scan or review the server against the rules. Then, for each Open item, either fix it or document the reason you cannot, starting with CAT I. Finally, save the checklist as evidence and repeat the scan on a schedule, because drift happens here too. Plan the first pass as a measurement, not a repair: you need to know how many rules are Open and in which category before you can estimate the work, agree a deadline with the system owner and decide which findings need a documented exception.

### Fixing or documenting an Open finding

Suppose the scan of a web server reports a CAT II finding for a service that is running but not needed. You have two honest choices. You can fix it, by stopping and disabling the service and re-running the check. Or you can document it, if the service is needed, by writing why, what other controls reduce the risk, and who accepted it. What you must not do is leave the finding silently Open or switch the status to Not a Finding. Most STIG programmes distinguish between a finding that is fixed, one that has an approved plan of action, and one nobody has looked at, and your checklist should show which of the three each Open item is.

### In practice

A STIG rule often checks one registry value, policy or feature. For example, a check might confirm that the SMBv1 server feature is not installed:

```powershell
Get-WindowsFeature -Name FS-SMB1
```

On Windows Server, the `Install State` column should read `Available`, not `Installed`, and the `Installed` property is `False`. Remove the feature with `Uninstall-WindowsFeature -Name FS-SMB1`, which needs a restart. Record the result in the checklist: the rule ID, the status and what you saw.

### Common mistakes

- Following a STIG for a different Windows Server version.
- Marking a rule "Not a Finding" without testing it.
- Treating Not Applicable as a shortcut. It must be true for this system.
- Applying the full DISA policy package to a non-government server without reading what it changes. Some settings are strict.

### Key ideas

- A STIG is a list of rules, each with an ID, a check and a fix, for one product version.
- CAT I, II and III show how serious a failure is, and CAT I comes first.
- Checklists in STIG Viewer record Open, Not a Finding, Not Applicable or Not Reviewed.
- SCAP automates some checks, and others need a person.
- Import the policy package into a test GPO first and read what it changes.

### Key terms

- **STIG**: a DISA configuration standard for a product.
- **CAT I / II / III**: severity categories for STIG rules.
- **SCAP**: a standard for automated configuration checks.
- **Checklist**: the file that records each rule's status.

## Lesson 4: Microsoft Security Baselines

Microsoft knows its own products' settings better than anyone, and it publishes **security baselines** for Windows, Windows Server, Microsoft 365 apps and Microsoft Edge. They are written by the product teams, based on feedback from security experts and customers, and are free to download in the **Security Compliance Toolkit (SCT)**. This lesson explains what is in the download, how the tools in it work, and how to use a baseline next to CIS and DISA. You should finish able to compare a server with a baseline and import a baseline into Group Policy safely.

### What you get in a baseline download

A baseline download contains documentation, a spreadsheet that lists every setting and its value, and **GPO backups**, which are exported Group Policy Objects you can import into your own Group Policy. The documentation explains why each recommendation was made. The spreadsheet lets a reviewer filter and discuss the settings. The backups are the part that saves time, because they contain the finished settings.

The Windows Server baselines have separate GPOs for **Domain Controller**, **Member Server** and **Domain Security** settings. Domain Security covers settings such as account lockout and password policy, which are defined once per domain and so apply at the domain level, while the other two apply to the servers by role. The same warning as in the CIS lesson applies: use the one for the role and never the other.

### The tools in the toolkit

The toolkit includes four tools that make the baselines practical. Three matter most here; the fourth, **Set Object Security**, sets the security descriptor on files, registry keys, services and other objects, and you will rarely need it for baselines. **Policy Analyzer** compares sets of GPOs, or a GPO against a computer's current local policy and registry, and shows where they differ or conflict, and it can export the result to Excel. Run it before you change anything: it shows how far the server is from the baseline and which settings an existing GPO already sets. **LGPO.exe**, the Local Group Policy Object utility, applies or exports policy on one computer, including one that is not joined to a domain. **GPO to Policy Rules** is a command-line tool, included with the Policy Analyzer download, that converts GPO backups into the `.PolicyRules` files Policy Analyzer reads, so you can skip the graphical steps.

### A worked comparison

Imagine you are asked to bring FS01 up to the Microsoft baseline. You download the toolkit and export FS01's current local policy and registry settings. In Policy Analyzer you add the Member Server GPO from the baseline and the FS01 export, then look at the comparison grid. Each row is a setting, each column a source, and cells that differ stand out. Some rows show that FS01 has a setting the baseline does not mention. Others show that a GPO already linked to FS01 sets the same value, which you must reconcile first. A third group shows that the baseline wants a different value than the server has, and this is your list of changes. You can export the list to Excel and review it with the application owner before anything is applied, which is how the tool turns an argument into a checklist.

The same grid answers the question "what will this baseline change on this server?" before it changes anything, and that is its most valuable use.

### Where Microsoft, CIS and DISA agree and disagree

Microsoft's baseline is a starting point and does not match CIS or the STIGs exactly. Different authors weigh security against compatibility differently, so a setting can be strict in one list and relaxed in another. When they disagree, decide by your requirements, not by preference. A government contract may require the STIG. A customer's questionnaire may ask for CIS. If neither applies, the Microsoft baseline is a sensible default for a Windows environment. Whatever you choose, record which baseline and version you followed. Microsoft also provides baselines as security baseline profiles in Intune for managed devices, which module 74 covers.

### Keeping baselines current

Microsoft updates baselines when it ships a new Windows Server or Windows release, and sometimes between them when it finds a better setting or retires an old one. Each release has its own download, so write down which one you used. When a new baseline arrives, use Policy Analyzer to compare the new GPOs with the ones you deployed. The difference is exactly the list of changes you need to review, test and roll out, instead of a fresh project from nothing. A baseline you applied three years ago and never reviewed is a record of what was recommended then, not of what is recommended now.

### Importing safely

Do not import a baseline and link it to the whole domain. Import it into a new GPO, link that GPO to a **test** organisational unit (OU) holding one or two servers, and check what changed. Importing creates a GPO and does not apply anything until it is linked, which gives you a safe moment to review it. Link order and precedence still matter: if another GPO sets the same value, the winning setting follows the Group Policy precedence from module 28.

### In practice

Download the toolkit, then use Policy Analyzer to see how far the server is from the baseline before you change anything. Import a baseline GPO backup into Group Policy (test OU first). The `GroupPolicy` module can do it from PowerShell:

```powershell
Import-GPO -BackupId "<backup-id>" -Path "C:\Baselines\GPOs" -TargetName "Baseline - Member Server" -CreateIfNeeded
```

`-BackupId` names the backup inside the folder, `-Path` is the folder, and `-CreateIfNeeded` makes a new GPO when none has that name. Apply a policy backup to one stand-alone server with LGPO.exe:

```cmd
LGPO.exe /g "C:\Baselines\GPOs\{backup-guid}"
```

### Common mistakes

- Linking the baseline GPO to the whole domain on day one.
- Applying the Domain Controller GPO to member servers, or the reverse.
- Not checking whether another GPO already sets the same value. The winning setting follows Group Policy precedence (module 28).
- Forgetting that local policy applied with LGPO.exe can be overwritten by a domain GPO.

### Key ideas

- The Security Compliance Toolkit holds Microsoft's baselines: documentation, a settings spreadsheet and importable GPO backups.
- Windows Server baselines are split into Domain Controller, Member Server and Domain Security.
- Policy Analyzer compares policy sets, LGPO.exe applies local policy, and GPO to Policy Rules converts GPOs.
- Microsoft, CIS and DISA differ, so choose by your requirements and record the choice.
- Import into a test OU first.

### Key terms

- **Security Compliance Toolkit**: Microsoft's download of baselines and tools.
- **Policy Analyzer**: the tool that compares policy sets.
- **LGPO.exe**: the tool for applying local policy from a GPO backup.
- **GPO backup**: an exported copy of a Group Policy Object.

## Lesson 5: Apply and test hardening

Reading a baseline is the easy part. The day you apply it, you are changing a production server, and a hardening change that goes wrong looks like an outage: users cannot reach the share, the backup job fails, or administrators cannot connect. So a hardening project is a change like any other. You plan it, test it, apply it in stages, measure the result and keep a way back. This lesson walks through that order on a file server called FS01, covers the old features most baselines remove, explains why audit settings matter as much as blocking, and ends with how to test whether the server still does its job. You should be able to apply a few baseline settings safely and prove that nothing important broke.

### A repeatable order

Follow the same steps each time. First **inventory** the server: its role, the applications on it and who depends on it. A baseline is chosen for a role, so you cannot choose without this. Next **choose** the baseline and version. Then **test** in a lab or a test OU, where a failure costs nothing. Then **apply** to a small pilot, **measure** what changed and **roll out** wider. The order exists because each step finds problems that are cheaper to fix earlier.

Before you change anything, take a way back. Take a system state backup or a virtual machine snapshot of the server, and back up the Group Policy Objects with `Backup-GPO`. A change that breaks sign-in is the one you most need to undo quickly, and you will not want to design the recovery plan after it happens.

### Removing legacy protocols

Most baselines remove or refuse a few old features that attackers like. **SMBv1** is the oldest version of the file-sharing protocol and has well-known weaknesses. **NTLMv1** and **LM** are old, weak ways of checking a password in sign-in (module 50 explains the protocols), and the `LmCompatibilityLevel` setting from the CIS lesson controls them. Anonymous enumeration lets someone without an account list the names of accounts and shares. Disabling these is usually the biggest security gain for the least effort.

The risk is that something still uses them. An old multifunction printer that saves scans to a share may speak only SMBv1. Before you turn a protocol off, find out who uses it. For SMBv1 you can enable auditing so the server logs each SMBv1 connection, wait for a full business cycle, and read the log. Turning off a protocol only after looking is how you avoid learning about the printer from an angry user.

### Audit policy matters as much as blocking

Hardening is not only about closing doors. It is also about knowing when someone tries one. Baselines turn on **advanced audit policy** subcategories, which record events such as logon, account management and policy change. Without them, the Security log from module 59 stays silent about things you will want to investigate later.

There is one trap. Windows has older audit settings by category and newer settings by subcategory, and if both are in force they can conflict. Set **Audit: Force audit policy subcategory settings (Windows Vista or later) to override audit policy category settings** so the subcategory settings win. Check the result with `auditpol`, not by assuming.

### Why the order matters

The temptation is to skip the lab because the settings come from a respected baseline. But a baseline is written for typical servers, and FS01 is not typical: it has an old scanner, a backup agent from a different vendor and a script that connects with an old account format. The lab or test OU is where you find those differences. The pilot is where you find the ones the lab could not show you, because the pilot server has real users and real jobs. Each stage is cheap insurance against an outage in the next one.

### Measuring and testing

Measure before and after. A **compliance score**, the settings met out of the settings checked, shows progress, and the exception list shows the risk you accepted, so you want both. Then test the work the server exists to do, not only that it boots. For FS01 that means users reach their shares, the nightly backup finishes, the antivirus updates, and administrators can still connect remotely. Change settings in small groups, because if you change two hundred at once and something breaks, you cannot tell which setting caused it.

When a test fails, the question is always the same: is it better to fix the application or to accept an exception? Make that decision openly, and write the setting, the reason and the approver in the exception record.

### In practice

Disable SMBv1 and confirm. No restart is needed for this cmdlet:

```powershell
Set-SmbServerConfiguration -EnableSMB1Protocol $false -Confirm:$false
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
```

Before disabling it on a server that old devices reach, turn on SMBv1 access auditing for a while. Each time a client connects with SMBv1, the server writes event ID 3000 to the `Microsoft-Windows-SMBServer/Audit` log, which tells you which devices still depend on it:

```powershell
Set-SmbServerConfiguration -AuditSmb1Access $true -Confirm:$false
```

Enable and check an audit subcategory:

```cmd
auditpol /set /subcategory:"Logon" /success:enable /failure:enable
auditpol /get /subcategory:"Logon"
```

Confirm which policies actually reached the server, and from which GPO:

```powershell
gpupdate /force
gpresult /r /scope computer
```

### Common mistakes

- Testing only that the server boots. Test what the server is for.
- Changing many settings at once, so you cannot tell which one broke something.
- Disabling a protocol without first checking who still uses it. Enable SMB auditing or review logs before you turn SMBv1 off for a server that old devices reach.
- Ending with a score but no exception list, or an exception list with no reasons and no approver.

### Key ideas

- Order: inventory, choose, test, pilot, measure, roll out, with a backup and snapshot first.
- Remove SMBv1, NTLMv1, LM and anonymous enumeration, but audit who uses them first.
- Advanced audit policy records what happened, and the force-subcategory setting stops legacy settings overriding it.
- A compliance score and an exception list together describe the result.
- Test the server's real jobs, and change settings in small groups.

### Key terms

- **Pilot**: applying a change to a small group first.
- **Compliance score**: the share of checked settings that meet the baseline.
- **Advanced audit policy**: the detailed audit subcategories set with `auditpol`.
- **Rollback**: returning to the state before a change.

## Lesson 6: Rolling out a baseline safely

Lesson 5 applied hardening to one server and tested it. A real organisation has hundreds of servers, each with a role. A baseline that is correct for a file server can break a domain controller, a web server or an application server running old software, and a mistake now reaches every machine at once. This lesson covers the rollout: how to scope it, stage it, watch it and undo it. It follows one baseline, "Baseline - Member Server", from a test OU to the whole server estate. You should finish able to plan a rollout that a change manager would approve and a helpdesk would survive.

### Scope it by role

Roles differ, so keep a separate baseline per role, for example member server and domain controller, plus a small, documented set of **role-specific overrides**. An override is a separate GPO that changes a baseline setting for one kind of server, such as a server that must still accept a legacy protocol. Do not apply one GPO to every server.

Group Policy applies to the objects in the OU where it is linked, so put servers into organizational units (OUs) by role and link each baseline GPO to its OU. Use security filtering or WMI filters only when OUs cannot express the scope, because filters hide the scope inside the GPO and are harder to troubleshoot at two in the morning.

### Roll out in rings

A **ring** is one stage of a staged rollout. A common pattern has a lab or test OU first, then a small pilot ring of low-risk production servers, then wider rings. You wait between rings, and the wait should cover at least one full business cycle (a week or a month, depending on the servers). The reason is that many failures appear only when a weekly or monthly job runs, or when a rare user connects. A one-day gap simply does not find them.

After each ring, check the event logs and the helpdesk queue for new failures before you start the next. Write down the date, the ring, the result and who approved moving on, so the rollout has a trail.

### Audit before you enforce

Many settings can be observed before they are enforced. Enable SMB auditing before turning SMBv1 off, and use the NTLM audit policies to see who still uses NTLM before you block it. The logs show what would break while nothing is yet broken. This is the cheapest insurance in the whole project, and it turns the rollout from a guess into an evidence-based decision. For instance, if the NTLM audit log shows that a legacy reporting server still authenticates with NTLM, you can fix the reporting server, or give it an exception in an override GPO, before the block lands on it. Without that evidence the first you hear of it is a call from the finance team on month-end morning.

### Undoing a change

Before any change, back up the GPO and note how each setting is undone. Rollback sounds easy: unlink the GPO and refresh. For many registry-based policy settings, Windows removes the value when the policy stops applying, so that works. But some settings stay behind after the GPO is gone, especially some security settings and anything written outside the policy keys. This is why you must test the rollback in the lab, on a copy, and not discover on the day of an outage that unlinking did not fix it. If a setting does not revert, the fix is to set it explicitly to the previous value in a GPO.

### Managing exceptions and drift

Each exception needs an owner, a reason, a risk note and a review date. Where possible, put the exception into an override GPO linked only to the affected servers, instead of weakening the baseline for everyone. Editing the shared baseline to help one server silently weakens all the others.

Settings drift too. An administrator or an installer can change them back. Re-run your compliance check on a schedule and report both the score and the exceptions, because a high score with a growing exception list tells a different story from a high score with none. Also watch for the quiet cause of drift: a new server that was built from an old image and placed in the wrong OU never receives the baseline at all, so compare your server list with the list of servers that actually report the baseline, and chase the difference.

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

### Common mistakes

- Linking a new baseline to the whole domain or a large OU on day one.
- Applying a workstation or member-server baseline to a domain controller.
- Waiting only a day between rings, so the weekly or monthly job that breaks has not yet run.
- Having no tested way back, or assuming that unlinking a GPO reverts every setting.
- Making an exception by editing the shared baseline, which silently weakens it for every server.
- Treating the rollout as finished at the first good score and never checking for drift.

### Key ideas

- One baseline per role, linked to OUs by role, with documented role-specific overrides.
- Roll out in rings, with a wait that covers a full business cycle, and a check after each ring.
- Audit before you enforce so the logs show what would break.
- Test the rollback in the lab, because unlinking a GPO does not always revert every setting.
- Manage exceptions with owners and review dates, and re-measure for drift.

### Key terms

- **Ring**: one stage of a staged rollout, such as pilot or broad.
- **Role-specific override**: a small GPO that changes a baseline setting for one kind of server.
- **Drift**: the gradual difference between the intended configuration and the real one.
- **GPO backup**: a saved copy of a GPO's settings that can be restored.
- **Exception register**: the list of approved deviations, each with an owner, reason and review date.
