# Module 69: Incident Leadership and Major Outages

When a site goes down, the hardest part is often not the technical fault but the organisation around it: too many people working on the same device, executives asking for updates, and nobody sure who decides. This module covers incident command roles, communication, triage, working with carriers and blameless reviews. The scenarios and names are invented examples, and process names vary between companies, so adapt them to your own.

## Lesson 1: Incident command roles

A major outage needs a clear structure. Without one, ten engineers all fix the same thing, or each assumes someone else is talking to the business.

### Key ideas
- **Separate leading from fixing.** The incident commander coordinates and decides. They do not type commands on devices, because that stops them watching the whole picture.
- **A few roles cover most incidents.** The commander runs the response. Technical leads investigate and make changes. A communications lead updates stakeholders. A scribe records what happened and when.
- **Severity decides how much structure you use.** A small fault needs one engineer. A site-wide outage needs a named commander, a bridge call and regular updates. Define severity levels in advance.
- **Declare the incident.** Saying "this is a severity 1, I am incident commander" starts the process and tells everyone who is in charge.
- **Hand over explicitly.** Long incidents outlast a single person. The commander says who takes over and briefs them, so the role is never empty.
- **The commander can be anyone trained.** Seniority is not required. Clear thinking and calm are.

### In practice
A bridge call opens with a short script: "I am Priya, incident commander. Sam is technical lead for the WAN, Alex is communications, Jo is scribe. Headquarters has no connectivity since 09:12. Next update to executives at 09:45." Everyone knows who to ask and when the next checkpoint is. The scribe keeps a timeline such as `09:12 alarm`, `09:15 incident declared`, `09:20 carrier line checked`.

### Common mistakes
- The most senior engineer takes command and then starts debugging.
- No scribe, so the post-incident review relies on memory.
- Changes made by several people at once with nobody tracking them.
- Never handing over, so one exhausted person runs a ten-hour incident.

### Key terms
- **Incident commander**: the person who coordinates the response and makes decisions.
- **Scribe**: the person who records the timeline.
- **Severity level**: a rating of how serious an incident is, which sets the response.
- **Bridge call**: a shared voice or video call where responders coordinate.

## Lesson 2: Communicating with executives and status pages

People outside the technical team need information too. Good communication lowers the number of interruptions to the engineers and keeps trust during an outage.

### Key ideas
- **Say what, impact, and next update.** A useful update states what is known, who is affected and when you will report again. Executives mostly want impact and time.
- **Do not guess at causes.** "We are investigating the carrier link" is honest. "It is definitely a fibre cut" may be wrong and hard to take back.
- **Commit to a rhythm.** Updates every 30 minutes, even if the message is "no change", are better than silence followed by a long message.
- **One voice.** The communications lead speaks for the team. Engineers on the bridge do not answer executives directly.
- **Use plain language.** "Headquarters cannot reach the internet or the data centre" beats "BGP session is down".
- **Status pages are for customers and staff.** Keep them factual and timestamped, and update them when the state changes.
- **Say when it is over.** Announce resolution and that a review will follow.

### In practice
An update to an executive: "09:45 update. Headquarters has had no network connectivity since 09:12. About 400 staff are affected, and card payments at the front desk are working offline. The carrier has acknowledged the fault on their side. Next update 10:15 or sooner if anything changes."

### Common mistakes
- Technical detail the audience cannot use.
- Promising a fix time that nobody can guarantee.
- Updates that stop when the news is bad.
- Several people sending different messages.

### Key terms
- **Stakeholder**: a person or group affected by or responsible for the outcome.
- **Status page**: a page that shows the current state of services.
- **Impact**: who or what is affected by the incident.
- **Update cadence**: the agreed time between updates.

## Lesson 3: Triage under pressure and stopping the bleeding

The first goal in an outage is to restore service, not to understand everything. Understanding comes afterwards.

### Key ideas
- **Mitigate first.** Failing over to a backup link, rolling back a change or rerouting traffic restores service while the cause is still unknown.
- **Ask what changed.** Many outages follow a change. Check the change calendar, recent deployments and carrier maintenance notices first.
- **Find the scope.** One site or all sites? One protocol or everything? One device or a whole layer? Scope narrows the search quickly.
- **Check the simple things.** Power, cables, interface status and alarms are common causes and quick to check.
- **Change one thing at a time.** Several simultaneous changes make it impossible to know what worked, and can make things worse.
- **Keep evidence.** Save command output and logs before a reboot clears them.
- **Know when to stop digging.** If a workaround restores service, leave deeper analysis for the review.

### In practice
Headquarters is down. The technical lead checks the edge router:

```text
show interfaces GigabitEthernet0/0/0
show ip bgp summary
show logging | include changed
```

The WAN interface shows `line protocol is down`, which points at the carrier circuit and not at configuration. The commander decides to bring up the backup LTE link, which restores basic service within minutes, and asks the carrier contact to investigate the primary circuit.

### Common mistakes
- Chasing the root cause while users are still down.
- Rebooting a device before saving logs.
- Making several changes at once.
- Skipping the change calendar.

### Key terms
- **Mitigation**: an action that reduces impact without necessarily fixing the cause.
- **Failover**: switching to a backup path or device.
- **Rollback**: reverting a change to the previous state.
- **Scope**: how much of the network or how many users are affected.

## Lesson 4: Working with carriers and vendors

Many outages involve a provider you do not control. Handling that relationship well shortens the outage.

### Key ideas
- **Do your own checks first.** Prove the fault is on the provider side: your router interface, light levels and cable are fine, and the circuit is down.
- **Have the details ready.** Circuit ID, site address, account details, the time the fault began and what you have tested. Keep them in a documented place before you need them.
- **Open a ticket and record the number.** Every conversation should use the ticket reference.
- **State the severity and business impact.** "Headquarters is fully down" gets different handling from "intermittent packet loss".
- **Know the escalation path.** Support contracts and service level agreements (SLAs) often define response times and escalation contacts. Use them when progress stalls.
- **Ask for evidence and timelines.** Request a cause, an estimated time to repair and the next update time.
- **Stay polite and persistent.** Calm, specific requests work better than anger.

### In practice
A carrier call script: "Circuit ID 1234 (an example ID) at the headquarters address. The interface is down and the optic shows no received light. Our equipment tested fine with a loopback. The site has been down since 09:12 and impacts about 400 staff. Please open a severity 1 ticket and confirm the engineer's estimated time to repair." Write down the ticket number, the agent's name and the promised callback time.

### Common mistakes
- Calling the carrier before checking your own equipment.
- Missing the circuit ID, so the call restarts.
- Not recording ticket numbers and promises.
- Never escalating a stalled ticket.

### Key terms
- **Carrier**: a provider of network circuits.
- **SLA**: a service level agreement, which sets response and repair targets.
- **Escalation**: raising an issue to a higher level of support or management.
- **Circuit ID**: the identifier for a specific provider circuit.

## Lesson 5: Blameless post-incident reviews

After service is back, the most valuable work begins: learning from the incident so it is less likely to happen again.

### Key ideas
- **Blameless does not mean no accountability.** It means asking how the system allowed the mistake, not who to punish. People who fear blame hide information.
- **Build the timeline first.** Use the scribe's notes, logs and chat to reconstruct what happened and when, without judgement.
- **Look for several contributing causes.** Major incidents rarely have one root cause. Look at detection, response, design and process.
- **Ask what went well.** Keep the practices that worked, such as a fast failover.
- **Write actions that can be done.** Each action has an owner and a due date, such as "add alerting on carrier circuit loss", not "be more careful".
- **Share the review.** Others learn from it, and the review stays useful beyond the team.
- **Follow up.** A review with no completed actions has wasted the lesson.

### In practice
A short review outline: summary, impact (400 staff, about 90 minutes), timeline, contributing factors (single carrier circuit, backup link not tested, alert reached the team late), what went well, and actions with owners. An action might read: "Test the LTE backup quarterly. Owner: network team. Due: end of next quarter."

### Common mistakes
- Naming and blaming an individual.
- Stopping at one "root cause" and ignoring the others.
- Vague actions with no owner.
- Writing the review and never doing the actions.

### Key terms
- **Post-incident review**: a structured look back at an incident to learn from it.
- **Blameless culture**: a culture that examines systems and processes without punishing individuals.
- **Contributing factor**: a condition that helped cause or worsen an incident.
- **Action item**: a specific task with an owner and due date that follows from the review.
