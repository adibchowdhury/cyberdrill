# Module 76: SRE Practice: SLOs, Incident Response and Postmortems

Keeping a service running is partly technical and partly a matter of agreement: how reliable does it need to be, who does what when it breaks, and how does the team learn afterwards? Site Reliability Engineering (SRE) gives names and habits to these questions. This module covers service level objectives and error budgets, incident roles and severity, running a live incident, writing blameless postmortems, and keeping on-call sustainable. The practices come mostly from the public Google SRE books and are widely adapted, and some terms, such as the scribe role, come from other incident-response guides; your organisation's own policy always wins, so treat the examples here as a starting point. One example runs through every lesson: an online shop whose checkout service runs on a fleet of Linux web servers named `web-01`, `web-02` and so on.

## Lesson 1: SLIs, SLOs and error budgets

The owner of the shop says, "Checkout must be fast and always up." The engineers nod, and a month later they disagree about whether it was. Was a two-minute outage at midnight acceptable? Is a page that takes four seconds "fast"? A sentence like that cannot be measured, so it cannot be planned around or argued with. This lesson shows how to turn reliability into numbers: what to measure, what to promise, and how much failure the shop can afford.

### Measure what users experience

A **service level indicator (SLI)** is a measurement of behaviour users care about. The most useful form is a ratio of good events to valid events. For checkout, "the share of checkout requests that succeed" is an SLI, and so is "the share of requests answered in under 300 milliseconds". Both are a number between 0 and 100 percent that anyone can calculate from data.

Where you measure matters. The best measuring point is as close to the user as you can reach, such as the load balancer in front of the servers or a probe that behaves like a customer. A server's own health report is a poor SLI. A process can be running, using little CPU and reporting "healthy" while every request it handles returns an error, and a failure that never reaches the server, such as a broken network path, will not appear in its logs at all.

### Set a target

A **service level objective (SLO)** is a target for an SLI over a period of time. "99.9 percent of checkout requests succeed, measured over 30 days" is an SLO. It has three parts you should always write down: the indicator, the target and the window. Leave out the window and nobody knows whether one bad hour in a month is a miss.

Be careful to separate the SLO from the **service level agreement (SLA)**. An SLA is a contract with a customer that carries consequences, often refunds, if it is missed. An SLO is an internal goal. Teams set the SLO stricter than any SLA, so that they notice trouble and act on it before the contract is breached.

Why not aim for 100 percent? Because it is unaffordable, and because users cannot tell the difference. A customer's own Wi-Fi, phone network and browser fail more often than a well-run service does, so extra nines beyond that are invisible to them while costing the team ever more. A 100 percent target also leaves no room to change anything, since every release carries some risk. The right target is the lowest reliability that keeps users happy, found by asking what they need and not what the system happens to deliver today.

### The error budget

If the SLO is 99.9 percent, then 0.1 percent is allowed to fail. That allowance is the **error budget**: 100 percent minus the SLO. Over 30 days there are 43,200 minutes, and 0.1 percent of that is 43.2 minutes of complete outage. If the SLI is counted by requests and not minutes, the budget is 0.1 percent of requests, so a short, partial failure spends it more slowly than a complete outage.

The budget turns an argument into a decision. If the shop has used almost all of its budget this month, the team slows risky releases and spends time on reliability work, because one more bad deployment would break the promise. If most of the budget is left, the team can ship faster and take more risks, since users have been getting better service than they asked for. Developers who want to release quickly and operators who want stability now share one number.

### Alert on how fast the budget burns

Alerting on every error would page someone all day, since a few failures are normal and allowed. Instead, alert on the **burn rate**: how fast the budget is being spent compared with the rate that would use it exactly by the end of the window. A burn rate of 1 means you will just finish the window on budget. If checkout fails at fourteen times the normal allowed rate, the whole month's budget will be gone in about two days, and a person should be paged now. A burn rate of 2, which spends the budget in half the window, is not an emergency tonight and can become a ticket for the morning. Making the response match the speed of the burn keeps pages meaningful.

### In practice

Choose a small set of SLIs per service. For a web service these are usually availability and latency. With Prometheus and an `http_requests_total` counter that has a `code` label, the ratio of non-error requests over 30 days looks like this. `rate()` gives requests per second over the window, and `5..` is a pattern that matches any status code starting with 5. Metric names depend on how your service is instrumented:

```promql
sum(rate(http_requests_total{job="web",code!~"5.."}[30d]))
/
sum(rate(http_requests_total{job="web"}[30d]))
```

Do the budget arithmetic by hand so you trust what the dashboard shows. `bc` is a command-line calculator, and `-l` loads its maths library so that decimals work:

```bash
# minutes in 30 days, and the allowed downtime at 99.9%
echo "30*24*60" | bc                 # 43200
echo "43200 * 0.001" | bc -l         # 43.2 minutes
```

Write each SLO down with its window, its measurement point and the names of the people who agreed to it.

### Common mistakes

- Setting the SLO from what the system happens to deliver today instead of what users need.
- Measuring only server-side success and missing failures that never reach the server.
- Treating an SLO miss as a blame event instead of a signal to change priorities.
- Having dozens of SLOs nobody reads.

### Key ideas

- An SLI is a ratio of good events to valid events, measured as close to the user as possible.
- An SLO adds a target and a window. An SLA is a contract and should be looser than the SLO.
- 100 percent is the wrong target: costly, invisible to users and a block on change.
- The error budget is 100 percent minus the SLO, and it decides how much risk the team can take.
- Alert on burn rate, so fast burns page someone and slow burns become tickets.

### Key terms

- **SLI**: a measured indicator of service quality.
- **SLO**: the target for an SLI over a window.
- **SLA**: a contractual commitment with consequences.
- **Error budget**: the allowed amount of failure, 100% minus the SLO.
- **Burn rate**: how fast the error budget is being consumed.

## Lesson 2: Incident roles and severity levels

At 14:05 checkout begins returning errors. Within minutes six engineers have noticed. Three of them restart the same service at different times, one starts a rollback while another is changing the configuration, nobody has told customer support, and an hour later nobody can say who did what. The servers were not the main problem: the response was. Clear roles and a shared way to rate seriousness prevent this. By the end of this lesson you should be able to name the roles in an incident, declare one properly and choose a severity level.

### What an incident is

An **incident** is an unplanned event that degrades or interrupts a service in a way that needs a coordinated response. The word "coordinated" matters. A single failed disk that a mirror absorbs without any user noticing is a ticket for the next day. Checkout failing for a third of customers needs several people acting together, and that is where roles help. Organisations usually write their own definition of when to declare an incident, for example "any failure that users can see and that will not clear itself within a few minutes". Writing the threshold down matters because without one, people hesitate and hope the problem fixes itself, and the response starts late.

### The roles

The **incident commander (IC)** owns the response. The IC decides what happens next, assigns work to people, keeps the big picture in mind and makes the calls when people disagree. The IC usually does not type commands, because someone who is deep in a terminal cannot also watch the clock, the customers and the other responders.

The **operations lead**, with any other responders, does the hands-on investigation and makes the changes. The **communications lead** keeps stakeholders and customers informed, so that engineers are not interrupted by questions about progress. The **scribe** records the timeline as it happens: what was seen, what was tried, and at what time. That record is the raw material for the postmortem later in this module.

Small teams cannot staff four people. In that case one person may combine roles, but two rules hold. Someone must always be clearly in charge, and the person debugging should not also be coordinating, because the two jobs pull attention in opposite directions. When the commander changes, for example at the end of a shift, say it out loud and write it in the channel: "Priya, you are now IC." Without that, there is a gap in which everyone assumes someone else is in charge.

### Severity levels

A **severity level** classifies how bad the impact is, so that everyone reacts in proportion. Names and cut-offs vary between organisations. A common scheme runs from Sev-1, a major outage or data loss affecting many users, to Sev-4, a minor fault with no user impact. For each level the organisation should write down the expected response: who is paged, how quickly someone must respond, and how often updates go out.

Severity is about the impact on users, not about how interesting or hard the bug is. A dull configuration mistake that stops all payments is Sev-1. A fascinating kernel bug that only affects a test machine is not. Raise severity early. If you start at Sev-2 and the incident turns out to be minor, you lower it later at no cost, whereas starting low and raising it after thirty minutes means everyone who should have been involved arrives late. Do not debate the level while customers are affected: pick one, move on, and change it when you learn more. The commander can also ask who is affected and how badly, using the SLIs from the first lesson. If the checkout success rate has dropped from 99.9 percent to 70 percent, the impact is measured and the argument is short.

### Declare it in one place

Every incident needs one shared place where the response happens, such as a chat channel created for it. This stops the problem of side conversations in private messages, where the information is lost and others duplicate the work. The first message states the severity, the impact in one line, and who holds each role, as in the example below. Later messages in the same place become the record: every action, every finding and every decision. A person who joins forty minutes in can read the channel from the top and catch up without asking the commander to stop and explain, which is one of the main reasons to keep the conversation public.

### In practice

A useful opening message in the incident channel states the facts and when the next update will come:

```text
INCIDENT Sev-2: checkout API returning HTTP 500 for ~30% of requests since 14:05 UTC.
IC: Priya. Ops lead: Tom. Comms: Ana. Scribe: Lee.
Next update in 20 minutes.
```

Define severity in a short table that the on-call engineer can read quickly at night, with the user-facing meaning and the response for each level. Keep a standing roster and an escalation path so that the commander can pull in a database or network specialist without searching for phone numbers. Practise with game days or tabletop exercises, where the team talks through an invented incident, so that the first time someone acts as commander is not during a real outage.

### Common mistakes

- No named IC, so everyone investigates and nobody decides.
- The most senior engineer takes over the keyboard and stops coordinating.
- Debating severity while customers are affected.
- Discussing the incident in private messages, so the timeline is lost and others duplicate effort.

### Key ideas

- An incident needs a coordinated response, unlike a routine fault.
- The commander coordinates and decides; responders work; a communicator informs; a scribe records.
- One person is always clearly in charge, and handovers of the role are explicit.
- Severity measures user impact and sets the response. Raise it early.
- Run the response in one shared channel and open it with severity, impact, roles and the time of the next update.

### Key terms

- **Incident**: an unplanned event requiring a coordinated response.
- **Incident commander**: the person who owns decisions and coordination.
- **Scribe**: the person who records the timeline.
- **Severity**: a classification of user impact that sets the response.
- **Escalation**: bringing in additional people or authority.

## Lesson 3: Running a live incident: mitigate first, then diagnose

The checkout errors have been going for ten minutes. One engineer has found something odd in a log and is excited about it. Another points out that a release went out at 14:02, three minutes before the errors began. The engineer with the log wants an hour to understand the oddity. Meanwhile customers cannot buy anything. The lesson of this section is that during an outage the goal is to stop the harm, not to understand everything, and that finding the cause can wait until service is back.

### Mitigation and diagnosis are different jobs

**Mitigation** is any action that reduces or ends the impact on users, whether or not it fixes the cause. Rolling back the release is mitigation. So is failing over to a standby, turning off a feature with a flag, shedding load by rejecting some requests to protect the rest, restarting a stuck process, or adding capacity. **Diagnosis** is finding out why it happened. You need only as much diagnosis as it takes to choose a safe mitigation, such as "the errors began with the release, so roll it back". The thorough investigation happens afterwards, from the evidence you kept, in the postmortem. This can feel wrong to engineers who want to understand a failure before touching it, so the commander has a part to play here: to ask, "can we stop the harm first?" and to give the person with the interesting log permission to keep investigating in parallel, as long as they do not change the live system.

Why is this the right order? Because users are harmed for as long as the service is down, and an investigation can take hours. A rollback that ends the harm in five minutes buys time to investigate calmly, without customers waiting.

### Ask what changed

The most valuable single question in an incident is "what changed?". A large share of incidents follow a deployment, a configuration push, an expired certificate, a traffic spike or a full disk. Looking at the deployment log, the configuration repository and the change calendar often finds the cause in minutes. In the checkout example, the deploy log shows a release at 14:02 and the error graph shows the first errors at 14:05, so the first mitigation to try is a rollback, and the cost of being wrong is small: if the rollback does not help, you have lost a few minutes and ruled out the obvious. Systems that worked fine yesterday rarely break without a reason, and the reason is usually recent.

### Choose safe, reversible actions

Prefer a mitigation that is reversible and well understood. A rollback to a version that ran yesterday has been tested by production already, and you know what to expect. A clever live patch applied by hand to a running server has not been tested by anyone and may make things worse. Change one thing at a time and write down the time of each change, so you can later match cause to effect. If you change three things and the errors stop, you will never know which one worked.

### Keep the evidence

Restarting a process often fixes the symptom and erases the information that would explain it: memory contents, open connections and recent log lines that were only buffered. Before you restart something, save what you can. Copy the relevant logs to a file, record the output of commands such as `dmesg` (which prints the kernel's messages, including out-of-memory kills and disk errors), and note the state of the processes. It costs a minute and may be the difference between knowing the cause and guessing at it. Some evidence cannot be saved after the fact at all: a process's memory, its open network connections and the exact load at the moment of failure vanish on restart. Monitoring that has recorded graphs for the past weeks is the safety net for what you forgot to capture, which is another reason to keep it running during incidents and not to restart the monitoring tools along with everything else.

### Communicate on a schedule

Silence is the worst thing in an incident for everyone outside the response. Customers and managers can cope with bad news, but not with uncertainty. A message that says what you know, what you do not, and when they will hear next lets them make their own plans, for example by telling their staff to use a manual process. Post updates at the interval you promised, even when there is nothing new: "Still investigating; the rollback has not helped; next update at 15:10." When the incident is over, declare it resolved only when the SLIs have returned to normal, and say what is still being watched. An explicit all-clear message stops stakeholders from wondering whether it is really finished.

### In practice

Get the facts quickly with commands you already know. `systemctl --failed` lists failed units, `journalctl -p err -S "30 min ago"` shows error-level log entries from the last half hour, `df -h` and `df -i` check for a full disk or full inode table, `free -m` and `uptime` show memory and load, and `ss -s` summarises sockets:

```bash
systemctl --failed
journalctl -p err -S "30 min ago" --no-pager | tail -50
df -h; df -i                  # full disk or full inodes?
free -m; uptime               # memory and load
ss -s                         # socket counts
```

Check recent changes before anything else: the deployment log, `git log` on the configuration repository, or the change calendar. Then save the evidence and act:

```bash
journalctl -u myapp -S "1 hour ago" > /var/tmp/incident-myapp.log
sudo systemctl restart myapp
```

Record each action in the incident channel as you do it, for example "14:22 rolled back release 2026.12.3 on web-01 to web-04".

### Common mistakes

- Chasing the root cause while users are still failing, when a rollback would end the impact.
- Making several changes at once, so nobody knows which one helped.
- Restarting a process before capturing the logs or state that explain the failure.
- Going silent for an hour because there is "nothing to report".
- Skipping the all-clear message, leaving stakeholders unsure whether it is over.

### Key ideas

- Mitigation stops user harm; diagnosis finds the cause. Mitigate first.
- Ask "what changed?" before anything else.
- Prefer reversible, well-understood mitigations, one change at a time, with times noted.
- Save logs and state before restarting anything.
- Update on a schedule and declare resolution only when the SLIs are back to normal.

### Key terms

- **Mitigation**: an action that reduces user impact, whether or not it fixes the cause.
- **Rollback**: returning to the previous known-good version.
- **Failover**: moving service to a standby system.
- **Load shedding**: deliberately rejecting some work to protect the rest.
- **Evidence**: logs, metrics and state needed to understand the incident later.

## Lesson 4: Blameless postmortems with timelines and action items

Checkout is back. Everyone is tired and relieved, and someone says that the engineer who merged the 14:02 change should have tested it. If that is how the team talks, the next engineer who makes a mistake will keep quiet about it. A **postmortem** is a written record of an incident that explains what happened and how to make it less likely or less harmful next time. It only works if people tell the truth, and they only do that when telling the truth is safe.

### What blameless means

A **blameless** postmortem asks how the system and its processes allowed the failure, not who is at fault. The reasoning is that people act on the information and tools they have at the time, and most act sensibly. If one person could cause an outage by running one command, then the interesting question is why the system allowed one command to cause an outage: why there was no confirmation, no staging test, no limit on how far it could spread. Fix that, and the next person, who may be a different one, is protected as well.

Blameless does not mean that nothing is ever done about repeated carelessness; it means that the first step is to look for a fault in the system, and in most cases that is where the answer is found. Nor does it mean vague. The review is specific about what each person saw and did. It simply treats those facts as evidence about the system, not as a verdict on the person.

### What the document contains

A typical postmortem has a summary, the impact, a timeline, the root cause and contributing factors, what went well, what went badly, where the team got lucky, and the action items. "Where we got lucky" is worth including: an incident that happened during working hours with the right expert present was fortunate, and the next one may not be.

The **timeline** records detection, escalation, mitigation and resolution in one time zone, usually UTC, with the source of each entry, such as the deploy log or the pager. Build it from records, not from memory. The impact is stated in measured terms: how long, how many requests or users, and how much of the error budget was spent. "A third of checkout requests failed for 26 minutes, which used about 20 percent of this month's budget (a third of requests failing for 26 minutes is roughly nine minutes of complete outage against a budget of 43.2)" is something a manager can act on.

### Where the facts come from

Gathering the facts is the slowest part, so start from the scribe's notes and add the other records: monitoring graphs, the deploy log, the pager history, and on the servers themselves the output of `journalctl`. Ask each responder to read the timeline and correct it, because each person saw a different part of the incident and the timeline is usually wrong in a few places until they do. It is common to find that the first alert fired earlier than anyone noticed, or that an action that "fixed it" took effect minutes after it was thought to have.

### Several causes, not one

Real incidents rarely have a single root cause. The 14:02 change was a trigger, but a change reaching every server at once, without a canary stage or a staging test that matched production, is why the trigger caused a major outage. These are **contributing factors**: conditions that made the incident possible or worse. Asking "why" repeatedly leads from the first answer to the underlying ones. Why did checkout fail? A configuration value was wrong. Why did that reach production? There was no staging test. Why not? Staging data differs from production, and nobody owns that gap. If your analysis ends at "human error" or "the config was wrong", it stopped too early.

### Action items that change things

An **action item** is a tracked task intended to reduce future risk. It needs an owner, a due date and a ticket, and it should be specific. "Be more careful with configuration changes" cannot be completed or checked. "Add a canary stage to the deploy pipeline (owner: Sam, due 2027-01-15, ticket OPS-412)" can. Prefer actions that remove or automate the risk over those that rely on people remembering to be careful.

Write the postmortem soon after the incident while memory is fresh, hold a short meeting to review it, and share it widely so that other teams can learn from it. Then track the items to completion. A postmortem that is filed and never read again is how the same incident comes back in six months.

### In practice

Build the timeline from sources: the incident channel, monitoring graphs, deploy logs and `journalctl` output. A short excerpt shows the shape, with the source of each line in brackets:

```text
14:02 UTC  Config change merged and deployed to web fleet (deploy log)
14:05      Error rate on checkout exceeds 5% (monitoring)
14:09      Alert pages on-call; Sev-2 declared (pager, incident channel)
14:22      Release rolled back on web-01 to web-04 (incident channel)
14:31      Error rate back under 0.1%; incident resolved
```

Notice that the gap from 14:05 to 14:09 is the detection time and that from 14:09 to 14:31 is the response time. Both are worth discussing. Publish the finished postmortem and follow up the action items at a regular meeting until each is closed.

### Common mistakes

- Naming an individual as the cause.
- Stopping at "human error" or "the config was wrong".
- Action items with no owner or date, which are never done.
- A timeline reconstructed from memory, with the order and times wrong.
- Writing the postmortem and never reading it again, so the same incident returns.

### Key ideas

- Blameless reviews look at how the system allowed the failure and make it safe to be honest.
- The document covers summary, impact, timeline, causes, what went well and badly, luck, and actions.
- Build the timeline from records in one time zone and state impact in numbers.
- Expect several contributing factors and keep asking "why".
- Action items need an owner, a date and a ticket, and are tracked until done.

### Key terms

- **Postmortem**: a written review of an incident.
- **Blameless**: focused on system and process, not individual fault.
- **Timeline**: the dated sequence of events during an incident.
- **Contributing factor**: a condition that made the incident possible or worse.
- **Action item**: a tracked, owned task that reduces future risk.

## Lesson 5: On-call health: runbooks, handoffs and toil reduction

A pager goes off at 03:12 for the third night this week. The alert says "CPU high on web-02". The engineer, half asleep, does not know whether this matters, finds the page has no link to any instructions, checks, sees nothing wrong, and goes back to bed. A week later the real problem arrives and the same engineer, worn out and used to false alarms, responds slowly. On-call keeps services alive, and it can also wear people down. A sustainable rotation is itself a reliability feature, because tired people make worse decisions at 03:00. This lesson covers the habits that keep it healthy.

### How a rotation works

An **on-call rotation** shares the duty of responding to pages among a team, so that no single person carries it permanently. It needs enough people that each takes a turn only now and then, and it normally has a primary, who gets paged first, and a secondary, who is paged if the primary does not respond. A rotation of two people is a recipe for exhaustion and for gaps whenever one of them is ill or on holiday. Google's SRE book suggests at least eight engineers for a single-site rotation, or six per site when two sites share it, with week-long shifts. Local law and company policy govern working time and compensation for on-call work and vary by country and employer, so follow your own rules.

### Pages must be urgent and actionable

A page should interrupt someone only when something needs a human right now. Test every alert against two questions. Is it urgent, meaning users are harmed or will be soon? Is it actionable, meaning a person can do something about it? "CPU high on web-02" fails both: CPU can be high for good reasons, and nobody knows what to do. "Checkout error rate is burning the error budget at fourteen times the normal rate" passes. It describes user impact, which connects to the SLOs in the first lesson.

A condition that matters but can wait until morning belongs in a ticket. One that needs no action should be deleted. **Alert fatigue** is what happens otherwise: when most pages are noise, people learn to ignore pages, and the real one is missed. Reviewing alerts every quarter, deleting the noisy ones and tightening the late ones, is among the most useful pieces of maintenance a team does.

### Runbooks for every page

A **runbook** is a documented procedure for a known alert or task. For an alert it says what the alert means, how to check, how to fix and when to escalate. Every page should link directly to its runbook, so that a sleepy engineer finds the answer at once and not after searching a wiki. Keep it next to the alert definition so that changing one reminds you to change the other, and use real commands, because "free up some space" is not an instruction. A runbook that nobody has tried is a guess, so the person who writes one should have a colleague follow it.

### Handoffs between shifts

When one shift ends and the next begins, information is lost unless it is handed over on purpose. A **handoff** passes the state of things: incidents still open, risky changes in progress, anything flaky that deserves watching, and any promise made to customers. A written note in a fixed template is better than a conversation, because it can be reread at 02:00 and does not depend on anyone's memory. Include the things that are not alerts yet, such as "disk on web-03 is growing about 1 GB a day; at this rate it fills on Friday", so the next person is looking at the right graph before it becomes a page.

### Toil and measuring the load

**Toil** is manual, repetitive work that grows with the service and leaves nothing lasting behind it, such as restarting a leaky process by hand every night. A single occasion is not toil, but the tenth is, and every minute of it is time not spent on improvements. Track it, and automate it: a systemd timer that rotates a log or restarts a service on a schedule removes the human step, and then the manual instruction can be removed from the runbook.

Measure the on-call load to know whether the rotation is healthy: pages per shift, how many came out of hours, and how many needed action. A rotation that regularly receives more pages than people can handle is a signal to fix the system or add people, and not to ask the team to cope. After each rotation, spend a few minutes on a short review of what paged, what was noise and what to fix.

### In practice

Write runbooks in a consistent shape. A short example for a disk alert shows the pattern. `journalctl --vacuum-size=1G` removes old journal files until the journal is under 1 GB:

```text
Alert: DiskUsageHigh (/var > 90%)
Meaning: the filesystem will fill within hours.
Check:   df -h /var ; du -xh /var --max-depth=2 | sort -h | tail
Fix:     journalctl --vacuum-size=1G ; remove old files under /var/tmp
Escalate: if /var is still above 95%, page the storage team.
```

End each shift with a handoff note in a fixed template. Automate repeated fixes, then delete the matching manual runbook step so that the document and the system agree.

### Common mistakes

- Paging on causes (high CPU) rather than user impact.
- Runbooks that are out of date or missing the actual commands.
- One hero who always answers, creating a single point of failure and burnout.
- Counting fixes as done without removing the underlying cause, so the same page returns every week.
- Treating toil as normal instead of tracking and reducing it.

### Key ideas

- A rotation needs enough people, a primary and a secondary, and respect for local working-time rules.
- Pages must be urgent and actionable; everything else becomes a ticket or is deleted.
- Every page links to a runbook with real commands.
- Hand over state between shifts in writing.
- Track toil and on-call load, and automate or fix the causes.

### Key terms

- **On-call rotation**: a schedule sharing response duty among a team.
- **Runbook**: a documented procedure for handling an alert or task.
- **Handoff**: the transfer of state between on-call shifts.
- **Toil**: repetitive manual work that automation could remove.
- **Alert fatigue**: reduced responsiveness caused by too many low-value alerts.
