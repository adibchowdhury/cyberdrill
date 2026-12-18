# Module 95: Leading Incidents and On-Call

Fixing a broken system and leading the response to a broken system are different skills. During a major outage, the person who knows the most is rarely the person who should coordinate: someone has to keep the call organised, keep leadership informed, decide how serious the problem is, and make sure the team learns from it afterwards. This module covers the incident commander role, communication, severity and escalation, blameless postmortems, and the habits that make on-call work sustainable.

## Lesson 1: The incident commander role and bridge call roles

A **bridge call** is a shared voice or video call opened for a major incident. Without clear roles, everyone talks, nobody decides, and the same question is asked five times.

### Key ideas
- The **incident commander (IC)** runs the response. The IC does not fix the problem. They keep the picture of what is known, assign work, make decisions, and keep the call on track.
- Common bridge roles, adapted to the size of the incident:
  - **Incident commander**: owns coordination and decisions.
  - **Technical lead (or ops lead)**: directs the hands-on investigation and fixes.
  - **Communications lead**: writes updates to leadership, support and users.
  - **Scribe**: records a timeline of what was seen, decided and done, with times.
  - **Subject matter experts**: people brought in for a specific system, such as DNS, Active Directory or networking.
- One person can hold two roles on a small incident, but the IC should not also be the person typing fixes.
- The IC opens the call by **stating the role**, the current understanding of the problem, and the next check-in time.
- Good ICs ask for **short reports**: what you see, what you did, what you need. They avoid side discussions by moving them to a separate channel.
- An IC can **hand over** at any time, for example after several hours, saying out loud who is taking over and what the current state is.
- The IC has the authority to **decide** when people disagree, within the organisation's rules, and to ask for more help early.

### In practice
An opening statement on a bridge might be: "I'm Sam, incident commander. Sign-ins are failing at three sites since 09:12. DNS is the main suspect. Priya is technical lead, Leo is scribe, Mia is communications. Next check-in in 15 minutes. Report what you see, what you did, and what you need."

- Keep a single shared document or ticket for the timeline, with times in one time zone.
- Use one channel for the bridge decisions and another for side investigation.
- Write down **open questions** and **owners**, and read them back at each check-in.
- When a fix is proposed, ask: what is the risk, how will we know it worked, and how do we undo it?

### Common mistakes
- The most senior technical person becomes IC and then disappears into the keyboard.
- Several people give instructions at once, or nobody is assigned a task.
- No scribe, so the postmortem timeline is rebuilt from memory.
- Making changes without telling the bridge, so cause and effect cannot be separated.

### Key terms
- **Incident commander**: the person who coordinates a response and makes decisions.
- **Bridge call**: the shared call used during a major incident.
- **Scribe**: the person who records the timeline.
- **Handover**: passing the IC role to another person with a clear summary.

## Lesson 2: Status updates to leadership

Leaders and customers need to know what is happening, what it means for them, and when they will hear next. They do not need a technical commentary. A regular, predictable update reduces interruptions to the people doing the fix.

### Key ideas
- A good update answers five questions: **what is the impact, what do we know, what are we doing, what do we need, and when is the next update?**
- Write in **plain business language**. Say "staff at three offices cannot sign in" before saying "DNS resolution is failing".
- State **facts and confidence** separately: "confirmed", "suspected" and "unknown" are all acceptable if labelled.
- **Do not guess at a fix time.** If you give an estimate, say how confident you are and when you will re-check it. "We will update again at 10:30 even if there is no change" is always safe.
- **Cadence** depends on severity: for the most serious incidents, every 15 to 30 minutes is common; lower severities may use hourly updates or none until resolved.
- Keep the **same format** each time so readers can find the change quickly, and send to a known list through a known channel.
- The communications lead owns the message so the IC and technical lead can keep working. Messages should be reviewed by the IC before they go.
- After recovery, send a **resolution message**: what happened in one or two sentences, what is restored, what to do if problems remain, and when a fuller report will follow.

### In practice
```text
Subject: [Sev 1] Sign-in failures at all offices - Update 3, 10:30

Impact: Staff at the Denver, Austin and Boston offices cannot sign in. Cloud email is unaffected.
Status: Confirmed - internal DNS servers are not answering. Suspected - a change made at 08:50.
Action: The change is being reversed. Network team is bringing up a backup DNS server.
Needs: Approval to fail over DNS to the secondary site (decision at 10:40).
Next update: 11:00.
```

- Do not paste log lines or error codes into a leadership update unless asked.
- Do not name or blame individuals or teams in updates.
- Keep a short log of what was sent and when, in the timeline.

### Common mistakes
- Going silent while the team works, which prompts a flood of "any news?" messages.
- Promising a fix time that then passes, which damages trust more than "we do not know yet".
- Sending technical detail that leadership cannot act on.
- Calling the incident resolved before confirming that users can really work.

### Key terms
- **Impact**: who and what is affected, in business terms.
- **Cadence**: how often updates are promised.
- **Resolution message**: the final update that says service is restored.
- **ETA**: the estimated time to restore; give it only with its confidence.

## Lesson 3: Severity levels and escalation

Not every problem deserves a bridge call at 3 a.m. A **severity** scheme gives everyone the same words for how serious an incident is, and decides who is woken up and how fast.

### Key ideas
- Severity is based on **impact**, not on how interesting the fault is. Typical factors: how many users or sites, whether a critical service (sign-in, email, payroll) is down, whether there is a workaround, whether data or security is at risk, and whether customers or regulators will notice.
- A common scheme uses four levels:
  - **Sev 1 (critical)**: major service down or data/security at risk, many users, no workaround. All hands, bridge call, executive updates.
  - **Sev 2 (high)**: significant degradation or a key group affected, partial workaround.
  - **Sev 3 (medium)**: limited impact, workaround exists, handled in working hours.
  - **Sev 4 (low)**: minor issue or request, handled through normal ticket flow.
  Your organisation's names and thresholds will differ; use theirs.
- **Escalation** means bringing in more people or more authority. It can be **functional** (call the DNS or database expert) or **hierarchical** (inform a manager or executive).
- Escalate **early** when the severity is high, when a fix is not in sight after an agreed time, when you need a decision outside your authority, or when you are unsure. Escalation is not a failure.
- Severity can **change** during an incident. Upgrade when impact grows; downgrade only when impact is confirmed reduced. Record each change and the reason.
- An **on-call rota** and an **escalation policy** (primary, then secondary, then manager, with timeouts) make sure someone always answers. Paging tools such as PagerDuty or Opsgenie, or the Microsoft Teams and email alerts, deliver it.
- **Security incidents** follow the same structure but also trigger the incident response plan and, where required, legal and regulatory notice. Do not decide these alone.

### In practice
```text
Sev 1 checklist
[ ] Open bridge and assign IC, technical lead, comms lead, scribe
[ ] Page secondary on-call and the DNS owner
[ ] Notify the duty manager and the service desk
[ ] First leadership update within 15 minutes
[ ] Record start time, impact and severity in the ticket
```

- Ask three quick questions to rate an incident: how many people, how critical is the service, is there a workaround?
- When in doubt between two levels, pick the higher one and reassess in 15 minutes.
- Know your escalation list before the night you need it, and test that contact details are current.

### Common mistakes
- Rating by effort to fix rather than by impact.
- Waiting for certainty before escalating, then escalating after hours of lost time.
- Never downgrading, so every incident feels like a Sev 1 and people burn out.
- Out-of-date contact lists and on-call schedules.

### Key terms
- **Severity**: a rating of how serious an incident is.
- **Escalation**: involving more people or higher authority.
- **Escalation policy**: the ordered list of who is paged and when.
- **Workaround**: a way for users to keep working while the fault remains.

## Lesson 4: Running blameless postmortems

After an incident, the team holds a **postmortem** (also called a post-incident review) to understand what happened and prevent a repeat. A **blameless** postmortem assumes people acted sensibly with the information they had, and looks at the system, not at someone to punish.

### Key ideas
- **Blameless does not mean consequence-free or vague.** It means asking "how did our process and tools let this happen?" instead of "who did this?". People who fear blame hide facts, and hidden facts cannot be fixed.
- Hold the review **soon** (within a few working days) while memories are fresh, with the people who were involved, and share the result more widely.
- Start from the **timeline**: the scribe's notes, logs and chat history. Agree the facts before discussing causes.
- Cover: **impact** (who, how long), **detection** (how did we find out; could we have known sooner), **response** (what helped and what slowed us), **causes**, and **what went well**.
- Look for **contributing factors**, not one **root cause**. Incidents usually come from several things lining up: a change, a missing check, an unclear runbook, and slow alerting.
- Techniques such as **five whys** help dig, but stop at things the organisation can change, and avoid ending at "human error". If a person made an error, ask why the system made that error easy.
- Finish with **action items**: each with an owner, a due date and a way to check it was done. A short list of real actions beats a long list of wishes.
- Publish the written report so other teams can learn from it. Follow up on the actions in later meetings.

### In practice
A postmortem outline:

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

- Use neutral wording: "the change was applied without a rollback plan" rather than "Alex forgot a rollback plan".
- Ask the person who made the change to explain what they saw and why their choice made sense then.
- Track actions in the normal ticket system so they are visible and reviewed.

### Common mistakes
- Naming and shaming, which teaches people to stay quiet.
- Stopping at "human error" and "be more careful".
- Producing a long action list with no owners and no follow-up.
- Writing the report and never sharing it.

### Key terms
- **Postmortem**: a review of an incident to learn and prevent repeats.
- **Blameless**: focused on systems and decisions rather than on punishing individuals.
- **Contributing factor**: a condition that helped cause or worsen an incident.
- **Action item**: a specific follow-up task with an owner and a due date.

## Lesson 5: On-call hygiene and runbook ownership

On-call is the practice of having someone ready to respond to problems outside normal hours. Done well, it is manageable and improves the systems. Done badly, it burns people out and slows responses.

### Key ideas
- A healthy rota has a **primary** and a **secondary** person, a **fair rotation** across enough people, a clear **handoff** at each change, and a way to cover holidays and illness.
- **Alert quality** matters. Every page should be **actionable**, urgent and understandable. Alerts that are noisy, duplicated or ignorable teach people to ignore the pager. Review them regularly, and delete or tune the useless ones.
- A **runbook** is a short, step-by-step guide for a known problem or system: what the alert means, how to check, how to fix, who to escalate to. It should be written so someone half-awake who did not build the system can follow it.
- Every runbook needs an **owner** and a **review date**. Unowned runbooks go out of date and send people down wrong paths. Update the runbook after any incident where it was missing or wrong.
- Keep **access ready**: on-call staff should have working VPN, accounts, break-glass credentials (stored securely and audited) and the right permissions before they are paged.
- Protect people: set **expectations for response time**, compensate or give time back for night pages, avoid back-to-back weeks, and track **pages per shift** as a health measure.
- **Handoff notes** at rota change say what is unstable, what is in progress and what to watch.
- After-hours changes should be rare, planned and have a rollback; avoid risky changes on Friday evenings unless essential.

### In practice
A runbook entry:

```text
Alert: DNS server not responding (dc01)
Impact: Sign-ins may fail at sites using dc01
Check: Resolve-DnsName contoso.local -Server dc01
Fix: Restart-Service DNS; if it fails, fail clients to dc02 via DHCP scope option 6
Escalate: Network team on-call after 15 minutes
Owner: Infrastructure team, reviewed 2026-11
```

- Test the page path regularly, with a test page to each on-call person.
- Hold a short review after each rota week: noisy alerts, missing runbooks, what to automate.
- Move repeated manual fixes into scripts or automatic recovery, so the rota gets lighter over time.

### Common mistakes
- Paging for things that can wait until morning.
- Runbooks that assume knowledge only the author has, or that nobody owns.
- Relying on one hero who always answers, with no backup.
- Never fixing the cause of repeated pages.

### Key terms
- **On-call**: being available to respond to alerts outside working hours.
- **Runbook**: a documented procedure for handling a known situation.
- **Actionable alert**: a page that needs a human to act now.
- **Break-glass account**: an emergency account kept secured and used only when normal access fails.
- **Handoff**: passing responsibility and current context to the next on-call person.
