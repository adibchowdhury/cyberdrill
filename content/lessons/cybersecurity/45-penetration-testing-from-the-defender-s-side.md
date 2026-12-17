# Module 45: Penetration Testing from the Defender's Side

A **penetration test** (often shortened to **pen test**) is an authorised, time-limited attempt to find and prove weaknesses in a system by acting as an attacker would. As a defender you will rarely run one. You will far more often commission one, prepare for it, watch it in your logs and turn its report into fixes. This module covers what a test is and why written authorisation is everything, how to write the scope and rules of engagement, the phases of a test as the defender sees them, how to read a report, and how to track fixes and retest. It stays on the defensive side: it explains what testers do so you can plan, detect and respond, and it gives no instructions for attacking systems. Examples use the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24) and invented names.

## Lesson 1: What penetration testing is and why authorisation is everything

The same actions are a professional service with permission and a crime without it.

### Key ideas
- A **penetration test** checks whether weaknesses can really be used against your systems, and how far an attacker could get. A **vulnerability scan** (module 40) lists possible flaws automatically; a pen test adds human judgement, chains small flaws together and shows real impact.
- Related exercises differ in purpose. A **vulnerability assessment** finds and ranks flaws. A **red team** exercise tests detection and response against a realistic adversary over a longer period, often without telling the defenders. A **purple team** exercise has attackers and defenders work together so detections improve as they go.
- Tests are named by how much the tester knows in advance. **Black box**: little or nothing. **Grey box**: some, such as a normal user account. **White box**: full detail, such as architecture and source code.
- Common types are external (from the internet), internal (from inside the network), web application, wireless, cloud configuration and social engineering (module 9).
- **Written authorisation** is what separates a test from an attack. Access to computer systems without permission is a crime in most countries, for example under the UK Computer Misuse Act 1990 and the US Computer Fraud and Abuse Act. Permission from the wrong person, for the wrong systems or for the wrong dates does not protect anyone.
- The person who signs must have the **authority** over the systems. You cannot authorise a test of a cloud provider's platform, an internet provider's network or a supplier's hosted service that you only rent. Their rules apply.
- Reasons organisations commission tests include finding what scanners miss, meeting a requirement (for example PCI DSS requires regular penetration testing for in-scope environments), checking the effect of a big change and giving leaders evidence for investment.

### In practice
- Ask why the test is wanted before choosing a type. A goal such as "check the new customer portal before launch" produces a better test than "test everything".
- Choose testers with a track record. Look for a company or individuals with recognised qualifications and references, and for professional-body schemes such as CREST, which sets standards for testing companies in several countries.
- Keep a record of who authorised the test, when and what was covered. If a stray alert later wakes the incident team, that record answers the first question: is this the test?

### Common mistakes
- Treating a vulnerability scan as a penetration test, or calling a one-off test "being secure".
- Testing systems the organisation does not control, such as a supplier's website, without that party's written permission.
- Letting a friendly colleague "have a go" with no paperwork. Good intentions are not authorisation.

### Key terms
- **Penetration test**: an authorised simulated attack that proves which weaknesses can be used and what follows.
- **Red team / purple team**: exercises that test detection and response, the second with attackers and defenders working together.
- **Black / grey / white box**: how much the tester knows in advance.
- **Authorisation**: written permission from someone with authority over the systems tested.

## Lesson 2: Scope and rules of engagement

Everything the testers may and may not do is written down before they start.

### Key ideas
- The **scope** lists what is in and out of the test: named IP ranges, domain names, applications, cloud accounts, buildings or user groups. **Out-of-scope** items are listed too, such as the payment processor, a fragile production database or systems run by a supplier.
- The **rules of engagement** (RoE) say how the test is run: testing hours, which techniques are allowed and banned, how fast the testers may scan, who they call in an emergency and how sensitive data is handled.
- Typical limits include no **denial of service** (anything that could take a system offline), no destruction or alteration of real data, and care with social engineering, such as which staff may be contacted. Many RoE also say what to do on finding real evidence of an earlier breach: stop and tell the named contact immediately.
- Name the people: a **sponsor** who owns the decision, a **technical contact** the testers can call day or night, the tester's lead and an **emergency stop** procedure that anyone can use if systems misbehave.
- Agree how **findings and data** are handled. Test evidence may contain passwords or personal data. Agree how it is sent (encrypted), where it is stored and when it is deleted.
- Check **third-party rules**. Cloud providers publish what customers may test and what needs notice, and hosting suppliers may need to approve. Read the current policy for the provider and keep a copy.
- A **contract** (statement of work) covers price, dates, liability, confidentiality and insurance, with the RoE attached. Legal and procurement staff should review it.
- Scope should match the goal. Too narrow misses the real risk; too wide costs more and finds noise.

### In practice
- Draft the scope from the asset inventory (module 39) and put the system owners' names beside each item so every owner has agreed.
- Tell the people who will see the traffic. Share the testers' source addresses and the test window with the security operations team (SOC) so that alerts can be labelled, or deliberately left unlabelled if detection is part of the goal.
- Agree a small number of go and no-go checks before the start: backups verified, change freeze in place, contacts reachable.

```text
Penetration test - scope summary (example)
Sponsor:         Helen Cho, Managing Director
Technical lead:  Amit Rao, IT Operations (24h phone number on file)
Window:          Mon 08:00 - Fri 18:00, testing allowed 20:00 - 06:00 only
In scope:        198.51.100.0/28 (web tier), portal.example.com
Out of scope:    203.0.113.0/24 (payment provider), third-party SaaS, all denial-of-service
Source IPs:      203.0.113.77 (tester) - logged by SOC
Data handling:   Evidence sent by encrypted file share; deleted 90 days after final report
Stop procedure:  Call the technical lead, then the tester lead; testing pauses at once
```

### Common mistakes
- Verbal agreement or a vague scope such as "the whole network" with no ranges.
- Forgetting the systems that sit in front of the target (a managed firewall or content delivery network) that belong to someone else.
- Giving no one authority to stop the test, or no phone number to reach at night.

### Key terms
- **Scope**: the systems, people and places the test may cover, and those it may not.
- **Rules of engagement (RoE)**: the agreed methods, timing, limits and contacts for the test.
- **Statement of work**: the contract describing the service and its terms.
- **Emergency stop**: an agreed way to pause testing immediately.

## Lesson 3: Phases of a test, from a defender's view

Knowing the shape of a test shows where your defences are meant to notice it.

### Key ideas
- Standards describe the same flow under different names. NIST SP 800-115 uses four phases: **planning**, **discovery**, **attack** and **reporting**. The Penetration Testing Execution Standard (PTES) has seven, and the OWASP Web Security Testing Guide covers web applications in detail.
- **Planning**: scope, RoE and agreement, as in lesson 2. This is the defender's biggest influence on the quality of the test.
- **Discovery (reconnaissance and scanning)**: the testers gather information from public sources and then identify hosts, services and versions. In your logs this looks like many connection attempts across a range and port scans (module 20), which your firewall and intrusion detection should record.
- **Attack (exploitation)**: the testers try to use the weaknesses found to gain access, then check what they could reach next: other systems, higher privileges, sensitive data. This is the **post-exploitation** step. The aim is to show impact, so a good tester stops at proof (for example reading a harmless marker file) rather than taking real data.
- **Reporting**: findings, evidence, risk ratings and advice, usually with a debrief meeting.
- **Clean-up** is part of the work: removing test accounts, tools and files, and listing anything left behind so your team can confirm it.
- The defender's view maps well to the MITRE ATT&CK tactics (module 34). A tester who moves from the web tier to the database tier is showing the lateral movement a real attacker would use. Ask afterwards which steps your tools **detected**, which they **blocked** and which went **unseen**.
- Detection is a result in its own right. A test where nothing was noticed is useful information, even if every system was fully patched.

### In practice
- Record the test window in your ticketing system and tag alerts from the tester's source addresses so analysts do not escalate them as real incidents (unless the exercise is deliberately unannounced).
- Ask the testers for a **timeline** of significant actions with timestamps. Compare it against your SIEM (module 31) and note each gap: what should have fired and did not.
- Treat any alert during the window that does not match the timeline as a possible real attacker, and follow your normal incident process (module 35).

### Common mistakes
- Switching off monitoring to "make the test easier". Doing that tests nothing about detection.
- Assuming that no alerts means nothing happened. Check whether logging worked on the systems the testers touched.
- Ignoring the lessons for the SOC because the report only lists technical findings.

### Key terms
- **Reconnaissance**: collecting information about a target before testing it.
- **Exploitation**: using a weakness to gain access or capability.
- **Post-exploitation**: what the tester can reach after the first foothold.
- **Lateral movement**: moving from one system to another inside a network.
- **Debrief**: a meeting where testers explain findings to the people who will fix them.

## Lesson 4: Reading a penetration test report

A report is only useful if the right people can understand it and act on it.

### Key ideas
- Most reports have an **executive summary** for leaders (overall picture, themes, business impact) and a **technical section** for engineers with one entry per finding.
- A good finding contains a title, the affected system, a **severity** rating, a description, **evidence** (such as a screenshot, a request and response, or the steps to reproduce), the impact and the recommended fix. Reproduction steps let your team confirm the problem and later confirm the repair.
- **Severity** is commonly based on the Common Vulnerability Scoring System (CVSS, module 41), grouped into Critical, High, Medium, Low and Informational. A tester may adjust the rating for your situation. Read the reasoning: a medium flaw that leads to customer data can matter more than a high one on an isolated test machine.
- Findings often form **attack chains**. Two medium findings, such as a weak password policy and an exposed admin page, can together give full access. Prioritise the chain, not only single scores.
- Separate **confirmed** findings from **possible** ones. A tester may note a suspected weakness they could not prove in the time allowed.
- Look for **root causes**. Ten findings might come from one missing build standard or a missing patch process. Fixing that one cause is better than ten separate repairs.
- The report is **sensitive**. It is a map of your weaknesses. Store it encrypted, share it only with named people and do not email it in plain text.
- Challenge the report politely. If you think a finding is wrong, ask for evidence. If it is a **false positive**, record why. If a risk is accepted rather than fixed, that needs a documented decision from the owner (module 39).

### In practice
- Hold a short triage meeting with system owners, listing each finding with an owner and a proposed due date.
- Compare findings with what you expected. Findings about problems you already knew point to a fixing problem, not a finding problem.
- Add each fix to your normal tracking process, not to a separate spreadsheet that nobody sees.

```text
Finding 07 - Administrative interface exposed to the internet     Severity: High
Affected:    portal.example.com (198.51.100.20), path /admin
Evidence:    Login page reachable from 203.0.113.77 without VPN; no lockout after 20 failed attempts
Impact:      Repeated guessing could expose a privileged account (see finding 04, weak passwords)
Fix:         Restrict /admin to the VPN range; enable lockout and multi-factor authentication
Verify by:   Request from an external address returns an error; lockout triggers after 5 failures
```

### Common mistakes
- Reading only the executive summary. The engineers who fix things need the detail.
- Fixing the finding's example rather than the cause, so the same flaw reappears elsewhere.
- Sharing the report widely, or leaving it in an open shared folder.

### Key terms
- **Finding**: one confirmed or suspected weakness with evidence, impact and advice.
- **Severity**: the rated seriousness of a finding, often based on CVSS.
- **Attack chain**: several weaknesses used together.
- **Root cause**: the underlying reason several issues exist.
- **False positive**: a finding that turns out not to be a real problem.

## Lesson 5: Tracking fixes and retesting

A test is only worth the fixes that follow it.

### Key ideas
- Each finding becomes a **ticket** with an owner, a severity, a due date and a link to the evidence. Agree **target dates** by severity in advance, as a vulnerability management policy does (module 39).
- Not every fix is the same size. Choose between a **remediation** (remove the cause), a **mitigation** (reduce the risk while a full fix is prepared, such as a firewall rule or a disabled feature) and **acceptance** (a signed decision by the owner, with an expiry date and review).
- Fixes change systems, so use **change management** (module 9): test in a non-production system first where you can, plan a rollback and record what changed.
- **Retesting** confirms a fix works. Many testers offer a retest within a set period, often limited to the original findings. Ask for it in the contract. The retest should use the same method as the original finding, so the result is comparable.
- Mark a finding **closed** only when evidence shows the repair works, not when the ticket says "done". Record who verified it and how.
- Track **metrics**: time to fix by severity, number of findings that reappear, and the share closed on time. A repeat finding in a later test is a sign that the underlying process is not fixed.
- Feed the lessons back. Add detections for techniques the SOC missed, update hardening standards (modules 11 and 12) and add the pattern to developer and administrator training (module 43).
- Pen tests are a **point in time**. Systems change daily, so repeat tests regularly, after major changes and alongside continuous scanning.

### In practice
- Group related findings into one project when they share a cause, such as a missing baseline for web servers.
- Review open findings in a weekly meeting until the critical and high ones are closed, then monthly.
- Keep the final report, the retest results and the closure evidence together, because auditors and insurers ask for them.

### Common mistakes
- Closing tickets because a fix was deployed without checking it works.
- Letting low-severity findings sit forever. They are still weaknesses, and some are links in a chain.
- Testing once a year and treating the report as a certificate of security.

### Key terms
- **Remediation**: fixing the cause of a weakness.
- **Mitigation**: reducing the risk without fully removing the cause.
- **Risk acceptance**: a documented decision to live with a risk for a set period.
- **Retest**: a repeat check that a specific finding is fixed.
- **Closure evidence**: proof that a fix works, kept with the ticket.
