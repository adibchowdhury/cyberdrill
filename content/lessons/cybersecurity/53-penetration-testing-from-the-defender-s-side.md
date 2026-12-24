# Module 53: Penetration Testing from the Defender's Side

A **penetration test** (often shortened to **pen test**) is an authorised, time-limited attempt to find and prove weaknesses in a system by acting as an attacker would. As a defender you will rarely run one. You will far more often commission one, prepare for it, watch it in your logs and turn its report into fixes. This module covers what a test is and why written authorisation is everything, how to write the scope and rules of engagement, the phases of a test as the defender sees them, how to read a report, and how to track fixes and retest. It stays on the defensive side: it explains what testers do so you can plan, detect and respond, and it gives no instructions for attacking systems. Examples use the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24) and invented names.

## Lesson 1: What penetration testing is and why authorisation is everything

The same actions are a professional service with permission and a crime without it. This lesson explains what a penetration test is, how it differs from a vulnerability scan and from other exercises such as red teaming, the kinds of test you can ask for, and why written authorisation from the right person is the thing that separates a test from an attack. It follows an invented company, Brightwell Accounting, that is about to launch a customer portal and wants to know whether an attacker could get into it.

### A scan finds possible flaws, a test shows what an attacker could do

Brightwell has been running vulnerability scans (module 48) for a year. A scanner compares each system with a database of known flaws and produces a long list, and every item on it is a possibility: this version of the software has a known weakness. It does not say whether the weakness can really be reached, whether it can be combined with another, or what an attacker would gain. A **penetration test** answers those questions. A person with attacker skills, acting with permission, tries to use the weaknesses, chains small ones together, and shows how far they get, for example whether a flaw in the web portal could lead to the customer database. The product of a test is evidence of impact, which is far harder to ignore than a list of possible flaws.

That human judgement is what the scan lacks, and what makes the test slower and more expensive. A test also has a time limit, so it samples. It tells you what could be done in, say, five days, not that nothing else is wrong.

### Related exercises

Several terms sound alike and do different jobs. A **vulnerability assessment** is the scan-and-rank work of module 47, without trying to use the flaws. A **red team** exercise is a longer, more realistic simulation of a determined adversary whose aim is to test whether the organisation notices and responds. Often only a few senior people know it is happening. A **purple team** exercise puts attackers (red) and defenders (blue) in the same room so that each technique is tried, then the defenders check whether they saw it and tune their detections on the spot (module 41). A pen test sits between them: it looks for weaknesses and proves their impact, usually without trying to avoid detection.

### How much the tester knows

Tests are described by what the tester is told in advance. In a **black box** test the tester has little or nothing, like an outsider. In a **grey box** test the tester has some knowledge, commonly the account of an ordinary user, which saves time and shows what a logged-in customer could do. In a **white box** test the tester has full details such as network diagrams and source code, which finds the most in the least time. None is better in itself. Choose by the question: "what could a stranger do?" suggests black box, "what could one of our customers do?" suggests grey.

Tests are also named for where they start. An **external** test attacks from the internet, an **internal** test starts from inside the network (as a visitor or an infected laptop might), and others focus on a **web application**, **wireless** networks, **cloud configuration** or **social engineering** (module 9).

### Authorisation is everything

Everything a penetration tester does, such as scanning, guessing passwords or exploiting a flaw, would be a crime if done without permission. Gaining access to a computer without authority is an offence in most countries, for example under the UK Computer Misuse Act 1990 and the US Computer Fraud and Abuse Act. The only thing that separates a professional test from an attack is **written authorisation**.

Writing is not enough on its own, because the permission must be valid. It must come from someone with the **authority** to give it over the systems concerned. The head of marketing cannot authorise a test of the server room, and Brightwell cannot authorise a test of systems it only rents. Its cloud provider's platform, its internet provider's network and a supplier's hosted accounting service belong to other parties, whose own rules apply. It must also cover the right **systems** and the right **dates**. A signature that covers the portal does not cover the staff Wi-Fi.

Companies commission tests for several reasons. They want to find what scanners miss. A standard may require it: PCI DSS, the card payment standard, requires regular penetration testing of the environments that handle card data. They want to check the effect of a big change such as the portal launch. And they want to give leaders evidence for spending on security.

### In practice

- Ask why the test is wanted before choosing a type. A goal such as "check the new customer portal before launch" produces a better test than "test everything".
- Choose testers with a track record. Look for a company or individuals with recognised qualifications and references, and for professional-body schemes such as CREST, which sets standards for testing companies in several countries.
- Keep a record of who authorised the test, when and what was covered. If a stray alert later wakes the incident team, that record answers the first question: is this the test?

### Common mistakes

- Treating a vulnerability scan as a penetration test, or calling a one-off test "being secure".
- Testing systems the organisation does not control, such as a supplier's website, without that party's written permission.
- Letting a friendly colleague "have a go" with no paperwork. Good intentions are not authorisation.

### Key ideas

- A penetration test proves what an attacker could do with weaknesses; a scan only lists possible flaws.
- Red team exercises test detection and response, and purple team exercises have attackers and defenders work together.
- Black, grey and white box describe how much the tester is told, and tests may be external, internal, web, wireless, cloud or social engineering.
- Written authorisation from someone with authority over the systems, covering the right scope and dates, is what makes a test legal.
- You cannot authorise tests of systems you do not control, and a test is a sample from a moment in time.

### Key terms

- **Penetration test**: an authorised simulated attack that proves which weaknesses can be used and what follows.
- **Red team / purple team**: exercises that test detection and response, the second with attackers and defenders working together.
- **Black / grey / white box**: how much the tester knows in advance.
- **Authorisation**: written permission from someone with authority over the systems tested.

## Lesson 2: Scope and rules of engagement

A test that goes wrong rarely fails because the testers were not skilled. It fails because nobody agreed what they could touch, when, or whom to call when something broke. This lesson teaches how to write the two documents that prevent this: the scope, which says what is in and out of the test, and the rules of engagement, which say how the test is run. It then covers the people, the data handling, the third-party rules and the contract, and ends with an example you can adapt.

### The scope: what is in and what is out

Brightwell Accounting wants its new portal tested. The **scope** is the written list of exactly what the testers may attack. It names IP ranges, domain names, applications, cloud accounts, buildings or groups of users, and it is precise: "198.51.100.0/28 and portal.example.com", not "our web stuff". Just as important is the list of what is **out of scope**: the payment provider's systems that Brightwell does not own, a fragile production database that cannot afford even a small outage, suppliers' services, and anything else the sponsor decides to protect. Testers check addresses against the scope before they touch them, because a mistyped address could land on a stranger's system. Scope also covers how the testers may arrive. For an external test, the list says whether they may test only from the internet, or may also be given a user account, and whether people may be approached by phone or email. Writing these choices down means that nobody discovers halfway through the week that the finance team was phoned by a tester.

Scope should match the goal. If it is too narrow, the real risk, perhaps the link between the portal and the internal network, is never tested. If it is too wide, the test costs more and spends its limited days on low-value targets, producing noise. A good start is the asset inventory (module 47): list the systems that matter, add the owner's name beside each, and select what the goal needs.

### The rules of engagement

The **rules of engagement (RoE)** describe how the test is carried out. They state the testing hours, which techniques are allowed and which are banned, how fast and how hard scanning may run, whom to call in an emergency, and how sensitive data is handled. Typical limits are no **denial of service**, which means anything that could take a system offline, no destruction or alteration of real data, and care with social engineering, for example which staff may be contacted and which, like the finance director, are excluded. The rules also set a pace. A scan that sends thousands of requests a second can overload an old server just as an attack would, so the RoE can cap the rate and ask the testers to start gently on fragile systems. Many RoE add an instruction for a surprise: if the testers find real evidence that someone else has already broken in, they stop and tell the named contact at once, because that is an incident, not a test finding.

### People and the emergency stop

A test needs named people with clear roles. A **sponsor** owns the decision and signs the authorisation. A **technical contact** is a person the testers can reach day or night, because a service falling over at 02:00 needs a person with authority and knowledge. The testers also name their own lead, so there is one person on each side who can decide quickly. Together they agree an **emergency stop**: a simple procedure, such as phoning the technical contact and then the tester lead, after which all testing pauses at once. Anyone on the defender's side should be able to trigger it if systems start to misbehave.

### Data, third parties and the contract

During a test, testers may see passwords, customer records and other sensitive data. The RoE should say how evidence is sent (an encrypted file share, never plain email), where it is stored, and when it is deleted, for example 90 days after the final report.

Check the rules of **third parties**. Cloud providers publish what customers may test without notice and what needs approval, and a hosting supplier or managed firewall may need to agree. Read the provider's current policy, because it changes, and keep a copy with the paperwork. The reason is simple: a test against a shared platform can affect other customers, and the provider's own monitoring will treat unannounced attack traffic as abuse and may block your account.

A **statement of work** is the contract: price, dates, deliverables, liability, confidentiality and insurance, with the RoE attached. Legal and procurement staff should read it, because the testers will be handling the company's most sensitive information.

### In practice

- Draft the scope from the asset inventory (module 47) and put the system owners' names beside each item so every owner has agreed.
- Tell the people who will see the traffic. Share the testers' source addresses and the test window with the security operations team (SOC) so that alerts can be labelled, or deliberately left unlabelled if detection is part of the goal.
- Agree a small number of go and no-go checks before the start: backups verified, change freeze in place, contacts reachable.

```text
Penetration test - scope summary (example)
Sponsor:         Helen Cho, Managing Director
Technical lead:  Amit Rao, IT Operations (24h phone number on file)
Window:          Mon 08:00 - Fri 18:00, testing allowed 20:00 - 06:00 only
In scope:        198.51.100.0/28 (web tier), portal.example.com
Out of scope:    203.0.113.0/24 (payment provider), third-party SaaS, all denial-of-service
Source IPs:      192.0.2.77 (tester) - logged by SOC
Data handling:   Evidence sent by encrypted file share; deleted 90 days after final report
Stop procedure:  Call the technical lead, then the tester lead; testing pauses at once
```

- Read this example the way a tester and a SOC analyst would. The tester may work only between 20:00 and 06:00, and only against the web tier and the portal. The SOC knows that traffic from 192.0.2.77 during those hours is expected, and that anything from other sources, or outside those hours, is not.

### Common mistakes

- Verbal agreement or a vague scope such as "the whole network" with no ranges.
- Forgetting the systems that sit in front of the target (a managed firewall or content delivery network) that belong to someone else.
- Giving no one authority to stop the test, or no phone number to reach at night.

### Key ideas

- The scope names exactly what may be tested and, equally, what may not.
- The rules of engagement set hours, allowed and banned techniques, speed, contacts and data handling.
- Typical limits are no denial of service and no damage to real data, and finding a real earlier breach means stop and report.
- Name a sponsor, a technical contact reachable at any time, the tester lead and an emergency stop.
- Check third-party rules, handle evidence securely, and have a contract reviewed.

### Key terms

- **Scope**: the systems, people and places the test may cover, and those it may not.
- **Rules of engagement (RoE)**: the agreed methods, timing, limits and contacts for the test.
- **Statement of work**: the contract describing the service and its terms.
- **Emergency stop**: an agreed way to pause testing immediately.

## Lesson 3: Phases of a test, from a defender's view

Knowing the shape of a test shows where your defences are meant to notice it. A penetration test is not a random series of attacks: it follows a sequence that standards describe, and each step leaves traces somewhere a defender can look. This lesson walks through the phases using the Brightwell portal test from lesson 2, says what the defender sees in logs and alerts at each phase, and explains why the most valuable result is often not a list of flaws but a map of what was and was not noticed.

### The standard phases

Several standards describe the flow with different names. NIST SP 800-115, its guide to security testing, uses four phases: **planning**, **discovery**, **attack** and **reporting**. It adds that testers who find a new foothold loop back from the attack phase to discovery, and that reporting runs alongside the other phases, with the final report written at the end. The Penetration Testing Execution Standard (PTES) breaks the same work into seven, and the OWASP Web Security Testing Guide (module 50) goes into detail for web applications. This lesson uses the four, with clean-up added. The names differ, but every standard agrees on the order: agree the rules first, learn about the target, try to use what was learned, and report what happened. A test that skips the first step is not a test but an attack, and one that skips the last gives the defender nothing to act on.

### Planning

Planning is the work of lessons 1 and 2: authorisation, scope and rules of engagement. It is the phase in which the defender has the most influence on the quality of the test. A clear goal and a good scope make everything after it better, and a vague one wastes the testers' limited days. A defender can improve the test further by sharing what is worrying them: if Brightwell is nervous about the link between the portal and the finance system, the testers can spend more of their time there, which a bare list of addresses would never tell them.

### Discovery

In discovery the testers learn about the target without yet breaking anything. **Reconnaissance** is collecting information: public sources such as the company's website, domain records and job advertisements that reveal what technology is used. Then comes scanning, in which the testers find which hosts in scope are alive, which **services** are listening on which ports (module 21), and which software versions are behind them.

For a defender this phase is visible. Brightwell's firewall and intrusion detection system should record many connection attempts from one source across a range of addresses and ports in a short time. That pattern is a port scan, and a team that sees it in its logs knows its sensors work. A scan that nobody noticed is a finding in itself.

### Attack and post-exploitation

In the attack phase the testers try to use the weaknesses they found to gain access, such as a web flaw, a default password or an unpatched service. If they get a first foothold, they look at what it lets them reach. This step is **post-exploitation**: can they gain higher privileges, move to other systems (**lateral movement**), or reach sensitive data? A tester who gets into the portal's web server and can then reach the finance database has shown the chain an attacker would follow.

The aim is to demonstrate impact, not to cause harm, so a careful tester stops at proof. Instead of copying customer records they might read a harmless marker file placed for the purpose, or record the file names. This is why the RoE (lesson 2) restrict data handling and destructive actions.

### Reporting and clean-up

The testers write up findings with evidence, risk ratings and advice, and usually present them in a meeting called a **debrief** (lesson 4). They also clean up: removing test accounts, tools and files from the systems. A good report lists anything left behind, so that your team can confirm it was removed. Leftover test accounts are a real risk, because they are credentials the organisation may have forgotten. The defender then checks the clean-up list against the systems themselves, looking for the accounts, scheduled tasks and files named in it. This closes the test properly, and also checks whether the team can find unexpected changes, which is exactly the skill an incident needs.

### What the defender should learn

The phases map well onto the MITRE ATT&CK tactics (module 40): discovery corresponds to reconnaissance and discovery techniques, the foothold to initial access, and the move from the web tier to the database tier to lateral movement. This lets your analysts describe what happened in the same vocabulary as the test.

For each step the testers took, ask three questions: did our tools **detect** it, did they **block** it, or did it go **unseen**? A test in which the testers got in but every step raised an alert shows weaknesses in prevention and strengths in detection. A test in which nothing was noticed, even though all systems were fully patched, shows the opposite. Both are valuable results, and the second is one that a scan can never give you.

### In practice

- Record the test window in your ticketing system and tag alerts from the tester's source addresses so analysts do not escalate them as real incidents (unless the exercise is deliberately unannounced).
- Ask the testers for a **timeline** of significant actions with timestamps. Compare it against your SIEM (module 34) and note each gap: what should have fired and did not.
- Treat any alert during the window that does not match the timeline as a possible real attacker, and follow your normal incident process (module 66).

### Common mistakes

- Switching off monitoring to "make the test easier". Doing that tests nothing about detection.
- Assuming that no alerts means nothing happened. Check whether logging worked on the systems the testers touched.
- Ignoring the lessons for the SOC because the report only lists technical findings.

### Key ideas

- NIST SP 800-115 describes four phases: planning, discovery, attack and reporting; clean-up is part of the work.
- Discovery includes reconnaissance and scanning, and appears in logs as bursts of connections across ranges and ports.
- The attack phase tries to use weaknesses, and post-exploitation shows how far a foothold leads, stopping at proof.
- Testers should list what they leave behind, so test accounts and tools can be removed.
- For each step, record whether it was detected, blocked or unseen; a test where nothing was noticed is still useful information.

### Key terms

- **Reconnaissance**: collecting information about a target before testing it.
- **Exploitation**: using a weakness to gain access or capability.
- **Post-exploitation**: what the tester can reach after the first foothold.
- **Lateral movement**: moving from one system to another inside a network.
- **Debrief**: a meeting where testers explain findings to the people who will fix them.

## Lesson 4: Reading a penetration test report

The report is the product of the test. If the people who must act on it cannot understand it, or put it in a drawer, the money was wasted. This lesson teaches how a report is organised, what a good finding contains, how to judge severity sensibly, how findings combine into attack chains, how to find root causes, how to handle a report that is itself dangerous to leak, and how to challenge a finding fairly. It uses a sample finding from the Brightwell portal test.

### Two readers, two parts

Most reports have two parts for two audiences. The **executive summary** is for leaders: the overall picture, the main themes, what it means for the business, and what decisions they need to make. The **technical section** is for the engineers who fix things, and holds one entry for each finding. Reading only the summary is a common mistake, because the engineers do not get the detail they need and leaders are left with an impression instead of a plan. Ask for the two parts to be read by the right people: the summary goes to those who decide budgets, the findings go to the owners of the systems they describe.

### What a good finding contains

A finding is one weakness, written so that someone else can understand and act on it. It should have a title, the affected system, a **severity** rating, a description, **evidence**, the impact and the recommended fix. Evidence may be a screenshot, a request and the response it produced, or the steps to reproduce the problem. Reproduction steps matter twice: your team can confirm the problem exists before changing anything, and can later confirm that the fix worked.

Here is a finding from the Brightwell test, as a defender would see it:

```text
Finding 07 - Administrative interface exposed to the internet     Severity: High
Affected:    portal.example.com (198.51.100.20), path /admin
Evidence:    Login page reachable from 192.0.2.77 without VPN; no lockout after 20 failed attempts
Impact:      Repeated guessing could expose a privileged account (see finding 04, weak passwords)
Fix:         Restrict /admin to the VPN range; enable lockout and multi-factor authentication
Verify by:   Request from an external address returns an error; lockout triggers after 5 failures
```

Read it line by line. The login page for administrators can be reached by anyone on the internet, and nothing stops repeated guessing. The impact line links it to another finding, weak passwords. The fix has two parts, reduce who can reach it and make guessing useless. The final line says exactly how to check the repair, and that is what turns the finding into a task that can be closed.

### Severity, and why it needs reading

Severity is usually based on the Common Vulnerability Scoring System (CVSS, module 49), and grouped as Critical, High, Medium, Low and Informational. Testers may adjust the rating for your situation, and the reasoning matters more than the label. A medium-rated flaw that leads to customer data can matter more to Brightwell than a high-rated one on an isolated test machine with no data. Read why the tester chose each rating, and add your own knowledge of the business. If the tester rated a finding Medium because the system looked unimportant, but you know it feeds the monthly payroll, say so and raise the priority. The score is an input to your decision, not the decision itself.

### Attack chains and root causes

Findings are rarely independent. Two medium findings, an exposed administrator page and a weak password policy, together give an attacker full access, which neither does alone. Testers describe such an **attack chain** in the report, and you should prioritise the chain, because removing any one link breaks it, and the cheapest link to remove is often the right place to start.

Look also for **root causes**. Ten findings across ten servers might come from a single missing build standard or a patch process that does not cover them. Fixing the cause once is better than ten separate repairs, and it stops the same issue returning (module 47). Asking "why did this exist?" for each group of findings, the missing standard, the untested change or the unowned system, usually points at the real repair.

Separate **confirmed** findings from **possible** ones. A tester may write down a suspected weakness that they could not prove within the allowed time, and it should be handled as something to investigate rather than as proven.

### Handling the report, and disagreeing with it

The report is a map of your weaknesses, so it is as sensitive as the systems it describes. Store it encrypted, share it with named people only, and never send it in plain email or leave it in an open shared folder.

It is also fair to challenge it. If you think a finding is wrong, ask the testers for evidence and reproduction steps. If it turns out to be a **false positive**, record why, so the same question does not come back next year. If a risk is real but will not be fixed, that is not a reason to delete the finding. It needs a documented decision from the owner of the risk, with an end date (module 78).

### In practice

- Hold a short triage meeting with system owners, listing each finding with an owner and a proposed due date.
- Compare findings with what you expected. Findings about problems you already knew point to a fixing problem, not a finding problem.
- Add each fix to your normal tracking process, not to a separate spreadsheet that nobody sees.

### Common mistakes

- Reading only the executive summary. The engineers who fix things need the detail.
- Fixing the finding's example rather than the cause, so the same flaw reappears elsewhere.
- Sharing the report widely, or leaving it in an open shared folder.

### Key ideas

- Reports have an executive summary for leaders and a technical section for engineers.
- A good finding has a title, system, severity, description, evidence, impact and fix, with steps to reproduce.
- Severity is commonly CVSS-based; read the reasoning and adjust for your own business.
- Prioritise attack chains, look for root causes and separate confirmed from possible findings.
- Protect the report, challenge findings with evidence, and document any accepted risk.

### Key terms

- **Finding**: one confirmed or suspected weakness with evidence, impact and advice.
- **Severity**: the rated seriousness of a finding, often based on CVSS.
- **Attack chain**: several weaknesses used together.
- **Root cause**: the underlying reason several issues exist.
- **False positive**: a finding that turns out not to be a real problem.

## Lesson 5: Tracking fixes and retesting

A test is only worth the fixes that follow it. Most of the value is created after the testers have left, in the weeks when the findings are turned into tickets, changes are made, and someone proves they worked. This lesson teaches how to turn a report into tracked work, how to choose between fixing, reducing and accepting a risk, how to retest, how to decide when a finding is really closed, and how to feed what you learned back into detection, standards and training.

### From findings to tickets

Each finding becomes a **ticket** in the same system the team uses for its other work, with an owner, a severity, a due date and a link to the evidence. A separate spreadsheet that only the security team reads is where fixes go to be forgotten. Due dates follow target times agreed beforehand by severity, as in a vulnerability management policy (module 47), so that nobody has to negotiate each one while a critical finding sits open. A good ticket can be read by someone who never saw the report: it says what is wrong, where, why it matters and how to check the fix.

### Fix, reduce or accept

Not every finding is fixed the same way, and the choice should be deliberate. **Remediation** removes the cause, such as patching a flaw or removing the exposed page. **Mitigation** reduces the risk while a full fix is prepared, for example a firewall rule that restricts who can reach the page, or turning off a feature. **Risk acceptance** is a signed decision by the owner of the risk to live with it for a set period, with an expiry date and a review. Acceptance is legitimate only when it is explicit. Leaving a finding open without a decision is not acceptance, just neglect.

For Brightwell's finding 07, remediation would be restricting `/admin` to the VPN and adding lockout and multi-factor authentication. If the VPN project is not ready for six weeks, a mitigation might be a firewall rule allowing only the office address range now, with remediation following.

### Change management

Fixes change production systems, so they go through **change management** (module 16): test in a non-production system first where possible, plan a rollback in case the fix breaks something, and record what changed and when. A fix that causes an outage teaches the business to resist the next one. For example, enabling account lockout on Brightwell's portal sounds simple, but if the helpdesk is not told, the first locked-out customer will phone in with no one prepared to answer. Check what else depends on the thing you change, agree a time with its owner, and write down how to undo it before you start. Many findings need only a small change, but small changes still go through the same steps.

### Retesting and closure

**Retesting** is the check that a fix works. Many testing companies include a retest within a set period, limited to the original findings, and it is worth asking for in the contract. The retest should use the same method that found the problem, so the result is comparable: if the first test reached `/admin` from the internet and guessed passwords, the retest tries the same from the same place.

Mark a finding **closed** only when there is evidence the repair works, not when the ticket says "done". The evidence might be the testers' retest result, a rescan or a screenshot of the request being refused, and the ticket records who verified it and how. This is the same rule as lesson 3 of module 47: a fix is real when a check says so.

### Measuring and feeding back

Track a few **metrics**: the time to fix by severity, the share of findings closed on time, and the number of findings that appear again in a later test. A repeat finding is a sign that the real problem was never fixed, only a symptom. Then feed the lessons back into the wider programme. Add detections for the techniques your analysts missed (lesson 3), update hardening standards (modules 11 and 12), and add the pattern to developer and administrator training (module 51), so the next system is built correctly.

A penetration test is a **point in time**. Systems change daily, new flaws appear, and a clean result in March says little about December. So repeat tests regularly and after major changes, and run continuous scanning (module 47) in between.

### In practice

- Group related findings into one project when they share a cause, such as a missing baseline for web servers.
- Review open findings in a weekly meeting until the critical and high ones are closed, then monthly.
- Keep the final report, the retest results and the closure evidence together, because auditors and insurers ask for them.
- When you close a finding, write one line in the ticket saying what was checked, by whom and on what date.

### Common mistakes

- Closing tickets because a fix was deployed without checking it works.
- Letting low-severity findings sit forever. They are still weaknesses, and some are links in a chain.
- Testing once a year and treating the report as a certificate of security.

### Key ideas

- Every finding becomes a ticket with an owner, severity, due date and evidence link, tracked in the normal system.
- The options are remediation, mitigation or an explicit, time-limited risk acceptance.
- Fixes go through change management, with testing and a rollback plan.
- Retest with the same method, and close a finding only with evidence that the repair works.
- Measure time to fix, on-time closure and repeats, feed the lessons back, and repeat testing regularly.

### Key terms

- **Remediation**: fixing the cause of a weakness.
- **Mitigation**: reducing the risk without fully removing the cause.
- **Risk acceptance**: a documented decision to live with a risk for a set period.
- **Retest**: a repeat check that a specific finding is fixed.
- **Closure evidence**: proof that a fix works, kept with the ticket.
