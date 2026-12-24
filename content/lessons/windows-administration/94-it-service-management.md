# Module 94: IT Service Management

IT service management (ITSM) is the discipline of running IT as a service people can rely on: every request and failure becomes a tracked ticket, work follows agreed rules, and the knowledge gained is kept for next time. Tools such as ServiceNow and Jira Service Management are built around it, but the habits matter more than the product. This module teaches you to sort tickets into the right type, set priority and SLAs, write notes others can use, escalate well, and turn solved problems into knowledge articles.
## Lesson 1: Incidents, requests and problems

Monday morning at the service desk of Fabrikam Ltd, a company of 250 staff, and the queue already holds forty messages. One says the Floor 2 printer is dead. One asks for a laptop for a new starter. One says the VPN dropped again. If the desk treats these as one pile of "things to fix", it will answer them in the wrong order, count them wrongly, and never discover that the VPN has dropped every afternoon for a week. IT service management, or **ITSM**, is the habit of running IT as a service people can rely on, and the first skill it teaches is sorting work into the right kind of ticket. By the end of this lesson you can tell an incident, a service request and a problem apart, and you know why each is handled and measured differently.

### Why the type of ticket matters

ITSM grew out of **ITIL**, a widely used set of practices for managing IT services, and nearly every ticketing tool, from ServiceNow to Jira Service Management, is built around its vocabulary. The point of the vocabulary is practical. Each kind of ticket has a different goal, a different clock and a different owner. If the desk mixes them, it ends up measuring how fast it installs software and how fast it fixes outages with the same number, and neither means much.

The type also decides what happens next. It chooses the queue the ticket enters, the response target that applies, and who is allowed to approve the work. A new-starter laptop does not need an emergency response, and a broken file server should not wait for a manager to approve it.

### Incidents: restore the service

An **incident** is an unplanned interruption to a service, or an unplanned drop in its quality. "Nobody in Finance can open the shared drive" is an incident. So is "email works but takes a minute to send". The word "unplanned" matters: something that used to work stopped working, or got worse, and nobody chose that.

The goal of incident handling is narrow and urgent: **restore the service as quickly as possible**. It is not to understand why it broke. If restarting a service brings the shared drive back, the incident is solved, even though you do not yet know why the service stopped. A **workaround** is any temporary way to get people working again, such as restarting the service, using the printer on Floor 3 or switching a user to a spare laptop. Workarounds are respectable. They are how incidents are closed in minutes instead of days.

### Service requests: deliver what is normally offered

A **service request** is a formal request for something the service desk normally provides: a new account, a software installation, access to a folder, a replacement mouse. Nothing is broken. The requester wants something added or changed, and the organisation has already decided it is a reasonable thing to ask for.

Because requests are predictable, they usually follow an approved workflow. A new-starter request at Fabrikam might need the manager's approval, then an account created, then a laptop prepared, then a hand-over on the first day. The desk's job is to run that workflow reliably and quickly, and requests are measured by fulfilment time, not by urgency. The key difference from an incident is that a request is a normal part of how the business works, so a busy week of requests is not a sign that something is wrong.

### Problems: find the cause

A **problem** is the underlying cause, or a potential cause, of one or more incidents. Incidents are symptoms, and a problem is the disease. If three users report VPN drops on three different afternoons, you have three incidents, and each can be closed with the workaround "reconnect". But the cause is still there, and it will produce a fourth incident tomorrow. So you open a **problem record**, attach the incidents to it, and investigate until you find the cause, for example a firewall session timeout that is shorter than users' idle periods. When the cause is fixed, the problem is closed, and the history explains why the incidents stopped.

A problem is opened when incidents repeat, when a major incident needs a proper investigation, or when the cause of an incident is unknown and worth finding. Not every incident needs one. A single printer jam does not.

This is why restoring service and finding the cause are separate jobs, often done by different people at different speeds. The incident closes while the problem stays open. If a team skips the problem step, it feels productive, because tickets close fast, but the same failure returns every week and the queue never gets shorter.

### Changes and misleading titles

Fixing a problem often means altering the environment, for example changing the firewall timeout. A **change** is a planned modification to the environment, and it goes through change management, which Module 96 covers. The rule to remember now is that you do not alter production to fix an incident without a change record, except in a defined emergency procedure, because an untracked change is the most common cause of the next incident.

One last skill: read the content, not the title. People are not trained in ITSM, so they label tickets badly. "Please fix my email" could be an incident (it stopped working) or a request (it needs a larger mailbox). "My email needs to be bigger" is a request. Reading the details is part of the job, and so is asking one clarifying question when the text does not tell you.

### In practice

You sort Fabrikam's Monday queue:

```text
INC  "Cannot print to Floor 2 printer, all staff affected"      -> incident
REQ  "New starter Maria Lopez needs laptop and AD account"      -> service request
INC  "VPN drops every afternoon for three users this week"      -> incident, link to a problem
PRB  "Root cause of afternoon VPN drops"                        -> problem record
```

The printer is an incident because something that worked has stopped, and everyone on a floor is affected. Maria's laptop is a request with a known workflow. The VPN reports are incidents, but the pattern earns a problem record, and you attach all three incidents to it. Pick the most specific category your tool offers. A report about "Email" tells management almost nothing, while a report about "Email > Mailbox full" shows exactly what to fix with a policy or a larger limit.

### Common mistakes

- Treating every ticket as an incident, which hides routine requests and inflates incident counts.
- Closing an incident with a workaround and never opening a problem, so the failure returns every week.
- Changing production to fix an incident without a change record.
- Choosing a vague category because it is quicker, which ruins reporting.

### Key ideas

- ITSM runs IT as a service. The ITIL vocabulary separates incidents, requests and problems because each has a different goal.
- An incident is an unplanned interruption or drop in quality, and the goal is fast restoration, even by workaround.
- A service request is a normal, predictable ask that follows an approved workflow.
- A problem is the underlying cause of incidents. Link incidents to it and close it only when the cause is fixed.
- Changes to the environment go through change management. Read the content of a ticket, not its title.

### Key terms

- **Incident**: an unplanned interruption or degradation of a service.
- **Service request**: a standard request for something the service desk normally provides.
- **Problem**: the underlying or potential cause of one or more incidents.
- **Workaround**: a temporary way to restore service without fixing the cause.
- **Change**: a planned modification to the environment.
- **ITIL**: a widely used set of IT service management practices.

## Lesson 2: Priority and SLAs

At 09:10 on the same Monday, Fabrikam's desk has a dozen open incidents. The finance team cannot open its shared drive, the managing director's laptop will not connect to Wi-Fi, and a developer cannot install a plug-in. Which comes first? "Whoever shouted loudest" is the natural answer and the wrong one, because it rewards noise and punishes patience. ITSM replaces it with two ideas: **priority**, which decides what gets attention first, and the **service level agreement**, or **SLA**, which puts a time limit on it. By the end of this lesson you can set priority from impact and urgency, read an SLA target, and work a queue in the right order.

### Impact and urgency

Priority is built from two separate questions. **Impact** asks how much of the business is affected: one user, a department, the whole company. **Urgency** asks how quickly the business needs it fixed. They often agree, but not always. The shared-drive outage affects 40 people, so its impact is high. A single executive who cannot work before an important meeting has low impact (one person) but may have high urgency (the meeting is in an hour).

Keeping the two apart stops arguments, because each has a factual answer you can write in the ticket. Ask the requester, "How many people are affected?" and "Is there a deadline?", and record the replies.

### The priority matrix

Most organisations combine impact and urgency in a **priority matrix**, which turns the two answers into one label. A common pattern uses P1 for critical, P2 for high, P3 for medium and P4 for low. The labels and the rules belong to each organisation, so you must learn your own. A matrix can look like this:

```text
Impact \ Urgency   High   Medium   Low
Company-wide       P1     P2       P3
Department         P2     P3       P3
Single user        P3     P4       P4
```

Find the Finance shared drive in it: department-wide impact, high urgency because month-end is close, so P2. The executive's laptop is a single user with high urgency, so P3. The matrix makes the decision consistent. Two different technicians should give the same ticket the same priority.

Priority can change. If a "low" issue proves to affect a whole site, raise it and write why. If a P1 turns out to affect one person, lower it. A note explaining the reason keeps the record honest.

### What an SLA says

A **service level agreement** is an agreement between the service provider and its customer about the level of service. In a service desk it usually gives, for each priority, a time to **respond** and a time to **resolve**. These are different. **Response** means a person has acknowledged the ticket and started work. **Resolution** means service is restored. A P1 might have 15 minutes to respond and 4 hours to resolve. Missing a target is a **breach**.

Two related agreements are easy to confuse with it. An **operational level agreement (OLA)** is an internal agreement between teams, for example the network team agreeing to look at escalated tickets within an hour so the desk can meet its SLA. An **underpinning contract** is the same kind of commitment from an outside supplier, such as a vendor's four-hour hardware replacement.

The clock is not always running. It normally counts only the agreed **support hours**, so a ticket logged at 17:55 for a 09:00 to 17:30 desk starts the next morning, except for 24-hour P1 cover. It can also be **paused** while the ticket waits for the customer, because you cannot resolve a problem if the user has not answered your question. Pausing is allowed only for the reasons the agreement lists. Using it to hide delay is a breach of trust, and auditors notice.

### Working a queue by the clock

With priority and SLAs in place, you do not work in arrival order. You work by what is closest to breaching. Handle P1 and P2 tickets first, because their targets are short and their impact is large. Then take P3 and P4 by their due times. Most ticket tools show time remaining and let you sort by it, and you should. A P4 logged three days ago may be nearer to breach than a P3 logged this morning.

When you see that a target will be missed, say so early. Write it in the ticket, tell the requester and tell your lead, and say what the new expected time is. A customer who hears "this will be late, and here is why" is much more forgiving than one who finds out when the deadline passes.

### In practice

Fabrikam's targets, shown only as an illustration of the form. Yours will differ:

```text
P1  respond 15 min   resolve 4 h    (24x7)
P2  respond 1 h      resolve 8 h
P3  respond 4 h      resolve 3 days
P4  respond 1 day    resolve 5 days
```

You start work at 09:10 with the shared-drive incident logged at 09:05 as P2. The resolve target is 8 hours, so the breach time is 17:05 if the desk hours run that long. Write that time in the ticket. You will use it again in the escalation lesson, because a ticket that is close to its breach time is one of the reasons to escalate. Then check the rest of the queue sorted by time remaining, and notice which P3 has only an hour left.

### Common mistakes

- Setting every ticket to high priority, which makes the field meaningless.
- Pausing the SLA clock for reasons the agreement does not allow.
- Confusing response and resolution times.
- Ignoring a ticket that is "only" low priority until it breaches.

### Key ideas

- Priority comes from impact (how much is affected) and urgency (how fast it is needed), not from who shouts loudest.
- A priority matrix makes the decision consistent. Learn your own organisation's version.
- An SLA sets response and resolution targets per priority. OLAs and underpinning contracts are the internal and supplier equivalents.
- The clock runs in support hours and may be paused only for allowed reasons.
- Work the queue by time remaining, and warn people early when a target will be missed.

### Key terms

- **Impact**: how much of the business is affected.
- **Urgency**: how quickly a fix is needed.
- **Priority**: the order in which tickets get attention, from impact and urgency.
- **SLA**: an agreed service target between provider and customer.
- **OLA**: an internal agreement between support teams.
- **Breach**: missing an SLA target.

## Lesson 3: Write good ticket notes

Three weeks after you fixed Fabrikam's Outlook problem, the same user comes back. You are on holiday, and a colleague opens the ticket. If it says "Fixed. User OK.", the colleague has learned nothing: not what was wrong, not what you did, not whether it will return. If it says what you found and did, they solve the second ticket in five minutes. A ticket is a record that other people read when you are not there: the next shift, the escalation team, an auditor, or you in six months. This lesson teaches you to write notes that make all of those readers faster, and shows the difference between notes for colleagues and updates for customers.

### Write for a reader with no context

The reader of your note was not at your desk. They do not know which user, which machine or what you already tried. So write each note so that a person with no background can follow it. Say what the problem is, who is affected, what you checked and what happened.

A short way to organise this is to answer four questions in order. What was reported? What did you find? What did you do? What is the situation now? Even a two-line update can answer them: "User reports Outlook prompts for a password. Found a stale stored credential. Removed it and restarted Outlook. Waiting for the user to confirm." Each part tells the next reader where you got to.

### Facts, not impressions

Write what you observed, with the evidence. "Network seems bad" is an impression, and it is not even clear what it means. "Ping to 10.20.1.5 failed from the user's PC and succeeded from my PC" is a fact that points to the user's machine or its connection. Facts let the next person continue your reasoning. Impressions make them start again.

For the same reason, copy exact **error messages**, event IDs, hostnames, IP addresses and times instead of paraphrasing them. A paraphrase cannot be searched. The exact text can be searched in the knowledge base, in the vendor documentation and in the event logs.

### Record what did not work

When you try something and it fails, write it down, and write down the result. "Restarted the Print Spooler service: no change" takes five seconds and saves the next technician from repeating it. Notes that list only the successful step make the work look like magic and leave the reader unable to judge whether the cause was ruled out or simply not tried. A negative result is useful information, and it also shows the customer that real work happened. It also protects you. If a manager asks three days later why the printer ticket took so long, the notes show that you ruled out the spooler, the driver and the cable before finding a faulty port on the switch. Without them, the delay looks like idleness. Write the result of each step in the same line as the step itself, so the order of events is easy to read.

### Internal notes and customer updates

Most ticket tools offer two kinds of entry. An **internal note** is visible only to staff, and it is where the technical detail goes: commands, logs, theories. A **customer update** is visible to the requester, and it should be in plain language that tells them where things stand and what happens next. "We have found that your laptop is low on disk space, which is slowing Outlook. We are clearing temporary files now and will confirm by 15:00" is a good one. It contains no jargon, it explains the cause in one sentence, and it makes a promise with a time.

Never put passwords or sensitive personal data in either kind of entry. Tickets are widely readable and kept for years. If you need to refer to a credential, name the vault entry or the secure channel where it was shared. Remember also that tickets can be read by the customer and by auditors, so stay professional: describe what happened without blame or jokes.

### Update as you go, and close well

Update the ticket when something changes, not only at the end. A line each time the status changes keeps the requester informed and means that if you are pulled away mid-fix, the next person can carry on. It also helps the requester, who can see at any moment that someone is working on the issue and does not need to phone to ask. A good habit is to write the update while the work is fresh, in the same few minutes you finish a step, because a note written at the end of the day from memory loses the details that make it useful. When you finish, write a **resolution note**. A good one has three parts: the cause, the action you took, and how you confirmed it worked. Ask the requester to confirm that the problem is gone before you close, and write that confirmation, with the time, in the note. The confirmation matters because "I think it works now" is the technician's view, while "I can open my files" is the user's. Many desks reopen tickets that were closed without a confirmation, and each reopened ticket restarts the SLA conversation. If the user cannot be reached, follow your desk's rule for closing after a number of unanswered reminders, and record each attempt.

### In practice

A weak resolution note and a strong one for the same Outlook ticket:

```text
Weak:   Fixed. User OK.

Strong: Cause: user's profile cached an old password after reset, so Outlook
        kept prompting. Action: removed the stored credential for the mail
        server in Credential Manager, restarted Outlook, signed in with the
        new password. Verified: mail synced and user confirmed 14:20.
```

Before you close any ticket, run through four questions. Is the cause stated? Is the fix described? Did the requester confirm it works? Is the category correct? If the same fix could help others, that is a reason to write a knowledge article, which the last lesson covers.

### Common mistakes

- Closing a ticket with a one-word note such as "done".
- Writing only what worked and leaving out what was ruled out.
- Pasting credentials or private data into the ticket.
- Writing customer updates full of jargon.

### Key ideas

- Tickets are read by people who were not there, so write for a reader with no context.
- Record facts and exact error text, hostnames and times, not impressions.
- Note steps that failed, with their results.
- Use internal notes for technical detail and customer updates for plain-language status, and never record secrets.
- Update as the status changes, and close with cause, action and verification.

### Key terms

- **Internal note**: a ticket entry visible only to staff.
- **Customer update**: a ticket entry the requester can see.
- **Resolution note**: the closing summary of cause, action and verification.
- **Audit trail**: the recorded history of what was done on a ticket.

## Lesson 4: Escalation

By 11:30 you have spent an hour on Fabrikam's shared-drive incident. The server answers a ping, you can sign in remotely, and the file service is running, yet 40 people in Finance still cannot open their files. The target time is 17:05 and you have no more steps in the runbook. You need help, and how you ask decides whether the help arrives in ten minutes or in two hours. **Escalation** means handing a ticket to someone with more skill, authority or time, in a way that loses nothing. This lesson shows when to escalate, which kind to use, and how to write the note that lets the next person start immediately.

### Two kinds of escalation

**Functional escalation** moves the ticket to a team with deeper skills. Support is usually organised in **tiers**: tier 1 is the first contact, which logs the ticket and handles common fixes; tier 2 has more technical depth, for example server or network administrators; tier 3 is specialists or the vendor. Sending the Finance incident from the desk to the server team is a functional escalation.

**Hierarchical escalation** raises the ticket to management. You do it when you need authority or resources you do not have, such as approval to take a system offline, or when an SLA is at risk and someone must decide how to protect it. The two can happen together, but they answer different needs: one needs expertise, the other needs a decision.

### When to escalate, and when not to

Escalate when you have run out of steps in the runbook, when the SLA is close to breaching, when the impact turns out to be bigger than first thought, or when a decision above your authority is needed. Escalating early is not a weakness. Many desks set a rule of thumb, such as escalating a P2 ticket if there is no progress after half of its resolve time, so that the decision does not rest on the technician's pride. A ticket that sits with a stuck technician for three hours has failed the customer more than one that moved after thirty minutes.

Do not escalate to avoid work. Receivers can tell when a ticket arrives without the basics done, and they will send it back, which wastes time and trust. Before you escalate, **do the basics** and write them down: reproduce the problem, check the obvious causes, and collect the logs and error text. That evidence is what makes an escalation useful.

### Writing the escalation note

A good escalation note lets the receiver start work without phoning you. Include a summary of the problem, the impact and priority, what you checked, what you found, the relevant logs, what you changed if anything, and the exact ask. The ask matters most. "Please look" makes the receiver guess what you want. "Bring the disk that holds E: online or advise" tells them the goal. A clear ask also lets the receiver tell you quickly if the request is not theirs, so the ticket does not bounce between teams. If you are unsure which team should own it, say so and ask the receiver to route it, so that you still know who is holding it.

State clearly if you changed anything during troubleshooting. If you restarted a service or altered a setting, the receiver must know, because your change may have altered the evidence or caused a new fault. If you changed nothing to avoid risk, say that too.

### Ownership and communication

Before you hand over, make ownership clear. If you transfer the ticket, say who owns it now. If you only want advice, say that you still own it. A ticket nobody believes they own is the one that breaches. Tell the requester that the ticket has moved, who has it and what happens next, and follow up if the new team has not responded within their target. If a vendor ticket is needed, put the vendor's reference number in your own ticket so the two stay linked.

### Major incidents

Some incidents are too big for ordinary queue handling. A **major incident**, usually a P1 that affects many users or a critical service, follows a defined process. A named incident manager coordinates the work, updates go out to the business on a regular schedule, and the technical staff often join a bridge call. Your part is to know the process exists, to recognise when a ticket qualifies, and to raise it through the correct route and not by quietly working harder. Typical signs are many users affected at once, several tickets reporting the same symptom within minutes, or a service the whole business depends on, such as email or sign-in. Once a major incident is declared, normal rules change: you follow the incident manager's instructions, you post facts to the agreed channel rather than guessing in chat, and you leave the final summary to the person responsible.

### In practice

Here is the note you send for the Finance incident at 11:30:

```text
To: Server team (tier 2)
Impact: 40 users in Finance cannot open \\fs01\finance since 09:10. P2.
Checked: fs01 is up; ping and RDP work; the Server service is running.
Found: a disk error is logged in the System log on fs01 at 09:08;
       Disk Management shows the disk that holds E: as Offline.
Tried: nothing changed on the server, to avoid risk.
Ask: bring the disk that holds E: online or advise; SLA resolve target is 17:10.
```

Read it as the server administrator would. They know the scope, the time it started, what is already ruled out, that the server is untouched, the suspected cause and the deadline. They can open Disk Management without asking you anything. Keep the on-call contact list and the rota documented, so you know whom to reach out of hours and how.

### Common mistakes

- Escalating with "please look" and no detail.
- Waiting until the SLA has already breached.
- Changing things while troubleshooting, then handing over without saying what changed.
- Losing track of who owns the ticket after a handover.

### Key ideas

- Functional escalation sends the ticket to deeper skills. Hierarchical escalation sends it to management for authority or resources.
- Escalate when the runbook is exhausted, the SLA is at risk, the impact grew or a decision is needed. Never escalate to avoid the basics.
- Do the basics first and write them down.
- A good note has impact, checks, findings, changes made and an exact ask.
- State who owns the ticket, tell the requester, and follow up. Major incidents have their own process.

### Key terms

- **Tier 1 / tier 2 / tier 3**: levels of support, from first contact to deep specialists.
- **Functional escalation**: handing to a team with more skill.
- **Hierarchical escalation**: raising to management.
- **Major incident**: a high-impact incident handled with a special process.
- **Handover**: transfer of ownership of a ticket.

## Lesson 5: Knowledge articles

Fabrikam's desk solves the same Outlook password prompt for the eighth time this quarter. Every time, a technician works it out again, explains it again and types the same steps. A **knowledge article** is a short document that captures a fix in a form others can find and follow, so the ninth user fixes it themselves or the ninth technician takes two minutes. Every solved ticket is a chance to solve the next one faster, but only if the answer is written down well. This lesson teaches you when an article is worth writing, what a good one contains and how it stays useful over time.

### When to write one

Not every ticket deserves an article. Write one when a problem recurs, when the fix is not obvious, or when you would otherwise explain the same thing again. A one-off typo in a user's name does not need an article. A fix that took you an hour to discover does, because the next person should not spend an hour too. Think about the cost on both sides. Writing a good article takes perhaps fifteen minutes. If it saves ten minutes on each of twenty later tickets, the desk has gained more than three hours, and the users have had faster fixes. That arithmetic is why mature desks treat article writing as part of closing a ticket and not as spare-time work. A useful rule of thumb is that if you search the knowledge base before starting a ticket and find nothing, and you then solve it, write what you found.

### What a good article contains

A good article answers the questions a reader has, in the order they arise. The **title** matches how people describe the problem, in their words, not internal jargon: "Outlook keeps asking for a password after a reset" will be found, while "Credential cache invalidation, Exchange client" will not. Then come the **symptoms**, so the reader can confirm they have the same problem; the **cause**, where it is known; the **steps to fix**; and how to **verify** that the fix worked. Add which versions it applies to, such as Windows 10 and 11 or the desktop Outlook client, because a fix for one version can be wrong for another.

Keep each article to **one problem**. If you find yourself writing "if instead you see...", you probably have two articles. Short, focused articles are found more easily and kept up to date more easily. They are also easier to follow under pressure: a technician with a user on the phone wants one list of numbered steps, not a page of background to read first.

### Write for the right reader

Decide who the article is for. An article for the service desk can assume admin tools and may mention event IDs and registry paths. An article for end users must avoid admin rights and jargon, and should describe clicks in the order the user sees them. If you cannot cover both, write two articles that link to each other. Add screenshots only where they genuinely help, such as a dialog that is hard to describe, because screenshots go out of date quickly when the interface changes.

### Make it findable

An article nobody finds is wasted. Add **tags or keywords**, and include the exact error text, since users and technicians search for what they see on screen. Many tools suggest articles while a ticket is being written, which makes a good title and good keywords even more valuable. When the same wording appears in the ticket form, the article title and the tags, the tool can match them automatically, and the user may never need to raise a ticket at all. Test your own articles by searching for them the way a frustrated user would, with a vague phrase such as "email password loop", and adjust the title or tags if they do not appear. Never put secrets in an article: no passwords, no keys and no private data. Articles are widely read and often visible to all staff.

### Keep the knowledge base alive

Articles need a lifecycle. A common one is: **draft**, **review by a second person** who tries the steps, **published**, **reviewed again** periodically, and **retired** when the software or process is gone. Review matters because an article describing retired software is worse than none; it sends people down a dead end with confidence. Give each article an owner and a review date.

Link articles to tickets. When you resolve a ticket with an article, attach it. When there was none and you wrote one, attach the new article. Over time the links show which articles actually help and which are never used, and the unused ones are candidates for rewriting or removal. The same links let the desk measure how often users solve their own problems from the knowledge base, which is the goal of **self-service**.

### In practice

This is the article that Fabrikam's desk writes after the eighth Outlook ticket:

```text
Title:    Outlook keeps asking for a password after a reset
Symptoms: Outlook shows repeated sign-in prompts after the user's
          password was changed.
Cause:    An old credential is stored in Windows Credential Manager.
Fix:
  1. Close Outlook.
  2. Open Credential Manager > Windows Credentials.
  3. Remove entries for the mail server.
  4. Start Outlook and sign in with the new password.
Verify:   Mail syncs without further prompts.
Applies:  Windows 10 and 11, Outlook desktop client.
Owner:    Service desk lead   Reviewed: 2026-12-01
```

Check it against the guidance. The title uses the user's words. The symptom lets the reader confirm a match. The cause is one sentence. The steps are numbered and tell the reader exactly where to click, and the last two lines say what it applies to and who keeps it current. After you publish it, a technician who meets the same problem links the article to the ticket, and in three months you can count how many tickets it prevented or shortened.

### Common mistakes

- Writing articles nobody can find because the title uses internal jargon.
- Combining several fixes in one long article.
- Never reviewing articles, so they describe retired software.
- Writing the article in the ticket only and not publishing it.

### Key ideas

- Write an article when a problem recurs, the fix is not obvious, or you would otherwise explain it again.
- A good article has a title in users' words, symptoms, cause, steps, verification and the versions it applies to.
- One problem per article, written for a defined reader.
- Make it findable with keywords and exact error text, and never include secrets.
- Give articles an owner and a lifecycle, and link them to tickets so you can see which ones help.

### Key terms

- **Knowledge article**: a documented problem and its tested solution.
- **Self-service**: letting users solve common issues themselves from the knowledge base.
- **Knowledge base**: the searchable collection of articles.
- **Article lifecycle**: draft, review, publish, review again, retire.
