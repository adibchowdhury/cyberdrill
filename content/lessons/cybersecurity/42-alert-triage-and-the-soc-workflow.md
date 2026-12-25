# Module 42: Alert Triage and the SOC Workflow

A **security operations centre (SOC)** is the team that watches for attacks and responds to them. Detections from the previous modules turn into **alerts**, and someone has to decide, quickly and consistently, which alerts matter. That decision is called triage. This module covers how a SOC is organised, the questions to ask about every alert, how to enrich an alert with context, how to escalate and hand over work in a ticket, and how playbooks and metrics keep the whole process steady. All addresses come from the documentation ranges (198.51.100.0/24 and 203.0.113.0/24), and all names and domains are invented examples.

## Lesson 1: How a SOC is organised

Imagine a company with 800 employees, a few hundred laptops, a dozen servers and a cloud account. Every one of those systems writes logs, and the detection rules you met in the last modules turn some of those logs into alerts. Somebody has to read the alerts, at three in the morning as well as at noon, and decide whether a person has to be woken up. A SOC is the arrangement of people, process and tools that answers that need. By the end of this lesson you should be able to describe who does what in a typical SOC, what tools they use, and where your own first job would fit.

### The problem a SOC solves

Logs are only useful if somebody looks at them. A firewall that records a thousand blocked connections an hour protects nobody on its own; the value comes when a person notices that one address has also been trying to sign in to the file server. Attackers do not keep office hours, so the looking has to happen around the clock. It also has to be done the same way by different people, or the quality of the defence depends on who happens to be on shift.

A SOC is therefore three things together. The **people** are analysts and managers with defined responsibilities. The **process** is the agreed way of handling an alert, from the moment it appears to the moment it is closed. The **technology** is the set of tools that collect data, raise alerts and track the work. A SOC that has expensive tools but no clear process produces a pile of unread alerts; one with a good process but no tools cannot see anything. Keep that triangle in mind, because every later lesson in this module is about the process part.

### Tiers and roles

Most SOCs divide analysts into **tiers**, so that routine work is handled by the people with the least experience while hard problems reach the people best able to solve them. A **Tier 1** analyst watches the alert queue, performs triage on each alert and either closes it or escalates it. A **Tier 2** analyst takes the escalated alerts, investigates them properly by pulling extra logs and checking other systems, and starts containment such as isolating a laptop. A **Tier 3** analyst, often called a senior analyst, incident responder or threat hunter, deals with the hardest incidents, searches for attackers the rules did not catch, and feeds what is learned back into better detections.

Around the analysts sit other roles. A **SOC manager** owns staffing, budget and results. **Detection engineers** write and tune the rules that generate alerts. **Threat intelligence** analysts follow what attackers are doing elsewhere and tell the team what to look for. During a major incident an **incident commander** coordinates people from IT, legal and management. Names and boundaries differ between organisations, and a small company may have three people who do all of it with no tiers. When you join a SOC, ask what each level is expected to do and which decisions need approval; do not assume the names mean what they meant at your last employer.

Follow our example. At 02:14 UTC an alert fires for repeated failed sign-ins to a file server. The Tier 1 analyst on shift opens it, reads the evidence and cannot explain it, so she escalates it. A Tier 2 analyst picks it up, finds the account was used afterwards, and asks the IT team to reset the password. The detection engineer later adds the pattern to a rule so the alert carries more context next time. Each person did the part that suited their skill, and nothing relied on one person knowing everything.

### Shifts, coverage and outsourcing

Because attacks continue overnight, the SOC must cover nights and weekends. Some teams run **shifts** in one location, which means work has to pass cleanly from one group to the next. Larger organisations use a **follow the sun** model, where teams in different time zones take turns during their own daytime. Small organisations often buy the service instead. A **managed security service provider (MSSP)** or a **managed detection and response (MDR)** service watches the customer's systems on their behalf and contacts the customer when it finds something. Outsourcing the watching does not outsource the decisions: someone inside the company still has to approve actions such as disabling an account.

### The tools a SOC works in

Three kinds of tool appear in nearly every SOC. A **SIEM** (security information and event management system, module 34) collects logs from across the organisation and lets analysts search them and receive alerts. **Endpoint detection and response (EDR)** software runs on laptops and servers, watches what programs do and can isolate a machine from the network. A **ticketing system** records every piece of work with an owner, a status and a history, which is how the team proves what was done and hands it on. Many SOCs add a **SOAR** platform (security orchestration, automation and response) that runs repeated steps automatically, such as looking up an address; lesson 5 and module 44 return to it.

### Where triage sits in the response process

Responding to an incident has stages. Older NIST guidance, SP 800-61 Revision 2, described a lifecycle of preparation, detection and analysis, containment, eradication and recovery, and post-incident activity. NIST withdrew that publication in April 2025 and replaced it with Revision 3, which builds incident response on the functions of its Cybersecurity Framework 2.0: Detect, Respond and Recover for the response itself, supported by Govern, Identify and Protect. Revision 3 also treats learning as continuous rather than a step saved for the end. The labels have changed, but the basic sequence of work is still recognisable: first you notice something, then you decide whether it matters, then you limit the damage and fix it, then you learn from it. Triage is the "decide whether it matters" step at the start, and it is the most frequent work a new analyst does.

### In practice

On your first day, learn three things before you touch the queue: who is on call above you, where the escalation list is kept, and which alerts you are allowed to close without asking. These answers differ in every SOC and getting them wrong is the commonest early error.

Separate a **monitoring** role from a **response** role. A Tier 1 analyst usually recommends or requests containment rather than performing it, because isolating a production server or disabling an executive's account can stop the business and normally needs approval. If your SOC has a **runbook**, a written set of steps for each alert type, read the ones for your shift's common alerts before the shift begins. During a busy queue you will not have time to learn them, and relying on memory leads to inconsistent decisions.

### Common mistakes

- Treating the SOC as a place that stops all attacks. It detects and responds. Prevention belongs to controls such as patching, hardening and access management, and the SOC's findings should feed back into them.
- Working alone on something unfamiliar for hours instead of escalating. A fast escalation is a normal, expected part of the job and nobody is judged for it.
- Assuming the tier names mean the same everywhere. Ask what each tier is expected to do in your team.

### Key ideas

- A SOC is people, process and technology working together to watch for attacks and respond to them around the clock.
- Tier 1 triages, Tier 2 investigates and starts containment, Tier 3 handles the hardest cases and improves detections. Names vary.
- Detection engineers, threat intelligence analysts, a manager and incident commanders support the analysts.
- Shifts, follow the sun teams or an MSSP or MDR service provide coverage; decisions about the business stay with the organisation.
- A SIEM, EDR and a ticketing system are the core tools, often joined by SOAR.
- Triage is the first decision in the incident response process.

### Key terms

- **SOC**: security operations centre, the team and tools that monitor and respond to security events.
- **Tier 1, 2, 3**: common levels of analyst responsibility, from triage to deep investigation to expert response.
- **MSSP / MDR**: a managed security service provider, or a managed detection and response service, that watches for threats on behalf of a customer.
- **SIEM**: a system that collects logs and raises alerts from them.
- **SOAR**: security orchestration, automation and response, software that runs repeated response steps.
- **Runbook**: written steps for handling a specific task or alert type.

## Lesson 2: Alert triage: questions to ask

At 02:14 UTC an alert appears in the queue titled "Multiple failed logons followed by a success". Beneath it are forty more alerts from other rules. You cannot investigate everything for an hour each, and you cannot ignore any of it. Triage is the skill of sorting that queue so the dangerous alerts are handled first and the harmless ones stop consuming time. By the end of this lesson you should be able to classify an alert, ask the right questions about it, and record a decision someone else can check.

### Events, alerts and incidents

Three words are easy to mix up. An **event** is anything that is logged, such as a user signing in. An **alert** is an event, or a pattern of events, that a rule decided deserves a human look. An **incident** is a confirmed security event that needs a coordinated response. Most events never become alerts, and most alerts never become incidents. Triage is the step that moves an alert to one of two places: closed as harmless, or escalated because it might be an incident.

When you close an alert you are saying which of four outcomes it was. A **true positive** is a real attack that the rule detected. A **false positive** is an alert for something harmless. A **true negative** is harmless activity that correctly raised no alert, and a **false negative** is a real attack that raised no alert. Triage deals with the first two because only they appear in your queue. False negatives never reach you, which is why hunting and testing, covered later, exist.

A third category matters in practice: the **benign true positive**. Here the rule worked exactly as written and the activity really happened, but it was authorised. A system administrator running a vulnerability scanner will trip a "port scan" rule correctly, and the right answer is to close the alert, not to hunt the administrator. Record these separately from false positives. A false positive says the rule is wrong, whereas a benign true positive says the rule is right and merely noisy, and the detection engineer needs to know which.

### The questions to ask every alert

Experienced analysts run through the same short list each time, and so should you. First, what does the rule detect, and what exactly fired? Read the rule description and the raw log entries, not just the title, because titles are written for brevity and can mislead. Second, which **asset** is involved, meaning the server, laptop or user account, and how important is it? Third, is this **expected** for that user, system and time of day? Fourth, did the same user or host do anything else unusual around the same time? Fifth, what is the worst realistic outcome if this is real?

Apply them to the alert in our example. The rule is about failed logons followed by a success. The raw evidence shows 41 failures between 02:11 and 02:14 UTC against the account `jlee` on the file server FS-02, from the external address 203.0.113.58, then one success. The asset is a file server holding finance documents, so it is important. The time is well outside jlee's normal working hours. No other alerts are visible for jlee yet. The worst realistic outcome is that someone guessed the password and is reading finance files. Five questions have turned a vague title into a clear picture.

### Severity and priority

**Severity** describes how bad the alert would be if it were real. **Priority** is the order in which you actually work, and it also depends on the asset, how quickly things are developing and what else is waiting. They are separate on purpose. A "medium" alert on a domain controller, the server that manages every account in a Windows network, can deserve attention before a "high" alert on a lab machine that holds nothing. When you are unsure which to work first, ask which one would hurt more if you left it for an hour.

### Alert fatigue and why it matters

If a queue is mostly noise, people stop reading it carefully. Analysts begin to close alerts by pattern, because nine out of ten of that type were harmless, and the tenth is the attack. This loss of attention is called **alert fatigue**, and it is one of the main ways real breaches are missed even when the detection worked. Good triage is therefore partly defensive: by recording why you closed each alert and flagging rules that repeatedly waste time, you give detection engineers what they need to reduce the noise at its source.

### In practice

Begin with the alert's raw evidence rather than its title. Read the log entries, the user, the source and destination addresses, and the time, and note the time zone. Then write down your reasoning as you go. "Closed: scheduled backup job, runs nightly at 02:00 from the backup server, matches change CHG-1182" can be checked by a colleague next week. "Closed: looks fine" cannot, and it protects neither you nor the team if the alert turns out to be real.

Decide quickly on the clear cases and set a time limit for unclear ones. Your runbook may give a figure, for example fifteen minutes for a first assessment. If you reach the limit without a decision, escalate and say what you could not determine. A short note for our example might read:

```text
Alert:     Multiple failed logons followed by a success
User:      jlee                       Host: FS-02
Source:    203.0.113.58 (external)    Window: 02:11-02:14 UTC
Facts:     41 failures, then 1 success from the same address
Question:  Is jlee on leave, or travelling? Is 203.0.113.58 a known address?
Decision:  Escalate to Tier 2. Possible password guessing that worked.
```

The note states what is known, names the open questions, and gives a decision. It takes two minutes to write and saves the next person from starting again.

### Common mistakes

- Closing an alert because the same rule was a false positive yesterday. Each alert needs its own look, because the dangerous one often hides among the usual ones.
- Judging only by severity and ignoring the asset. The same alert means something different on a printer and on a payroll database.
- Not recording why an alert was closed, so the next analyst starts from nothing and cannot tell whether your reasoning was sound.

### Key ideas

- An event is logged activity, an alert is something a rule flagged, and an incident is a confirmed security event needing coordinated response.
- Triage separates true positives from false positives, and records benign true positives separately because they tell the detection engineer the rule is right but noisy.
- Five questions guide every alert: what fired, which asset, is it expected, what else happened, and what is the worst realistic outcome.
- Severity says how bad an alert would be if real; priority is the order you work in, and depends on the asset and the situation.
- Alert fatigue makes real attacks easy to miss, so recording reasons and reporting noisy rules is part of the job.

### Key terms

- **Alert**: a notification that a rule or tool found something worth review.
- **True positive / false positive**: a correct alert for a real threat, or an alert for harmless activity.
- **Benign true positive**: a correct detection of real but authorised activity.
- **Severity / priority**: how bad an alert would be if real, and the order in which it is worked.
- **Alert fatigue**: the loss of attention caused by too many low-value alerts.

## Lesson 3: Enrichment and context

Back to alert 7731: 41 failed logons then a success for `jlee` on FS-02 from 203.0.113.58. On its own the alert cannot tell you whether this is a stolen password or an accountant who mistyped hers forty times and then travelled. The facts that settle it are not in the alert. They live in the asset inventory, the HR system, the threat intelligence feed and last week's tickets. Collecting them is called enrichment. By the end of this lesson you should know what context to gather, where it comes from, and how to use it to raise or lower an alert's priority.

### What enrichment is

**Enrichment** means attaching extra information to an alert so that you can judge it. Much of it is automatic: the SIEM or SOAR platform looks up the host and the user and adds the result before you open the alert. The rest you find by hand. The goal is not to collect everything. It is to collect enough to make a defensible decision, and the runbook for each alert type should say which facts that is. Think of it as the difference between reading a headline and reading the article: the alert tells you that something happened, and enrichment tells you to whom, where and whether it was normal. Without it, every alert looks equally mysterious and equally urgent.

### The kinds of context

Six kinds of context cover most alerts. **Asset information** comes from the inventory or a **CMDB** (configuration management database, the record of an organisation's systems). It tells you the owner, role, operating system and criticality of a host, and whether it is patched and has EDR installed. **Identity information** describes the user: department, normal working hours, manager, and whether the account is an administrator, a contractor or someone who has just left. **Network information** tells you whether an address is inside your ranges, which organisation and country own it (a **WHOIS** lookup shows who registered a domain or address block, and an **ASN** lookup shows which network operator announces it), and what the host normally talks to.

**Reputation and threat intelligence** shows whether an address, domain or file hash appears in lists of known-bad indicators (module 38). Treat this as a clue only. A clean result does not prove safety, because new attacker infrastructure has no history, and a bad result may be out of date. **History** is earlier alerts and tickets for the same user, host or address. **Vulnerability data** says whether the target has an unpatched weakness that the observed activity could exploit (module 47 covers vulnerability management). An attempt to exploit a flaw that the host does not have is much less urgent than the same attempt against a host that does.

### Timelines and correlation

A single event is a fact; several events in order are a story. A logon at 02:12 is unremarkable. A logon at 02:12, a new scheduled task at 02:14 and a large upload at 02:20 is the opening of an intrusion. Building a **timeline** means listing the related events in time order, and it often reveals the story at once. To do it, you **correlate** across sources, linking events from different systems that relate to the same activity. The firewall may show the connection, the proxy may show the download, DNS may show the lookup before it and the endpoint may show which program made it. Each log holds one piece, and only together do they show what happened.

Always note the time zone of every timestamp you copy. Mixing local time with UTC is a common cause of wrong conclusions, such as believing an event came before another when it came after. This is why most SOCs work in UTC.

### Context can calm an alert as well as alarm you

Enrichment is not only for proving that something is bad. If the change record shows planned maintenance on that server tonight, a frightening alert may be harmless, and finding that out in two minutes frees you for something real. Similarly, if the "unknown" external address belongs to your payroll vendor, the alert becomes a benign true positive. Good analysts hold both outcomes open until the evidence decides. It also teaches the team something. Each time an alert is explained by a change record or a vendor address, you learn which sources of context answer which questions, and you can ask for that context to be added to the alert automatically so the next analyst does not have to look it up.

### Enriching our example

For alert 7731 the lookups return the following. FS-02 is a file server owned by Finance IT, criticality high, with EDR installed. The account jlee belongs to accounts payable, works 08:00 to 17:00 and has no administrator rights. The address 203.0.113.58 is outside company ranges and is not in the threat intelligence feed, so it is unknown rather than known-bad. jlee has no earlier alerts in 90 days and there is no change record for FS-02 tonight. Put together, an ordinary user has been signed in from an unexplained external address at 02:14 against an important server. That is enough to escalate, even though nothing proves an attack.

### In practice

Use only approved tools for lookups. Public lookup services may keep what you submit, so do not paste internal hostnames, usernames or file contents into a public website unless policy allows it. Searching for a public address or a file hash is normally acceptable. Check an address against both threat intelligence and your own records, because an address flagged on a list may belong to your own vendor.

Put what you found into the ticket as you go, in a compact form:

```text
Enrichment for alert 7731
Host FS-02     File server, owner Finance IT, criticality: high, EDR: installed
User jlee      Accounts payable, normal hours 08:00-17:00, no admin rights
Address        203.0.113.58: not in company ranges, no match in intel feed
History        No prior alerts for jlee in 90 days
Change record  None found for FS-02 tonight
Conclusion     Outside normal hours, external source, no explanation: escalate
```

Anyone reading that block can see the evidence and challenge the conclusion, which is the point.

### Common mistakes

- Treating one reputation lookup as the answer. Reputation is a clue, not a verdict.
- Enriching without limit. Gather what the runbook needs, decide, and move on.
- Leaving the enrichment in your head. Paste what you found into the ticket so others can see it.

### Key ideas

- Enrichment adds asset, identity, network, reputation, history and vulnerability context to an alert so you can judge it.
- Reputation data is a clue: absence of a bad record does not make an address safe.
- A timeline of events from several sources, correlated, shows the story a single alert cannot.
- Use UTC and note time zones to avoid wrong conclusions.
- Context can reduce priority as well as raise it, for example through a change record.
- Use approved tools and do not leak internal data into public lookup sites.

### Key terms

- **Enrichment**: adding context such as asset, user and reputation data to an alert.
- **CMDB**: configuration management database, the record of an organisation's systems.
- **Correlation**: linking events from different sources that relate to the same activity.
- **Timeline**: events laid out in time order to show what happened.
- **WHOIS / ASN lookup**: queries that show who registered a domain or owns a block of addresses.

## Lesson 4: Escalation, handover and ticketing

Triage ends in one of two places. You close the alert with a reason, or you pass it to someone else. Passing it on is where many SOCs lose time, because a vague message means the next person repeats your work, and a missing message means nobody acts. By the end of this lesson you should know when to escalate, what a good ticket contains, and how to hand work over at the end of a shift.

### When to escalate

**Escalation** means passing an alert to someone with more skill or more authority. Typical triggers are a confirmed or likely compromise, a critical asset or privileged account involved, signs of data leaving the organisation, activity that is still spreading, and anything outside your runbook. Notice that the list says "likely", not "proven". Escalate when the alert meets the criteria, not only when you feel certain. Waiting for proof can cost hours during a live attack, while an unnecessary escalation costs a colleague a few minutes.

Some matters have extra rules. A suspected insider or an attack on an executive's account is sensitive, and your organisation will say who may be told. Follow that list and share the matter only with those people. Some incidents also trigger legal or regulatory deadlines for notifying customers or authorities. Deciding whether to notify belongs to the incident lead and the legal team, not to a Tier 1 analyst, so your job is to pass on the facts promptly.

### What a ticket is for

Every alert that needs action gets a **ticket** in the ticketing system, with a unique ID, an owner, a status and a full history. Think of the ticket as the memory of the SOC. You will not remember the 02:14 alert next month, and neither will your colleague who picks it up tomorrow, but the ticket will still be there when an auditor or an investigator asks what was done.

A good ticket lets someone who has never seen the alert understand it in under a minute. It contains a one-line summary, the time in UTC, the affected users, hosts and addresses, the evidence (log lines or the query used to find them), the enrichment, what you have already done, your assessment and what you recommend next. When you close a ticket, give it a clear **disposition**, which is its final classification, such as true positive, false positive, benign true positive or duplicate, plus a sentence explaining why.

### Writing the escalation

An escalation message is a miniature report. It states what you know, what you do not know, and what you need from the reader. Keep facts apart from opinions. "Account jlee logged on from 203.0.113.58 at 02:14 UTC after 41 failures" is a fact anyone can verify. "I believe the password was guessed" is an assessment, and should be labelled as one so that nobody later quotes it as proven.

For urgent cases, do not rely on the ticket alone. Phone or message the on-call person as well, because a ticket may sit unread for an hour. Say what you did in the ticket, including what you chose not to do. If you took no containment action because you lack authority, state that, so the receiver does not assume the account is already locked.

### Handover between shifts

A **handover** applies the same discipline when one team's shift ends and another's begins. The outgoing team lists the open incidents, what each is waiting for and from whom, any deadlines that are close, and anything unusual they noticed even if it did not become an alert. Verbal handovers are quick but are forgotten, so write the key points in the ticket or the shift log. The incoming analyst should be able to read the log and continue without phoning the person who has gone home. Good handovers also say what the outgoing analyst would do next if they stayed, such as "I was about to check whether jlee's account touched the payroll share". That single sentence turns a pile of open tickets into a plan, and it stops the same investigation being started twice by two different people.

### Example

Here is the escalation for our example alert, as it would appear in a ticket:

```text
ESCALATION - INC-4035-07                                  Priority: High
Summary:   Possible password guessing success against jlee (Accounts Payable)
Evidence:  41 failed logons 02:11-02:14 UTC from 203.0.113.58, then success
           (Windows event 4625 x41, then 4624, logon type 3, host FS-02)
Context:   External address, outside working hours, no change record, no leave
Done:      Enriched user, host and address. No containment taken.
Unknown:   Whether the account was used after the logon.
Request:   Tier 2 to review file access by jlee after 02:14 and decide on
           password reset and session revocation.
```

Event 4625 is Windows' record of a failed logon and 4624 of a successful one (module 31). Logon type 3 means a network logon, such as connecting to a shared folder. The note ends with a precise request, which is what lets Tier 2 act at once. Compare it with the one-line version, "jlee has failed logons, please look": that version forces Tier 2 to rebuild the evidence from the SIEM before they can even decide whether to act, and at 02:30 that delay is the attacker's gain.

### In practice

Write the note so it stands alone. If the reader would have to open three other tickets to understand it, copy the essentials in. Stay reachable after escalating, because Tier 2 will have questions, and follow up if the ticket goes quiet. Never take containment actions you are not authorised to take, and record any you do take, with the time.

### Common mistakes

- Escalating with a one-line ticket such as "please check this". The next person has to start again.
- Taking containment actions you are not authorised to take, or taking them without recording them.
- Letting an escalated ticket go quiet. Stay available to answer questions, and follow it up.

### Key ideas

- Escalate when the alert meets the criteria, such as likely compromise, critical assets or spreading activity, not only when you are certain.
- Every alert needing action gets a ticket with a summary, UTC times, evidence, enrichment, actions taken, assessment and recommendation.
- Facts and assessments are written apart and labelled.
- Urgent cases need a call or message as well as a ticket.
- Handover at shift change lists open work, what it waits for, deadlines and anything unusual.
- Notification decisions and sensitive matters follow organisational rules and belong to the people the process names.

### Key terms

- **Escalation**: passing an alert or incident to a more senior person or team.
- **Ticket**: the tracked record of a piece of work, with its owner, status and history.
- **Disposition**: the final classification of an alert, such as true positive or false positive.
- **Handover**: the transfer of open work and context between shifts or teams.
- **Containment**: limiting the spread or impact of an incident, for example by isolating a host.

## Lesson 5: Playbooks and metrics

Two analysts receive the same phishing report on the same morning. One deletes the email and closes the ticket. The other checks who else received it, blocks the sender, searches for clicks and resets one password. The company is only as safe as the weaker of the two answers. A playbook removes that gap by writing down how the team handles each kind of alert. Metrics then show whether the process is working. By the end of this lesson you should be able to describe what a good playbook contains, which parts to automate, and which measures a SOC uses and what each one tells you.

### What a playbook is

A **playbook** is a documented, repeatable response to a type of alert or incident, such as phishing, malware on an endpoint or a suspicious sign-in. It lists the questions to ask, the checks to run, the decision points and the escalation path, usually as a numbered checklist or a flowchart. A **runbook** is closely related. Some teams use the two words interchangeably, and others use "playbook" for the response to an incident type and "runbook" for the detailed steps of one task, such as how to isolate a host in the EDR console. Ask which convention your team follows.

A good playbook is short enough to follow under pressure. It names who may take each action, because "block the sender" means something different for a Tier 1 analyst who may only request it and a Tier 2 analyst who may do it. And it states what to do when the answer is unclear, since real alerts rarely match the diagram exactly. A playbook that says "if unsure, escalate to Tier 2 with the evidence so far" is more useful than one that pretends every case is clear.

Here is the summary of a playbook for a suspicious sign-in, the kind of alert in our running example:

```text
Playbook: Suspicious sign-in (summary)
1. Confirm source address, user, time and result in the sign-in log.
2. Check the user's normal location and hours; check leave and travel records.
3. Look for activity after the sign-in: new MFA method, mailbox rules, file access.
4. If any is unexplained: escalate to Tier 2 and request a password reset.
5. If all is explained: close as benign true positive and note the reason.
```

Every step is a check an analyst can do, every branch ends in an action, and nothing relies on remembering.

### Automation with SOAR

Many playbook steps are routine: look up an address, fetch the sender's details, open a ticket, add the enrichment to it. A **SOAR** platform can run these steps automatically, so the analyst opens an alert that already carries its context. The most advanced playbooks also act, for example by deleting a phishing email from every mailbox. Automate the boring, well-understood steps first. Keep a human decision before any action that can cause harm, such as disabling accounts or isolating servers, because an automation that runs on a false positive spreads the mistake at machine speed. Automate only what you fully understand.

### Keeping playbooks alive

A playbook is never finished. After each incident, ask which step was missing or wrong and fix it. When a rule is repeatedly a false positive, update the playbook or tell the detection engineer so the rule can be tuned (module 36). A playbook that nobody maintains becomes a source of mistakes, because it describes systems and people that no longer exist. Put a review date on each one. A simple rule works well: every playbook has an owner, and the owner rereads it every six months or after any incident in which it was used, whichever comes first. Without a named owner, nobody feels responsible for noticing that the EDR console was replaced last year and step three now points at a screen that no longer exists.

### Measuring the SOC

A SOC measures its work to find problems and to show its value, not to rank individuals. The common measures are about time. **Time to detect** is how long passes between the malicious activity starting and an alert, reported as the mean (average) as MTTD. **Time to acknowledge** is how long an alert waits before an analyst picks it up (MTTA). **Time to respond or resolve** is how long until the incident is contained or closed (MTTR). The letter R stands for several things, such as respond, recover or resolve, so check how your organisation defines it before comparing numbers with anyone else's.

Other measures count things: the **false positive rate** per rule (the share of its alerts that were harmless), the volume of alerts per analyst, and the share of alerts that are escalated. A rule with a 95 percent false positive rate is a candidate for tuning, which means adjusting it to cut noise without losing real detections. A falling time to acknowledge shows the queue is under control. Rising escalations might show more attacks, or analysts who are unsure, and only reading the tickets tells you which.

Metrics can mislead, as lesson 7 shows in detail. The basic defence is to pair every speed measure with a quality check. If a team is rewarded only for closing alerts quickly, it will close them carelessly. A supervisor who reads a sample of closed tickets each week catches that.

### In practice

When the same false positive turns up again and again, do not just close it each time. Tell the detection engineer, with the rule name and a few examples, so the rule can be tuned. Follow the playbook as written, and when it is wrong or missing a step, say so in a note on the ticket. That feedback is how playbooks improve, and it is far more useful than quietly working around the problem.

Review closed tickets weekly. Ask which rules produced the most noise, which alerts took longest and which playbook steps people skipped. Skipped steps usually mean the step is unclear, pointless or too slow, and each of those needs fixing.

### Common mistakes

- Writing a playbook once and never reviewing it, or writing one so long that nobody reads it.
- Automating a step that nobody fully understands, so the automation spreads mistakes faster.
- Judging analysts only by how fast they close alerts.

### Key ideas

- A playbook records the repeatable response to an alert type, with checks, decisions and escalation paths, so different people give the same answer.
- Good playbooks are short, name who may act, and say what to do when unsure.
- SOAR automates routine lookups and ticketing; keep a human decision before harmful actions.
- Playbooks are living documents, updated after incidents and noisy rules.
- MTTD, MTTA and MTTR measure time; false positive rate and alert volume measure noise and load.
- Pair speed measures with quality checks.

### Key terms

- **Playbook**: a documented, repeatable response to a kind of alert or incident.
- **MTTD / MTTA / MTTR**: mean time to detect, to acknowledge and to respond or resolve.
- **False positive rate**: the share of a rule's alerts that turn out to be harmless.
- **Tuning**: adjusting a detection rule to reduce noise without losing real detections.
- **Automation**: using software to carry out routine response steps without manual work.

## Lesson 6: Writing the escalation note

Think of the person who receives your escalation. It is 02:30. They were asleep or busy with something else, they cannot see your screen, and they need to decide in a minute or two whether to act and how. The escalation note is everything they have. A good one saves the responder the first twenty minutes of the incident. A bad one costs those twenty minutes and sometimes the whole opportunity to stop the attacker. By the end of this lesson you should be able to write a note that lets the reader understand the situation from the first two lines and act on the rest.

### Lead with the conclusion

Journalists call it putting the headline first. State what you think is happening, how sure you are, and what you need from the reader, before any detail. "Probable compromised account, medium confidence, please review for containment" tells the reader what kind of problem this is, whether to hurry, and what is being asked, in one line. If they read nothing else, they can still act on it.

Stating **confidence** openly (low, medium or high) is part of that. It does not mean pretending to a certainty you lack, and it does not mean hedging every sentence. It means telling the reader how much weight the conclusion will bear, so that a "low confidence" note gets a quick look and a "high confidence" note gets someone out of bed.

### Evidence, facts and judgement

After the conclusion comes the evidence: the alert name and ID, the user and host, the times with their time zone (UTC, ideally), the source address, and the log lines or queries that support each claim. Link to the ticket and the raw events instead of pasting pages of output, and when you do paste a line, say which part matters.

Keep **facts apart from judgement**. "The sign-in came from an address in a country the user has never used" can be checked against a log. "The user is probably travelling" is a guess. If you write the guess without a label, a later reader will repeat it as if it were established, and the investigation may follow the wrong trail. Mark guesses as guesses and suggest how to test them.

### What you ruled out and what you did not do

Record the checks you made and what they showed, including the ones that found nothing. "User is not on leave, address is not in the VPN range, no malware alerts on the laptop" prevents the next analyst repeating those checks, and it shows the limits of your search. A negative result is evidence too.

Then state exactly what has and has not been done. If you have not contacted the user, reset the password or isolated the host, say so in plain words. Never leave the reader to assume that a containment step happened, because an attacker can keep using an account that everyone believes is already locked. Add how urgent it is and why. An administrator account, a domain controller, data leaving the network or a spreading pattern changes the priority, so mention it and use your organisation's severity scale.

### Handle sensitive data carefully

A ticket may be readable by many people. Include only the data the reader needs. Do not paste passwords, full message bodies or personal data about the user beyond what the case requires. Refer to the evidence by location, such as the log name and time range, so that the reader with the right access can open it. This also protects the user. The person whose account is under suspicion may turn out to be entirely innocent, and a ticket that spreads their personal details around the SOC is a privacy problem that outlasts the alert. Following the principle of least information keeps the incident record useful without making it a liability.

### A complete example

This note follows the structure described and works for most alerts:

```text
SUMMARY: Probable compromised account (medium confidence). Needs Tier 2 review and likely containment.
ALERT: "Impossible travel" ALR-20418, raised 2026-12-18 02:14 UTC
WHO/WHERE: j.ortega, laptop LT-0412 (normal), sign-in from 203.0.113.50 (new country)
EVIDENCE:
  - 02:09 UTC sign-in success from 203.0.113.50; previous sign-in 01:20 UTC from the office
  - 02:11 UTC new inbox rule created forwarding to an external address
  - No MFA prompt recorded for the 02:09 sign-in
CHECKED / RULED OUT: user is not on leave; address not in the VPN range; no malware alerts on LT-0412
NOT DONE: user not contacted; password and sessions not reset
RECOMMEND: revoke sessions, reset password, review mailbox rules and recent file access
```

"Impossible travel" is a detection for two sign-ins from places too far apart for one person to have travelled between them in the time. Look at what the note does. The first line says what and how sure. The evidence is time-ordered and each line is checkable. The unknowns and the undone steps are explicit, and the recommendation is concrete. The inbox rule forwarding mail outside the company is the detail that raises urgency, and it is in the evidence where it cannot be missed.

### In practice

Before you submit, read the note as if you were the receiver and ask whether they could act on it without asking you a question. If not, add the missing line. Use the same layout every time, so the team learns where to look for each item. When you hand over at the end of a shift, add what you were about to do next, so the incoming analyst can pick up in the middle.

### Common mistakes

- Writing "please investigate" with no evidence, so the receiver starts from zero.
- Mixing facts and guesses, so the guess is quoted later as if it were proven.
- Leaving out the checks that found nothing.
- Pasting raw logs with no explanation of which lines matter.
- Giving times with no time zone, which causes errors when teams work in different regions.

### Key ideas

- Write for a tired, busy reader who has not seen your screen.
- Lead with the conclusion, your confidence and what you need.
- Support each claim with checkable evidence in UTC, and label facts and guesses separately.
- Record what you ruled out and what you have not done, so nobody assumes containment happened.
- State urgency and why, and keep sensitive data to what the reader needs.
- Use one consistent layout and read the note as the receiver before sending it.

### Key terms

- **Escalation note**: the written handover that passes an alert to the next tier or responder.
- **Confidence**: how sure you are of a conclusion, stated openly (for example low, medium or high).
- **Fact versus judgement**: what the data shows versus what you infer from it.
- **Containment**: actions that stop an incident spreading, such as isolating a host or resetting a password.

## Lesson 7: SOC metrics that mislead

A SOC reports to its manager that the mean time to respond fell from four hours to two, alerts closed per analyst rose by a third, and the false positive rate is the lowest ever. The dashboard is green. Yet in the same quarter an attacker lived in the network for three weeks without anyone noticing. How can both be true? Because each of those numbers can improve while security gets worse. Lesson 5 introduced the usual SOC measures. This lesson teaches you to read them sceptically and to choose better ones. By the end you should be able to name the common ways a metric misleads and what to put beside it to keep it honest.

### When the target replaces the goal

**Goodhart's law** says that when a measure becomes a target, it stops being a good measure. Suppose analysts are judged on how quickly they close alerts. Closing quickly takes less effort than investigating well, so people learn to close quickly, and the number improves while the quality drops. Nobody needs to act dishonestly for this to happen, because people respond to what they are measured on. The remedy is not to stop measuring but to measure the thing you actually want (correct decisions) as well as the thing that is easy to count (speed), for example by having a senior analyst review a random sample of closed tickets each week.

### Averages hide the tail

The mean time to respond adds up all the times and divides by the count. If nine incidents took thirty minutes and one took three days, the mean works out at about seven and a half hours, and it describes none of the incidents. The slow one is the one that mattered. Use the **median**, the middle value, which shows what is typical, together with a high **percentile** such as the 90th, which is the time that nine in ten cases beat. Then look at the slowest cases one by one and ask why they were slow. Medians and percentiles tell you about the experience of most cases and the worst of them, while a mean tells you about neither.

### Volume is not workload

Ten thousand alerts a day sounds like a crisis. If nearly all of them close automatically in seconds and the real analyst time is a hundred minutes, the team is fine. Ten alerts a day that each need a full day of investigation are a bigger problem, and the count will never show it. Measure the time spent, not only the number of alerts, and compare the two over weeks to see whether tuning is working. A manager who sees both figures can tell the difference between a team that is drowning and a team that is simply busy with cheap work, and can decide whether the next hire should be an analyst or a detection engineer.

### Low false positives can be a warning

A rule that produces few false positives is better, unless it is so tight that it never fires at all. A rule that was "tuned" until it ignores everything has a perfect false positive rate and detects nothing. Pair noise measures with measures of **coverage**, which means how much of the attacker behaviour you care about your detections can actually see. One practical way is to count how many MITRE ATT&CK techniques (module 40) you can detect and how recently you tested them.

### The missing denominator and the missing incidents

"We detected 40 phishing emails this month" means little without the denominator. If 4,000 arrived and 40 were detected, that is a very different statement from 50 arrived and 40 were detected. Also ask who found them: filters, or users who reported them.

The deepest problem is that time to detect only counts incidents you found. The ones you never detected are missing from the data, so the average always looks better than the truth. Only tests can fill that gap. Exercises, red team and purple team activity (module 41), and scripted tests that run known techniques against your own systems with permission, show what the numbers leave out. If a test technique goes undetected, that is a measurement your dashboard could not have produced.

### Closing is not the same as resolving

A ticket closed as "benign" with no reason, or one that is reopened a week later, flatters the closure numbers while the problem persists. Track the **reopen rate**, the share of closed tickets later reopened, and read a sample of closures. A high reopen rate suggests analysts are closing before they have finished. The same applies to tickets closed as "benign" with an empty reason field: nobody can check them later, and if the activity was in fact an attack, the closure hides it. Insist that every closure carries a sentence of explanation, and sample those sentences when you review, because a vague reason such as "expected" is as unhelpful as no reason at all. Reopens and vague closures are cheap to count and they point straight at the habits that let real incidents slip through.

### Comparing fairly

When a chart changes, do not assume the cause. Rising escalations might mean worse security, better detection, or simply a new log source that produces more alerts. Write the changes you made, such as new rules, new data sources and staffing changes, next to the chart so the reader can see what else happened. Do not compare analysts or teams using numbers that depend on the mix of alerts they received, because one person may have been given the hard ones.

### In practice

Take last month's mean time to respond and pull the median, the 90th percentile and the five slowest tickets. Compare what each tells you. Pick one metric your SOC reports and write down how someone could make it look better without improving security, then add a counter-measure. For a rule that rarely fires, run a test event that should trigger it and confirm the alert appears. Ask of every chart which decision it would change and who makes that decision, and remove charts nobody acts on. Report confidence and limits with every figure: "Detection time improved by 20% on the 62 incidents we found; we cannot measure the ones we did not" is more honest than the headline alone.

### Common mistakes

- Setting a target for a metric, then rewarding people for hitting it.
- Reporting a mean when the data has a few very long cases.
- Treating "no alerts" or "no incidents" as proof of security.
- Comparing teams or analysts using numbers that depend on the mix of alerts they were given.
- Letting a dashboard grow until nobody can say what each number is for.

### Key ideas

- A measure that becomes a target stops being reliable (Goodhart's law); pair speed with quality review.
- Means hide long cases: use the median, a high percentile and a look at the slowest incidents.
- Alert volume is not workload; count the time spent.
- A very low false positive rate can mean a rule that never fires, so measure coverage as well.
- Numbers need denominators, and undetected incidents never appear in detection data; tests fill the gap.
- Track reopen rates and annotate charts with changes, to compare like with like.

### Key terms

- **Goodhart's law**: a measure that becomes a target stops being a reliable measure.
- **Median and percentile**: summaries that show typical and worst-case values better than a mean.
- **Coverage**: how much of the attacker behaviour you care about your detections can see.
- **Reopen rate**: the share of closed tickets that are later reopened, a sign of closing too early.
