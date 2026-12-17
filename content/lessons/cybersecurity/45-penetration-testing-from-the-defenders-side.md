# Module 45: Penetration Testing from the Defender's Side

A **penetration test** (pen test) is an authorised, time-limited attempt by skilled testers to find and prove weaknesses in a system, using the methods a real attacker might use. This module takes the view of the organisation that commissions the test, not the tester: why written authorisation matters, how to set scope and rules of engagement, what the phases look like from the receiving end, how to read a report and how to make sure the fixes happen. Nothing here teaches how to attack a system. Only ever test systems you own or have written permission to test. Examples use the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24) and invented names.

## Lesson 1: What penetration testing is and why authorisation is everything

A pen test is the only time an organisation pays someone to break in, so the paperwork is what makes it legal.

### Key ideas
- A **vulnerability scan** (module 40) lists likely weaknesses automatically. A **penetration test** adds human judgement: testers chain weaknesses together and show what an attacker could actually reach, such as customer data or the domain admin role. A **red team** exercise goes further: it tests detection and response over a longer period with a specific goal, often without telling the defenders. A **purple team** exercise has attackers and defenders work together so detections improve as techniques are tried.
- A test has value only if someone acts on it. It shows the state of the defences on one day against one set of skills, not a guarantee of security.
- **Authorisation** must be written, specific and signed by someone with the authority to grant it over those systems. Computer misuse laws, such as the UK Computer Misuse Act 1990 and the US Computer Fraud and Abuse Act, make unauthorised access a crime whatever the intent. "I was only checking" is not a defence.
- Authorisation covers only what it names. A tester who strays outside it is acting unlawfully, and a company that authorised the wrong systems has a problem too.
- Third parties need to agree. If systems sit with a cloud provider, a hosting company or a managed service provider, check that provider's testing policy and get the provider's or customer's consent where required. Policies change, so read the current one.
- Common reasons to commission a test: a compliance requirement (for example PCI DSS asks for regular testing), a new application going live, a major change, a customer or insurer request, or a check on whether earlier fixes worked.
- Testers are often internal staff or an outside firm. An outside firm brings fresh eyes and independence, and the contract and non-disclosure agreement are part of the authorisation.

### In practice
- Ask who is allowed to sign. A junior analyst does not authorise a test, and neither does the owner of one system on behalf of a shared platform.
- Keep the signed authorisation where the testers can show it quickly, and where the security operations team can verify it. If an alert fires during a test, the first question is whether it is the test.
- Tell the people who must know (a small group), and no more than needed, so the test still shows how staff react.

### Common mistakes
- Treating a vulnerability scan as a penetration test, or the reverse.
- Starting on a verbal "go ahead" with nothing in writing.
- Forgetting that a hosting provider, a software-as-a-service supplier or another company's network is not yours to authorise.
- Testing a live system with no backup, no contact person and no plan if something breaks.

### Key terms
- **Penetration test**: an authorised attempt to find and prove weaknesses by acting like an attacker.
- **Red team**: a goal-based exercise that tests detection and response as well as defences.
- **Purple team**: attackers and defenders working together to improve detections.
- **Authorisation**: written permission, from someone with the right to give it, naming what may be tested.

## Lesson 2: Scope and rules of engagement

The scope says what may be tested; the rules of engagement say how.

### Key ideas
- **Scope** lists the targets in scope: IP ranges, hostnames, applications, buildings or user groups. It also lists the **exclusions**: systems that must not be touched, such as a hospital device, a payment processor you do not own or a fragile legacy server.
- Scope should come from the business risk. Ask what the worst outcome is (customer data stolen, factory stopped) and test the systems that lead there.
- **Rules of engagement** (RoE) set the boundaries of the work. Typical items:
  - dates and the hours testing may run;
  - the source addresses the testers will use, so defenders can tell test traffic from a real attack;
  - what is allowed and what is not, for example whether denial-of-service tests, social engineering, phishing, physical entry or touching production data are permitted;
  - how to handle sensitive data found along the way (stop, report, do not copy);
  - emergency contacts on both sides, with phone numbers, available during the test;
  - the **stop** conditions: when to pause, such as a system becoming unstable or a real intruder being found.
- Testing style affects what you learn. In a **black box** test the testers start with no inside knowledge, in a **grey box** test they have some (an ordinary user account, for example) and in a **white box** test they have full details such as architecture and source code. Grey box is often the best value, because the time goes on finding flaws rather than on guessing.
- **Internal** tests start from inside the network (a compromised laptop, say). **External** tests start from the internet. **Web application**, **wireless**, **cloud** and **social engineering** tests each have their own scope.
- Standard frameworks help the tester and the customer agree what good looks like. Examples are NIST SP 800-115 (Technical Guide to Information Security Testing and Assessment), the OWASP Web Security Testing Guide and the Penetration Testing Execution Standard (PTES).
- A written **statement of work** and a contract cover price, timetable, deliverables, insurance, data handling and who owns the report.

### In practice
- A short scope entry might read:
  ```text
  In scope:   203.0.113.0/28 (public web servers), shop.example.com
  Out of scope: 198.51.100.20 (payment gateway, supplier-owned), 192.0.2.50 (legacy lab server)
  Hours:      Tuesday to Thursday, 22:00 to 06:00 UTC
  Tester IPs: 198.51.100.77 and 198.51.100.78
  Contacts:   Security on-call +00 0000 0000; tester lead +00 0000 0001
  Stop if:    service degraded, real intrusion suspected, personal data exposed
  ```
- Agree a **deconfliction** process: if the SOC sees something odd, there is one person to ask whether it is the test.
- Confirm backups and a rollback plan for production systems before any test starts.

### Common mistakes
- A scope so wide it cannot be finished, or so narrow it misses the route to the data.
- Leaving out cloud and third-party systems that hold the data.
- No emergency contact, so a broken system waits until morning.
- Forgetting that a test can cause outages, even when carefully run.

### Key terms
- **Scope**: the systems, networks and activities the test is allowed to cover.
- **Rules of engagement**: the written limits and conditions on how the test is carried out.
- **Black, grey, white box**: how much the testers know in advance.
- **Deconfliction**: telling real attacks and test activity apart.

## Lesson 3: Phases of a test, from a defender's view

Knowing the phases helps you see the test in your logs and judge the report.

### Key ideas
- NIST SP 800-115 describes four phases: **planning**, **discovery**, **attack** and **reporting**. Other frameworks split them more finely, but the order is the same.
- **Planning**: scope, rules, access, schedule and contacts, as in lesson 2. The defender's job is to get this right.
- **Discovery** (reconnaissance and scanning): the testers collect information from public sources, such as DNS records and staff details on professional networking sites, and map the hosts, services and versions they can reach. Defenders see port scans, odd DNS lookups and probes in firewall and web logs.
- **Attack** (exploitation): the testers try to use weaknesses to gain access, then to widen it: moving to other systems, raising privileges and reaching the agreed goal. The proof is kept small: they show they could read a file, not copy the whole database. Defenders may see failed and successful logons, new accounts, odd process creation and unusual traffic.
- **Post-exploitation** is part of attack: it shows what access was possible and what data was reachable. Testers should remove any tools and accounts they added or list what they could not remove.
- **Reporting**: findings, evidence, risk ratings and fixes (lesson 4).
- Map what the testers did to the **MITRE ATT&CK** techniques (module 34). That turns a test into a detection check: which techniques did we alert on, which did we log but miss, and which left no trace?
- A test is also a measure of response. Record when the alert fired, who looked at it and whether the incident process (module 24) worked as designed, if the test allowed it to.

### In practice
- Keep a shared timeline during the test: the testers log what they did and when, and the SOC logs what they saw. After the test, compare the two.
- A useful check list for each technique: was it logged, was an alert raised, was the alert triaged, how long did that take?
- Where the test is "announced", a good result is not "we found nothing". It may only mean the SOC knew to expect it.

### Common mistakes
- Blocking the testers' addresses halfway through and so ending the test early, unless the rules say that is the aim.
- Treating the test as a pass or fail exam for the security team, so people hide problems.
- Not comparing the test with the logs, and so missing the chance to fix gaps in detection.
- Leaving test accounts, files or tools on systems afterwards.

### Key terms
- **Discovery**: gathering information about targets and mapping what is reachable.
- **Exploitation**: using a weakness to gain access or privilege.
- **Post-exploitation**: what an attacker can do after gaining access.
- **Detection coverage**: how many techniques your logging and alerts would catch.

## Lesson 4: Reading a penetration test report

The report is the product. A good one lets you fix things in priority order.

### Key ideas
- A typical report has an **executive summary** (for managers, in plain words), a description of the **scope and method**, a list of **findings**, and appendices with raw evidence and tools used.
- Each **finding** should have: a title, affected systems, a description, **evidence** (screenshots, request and response, command output), the **impact** in business terms, a **risk rating**, and a **recommended fix**.
- Risk ratings are usually based on CVSS (module 41), but a good report adjusts for context: a medium-scored flaw on an internet-facing system holding customer data can matter more than a high-scored one on an isolated lab. Ask how the rating was reached.
- Findings often form a **chain**: a weak password, then a reused local admin password, then access to a file share. Fixing one link may break the chain, so read the narrative of how the testers got from start to goal, not just the list.
- Look for **positive findings** too: the controls that worked. They show what to keep.
- Check each finding before it goes on the work list:
  - Is it reproducible from the evidence?
  - Is the affected system correct and still in service?
  - Is it a false positive, such as a result from a scanner that was not verified?
  - Does the recommended fix suit your environment?
- Disputes are normal. Ask the testers for clarification and a retest instead of arguing the severity in email.
- Handle the report as sensitive: it is a map of how to get in. Store it with restricted access, share only the sections people need and delete working copies.

### In practice
- A short finding might read:
  ```text
  ID:        F-07
  Title:     Default administrator password on backup web console
  Affected:  198.51.100.40 (backup server)
  Rating:    High (internet reachable, full control of backups)
  Evidence:  Login with vendor default credentials; screenshot in Appendix B
  Impact:    Backups could be read or deleted; ransomware recovery blocked
  Fix:       Change credentials, restrict console to the admin VLAN, enable MFA
  ```
- Turn every finding into a ticket with an owner, a due date and a link to the evidence.

### Common mistakes
- Fixing only the highest-rated item and leaving the chain that connects the others.
- Accepting a rating without context.
- Emailing the full report to a large group.
- Treating "no critical findings" as "secure".

### Key terms
- **Finding**: one weakness described with evidence, impact and a recommended fix.
- **Attack chain**: a series of weaknesses used one after another to reach a goal.
- **False positive**: a reported weakness that is not real.
- **Executive summary**: the plain-language part of the report for decision makers.

## Lesson 5: Tracking fixes and retesting

A test that ends with a PDF has done half its job.

### Key ideas
- Put every finding into the same system as other vulnerabilities (module 39), with an owner, a priority, a target date and a status. Use the same lifecycle: assess, prioritise, remediate, verify.
- Set target dates by risk. Many organisations use shorter deadlines for critical and high findings, and longer ones for lower ones. Your policy sets the numbers; do not invent them per report.
- Fix the **cause**, not only the instance. A weak password on one server may point to a missing password standard; an injection flaw in one page may point to a missing secure coding practice (modules 43 and 44).
- Where a fix cannot be done soon, record a **compensating control** (for example restricting access) and a **risk acceptance** signed by the business owner, with a review date. Do not leave it as an open item with no decision.
- **Retesting** (a verification test) checks that fixes work. The original testers repeat the failed tests on the fixed items. Many contracts include one retest within a set time, so plan it.
- Feed what you learned into detection: for each technique that went unnoticed, add a log source, a detection rule or an alert test (module 32), and run it again.
- Report progress to management: findings by severity, how many are fixed, how many are overdue and how many have accepted risk. Repeat after the retest.
- Test regularly. A common pattern is a yearly test plus a test after major changes, with continuous scanning in between.

### In practice
- A simple tracker:
  ```text
  ID    Severity  Owner         Due         Status
  F-07  High      Backup team   2027-01-15  Fixed, awaiting retest
  F-11  Medium    Web team      2027-02-28  In progress
  F-14  Low       IT support    2027-04-30  Risk accepted (review 2027-10-01)
  ```
- Invite the testers to a read-out meeting so the technical team can ask how each step worked, and so the fixes address the real cause.

### Common mistakes
- Closing a ticket when the change is made, with no verification.
- Letting risk acceptances stay open for ever.
- Doing a new test before the last one's findings are fixed.
- Not sharing lessons with the teams that built the systems.

### Key terms
- **Remediation**: fixing a weakness or reducing its risk.
- **Retest**: a repeat of the failed tests to confirm the fix works.
- **Compensating control**: another control that reduces the risk when the proper fix is not possible yet.
- **Risk acceptance**: a documented decision by the owner to live with a risk, with a review date.
