# Module 58: Compliance Management

Securing servers is only half the job. The other half is **proving** it. Customers, auditors and regulators do not take your word that the servers are hardened: they want a standard to compare against, a list of gaps, a record that the gaps were fixed or accepted, and evidence for every claim. **Compliance management** is that cycle of assessing, comparing, fixing, excusing and documenting. In this module you will run a security assessment, measure servers against a configuration baseline, track remediation, handle the things you cannot fix, and package the evidence so an assessor can check it without needing you in the room.

## Lesson 1: Security assessments

A **security assessment** compares how your systems actually are with how a standard says they should be. The result is a list of **findings**: places where reality and the standard disagree.

### Key ideas
- There are several kinds of check. A **vulnerability scan** looks for known weaknesses such as missing patches. A **configuration review** checks settings against a baseline. An **audit** is a formal check against a named standard, usually done by someone independent. A **penetration test** tries to break in. This module is about configuration reviews and audits.
- Every assessment starts with **scope**: which servers, accounts, locations and standards are covered. Out-of-scope systems are not assessed, so a vague scope means surprises later.
- The standard you compare against is called a **control framework** or benchmark. Common ones include the CIS Benchmarks, Microsoft's security baselines, NIST publications and ISO/IEC 27001. Industry rules such as PCI DSS (payment cards) or HIPAA (US health data) may also apply to your organisation. Your IT director or compliance team tells you which one applies. You do not choose it.
- A **finding** states what was checked, what was expected, what was found and how serious the gap is. Rate each one (for example Critical, High, Medium, Low) by how likely it is to be abused and how much damage would follow.
- An assessment is a snapshot. Systems drift as people install software and change settings, so assessments repeat on a schedule.
- You can run your own assessment before the assessor arrives (a **self-assessment**). It is the cheapest way to find gaps while there is still time to fix them.

### In practice
- Collect a quick set of facts from a server (run PowerShell as administrator). Each line answers a typical assessment question:

```powershell
Get-ComputerInfo -Property OsName, OsVersion, OsBuildNumber
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-NetFirewallProfile | Select-Object Name, Enabled
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
Get-LocalGroupMember -Group "Administrators"
```

- Check domain accounts that never need a password change, a common finding:

```powershell
Get-ADUser -Filter 'PasswordNeverExpires -eq $true' -Properties PasswordNeverExpires |
    Select-Object SamAccountName, Enabled
```

- Write each result as a finding with a clear ID, such as `F-001`, so it can be tracked later.

### Common mistakes
- Starting without a written scope, then arguing about which servers count.
- Checking a single server and assuming the rest match.
- Reporting "not compliant" with no detail. A finding without the expected value, the actual value and the system name cannot be fixed or verified.
- Treating the assessment as a one-time event instead of something that repeats.

### Key terms
- **Assessment**: a comparison of real configuration against a standard.
- **Scope**: the systems and standards an assessment covers.
- **Control framework**: a published set of security requirements, such as a CIS Benchmark or ISO/IEC 27001.
- **Finding**: one gap between the standard and reality.
- **Self-assessment**: an assessment you run on your own systems.

## Lesson 2: Configuration baselines

A **configuration baseline** is a documented set of settings that every server of a given role should have. It turns "is this server secure?" into a question you can answer yes or no, setting by setting.

### Key ideas
- A baseline covers things like password and lockout policy, audit policy, user rights, firewall state and disabled legacy protocols. Without one, every administrator builds servers a little differently.
- Do not invent a baseline from nothing. Start from a published one: Microsoft publishes **security baselines** for Windows Server in the **Microsoft Security Compliance Toolkit** (free to download), and the Center for Internet Security publishes CIS Benchmarks. Adjust them for your environment and write down every change you make.
- The toolkit includes baseline GPO backups, **Policy Analyzer** (compares sets of policy settings and shows differences) and **LGPO.exe** (applies and exports policy on a machine that is not joined to a domain).
- In a domain, deliver the baseline with Group Policy, linked to the OU that holds the servers. Group Policy reapplies settings regularly, which limits **drift**: settings creeping away from the baseline over time.
- Test before you apply. A hardening baseline can break an application. Link it to a pilot OU with a few non-critical servers first, watch for problems, then widen the link.
- Use separate baselines for different roles. Domain controllers, file servers and member servers need different settings.

### In practice
- Back up a baseline GPO, then restore it into your own domain under a new name (needs the Group Policy module from RSAT, and the GPO backup folder from the toolkit):

```powershell
Import-GPO -BackupGpoName "MSFT Windows Server 2025 - Member Server" `
    -TargetName "Baseline - Member Servers" -Path "C:\Baselines\GPOs" -CreateIfNeeded
```

The exact GPO names in the download change with each release. Use the names shown in the backup folder.

- Produce an HTML report of what a GPO sets, to attach to the assessment:

```powershell
Get-GPOReport -Name "Baseline - Member Servers" -ReportType Html -Path C:\Evidence\baseline-gpo.html
```

- On one server, see what actually applied, and export the local security policy to compare:

```powershell
gpresult /h C:\Evidence\gpresult-HQ-APP01.html
secedit /export /cfg C:\Evidence\secpol-HQ-APP01.inf /areas SECURITYPOLICY
```

- Open **Policy Analyzer**, add the baseline and the server's exported policy, and read the differences.

### Common mistakes
- Applying a baseline to production with no pilot, then breaking a line-of-business application.
- Editing the baseline directly and forgetting what changed. Keep a change note.
- Assuming a GPO is applied because it is linked. Check with `gpresult`, since filtering, loopback or a blocked inheritance can stop it.
- Using one baseline for every role.

### Key terms
- **Configuration baseline**: the approved settings for a type of server.
- **Drift**: gradual departure from the baseline.
- **Microsoft Security Compliance Toolkit**: Microsoft's download of baselines and comparison tools.
- **Policy Analyzer**: a tool that compares policy settings between sources.
- **LGPO.exe**: a command-line tool for local Group Policy.

## Lesson 3: Track remediation

**Remediation** means fixing a finding. Once an assessment finds twenty gaps, the work is deciding who fixes what, by when, and proving it got done.

### Key ideas
- Keep one list of findings, often called a **register** or tracker. Each row has an ID, a description, the affected systems, a severity, an **owner** (a named person), a **due date**, a status and a link to evidence.
- Order the work by risk, not by how easy it is. Critical and High findings come first, and a quick win on a Low finding must not push them back.
- Give due dates that match severity. For example, Critical in days and Low in a quarter. Your organisation's policy sets the real numbers, so ask for it.
- A fix is not done until it is **verified**. Run the same check that found the gap and confirm the result changed. "I changed the GPO" is not proof; the `gpresult` output on the server is.
- Use simple statuses: Open, In progress, Fixed (waiting for verification), Verified closed, and Exception (see the next lesson).
- Fixing one finding can reveal another, or break a service. Make each change through your normal change process, with a rollback plan.
- Report progress honestly. A count of open findings by severity, and the oldest overdue item, tells management far more than a percentage.

### In practice
- Keep the register as a CSV file you can open in Excel or process with PowerShell:

```powershell
$findings = @(
    [pscustomobject]@{ ID='F-001'; Finding='SMB1 enabled on HQ-FS01'; Severity='High';
        Owner='A. Khan'; Due='2027-01-15'; Status='Open'; Evidence='' }
    [pscustomobject]@{ ID='F-002'; Finding='Service account password never expires'; Severity='Medium';
        Owner='J. Moore'; Due='2027-02-28'; Status='Open'; Evidence='' }
)
$findings | Export-Csv C:\Evidence\register.csv -NoTypeInformation
```

- Review it: show anything still open, most urgent first:

```powershell
Import-Csv C:\Evidence\register.csv |
    Where-Object Status -ne 'Verified closed' |
    Sort-Object Due |
    Format-Table ID, Severity, Owner, Due, Status
```

- Fix and verify an example finding, then save the proof:

```powershell
Set-SmbServerConfiguration -EnableSMB1Protocol $false -Force
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
```

### Common mistakes
- A finding with no owner, so everyone assumes someone else has it.
- Marking a finding closed when the fix was applied but never re-checked.
- Fixing the easy findings first and leaving Critical ones open.
- Making changes on a production server with no change record or rollback plan.

### Key terms
- **Remediation**: fixing a finding.
- **Register (tracker)**: the list of findings and their status.
- **Owner**: the named person responsible for a fix.
- **Verification**: re-running the check to prove the fix worked.
- **Severity**: how serious a finding is.

## Lesson 4: Exceptions and compensating controls

Some findings cannot be fixed on time, or at all. An old application may need a legacy protocol. A fix may need a maintenance window next quarter. A formal **exception** records that decision so it is a managed risk instead of a hidden one.

### Key ideas
- An **exception** (also called a risk acceptance or waiver) is a written approval to leave a finding open. It is never a quiet decision by the administrator.
- A good exception states the finding, the **business reason**, the **risk** if it is abused, who **approved** it, and an **expiry date** when it must be reviewed or fixed. An exception with no expiry becomes permanent by accident.
- The person who accepts the risk must be someone with authority over the business impact, such as a system owner or the IT director. It is not the person who would have to do the fix.
- A **compensating control** is a different safeguard that reduces the same risk when you cannot apply the one the standard requires. It must meet the intent of the original requirement and be as strong, and it must be something you can show works.
- Example: a legacy scanner needs SMB1. You cannot simply switch SMB1 off. Compensating controls could be to put the server on its own network segment, allow only the scanner's address through the firewall, and monitor access to it. The risk is reduced, not removed, so the exception stays on the register.
- Convenience is not a business reason. "It would take too long" is a plan, not an exception.
- Review exceptions on a schedule and when the system changes. A control that worked last year may not apply after a migration.

### In practice
- Add the exception to the register so the finding does not look unaddressed:

```powershell
$register = Import-Csv C:\Evidence\register.csv
($register | Where-Object ID -eq 'F-001').Status = 'Exception'
$register | Export-Csv C:\Evidence\register.csv -NoTypeInformation
```

- Write the exception as a short record (a plain text or document file kept with the evidence):

```text
Exception EX-001 for finding F-001 (SMB1 enabled on HQ-FS01)
Reason: The 2014 document scanner only supports SMB1. Replacement is budgeted for Q3.
Risk: SMB1 has known weaknesses and could be abused from the network.
Compensating controls: server isolated in the scanner VLAN; firewall rule allows
  only the scanner IP to port 445; access logged and reviewed monthly.
Approved by: Priya Raman, IT Director
Expires: 2027-09-30
```

- Prove the compensating control works. Save the firewall rule listing, for example:

```powershell
Get-NetFirewallRule -DisplayName "Scanner SMB only" | Get-NetFirewallAddressFilter
```

### Common mistakes
- Granting an exception with no expiry or no named approver.
- Calling a weak or unrelated control "compensating". It has to address the same risk.
- Never reviewing exceptions, so old ones stay open after the reason has gone.
- Hiding an exception from the assessor. Assessors expect some, and a documented one reflects well on you.

### Key terms
- **Exception**: a written approval to leave a finding open for a stated time.
- **Compensating control**: an alternative safeguard that covers the same risk.
- **Risk acceptance**: the decision by an accountable person to live with a risk.
- **Expiry date**: the date an exception must be reviewed or ended.

## Lesson 5: Remediation documentation

When the assessor arrives, they will not look at your servers and decide by feel. They will read your documents and ask to see evidence. **Remediation documentation** shows what was found, what was done, when, by whom, and how you know it worked.

### Key ideas
- **Evidence** is something that can be checked: a command's output, an exported report, a GPO backup, a log entry or a signed approval. A sentence saying "we fixed it" is a claim, not evidence.
- For each finding, evidence should answer: what was the problem (the before), what changed, what is the result (the after), when, and who did it.
- Prefer text exports with a visible date over a screenshot of one corner of a screen. If you use screenshots, show the server name, the date and the whole relevant window.
- Record the date and time in each file name or inside the file. Evidence collected months before the assessment, or after a change that might have undone the fix, is weak.
- Keep evidence organised: one folder per finding, named by its ID, plus a top-level index. Someone who has never seen your servers should be able to find the proof for F-001 in under a minute.
- Protect the package. Evidence can contain hostnames, account names and configuration details, so store it in a restricted location. Never include passwords, keys or secrets, and remove them before sharing.
- Keep the whole record: the assessment report, the baseline, the register, exceptions with approvals, and a short summary of remaining risk.

### In practice
- Capture a session as it happens, so the commands and their output are on record with timestamps:

```powershell
Start-Transcript -Path C:\Evidence\F-001\transcript.txt
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
Get-Date
Stop-Transcript
```

- Make a hash of each evidence file, so you can show it was not changed afterwards:

```powershell
Get-ChildItem C:\Evidence -Recurse -File |
    Get-FileHash -Algorithm SHA256 |
    Select-Object Hash, Path |
    Export-Csv C:\Evidence\hashes.csv -NoTypeInformation
```

- Lay out the package like this, and write a short `index.txt` listing each finding, its status and where its proof lives:

```text
Evidence\
  index.txt
  register.csv
  baseline-gpo.html
  F-001\  before.txt, after.txt, transcript.txt
  F-002\  before.txt, after.txt
  Exceptions\  EX-001.txt
```

### Common mistakes
- Gathering evidence the night before the assessor arrives, with nothing dated before the fix.
- Providing only "after" evidence, with nothing showing the problem existed.
- Sharing the package with passwords or keys inside a configuration export.
- Leaving it unindexed, so the assessor cannot tell what each file proves.

### Key terms
- **Evidence**: a checkable record that a control exists or a fix was made.
- **Evidence package**: the organised set of documents and exports given to an assessor.
- **Transcript**: a recording of a PowerShell session's commands and output.
- **File hash**: a fingerprint that shows a file has not been altered.
