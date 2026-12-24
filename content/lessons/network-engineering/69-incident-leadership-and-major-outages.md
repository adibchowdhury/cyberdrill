# Module 69: Incident Leadership and Major Outages

When a site goes down, the hardest part is often not the technical fault but the organisation around it: too many people working on the same device, executives asking for updates, and nobody sure who decides. This module covers incident command roles, communication, triage, working with carriers and blameless reviews. The scenarios and names are invented examples, and process names vary between companies, so adapt them to your own.

## Lesson 1: Incident command roles

At 09:12 on a Tuesday the monitoring system at Fabrikam Logistics, an invented company, shows that headquarters has lost its network connection. Within five minutes, eleven people are in a chat room. Three of them log in to the same router. Two others are on the phone to the carrier, each on a separate call, and the finance director has messaged the chief executive that "the network is down and nobody is telling us anything". Everyone is working hard and nobody is in charge. This lesson explains how a major incident is organised so that this does not happen, and what role you would play in it. By the end you should be able to name the core roles, explain why the person leading does not fix anything, and open a bridge call properly.

### Why an outage needs structure

A small fault needs one engineer and a ticket. A major outage is different in kind, not only in size. Many people have to act at once, their actions can collide, and people outside the technical team need information. Without a structure, three things go wrong. Engineers duplicate work or undo each other's changes. Nobody speaks to the business, so managers interrupt the engineers to ask. And decisions, such as whether to fail over to a backup, wait because nobody feels entitled to make them.

The answer, used in many organisations, comes from emergency services. The Incident Command System was designed for fires and disasters, and Google's site reliability engineering book describes its own incident management as based on it because of its clarity and ability to scale. The core idea is to give every important job a name and one person.

### The roles and what each one does

The **incident commander** holds the overall picture. They decide what is being tried, in what order, and when to escalate. Their most important rule is that they coordinate and do not repair. A commander who starts typing commands on a router stops seeing the whole incident, and the structure falls apart. Google's book puts it plainly: the commander holds every role they have not delegated, so delegating is the way to free their attention.

One or more **technical leads** investigate and make the changes. In a network outage you might have one lead for the wide area network and another for the data centre. The Google text makes a point worth copying: only the operations group should change the system during an incident, so that changes are tracked and do not collide.

A **communications lead** is the single link to everyone outside the bridge: executives, the service desk, customers. Lesson 2 covers how they write updates. A **scribe** records what happens and when. Without a scribe, the later review relies on memory, which is unreliable after a tense night. Larger organisations add a **deputy** who supports the commander and can take over. On a small incident, one person may combine roles, for example the deputy also acting as scribe, which PagerDuty's published guide describes as acceptable for small incidents.

### Declaring the incident and setting severity

Structure should match the problem, which is why organisations define **severity levels** in advance. A typical scheme has severity 1 for a site-wide or business-critical outage, and lower numbers for partial or minor faults. The exact definitions are yours to write, because the level that matters to a hospital differs from the one that matters to a shop. What matters is that the definitions exist before the incident, so nobody argues about them during one.

When the fault meets the top definition, somebody **declares** the incident: "This is a severity 1 and I am taking incident commander." That sentence does real work. It starts the process, it tells everyone who is in charge and it gives the others permission to stop thinking about coordination and get on with their own task. Anyone trained can declare an incident and take the role. Seniority is not the requirement. A calm, organised engineer is a better commander than a more senior one who cannot resist debugging.

### Bridge calls and handing over

Responders coordinate on a **bridge call**, a shared voice or video call kept open for the duration, often with a matching chat channel. The commander opens it by naming the roles, stating what is known and giving the time of the next checkpoint. Everyone then knows who to ask and when the next summary will come, and side conversations can stay out of the main channel.

Long incidents outlast people. Someone who has worked since 09:00 makes poor decisions at 17:00. The commander should plan to hand over: say who is taking the role, brief them on the state, the hypotheses already tested and the changes made, and announce the change on the call so the role is never empty. Technical leads are rotated the same way.

### In practice

A bridge call opens with a short script: "I am Priya, incident commander. Sam is technical lead for the WAN, Alex is communications, Jo is scribe. Headquarters has had no connectivity since 09:12. Next update to executives at 09:45." Everyone knows who to ask and when the next checkpoint is. The scribe keeps a timeline such as `09:12 alarm`, `09:15 incident declared`, `09:20 carrier line checked`. If Priya had been tempted to log in to the router herself, the script above would have been her cue to ask Sam instead.

### Common mistakes

- The most senior engineer takes command and then starts debugging.
- No scribe, so the post-incident review relies on memory.
- Changes made by several people at once with nobody tracking them.
- Never handing over, so one exhausted person runs a ten-hour incident.

### Key ideas

- A major outage needs named roles, because many people acting at once collide and nobody speaks to the business.
- The incident commander coordinates and decides but does not type commands on devices.
- Technical leads investigate and change, a communications lead speaks to stakeholders and a scribe records the timeline.
- Severity levels are defined in advance, and declaring the incident starts the process and names who is in charge.
- Long incidents need explicit handovers so the commander role is never empty.

### Key terms

- **Incident commander**: the person who coordinates the response and makes decisions.
- **Scribe**: the person who records the timeline.
- **Severity level**: a rating of how serious an incident is, which sets the response.
- **Bridge call**: a shared voice or video call where responders coordinate.

## Lesson 2: Communicating with executives and status pages

While the engineers at Fabrikam Logistics work on the outage, the chief executive wants to know whether to tell customers to expect delays, and the front-desk manager wants to know whether to send visitors home. Neither can help fix the fault, and both will keep asking until someone tells them what is happening. Each interruption pulls an engineer away from the work. Good communication is therefore part of the fix: it protects the engineers' time and keeps trust with the people who depend on you. This lesson teaches what a useful update contains, how often to send it and what a status page is for. You will be able to write an update an executive can act on.

### What an update has to say

Executives and managers do not need to know which routing protocol failed. They need to make decisions: send staff home, warn customers, switch to a manual process. So an update has three parts. First, what is known: the facts, in plain words. Second, the **impact**: who or what is affected and how badly. Third, when the next update will come. If you include only those three, you will rarely be wrong and rarely be interrupted.

Plain language is not simplification for its own sake. "Headquarters cannot reach the internet or the data centre" is something a manager can act on. "The BGP session to the provider has dropped" is accurate and useless to them. Translate every technical fact into its effect on people and work, and keep the technical details for the people on the bridge.

### Honesty about what you do not know

The commander and communications lead will often not know the cause for the first hour. The temptation is to fill the gap with a confident guess: "It is a fibre cut." If that turns out to be a router fault, you have said something false to the people who made decisions based on it, and a correction costs far more trust than an honest "we do not know yet".

Say what you know and what you are doing about the rest. "We are investigating the carrier link" is true now and will still be true later. For the same reason, do not promise a fix time that nobody can guarantee. If the carrier says four hours, report that as the carrier's estimate, and say that you will confirm it. Give ranges and sources, not promises.

### Rhythm and one voice

Silence is the worst update. If executives hear nothing for an hour, they assume the worst and start phoning engineers. So agree a **cadence**, a fixed time between updates, such as every 30 minutes for a severity 1 incident, and keep to it even when there is nothing new. "No change since 09:45; the carrier has not yet given an estimate; next update 10:45" is a perfectly good update, because it tells readers that you are still on it and when to look again.

The second rule is **one voice**. The communications lead sends the updates, and engineers on the bridge do not reply to executives directly. Several people sending different versions of events creates confusion and rumours, and it takes the engineers away from the work. If an executive messages an engineer, the engineer replies that the communications lead will include the answer in the next update.

Tailor the same facts to each audience instead of sending one message to all. The chief executive needs the business effect and the decision points, such as whether to warn customers. The service desk needs wording to give callers, plus a workaround if one exists, so that dozens of staff are not each opening a ticket. Customers need to know what they cannot do and when to check again. Write the executive version first, because it contains the fewest technical words, and then adapt it. Keep a copy of every update in the incident record, since the review will ask what the business was told and when.

### Status pages and the end of the incident

A **status page** is a page that shows the current state of services. Internal pages tell staff what is affected, and public ones tell customers. Keep entries factual and timestamped, such as "10:15 Investigating: some customers cannot reach the booking system". Update the page whenever the state changes, and not only on the cadence, because people check it instead of calling the help desk. A page that says everything is fine during an outage damages trust more than any outage.

Finish the job. When service is restored, announce it, state what is back and what is still degraded, and say that a review will follow. If you stop talking at the moment of recovery, many readers never learn it is over.

### In practice

An update to an executive: "09:45 update. Headquarters has had no network connectivity since 09:12. About 400 staff are affected, and card payments at the front desk are working offline. The carrier has acknowledged the fault on their side. Next update 10:15 or sooner if anything changes."

Check it against the three parts. What is known: no connectivity since 09:12, the carrier has acknowledged a fault on their side. Impact: 400 staff, with card payments still working. Next update: 10:15. Nothing in it is a guess, and nothing needs a networking degree to read.

### Common mistakes

- Technical detail the audience cannot use.
- Promising a fix time that nobody can guarantee.
- Updates that stop when the news is bad.
- Several people sending different messages.

### Key ideas

- An update states what is known, who is affected and when the next update comes.
- Plain language about effects on people and work beats technical detail for non-technical readers.
- Say honestly what you do not know, and report fix times as someone's estimate instead of a promise.
- Agree a cadence and keep to it even when nothing has changed.
- The communications lead is the single voice, and status pages stay factual, timestamped and current, through to an announcement that the incident is over.

### Key terms

- **Stakeholder**: a person or group affected by or responsible for the outcome.
- **Status page**: a page that shows the current state of services.
- **Impact**: who or what is affected by the incident.
- **Update cadence**: the agreed time between updates.

## Lesson 3: Triage under pressure and stopping the bleeding

Headquarters is still down, and the commander has to decide what the technical lead does first. There are many things to try, and every minute costs money. Engineers' instincts differ: some want to find the cause, some want to try a reboot, some want to pull the logs. The discipline of triage, the sorting of problems by urgency, says that the first goal in an outage is to restore service, not to understand everything. Understanding comes afterwards, in the review. This lesson teaches how to narrow a fault quickly, how to restore service before the cause is known, and how to avoid making things worse. You will be able to choose the next step in an outage and justify it.

### Mitigate first, diagnose second

A **mitigation** is an action that reduces the impact of a fault without necessarily fixing its cause. Failing over to a backup link, rolling back the change made an hour ago, or rerouting traffic through another site are all mitigations. A **failover** switches to a standby path or device. A **rollback** reverts a change to its previous state. All three restore service while the cause is still unknown, which is why they come first.

The mistake they prevent is the engineer who spends three hours proving what the fault was while the business stays offline, when a switch to the backup line took five minutes. The commander's question should be "what is the fastest safe way to get users working again?" and the "why" can wait. The mitigation has to be safe, though. A rollback of the wrong change, or a failover onto a link with too little capacity, can cause a second outage.

### Narrowing the search

While a mitigation is prepared, the technical leads narrow the search. Start with **scope**: how much is affected? One site or all of them? One protocol or everything? One device or a whole layer of the network? An outage affecting every site at once points at something central, such as the data centre, the core or the central authentication service. An outage affecting one site points at that site's equipment or its circuit. Scope is cheap to establish, using monitoring dashboards and a few quick reports from users, and it cuts the number of possible causes in half.

Next ask **what changed**. A large share of outages follow a change. Check the change calendar, recent deployments and any maintenance notices from carriers, and ask whoever changed something to say so now. A change an hour before the outage is a strong candidate, and a rollback is a ready mitigation.

Then check the simple things, because they are common and quick: power, cables, interface status and alarms on the device. Read the lights before reading the configuration.

### Changing one thing at a time

Under pressure there is a pull to try everything at once: reboot the router, change a route and restart a service. Resist it. If service returns after three simultaneous changes, you do not know which one fixed it, and if it gets worse you do not know which one did the damage. Change one thing, wait long enough to see its effect, record what you did, and then move to the next. The scribe's timeline should list each change with a time.

For the same reason, collect evidence before you destroy it. A reboot clears logs held in memory, interface counters and the state of routing tables. Save the output of the commands that matter, and copy the logs, before any step that resets the device. This evidence is what makes the review possible.

Pressure makes people skip the steps that feel slow, so give each decision a short test. Before any change, the technical lead says aloud what they expect to happen and how everyone will know it worked, for example "bringing up the backup should restore the default route within a minute, and the monitoring probe from the branch should turn green". If the expected effect does not appear, stop and report that, instead of reaching for the next idea. Saying it aloud also lets the commander catch a change that conflicts with what someone else is doing, and gives the scribe a clean entry to write down.

### Knowing when to stop

Once a workaround restores service, stop digging. The incident is a service incident, and it ends when users can work. The cause, the permanent fix and the lessons belong to the review, where people are rested and have time. Continuing a deep investigation while the incident is open ties up the responders and risks making changes that nobody has reviewed.

Keep the workaround honest, though. Note that the business is running on a temporary arrangement, such as a slower backup link, and record who will remove it and when.

### In practice

Headquarters is down. The technical lead checks the edge router:

```text
show interfaces GigabitEthernet0/0/0
show ip bgp summary
show logging | include CONFIG_I
```

The first command shows the state of the WAN interface, the second shows whether the routing sessions with the provider are up, and the third searches the log for `%SYS-5-CONFIG_I` messages, which IOS writes when someone has changed the configuration. The WAN interface shows `line protocol is down`, which points at the carrier circuit and not at configuration. The commander decides to bring up the backup LTE link, which restores basic service within minutes, and asks the carrier contact to investigate the primary circuit. The timeline records each step with its time.

### Common mistakes

- Chasing the root cause while users are still down.
- Rebooting a device before saving logs.
- Making several changes at once.
- Skipping the change calendar.

### Key ideas

- The first goal is to restore service, using a mitigation such as failover or rollback, not to find the root cause.
- Scope and "what changed" are the two fastest ways to narrow a fault.
- Check power, cables, interface status and alarms before deep analysis.
- Change one thing at a time and record each change, so you know what worked.
- Save evidence before rebooting, and leave deeper analysis for the review once service is back.

### Key terms

- **Mitigation**: an action that reduces impact without necessarily fixing the cause.
- **Failover**: switching to a backup path or device.
- **Rollback**: reverting a change to the previous state.
- **Scope**: how much of the network or how many users are affected.

## Lesson 4: Working with carriers and vendors

Fabrikam's headquarters connects to the outside world through a circuit that a telecommunications provider, the **carrier**, installed and runs. The interface on Fabrikam's router has gone down and no light is arriving on the fibre. Nothing the network team does on its own equipment can bring that circuit back, so the repair is in someone else's hands, and the speed of the repair depends heavily on how well the first call goes. This lesson explains how to prove a fault is the provider's, what information to have ready, how to open and escalate a ticket and what to ask for. You will be able to make a carrier call that gets action instead of a queue number.

### Prove it is theirs first

A carrier's first step is usually to ask you to check your own equipment, and if you have not done so the call ends with "come back when you have". Save the round trip by doing the checks first, and write down the results. Check the router interface status and whether it is administratively up. Check the optical module, which on most platforms can report the received light level; a reading near "no signal" means nothing is arriving. Check the patch cable, reseating or swapping it. If you can, test with a loopback, a plug or cable that sends the transmitted signal back into the receiver, to show that your own optic and port work.

With these results you can say "our equipment tested fine and no light is received", which moves the carrier from questioning you to investigating the line.

### Have the details ready

Carriers identify faults by circuit. Keep a record, before you need it, of each circuit's **circuit ID**, the identifier the provider uses for it, plus the site address, the account number, the support phone number and the contract details. Put it in the network documentation where the on-call engineer can find it at 03:00. A call that begins "I think it's the line to the head office" restarts three times.

At the moment of the fault, add the time the fault began, what you have tested and what the impact is. If you have a record of recent behaviour, such as errors or flapping beforehand, mention it, because that helps the carrier locate the problem.

### Opening and managing the ticket

Ask for a ticket and write down its **reference number** immediately, together with the name of the person who opened it and any promised callback time. Quote the number in every later conversation, so the history stays attached. State the severity and impact in business terms. "Headquarters is fully down and 400 staff cannot work" is handled differently from "we see occasional packet loss", and the second must not be described as the first, or you lose credibility.

Ask for the information you need: the cause once it is known, an **estimated time to repair**, and the time of the next update. A vague "we are looking into it" is not an answer; "the next update is at 10:30 and a technician is on the way" is. Pass these facts to the communications lead, who tells the business, and attribute them to the carrier.

Not every outage is a carrier outage, so the same approach applies to vendors of equipment and software. When a router crashes repeatedly, the vendor's support will want the model, the software version, the support contract number and the output of a diagnostic command, often called a tech-support bundle, collected before a reboot. Ask for the case number at once and give the same business impact statement. A vendor can also confirm whether a fault is a known defect, which saves hours of investigation, so ask directly: "is this a known issue in our software version, and is there a fixed version?"

### Escalation and the contract

Support contracts often include a **service level agreement**, or SLA, which sets response and repair targets for each severity. Read yours in advance. It tells you how long you may wait before the carrier is out of target, and who to call when you reach that point. **Escalation** means raising the issue to a higher level of support or management, and most carriers publish an escalation list for exactly this purpose. Escalate when a promise is missed or progress stalls, citing the ticket and the SLA. Stay calm and specific when you do. Anger makes the person on the phone defensive, while a clear request and a written record gets results.

Keep records for later. If the carrier misses its target, the ticket history and your timeline are the basis for a service credit or a conversation about the contract.

### In practice

A carrier call script: "Circuit ID 1234 (an example ID) at the headquarters address. The interface is down and the optic shows no received light. Our equipment tested fine with a loopback. The site has been down since 09:12 and impacts about 400 staff. Please open a severity 1 ticket and confirm the engineer's estimated time to repair." Write down the ticket number, the agent's name and the promised callback time. If the callback does not come, call back quoting the ticket and ask for the escalation contact.

### Common mistakes

- Calling the carrier before checking your own equipment.
- Missing the circuit ID, so the call restarts.
- Not recording ticket numbers and promises.
- Never escalating a stalled ticket.

### Key ideas

- Check and record your own equipment first, so you can show that the fault is on the provider's side.
- Keep circuit IDs, addresses, account details and support numbers documented before an outage.
- Open a ticket, record its number, and state severity and business impact honestly.
- Ask for a cause, an estimated time to repair and the next update time.
- Know the SLA and the escalation path, and use them calmly when progress stalls.

### Key terms

- **Carrier**: a provider of network circuits.
- **SLA**: a service level agreement, which sets response and repair targets.
- **Escalation**: raising an issue to a higher level of support or management.
- **Circuit ID**: the identifier for a specific provider circuit.

## Lesson 5: Blameless post-incident reviews

The carrier repaired the circuit at 10:41 and headquarters is online again. People want to sleep, and the next day other work will fill the calendar. This is the moment when most organisations lose the value of the incident. The outage cost a morning of work, and the one thing that can repay that cost is learning how to avoid or shorten the next one. A **post-incident review**, sometimes called a postmortem, is a structured look back for that purpose. This lesson explains how to run one so that it produces changes rather than a document nobody reads. You will be able to outline a review and write actions that actually get done.

### Why the review must be blameless

When an incident follows a mistake, such as a wrong configuration or a missed alert, the instinct is to find the person responsible. The trouble is what happens next. If people expect blame, they stop volunteering information, and the review loses its most important facts. Google's site reliability engineering book states the principle: a blameless postmortem focuses on contributing causes without indicting any individual or team, assuming that everyone involved had good intentions and acted on the information they had.

Blameless does not mean nobody is accountable. It changes the question from "who did this?" to "how did our systems and processes allow it, and how do we change them?" If one engineer could take down headquarters with one wrong command, the finding is that the process had no review, no safeguard and no rollback. Replacing the engineer fixes nothing. The next person will make the same mistake.

### Building the timeline first

Begin with facts, laid out in time order. The scribe's notes, device logs, monitoring graphs, chat messages and the carrier's ticket history are the sources. Reconstruct what happened and when, from the first sign of trouble to full recovery, with no judgement attached. Note when the fault started, when it was detected, when the incident was declared, when the cause was found and when service came back. The gaps between those times are where the learning is: a long delay between the fault and the alert means a monitoring problem, and a long delay between detection and declaration means a process problem.

### Looking for several contributing factors

Major incidents seldom have a single cause. A circuit failed, which is the trigger. But a circuit failing does not normally take a company down, so ask what else had to be true: the backup link was never tested and had been misconfigured, the alert went to a mailbox nobody was watching, and the single carrier had no second route. These are **contributing factors**, conditions that helped cause or worsen the incident. Examine detection, response, design and process, and write down each. Stopping at one "root cause" lets the others wait for the next incident.

Also ask what went well. The fast failover, the clear bridge call and the calm updates are worth keeping and worth praising, and noting them tells people which habits to repeat.

### Actions that get done

The output of the review is a short list of **action items**. Each one must be specific, have an owner and have a due date. "Be more careful with changes" cannot be completed. "Add an alert for loss of the headquarters circuit that pages the on-call engineer. Owner: network team. Due: end of the month" can, and anyone can later check whether it was. Aim for actions that remove a condition or detect it sooner, such as testing the backup, adding monitoring or writing a runbook, rather than actions that depend on people remembering.

Finally, share the review and follow up. Other teams learn from it, and a future engineer can find out why a decision was made. Track the actions to completion. A review whose actions are never done has wasted the incident.

Hold the review meeting itself as a conversation about the timeline and the contributing factors, not a presentation. Invite the people who were on the bridge as well as those who own the affected systems, and ask the person who made the last change to describe what they saw and why they acted as they did, since the answer shows what information was missing at that moment. Keep a facilitator who is not defending anything, ideally the scribe or someone from outside the team. End the meeting only when every action has a name and a date next to it.

### In practice

A short review outline: summary, impact (400 staff, about 90 minutes), timeline, contributing factors (single carrier circuit, backup link not tested, alert reached the team late), what went well, and actions with owners. An action might read: "Test the LTE backup quarterly. Owner: network team. Due: end of next quarter." Hold the meeting within a few days, while memories are fresh, and review the open actions at the start of the next one.

### Common mistakes

- Naming and blaming an individual.
- Stopping at one "root cause" and ignoring the others.
- Vague actions with no owner.
- Writing the review and never doing the actions.

### Key ideas

- A blameless review asks how the system allowed the failure, because blame makes people hide the facts a review needs.
- Build a factual timeline first, and look at the gaps between fault, detection, declaration and recovery.
- Major incidents have several contributing factors, so look beyond a single root cause.
- Record what went well, so good practice is kept.
- Actions need an owner and a due date, and they must be tracked to completion.

### Key terms

- **Post-incident review**: a structured look back at an incident to learn from it.
- **Blameless culture**: a culture that examines systems and processes without punishing individuals.
- **Contributing factor**: a condition that helped cause or worsen an incident.
- **Action item**: a specific task with an owner and due date that follows from the review.
