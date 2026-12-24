# Module 98: Technical Documentation

When the only person who understands an environment leaves, the environment does not stop working. It stops being safe to change. Good technical documentation is what lets a new administrator pick up the work on day one instead of reverse-engineering it for months. This module teaches the five pieces of a handover set: standard operating procedures for routine tasks, network diagrams, system baselines, runbooks for outages, and the habit of keeping all of it current so it can be trusted.

Throughout the module we follow one small company, Corp Example, which has a head office with two domain controllers (DC01 and DC02) and a file server called HQ-FS01, plus a branch office. A new administrator joins on Monday and the previous one has already left. What would that person need on their desk to be useful by Tuesday?

## Lesson 1: Standard operating procedures

Every IT team has tasks that come up again and again: creating an account for a new starter, adding a printer, resetting a locked-out user, rotating a backup. If each person does these from memory, each person does them slightly differently, and the differences cause trouble later. One administrator puts new users in the wrong group, another forgets to tell the manager the temporary password. A **standard operating procedure (SOP)** fixes this. It is a written, repeatable set of steps for a routine task, written so that anyone with the right access can follow it and get the same result. By the end of this lesson you should be able to decide which tasks deserve an SOP, write one with a proper structure, and test it.

### Which tasks deserve an SOP

An SOP is for work that is frequent and that must come out the same each time. It is not for rare or risky work, where the person needs to investigate and make judgement calls as they go. That kind of work belongs in a runbook, which you meet in Lesson 4. The difference matters because the two documents read differently. An SOP says "do these six steps". A runbook says "here is how to tell what is wrong, and what to try first".

You do not need to guess which SOPs to write first. Your ticket system already knows. Sort the last three months of tickets by type and look at the five most common requests. At Corp Example they are new user, leaver, password reset, new shared mailbox and access to a shared folder. Those five SOPs will save more time than fifty on obscure subjects, and because they are routine, a new administrator can start using them straight away.

### The shape of a good SOP

A useful SOP has the same parts every time, so readers know where to look. It states the **purpose**, so a reader can tell in one line whether this is the right document. It says **who may perform it**, because some tasks need particular rights. It lists the **prerequisites**: the access, tools and approvals needed before step 1, for example "approved HR ticket". Then come the **numbered steps**, followed by a **verification** and a **failure path**: what to do if the task did not work.

The steps themselves need care. Write one action per step, in the order they happen. Use the exact names the reader will see on screen. "Open Active Directory Users and Computers" is something a person can follow; "go to AD" assumes knowledge the reader may not have. If a step uses a command, give the full command, ready to copy, with the parts the reader must change clearly marked, for example in angle brackets. Avoid narrative paragraphs. A person following instructions with one eye on the screen cannot find step four in the middle of a block of prose.

The verification step is the part most often left out, and it is the part that turns "I tried" into "it is done". A good verification is a check with a result the reader can recognise, such as a command whose output should contain the group name. Without it, a task is only attempted.

### Making an SOP trustworthy

A reader decides whether to follow a procedure by deciding whether to trust it, so give every SOP an **owner**, a **version number** and a **last-reviewed date** at the top. The owner is the person who answers questions about it and fixes it when it is wrong. The date lets a reader notice that a procedure written for Windows Server 2016 is being used on a different system. If the task normally needs a change approval, say what applies. A **standard change** that has been pre-approved by the change process should say so in its SOP, so that nobody raises a request for something that never needed one.

The best test of an SOP is to give it to someone who has never done the task and watch them follow it without helping. Every place where they hesitate, ask a question or open another window is a missing step. Fix the document, not the person, and test again. You will be surprised how many steps the author carried in their head.

Finally, never put real passwords, keys or tokens into an SOP. Documents get copied, emailed and printed. Refer to the entry in the password vault by name instead: "retrieve the temporary-password rule from the vault entry IT-NewStarter".

### In practice

At Corp Example, the most common ticket is a new starter, so SOP-001 covers creating a user account. Here is its shape, shortened:

```text
SOP-001  Create a new user account
Owner:    Service desk lead        Version: 1.3        Reviewed: 2026-11-02
Needs:    Approved HR ticket, Account Operators rights
Steps:
  1. Open the HR ticket and note name, department and manager.
  2. In PowerShell run the New-ADUser command from the template below.
  3. Add the user to the department security group.
  4. Send the temporary password to the manager through the approved channel.
Verify:   Get-ADUser <logon> -Properties MemberOf shows the department group.
If it fails: Check the error, then raise a ticket to the AD team.
```

Step 2 refers to a template, and the template belongs in the same document so the reader never has to search for it:

```powershell
New-ADUser -Name "<Full Name>" -SamAccountName "<logon>" -Path "OU=Staff,DC=corp,DC=example,DC=com" -AccountPassword (Read-Host -AsSecureString "Temporary password") -ChangePasswordAtLogon $true -Enabled $true
```

`New-ADUser` creates the account. `-Path` names the organizational unit that will hold it, written as a distinguished name. `Read-Host -AsSecureString` makes PowerShell ask for the password and keep it hidden, so the password is never typed into the command line or saved in history. `-ChangePasswordAtLogon $true` forces the user to choose their own password at first sign-in, and `-Enabled $true` turns the account on, because a new account created this way is otherwise disabled. Each of these options exists for a reason, and a good SOP says so in a short note, so the next administrator does not "simplify" the command by deleting one.

The verification in the SOP asks for the group membership to be listed. If that command shows nothing, the reader knows step 3 failed, and the failure path tells them what to do next.

### Common mistakes

- Writing SOPs from memory and never testing them with a second person.
- Skipping the verification step, so a task is "done" when it is only attempted.
- Pasting real passwords, keys or tokens into the document instead of naming the vault entry.
- Writing a long narrative instead of numbered steps.
- Writing an SOP for a rare or dangerous task that really needs investigation, which is a runbook's job.

### Key ideas

- An SOP is a written, repeatable procedure for a routine task that must be done the same way every time.
- Start with the most common ticket types, not with the tasks that seem most interesting.
- A good SOP has a purpose, who may perform it, prerequisites, numbered steps, a verification and a failure path.
- Each step is one action using the names seen on screen, and commands are complete and ready to copy.
- Every SOP has an owner, a version and a review date, and is tested by someone who has never done the task.
- Secrets never appear in an SOP; it points to the vault.

### Key terms

- **SOP**: a documented, repeatable procedure for a routine task.
- **Prerequisite**: access or approval needed before starting.
- **Verification step**: a check that proves the task succeeded.
- **Document owner**: the person responsible for keeping a document correct.
- **Standard change**: a low-risk, repeatable change that is pre-approved by the change process.

## Lesson 2: Network diagrams

Imagine the branch office loses contact with head office on a Friday afternoon. The new administrator has to work out what sits between the two sites: which firewall, which link, which switch. Without a picture, they must log in to each device and piece the layout together from configuration files, while users wait. A **network diagram** is a drawing of how sites, devices and links connect, and during an outage it is the first thing anyone reaches for. This lesson explains how to draw diagrams that help in that moment, and why one big diagram usually helps nobody.

### One diagram cannot serve every reader

People ask different questions of a network. An engineer fitting a new switch needs to know which rack and port. A person chasing a routing problem needs subnets and gateways and does not care about racks. Someone planning an office move needs to see which services each site depends on. A single drawing that tries to answer all of these becomes unreadable, so draw separate **views** of the same network.

A **physical diagram** shows devices, racks, cables and ports: what you could touch. A **logical diagram** shows how traffic is organised: VLANs, subnets, routers, firewalls and the paths between them. Where it matters, add a **services view** showing things that other systems depend on, such as DNS, DHCP and the Active Directory sites that tell computers which domain controller to use. Each view stays at one level of detail. A map of the wide area network between sites should show sites and links, and should not also list every wall socket in the head office.

### What to put on it

Think about the person using the diagram at 2 a.m. They need labels they can match against what they see on a screen. For each device, give its **name**, and for each link, give the **addresses** and **speeds** involved. Show IP subnets in CIDR notation (for example 10.10.20.0/24), VLAN numbers, and, on a physical diagram, which interface connects to which. For links to the outside world, show the provider and the public address.

Use the same names everywhere. If the diagram calls a server "File1", the monitoring system calls it HQ-FS01 and the asset inventory calls it FS-HQ-001, then every conversation about it starts with "do you mean...". Pick one naming convention, apply it in DNS, monitoring, inventory and diagrams, and treat a mismatch as a bug.

A diagram also needs the same symbols to mean the same things, so include a **legend**: a small key saying which shape is a firewall, which colour is a trunk link, which dashed line is a VPN. Show the **boundaries** too: where the internet ends and the DMZ (a separate zone for servers that face the internet) begins, where the internal network starts, and where connections to the cloud come in. Many of the most serious faults and breaches happen at a boundary, so a reader should be able to see exactly where each one lies.

A diagram earns its keep when you use it to trace a fault. Take the Friday problem again: users at the branch cannot reach HQ-FS01. Put a finger on the branch, follow the line through the branch firewall, across the VPN, through the head office firewall and the core switch to the servers' VLAN, and at each hop ask whether that device or link could be the cause. The drawing turns a vague complaint into a short list of places to test, and the checks can be done in order. If the diagram cannot support that exercise, because a hop is missing or a link is unlabelled, it needs work before the next outage, not during it.

### Keep it true and keep it safe

A diagram is only as good as its accuracy, so draw what the network is, not what it was meant to be. The easiest way to be accurate is to take facts from the systems themselves instead of from memory or from the previous diagram. Also write the **date** on the diagram and the name of the person who drew it. An undated diagram might be five years old, and nobody can tell.

Store the **source file**, the editable version, as well as any exported picture. A screenshot of a diagram cannot be corrected; the next person has to redraw the whole thing, and often does not, so the error stays.

Finally, remember that a complete diagram is a map for an attacker as well. A diagram with every address, firewall and VPN endpoint is sensitive. Keep it in a location with access controls, not on a page that every employee or contractor can read, and share a simplified version where a wider audience needs one.

### In practice

Before drawing anything formally, many administrators sketch the logical layout in plain text, which is quick and easy to paste into a ticket. For Corp Example:

```text
Internet -- [FW-HQ 203.0.113.2] -- DMZ 10.10.50.0/24 (WEB01)
                 |
            [CORE-SW1]
        VLAN 10  Servers  10.10.10.0/24  (DC01, DC02, HQ-FS01)
        VLAN 20  Staff    10.10.20.0/24  (DHCP from DC01)
        VLAN 30  Voice    10.10.30.0/24
                 |
        site-to-site VPN -- [FW-BR1] -- Branch 10.20.0.0/16
```

Read it from the top. The internet reaches the firewall FW-HQ, which has a public address (203.0.113.2 is a documentation address reserved for examples). Behind the firewall is a DMZ holding the public web server WEB01, and the core switch connects the internal VLANs. The branch is reached over a VPN. A new administrator can now answer the Friday question: between the sites sit CORE-SW1, FW-HQ, the VPN and FW-BR1.

When you check what a server really has, ask it:

```powershell
Get-NetIPConfiguration | Select-Object InterfaceAlias, IPv4Address, IPv4DefaultGateway, DNSServer
```

`Get-NetIPConfiguration` lists each network interface with its addresses, default gateway and DNS servers. Selecting those properties gives a compact table you can compare with the diagram. If the diagram says HQ-FS01 is at 10.10.10.21 and the command says 10.10.10.45, one of them is wrong, and now you know to find out which.

### Common mistakes

- Drawing one giant diagram that nobody can read.
- Leaving off the legend, the date or the device names.
- Documenting how the network was meant to look instead of how it is.
- Saving only a screenshot, so the diagram cannot be edited.
- Using names that differ from DNS, monitoring and the inventory.
- Placing a fully detailed diagram where every employee can open it.

### Key ideas

- Draw separate views, such as physical, logical and services, each at one level of detail.
- Label devices, interfaces, subnets, VLAN IDs, link speeds and boundaries so a troubleshooter can match them to what they see.
- Use the same device names as DNS, monitoring and the inventory, and explain symbols in a legend.
- Take facts from the systems, and date every diagram with the name of its author.
- Keep the editable source file, and protect detailed diagrams as sensitive.

### Key terms

- **Physical diagram**: shows devices, racks and cabling.
- **Logical diagram**: shows subnets, VLANs, routing and traffic flow.
- **DMZ**: a separate network zone for servers that must be reachable from the internet.
- **Legend**: the key that explains the symbols and colours.
- **Source file**: the editable version of a diagram.

## Lesson 3: System baselines

A server is running slowly and you are asked, "is that normal?" Nobody can answer unless someone wrote down what normal looks like. A second question is just as common: "what changed?" A server worked on Monday and does not on Wednesday, and several people had access in between. A **system baseline** is a record of what a server or workstation looks like when it is healthy and correctly configured. It lets you compare today against a known-good starting point. In this lesson you will learn what goes into a baseline, when to capture it and how to make it comparable.

### Two kinds of baseline

The first kind is the **configuration baseline**: what the system is. It lists the operating system and version, the installed roles and features, the services that should be running, the patch level, the local administrators, and important firewall rules. If someone later installs a role or adds an account to the Administrators group, a comparison with the configuration baseline shows it.

The second kind is the **performance baseline**: how the system behaves. It records typical processor use, memory use, disk activity and network traffic during normal working hours. "The CPU is at 80 percent" means nothing alone. If the baseline says that HQ-FS01 normally sits at 15 percent and rises to 40 on Monday mornings, 80 percent is a real warning. If the baseline says the same server is always at 75 percent, it is not.

### When to capture it

Capture a baseline when the system is **known good**: right after it is built and tested, and again after any significant change that was verified as working. This is the key rule, and it is the most often broken. A baseline taken while the server is already misbehaving is a record of the problem, and it will teach the next person that the problem is normal.

Performance numbers need a sensible sample. Measure during an ordinary busy period and an ordinary quiet one, not during an upgrade or a backup, and record averages and peaks, since the peaks often explain complaints.

Different roles have different normal behaviour, so baseline each kind of server separately. A file server is dominated by disk and network activity, a domain controller by authentication requests during the morning sign-in rush, and a database server by memory. Record the measurements that matter for the role, and note the time of day, since a number without a time cannot be compared.

### Beyond settings: identity and ownership

A server sheet that lists only settings tells you what the system is but not what it is for. Add the information that makes it supportable: the **owner**, the purpose, how critical it is, where it physically or virtually lives, its IP address, its backup schedule, and the people to call. When HQ-FS01 fails, the first questions are "who uses it?" and "who do I tell?", and neither answer is found in a service list.

Link the baseline to the **security baseline** or hardening standard that the system should follow, and record any **exception**, which is an approved departure from the standard, with the reason and who approved it. Otherwise a deliberate exception looks like a mistake, and someone will "fix" it.

One caution: a baseline holds configuration, not secrets. Do not record passwords, private keys or disk-encryption recovery keys in it. These belong in a vault with its own access controls.

A baseline is most valuable during an incident. Suppose HQ-FS01 starts to respond slowly on a Wednesday. With a baseline you can check three things within minutes: does the processor, memory or disk activity differ from normal, has any role, service or update appeared since the last export, and is the machine still doing the job it was built for? Without one, you are guessing, and every unusual-looking setting becomes a suspect even though it may have been there for years. The same record also helps when you rebuild a failed server, because it lists exactly what the replacement must have.

### Make it exportable and comparable

A baseline typed into a spreadsheet by hand is slow to produce and different every time. Prefer **exported, machine-readable** data produced by a script. The same script run twice produces the same layout, and two outputs can be compared automatically, which is how **configuration drift**, the slow, undocumented gap between what a system is and what it was meant to be, is caught. Run the script on a schedule and you have a baseline that never goes out of date.

### In practice

PowerShell can collect the facts for a server sheet. These commands are typical:

```powershell
Get-ComputerInfo | Select-Object CsName, OsName, OsVersion, OsBuildNumber, CsDomain
Get-WindowsFeature | Where-Object Installed | Select-Object Name
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -eq 'Running' } | Select-Object Name
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
```

The first line records identity: the computer name, the operating system, its version and build number, and the domain. The second lists installed roles and features (`Get-WindowsFeature` works on Windows Server). The third lists services set to start automatically that are currently running, which are the services you expect. The fourth shows the ten most recently installed updates, newest first.

Save the output to a dated file, so that next quarter you can compare it with a new export:

```powershell
Get-WindowsFeature | Where-Object Installed | Select-Object -ExpandProperty Name | Out-File .\HQ-FS01-features-2026-12.txt
Compare-Object (Get-Content .\HQ-FS01-features-2026-09.txt) (Get-Content .\HQ-FS01-features-2026-12.txt)
```

`Compare-Object` prints each line that appears in only one of the two files. The side indicator `<=` means it was in the September file only, and `=>` means it appears only in the December file. If the output shows `=> Telnet-Client`, somebody installed a Telnet client on HQ-FS01 between September and December, and you can ask why. No output means the two lists are identical.

For performance, sample a counter during a normal busy period and keep the average and the peak:

```powershell
Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 5 -MaxSamples 12
```

This takes twelve samples five seconds apart, a one-minute view of processor use. For a real baseline you would sample over a longer period, but the principle is the same: record normal before you need it.

### Common mistakes

- Taking the baseline after the server is already misbehaving.
- Recording settings once and never updating the sheet after changes.
- Leaving out ownership and dependencies, so nobody knows who to call.
- Typing the baseline by hand, so two baselines cannot be compared.
- Storing secrets in the same document as the configuration.
- Not recording approved exceptions, so deliberate settings look like errors.

### Key ideas

- A baseline is a known-good record, in two parts: configuration (what the system is) and performance (how it normally behaves).
- Capture it when the system is healthy and again after each verified change.
- Add ownership, purpose, criticality, backup details and contacts, plus approved exceptions to the hardening standard.
- Use scripts to export the data so baselines can be compared and drift can be found.
- Keep secrets out of baselines.

### Key terms

- **Baseline**: a record of known-good configuration or performance.
- **Configuration drift**: gradual, undocumented difference from the baseline.
- **Server sheet**: the one-page summary of a system's identity and settings.
- **Exception**: an approved, documented departure from the standard.
- **Performance counter**: a measured value, such as processor use, that Windows records and tools can sample.

## Lesson 4: Runbooks

At 3 a.m. the phone rings: users cannot sign in. The person answering is half asleep, might not have worked on this system before, and is under pressure. What helps most is a short, clear document that says what to check first, what the answers mean and who to call. A **runbook** is a step-by-step guide for handling a specific situation, usually an outage or an alert, written so that a tired person can follow it. This lesson explains how a runbook differs from an SOP, how to structure one so it works under pressure, and how to prove that it does.

### Runbook or SOP?

An SOP describes routine work in which the steps are known in advance. A runbook describes **what to do when something goes wrong**, which is different in a way that shapes the whole document. Problems have symptoms, and the cause is not known when the document is opened. So a runbook is organised around the symptom. Its title is what the responder sees ("Users cannot sign in to the domain", "Backup job failed"), not a theory about the cause such as "Domain controller replication failure", which the responder cannot know yet.

You cannot write a runbook for every possible failure. Choose the ones that are most likely to happen and most costly when they do, and use the incident history to decide. If a particular alert fires every month, it needs a runbook.

### The structure of a runbook

A good runbook moves through five stages. **Triage** comes first: how to confirm the problem is real, how widespread it is, and how to tell it from a look-alike. Asking "is it one site or all of them?" in the first minute can change the whole response.

**Diagnosis** follows. List the checks in order, from cheapest and safest to most invasive, and give each one an expected result and a next step: "if X, go to step 5; if Y, go to step 8". Without expected output, a responder cannot tell whether a check passed. After that comes the **fix**, then a **verification** that proves the service is restored for real users and not just in the console, and finally the **escalation path**: whom to call, after how long, and what information to give them. Put the escalation near the top as well as the bottom. If the responder is out of their depth, they should not have to read to the end to find out who can help.

Some steps are dangerous: seizing a flexible single master operation (FSMO) role in Active Directory, restoring over a production database, or deleting a stale entry. Mark these clearly with a warning and say what approval or confirmation is needed first. A tired person who sees a command in a list may run it, so a runbook has to say "stop and confirm before this step".

Link to what the responder needs: the monitoring dashboard, the location of logs, related SOPs and the network diagram. Every minute spent searching for them is a minute of outage.

Write for the reader's state of mind. Under pressure people skim, so keep each step short, start it with a verb, and put the command on its own line. Spell out names in full, because abbreviations that are obvious to the author may mean nothing to an on-call colleague from another team. Avoid steps that say "check the logs" without saying which log, on which server, and what a bad entry looks like. If a step can be followed only by someone who already knows the answer, it is not yet a step.

### Testing and improving runbooks

A runbook that has never been run is a guess. The only way to find the wrong command, the missing step or the old server name is to use it. Run each important runbook as a **drill** in a lab or a test window, and have someone other than the author carry it out. Treat everything that goes wrong as a fix for the document.

Real incidents are the other source of improvement. After each incident, ask what the runbook said, what the responder actually did, and what worked. Then update the runbook so that next time the answer is on the page. This is also where a **blameless** attitude helps: the goal is to correct the document, not to criticise the person who found it lacking.

### In practice

Here is a runbook for the 3 a.m. call at Corp Example:

```text
RB-003  Users cannot sign in to the domain
Symptom:   Multiple users report "no logon servers available" or slow logons.
Impact:    All staff; priority High.
Triage:
  1. Is it one site or all? Ask two users at different sites.
  2. From a client: nltest /dsgetdc:corp.example.com
Diagnose:
  3. Are DC01 and DC02 up? Test-Connection DC01, DC02
  4. Is DNS answering? Resolve-DnsName corp.example.com -Server 10.10.10.11
  5. Do domain controllers pass? dcdiag /q   (run on a DC)
Fix:      Restart the failed service, or fail over per the DC recovery SOP.
Verify:   A test user signs in from a workstation at each site.
Escalate: AD on-call (page after 15 minutes), then the IT Director.
```

Each command has a job. `nltest /dsgetdc:corp.example.com` queries DNS for the domain's domain controllers and contacts them to check they respond, so a failure here shows the client cannot locate or reach one at all. `Test-Connection` sends network pings to DC01 and DC02 to see whether they are alive. `Resolve-DnsName ... -Server` asks one specific DNS server for the domain name, which tests the service that clients depend on to find domain controllers. `dcdiag /q` runs the domain controller diagnostics and, with `/q` (quiet), prints only error messages, so silence means no test reported an error. A good runbook adds the expected result next to each step, such as "step 4 should return the addresses of DC01 and DC02", so the responder knows whether to move on.

After a real outage where step 4 turned out to be the problem because a stale DNS record pointed to a retired server, add that to the runbook: "if the answer includes 10.10.10.9, the old record is back; see SOP-014".

### Common mistakes

- Writing theory instead of steps a person can follow under pressure.
- Leaving out expected output, so the responder cannot tell if a step succeeded.
- Burying the escalation contacts at the end, or leaving out phone numbers and hours.
- Putting dangerous commands in the list without a warning or an approval step.
- Never testing the runbook until a real outage.
- Organising the runbook around causes instead of symptoms.

### Key ideas

- A runbook handles something going wrong and is organised around the symptom the responder sees.
- Its stages are triage, diagnosis ordered from safe to invasive, fix, verification and escalation, with branches and expected results.
- Dangerous steps carry a warning and a required approval.
- Links to dashboards, logs, SOPs and diagrams save time.
- Drills and incident reviews are how a runbook gets correct.

### Key terms

- **Runbook**: step-by-step guidance for a specific incident or task under pressure.
- **Triage**: quickly confirming and sizing the problem.
- **Escalation path**: who to involve and when.
- **Drill**: a practice run of a runbook.
- **FSMO role**: one of the special Active Directory roles held by a single domain controller at a time.

## Lesson 5: Keep documentation current

A runbook that names a server retired last year, or a diagram that lacks the new branch link, is worse than no document at all, because people trust it and act on it. Most documentation does not start out wrong; it becomes wrong, a little at a time, as the environment changes and the document does not. This last lesson is about making accuracy a habit built into daily work, instead of a project that ends at handover. You will learn who should own documents, where they should live, how changes keep them fresh and how to check that the whole set actually works.

### Why documentation goes stale

The cause is almost always the same: nobody is responsible. A document written by a project team for a launch has no owner after the launch, and the first person to notice an error assumes someone else will fix it. Add the effort of finding the file, opening the editor and getting the change approved, and the error stays.

So the first fix is ownership. Every document needs a named **owner**, a **version**, a **last reviewed** date and a **review interval**, which is how often it must be checked even if nobody has reported a problem. Runbooks and SOPs might be reviewed every six months and network diagrams every quarter. A review does not have to mean rewriting; "reviewed, still correct" with a new date is a perfectly good outcome, and it is what tells a reader that the document can be trusted.

### Put it where people look

Documentation scattered across personal drives, email attachments and old shares will not stay current, because nobody knows which copy is right. Use one shared place, such as an IT wiki or a document repository, with a search function, access controls, backups and a **version history** that records who changed what and when. A history lets you undo a bad edit and shows how a procedure has developed.

Use **templates** so SOPs, runbooks and server sheets look the same, and **naming conventions** so documents can be found: SOP-001, RB-003, HQ-FS01. A reader who knows the naming scheme can often guess the right document name without searching.

Because the repository holds material that would help an attacker, such as network layouts, recovery steps and system names, apply the same care as to any sensitive data: restrict access to those who need it, and keep secrets in a password vault, not in pages.

Not every document has the same value, so spend review effort where a wrong page does the most harm. A runbook used in a live outage and a network diagram used to plan changes should be reviewed more often than a rarely used how-to for an old printer model.

### Tie documents to change

The most reliable way to keep documents correct is to attach their updates to the work that makes them wrong. In your **change process**, a change is not complete until the documents it affects have been updated or confirmed unchanged. Add a line to the change record: "Documentation updated: SOP / diagram / baseline / runbook / none needed". If you install a new firewall, the diagram is part of the change. If DC02 is replaced, the baseline and the runbook that name it are part of the change. This turns documentation from a favour into a step of the job.

Make correcting a page easy for everybody. Someone who finds a wrong command in a runbook should be able to fix it, or at least flag it, in under a minute, with a "report a problem" link on each page. If it takes a meeting, they will say nothing.

Automation also helps. A scheduled script that exports the installed roles, addresses and software lists each month keeps baselines and inventories fresh without anybody remembering. People can then spend their time on what scripts cannot do, such as explaining why a setting is the way it is.

### Testing the whole set

You can read documents for a year and not learn whether they work. The real test is a **handover** exercise. Ask someone new to the team, or someone from another team, to complete a real task using only the documentation: create a user, restore a file, find the path between the branch and head office. Watch, and do not help. Every point where they get stuck shows what is missing, and every correction you make is worth more than another page of text. Repeat this whenever a new person joins; it is the cheapest accuracy check there is.

### In practice

A simple review register is enough to start. It makes owners and dates visible, and anything past its date is easy to spot:

```text
Document    Owner        Last reviewed   Next review
SOP-001     S. Okafor    2026-11-02      2027-05-02
RB-003      M. Haddad    2026-10-15      2027-04-15
NET-LOGICAL J. Lee       2026-09-30      2027-03-30
```

If the documents are files in a folder, you can also find the ones that nobody has touched for a while:

```powershell
Get-ChildItem \\fs01\ITWiki -Recurse -File | Where-Object LastWriteTime -lt (Get-Date).AddMonths(-6) | Select-Object FullName, LastWriteTime
```

`Get-ChildItem -Recurse -File` lists every file under the folder, `Where-Object` keeps those last written more than six months ago, and `Select-Object` shows the path and date. The result is a list of documents to review, not a list of wrong documents: some stable procedures are correctly unchanged. For each one, the owner confirms it and updates the review date.

Add the "Documentation updated" line to the change template, and put the register in the team's monthly meeting. Ten minutes a month on overdue reviews costs far less than one outage caused by a wrong runbook.

### Common mistakes

- Treating documentation as a one-time deliverable that ends at handover.
- Keeping several copies in different places, so nobody knows which is right.
- Leaving out the review date, so stale pages look current.
- Putting passwords or keys into wiki pages.
- Closing a change without checking which documents it made wrong.
- Never asking a newcomer to try the documents.

### Key ideas

- Stale documents come from missing ownership, so every document has an owner, version, review date and interval.
- Keep one shared, searchable, access-controlled home with history, templates and naming conventions.
- Make updating documents a required step of the change process, and make reporting errors easy.
- Automate exports of configuration and inventory so baselines stay fresh.
- Test the set with a handover exercise, in which a newcomer completes a task using only the documents.

### Key terms

- **Document owner**: the person accountable for accuracy.
- **Review interval**: how often a document must be rechecked.
- **Version history**: the record of changes to a document.
- **Handover**: transferring responsibility along with the knowledge to carry it out.
- **Change process**: the controlled way of requesting, approving and recording changes to systems.
