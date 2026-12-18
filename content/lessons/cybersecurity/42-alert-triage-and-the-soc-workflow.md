# Module 42: Alert Triage and the SOC Workflow

A **security operations centre (SOC)** is the team that watches for attacks and responds to them. Detections from the previous modules turn into **alerts**, and someone has to decide, quickly and consistently, which alerts matter. That decision is called triage. This module covers how a SOC is organised, the questions to ask about every alert, how to enrich an alert with context, how to escalate and hand over work in a ticket, and how playbooks and metrics keep the whole process steady. All addresses come from the documentation ranges (198.51.100.0/24 and 203.0.113.0/24), and all names and domains are invented examples.

## Lesson 1: How a SOC is organised

A SOC is people, process and technology working together, not just a room full of screens.

### Key ideas
- Most SOCs split analysts into **tiers**. **Tier 1** analysts watch the alert queue, triage each alert and close or escalate it. **Tier 2** analysts investigate escalated alerts in depth and start containment. **Tier 3** (often called senior analysts, hunters or incident responders) handle the hardest incidents, hunt for threats and improve detections. Names and boundaries differ between organisations; some small teams have no tiers at all.
- Other roles support the analysts: a **SOC manager** who owns staffing and results, **detection engineers** who write and tune rules, **threat intelligence** analysts, and **incident responders** who lead a major incident.
- Many SOCs run in **shifts** to cover nights and weekends, so work must pass cleanly from one team to the next. Others use a "follow the sun" model across time zones, or a managed provider (an MSSP or MDR service) that watches on the customer's behalf.
- The main tools are a **SIEM** to collect and search logs (module 34), endpoint detection and response (EDR) for workstations and servers, a **ticketing system** to track work, and often a **SOAR** platform that automates repeated steps.
- A SOC's work follows the incident response lifecycle from NIST, which covers preparation, detection and analysis, containment, eradication and recovery, and lessons learned. Triage sits at the start of detection and analysis.

### In practice
- On day one, learn three things: who is on call above you, where the escalation list is, and which alerts you are allowed to close alone.
- Know the difference between a **monitoring** role and a **response** role. A Tier 1 analyst usually recommends or requests containment; isolating a server or disabling an executive's account often needs approval.
- Read the SOC's **runbook** for each alert type before the shift starts. Do not rely on memory during a busy queue.

### Common mistakes
- Treating the SOC as a place that stops all attacks. It detects and responds; prevention belongs to controls such as patching, hardening and access management.
- Working alone on something unfamiliar for hours instead of escalating. A fast escalation is a normal, expected part of the job.
- Assuming the tier names mean the same everywhere. Ask what each tier is expected to do in your team.

### Key terms
- **SOC**: security operations centre, the team and tools that monitor and respond to security events.
- **Tier 1, 2, 3**: common levels of analyst responsibility, from triage to deep investigation to expert response.
- **MSSP / MDR**: a managed security service provider, or a managed detection and response service, that watches for threats on behalf of a customer.
- **SOAR**: security orchestration, automation and response, software that runs repeated response steps.
- **Runbook**: written steps for handling a specific task or alert type.

## Lesson 2: Alert triage: questions to ask

Triage means sorting alerts so the most serious get attention first and the harmless ones stop costing time.

### Key ideas
- An **event** is anything that is logged. An **alert** is an event or pattern a rule decided is worth a human look. An **incident** is a confirmed security event that needs a coordinated response. Most alerts never become incidents.
- Every alert ends up in one of four groups. A **true positive** is a real attack that was detected. A **false positive** is an alert for something harmless. A **true negative** is harmless activity that raised no alert. A **false negative** is a real attack that raised no alert. Triage deals with the first two; tuning and hunting find the last.
- A third answer exists: a **benign true positive**, where the rule worked as written and the activity is real but authorised, such as an administrator running a scanning tool. Record these separately so detection engineers can see which rules are noisy.
- A short list of questions guides every alert:
  - What does the rule detect, and what exactly fired?
  - Which **asset** (server, laptop, user account) is involved, and how important is it?
  - Is this **expected** for that user, system or time of day?
  - Is there other activity from the same user or host around the same time?
  - What is the **worst realistic outcome** if this is real?
- **Severity** describes how bad the alert would be if real. **Priority** is the order you work in, and also depends on the asset, how fast things are moving and what else is waiting. A medium alert on a domain controller can outrank a high alert on a test machine.
- **Alert fatigue** is what happens when a queue is mostly noise. Analysts begin to close alerts without looking, and real attacks slip through.

### In practice
- Begin with the alert's raw evidence, not its title. Read the log entries, the user, the source and destination, and the time.
- Write down your reasoning as you go. "Closed: scheduled backup job, runs nightly at 02:00 from the backup server, matches change CHG-1182" can be checked later. "Closed: looks fine" cannot.
- Decide fast on the clear cases, and use a time limit for the unclear ones. If you cannot reach a decision in the time your runbook allows, escalate.

```text
Alert:     Multiple failed logons followed by a success
User:      jlee                       Host: FS-02
Source:    203.0.113.58 (external)    Window: 02:11-02:14 UTC
Facts:     41 failures, then 1 success from the same address
Question:  Is jlee on leave, or travelling? Is 203.0.113.58 a known address?
Decision:  Escalate to Tier 2. Possible password guessing that worked.
```

### Common mistakes
- Closing an alert because the same rule was a false positive yesterday. Each alert needs its own look.
- Judging only by severity and ignoring the asset. The same alert means something different on a printer and on a payroll database.
- Not recording why an alert was closed, so the next analyst starts from nothing.

### Key terms
- **Alert**: a notification that a rule or tool found something worth review.
- **True positive / false positive**: a correct alert for a real threat, or an alert for harmless activity.
- **Benign true positive**: a correct detection of real but authorised activity.
- **Severity / priority**: how bad an alert would be if real, and the order in which it is worked.
- **Alert fatigue**: the loss of attention caused by too many low-value alerts.

## Lesson 3: Enrichment and context

An alert is a starting point. Enrichment adds the facts you need to decide what it means.

### Key ideas
- **Enrichment** means attaching extra information to an alert. Much of it is automated by the SIEM or SOAR platform; the rest an analyst looks up by hand.
- Useful context includes:
  - **Asset information** from an inventory or CMDB: owner, role, operating system, criticality, and whether it is patched and protected by EDR.
  - **Identity information**: the user's department, normal working hours, manager, privileges and whether they are an administrator, contractor or leaver.
  - **Network information**: whether an address is internal or external, its country and owner (from a WHOIS or ASN lookup), and what the host normally talks to.
  - **Reputation and threat intelligence**: whether an address, domain or file hash appears in known-bad lists (module 38). A clean reputation does not prove safety, because new infrastructure has no history.
  - **History**: earlier alerts and tickets for the same user, host or address.
  - **Vulnerability data**: whether the target has an unpatched weakness the activity could exploit (module 47 covers vulnerability management).
- Look at the **timeline**. A single login at 02:12 is one fact; a login at 02:12, a new scheduled task at 02:14 and a large upload at 02:20 is a story.
- **Correlate** across sources. The firewall, the proxy, DNS logs and the endpoint often each hold a piece, and together they show what happened.
- Context can lower priority as well as raise it. If a change record shows planned maintenance on that server, a scary-looking alert may be harmless.

### In practice
- Use only approved tools for lookups. Do not paste internal hostnames, usernames or file contents into a public website unless the policy allows it; a public lookup service may keep what you submit. Searching for a public address or a file hash is normally acceptable.
- Check an address against both threat intelligence and your own records. An address flagged on an intelligence list may belong to your own vendor.
- Note the time zone of every timestamp you copy. Mixing local time and UTC is a common cause of wrong conclusions, which is why SOCs usually work in UTC.

```text
Enrichment for alert 7731
Host FS-02     File server, owner Finance IT, criticality: high, EDR: installed
User jlee      Accounts payable, normal hours 08:00-17:00, no admin rights
Address        203.0.113.58: not in company ranges, no match in intel feed
History        No prior alerts for jlee in 90 days
Change record  None found for FS-02 tonight
Conclusion     Outside normal hours, external source, no explanation: escalate
```

### Common mistakes
- Treating one reputation lookup as the answer. Reputation is a clue, not a verdict.
- Enriching without limit. Gather what the runbook needs, decide, and move on.
- Leaving the enrichment in your head. Paste what you found into the ticket so others can see it.

### Key terms
- **Enrichment**: adding context such as asset, user and reputation data to an alert.
- **CMDB**: configuration management database, the record of an organisation's systems.
- **Correlation**: linking events from different sources that relate to the same activity.
- **Timeline**: events laid out in time order to show what happened.
- **WHOIS / ASN lookup**: queries that show who registered a domain or owns a block of addresses.

## Lesson 4: Escalation, handover and ticketing

Good analysts are judged as much on how they pass work on as on how they investigate.

### Key ideas
- **Escalation** means passing an alert to someone with more skill or more authority. Typical triggers are: confirmed or likely compromise, a critical asset or privileged account involved, signs of data leaving the organisation, activity that is still spreading, or anything outside the analyst's runbook.
- Escalate when the alert **meets the criteria**, not only when you feel certain. Waiting for proof can cost hours during a live attack.
- Every alert gets a **ticket** in the ticketing system, with a unique ID, an owner, a status and a full history. A good ticket lets someone who has never seen the alert understand it in under a minute.
- A useful ticket contains: a one-line summary, the time (in UTC), affected users, hosts and addresses, the evidence (log lines or query used), the enrichment, what you have done, your assessment and what you recommend next.
- Close tickets with a clear **disposition**, such as true positive, false positive, benign true positive or duplicate, and a note explaining the reason.
- A **handover** is the same discipline applied at shift change. The outgoing team lists open incidents, what is waiting on others, any approaching deadlines and anything unusual they noticed. Some organisations have legal or regulatory deadlines for notifying others after certain incidents, so decisions about notification go to the incident lead, not the Tier 1 analyst.
- Escalating a sensitive matter, such as a suspected insider or an executive's account, follows the confidentiality rules of your organisation. Share it only with the people the process names.

### In practice
- Write the escalation note so it stands alone. State what you know, what you do not know and what you need from the reader.
- Keep facts and opinion apart. "Account jlee logged on from 203.0.113.58 at 02:14 UTC after 41 failures" is a fact. "I believe the password was guessed" is an assessment.
- Phone or message the on-call person for urgent cases as well as writing the ticket. A ticket alone may sit unread.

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

### Common mistakes
- Escalating with a one-line ticket such as "please check this". The next person has to start again.
- Taking containment actions you are not authorised to take, or taking them without recording them.
- Letting an escalated ticket go quiet. Stay available to answer questions, and follow it up.

### Key terms
- **Escalation**: passing an alert or incident to a more senior person or team.
- **Ticket**: the tracked record of a piece of work, with its owner, status and history.
- **Disposition**: the final classification of an alert, such as true positive or false positive.
- **Handover**: the transfer of open work and context between shifts or teams.
- **Containment**: limiting the spread or impact of an incident, for example by isolating a host.

## Lesson 5: Playbooks and metrics

Consistency is what lets a team of different people handle the same alert the same way.

### Key ideas
- A **playbook** is a documented, repeatable response to a type of alert or incident, such as phishing, malware on an endpoint, or a suspicious login. It lists the questions to ask, the checks to run, the decision points and the escalation path. It is often written as a flowchart or a numbered checklist. A **runbook** is similar, and some teams use the words interchangeably; others use "playbook" for the response to an incident type and "runbook" for the detailed steps of a single task.
- A good playbook is short enough to follow under pressure, names who may take each action, and states what to do when the answer is unclear.
- **SOAR** tools can run the routine steps automatically: look up an address, fetch the sender's details, open a ticket, and even delete a phishing email from every mailbox. Automate the boring, well-understood steps first, and keep a human decision point before actions that can cause harm, such as disabling accounts.
- Playbooks are **living documents**. After each incident, and when a rule is repeatedly wrong, update them. A playbook nobody maintains becomes a source of mistakes.
- A SOC measures its work to find problems and show value, not to rank individuals. Common measures are:
  - **Time to detect**: how long between the activity starting and an alert (often called MTTD, mean time to detect).
  - **Time to acknowledge**: how long an alert waits before an analyst picks it up (MTTA).
  - **Time to respond or resolve**: how long until the incident is contained or closed (MTTR). The letter R is used for several things, such as respond, recover or resolve, so check how your organisation defines it.
  - **False positive rate** per rule, the volume of alerts per analyst, and the share of alerts that are escalated.
- Metrics can mislead. A team rewarded only for closing alerts quickly may close them carelessly. Pair speed measures with quality checks, such as a supervisor reviewing a sample of closed tickets.

### In practice
- When the same false positive appears again and again, do not simply close it each time. Tell the detection engineer, with the rule name and examples, so the rule can be tuned (module 36).
- Follow the playbook, and when it is wrong or missing a step, say so in a note. That feedback is how playbooks improve.
- Review closed tickets weekly. Ask which rules produced the most noise, which alerts took the longest and which playbook steps people skipped.

```text
Playbook: Suspicious sign-in (summary)
1. Confirm source address, user, time and result in the sign-in log.
2. Check the user's normal location and hours; check leave and travel records.
3. Look for activity after the sign-in: new MFA method, mailbox rules, file access.
4. If any is unexplained: escalate to Tier 2 and request a password reset.
5. If all is explained: close as benign true positive and note the reason.
```

### Common mistakes
- Writing a playbook once and never reviewing it, or writing one so long that nobody reads it.
- Automating a step that nobody fully understands, so the automation spreads mistakes faster.
- Judging analysts only by how fast they close alerts.

### Key terms
- **Playbook**: a documented, repeatable response to a kind of alert or incident.
- **MTTD / MTTA / MTTR**: mean time to detect, to acknowledge and to respond or resolve.
- **False positive rate**: the share of a rule's alerts that turn out to be harmless.
- **Tuning**: adjusting a detection rule to reduce noise without losing real detections.
- **Automation**: using software to carry out routine response steps without manual work.

## Lesson 6: Writing the escalation note

When an alert is real, or you cannot rule it out, the next person has to pick it up without starting again. The escalation note is the handover. A good one saves the responder the first twenty minutes of the incident.

### Key ideas
- Write for a reader who is tired, busy and has not seen your screen. They should understand the situation from the first two lines and be able to act from the rest.
- Put the **conclusion first**: what you think is happening, how sure you are, and what you need from them. For example, "Probable compromised account, medium confidence, please review for containment."
- Then give the **evidence**: the alert name and ID, the user and host, the times (with time zone, ideally UTC), the source address, and the log lines or queries that support each claim. Link to the ticket and the raw events rather than pasting pages of output.
- Separate **facts from judgement**. "The sign-in came from an address in a country the user has never used" is a fact. "The user is probably travelling" is a guess. Label guesses as guesses.
- Record **what you checked and what you ruled out**, including the checks that found nothing. It stops the next analyst repeating them and shows the limits of your search.
- State **what has and has not been done**. If you have not contacted the user, reset the password or isolated the host, say so. Never leave the reader to assume a containment step happened.
- Say **how urgent it is and why**: an admin account or a domain controller, active data movement, or a spreading pattern changes the priority. Follow your organisation's severity scale.
- Keep sensitive data to what the reader needs. Do not paste passwords, full message bodies or personal data into a ticket that many people can read.

### In practice
- A structure that works for most alerts:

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

- Before you submit, read the note as if you were the receiver. Could they act on it without asking you a question?
- Use the same note layout every time, so the team learns where to look for each item.
- When you hand over at the end of a shift, add what you were about to do next.

### Common mistakes
- Writing "please investigate" with no evidence, so the receiver starts from zero.
- Mixing facts and guesses, so the guess is quoted later as if it were proven.
- Leaving out the checks that found nothing.
- Pasting raw logs with no explanation of which lines matter.
- Giving times with no time zone, which causes errors when teams work in different regions.

### Key terms
- **Escalation note**: the written handover that passes an alert to the next tier or responder.
- **Confidence**: how sure you are of a conclusion, stated openly (for example low, medium or high).
- **Fact versus judgement**: what the data shows versus what you infer from it.
- **Containment**: actions that stop an incident spreading, such as isolating a host or resetting a password.

## Lesson 7: SOC metrics that mislead

Lesson 5 introduced the usual SOC measures. Numbers are easy to collect and easy to misuse. A dashboard can look healthy while the team is missing attacks, so you need to know how each measure can be gamed or misread.

### Key ideas
- **Goodhart's law** says that when a measure becomes a target, it stops being a good measure. If analysts are judged on closing alerts fast, they learn to close alerts fast, not to investigate well.
- **Averages hide the tail.** A mean time to respond of two hours can hide one incident that took three days. Use the **median** and a high percentile (such as the 90th), and look at the slowest cases individually.
- **Alert volume is not workload.** Ten thousand alerts a day with one hundred analyst-minutes of real work behind them looks like a crisis. Ten alerts that each need a day does not. Count the time spent, not only the number of alerts.
- **A low false positive rate can be a warning sign.** If a rule is tuned so tightly that it never fires, the rate is excellent and the detection is useless. Pair false positive rates with a measure of coverage, such as how many ATT&CK techniques you can detect and how often you test them.
- **Detection numbers need a denominator.** "We detected 40 phishing emails" means little without knowing how many arrived and how many were reported by users instead of tools.
- **Time to detect only counts what you found.** Incidents you never detected are missing from the data, so the measure always looks better than the truth. Exercises, red team and purple team tests, and attacks simulated in a test environment (such as scripted tests that run known techniques against your own systems with permission) show what the numbers leave out.
- **Closing is not the same as resolving.** Tickets closed as "benign" without a reason, or reopened later, flatter the closure numbers. Track reopen rates and sample closed tickets for review.
- Compare like with like. A rise in escalations could mean worse security, better detection or a new log source. Note changes (new rules, new data sources, staffing) beside the chart.
- Choose measures that drive the behaviour you want, and review them often. Use a small set, explain what each one is for and who reads it.

### In practice
- Take last month's figure for mean time to respond, then pull the median, the 90th percentile and the five slowest tickets. Compare what each tells you.
- Pick one metric your SOC reports and write down how someone could make it look better without improving security. Then add a counter-measure, such as a quality review of closed tickets.
- Ask of every chart: what decision would this change, and who makes it? Remove charts that nobody acts on.
- For a rule with a very low alert count, check that it can still fire: run a test event that should trigger it and confirm the alert appears.
- Report the confidence and the limits with every number. "Detection time improved by 20% on the 62 incidents we found; we cannot measure the ones we did not" is more honest than a headline figure alone.

### Common mistakes
- Setting a target for a metric, then rewarding people for hitting it.
- Reporting a mean when the data has a few very long cases.
- Treating "no alerts" or "no incidents" as proof of security.
- Comparing teams or analysts using numbers that depend on the mix of alerts they were given.
- Letting a dashboard grow until nobody can say what each number is for.

### Key terms
- **Goodhart's law**: a measure that becomes a target stops being a reliable measure.
- **Median and percentile**: summaries that show typical and worst-case values better than a mean.
- **Coverage**: how much of the attacker behaviour you care about your detections can see.
- **Reopen rate**: the share of closed tickets that are later reopened, a sign of closing too early.
