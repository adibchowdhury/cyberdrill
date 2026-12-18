# Module 76: SRE Practice: SLOs, Incident Response and Postmortems

Keeping a service running is partly technical and partly a matter of agreement: how reliable does it need to be, who does what when it breaks, and how does the team learn afterwards? Site Reliability Engineering (SRE) gives names and habits to these questions. This module covers service level objectives and error budgets, incident roles and severity, running a live incident, writing blameless postmortems, and keeping on-call sustainable. The practices come from the public Google SRE books and are widely adapted; your organisation's own policy always wins, so treat the examples here as a starting point.

## Lesson 1: SLIs, SLOs and error budgets

"The site should be fast and up" cannot be measured or argued with. An SLO turns it into a number the team can plan around.

### Key ideas
- A **service level indicator (SLI)** is a measurement of behaviour users care about, usually a ratio of good events to valid events: requests that succeeded, requests faster than 300 ms.
- A **service level objective (SLO)** is a target for an SLI over a window, for example "99.9% of requests succeed over 30 days".
- A **service level agreement (SLA)** is a contract with consequences, often financial, if it is missed. An SLO is internal and should be stricter than any SLA.
- The **error budget** is what the SLO allows to fail: 100% minus the SLO. At 99.9% over 30 days, the budget is 0.1% of requests, or about 43 minutes of full outage.
- Pick SLIs from the user's view (load balancer or client measurements), not from a server's internal health. A healthy process that returns errors is not healthy.
- 100% is the wrong target. It is unaffordable, users cannot tell the difference above their own network's reliability, and it leaves no room to ship changes.
- When the budget is nearly spent, the team slows risky releases and works on reliability. When plenty is left, it can take more risk.

### In practice
- Choose a small set of SLIs per service. For a web service these are usually availability and latency.
- Compute availability from request counts. With Prometheus and an `http_requests_total` counter that has a `code` label, the 30-day ratio looks like this (metric names depend on your instrumentation):

```promql
sum(rate(http_requests_total{job="web",code!~"5.."}[30d]))
/
sum(rate(http_requests_total{job="web"}[30d]))
```

- Do the budget arithmetic by hand so you trust the dashboard:

```bash
# minutes in 30 days, and the allowed downtime at 99.9%
echo "30*24*60" | bc                 # 43200
echo "43200 * 0.001" | bc -l         # 43.2 minutes
```

- Alert on how fast the budget is burning, not on every error. A fast burn pages someone; a slow burn opens a ticket.
- Write the SLO down with its window, its measurement point and who agreed to it.

### Common mistakes
- Setting the SLO from what the system happens to deliver today instead of what users need.
- Measuring only server-side success and missing failures that never reach the server.
- Treating an SLO miss as a blame event instead of a signal to change priorities.
- Having dozens of SLOs nobody reads.

### Key terms
- **SLI**: a measured indicator of service quality.
- **SLO**: the target for an SLI over a window.
- **SLA**: a contractual commitment with consequences.
- **Error budget**: the allowed amount of failure, 100% minus the SLO.
- **Burn rate**: how fast the error budget is being consumed.

## Lesson 2: Incident roles and severity levels

When many people react to an outage at once, the danger is confusion: three people restart the same service, nobody tells the customer, and the fix is not recorded. Clear roles and shared severity levels prevent that.

### Key ideas
- An **incident** is an unplanned event that degrades or interrupts a service in a way that needs a coordinated response.
- The **incident commander (IC)** owns the response. The IC decides, assigns work and keeps the big picture. The IC usually does not type commands.
- The **operations lead** (or responders) does the hands-on investigation and changes. A **communications lead** updates stakeholders and users. A **scribe** records the timeline as it happens.
- Small teams combine roles, but one person must always be clearly in charge, and the person debugging should not also be coordinating.
- **Severity levels** classify impact so everyone reacts proportionately. Names and cut-offs vary; a common scheme runs Sev-1 (major outage or data loss) to Sev-4 (minor, no user impact).
- Severity is about user impact, not about how interesting the bug is. Raise it early; lowering it later costs nothing.
- Hand over the commander role explicitly, out loud, and record it.

### In practice
- Declare the incident in a single, agreed place, such as a dedicated chat channel named for the incident, and post the severity, a one-line impact statement and who is IC.
- A useful opening message:

```text
INCIDENT Sev-2: checkout API returning HTTP 500 for ~30% of requests since 14:05 UTC.
IC: Priya. Ops lead: Tom. Comms: Ana. Scribe: Lee.
Next update in 20 minutes.
```

- Define severity in a table the on-call can read quickly, with the user-facing meaning and the response expected (who is paged, how often updates go out).
- Keep a standing roster and escalation path so the IC can pull in a database or network specialist without searching for names.
- Practise with game days or tabletop exercises so the first time someone is IC is not during a real outage.

### Common mistakes
- No named IC, so everyone investigates and nobody decides.
- The most senior engineer takes over the keyboard and stops coordinating.
- Debating severity while customers are affected.
- Discussing the incident in private messages, so the timeline is lost and others duplicate effort.

### Key terms
- **Incident**: an unplanned event requiring a coordinated response.
- **Incident commander**: the person who owns decisions and coordination.
- **Scribe**: the person who records the timeline.
- **Severity**: a classification of user impact that sets the response.
- **Escalation**: bringing in additional people or authority.

## Lesson 3: Running a live incident: mitigate first, then diagnose

During an outage the goal is to stop user harm, not to understand everything. Finding the root cause is important, but it comes after service is restored.

### Key ideas
- **Mitigation** reduces or ends impact without necessarily fixing the cause: roll back a release, fail over, disable a feature flag, shed load, restart a stuck process, add capacity.
- **Diagnosis** finds why it happened. Do enough of it to choose a safe mitigation, and finish the rest afterwards.
- Ask first: "What changed?" Deployments, configuration pushes, certificate expiry, a traffic spike and a full disk explain a large share of incidents.
- Prefer the mitigation that is reversible and well understood. A rollback you have tested beats a clever live patch.
- Change one thing at a time and note the time, so cause and effect can be matched later.
- **Preserve evidence** before it disappears: capture logs, `dmesg` output, and process state before restarting something.
- Communicate on a schedule, even when there is nothing new: "still investigating, next update at 15:10".

### In practice
- Get the facts quickly with commands you already know:

```bash
systemctl --failed
journalctl -p err -S "30 min ago" --no-pager | tail -50
df -h; df -i                  # full disk or full inodes?
free -m; uptime               # memory and load
ss -s                         # socket counts
```

- Check recent changes before anything else: the deployment log, `git log` on the config repository, or the change calendar.
- Save evidence, then act:

```bash
journalctl -u myapp -S "1 hour ago" > /var/tmp/incident-myapp.log
sudo systemctl restart myapp
```

- Record each action in the incident channel as you do it, for example "14:22 rolled back release 2026.12.3 on web-01 to web-04".
- Declare the incident resolved only when the SLIs return to normal, and say what is still being watched.

### Common mistakes
- Chasing the root cause while users are still failing, when a rollback would end the impact.
- Making several changes at once, so nobody knows which one helped.
- Restarting a process before capturing the logs or state that explain the failure.
- Going silent for an hour because there is "nothing to report".
- Skipping the all-clear message, leaving stakeholders unsure whether it is over.

### Key terms
- **Mitigation**: an action that reduces user impact, whether or not it fixes the cause.
- **Rollback**: returning to the previous known-good version.
- **Failover**: moving service to a standby system.
- **Load shedding**: deliberately rejecting some work to protect the rest.
- **Evidence**: logs, metrics and state needed to understand the incident later.

## Lesson 4: Blameless postmortems with timelines and action items

A postmortem is a written record of an incident that explains what happened and how to make it less likely or less harmful next time. It is only useful if people tell the truth, and they only do that if they are not punished for it.

### Key ideas
- **Blameless** means the review asks how the system and processes allowed the failure, not who to blame. People act on the information they had; if a person could cause an outage with one command, the question is why the system allowed it.
- A typical postmortem has a summary, impact, **timeline**, **root cause** and contributing factors, what went well, what went badly, where we got lucky, and **action items**.
- The timeline uses one time zone (UTC is common) and records detection, escalation, mitigation and resolution, with the source of each entry.
- Impact is stated in measured terms: how long, how many requests or users, how much of the error budget was spent.
- Real incidents usually have several contributing factors, not one root cause. A single "human error" answer is a sign the analysis stopped early.
- **Action items** need an owner, a due date and a tracking ticket, and should be specific. Prefer fixes that remove or automate the risk over "be more careful".
- Write it soon after resolution, while memory is fresh, and share it widely so other teams learn.

### In practice
- Build the timeline from sources, not memory: the incident channel, monitoring graphs, deploy logs and `journalctl` output.
- A short timeline excerpt:

```text
14:02 UTC  Config change merged and deployed to web fleet (deploy log)
14:05      Error rate on checkout exceeds 5% (monitoring)
14:09      Alert pages on-call; Sev-2 declared (pager, incident channel)
14:22      Release rolled back on web-01 to web-04 (incident channel)
14:31      Error rate back under 0.1%; incident resolved
```

- Ask "why" several times to reach causes in the process, for example: the change had no staging test, the staging data differs from production, and nobody owns that gap.
- Write action items as outcomes: "Add a canary stage to the deploy pipeline (owner: Sam, due 2027-01-15, ticket OPS-412)".
- Review the postmortem in a short meeting, then publish it and track the items to completion.

### Common mistakes
- Naming an individual as the cause.
- Stopping at "human error" or "the config was wrong".
- Action items with no owner or date, which are never done.
- A timeline reconstructed from memory, with the order and times wrong.
- Writing the postmortem and never reading it again, so the same incident returns.

### Key terms
- **Postmortem**: a written review of an incident.
- **Blameless**: focused on system and process, not individual fault.
- **Timeline**: the dated sequence of events during an incident.
- **Contributing factor**: a condition that made the incident possible or worse.
- **Action item**: a tracked, owned task that reduces future risk.

## Lesson 5: On-call health: runbooks, handoffs and toil reduction

On-call keeps services alive, and it can also wear people out. A sustainable rotation is a reliability feature: tired people make worse decisions at 03:00.

### Key ideas
- An **on-call rotation** shares responsibility for responding to pages. It needs enough people that nobody is permanently on, with a primary and a secondary for backup.
- A **runbook** is a documented procedure for a known alert or task: what the alert means, how to check, how to fix, and when to escalate. Every page should link to its runbook.
- Alerts must be **actionable and urgent**. A page that needs no action, or can wait until morning, should become a ticket or be removed.
- A **handoff** passes state between shifts: open incidents, risky changes in flight, and anything flaky to watch.
- **Toil** is manual, repetitive work that scales with the service and has no lasting value, such as restarting a leaky process by hand. Track it and automate it.
- Measure on-call load: pages per shift, how many were out of hours, and how many were actionable. Persistent overload is a signal to fix the system or add people.
- Follow your local rules on working time and on-call compensation; they vary by country and employer.

### In practice
- Write runbooks in a consistent shape, kept next to the alert definition. A short example:

```text
Alert: DiskUsageHigh (/var > 90%)
Meaning: the filesystem will fill within hours.
Check:   df -h /var ; du -xh /var --max-depth=2 | sort -h | tail
Fix:     journalctl --vacuum-size=1G ; remove old files under /var/tmp
Escalate: if /var is still above 95%, page the storage team.
```

- Review alerts every quarter: delete the noisy ones, tighten the ones that fire too late, and add the runbook link to every page.
- End each shift with a written handoff in a fixed template.
- Automate repeated fixes, for example with a systemd timer that rotates a log, and then remove the manual runbook step.
- Do a short on-call review after each rotation: what paged, what was noise, what to fix.

### Common mistakes
- Paging on causes (high CPU) rather than user impact.
- Runbooks that are out of date or missing the actual commands.
- One hero who always answers, creating a single point of failure and burnout.
- Counting fixes as done without removing the underlying cause, so the same page returns every week.
- Treating toil as normal instead of tracking and reducing it.

### Key terms
- **On-call rotation**: a schedule sharing response duty among a team.
- **Runbook**: a documented procedure for handling an alert or task.
- **Handoff**: the transfer of state between on-call shifts.
- **Toil**: repetitive manual work that automation could remove.
- **Alert fatigue**: reduced responsiveness caused by too many low-value alerts.
