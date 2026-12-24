# Module 95: Leading Incidents and On-Call

Fixing a broken system and leading the response to a broken system are different skills. During a major outage, the person who knows the most is rarely the person who should coordinate: someone has to keep the call organised, keep leadership informed, decide how serious the problem is, and make sure the team learns from it afterwards. This module covers the incident commander role, communication, severity and escalation, blameless postmortems, and the habits that make on-call work sustainable.

One example runs through all five lessons. At 09:12 on a Tuesday, staff at the Denver, Austin and Boston offices of a company called Contoso start reporting that they cannot sign in. Cloud email still works. The cause turns out to be the internal DNS servers, which stopped answering after a change made at 08:50. You will see the same incident from five angles: who runs the response, what leadership is told, how serious it is rated, what the team learns afterwards and how the on-call person was prepared for it.

## Lesson 1: The incident commander role and bridge call roles

Picture the first ten minutes of the Contoso outage without any structure. Twelve people join a call. Three of them start testing DNS and none tells the others what they found. Two ask why nobody has told the director. Someone restarts a service, someone else restarts it again a minute later, and when sign-ins start working for one office nobody can say which action caused it. A **bridge call** is a shared voice or video call opened for a major incident, and without clear roles it turns into exactly this. By the end of this lesson you should be able to name the roles on a bridge, explain what the incident commander does and does not do, and open a call in a way that gives everyone a job.

### Why a coordinator is needed

A serious incident has two kinds of work. One is technical: finding the cause and fixing it. The other is coordination: knowing who is doing what, deciding between options, telling the right people, and keeping a record. These compete for the same minds. A person who is deep in a log file cannot also keep track of a dozen colleagues, and a call with no coordinator tends to follow the loudest voice instead of the best idea.

So organisations separate the two. The **incident commander (IC)** is the person who runs the response. The IC does not fix the problem. They hold the picture of what is known and unknown, assign work, make decisions when people disagree and keep the call on track. This is why the most skilled technician is often the wrong choice. If that person becomes the IC and then slips into the keyboard, the coordination work stops, and the whole response loses its steering.

### The roles on a bridge

On a large incident, the work is split into roles. The IC owns coordination and decisions. The **technical lead**, also called the operations lead, directs the hands-on investigation and the fix, and decides which of the technicians does which check. The **communications lead** writes the updates to leadership, support staff and users, so that the others are not interrupted for them. The **scribe** writes a timeline of what was seen, decided and done, with times. **Subject matter experts** are brought in for a specific system, such as DNS, Active Directory or the network, and leave when their part is done.

The size of the incident decides how many of these roles are separate people. On a small incident one person can be both scribe and communications lead. What should not be combined is the IC with hands-on work. If you are the only person available, say so out loud and ask for help early; a second pair of eyes is cheaper than a long outage.

### Running the call

The IC opens by stating who they are, what they currently understand, who holds each role and when the next check-in will be. That short statement turns a crowd into a team. After that the IC asks for **short reports** in a fixed shape: what you see, what you did and what you need. A report in that shape cannot wander into theory, and it gives the scribe three clean facts to record. Side discussions are moved to a different channel, so the main call stays available for decisions.

The IC also manages risk. Before any change is made, the IC asks three questions: what could go wrong, how will we know it worked and how do we undo it? In the Contoso case the technical lead proposes restarting the DNS service on all servers at once. The IC asks about risk, hears that a restart on one server first would show whether it helps, and decides on that. Decisions like this are why the IC needs the authority to decide when people disagree, within the organisation's rules.

Incidents can last hours, and people tire. An IC can **hand over** at any time, saying out loud who is taking over and giving a short summary of the state of the incident. The new IC repeats the summary back, so that both sides know it was understood.

One more habit separates a calm call from a chaotic one: closing the loop. When the IC gives a task, the person confirms they heard it and later reports the result, even if the result is "nothing found". Silence is ambiguous, because it could mean the task is still running, was forgotten or failed. A confirmed "nothing found" is a result too, and it lets the team cross a possibility off the list and stop wondering about it.

### In practice

An opening statement on the Contoso bridge could sound like this: "I'm Sam, incident commander. Sign-ins are failing at three sites since 09:12. DNS is the main suspect. Priya is technical lead, Leo is scribe, Mia is communications. Next check-in in 15 minutes. Report what you see, what you did, and what you need."

Behind that statement sit a few habits:

- Keep one shared document or ticket for the timeline, with all times in one time zone.
- Use one channel for bridge decisions and another for side investigation.
- Write down open questions and who owns each, and read them back at every check-in.
- Ask for the three-part report from everyone who speaks.

The scribe's timeline for the first fifteen minutes might read: 09:12 first report from Denver; 09:20 Austin and Boston confirmed; 09:24 DNS queries to dc01 time out; 09:27 change at 08:50 identified. Written as it happens, it makes the later review accurate. Written afterwards from memory, it is a guess.

### Common mistakes

- The most senior technical person becomes IC and then disappears into the keyboard.
- Several people give instructions at once, or nobody is assigned a task.
- No scribe, so the postmortem timeline is rebuilt from memory.
- Making changes without telling the bridge, so cause and effect cannot be separated.
- Keeping one IC for many hours without a handover.

### Key ideas

- A bridge call needs roles, or it fills with noise and duplicated work.
- The incident commander coordinates and decides; they do not fix.
- Typical roles are incident commander, technical lead, communications lead, scribe and subject matter experts, and one person may hold two of the support roles on a small incident.
- The IC opens by stating role, situation, assignments and next check-in, and asks for reports shaped as see, did, need.
- Every proposed change gets a risk, a success check and an undo plan.
- Handover is spoken and summarised.

### Key terms

- **Incident commander**: the person who coordinates a response and makes decisions.
- **Bridge call**: the shared call used during a major incident.
- **Scribe**: the person who records the timeline.
- **Technical lead**: the person who directs the hands-on investigation and fix.
- **Handover**: passing the IC role to another person with a clear summary.

## Lesson 2: Status updates to leadership

While the team at Contoso works on DNS, the head of operations is being asked questions by the chief executive, who is being asked questions by the managers of three offices. Each of them wants to know what is happening, what it means for them and when it will end. If nobody writes to them, they will ask the technical people directly, and every interruption slows the fix. A regular, predictable update protects the response and keeps leaders informed. This lesson explains what a good update contains, how to word it for people who are not technical, how often to send it and how to close the incident properly.

### What readers need to know

Leaders and customers do not need a technical commentary. They need to decide things: whether to send staff home, whether to warn clients, whether to approve an emergency action. A good update answers five questions: what is the **impact**, what do we know, what are we doing, what do we need, and when is the next update?

Impact comes first, written in business terms. "Staff at the Denver, Austin and Boston offices cannot sign in" tells a manager what to expect. "DNS resolution is failing on the internal resolvers" tells them nothing they can act on. The technical explanation can follow in a sentence for those who want it.

The "what do we need" line is often forgotten, and it is the line leaders can act on. If the team needs approval to fail DNS over to the secondary site, or needs a vendor contacted, the update is how that request reaches the person with authority.

### Facts, guesses and times

Be careful to separate what you know from what you suspect. The words "confirmed", "suspected" and "unknown" are all acceptable in an update as long as they are used honestly. An update that says "the cause is a bad change" when the team only believes it will be quoted by everyone, and corrected in public later.

Be even more careful with estimates of the time to restore service. Do not guess. If you give an estimate, say how confident you are and when you will check it again. A missed promise damages trust more than an honest "we do not know yet". What you can always promise is the next update: "We will update again at 10:30 even if there is no change" is a commitment you can keep, and it tells readers when to stop asking.

How often to send updates, the **cadence**, depends on how serious the incident is. For the most serious incidents, every 15 to 30 minutes is common. Lower severities may use hourly updates or no updates until the problem is resolved. Whatever you choose, state it in the first message, and keep to it.

### Who writes and how it is sent

The communications lead owns the message. That frees the IC and the technical lead to keep working, and it gives the organisation one voice instead of five. The IC reviews each message before it goes out, to check that it says nothing that is wrong or that is better kept inside the team. Send it to the same known list through the same known channel every time, and keep the **format** identical from one update to the next, so readers can find what changed at a glance.

Updates are about the situation, not about people. Do not name individuals or teams as the cause, and do not paste log lines or error codes unless a reader has asked for them. Keep a short record of what was sent and when, in the incident timeline.

### Closing it properly

When service returns, send a **resolution message**. It says what happened in one or two sentences, what has been restored, what to do if problems remain, and when a fuller report will follow. Wait until you have confirmed that users can really work, for example by having someone at each affected office sign in, before you say the incident is over. A message that says "resolved" and is followed by a flood of "still broken here" does more harm than a short delay.

Think about the different audiences too. The chief executive wants to know the business effect and whether customers will notice. Office managers want to know what to tell their staff. The service desk wants a line to give callers, and a one-sentence workaround if there is one. You do not need five messages. One update with a clear impact line, written so that each of these readers finds their answer in the first three lines, serves them all and avoids saying slightly different things to different people.

### In practice

Here is the third update of the Contoso incident:

```text
Subject: [Sev 1] Sign-in failures at all offices - Update 3, 10:30

Impact: Staff at the Denver, Austin and Boston offices cannot sign in. Cloud email is unaffected.
Status: Confirmed - internal DNS servers are not answering. Suspected - a change made at 08:50.
Action: The change is being reversed. Network team is bringing up a backup DNS server.
Needs: Approval to fail over DNS to the secondary site (decision at 10:40).
Next update: 11:00.
```

Read it as a manager would. The first line says what is broken and what is not, so people with cloud email know they can keep working with it. The second labels what is known and what is only suspected. The third shows work is under way. The fourth asks for a decision by a stated time, and the last promises the next update. Nothing in it needs a technical background, and nothing blames anyone.

At 10:55, once all three offices confirm sign-ins, the resolution message might read: "Sign-ins are working again at all three offices as of 10:52. The cause was a change to the DNS servers, which has been reversed. If you still cannot sign in, restart your computer and contact the service desk. A written report will follow by Friday."

### Common mistakes

- Going silent while the team works, which prompts a flood of "any news?" messages.
- Promising a fix time that then passes, which damages trust more than "we do not know yet".
- Sending technical detail that leadership cannot act on.
- Calling the incident resolved before confirming that users can really work.
- Naming people or teams as the cause.

### Key ideas

- Updates exist to inform decisions and to protect the people fixing the problem from interruptions.
- Every update answers five questions: impact, what we know, what we are doing, what we need and when the next update is.
- Use business language and label statements as confirmed, suspected or unknown.
- Do not guess at fix times; always promise the next update time.
- Cadence follows severity; the communications lead writes and the IC reviews.
- End with a resolution message after confirming users can work.

### Key terms

- **Impact**: who and what is affected, in business terms.
- **Cadence**: how often updates are promised.
- **Resolution message**: the final update that says service is restored.
- **ETA**: the estimated time to restore; give it only with its confidence.
- **Communications lead**: the person who writes and sends incident updates.

## Lesson 3: Severity levels and escalation

When the Contoso sign-in outage begins, a decision has to be made within minutes: is this serious enough to wake the director, open a bridge call and page the DNS expert at home? A broken label printer at one office is not. The decision should not depend on who happens to answer the phone, or how worried they feel. A **severity** scheme gives everyone the same words for how serious an incident is, and ties each level to who is woken up and how fast they must respond. This lesson shows what severity is based on, how a typical four-level scheme works, when and how to escalate, and why severity can change as an incident develops.

### What severity measures

Severity is a measure of **impact**, not of how interesting or difficult the fault is. A subtle bug in a rarely used tool may take a week to solve and still be low severity, while a simple full disk on the sign-in server is critical. Several factors go into the rating: how many users or sites are affected, whether a critical service such as sign-in, email or payroll is down, whether there is a workaround, whether data or security is at risk, and whether customers or regulators will notice.

Most organisations write these factors into a table with names for the levels. A common scheme has four. **Sev 1** is critical: a major service is down, or data or security is at risk, many users are affected and there is no workaround, so everyone is called, a bridge opens and executives get updates. **Sev 2** is high: significant degradation or a key group affected, perhaps with a partial workaround. **Sev 3** is medium: limited impact with a workaround, handled during working hours. **Sev 4** is low: a minor issue or request that goes through the normal ticket flow. Your organisation's names and thresholds will differ, so use theirs. What matters is that everyone uses the same ones.

Contoso rates its sign-in outage Sev 1: three offices, a critical service, no workaround, and a clear business effect.

### Escalation: more people, or more authority

**Escalation** means bringing in more people or more authority. It comes in two kinds. **Functional escalation** goes to someone with specialised knowledge: the DNS owner, the database administrator, the network team. **Hierarchical escalation** goes upward: informing a manager or an executive because the incident needs a decision, a budget or a business response.

New responders often hesitate to escalate because it feels like admitting failure. It is the opposite. Escalate early when the severity is high, when a fix is not in sight after an agreed time, when the next step needs a decision outside your authority, or when you are unsure. A delayed escalation costs the same hours the incident is already costing, and a needless one costs somebody a few minutes of attention.

### Making sure someone answers

Escalation only works if people can be reached. An **on-call rota** says who is the first responder out of hours. An **escalation policy** says what happens if they do not answer: for example page the primary, then after ten minutes the secondary, then the manager. Paging tools such as PagerDuty, or the alerting in Jira Service Management (which is replacing Opsgenie), or alerts through Microsoft Teams and email, carry the message. The names on the list, and the phone numbers behind them, must be correct on the night you need them, so test them.

Security incidents follow the same structure but add obligations. They also start the incident response plan and, depending on the data and the jurisdiction, may require notice to customers, regulators or insurers. Those decisions belong to the people responsible for them, such as the security lead and the legal team. Do not decide them alone.

### Severity can change

An incident's first rating is a best guess from the first reports. As more is learned, change it. If a "Sev 3" login problem at one office turns out to affect three, raise it, and record the new level and the reason. Lowering is the opposite: reduce severity only when you have confirmed that the impact has fallen, for example because a workaround is working for everyone, and not because the team is tired. Recording each change shows later what was known and when.

A brief example shows how the levels guide action. A single user cannot print: Sev 4, a normal ticket. Email is slow for one department but works: Sev 3, handled today. The file server is unreachable for the finance team during month-end close: Sev 2, because a key group is blocked even though most people are fine. Sign-in fails for three offices: Sev 1. The same technology, a server, produces four different responses, which is exactly what a severity scheme is for.

### In practice

When a Sev 1 is declared at Contoso, the IC works through a checklist:

```text
Sev 1 checklist
[ ] Open bridge and assign IC, technical lead, comms lead, scribe
[ ] Page secondary on-call and the DNS owner
[ ] Notify the duty manager and the service desk
[ ] First leadership update within 15 minutes
[ ] Record start time, impact and severity in the ticket
```

The checklist exists so that, under stress, nobody has to remember what a Sev 1 requires. Each line is an action that can be ticked, and the last records the facts the postmortem will need.

If the level is unclear, ask three quick questions: how many people are affected, how critical is the service, and is there a workaround? When in doubt between two levels, pick the higher one and reassess in 15 minutes. It is easier to downgrade after a quiet quarter hour than to explain why a serious incident was treated lightly.

Finally, learn your escalation list before the night you need it. Check that the numbers work, that the secondary knows they are the secondary, and that the person who is on holiday has been removed.

### Common mistakes

- Rating by effort to fix rather than by impact.
- Waiting for certainty before escalating, then escalating after hours of lost time.
- Never downgrading, so every incident feels like a Sev 1 and people burn out.
- Out-of-date contact lists and on-call schedules.
- Deciding security notifications without the people responsible for them.

### Key ideas

- Severity measures impact on users, critical services, data and security, and whether a workaround exists.
- A typical scheme has four levels, each tied to who is called and how fast; use your own organisation's.
- Escalation can be functional (specialist knowledge) or hierarchical (authority and decisions), and should be early.
- A rota and an escalation policy with timeouts make sure someone always answers.
- Severity is reassessed during the incident, with each change and its reason recorded.
- Security incidents also trigger the incident response plan and any legal or regulatory notices.

### Key terms

- **Severity**: a rating of how serious an incident is.
- **Escalation**: involving more people or higher authority.
- **Escalation policy**: the ordered list of who is paged and when.
- **On-call rota**: the schedule of who responds out of hours.
- **Workaround**: a way for users to keep working while the fault remains.

## Lesson 4: Running blameless postmortems

The Contoso outage is over, sign-ins work and the incident channel is quiet. The easy ending is to say "that was the 08:50 change, never again" and move on. That would be a waste, because the team now knows exactly how the organisation's own habits let a single change take down three offices, and that knowledge is lost if nobody writes it down. After an incident, the team holds a **postmortem**, also called a post-incident review, to understand what happened and to prevent a repeat. This lesson explains why the best postmortems are **blameless**, how to run one step by step and how to turn the discussion into actions that really happen.

### What blameless means

A blameless postmortem starts from the assumption that people acted sensibly with the information they had at the time. It then asks how the organisation's process and tools allowed things to go wrong. The question is "how did our system let this happen?" and not "who did this?".

This is not a way of avoiding responsibility, and it is not vague. The facts are stated precisely, including who did what. It is blameless because it does not punish the person, and the reason is practical. People who fear blame hide facts, and a fact that is hidden cannot be fixed. If the engineer who made the 08:50 change expects to be punished, the team will not hear that the change had no rollback plan, that the checklist did not mention the DNS servers, or that the change was approved in a hurry. Those are the very things worth fixing.

### How to run it

Hold the review soon, within a few working days, while memories are fresh. Invite the people who were involved and share the written result more widely. Begin with the **timeline**, built from the scribe's notes, logs and chat history, and agree on the facts before discussing causes. Arguing about causes with an unsettled timeline wastes the meeting.

Then work through a standard set of questions. What was the **impact**, meaning who was affected and for how long? How was the problem **detected**, and could it have been noticed sooner? How did the **response** go, and what helped and what slowed it? What were the **causes**? And what went well, which is easy to forget and worth recording so that it is repeated.

### Contributing factors, not one root cause

Real incidents rarely have a single cause. In the Contoso case, several things lined up: a change was applied to production DNS, it had no tested rollback, the monitoring alert for DNS took twenty minutes to reach a person, and the runbook for DNS was out of date. Remove any one of those and the outage is shorter or does not happen. These are **contributing factors**, and listing all of them gives you several places to improve, where one "root cause" gives you only one.

Techniques such as **five whys**, asking "why?" repeatedly to dig deeper, can help, with one warning: stop at things the organisation can change. Avoid ending at "human error". If a person made a mistake, ask why the system made that mistake easy. If a command had no confirmation, a template had no check or a review was skipped because there was no time, those are the findings.

### Actions that get done

The meeting ends with **action items**. Each one has an owner, a due date and a way to check it was completed. "Improve monitoring" is a wish. "Add a DNS alert that pages the on-call within five minutes, owner Priya, due 15 January, tracked in ticket OPS-412" is an action. A short list of real actions is worth more than a long list of hopes. Put them in the same ticket system the team uses for other work so that they are visible and reviewed, and follow up in later meetings.

Publish the report so other teams can learn from it. A lesson that stays inside one team protects only that team.

Think about the setting as well as the content. Keep the meeting to about an hour, begin by restating that the goal is learning, and have someone other than the people most involved lead the discussion, so that they can answer questions without defending themselves. Use the meeting to decide, not to draft: the author can polish the report afterwards from the notes. If a topic needs deeper study, create an action item to investigate it, and move on.

### In practice

A postmortem document follows an outline like this:

```text
Title, date, severity, duration, author
Summary (3 sentences)
Impact
Timeline (UTC, from the scribe's notes)
Detection and response: what worked, what did not
Contributing factors
Action items (owner, due date, ticket)
Lessons for others
```

Wording matters. Write "the change was applied without a rollback plan" and not "Alex forgot a rollback plan". The first points to something the team can change and the second points at a person. When you need to understand a decision, ask the person to describe what they saw and why the choice made sense at that moment. The answer is often that the information needed was not visible to them, and making it visible becomes an action item.

For the Contoso report, the summary might say: "A change to the internal DNS servers at 08:50 stopped name resolution for three offices from 09:12 until 10:52. Detection took twenty minutes, and a rollback took 55 minutes because the procedure had not been tested." The detailed sections then back each statement with the timeline.

### Common mistakes

- Naming and shaming, which teaches people to stay quiet.
- Stopping at "human error" and "be more careful".
- Producing a long action list with no owners and no follow-up.
- Writing the report and never sharing it.
- Arguing about causes before the timeline is agreed.

### Key ideas

- A postmortem exists to learn and prevent repeats, and blameless means looking at the system instead of punishing people.
- Blame makes people hide facts, so it makes the organisation less safe.
- Build the timeline first, then cover impact, detection, response, causes and what went well.
- Look for several contributing factors, and avoid stopping at human error.
- Every action item has an owner, a due date and a check, and sits in the normal ticket system.
- Share the report widely and follow up on the actions.

### Key terms

- **Postmortem**: a review of an incident to learn and prevent repeats.
- **Blameless**: focused on systems and decisions rather than on punishing individuals.
- **Contributing factor**: a condition that helped cause or worsen an incident.
- **Five whys**: a questioning technique that repeats "why?" to move from symptom towards cause.
- **Action item**: a specific follow-up task with an owner and a due date.

## Lesson 5: On-call hygiene and runbook ownership

The Contoso outage began at 09:12, which is lucky. If it had begun at 02:12 on a Sunday, the response would have depended on one person's phone, one person's sleep and one person's knowledge of what to do. **On-call** is the practice of keeping someone ready to respond to problems outside normal hours. Done well, it is manageable, and it makes the systems better because every page shows a weakness. Done badly, it burns people out, and tired people respond slowly and make mistakes. This lesson covers how to build a healthy rota, how to keep alerts worth waking up for, how to write runbooks that someone half-asleep can follow, and how to protect the people on call.

### A rota that works

A healthy rota has a **primary** person who responds first and a **secondary** who is paged when the primary does not answer. It shares the duty fairly across enough people that nobody is on call every other week, and it has a way to cover holidays and illness. Each change of shift includes a **handoff**: a short note, ideally in writing, that tells the next person what is unstable, what is in progress and what to watch. Without it, the incoming person finds out about last night's workaround at the worst moment.

Relying on one person who always answers feels efficient until that person is ill, on holiday or has left. A rota with no backup is a single point of failure, and the person at the centre is the one who gets hurt.

### Alerts worth waking up for

An on-call person is only as good as their alerts. Every page should be **actionable**, urgent and understandable. Actionable means a human must do something now. Urgent means it cannot wait until morning. Understandable means the message says what is wrong and where to look. An alert that meets none of these teaches people to ignore the pager, and the day a real one arrives, it is ignored too.

So review alerts regularly. Look at which pages fired in the last month, which required action and which did nothing. Delete or tune those that did nothing, and combine duplicates. A useful health measure is the number of pages per shift: if it is rising, the rota is getting heavier, and the cause should be fixed rather than endured.

### Runbooks and who owns them

A **runbook** is a short, step-by-step guide to a known problem or system. It states what an alert means, how to check, how to fix it and when to escalate. It should be written for someone who did not build the system and who is half awake, so it uses exact commands and names, not hints.

A runbook needs an **owner** and a **review date**. Without them, runbooks go out of date quietly: a server is renamed, a command changes and the guide sends the responder down a path that no longer works. Make it a rule that after any incident in which a runbook was missing or wrong, it is corrected or created as one of the action items. That is how the Contoso team will fix the out-of-date DNS runbook found in the postmortem.

### Ready before the page

Preparation counts as much as documentation. Before anyone joins the rota, check that they have working remote access, such as VPN or a remote desktop path, accounts with the right permissions, and a tested way to reach the rest of the team. Keep **break-glass credentials**, emergency accounts for when normal sign-in fails, stored securely, protected by a second control and audited when used. In the Contoso outage, sign-in itself was broken, so a break-glass local administrator account for the DNS servers was exactly the sort of thing that mattered.

Test the paging path as well, with a test page to each on-call person every so often, to prove that a phone left on silent or a changed number does not turn a Sev 1 into a Sev 1 with nobody answering.

### Looking after the people

On-call changes how people sleep and live, so set clear expectations: how fast they must respond, what counts as an emergency and what is allowed to wait. Compensate night work with pay or time off. Avoid back-to-back weeks, and keep after-hours changes rare, planned and equipped with a rollback; do not make risky changes on Friday evenings unless there is no choice. After each rota week, hold a short review: which alerts were noisy, which runbooks were missing and which repeated fixes could be automated.

### In practice

A runbook entry for the alert that started the Contoso incident might look like this:

```text
Alert: DNS server not responding (dc01)
Impact: Sign-ins may fail at sites using dc01
Check: Resolve-DnsName contoso.local -Server dc01
Fix: Restart-Service DNS; if it fails, fail clients to dc02 via DHCP scope option 6
Escalate: Network team on-call after 15 minutes
Owner: Infrastructure team, reviewed 2026-11
```

The alert line names the symptom, the impact line says why it matters, and the check uses `Resolve-DnsName`, which asks one specific DNS server to resolve a name, so a failure confirms the server is the problem. `Restart-Service DNS` restarts the DNS Server service on the server, and the fallback moves clients to the second server by changing the DNS server address handed out through DHCP, which in a DHCP scope is option 6. The last two lines say when to call for help and who keeps the entry accurate.

Automation is the long-term answer to repeated pages. If the same restart fixes the alert every month, write a script or an automatic recovery action, so the rota gets lighter over time and humans handle only what is new.

### Common mistakes

- Paging for things that can wait until morning.
- Runbooks that assume knowledge only the author has, or that nobody owns.
- Relying on one hero who always answers, with no backup.
- Never fixing the cause of repeated pages.
- Discovering on the night that credentials or remote access do not work.

### Key ideas

- A healthy rota has a primary, a secondary, fair rotation, cover for absence and written handoffs.
- Every page should be actionable, urgent and understandable, and noisy alerts are removed or tuned.
- Runbooks give exact steps for a known problem and are written for someone who did not build the system.
- Each runbook has an owner and a review date and is corrected after any incident where it failed.
- Access, break-glass accounts and the paging path are tested before they are needed.
- Protect people with clear expectations, compensation, limited after-hours changes and regular review of pages.

### Key terms

- **On-call**: being available to respond to alerts outside working hours.
- **Runbook**: a documented procedure for handling a known situation.
- **Actionable alert**: a page that needs a human to act now.
- **Break-glass account**: an emergency account kept secured and used only when normal access fails.
- **Handoff**: passing responsibility and current context to the next on-call person.
