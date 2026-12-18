# Module 98: Technical Documentation

When the only person who understands an environment leaves, the environment does not stop working. It stops being safe to change. Good technical documentation is what lets a new administrator pick up the work on day one instead of reverse-engineering it for months. This module teaches the five pieces of a handover set: standard operating procedures for routine tasks, network diagrams, system baselines, runbooks for outages, and the habit of keeping all of it current so it can be trusted.

## Lesson 1: Standard operating procedures

A **standard operating procedure (SOP)** is a written, repeatable set of steps for a routine task, such as creating a user, adding a printer or rotating a backup tape. Anyone with the right access should be able to follow it and get the same result.

### Key ideas
- SOPs are for tasks that happen **often** and must be done the **same way** every time. Rare, risky or investigative work belongs in a runbook instead (Lesson 4).
- Start with the tasks people actually perform. Look at the ticket queue: the five most common request types are the five SOPs to write first.
- A good SOP has a fixed shape: **purpose**, **who may perform it**, **prerequisites** (access, tools, approvals), **numbered steps**, **how to verify** it worked, and **what to do if it fails**.
- Write one action per step, in the order they happen, using the exact names learners will see on screen. "Open Active Directory Users and Computers" beats "go to AD".
- Include the **verification** step as a real check, such as a command whose output proves the result.
- Give each SOP an owner, a version number and a last-reviewed date so readers can judge whether to trust it.
- Link to the change process where it applies. A standard change that is pre-approved should say so in its SOP.

### In practice
- An SOP for creating a new user, abbreviated:

```text
SOP-001  Create a new user account
Owner:    Service desk lead        Version: 1.3        Reviewed: 2026-11-02
Needs:    Approved HR ticket, Account Operators rights
Steps:
  1. Open the HR ticket and note name, department and manager.
  2. In PowerShell run the New-ADUser command from the template below.
  3. Add the user to the department security group.
  4. Send the temporary password to the manager through the approved channel.
Verify:   Get-ADUser <name> -Properties MemberOf shows the department group.
If it fails: Check the error, then raise a ticket to the AD team.
```

- Keep commands in the SOP as complete, copy-ready text, with placeholders clearly marked:

```powershell
New-ADUser -Name "<Full Name>" -SamAccountName "<logon>" -Path "OU=Staff,DC=corp,DC=example,DC=com" -AccountPassword (Read-Host -AsSecureString "Temporary password") -ChangePasswordAtLogon $true -Enabled $true
```

- Ask someone who has never done the task to follow the SOP while you watch. Every place they hesitate is a missing step.

### Common mistakes
- Writing SOPs from memory and never testing them with a second person.
- Skipping the verification step, so a task is "done" when it is only attempted.
- Pasting real passwords, keys or tokens into the document. Reference the vault entry by name instead.
- Writing a long narrative instead of numbered steps.

### Key terms
- **SOP**: a documented, repeatable procedure for a routine task.
- **Prerequisite**: access or approval needed before starting.
- **Verification step**: a check that proves the task succeeded.
- **Document owner**: the person responsible for keeping a document correct.

## Lesson 2: Network diagrams

A **network diagram** is a picture of how sites, devices and links connect. When something breaks, it is the first thing a new administrator reaches for.

### Key ideas
- One diagram cannot serve every reader. Draw separate views: a **physical** view (sites, racks, cables, switches), a **logical** view (VLANs, subnets, routing, firewalls) and, where it matters, a view of **services** such as DNS, DHCP and AD sites.
- Keep each diagram at one level of detail. A site-to-site WAN map should not also show every wall port.
- Label what a person troubleshooting needs: device names, **IP addressing** and subnets, VLAN IDs, link speeds, and which interfaces connect to which.
- Use a consistent set of shapes and a **legend**, so a firewall always looks like a firewall.
- Show the **boundaries**: where the internet, the DMZ, the internal network and any cloud connections begin and end.
- Use the same device names as DNS, monitoring and the asset inventory. A diagram that calls a server "File1" when everything else calls it HQ-FS01 causes mistakes.
- Date every diagram and record who drew it. An undated diagram cannot be trusted.
- Never publish more detail than needed in a place everyone can read. Diagrams with full addressing are sensitive; store them with the access controls the rest of the IT wiki uses.

### In practice
- A logical diagram shown as text, as a quick sketch before drawing it properly:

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

- Pull facts from the systems rather than from memory. For example, list the interfaces and addresses of a server:

```powershell
Get-NetIPConfiguration | Select-Object InterfaceAlias, IPv4Address, IPv4DefaultGateway, DNSServer
```

- Store the editable source file (not just an exported image) so the next person can update it.

### Common mistakes
- Drawing one giant diagram that nobody can read.
- Leaving off the legend, dates or device names.
- Documenting how the network was meant to look rather than how it is.
- Saving only a screenshot, so the diagram cannot be edited.

### Key terms
- **Physical diagram**: shows devices, racks and cabling.
- **Logical diagram**: shows subnets, VLANs, routing and traffic flow.
- **Legend**: the key that explains the symbols and colours.
- **Source file**: the editable version of a diagram.

## Lesson 3: System baselines

A **system baseline** records what a server or workstation looks like when it is healthy and correctly configured. It answers two questions later: "what should this be?" and "what changed?"

### Key ideas
- A baseline has two parts. The **configuration baseline** lists settings: operating system and version, roles and features, important services, patch level, local groups, and firewall rules. The **performance baseline** lists normal behaviour: typical CPU, memory, disk and network use.
- Capture it when the system is **known good**, such as right after build or after a successful change, and again after significant changes.
- Record the **owner**, purpose, criticality, location, IP address, backup schedule and the people to call. These turn a server from a name into something someone can support.
- Prefer **exported, machine-readable** data to hand-typed lists. A script can produce the same record every time, and two exports can be compared.
- Link a baseline to the **security baseline** or hardening standard it follows, and note approved exceptions with reasons.
- Store configuration data, not secrets. Never write passwords, keys or recovery keys into a baseline sheet.

### In practice
- Collect the core facts for a server sheet:

```powershell
Get-ComputerInfo | Select-Object CsName, OsName, OsVersion, OsBuildNumber, CsDomain
Get-WindowsFeature | Where-Object Installed | Select-Object Name
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -eq 'Running' } | Select-Object Name
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10
```

- Save the output to a dated file, and compare two exports later:

```powershell
Get-WindowsFeature | Where-Object Installed | Select-Object -ExpandProperty Name | Out-File .\HQ-FS01-features-2026-12.txt
Compare-Object (Get-Content .\HQ-FS01-features-2026-09.txt) (Get-Content .\HQ-FS01-features-2026-12.txt)
```

- For performance, sample counters during a normal busy period and note the averages and peaks, for example with `Get-Counter '\Processor(_Total)\% Processor Time'`.

### Common mistakes
- Taking the baseline after the server is already misbehaving.
- Recording settings once and never updating the sheet after changes.
- Leaving out ownership and dependencies, so nobody knows who to call.
- Storing secrets in the same document as the configuration.

### Key terms
- **Baseline**: a record of known-good configuration or performance.
- **Configuration drift**: gradual, undocumented difference from the baseline.
- **Server sheet**: the one-page summary of a system's identity and settings.
- **Exception**: an approved, documented departure from the standard.

## Lesson 4: Runbooks

A **runbook** is a step-by-step guide for handling a specific situation, usually an outage or alert, written so that a tired person at 3 a.m. can follow it.

### Key ideas
- An SOP describes routine work. A runbook describes **what to do when something goes wrong**. Write runbooks for the outages most likely to happen and most costly when they do.
- Begin with the **symptom** the responder sees, such as "Users cannot log on" or "Backup job failed", not with a theory about the cause.
- A runbook has **triage** first: how to confirm the problem, how wide it is, and how to tell it from look-alikes.
- Then **diagnosis** steps in order from cheapest and safest to most invasive, each with the expected result and what to do next. Branches should be clear: if X, go to step 5; if Y, go to step 8.
- Include **fix** steps, a **verification** step, and an **escalation** path: who to contact, when, and with what information.
- Mark **dangerous** steps, such as seizing a FSMO role or restoring over production, with a warning and a required approval.
- Link to monitoring dashboards, log locations and related SOPs so the responder is not searching.

### In practice
- A runbook skeleton for "Users cannot sign in":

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

- Run the runbook as a **drill** in a lab or test window. Gaps and wrong commands show up quickly.
- After every real incident, update the runbook with what actually worked.

### Common mistakes
- Writing runbooks that explain theory instead of giving steps.
- Leaving out the expected output, so the responder cannot tell if a step succeeded.
- Burying the escalation contacts at the end, or leaving out phone numbers and hours.
- Never testing the runbook until a real outage.

### Key terms
- **Runbook**: step-by-step guidance for a specific incident or task under pressure.
- **Triage**: quickly confirming and sizing the problem.
- **Escalation path**: who to involve and when.
- **Drill**: a practice run of a runbook.

## Lesson 5: Keep documentation current

Documentation that is wrong is worse than none, because people act on it. The last lesson is about making accuracy a habit, not a project.

### Key ideas
- Documents go stale because nobody owns them. Give every document an **owner**, a **version**, a **last reviewed** date and a **review interval**, such as every six months for runbooks.
- Put documentation **where people already look**: a shared IT wiki or repository with search, access controls, backups and a history of changes. Avoid files scattered across personal drives.
- Make updating part of the **change process**: a change is not closed until the affected SOPs, diagrams and baselines are updated or confirmed unchanged.
- Fix documentation immediately when you find an error. A short "report a problem" link on each page lowers the effort.
- Use **templates** so documents share the same layout, and **naming conventions** so they can be found: for example `SOP-001`, `RB-003`, `HQ-FS01`.
- Review for **accuracy and sensitivity**. Keep secrets in a password vault, and limit who can read diagrams and runbooks that expose detail attackers would value.
- Automate what you can. Scheduled exports of configuration and inventory keep baselines fresh without anyone remembering.
- A **handover** check: ask someone new to the team to complete a task using only the documentation. What they cannot do shows what is missing.

### In practice
- A simple review register:

```text
Document    Owner        Last reviewed   Next review
SOP-001     S. Okafor    2026-11-02      2027-05-02
RB-003      M. Haddad    2026-10-15      2027-04-15
NET-LOGICAL J. Lee       2026-09-30      2027-03-30
```

- Find documents overdue for review, if they live in a folder, with a script:

```powershell
Get-ChildItem \\fs01\ITWiki -Recurse -File | Where-Object LastWriteTime -lt (Get-Date).AddMonths(-6) | Select-Object FullName, LastWriteTime
```

- Add a line to your change template: "Documentation updated: SOP / diagram / baseline / runbook / none needed".

### Common mistakes
- Treating documentation as a one-time deliverable that ends at handover.
- Keeping several copies in different places, so nobody knows which is right.
- Leaving out the review date, so stale pages look current.
- Putting passwords or keys into wiki pages.

### Key terms
- **Document owner**: the person accountable for accuracy.
- **Review interval**: how often a document must be rechecked.
- **Version history**: the record of changes to a document.
- **Handover**: transferring responsibility along with the knowledge to carry it out.
