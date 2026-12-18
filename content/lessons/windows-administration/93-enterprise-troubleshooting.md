# Module 93: Enterprise Troubleshooting

Small problems have one cause and one fix. Enterprise outages rarely do. When logins, file shares and the intranet all fail on the same Monday morning, the services depend on one another, and the first failure hides behind a dozen loud ones. This module teaches you to handle an outage that touches many systems: map the dependencies, separate symptoms from causes, find the root cause in recent changes, escalate to the right people with the right facts, write a blameless postmortem, and practise a repeatable method until it becomes a habit.

## Lesson 1: Multi-system outages

A multi-system outage is several services failing at once. The most important early move is to stop treating each complaint as its own ticket and ask what they have in common.

### Key ideas
- Services depend on each other. Almost everything in a Windows environment depends on **DNS** (finding servers), **Active Directory** (authentication) and the **network** (reaching them). When one of these fails, many services appear to fail.
- Look for the **shared dependency**. If logins, file shares and an intranet site all break together, ask what all three use: name resolution, a domain controller, a certificate, a time source or a network path.
- **Scope** tells you where to look. Ask: how many users, which sites, which services, since when. "Everyone" points at central infrastructure; "one floor" points at a switch or a VLAN; "one person" points at that person's device or account.
- Establish **when it started** and compare with the **change record**. Weekend maintenance, patching, a certificate expiry or a firewall change are the usual suspects.
- Treat the outage as an **incident**: one owner coordinates, one channel carries updates, and the status is communicated on a schedule. Technicians chasing separate theories without coordination make the outage longer.
- **Restore service first, find the full explanation after.** A safe workaround, such as failing over to another domain controller, can end the impact while the investigation continues.

### In practice
- Write down a dependency map before touching anything. A simple list works:
  - Users sign in: needs DNS, a reachable domain controller, correct time.
  - File shares: need name resolution, authentication, the file server and its storage.
  - Intranet: needs DNS, the web server, its application pool identity and its certificate.
- Test the common layers in order with a few commands from an affected machine:

```powershell
Test-NetConnection dc01.corp.example.com -Port 389
Resolve-DnsName dc01.corp.example.com
nltest /dsgetdc:corp.example.com
w32tm /monitor
```

- If name resolution fails, nothing above it can be judged yet. Fix the lowest broken layer first.
- Keep a running timeline: what was reported, when, what you tried and what happened. It saves you during the incident and becomes the postmortem later.

### Common mistakes
- Opening a separate investigation for each symptom instead of looking for the shared cause.
- Starting with the application when the network or DNS underneath it is broken.
- Making several changes at once, so you cannot tell which one helped, or which one made things worse.
- Forgetting to ask what changed recently.

### Key terms
- **Incident**: an unplanned interruption to a service that needs a coordinated response.
- **Dependency**: a service or component another service needs in order to work.
- **Scope**: how many users, systems or sites an issue affects.
- **Workaround**: a temporary way to restore service without fixing the underlying cause.

## Lesson 2: Separate symptoms from causes

What users report are symptoms: "I cannot open the share", "the site is slow". The cause is usually somewhere else. Good troubleshooting keeps the two apart.

### Key ideas
- A **symptom** is what someone observes. A **cause** is why it happens. "Logon is slow" is a symptom; "the client is contacting a domain controller in a site that is no longer reachable" is a cause.
- A failure that appears at the top of a chain may start at the bottom. A file share error of "network path not found" may really be a DNS record pointing at a retired IP address.
- Separate **primary** failures from **cascading** ones. When a domain controller goes down, services that rely on it fail afterwards. Fixing the cascading ones first does nothing.
- Use the **error text** exactly. "Access denied", "the RPC server is unavailable", "the target principal name is incorrect" and "a domain controller could not be contacted" point at different layers.
- Work **from the bottom up** or **from the failure down**, but be consistent. Bottom up checks power, link, IP, DNS, authentication, service and application in turn. Failure down follows the error toward its source.
- Use **comparison**. Something that works for one user and fails for another is a gift: list every difference between them, and one of them is the cause.
- **Divide and conquer** shrinks the search. Test the midpoint of a path (can the client reach the server by IP address?) and you know which half contains the fault.

### In practice
- A user cannot open `\\files01\projects`. Work through the layers:

```powershell
Test-NetConnection files01 -Port 445
Resolve-DnsName files01
Resolve-DnsName files01 -Server 10.0.0.10
klist
```

- If the name returns an old address, the cause is a stale DNS record, not the file server.
- If the IP address works but the name does not, the problem is name resolution. If neither works, the problem is the network or the server.
- If the connection works but you get **Access denied**, move up to permissions and tickets (`klist` shows the Kerberos tickets the user holds).
- Write the finding as two lines: "Symptom: users cannot open the share. Cause: the DNS record for files01 points at the old server."

### Common mistakes
- Treating the first error message as the answer without checking what is below it.
- Fixing a symptom, for example restarting a service, and calling the problem solved when the cause remains.
- Assuming the loudest alert is the first failure. It is often the last one.
- Ignoring a pattern in who is affected, such as one site or one group.

### Key terms
- **Symptom**: an observable sign that something is wrong.
- **Cause**: the reason the symptom occurs.
- **Cascading failure**: a failure that spreads because other services depend on the failed one.
- **Divide and conquer**: testing the middle of a path to halve the search area.

## Lesson 3: Root cause analysis

Restoring service ends the outage. **Root cause analysis** (RCA) makes sure it does not come back. It asks not only what broke but why the conditions allowed it.

### Key ideas
- The **proximate cause** is the immediate trigger, such as "a DNS scavenging setting deleted records". The **root cause** is the underlying reason, such as "the change was not reviewed and there was no test for it".
- The **five whys** is a simple technique: ask why repeatedly until you reach something you can fix in a process or design. Stop when the answer is something you can act on.
- Start from evidence, not theory. Sources include **Event Viewer** logs, change records, monitoring graphs, configuration history, backup comparisons and Group Policy and DNS audit data.
- **Correlate by time.** Line up the first failure against changes. A change shortly before the first failure is a strong lead, but a coincidence is possible, so confirm it.
- **Reproduce or reverse.** If you think a change caused the outage, reversing it in a safe way and seeing the service return is strong evidence. Where that is not safe, show the mechanism: how the change produces exactly the failures observed.
- Outages often have **several contributing factors**: a risky change, a missing test, a monitoring gap and a slow escalation. Record them all rather than hunting for one culprit.
- Do not stop at "human error". Ask why the system made that error easy to make.

### In practice
- Collect the evidence for a Monday outage after weekend maintenance:

```powershell
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-3); Level=1,2,3} |
    Select-Object TimeCreated, ProviderName, Id, Message -First 50
Get-WinEvent -LogName 'DNS Server' -MaxEvents 50
Get-DnsServerZone
```

- Compare the times of the events to the change window. If the DNS Server log shows a zone stopped loading at 02:14 and maintenance ran from 02:00 to 04:00, you have a lead.
- Test the lead: show that the missing records explain the failed logins, the failed file shares and the broken intranet.
- Write the chain: a zone's records were cleared, so clients could not find domain controllers, so logins failed, so file shares and the intranet, which need authenticated users, failed too.

### Common mistakes
- Stopping at the first plausible explanation.
- Blaming a person instead of a process.
- Declaring a cause that you did not test and cannot explain.
- Skipping the analysis because service is back.

### Key terms
- **Root cause**: the underlying reason an incident happened.
- **Proximate cause**: the immediate trigger of the failure.
- **Five whys**: asking "why" repeatedly to reach a fixable cause.
- **Contributing factor**: a condition that made the incident possible or worse.

## Lesson 4: Escalation

No one knows every system. **Escalation** brings in the right person, at the right time, with the right information. Done well, it shortens an outage. Done badly, it wastes everyone's time.

### Key ideas
- **Functional escalation** passes the problem to a team with deeper skills, such as networking, the database team or a vendor. **Hierarchical escalation** informs management, because decisions, approvals or business communication are needed.
- Escalate on **clear triggers**, not on feelings. Typical triggers include a priority that is Critical, a service-level target about to be missed, no progress in a set time, or a problem outside your access or skill.
- **Severity and priority** differ. Severity is the technical impact; priority is how urgently it must be fixed. A report outage on the last day of the quarter can be low severity and high priority.
- A good escalation contains: what is broken, who and what is affected, when it started, what changed, what you have already tried and found, what you need, and how to reach you.
- Escalate to a **named team or on-call person** through the agreed channel, then confirm they have received it. A message nobody reads is not an escalation.
- Keep **ownership**. Escalating does not mean disappearing. You stay involved, provide information and keep the ticket updated.
- With a **vendor**, have your support contract number, version information, logs and a clear description ready.

### In practice
- A good escalation note:

```text
Subject: INC-2083 CRITICAL - logins, file shares and intranet down since 02:14
Impact: all HQ users (about 400) cannot sign in; remote sites unaffected.
Started: 02:14 Monday, after the weekend DNS maintenance (CHG-2071).
Found: DNS zone corp.example.com not loaded on DC01 and DC02; zone-load errors in the DNS Server log.
Tried: restarted DNS service on DC01 (no change); confirmed network and AD replication are healthy.
Need: DNS administrator to review the zone and the maintenance steps. Backup of the zone is available from Friday.
Contact: Sam, extension 5521.
```

- Send updates on a schedule, for example every 30 minutes for a Critical incident, even if the update is "no change, still investigating".
- Tell the business in plain language: what users cannot do, what the workaround is and when the next update will come.

### Common mistakes
- Escalating too late because you hope to fix it yourself.
- Escalating too early with no information, so the next person must start from zero.
- Going silent after handing the problem on.
- Using vague words such as "it is broken" instead of specific symptoms and times.

### Key terms
- **Escalation**: passing an issue to a more capable or senior person or team.
- **Functional escalation**: passing to a team with specialist skills.
- **Hierarchical escalation**: informing or involving management.
- **On-call**: a person responsible for responding to urgent problems outside working hours.

## Lesson 5: Postmortems

A **postmortem** (also called a post-incident review) is a written record of an incident that turns a bad day into lasting improvement. A good one is **blameless**: it studies what happened and what the system allowed, not who is at fault.

### Key ideas
- Blameless does not mean without accountability. It means that people can describe honestly what they did and why it made sense at the time, so the real weaknesses surface. If people fear blame, they hide facts.
- A postmortem usually contains: a **summary**, the **impact**, a **timeline**, the **root cause and contributing factors**, **what went well**, **what went badly**, and **action items**.
- The **timeline** uses exact times, in one time zone, and records detection, escalation, workaround and resolution.
- Measure what you can: **time to detect**, **time to respond** and **time to restore**. These show where the process is slow.
- **Action items** must be specific, assigned and dated: "Add a pre-change check that confirms the DNS zone loads (owner: network team, due 15 January)". "Be more careful" is not an action.
- Distinguish actions that **prevent** the problem, **detect** it sooner and **reduce** its impact.
- Share the postmortem widely and follow up. Actions that are never tracked make the document pointless.

### In practice
- A short postmortem outline:

```text
Incident: INC-2083 - Monday morning outage
Summary: A DNS zone failed to load after weekend maintenance, which stopped logins, file shares and the intranet.
Impact: about 400 users unable to sign in for 3 hours 10 minutes.
Timeline (UTC):
  02:14  Zone stops loading after change step 6.
  07:30  First user reports; service desk opens INC-2083.
  07:55  Escalated to DNS administrator.
  09:40  Zone restored from backup; DNS service restarted.
  10:40  All services verified.
Root cause: A zone file was replaced without a test that it loaded.
Contributing: no post-change verification, no monitoring of zone health, escalation delayed 25 minutes.
Actions: (1) post-change DNS checks, (2) alert on zone load failure, (3) update the escalation guide.
```

- Hold a short review meeting within a few days, while memory is fresh.
- Record the verification you performed on each service after the fix, so the postmortem shows the outage truly ended.

### Common mistakes
- Naming and shaming an individual.
- Writing the postmortem weeks later from memory.
- Listing vague actions with no owner or date.
- Never reading the postmortem again, so the same incident repeats.

### Key terms
- **Postmortem**: a written review of an incident and its lessons.
- **Blameless**: focused on systems and process rather than individual fault.
- **Action item**: a specific, assigned follow-up that reduces risk.
- **Time to restore**: how long service was unavailable.

## Lesson 6: Troubleshooting methodology drills

Method beats memory. Practise a fixed routine until it is automatic, so you stay calm and thorough when an outage is loud.

### Key ideas
- A reliable routine: **define the problem, gather information, form a hypothesis, test it, apply a fix, verify, document.** Repeat from the top when a hypothesis fails.
- Define the problem precisely: what should happen, what happens instead, for whom and since when.
- Make **one change at a time** and write down each one, so you can undo it.
- Rank hypotheses by **likelihood and cost to test**. Check the likely, cheap things first, such as DNS, time, disk space, an expired certificate or a stopped service.
- Know the **usual suspects** of a Windows environment: DNS records, time skew above five minutes (which breaks Kerberos), full disks, expired certificates, stopped services, firewall rules, replication problems and recent Group Policy or patch changes.
- **Verify from the user's side.** A fix is finished when the user's task works, not when a service shows Running.
- Drills build skill. Replay past incidents, use a lab where you break and repair a service on purpose, and rehearse the escalation message.

### In practice
- Practise a repeatable drill in a lab. Break one thing, such as stopping a DNS service, expiring a test certificate or setting a clock ahead, then diagnose it from the symptom without looking at what you broke.
- Use a short checklist for the first five minutes of any outage:

```powershell
Get-Date; w32tm /query /status
Get-Service -ComputerName dc01 -Name DNS, NTDS, Netlogon, KDC
Get-PSDrive -PSProvider FileSystem | Select-Object Name, Free
dcdiag /q
repadmin /replsummary
```

- Time yourself on a lab fault, then review what you checked first and what you could have checked sooner.
- After each drill, write two lines: what the signs were, and what you would check first next time.

### Common mistakes
- Jumping straight to a favourite fix before gathering facts.
- Changing many settings at once in a panic.
- Skipping the verification step and closing the ticket too early.
- Practising only when a real outage forces it.

### Key terms
- **Hypothesis**: a testable explanation of the cause.
- **Methodology**: a repeatable method for diagnosing problems.
- **Time skew**: a difference between clocks that can break Kerberos authentication.
- **Verification**: confirming from the user's side that a fix really worked.
