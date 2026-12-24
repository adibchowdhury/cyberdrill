# Module 93: Enterprise Troubleshooting

Small problems have one cause and one fix. Enterprise outages rarely do. When logins, file shares and the intranet all fail on the same Monday morning, the services depend on one another, and the first failure hides behind a dozen loud ones. This module teaches you to handle an outage that touches many systems: map the dependencies, separate symptoms from causes, find the root cause in recent changes, escalate to the right people with the right facts, write a blameless postmortem, and practise a repeatable method until it becomes a habit. One incident runs through the whole module: it is Monday at 07:30 at a company with the domain `corp.example.com`, and about 400 people at headquarters cannot sign in, open `\\files01\projects` or reach the intranet.

## Lesson 1: Multi-system outages

The service desk phone starts ringing at 07:30. One caller cannot sign in. Another can sign in on a cached profile but cannot open the shared drive. A third says the intranet shows a certificate warning. A beginner might open three tickets and send three people to look at three systems. That is the most common way to make an outage longer. By the end of this lesson you will be able to explain why unrelated-looking failures often share one cause, draw a dependency map, use scope to narrow the search, and run the first minutes of an incident in an orderly way.

### Why services fail together

A **multi-system outage** is several services failing at the same time. The reason is that Windows services rarely stand alone. Each one relies on others, and those rely on others again, so the services form a chain. The **dependency** idea is simple: service A depends on service B if A cannot do its job when B is unavailable.

In a Windows environment three things sit at the bottom of almost every chain. The first is the **network**, which carries every request. The second is **DNS**, the Domain Name System, which turns a name such as `dc01.corp.example.com` into an IP address; clients also use it to find domain controllers. The third is **Active Directory**, whose **domain controllers** (the servers that hold the directory and check passwords) prove who each user is. Add a fourth that people forget: the **clock**. Kerberos, the protocol Active Directory uses to prove identity, rejects requests when a computer's time differs from the domain controller's by more than the allowed tolerance, which is five minutes by default.

When one of these foundations breaks, everything built on it appears to break, and each broken service produces its own error message. Users do not report "DNS is down". They report what they were trying to do.

### Drawing a dependency map

Before you change anything, write down what each broken service needs. For our Monday outage the map looks like this:

| Service users complain about | What it needs to work |
| --- | --- |
| Signing in | A working network path, DNS to find a domain controller, a reachable domain controller, a correct clock |
| File shares on `files01` | DNS to find `files01`, authentication from a domain controller, the file server and its storage |
| The intranet site | DNS, the web server, its application pool identity (the account the site runs as) and a valid certificate |

Now look for what appears in every row. DNS and a domain controller appear in all three. That does not prove DNS is the cause, but it tells you where to test first: one failed test at the shared layer can explain every complaint, while three separate investigations at the top would find nothing. This habit of looking for the **shared dependency** is the most useful skill in this module.

The map is also a tool for the people working with you. A colleague who joins the incident can read it and understand the situation in a minute, without asking you to explain it again.

### Using scope to point at the layer

**Scope** is how many users, sites and services a problem touches, and since when. Always ask three questions: who is affected, where are they, and when did it start. The answers point to a layer. If everyone at every site is affected, suspect something central such as DNS or the domain controllers. If only one floor of one building is affected, suspect the switch or VLAN (a virtual network segment) that floor uses. If only one person is affected, suspect that person's device or account, and treat it as an ordinary ticket.

In the Monday outage, headquarters users fail but remote sites work. That is a useful clue: the remote sites have their own domain controllers, so the problem is probably something headquarters depends on and the remote sites do not.

The start time matters just as much. Ask what changed shortly before it. Weekend maintenance, patching, a firewall change, a certificate that reached its expiry date or a clock that drifted are the usual suspects. Your organisation's **change record**, the log of planned changes, is where you look. Here it shows a DNS maintenance window from 02:00 to 04:00 on Monday morning, which is a strong lead and nothing more yet.

### Testing the foundations in order

With the lead in hand, test the foundation layers from an affected computer, lowest first. Each command answers one question.

```powershell
Test-NetConnection dc01.corp.example.com -Port 389
Resolve-DnsName dc01.corp.example.com
nltest /dsgetdc:corp.example.com
w32tm /monitor
```

`Test-NetConnection` with `-Port 389` tries to open a TCP connection to port 389, the LDAP port a domain controller listens on, and reports `TcpTestSucceeded` as True or False. It also resolves the name first, so a name problem shows up here too. `Resolve-DnsName` asks DNS for the name and prints the records it gets back, which tells you whether the name resolves and to which address. `nltest /dsgetdc:corp.example.com` asks Windows to locate a domain controller for the domain and prints the one it found, or an error such as "Cannot find a domain controller" when location fails. `w32tm /monitor` compares the clock on each domain controller with the local clock and shows the offset.

Read the results in order. If name resolution fails, nothing above it can be judged yet, because a failed name lookup makes the later tests fail for the wrong reason. Fix or work around the lowest broken layer first, then test again.

### Running it as an incident

An **incident** is an unplanned interruption that needs a coordinated response. Name one person as the owner who directs the work, keep one channel for updates, and keep a running timeline of what was reported and what was tried, each entry with a time. People chasing separate theories without coordination often undo each other's changes.

Put restoring service ahead of understanding it fully. If a second domain controller is healthy, pointing clients at it may end the impact in minutes, while the full explanation can wait until the pressure is off. That temporary measure is called a **workaround**. Make one change at a time and note it, so you can reverse it if it does not help.

### In practice

- Open the incident ticket as one ticket and link every duplicate complaint to it. The service desk then sees one status instead of fifty.
- Run the foundation tests from a computer at headquarters and from one at a remote site, and compare. If the remote site passes and headquarters fails, the difference between the two is where to look.
- If `Resolve-DnsName dc01.corp.example.com` returns "DNS name does not exist" while `Test-NetConnection 10.0.0.10 -Port 389` succeeds by IP address, the domain controller is healthy and the name data is missing. That single comparison tells you the fault is DNS, not the server.
- Start the timeline immediately: 07:30 first call, 07:42 foundation tests run, 07:50 DNS suspected after comparing sites.

### Common mistakes

- Opening a separate investigation for each symptom instead of looking for the shared cause.
- Starting with the application when the network or DNS underneath it is broken.
- Making several changes at once, so you cannot tell which one helped, or which one made things worse.
- Forgetting to ask what changed recently, or skipping the change record.

### Key ideas

- Services depend on one another, and DNS, Active Directory, the network and the clock sit under almost everything.
- A dependency map written before you act shows which layer all the failures share.
- Scope (who, where, since when) points to the layer to test first, and the change record points to the likely trigger.
- Test the foundation layers lowest first, and fix the lowest broken one before judging anything above it.
- Run the outage as one incident with one owner, one channel and a timeline, and restore service with a workaround before the full investigation.

### Key terms

- **Incident**: an unplanned interruption to a service that needs a coordinated response.
- **Dependency**: a service or component another service needs in order to work.
- **Scope**: how many users, systems or sites an issue affects.
- **Change record**: the log of planned changes, used to match an outage to what changed.
- **Workaround**: a temporary way to restore service without fixing the underlying cause.

## Lesson 2: Separate symptoms from causes

At 08:10 the service desk has a list of what users say: "I cannot open the share", "the intranet is slow", "my login takes five minutes". Every one of those sentences is true and none of them is the problem. They are what people noticed. This lesson teaches you to keep what people observe apart from why it happens, to read an error message as evidence, and to use a few simple search techniques so you reach the cause quickly instead of fixing whatever is closest to the complaint.

### Symptom, cause and the chain between them

A **symptom** is something someone observes. A **cause** is the reason it happens. "Logon is slow" is a symptom. "The client keeps trying a domain controller at a site that is no longer reachable and waits for a time-out before trying the next one" is a cause. The two are separated by a chain, and the chain is usually longer than it looks.

Take the share. A user types `\\files01\projects` and sees "Windows cannot access \\files01\projects. Check the spelling of the name." It looks like a file server problem. But the file server may be running perfectly. Suppose the DNS record for `files01` still points to the address of the old server that was retired in the spring. The client sends its request to an address where nothing answers, and the error appears at the top. The real fault sits at the bottom, in one DNS record. If you spend an hour on the file server, you will find nothing wrong, because there is nothing wrong with it.

This is why restarting a service is such a weak habit. It sometimes clears a symptom for a while, and then you have a closed ticket and an unexplained fault. The cause is still there.

### Primary and cascading failures

When one service fails and others depend on it, they fail afterwards. The first failure is the **primary** failure. The ones that follow are **cascading failures**: failures spread by dependency. In the Monday outage, if the DNS zone stops answering, domain controllers cannot be found, so logins fail, so file shares and the intranet, which need an authenticated user, fail too. Three loud failures, one primary.

The practical rule is: do not fix cascading failures first. Restarting the intranet's application pool will not help while the web server cannot reach a domain controller to check the user. It is just work that gets undone when the primary failure returns, and it can hide the pattern that would have led you to the cause. Also do not assume the loudest alert marks the start. Monitoring often fires first on whatever is easiest to measure, which is frequently the last link in the chain.

### Reading the error text exactly

An error message is the best evidence you have, but only if you read it as written. Different wording points to different layers:

| Error text | What it usually points to |
| --- | --- |
| "The RPC server is unavailable" | The target could not be reached, or name resolution or a firewall blocked the connection |
| "A domain controller for the domain could not be contacted" | The client could not find or reach a domain controller; look at DNS and the network |
| "The target principal name is incorrect" | Kerberos could not match the name used to the account the service runs as; look at the name, DNS records and service principal names |
| "Access is denied" | The connection worked and the user was identified, but permissions refuse them |

The last row matters most. "Access is denied" means the lower layers worked, because a server cannot refuse someone it never heard from. So you can stop looking at DNS and the network and move up to permissions. Quote the message exactly in the ticket. Paraphrases like "network error" throw away the clue, and the next person who reads the ticket has to run the test again just to see what you saw. A screenshot or a copied line of text takes seconds and saves that repetition.

### Ways to shrink the search

You will often have several possible causes and not enough time to test them all. Three techniques help.

**Divide and conquer** means testing the middle of the path. If a client cannot open `\\files01\projects`, test whether it can reach `files01` by IP address. If that works, the network and the server are fine and the fault is in the name. If it fails, the fault is in the network or the server. One test removed half the possibilities.

**Comparison** uses a working case. If the share works for one user and fails for another, list every difference between them: the computer, the site, the group memberships, the time of the last logon. The cause is one of the differences. A working example is a gift because it shows you what "correct" looks like.

**Direction** is about order. You can work **from the bottom up**, checking the cable or link, then the IP address, DNS, authentication, the service and the application. Or you can work **from the failure down**, following the error toward its source. Either is fine. What matters is that you choose one and stay with it, rather than jumping between layers.

### Writing the finding as two lines

When you think you have found it, write it in two lines: one for the symptom and one for the cause. "Symptom: users cannot open the share. Cause: the DNS record for `files01` points at the retired server." If you cannot write the second line without the words "probably" or "seems", you have a theory, not a cause yet. Test it first. Proof can be as simple as changing nothing but the record and watching the share open. Writing the two lines also helps the next person: when a similar report arrives, the ticket history shows the cause that applied last time, which is a good first hypothesis to check.

### In practice

A user cannot open `\\files01\projects`. Work from the failure down, one question per command:

```powershell
Test-NetConnection files01 -Port 445
Resolve-DnsName files01
Resolve-DnsName files01 -Server 10.0.0.10
klist
```

The first command tests TCP port 445, which the file-sharing protocol (SMB) uses, and shows the address it resolved. The second asks the client's normal DNS server for `files01`. The third asks one specific DNS server, `10.0.0.10`, directly, so you can compare servers: if the two answers differ, one server holds stale data. `klist` lists the Kerberos tickets the user currently holds, which shows whether authentication worked at all.

- If the name returns an old address, the cause is a stale DNS record, not the file server.
- If the IP address works but the name does not, the problem is name resolution.
- If neither works, the problem is the network or the server.
- If the connection works but you get "Access is denied", move up to permissions and tickets.

### Common mistakes

- Treating the first error message as the answer without checking what is below it.
- Fixing a symptom, for example restarting a service, and calling the problem solved when the cause remains.
- Assuming the loudest alert is the first failure. It is often the last one.
- Ignoring a pattern in who is affected, such as one site or one group.

### Key ideas

- A symptom is what someone observes; a cause is why it happens, and a chain of dependencies sits between them.
- Fixing a cascading failure before the primary one achieves nothing.
- Read error text exactly: each message points at a different layer, and "Access is denied" tells you the lower layers worked.
- Divide and conquer, comparison with a working case, and a consistent direction shrink the search.
- Write the finding as symptom and cause, and test it before you call it a cause.

### Key terms

- **Symptom**: an observable sign that something is wrong.
- **Cause**: the reason the symptom occurs.
- **Cascading failure**: a failure that spreads because other services depend on the failed one.
- **Divide and conquer**: testing the middle of a path to halve the search area.
- **Kerberos ticket**: proof of identity that a domain controller issues and a user presents to services.

## Lesson 3: Root cause analysis

By 09:40 DNS is restored from backup and people can sign in again. The outage is over, but the work is not. Nobody yet knows why the zone was cleared, so nothing stops the same thing happening next month. **Root cause analysis**, or RCA, is the step that answers why the conditions allowed the failure. This lesson shows how to gather evidence, line it up against changes, test a theory and trace a chain of reasons until you reach something you can fix.

### Proximate cause and root cause

The **proximate cause** is the immediate trigger: "step 6 of the maintenance script replaced the zone file with an empty one". The **root cause** is the underlying reason it could happen: "the change was not reviewed, had no test, and nothing checked that the zone still loaded afterwards". Fixing only the proximate cause means the script is corrected and the next risky change produces the next outage. Fixing the root cause means the process changes.

Most incidents have more than one such reason. A risky change, a missing test, a monitoring gap and a slow escalation can all contribute. Each of these is a **contributing factor**, a condition that made the incident possible or made it worse. Record all of them. Hunting for a single culprit usually stops the analysis at the first plausible explanation, and that is rarely the whole story.

### Collecting evidence before forming a theory

Start from evidence, not from a favourite idea. Useful sources include the Windows **event logs**, which you read in **Event Viewer** or with PowerShell, the change records, monitoring graphs, configuration history and backups you can compare against the current state. Collect them first, then read them. If you begin with a theory, you will notice the lines that agree with it and skip the rest. Save copies of the logs as you go, because event logs are circular: they overwrite their oldest entries when they fill, and a busy server can lose the evidence of Monday morning by the end of the week.

Time is the thread that ties evidence together. Line up the first failure against every change on the same timeline. A change shortly before the first failure is a strong lead. It is still only a lead: coincidences happen, and a change that fits the clock may be innocent. You confirm a lead with a test, never because it fits.

### Testing a lead: reverse or show the mechanism

There are two ways to confirm a cause. The first is to **reverse** the change in a safe way and see whether service returns. Restoring the zone from backup and watching logins recover is strong evidence, because you changed one thing and the symptom disappeared. The second applies when reversal is unsafe or already done: **show the mechanism**. Explain step by step how the change produces exactly the failures observed. Here, an empty zone means clients cannot find domain controllers, so logins fail; file shares and the intranet need logins, so they fail; remote sites keep working because they use their own zone copies. Every observed symptom, including the lucky one, must fit. A theory that explains most but not all of the facts needs more work. Be ready to say what would change your mind: if the zone had been intact on the domain controllers, the zone theory would be dead and you would look at the network or the clock instead.

### The five whys

The **five whys** is a plain technique for moving from trigger to root cause: ask why, then ask why of the answer, and repeat until you reach something a person can change. For this outage:

1. Why did logins fail? Because clients could not find a domain controller.
2. Why? Because the DNS zone was empty on both domain controllers.
3. Why? Because a maintenance step replaced the zone file.
4. Why was that allowed to complete? Because there was no check that the zone loaded afterwards.
5. Why was there no check? Because the change template has no verification section.

Five is a guide, not a rule. Stop when the answer is something you can act on, such as a missing step in the template. Do not stop at "human error". People make errors, so the useful question is why the system made this error easy to make and hard to notice.

### Writing the chain

Finish with a short chain that anyone can follow: a zone's records were cleared, so clients could not find domain controllers, so logins failed, so the file shares and the intranet failed too. Each "so" is a link you have evidence for. If a link rests on a guess, say so and mark it as unconfirmed. The chain is also the part of the analysis that other people read: managers use it to understand what happened, and the engineers who write the preventive actions use it to see where a safeguard would have broken the chain.

### In practice

Collect the evidence for the Monday outage after weekend maintenance:

```powershell
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-3); Level=1,2,3} |
    Select-Object TimeCreated, ProviderName, Id, Message -First 50
Get-WinEvent -LogName 'DNS Server' -MaxEvents 50
Get-DnsServerZone
```

The first command reads the System log for the last three days, keeping only events of level 1, 2 and 3 (Critical, Error and Warning), and shows the time, the source, the event ID and the message. The second reads the 50 most recent events from the `DNS Server` log. `Get-DnsServerZone` lists the zones the server currently hosts, so a missing zone is visible straight away.

- Compare the event times with the change window. If the DNS Server log shows the zone stopped loading at 02:14 and maintenance ran from 02:00 to 04:00, you have a lead.
- Test the lead by showing that the missing records explain the failed logins, the failed shares and the broken intranet.
- Write the chain and mark any link you could not confirm.

### Common mistakes

- Stopping at the first plausible explanation.
- Blaming a person instead of a process.
- Declaring a cause that you did not test and cannot explain.
- Skipping the analysis because service is back.

### Key ideas

- The proximate cause is the trigger; the root cause is the reason the trigger was possible.
- Incidents usually have several contributing factors, and all of them belong in the analysis.
- Collect evidence first and line it up by time; a change before the failure is a lead, not proof.
- Confirm a cause by reversing the change safely or by showing how it produces every symptom.
- The five whys ends at a fixable gap in a process or design, never at "human error".

### Key terms

- **Root cause**: the underlying reason an incident happened.
- **Proximate cause**: the immediate trigger of the failure.
- **Five whys**: asking "why" repeatedly to reach a fixable cause.
- **Contributing factor**: a condition that made the incident possible or worse.
- **Event log**: the record Windows keeps of notable events, read in Event Viewer or with `Get-WinEvent`.

## Lesson 4: Escalation

At 07:50 you suspect DNS, but you are not a DNS administrator and you do not have rights on the zone. Nobody knows every system, and a skilled troubleshooter knows when to hand over. **Escalation** brings in the right person at the right moment with the right information. Done well it shortens an outage by hours. Done badly, it hands someone a mystery at 03:00 and wastes the time you were trying to save. This lesson covers the two kinds of escalation, when to escalate, what to include, and how to keep communicating afterwards.

### Two kinds of escalation

**Functional escalation** passes the problem to a team with deeper skills in the area: networking, the database team, the DNS administrator or a vendor's support. The question it answers is "who can fix this?". **Hierarchical escalation** informs or involves management, because the incident needs a decision, an approval or a message to the business that you cannot make yourself. The question there is "who needs to know and decide?". A serious outage usually needs both, at the same time, and they are different messages for different readers.

### When to escalate

Escalate on clear triggers agreed in advance, not on a feeling of embarrassment or a hope that the next test will solve it. Typical triggers are a Critical priority, a service-level target about to be missed, no progress in a set time such as thirty minutes, or a problem outside your access or skill. Writing the triggers down removes the temptation to wait.

Two words are easy to confuse. **Severity** is the technical impact: how much is broken. **Priority** is how urgently it must be fixed, which depends on the business. A reporting server that is down on the last day of the quarter may have low severity (one system, no data loss) and high priority (finance needs it today). Escalation rules usually follow priority.

### What a good escalation contains

The person receiving your message has less context than you and is probably busy with something else. Give them everything they need in one message, in this order: what is broken, who and what is affected, when it started, what changed, what you found, what you have already tried, what you need from them, and how to reach you. "It is broken, please help" forces the receiver to ask all of those questions back, which costs minutes you do not have.

Be specific about times and wording. "Since 02:14 Monday" is useful; "since last night" is not. Include exact error messages and attach logs rather than describing them. Say what you have ruled out, so the receiver does not repeat your tests. A useful test of your note is to imagine it read aloud to someone who has just woken up: if they can act on it without a single question, it is complete.

### Making sure it landed

Send the escalation to a named team or an on-call person through the agreed channel, then confirm that they have received it. An **on-call** person is the one responsible for responding to urgent problems outside working hours. A message sent to a mailbox nobody reads is not an escalation. If you hear nothing within a few minutes, follow up by phone. Ask the receiver to repeat back what they understood you need, which catches misunderstandings while they are cheap to fix. If the first person is unavailable, your escalation guide should name who is next, so the problem does not wait on one person's phone.

### Staying involved

Escalating does not mean disappearing. You stay the owner of the ticket. You answer the specialist's questions, run tests they ask for, keep the timeline and update the ticket. For a Critical incident send updates on a fixed schedule, for example every 30 minutes, even when the update is "no change, still investigating". Silence makes managers and users assume the worst and call you.

Tell the business in plain language: what users cannot do, what workaround exists, and when the next update will come. They do not need event IDs. Avoid promising a fix time you cannot back up; "next update at 08:30" is a promise you can keep, while "fixed within the hour" often is not, and a missed promise costs more trust than an honest "unknown". When you work with a vendor, have your support contract number, the product version, the logs and a clear description ready before you call, because the first thing they will ask for is exactly that.

### In practice

This note escalates the Monday outage to the DNS administrator:

```text
Subject: INC-2083 CRITICAL - logins, file shares and intranet down since 02:14
Impact: all HQ users (about 400) cannot sign in; remote sites unaffected.
Started: 02:14 Monday, after the weekend DNS maintenance (CHG-2071).
Found: DNS zone corp.example.com not loaded on DC01 and DC02; zone-load errors in the DNS Server log.
Tried: restarted DNS service on DC01 (no change); confirmed network and AD replication are healthy.
Need: DNS administrator to review the zone and the maintenance steps. Backup of the zone is available from Friday.
Contact: Sam, extension 5521.
```

- The subject line carries the ticket, the priority and the impact, so it can be read from a phone's lock screen.
- "Tried" saves the receiver from repeating the restart, and "Need" says exactly what you are asking for.
- Send a separate, shorter message to management: 400 users cannot sign in, the cause is being worked on by the DNS team, next update at 08:30.

### Common mistakes

- Escalating too late because you hope to fix it yourself.
- Escalating too early with no information, so the next person must start from zero.
- Going silent after handing the problem on.
- Using vague words such as "it is broken" instead of specific symptoms and times.

### Key ideas

- Functional escalation finds the team that can fix the problem; hierarchical escalation informs the people who must decide or communicate.
- Escalate on triggers agreed in advance, based on priority, time without progress or missing access.
- A good escalation states what is broken, who is affected, when it started, what changed, what you tried, what you need and how to reach you.
- Confirm that the message was received, and keep ownership of the ticket after you escalate.
- Send updates on a schedule, in plain language for the business.

### Key terms

- **Escalation**: passing an issue to a more capable or senior person or team.
- **Functional escalation**: passing to a team with specialist skills.
- **Hierarchical escalation**: informing or involving management.
- **Severity**: the technical impact of a problem.
- **Priority**: how urgently a problem must be fixed.
- **On-call**: a person responsible for responding to urgent problems outside working hours.

## Lesson 5: Postmortems

The outage is resolved, the analysis is done, and everyone wants to move on. This is exactly when most of the value is lost. A **postmortem**, also called a post-incident review, is a written record of an incident that turns a bad day into lasting improvement. This lesson explains what makes one blameless, what it contains, how to measure the incident, and how to write actions that actually get done.

### What blameless means

A **blameless** postmortem studies what happened and what the system allowed, not who is at fault. This is sometimes misread as "nobody is accountable". It is not. It means people can describe honestly what they did and why it made sense at the time, so the real weaknesses come to the surface. If people fear blame, they leave out facts: the step they skipped, the alert they did not see, the shortcut that was normal practice. Those omitted facts are exactly what the review needs.

Take the Monday outage. Someone ran a maintenance script that replaced a zone file. Blaming that person fixes nothing, because the next person on the next change faces the same missing safety check. The blameless questions are: why was it possible to replace the zone without a test, and why did nothing warn us for five hours?

### What goes into the document

A postmortem usually has the same parts every time, so readers know where to look and writers do not forget one. A fixed layout also makes postmortems comparable: after a year you can read several in a row and notice that three of them mention the same missing alert. The usual parts are these:

- A **summary** in two or three sentences, readable by someone who was not there.
- The **impact**: who and what was affected, and for how long.
- A **timeline**: what happened, in order, with exact times.
- The **root cause and contributing factors**, from your analysis.
- **What went well**, so good practice is kept.
- **What went badly**, so weak points are visible.
- **Action items**, covered below.

Keep the language factual. "The zone file was replaced at step 6 and no check ran" describes the system. "Sam forgot to check" describes a person, and it teaches the reader nothing they can change.

### The timeline and the numbers

Write the timeline in one time zone, with exact times, and record the key moments: when the fault began, when it was detected, when it was escalated, when a workaround was applied and when service was verified. Use the log and ticket timestamps, not memory.

From the timeline you can measure the incident. **Time to detect** is how long passed between the start of the fault and someone noticing. **Time to respond** is how long between noticing and the right people working on it. **Time to restore** is how long service was unavailable. These numbers show where the process is slow. In the Monday outage the zone broke at 02:14 and the first report arrived at 07:30, so detection took more than five hours. That is the weakness: the organisation relied on users to find the failure.

### Writing action items that happen

An **action item** is a follow-up that reduces risk. To be useful it needs to be specific, to have an owner and to have a date. "Be more careful with DNS changes" is not an action, because nobody can tell whether it was done. "Add a post-change check that confirms the DNS zone loads (owner: network team, due 15 January)" is an action.

Sort the actions by what they do. Some **prevent** the problem from happening, such as a review step before the change. Some **detect** it sooner, such as an alert on zone-load failure. Some **reduce the impact**, such as a second DNS server that holds an independent copy. A good postmortem has at least one of each kind where it is possible, because no single barrier is perfect. Prevention can fail, so detection catches what slips through, and reducing impact limits the damage while detection does its job. Also be realistic about how many actions you write. Ten actions that nobody has time for are worse than three that get finished, so rank them and commit to the few that matter most.

### Follow-up

Share the postmortem with everyone who was involved and with the teams that run similar systems, and hold a short review meeting within a few days while memories are fresh. Then track the actions like any other work item, in the same ticket system and with the same visibility, so they compete fairly for time with other work. Review the open actions at a regular meeting until each one is done or someone with authority decides, in writing, not to do it. A postmortem whose actions are never tracked is just a story, and the same incident comes back with a different date on it.

### In practice

A short postmortem outline for the Monday outage:

```text
Incident: INC-2083 - Monday morning outage
Summary: A DNS zone failed to load after weekend maintenance, which stopped logins, file shares and the intranet.
Impact: about 400 users unable to sign in from the first report at 07:30 until 09:40 (2 hours 10 minutes); the zone had been broken since 02:14.
Timeline (UTC):
  02:14  Zone stops loading after change step 6.
  07:30  First user reports; service desk opens INC-2083.
  07:55  Escalated to DNS administrator.
  09:40  Zone restored from backup; DNS service restarted.
  10:40  All services verified.
Root cause: A zone file was replaced without a test that it loaded.
Contributing: no post-change verification, no monitoring of zone health, escalation delayed 25 minutes.
Actions: (1) post-change DNS checks, (2) alert on zone load failure, (3) update the escalation guide.
```

- Notice that the timeline ends with verification at 10:40, after the fix at 09:40. Record what you checked on each service, so the document shows the outage truly ended.
- The three actions map to the three kinds: (1) prevents, (2) detects, (3) reduces the delay in the response.
- Write the document the same day if you can; a postmortem written weeks later from memory loses the details that mattered.

### Common mistakes

- Naming and shaming an individual.
- Writing the postmortem weeks later from memory.
- Listing vague actions with no owner or date.
- Never reading the postmortem again, so the same incident repeats.

### Key ideas

- Blameless means studying the system, not excusing people; it keeps the facts coming.
- A postmortem has a summary, impact, timeline, causes, what went well and badly, and actions.
- Time to detect, respond and restore show where the process is slow.
- An action needs to be specific, owned and dated, and should prevent, detect or reduce impact.
- Share it, review it and track its actions, or it changes nothing.

### Key terms

- **Postmortem**: a written review of an incident and its lessons.
- **Blameless**: focused on systems and process rather than individual fault.
- **Action item**: a specific, assigned follow-up that reduces risk.
- **Time to detect**: how long the fault went unnoticed.
- **Time to restore**: how long service was unavailable.

## Lesson 6: Troubleshooting methodology drills

In an outage everything is loud: phones ring, messages arrive, someone asks for an estimate. People under that pressure fall back on habit, and an untrained habit is "try the fix that worked last time". A **methodology** is a fixed routine you follow regardless of pressure, and drills are how you make it automatic. This lesson sets out the routine, explains why each step is there, lists the usual suspects in a Windows environment, and shows how to practise.

### The routine

A reliable troubleshooting routine has seven steps: define the problem, gather information, form a hypothesis, test it, apply a fix, verify, and document. When a hypothesis fails, go back to the top with what you have learned.

**Define the problem** precisely: what should happen, what happens instead, for whom, and since when. "The network is slow" is not a definition. "Opening `\\files01\projects` takes 40 seconds for HQ users since Monday 02:14" is. A **hypothesis** is a testable explanation of the cause, for example "the DNS zone is not loaded". Testable means you can name a check that would prove it wrong. If no result could disprove it, it is a guess, and you should sharpen it.

The step people skip is **gather information**. They go from the complaint straight to the fix. Gathering takes a few minutes, uses the logs, the change record and the scope questions, and it prevents the hour you would lose on the wrong theory.

### Rank hypotheses and change one thing

You rarely have only one hypothesis, so rank them by two measures: how likely each is, and how cheap it is to test. Check the likely, cheap things first. Reading a service status takes seconds. Rebuilding a server takes hours. Start with the seconds.

When you apply a fix, make **one change at a time** and write it down. If you change three things and service returns, you do not know which one mattered, and you cannot undo the other two with confidence. If service gets worse, you cannot tell which change caused it. One change, one test, one note.

### The usual suspects

Experience in Windows environments gives you a short list of causes that account for a surprising share of incidents. Check them early:

| Suspect | Why it breaks things |
| --- | --- |
| DNS records | Clients cannot find servers, or find old ones |
| Time skew | Kerberos rejects requests when clocks differ by more than the tolerance, five minutes by default |
| Full disks | Services and databases stop writing and fail in odd ways |
| Expired certificates | Secure connections are refused, often on a specific date |
| Stopped services | A dependency is simply not running |
| Firewall rules | A port is blocked, so a connection times out |
| Replication problems | Domain controllers hold different data |
| Recent Group Policy or patch changes | A change reached many computers at once |

These are the ones to rule out in the first minutes, before you start on anything exotic. The list is a starting point and your own environment will add to it: if a certain backup job has twice filled a volume, that belongs on your list. Keeping the list short and checking it in the same order every time is what turns experience into a habit anyone on the team can follow.

Notice how many of the suspects are about things that change quietly. Certificates expire on a date nobody remembers, disks fill a little each day, and clocks drift. Those faults do not announce themselves with an alert when they start, so they are worth a look even when nothing seems to point at them.

### Verify from the user's side

A fix is finished when the user's task works, not when a service shows Running. A service can be running and still refuse requests. After a fix, repeat the exact action the user reported, from a computer like theirs: sign in, open the share, load the intranet. Only then close the ticket. This single habit prevents the embarrassing call ten minutes after you declared victory. Verify from a computer on the same network segment as the affected users, signed in as an ordinary user and not as an administrator, because administrators often have permissions and cached credentials that hide the very problem the users still have. Record what you checked, since the postmortem will need it.

### Practising with drills

Skill under pressure comes from repetition when there is no pressure. A **drill** is a practice fault in a lab. A colleague, or you with a script, breaks one thing: stops the DNS service, sets a clock ahead, lets a test certificate expire. You then diagnose it from the symptom alone, without knowing what was broken. Time yourself, then review what you checked first and what you could have checked sooner. Rehearse the escalation message too, because writing a clear one at 03:00 is much harder than writing it in daylight.

After each drill, write two lines: what the signs were, and what you would check first next time. Over a few weeks those notes become your own checklist, tuned to the systems you actually run.

### In practice

Use a short checklist for the first five minutes of any outage:

```powershell
Get-Date; w32tm /query /status
Invoke-Command -ComputerName dc01 -ScriptBlock { Get-Service -Name DNS, NTDS, Netlogon, KDC }
Get-PSDrive -PSProvider FileSystem | Select-Object Name, Free
dcdiag /q
repadmin /replsummary
```

The first line prints the local time and the status of the Windows Time service, including the source and the last sync. The second runs `Get-Service` on `dc01` through PowerShell remoting and checks that the DNS, Active Directory (`NTDS`), Netlogon and Kerberos Key Distribution Center (`KDC`) services are running there. (`Get-Service` has its own `-ComputerName` parameter in Windows PowerShell 5.1 but not in PowerShell 7, so `Invoke-Command` works in both.) The third lists free space on each drive. `dcdiag /q` runs the domain controller health tests and, with `/q`, prints only the failures, so no output means no failures. `repadmin /replsummary` summarises replication between domain controllers and shows failures and how long since the last success.

- Practise this checklist on a lab domain controller after deliberately breaking one item, and see which line shows it.
- Replay a past incident from its postmortem and see whether your routine would have found the cause faster.
- Check the clock early. A computer a few minutes out of step causes logon failures that look like anything but a clock problem.

### Common mistakes

- Jumping straight to a favourite fix before gathering facts.
- Changing many settings at once in a panic.
- Skipping the verification step and closing the ticket too early.
- Practising only when a real outage forces it.

### Key ideas

- Follow one routine: define, gather, hypothesise, test, fix, verify, document, and loop back when a hypothesis fails.
- A good hypothesis can be proved wrong by a specific check.
- Rank hypotheses by likelihood and cost to test, and change one thing at a time.
- Rule out the usual suspects early: DNS, time, disks, certificates, services, firewall, replication and recent changes.
- Verify from the user's side, and practise with lab drills so the routine holds under pressure.

### Key terms

- **Hypothesis**: a testable explanation of the cause.
- **Methodology**: a repeatable method for diagnosing problems.
- **Time skew**: a difference between clocks that can break Kerberos authentication.
- **Verification**: confirming from the user's side that a fix really worked.
- **Drill**: a planned practice fault used to build troubleshooting skill.
