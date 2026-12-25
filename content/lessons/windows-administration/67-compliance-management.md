# Module 67: Compliance Management

Securing servers is only half the job. The other half is proving it. Customers, auditors and regulators do not take your word that the servers are hardened: they want a standard to compare against, a list of gaps, a record that the gaps were fixed or accepted, and evidence for every claim. **Compliance management** is that cycle of assessing, comparing, fixing, excusing and documenting. In this module you will run a security assessment, measure servers against a configuration baseline, track remediation, handle the things you cannot fix, and package the evidence so an assessor can check it without needing you in the room.

The module follows one story. Priya Raman, the IT director of a mid-sized company, has been told an assessor will visit next month. The company has a file server called HQ-FS01, an application server called HQ-APP01 and a domain controller called HQ-DC01. Each lesson takes the next step in getting ready, and by the end you will have an evidence package for those three servers.

## Lesson 1: Security assessments

Priya's problem is simple to say and hard to answer: are our servers secure enough? "Secure enough" means nothing until it is measured against something. A **security assessment** compares how your systems actually are with how a chosen standard says they should be, and writes down every place where the two disagree. In this lesson you will learn what kinds of checks exist, how to set the scope of an assessment, what a standard looks like, and how to record a finding so that someone else can fix it and prove it was fixed.

### The kinds of security check

People use the word "assessment" loosely, but several different activities hide behind it, and they answer different questions. A **vulnerability scan** is automated: a tool probes systems for known weaknesses such as missing patches and reports what it finds. A **configuration review** checks settings, such as password length or whether a firewall is on, against a list of required values. An **audit** is a formal check against a named standard, normally carried out by someone independent of the team that runs the systems. A **penetration test** goes further and has a skilled tester try to break in, to see whether weaknesses can be chained together into real damage.

Compliance work mostly uses the middle two. A configuration review is something you can run yourself, as often as you like. An audit is the event Priya is preparing for, where an outsider repeats and verifies that kind of check and judges the result. The scan and the penetration test feed in useful facts, but they are separate activities with their own modules and tools.

### Scope and the standard you measure against

Every assessment starts with a **scope**: the list of systems, accounts, sites and requirements that are covered. Anything outside the scope is not examined, which is why a vague scope causes trouble later. If nobody wrote down whether the test server in the corner counts, the assessor will decide for you, usually in the way that finds more problems. Priya's scope is short and written: HQ-DC01, HQ-FS01 and HQ-APP01, the domain accounts that can sign in to them, and the company's security baseline.

The standard is called a **control framework** or benchmark: a published list of requirements, each of which can be checked. Well-known examples are the CIS Benchmarks from the Center for Internet Security, Microsoft's own security baselines, NIST publications such as SP 800-53, and ISO/IEC 27001. Some organisations also have to follow an industry rule, such as PCI DSS for payment cards or HIPAA for US health data. You do not pick the framework. Your IT director, a contract or a regulator does, and your job is to find out which one applies before you start, because checking against the wrong list wastes weeks.

### Findings: what a good record contains

The output of an assessment is a set of **findings**. A finding is one gap between the standard and reality, and it only helps if it contains enough to act on. A useful finding says which system was checked, what the standard expects, what was actually found, and how serious the gap is. "SMB1 is not allowed" is a requirement. "HQ-FS01 has SMB1 enabled; the baseline requires it disabled; severity High" is a finding, because anyone can read it, go to that server and fix it.

Severity is a judgement about two things together: how likely the gap is to be abused, and how much harm follows if it is. An administrator account whose password never expires is worth fixing, but a file server that still speaks an obsolete protocol which attackers actively exploit is worse. Most teams use four levels, Critical, High, Medium and Low, and give each finding an ID such as F-001 so the later steps of tracking and evidence can refer to it by name.

### Assessments repeat

A single assessment is a photograph: it shows the servers on one day. Servers do not stay still. Someone installs software, a support call ends with a setting loosened, a new server is built from an old template. The gap between what a system was approved to be and what it has become is called **drift**, and it is the reason assessments repeat on a schedule and why running your own **self-assessment** before the assessor arrives is worth the effort. Finding your own gaps while there is still time to fix them is much cheaper than having them found for you.

### In practice

Priya asks you to collect first facts from HQ-FS01. Open PowerShell as administrator and run these. Each line answers a question an assessor typically asks.

```powershell
Get-ComputerInfo -Property OsName, OsVersion, OsBuildNumber
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
Get-NetFirewallProfile | Select-Object Name, Enabled
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
Get-LocalGroupMember -Group "Administrators"
```

`Get-ComputerInfo` shows the operating system version, `Get-HotFix` lists the most recently installed updates, `Get-NetFirewallProfile` shows whether the Domain, Private and Public firewall profiles are on, `Get-SmbServerConfiguration` shows whether the old SMB1 file-sharing protocol is enabled (`True` means it is), and `Get-LocalGroupMember` lists everyone with full control of the server. Any `False` firewall profile, any `True` for SMB1 or any account in Administrators that nobody can explain is a candidate finding.

On the domain controller, with the Active Directory module installed, look for accounts whose password never expires, a common finding:

```powershell
Get-ADUser -Filter 'PasswordNeverExpires -eq $true' -Properties PasswordNeverExpires |
    Select-Object SamAccountName, Enabled
```

Write each result down as a finding with an ID, the system, the expected value, the actual value and a severity. Do this as you go, not from memory the night before.

### Common mistakes

- Starting without a written scope, then arguing with the assessor about which servers count.
- Checking one server and assuming the rest match it.
- Writing "not compliant" with no detail. A finding without the system name, the expected value and the actual value cannot be fixed or verified.
- Treating the assessment as a one-time event instead of something that repeats.

### Key ideas

- An assessment compares real configuration with a chosen standard and lists the differences as findings.
- A vulnerability scan, a configuration review, an audit and a penetration test answer different questions.
- Scope is written down first, and the framework is given to you, not chosen by you.
- A finding names the system, the expected value, the actual value and a severity, and has an ID.
- Systems drift, so assessments repeat, and a self-assessment finds gaps before the assessor does.

### Key terms

- **Assessment**: a comparison of real configuration against a standard.
- **Scope**: the systems, accounts and requirements an assessment covers.
- **Control framework**: a published set of checkable security requirements, such as a CIS Benchmark or ISO/IEC 27001.
- **Finding**: one gap between the standard and reality, with an ID and a severity.
- **Self-assessment**: an assessment you run on your own systems before an outsider does.
- **Drift**: gradual departure of a system from its approved settings.

## Lesson 2: Configuration baselines

The first assessment of HQ-FS01, HQ-APP01 and HQ-DC01 turns up an awkward pattern: the three servers differ in dozens of small ways, because three different people built them over several years. Priya cannot ask whether each is "secure" and get one answer. What she needs is a single written description of how a server of each kind should be set up, so that every server can be measured against it. That description is a **configuration baseline**. In this lesson you will learn what a baseline contains, where to get one instead of inventing it, how to deliver it to servers with Group Policy, and how to check what a server actually received.

### What a baseline is and why you need one

A configuration baseline is a documented set of settings that every server of a given role must have. It covers areas such as password and account lockout policy, which events are written to the audit log, which user rights each group holds, whether the firewall is on, and which old protocols are disabled. It turns the vague question "is this server secure?" into thousands of small questions that each have a yes or no answer: is the minimum password length 14, is SMB1 off, is the guest account disabled.

Without a baseline, every administrator builds servers a little differently, and no one can say which version is right. With one, building a new server means applying the baseline, and assessing an existing server means comparing it with the baseline. The assessor will ask for yours. If you have none, the first finding is that you do not have one.

### Starting from a published baseline

Nobody should write a baseline from a blank page. Hardening hundreds of settings correctly takes expert knowledge, and good ones already exist. Microsoft publishes **security baselines** for Windows Server and other products, and distributes them in the **Microsoft Security Compliance Toolkit**, a free download. The Center for Internet Security publishes its CIS Benchmarks for Windows Server, and many auditors use those as their checklist. Pick the one your framework or your assessor names, and adjust it for your environment.

Adjusting is normal, but it must be recorded. If the published baseline blocks a protocol your accounting application still needs, you may relax that one setting. Write down which setting, what you changed it to, why, and who agreed. An assessor can accept a documented difference from a standard far more easily than an unexplained one.

The Security Compliance Toolkit contains more than the baselines. Each baseline comes as a set of Group Policy Object (GPO) backups that you can import into your own domain. **Policy Analyzer** compares sets of GPOs, or a GPO against a machine's local policy and registry, and shows exactly where they differ, which is the tool for the question "how far is this server from the baseline?". **LGPO.exe** applies and exports local policy on a machine that is not joined to a domain.

### Delivering the baseline with Group Policy

In an Active Directory domain you do not log on to each server and change settings by hand. You import the baseline into a GPO, link that GPO to the organisational unit (OU) that holds the servers, and Group Policy applies it to every server there. Group Policy also refreshes in the background on a regular cycle, by default every 90 minutes plus a random delay of up to 30 minutes on a member server, so a setting that policy manages and that someone changed by hand is put back. That repair is what limits drift.

Give each kind of server its own baseline. A domain controller needs settings a file server must not have and the reverse, so Priya ends up with a baseline for domain controllers and one for member servers, linked to different OUs. Before linking anything to production, test it. A hardening baseline can break an application that depends on a weak setting, and the safe way to find out is a pilot OU holding a few non-critical servers. Watch them for a week, fix what breaks or record an exception, then widen the link.

### Checking what a server actually received

Linking a GPO does not prove it applied. Security filtering can exclude the server, a higher-level policy can override it, or the server may simply not have refreshed yet. To see the truth, ask the server. `gpresult` reports which GPOs applied to the computer and which were denied and why. `secedit /export` writes the server's effective local security policy to a text file you can read or feed to Policy Analyzer. These two outputs are also the kind of evidence an assessor accepts, because they come from the server itself, not from your description of it.

### In practice

Priya has downloaded and extracted the Windows Server 2025 baseline from the toolkit. Import its member-server GPO backup into your domain under a name of your choice (this needs the Group Policy PowerShell module, installed with the Group Policy Management feature):

```powershell
Import-GPO -BackupGpoName "MSFT Windows Server 2025 - Member Server" `
    -TargetName "Baseline - Member Servers" -Path "C:\Baselines\GPOs" -CreateIfNeeded
```

`-BackupGpoName` names the backup to read, `-Path` is the folder holding the backups, `-TargetName` is the GPO that receives the settings, and `-CreateIfNeeded` creates it if it does not exist. The names inside the download change from release to release, so copy the exact name from the backup folder. Next, produce an HTML report of everything that GPO sets, to attach to the assessment:

```powershell
Get-GPOReport -Name "Baseline - Member Servers" -ReportType Html -Path C:\Evidence\baseline-gpo.html
```

Then log on to HQ-APP01 and capture what really applied there:

```powershell
gpresult /h C:\Evidence\gpresult-HQ-APP01.html
secedit /export /cfg C:\Evidence\secpol-HQ-APP01.inf /areas SECURITYPOLICY
```

Open Policy Analyzer, add the baseline and the exported policy, and read the differences. Each difference is either a finding to fix or a documented adjustment you can show.

### Common mistakes

- Applying a baseline to production without a pilot, then breaking a line-of-business application.
- Editing the baseline and forgetting what changed. Keep a change note for every adjustment.
- Assuming a GPO is applied because it is linked. Check with `gpresult`.
- Using one baseline for every server role.

### Key ideas

- A baseline is the approved settings for one kind of server, which makes "secure" something you can measure.
- Start from a published baseline, such as Microsoft's or CIS, and record every change you make to it.
- Deliver it with Group Policy linked to the right OU, which also corrects drift.
- Pilot first, and use separate baselines for different roles.
- Prove what applied with `gpresult` and `secedit`, not with the fact that a GPO is linked.

### Key terms

- **Configuration baseline**: the approved settings for a type of server.
- **Drift**: gradual departure from the baseline.
- **Microsoft Security Compliance Toolkit**: Microsoft's download of security baselines and comparison tools.
- **Policy Analyzer**: a tool that compares sets of policy settings and shows the differences.
- **LGPO.exe**: a command-line tool for local Group Policy.
- **GPO backup**: an exported copy of a Group Policy Object that can be imported elsewhere.

## Lesson 3: Track remediation

Comparing HQ-FS01, HQ-APP01 and HQ-DC01 with the baseline gives Priya twenty-three findings. A list that long is useless until someone decides who fixes what, by when, in what order, and how anyone will know it is done. **Remediation** means fixing a finding, and managing it well is mostly bookkeeping done honestly. In this lesson you will build a finding register, learn to rank the work by risk, set due dates, and treat a fix as unfinished until it has been verified.

### The register: one list that everything refers to

All findings go into one list, often called a **register** or tracker. Each row is one finding and carries the same fields: its ID, a short description, the affected systems, its severity, an **owner**, a **due date**, a status and a pointer to the evidence. The owner is a named person, not a team. A finding assigned to "IT" is a finding that everyone assumes someone else has, and it will still be open on the day the assessor arrives.

The register can be a spreadsheet, a ticket queue or a CSV file. The tool matters less than the discipline: every finding is in it, nothing is fixed without a matching row, and anyone can read the current state in a minute.

### Order the work by risk

The easy findings are tempting. Turning off a service on one server takes five minutes, and closing ten such Low findings makes the list shrink quickly. But the Critical finding that needs a maintenance window matters more than all of them. Rank by severity first, and within the same severity by how exposed the system is. A quick win may be done alongside, but it must never push a Critical or High item back.

Due dates follow severity too. A common pattern is days for Critical, weeks for High and a quarter for Low, but the real numbers come from your organisation's policy, so ask for it rather than inventing them. If a due date cannot be met, change it openly with a reason. Quietly letting items go overdue is what auditors treat as a control failure.

### A worked example of ranking

Priya's twenty-three findings include three that show how ranking works. F-001, SMB1 enabled on HQ-FS01, is High, because the protocol has known weaknesses and the server holds company documents. F-002, a service account whose password never expires, is Medium. F-003, the legacy `Guest` account enabled on a test server with no sensitive data, is Low. The Guest fix takes one command, and F-001 needs a conversation with whoever owns the scanner. A team that works by ease does F-003 first and reports progress. A team that works by risk starts the conversation about F-001 today, because the slow fix is the one that needs the most lead time. Ranking is therefore also scheduling: the hard, high-risk items start first precisely because they take longest.

### A fix is not done until it is verified

The most common reporting error in remediation is calling a finding closed because the fix was applied. Changes fail for ordinary reasons: the GPO was edited but never linked, the server has not refreshed policy, a reboot is pending. So the process has a step after the fix. **Verification** means running the same check that found the gap and confirming that the result changed. "I changed the GPO" is a claim. The output of the check on the server, showing the new value, is proof.

This gives the register a small set of statuses that mean different things: Open, In progress, Fixed (waiting for verification), Verified closed, and Exception, which the next lesson covers. Only the person who did not do the fix, or at least a second look at the live system, should move a finding to Verified closed.

### Changing production safely

Remediation changes working servers, so each fix goes through your normal change process, with a record of what will change, a plan for undoing it, and a time that suits the business. Turning off SMB1 can break an old scanner or copier on the same day. One fix can reveal another gap or damage a service, which is the reason to fix one thing at a time on critical systems, verify it, and only then move on. If you change ten settings at once and an application stops working, you cannot tell which change caused it, and your rollback has to undo all ten. If you change one, the cause is obvious and the rollback is small.

### Reporting progress

Management does not want a percentage. "70 per cent complete" hides whether the missing 30 are trivial or critical. A better summary is a count of open findings by severity, the number overdue, and the oldest open item with its owner. That tells Priya where to push. Keep the reporting regular, for example a weekly summary, so a stalled finding shows up as an item that has been open for three reports in a row. It also helps to say what is blocking each overdue item, such as a missing maintenance window or a vendor that has not replied, because the person who can unblock it is usually not the owner of the fix.

### In practice

Keep the register as a CSV file, because Excel opens it and PowerShell can process it. This creates one with two findings:

```powershell
$findings = @(
    [pscustomobject]@{ ID='F-001'; Finding='SMB1 enabled on HQ-FS01'; Severity='High';
        Owner='A. Khan'; Due='2027-01-15'; Status='Open'; Evidence='' }
    [pscustomobject]@{ ID='F-002'; Finding='Service account password never expires'; Severity='Medium';
        Owner='J. Moore'; Due='2027-02-28'; Status='Open'; Evidence='' }
)
$findings | Export-Csv C:\Evidence\register.csv -NoTypeInformation
```

Each `[pscustomobject]` becomes one row and `Export-Csv` writes them with a header row. To review the register, show what is still open, soonest due date first:

```powershell
Import-Csv C:\Evidence\register.csv |
    Where-Object Status -ne 'Verified closed' |
    Sort-Object Due |
    Format-Table ID, Severity, Owner, Due, Status
```

Now fix F-001 and verify it. The first command turns SMB1 off on the server, and the second is the same check that found the gap. Save its output as evidence.

```powershell
Set-SmbServerConfiguration -EnableSMB1Protocol $false -Force
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
```

`EnableSMB1Protocol` should now read `False`. Only then does F-001 change to Verified closed.

### Common mistakes

- A finding with no owner, so everyone assumes someone else has it.
- Marking a finding closed when the fix was applied but never re-checked.
- Fixing the easy findings first and leaving the Critical ones open.
- Making changes on a production server with no change record or rollback plan.

### Key ideas

- One register holds every finding, with an ID, severity, named owner, due date, status and evidence link.
- Work is ordered by risk, never by ease, and due dates follow severity and your organisation's policy.
- A fix counts only after verification with the same check that found the gap.
- Changes to production go through the change process, with a way back.
- Report open findings by severity and the oldest overdue item, not a percentage.

### Key terms

- **Remediation**: fixing a finding.
- **Register (tracker)**: the single list of findings and their status.
- **Owner**: the named person responsible for a fix.
- **Verification**: re-running the original check to prove the fix worked.
- **Severity**: how serious a finding is, based on likelihood and impact.

## Lesson 4: Exceptions and compensating controls

Finding F-001 cannot simply be closed. HQ-FS01 holds scans from a 2014 document scanner that speaks only SMB1, the old file-sharing protocol the baseline forbids. Replacing the scanner is budgeted for the third quarter. Until then Priya has three choices: switch SMB1 off and stop the scanner, leave it on and hope nobody notices, or leave it on and make the decision official. Only the third is acceptable, and it is what an **exception** is for. In this lesson you will learn how to write one, who may approve it, and how a compensating control reduces the risk that remains.

### Why unfixable findings need a formal record

Some findings cannot be fixed on time, or at all. An old application depends on a legacy setting, a fix needs a maintenance window next quarter, or the cost is out of proportion to the risk. That is normal, and assessors expect to see some. What they do not accept is a gap that nobody has admitted to. An exception, also called a risk acceptance or waiver, is a written approval to leave a finding open. It changes the finding from a hidden risk into a managed one: someone with the authority has seen it, understood it and agreed to live with it for a stated time.

An exception is never a quiet decision by the administrator. If you are the person who would have to do the fix, you are the wrong person to approve skipping it. The approver must have authority over the business impact, such as the system owner or the IT director, which in this story is Priya.

### What a good exception contains

A usable exception answers five questions. Which finding is it for? What is the business reason? What is the risk if the gap is abused? Who approved it? And when does it expire? The last one matters most and is the one most often missing. An exception with no expiry date becomes permanent by accident, because nothing ever forces anyone to look at it again. With an expiry, the exception must be fixed or renewed on that day, and renewing means going back to the approver and asking again.

The business reason must be a real one. "The scanner only supports SMB1 and its replacement is budgeted for Q3" is a reason. "It would take too long" is not, because that describes a plan that was never made.

### Compensating controls

When you cannot apply the control the standard requires, you can often reduce the same risk another way. A **compensating control** is an alternative safeguard that meets the intent of the original requirement. The requirement here, turn off SMB1, exists because SMB1 has known weaknesses that an attacker on the network can exploit. If you cannot remove the protocol, you can limit who can reach it: put HQ-FS01's scanner share on a separate network segment, allow only the scanner's IP address through the firewall to port 445, and monitor who connects.

A compensating control must be genuinely related to the original risk, at least as strong as what it replaces, and something you can show works. A strong password on an unrelated account does not compensate for an open protocol. Note also that the risk is reduced, not removed. This is why the finding stays on the register with the status Exception, rather than being marked closed.

### A weak exception and a strong one

Compare two records for the same finding. The weak one reads: "SMB1 needed for scanner. Approved by IT." It has no named person, no description of the risk, no mention of what reduces it and no end date, so an assessor cannot tell whether anyone thought about it. The strong one, shown in the practice section below, names Priya Raman as approver, explains what the scanner is and when it will be replaced, lists the three safeguards around the server and expires on a stated date. The extra ten lines do not make the server safer by themselves, but they show that the risk was understood and bounded, and that is the thing an assessor is judging. A well-written exception is also easy to audit later: the compensating controls can be checked one by one.

### Keeping exceptions honest over time

An exception is only as good as its next review. Set a schedule, and also review one whenever the system changes: a control that worked last year may not apply after the server is migrated or the network is redesigned. When the reason disappears, for example the scanner is replaced, close the exception and fix the finding properly. The register should show exceptions as a separate group, with their expiry dates, so the number and age of accepted risks is visible to management. An organisation with ten dated and approved exceptions is in better shape than one with none on paper and ten hidden gaps in practice.

### In practice

Record the exception status in the register so the finding does not look unaddressed:

```powershell
$register = Import-Csv C:\Evidence\register.csv
($register | Where-Object ID -eq 'F-001').Status = 'Exception'
$register | Export-Csv C:\Evidence\register.csv -NoTypeInformation
```

`Import-Csv` reads the register into objects, the middle line changes one row, and `Export-Csv` writes the file back. Then write the exception itself as a short record kept with the evidence:

```text
Exception EX-001 for finding F-001 (SMB1 enabled on HQ-FS01)
Reason: The 2014 document scanner only supports SMB1. Replacement is budgeted for Q3.
Risk: SMB1 has known weaknesses and could be abused from the network.
Compensating controls: server isolated in the scanner VLAN; firewall rule allows
  only the scanner IP to port 445; access logged and reviewed monthly.
Approved by: Priya Raman, IT Director
Expires: 2027-09-30
```

Finally, prove the compensating control is real. A claim that a firewall rule exists is weak, so save its listing:

```powershell
Get-NetFirewallRule -DisplayName "Scanner SMB only" | Get-NetFirewallAddressFilter
```

The output shows the remote address the rule allows. If it shows `Any`, the control does not do what the exception says.

### Common mistakes

- Granting an exception with no expiry date or no named approver.
- Calling a weak or unrelated control "compensating" when it does not address the same risk.
- Never reviewing exceptions, so old ones stay open after the reason has gone.
- Hiding an exception from the assessor. A documented one reflects well on you.

### Key ideas

- An exception is a written, approved decision to leave a finding open for a stated time.
- It states the finding, the business reason, the risk, the approver and an expiry date.
- The approver has authority over the business impact and is not the person who would do the fix.
- A compensating control meets the intent of the requirement by another route and must be shown to work.
- Exceptions stay on the register and are reviewed on a schedule.

### Key terms

- **Exception**: a written approval to leave a finding open for a stated time.
- **Compensating control**: an alternative safeguard that covers the same risk when the required one cannot be applied.
- **Risk acceptance**: the decision by an accountable person to live with a risk.
- **Expiry date**: the date an exception must be reviewed or ended.

## Lesson 5: Remediation documentation

The assessor arrives in three weeks. They will not look at HQ-FS01 and decide by feel. They will read your documents, pick findings from the register, and ask to see proof for each: what was wrong, what changed, and how you know it worked. If the proof is not there, as far as the assessor is concerned the fix did not happen. **Remediation documentation** is the record that answers those questions. In this lesson you will learn what counts as evidence, how to capture it so it can be trusted, and how to organise a package an outsider can navigate alone.

### Evidence versus claims

**Evidence** is something that can be checked: the output of a command, an exported report, a GPO backup, a log entry, a signed approval. A sentence in an email saying "we fixed SMB1 on the file server" is a claim. Assessors treat claims as starting points and look for the evidence behind them. The difference is that evidence comes from the system or from a person with authority, and it carries a date.

For each finding, the evidence should answer five questions: what was the problem (the before), what was changed, what is the result (the after), when did it happen, and who did it. Showing only the after is a common weakness. If there is nothing from before the fix, nothing shows the problem ever existed, and nothing shows your own check can tell the difference.

### Capturing evidence that can be trusted

Prefer text output with a visible date over a cropped screenshot of one corner of a screen. Text can be searched, and a date inside the file is hard to dispute. If you do take screenshots, include the server name, the clock or date, and the whole relevant window. Evidence collected months before the assessment, or before a later change that might have undone the fix, is weak, so refresh it close to the assessment date as well as keeping the original before and after.

PowerShell has a built-in way to record a whole working session. `Start-Transcript` writes everything you type and everything the console prints to a text file, and `Stop-Transcript` ends it. A transcript of the before check, the fix and the after check is strong evidence because it shows the sequence as it happened.

### Showing that evidence was not changed

An assessor may reasonably ask how they know a file was not edited after the event. A cryptographic hash answers that. A hash such as SHA-256 is a fixed-length fingerprint calculated from a file's contents. Change one character in the file and the fingerprint changes completely. If you record the hashes of every evidence file when you collect them, and store that list somewhere separate and protected, you can show later that the files are unchanged. Anyone can recompute the hash of a file in the package and compare it with the list. A mismatch means the file is not the one you collected, which is exactly the property you want when the whole point of the package is to be believed. Hashing does not stop anyone changing a file, and it does not prove the contents were true in the first place. It only proves the file is the same as when you fingerprinted it.

### Organising the package

Evidence nobody can find is nearly as bad as no evidence. Use one folder per finding, named by its ID, plus a top-level index. The test is whether someone who has never seen your servers can find the proof for F-001 in under a minute. The package also holds the supporting documents: the assessment report, the baseline GPO report, the register, each exception with its approval, and a short summary of the risk that remains. Name files so they sort and explain themselves, such as `before-2027-01-12.txt` rather than `output1.txt`, and put the date inside the file as well, in case the name is changed when the file is copied. The index should say in a line or two what each file proves, so the assessor spends their time reading evidence, not hunting for it.

### Protecting the package

The package describes where your weaknesses were, so it is sensitive in itself. It contains hostnames, account names and configuration details. Store it in a location with restricted access and share it with the assessor deliberately. Never put passwords, keys or other secrets in it. Configuration exports sometimes contain them, so look before you send, and remove or redact anything that should not leave the company. Keep an access list for the folder, and record when and to whom the package was given. Once the audit is over, keep the package for as long as your retention policy says, because the next assessor will want to see what was true last time and whether the same findings came back.

### In practice

Capture finding F-001 as one transcript, in the order before, fix, after. The `Get-Date` lines timestamp each step:

```powershell
New-Item -ItemType Directory -Path C:\Evidence\F-001 -Force | Out-Null
Start-Transcript -Path C:\Evidence\F-001\transcript.txt
Get-Date
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
Set-SmbServerConfiguration -EnableSMB1Protocol $false -Force
Get-Date
Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol
Stop-Transcript
```

The file now shows `True` before and `False` after, with times. Next, fingerprint every evidence file and save the list:

```powershell
Get-ChildItem C:\Evidence -Recurse -File |
    Get-FileHash -Algorithm SHA256 |
    Select-Object Hash, Path |
    Export-Csv C:\Evidence\hashes.csv -NoTypeInformation
```

`Get-ChildItem -Recurse -File` lists every file in every sub-folder, `Get-FileHash` computes each SHA-256 value, and the last line saves hash and path. Copy `hashes.csv` somewhere separate afterwards, because it protects nothing if it can be edited alongside the files. Finally, lay the package out so it can be navigated, and write an `index.txt` that lists each finding, its status and where its proof lives:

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

### Key ideas

- Evidence is checkable and dated. A statement that something was fixed is only a claim.
- Each finding needs the before, the change, the after, the time and the person.
- Text exports and transcripts beat cropped screenshots, and fresh evidence beats old.
- Hashes show that files were not altered after collection.
- Organise by finding ID with an index, and protect the package like any sensitive document.

### Key terms

- **Evidence**: a checkable record that a control exists or a fix was made.
- **Evidence package**: the organised set of documents and exports given to an assessor.
- **Transcript**: a recording of a PowerShell session's commands and output.
- **Hash**: a fixed-length fingerprint of a file that changes if the file changes.
