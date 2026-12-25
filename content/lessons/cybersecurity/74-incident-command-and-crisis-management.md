# Module 74: Incident Command and Crisis Management

A serious incident is rarely lost on technical skill alone. It is lost when nobody is in charge, ten people give orders at once, the lawyers hear about it from the news, or the customers get three different stories. **Incident command** is the discipline of running the response as an organised team, and **crisis management** covers the wider business around it: legal duties, regulators and communication. This module covers the incident commander's role, running the bridge, working with lawyers and insurers, notification deadlines and talking to stakeholders. It builds on the incident response lifecycle (module 66) and containment (module 67). Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Legal rules differ by country, state and sector, and change often: treat the dates here as examples to check with your legal counsel, not as legal advice.

## Lesson 1: The incident commander role and ICS-style structure

At 02:00 UTC on 10 March, the monitoring system at an invented freight company, Harbourline Logistics, raises an alert: files on the main file server FS01 are being renamed with a strange extension. Within ten minutes the on-call analyst has found a ransom note. Three more people have joined the chat. One starts rebooting servers, another is on the phone to a vendor, and a manager is asking who has told the customers. Nothing is technically unsolvable here, but the response is already going wrong because nobody owns it. This lesson explains the structure that prevents that, so that you can take or support a role in an organised response instead of adding to the noise.

### Why a crisis needs one person in charge

During an incident, many decisions compete: isolate the server or keep it running for evidence, tell the customers now or wait for facts, call the police or the insurer first. Each choice has a cost, and the people who are best placed to judge one of them are usually busy with another. If everyone decides for themselves, the actions collide. One analyst isolates a server while another restores it, and a manager promises a customer something the technical team cannot deliver.

Emergency services met this problem long before cyber security existed. Fire services in the United States built the **Incident Command System (ICS)**, a standard way of organising people in a crisis, and it is now used by many agencies worldwide. Security teams borrow it because it works at any size: the same few ideas run a small incident with three people and a company-wide emergency with thirty.

The central idea is the **incident commander (IC)**. The IC is the single person who owns the response. They set priorities, approve risky actions and make the call when people disagree. When someone says "we should shut down the whole network", the IC listens to the technical lead's advice and the business lead's concerns, and then decides. A decision made by one accountable person, even if it is imperfect, is better than a debate that nobody closes.

### Coordinating rather than doing

The most common error is making the incident commander the best technician in the room. It feels natural: the senior engineer knows the systems and wants to look at the logs. But the IC's job is to see the whole picture, and an IC who is deep in a packet capture cannot notice that nobody has told the legal team, that the night shift is exhausted, or that two people are working on the same task.

So the IC deliberately stays one step back. They ask questions, assign work and listen. Hands-on work goes to a **technical lead**, who directs the analysts and responders. At Harbourline, the on-call analyst starts as IC because they are the first person there, which is the correct and expected behaviour. Their first message is: "I am declaring an incident and acting as IC until relieved." That one sentence tells everyone who decides. When the security manager joins twenty minutes later, the analyst briefs them in two minutes and says: "You are now IC." The analyst then returns to technical work as the technical lead. The handover is spoken and logged, so there is never any doubt about who is in charge.

### The roles around the commander

Beyond the IC, a cyber incident normally needs a handful of other roles, each covering one kind of work:

| Role | What they do |
| --- | --- |
| Technical lead | Directs the analysts: investigation, containment, eradication, recovery |
| Communications lead | Writes and sends every internal and external message |
| Legal and privacy lead | Advises on legal duties, privilege, regulators and personal data |
| Business or operations lead | Explains what the outage costs the business and which services matter most |
| Liaison | Handles contact with regulators, the insurer, law enforcement and vendors |
| Scribe | Records events, actions and decisions with times |

These are roles, not job titles. On a bad night the IC at Harbourline may be a security manager rather than the chief information security officer, because the security manager is the trained one who is awake. What matters is that the plan names a person and a deputy for each role in advance, so that nobody needs to invent the structure at 02:00. The deputy matters because people are on holiday, ill or asleep.

The IC also needs authority before the incident starts. The incident response plan (module 66) should state in plain words that the IC may isolate systems, pull people off other work and speak for the response. Without that, the IC spends the first hour asking permission.

### Keeping the structure manageable

A good rule from ICS is **span of control**: how many people one supervisor can direct well. FEMA gives one supervisor to five subordinates as the optimal ratio, and calls it a guideline, because real incidents often need different ratios. Beyond what a leader can follow, attention thins out and people are left without direction. As an incident grows, the IC does not take on more direct reports. Instead they add a layer. The technical lead, for example, appoints a lead for the file servers and a lead for the user accounts, and those two report to the technical lead. The IC still talks to only a few people.

Long incidents add a second problem: fatigue. A responder who has been awake for eighteen hours makes mistakes, such as typing a command on the wrong server. A plan for long incidents includes **handovers**, which are short written briefings (what happened, what is under way, what is blocked, what is next), and a rule that people are rotated off shift and sent home to sleep. The IC is not exempt: after a day or so, a rested deputy should take over.

### In practice

Keep a one-page role card for each role with its duties, its first actions and contact numbers, and store the cards where they can be reached if email and the intranet are down, for example printed in a binder and in a password manager.

Here is how the first hour at Harbourline should run. The on-call analyst declares the incident and acts as IC, pages the security manager, and briefs them. The manager takes over as IC, names the analyst as technical lead, asks a colleague to be the scribe, and asks the head of customer service to act as communications lead until the real one is reached. By 02:30 each role has a name against it, and the IC has said aloud: "Technical lead, you decide how to contain. Everyone else, send me requests, not instructions to each other."

### Common mistakes

- Having no named IC, so nobody makes the hard decisions and everyone waits for someone else.
- Letting the most senior person present take over by default even when they have no incident training. Seniority is not the same as skill at running an incident.
- Making the IC the hands-on investigator, so the overview is lost.
- Naming roles by job title only, so that when the person is away, the role is empty.
- Skipping handovers on long incidents, so the new person repeats work or misses something.

### Key ideas

- The **Incident Command System (ICS)** is a standard way, from emergency services, of organising people in a crisis. Security teams borrow it because it scales from a small event to a company-wide emergency.
- The **incident commander (IC)** owns the response: sets priorities, approves actions and makes the call when people disagree. The IC coordinates and does not do the hands-on work.
- Common roles are technical lead, communications lead, legal and privacy lead, business or operations lead, liaison and scribe.
- Roles belong to functions, not job titles. Write down who holds each role and a named deputy.
- **Span of control**: about five people per supervisor is the ICS guideline, adjusted to the incident. Add a layer of leads as the team grows.
- Plan **handovers** and rotation for long incidents, because fatigue causes mistakes.
- The IC's authority must be written into the plan in advance.

### Key terms

- **Incident commander (IC)**: the person in charge of the whole response.
- **ICS**: the Incident Command System, a standard crisis structure.
- **Technical lead**: the person who directs the hands-on investigation and containment.
- **Span of control**: the number of people one leader can manage well.
- **Handover**: a briefing that passes a role to a new person.

## Lesson 2: Running the bridge: cadence, scribe and decision log

Once Harbourline has an incident commander and a set of roles, the next problem is how those people actually work together for hours. If everyone talks at once, the technical lead cannot concentrate and the IC cannot hear. If nobody talks, leaders do not know what is happening and the communications lead has nothing to say. The **bridge** is the shared place where the response is coordinated: a phone conference, a chat room or a meeting room. This lesson shows how to run it so that it saves time instead of consuming it.

### A rhythm instead of constant interruptions

A common mistake is treating the bridge as an open line where anyone can ask for an update at any moment. Every question pulls a worker away from the work. The better approach is a **cadence**: a fixed rhythm of short check-ins, for example every 30 minutes in a severe incident and every hour in a quieter one. Between check-ins, people work. At a check-in, they report.

The IC keeps each check-in to a few minutes and follows the same pattern every time, so that everyone knows what to prepare:

1. What is new since the last check-in.
2. What each lead is doing next.
3. What is blocked and who can unblock it.
4. What decisions the IC must make now.

At Harbourline, the 03:00 check-in might go: the technical lead reports that FS01 is isolated and no new files are being encrypted; the business lead reports that dispatchers cannot open route sheets; the legal lead reports that outside counsel is on the way; the IC decides that the backup server will not be touched until it has been checked. Each lead gets under a minute. The IC finishes by reading back each action and its owner, which catches misunderstandings while they are cheap to fix.

### The scribe and the decision log

If the response is not written down, it is lost. Memory is unreliable under stress, and a few days later nobody agrees whether the server was isolated before or after the ransom note appeared. The **scribe** is a person whose only job is to keep a timestamped record of events, actions and decisions. They do not investigate and they do not decide.

The most valuable part of the record is the **decision log**: each decision, who made it, when, the reason and the alternatives that were rejected. It serves three later purposes. It feeds the review after the incident (module 77), where the team learns what to improve. It helps the next shift understand why things are the way they are. And if a regulator, an insurer or a court asks what you knew and when you acted, the log answers with evidence rather than recollection. Here is an example of the format:

```text
2026-03-10 02:40Z  DECISION  IC (A. Rahman)  Isolate file server FS01 from the network.
                   Reason: encryption in progress. Rejected: power off (loses memory evidence).
2026-03-10 02:55Z  ACTION    Tech lead       FS01 isolated via EDR. No new encrypted files seen.
2026-03-10 03:00Z  OPEN      Comms lead      Draft holding statement for staff by 03:30.
```

Each line has a time, a type (DECISION, ACTION or OPEN for work not yet finished), an owner and the content. Times are written in UTC with a "Z" and the same clock for everyone, so that people in different time zones, and the person reading it a month later, interpret every entry the same way.

### One source of truth

During an incident, information spreads into many places: a chat channel, a ticket, three email threads, someone's notebook. Soon two people hold different versions of how many servers are affected. The remedy is a **single source of truth**: one shared document or ticket where the current status, the log and the open actions live, and a rule that if it is not there, it is not official. The scribe keeps it up to date, and anyone who wants the current picture reads it instead of interrupting people.

A **parking lot** helps in the same way. When someone raises an idea or question that is not urgent, such as "should we replace this firewall model next year?", the IC says "parking lot" and the scribe notes it for later. That keeps the bridge focused on the critical path and still gives the idea somewhere to go.

### When your own tools may be compromised

An attacker who has been in the network for weeks may be reading the email and the chat. If the response is coordinated on those systems, the attacker hears every plan and can adjust. So the plan names an **out-of-band** channel, one that does not rely on the possibly compromised systems: a phone bridge, a separate collaboration tenant created for the purpose, or a messaging group on personal devices that is not linked to the company directory. The channel must be agreed and tested before the incident, because setting it up in the middle of one wastes the first hour. At Harbourline, the ransomware group may already hold domain administrator rights, so the IC moves the bridge to the pre-arranged phone line before discussing recovery details.

### Facts, assumptions and hypotheses

Under pressure, people state guesses as facts, and the guesses then spread. "The attacker came in through the VPN" may be the third rumour of the evening and have no evidence behind it. A simple discipline fixes this. When you speak or write, mark each statement as a **fact** (observed and evidence exists), an **assumption** (taken as true for planning, but unconfirmed) or a **hypothesis** (a candidate explanation to test). "FS01 has encrypted files" is a fact. "The attacker used the VPN" is a hypothesis until logs show it. The log records the label next to the statement. This matters later because notices to regulators and customers must only contain what is known (lesson 5), and the log tells you which statements qualify.

### In practice

At the start of each check-in, the scribe reads out the number of open actions and any that are overdue. If the bridge grows beyond the people with roles, set up a read-only status channel and have the communications lead post the summary there, so that executives stay informed without joining the call. When the IC needs a break, they name a deputy and say so in the log: "02:40Z IC handover to deputy P. Lopez".

### Common mistakes

- No scribe, so the log is reconstructed from memory days later and the details are wrong.
- Letting the bridge fill with spectators. Keep it to people with a role and give others a summary.
- Debating for an hour instead of deciding. The IC decides, records the dissent in the decision log and moves on.
- Using the compromised email or chat system to coordinate the response to its own compromise.
- Treating a guess as a fact in the log, so that it later appears in a notice as if it were confirmed.

### Key ideas

- A **cadence** of short, regular check-ins protects workers from constant interruption and keeps leaders informed.
- Each check-in follows a fixed pattern: what is new, what is next, what is blocked, which decisions are needed.
- The **scribe** keeps a timestamped log; the **decision log** records each decision, who made it, when, why and what was rejected.
- Write times in UTC.
- Use a **single source of truth** and a **parking lot** to keep the bridge focused.
- Plan an **out-of-band** channel in advance in case normal tools are compromised.
- Separate facts, assumptions and hypotheses.

### Key terms

- **Bridge**: the shared channel where the response is coordinated.
- **Cadence**: the planned rhythm of status check-ins.
- **Scribe**: the person who records events, actions and decisions.
- **Decision log**: a record of decisions, owners, times and reasons.
- **Out-of-band**: communication that does not use the possibly compromised systems.
- **Parking lot**: a list of non-urgent items set aside during the incident.

## Lesson 3: Legal privilege, insurers and outside counsel

By 04:00 the Harbourline team has isolated FS01 and learned that a share holding customer shipping records was encrypted. A new set of questions now arrives that have nothing to do with servers. Who should be told? Is this a legal "breach"? Will the insurance pay for the investigators? Can what the team writes in chat be read by someone suing the company next year? A cyber incident is also a legal event, and decisions made in the first hours can shape the legal position for years. This lesson explains the three parties that matter most in those first hours (lawyers, insurers and the authorities) and why they must be involved early. It is not legal advice, and the rules vary by country, so the aim is to know which questions to ask your own counsel.

### Why lawyers join in the first hours

A company that suffers a breach may face lawsuits from customers, claims from partners, and investigations by regulators. In each of these, the company's own investigation report is an obvious thing for the other side to ask for. A thorough forensic report says exactly what went wrong and which defences were missing, which is useful to the company for fixing things and useful to an opponent for suing it.

Many legal systems recognise **attorney-client privilege** (called legal professional privilege in some countries), a protection that can keep confidential communications made to obtain legal advice from being disclosed. Whether it applies to an investigation depends on the facts and the jurisdiction, and it is decided by lawyers and courts, not by the security team. In several US cases, courts ordered companies to hand over forensic reports, because the reports had been written for business purposes, such as restoring systems or satisfying auditors, and not mainly to help a lawyer advise the company. In response, many organisations have **outside counsel**, an external law firm, hire the forensic firm directly, direct its work and receive its reports. Whether that arrangement works in your case is a matter for your lawyers. The practical point for the response team is to involve counsel at the start, not after the report exists, and to follow their instructions on who may see what.

This means the legal and privacy lead is not a bystander. At Harbourline, they ask the questions that decide the next days: Is personal data involved? Which countries' laws apply? Do customer contracts require notice? Should counsel engage the forensic firm? The technical team's job is to answer with facts quickly.

### Cyber insurance and its conditions

Many organisations buy **cyber insurance**, which can pay for incident costs such as forensic investigators, legal fees, notification services and sometimes business interruption. A policy is a contract, and contracts have conditions. Typical ones are:

- You must tell the insurer promptly, often through a dedicated incident line with a deadline measured in hours or days.
- You may have to use the insurer's approved vendors for forensics, negotiation or notification, or ask for approval before using others.
- You may need the insurer's consent before you spend large sums or pay any ransom.

A claim can be reduced or refused if a condition is missed. The lesson is to read the policy before the incident and keep the notice contact, the policy number and the approved vendor list where the liaison can find them in seconds. Discovering at 04:00 that you should have called the insurer before hiring your own investigator is an expensive way to learn.

### Law enforcement and ransom payments

Reporting a cyber crime to law enforcement is often encouraged and, in some countries and sectors, required. Police and national agencies may hold information about the attacker group, may be able to help with decryption keys or recovery, and can only help if told. Counsel and the liaison decide when and how to make contact.

Whether to pay a ransom is a business and legal decision, never a purely technical one. It raises questions about whether payment is lawful, since paying a sanctioned person or group can breach sanctions law, whether the insurer will cover it, whether the data will actually be returned (there is no guarantee), and whether paying invites further attacks. For this reason the response team does not discuss payment in open chat or with outsiders, and the decision is made by executives with counsel and the insurer in the room. The technical team's contribution is to say how much can be restored without paying, from the backups described in module 65, because that changes the decision.

### Careful writing and legal holds

Anything written during an incident, such as chat messages, emails and tickets, can be demanded later by a court or regulator in a process called disclosure or discovery. Guesses, jokes and blame that seem harmless at 03:00 can look very different in a courtroom. So the rule is to write what is known, avoid speculating about fault, and avoid legal labels. In particular, do not call the event a "breach" in writing before counsel has decided whether it meets the legal definition, because the word can trigger duties. This is a matter of accuracy and discipline, not concealment: never delete, alter or hide records to make the story look better. Doing that is itself unlawful in many places and is far worse than the original problem.

Closely related is the **legal hold**, an instruction from counsel to staff to keep all data that may be relevant, such as logs, tickets, messages and device images, and to suspend normal deletion routines. At Harbourline, that means the log retention job that normally deletes firewall logs after 30 days is paused for the incident.

### In practice

Before an incident, the liaison prepares a one-page list of contacts and reference numbers: the outside counsel's 24-hour number, the insurer's incident line and policy number, the forensic firm on retainer, the public-relations firm, and law enforcement contacts. A **retainer** is a pre-agreed arrangement under which a firm commits to respond quickly, usually with terms already signed, so nobody negotiates a contract during the crisis.

During the incident, the legal lead keeps a list of questions for the technical team, such as "which systems held personal data" and "when did you first see data leave", and the scribe logs the answers with times. Mark documents as prepared at the request of counsel only when counsel tells you to, and store them where counsel directs.

### Common mistakes

- Finding out the insurance conditions during the crisis, after approved vendors were skipped.
- Emailing the full forensic report to many people, which can weaken any protection and spreads sensitive details.
- Assuming that a "privileged" label on a document makes it privileged. The label does not decide it.
- Writing speculation or blame into chat and tickets.
- Deleting logs or messages "to clean up" instead of preserving them.
- Discussing ransom payment in the open incident channel.

### Key ideas

- A cyber incident is also a legal event, so legal and privacy are involved early.
- **Privilege** may protect communications made to get legal advice, but whether it applies is for lawyers and courts. Many organisations have outside counsel direct the forensic work.
- **Insurance** policies have conditions: prompt notice, approved vendors, consent for payments. Know them before an incident.
- Law enforcement can help, and ransom payment is a legal and business decision with sanctions risks.
- Write facts, not guesses, and never destroy records. Preserve data under a **legal hold**.

### Key terms

- **Privilege**: legal protection that can keep certain communications confidential.
- **Outside counsel**: an external law firm advising on the incident.
- **Legal hold**: an instruction to keep records that may be relevant.
- **Retainer**: a pre-agreed arrangement with a firm for urgent help.
- **Cyber insurance**: a policy that can cover incident response and related costs, subject to conditions.

## Lesson 4: Regulatory and breach notification timelines

At 05:00 the Harbourline technical lead reports that the encrypted share contained shipping records with customer names, addresses and phone numbers, and that the attacker's tools also copied files out before encrypting them. This single fact starts a clock. Many laws require organisations to tell a regulator, and sometimes the people affected, within a fixed time, and the time can be as short as 24 hours. Missing a deadline can bring fines on top of the damage from the attack. This lesson explains what a breach notification is, when the clock starts, what typical deadlines look like and how the response team prepares so that it can meet them.

### What a notification duty is

**Breach notification** is a legal duty to tell authorities, the people affected or customers about certain incidents, usually those involving personal data, essential services or significant disruption. The aim is to let people protect themselves, for example by changing passwords or watching for fraud, and to let regulators see patterns across organisations.

Several things vary from law to law: which incidents are covered, how serious they must be, who must be told, and how many hours or days you have. A single incident can trigger several duties at once. Harbourline might have to notify a data protection authority because customer data was taken, its customers because contracts require it, and its insurer because the policy requires it, each with its own deadline.

### When the clock starts

The most important question is not how long you have, but when the time begins. Most laws start the clock at a **trigger**, usually "becoming aware" of the incident, and not when the investigation is complete. If a law says 72 hours from awareness and you wait until the investigation ends in two weeks, you have already missed it.

The legal wording differs. Under the GDPR the clock runs from when the controller becomes aware of a personal data breach, which is understood as having a reasonable degree of certainty that a security incident has compromised personal data. US rules for listed companies run from the point at which the company determines that the incident is material, but that determination must itself be made without unreasonable delay. The decision on when the trigger occurred belongs to legal counsel. The incident commander's job is to give counsel the facts quickly and to make sure the scribe logs the exact time of each key discovery, because that record may later show when the clock started. "Waiting to be sure" is not a defence if the evidence was already available.

### Examples of deadlines

The following are examples of well-known regimes. They change, and they depend on sector and country, so check current law with counsel. Read the table as a sample of how different the rules are, not as a list to memorise: some count hours, some count business days, some count calendar days, and some start the clock at different points. The same incident at Harbourline could fall under several rows at once, and the shortest deadline sets the pace for the whole response:

| Regime | Who it covers | Typical rule |
| --- | --- | --- |
| GDPR (EU) and UK GDPR | Organisations handling personal data of people in the EU or UK | Tell the supervisory authority without undue delay and, where feasible, within 72 hours of becoming aware, unless the breach is unlikely to risk people's rights. Tell affected individuals without undue delay when the risk is high. A processor tells its controller without undue delay. |
| NIS2 (EU) | Covered essential and important entities | Early warning within 24 hours of becoming aware of a significant incident, an incident notification within 72 hours, and a final report within one month of the incident notification. |
| DORA (EU) | Financial entities | Staged reports for major ICT incidents, beginning within hours. Check the current technical standards for exact times. |
| US SEC rules | Listed companies | Report a material cybersecurity incident on Form 8-K within four business days of determining it is material. |
| HIPAA (US) | Healthcare providers, plans and their partners | Notify affected individuals without unreasonable delay and no later than 60 days after discovery, plus reports to the regulator and, for large breaches, the media. |
| US state laws | Organisations holding residents' data | Vary widely in thresholds and deadlines. |
| CIRCIA (US) | Critical infrastructure | Federal incident reporting that depends on a final rule. Check whether it is in force. |

Contracts matter just as much as laws. A customer agreement may require notice within 24 to 72 hours of a security incident affecting that customer, and supplier agreements may work the other way. These are easy to forget while attention is on regulators.

### Writing a notice that survives scrutiny

Early in an incident you will not know the full picture, and the law expects that. A notice can usually be given in stages: an initial notice with what is known, then updates as the investigation proceeds. What matters is accuracy. State what you know, say what you do not know yet, and do not guess. A notice that says "no customer data was affected" and is corrected a week later to "ten thousand customers" damages trust and invites regulatory interest. The same rule from lesson 2 applies: the log separates facts from hypotheses, and notices draw on facts only.

Most regulators ask for similar content: what happened, when it was discovered, what kinds of data and how many people are involved, the likely consequences, what you have done and are doing, and a contact person. Preparing a template with those headings in advance means that during the incident you fill in blanks instead of designing a document.

### The notification matrix

The tool that ties this together is the **notification matrix**, prepared before any incident. Each row is a law or contract that could apply. The columns are the trigger, the deadline, who must be told, who sends the notice and where the template is. For Harbourline it might contain rows for the data protection authority, the main customers' contracts, the insurer and the regulator for transport operators. During an incident the legal lead goes down the rows and asks which ones are triggered.

### In practice

At 05:10 at Harbourline, the scribe writes: "2026-03-10 05:10Z: technical lead confirms customer contact data present in encrypted share and evidence of copying to external address 203.0.113.45." The legal lead notes that this is probably the moment of awareness for the personal data breach, and works out the 72-hour deadline from that time, and tells the IC that the insurer's notice must go out today. The communications lead starts the regulator template. None of this waits for the final report.

### Common mistakes

- Waiting for the complete investigation before telling legal that personal data may be involved.
- Quoting deadlines from memory. Rules change, and they differ by place and sector.
- Sending a notice that overstates certainty and then correcting it more than once.
- Forgetting contractual and insurer notices while concentrating on regulators.
- Not logging the time of key discoveries, so the start of the clock cannot be shown.

### Key ideas

- **Breach notification** is the legal duty to report certain incidents to authorities or affected people.
- The clock starts at a **trigger** such as becoming aware or determining materiality, not when the investigation ends. Counsel decides the trigger; the response team supplies facts and times.
- Examples: GDPR 72 hours, NIS2 24 and 72 hours, SEC four business days after a materiality decision, HIPAA 60 days. Always check current law.
- Contracts and insurers have deadlines too.
- Notices must be accurate. Send an initial notice and update it.
- Prepare a **notification matrix** and templates before an incident.

### Key terms

- **Breach notification**: the duty to report certain incidents to authorities or affected people.
- **Awareness trigger**: the legal point at which a notification clock starts.
- **Materiality**: whether an incident is significant enough to matter to investors, used in US securities rules.
- **Notification matrix**: a prepared table of who must be told what, and by when.
- **Supervisory authority**: the regulator for data protection under laws such as the GDPR.

## Lesson 5: Stakeholder and customer communication under pressure

By midday on 10 March, Harbourline's phones are ringing. Drivers cannot see their routes, a customer's procurement team wants to know if their data was stolen, a journalist has seen a post on a criminal forum, and the board wants a briefing. How the company communicates in these hours decides whether people trust it afterwards. People can accept bad news from an organisation that is open and consistent, and they struggle with silence, contradictions and spin. This lesson explains how to plan messages for each audience, what a good update contains, and what to avoid saying.

### Who needs to hear what

A **stakeholder** is any person or group affected by the incident or involved in the response. For a cyber incident the list is long: staff, executives and the board, customers, partners and suppliers, regulators, the insurer, law enforcement, the media and the public. Each group needs a different message at a different time. Staff need to know what to do and what not to say. Customers need to know what it means for them. The board needs impact and decisions. A regulator needs the facts required by law (lesson 4).

Because there are so many audiences, the first step in communication is to list them, in advance if possible, with the person who owns each relationship. At Harbourline the list is short enough to fit on one page: staff, drivers, ten major customers, the data protection authority, the insurer, the board and the press.

### One voice and one source

Conflicting statements are worse than short ones. If the sales director tells a customer that "no data was taken" while the legal lead tells the regulator that data was copied, the company looks either dishonest or disorganised, and both statements will be quoted back. So the response appoints one **communications lead**, and each audience hears from **one voice**: for example, the account manager for each major customer, the communications lead for staff and the press, and counsel or the liaison for regulators. Everyone else who is asked a question, in the lift or on social media, says "I will pass your question to the right person" and does so.

All approved statements come from a single source, usually the scribe's shared document. The communications lead drafts, the legal lead checks, the IC approves, and the scribe logs who approved what and when. This sounds slow, but with prepared templates it takes minutes, and it prevents the much larger delay of retracting a mistaken message.

### What a good update contains

Whatever the audience, a good update has four parts:

1. **What we know.** The facts, plainly stated.
2. **What we do not know yet.** Saying so honestly builds trust, and avoids the later impression that you hid something.
3. **What we are doing.** The steps taken to contain the incident and protect people.
4. **When you will hear from us next.** A specific time, which you then keep.

Each part has a job, and leaving one out causes a predictable problem: without the first, the update is empty; without the second, people assume you know more than you say; without the third, they assume nothing is being done. The fourth part is the one most often missed, and it is the most valuable. Silence, even when nothing has changed, makes people assume the worst. An update that says "no change since 12:00; next update at 15:00 UTC" costs nothing and holds the audience's patience. The next-update commitment must be met, even if all you say is that the investigation continues.

### Holding statements

You will not have the full facts for days, but you cannot stay silent for days. A **holding statement** is a short, true message prepared in advance and sent within the first hours. A typical one reads: "We have detected a security incident affecting some of our systems. We have taken steps to contain it and are investigating with external experts. We will update you by 17:00 UTC." It states only what is certain, admits that investigation continues and sets a time. The communications lead keeps holding statements for staff, customers and the public ready, with blanks for the date and time, so that nobody writes from scratch at 03:00.

### What not to say

Several kinds of statement cause the most damage later, and each one feels reasonable when you are tired and under pressure to reassure people. The pressure is real, but the cost of a wrong statement is paid for months, because it gets quoted in news stories, regulator letters and lawsuits.

- **Speculation.** Do not name an attacker, state the cause or promise "no data was taken" until you have evidence. If something turns out wrong, correct it openly and quickly.
- **Blame.** Do not blame a supplier, a former employee or "sophisticated state actors" before the facts are clear. It rarely helps, and it can create legal claims.
- **Promises you cannot keep.** "This can never happen again" will be quoted back at the next incident.
- **Anything about ransom payment or the attackers** before talking to law enforcement and counsel.

The safe habit is to ask of every sentence: "Do we have evidence for this today, and would we still be comfortable if it were printed next to what we find next week?" If the answer is no, replace the claim with what is known, for example "our investigation has not yet found evidence that customer data was accessed, and we will confirm when it is complete". Wording like that stays true whichever way the facts turn out.

### Staff and customers first

Staff should hear about the incident from the company, at the same time as or before outsiders. Otherwise they learn it from the news and then pass on rumours. Give staff a short script: what happened in simple terms, what they should do, what not to do and where to send questions from customers and the press. The example below is one the communications lead could send:

```text
Subject: Security incident - what you need to know

At 02:00 UTC on 10 March our security team detected unusual activity on some file servers.
We have isolated the affected systems and are working with external specialists.
What to do: do not use the shared drive until further notice; do not discuss the incident
outside the company; send customer or press questions to comms@example.com.
Next update: 12:00 UTC today.
```

Customers should be told what the incident means for them and what they can do, such as change a password, watch for phishing emails that use leaked details or contact a named point of contact. Give a contact point and staff it, because an unanswered phone line is itself a message.

### Briefing executives and the board

Executives and the board need a different shape: short and decision-oriented. A good executive briefing has the current status in one or two sentences, the business impact (which services are down, what it costs per hour), the decisions needed from them, and the time of the next briefing. They are not the technical audience, and they do not need command output or a list of indicators; they need to know what is at stake and what is asked of them. At Harbourline, the first board briefing might say that dispatch is running on paper, that the encrypted share held customer data, that outside counsel and the insurer are engaged, and that the board is asked to approve the decision process for any ransom question. Because the board also carries responsibility for how the company handles the incident, a short, honest briefing at every agreed interval keeps it informed without pulling it into technical detail. A page that the IC can read aloud in two minutes is better than a long document nobody reads under pressure.

### In practice

The communications lead keeps a **Q&A sheet**: the questions people are likely to ask, such as "was my data stolen" and "is it safe to use your service", with approved answers, updated at each check-in. When a journalist calls, whoever answers reads the approved line and takes a name and number. Record every external statement in the decision log with who approved it, so that later you can show exactly what was said and on what evidence.

### Common mistakes

- Going silent for a day because "there is nothing new". Say that there is no change and when you will update next.
- Different leaders giving different numbers, such as the count of affected customers.
- Blaming a vendor or an employee in public before the facts are clear.
- Promising that it "can never happen again".
- Telling outsiders before staff, who then learn it from the news.

### Key ideas

- Identify **stakeholders** and give each audience a message suited to them.
- Appoint one communications lead and use **one voice** per audience; all messages are approved and logged.
- A good update says what we know, what we do not know, what we are doing and when you will next hear from us. Keep the next-update commitment.
- Send a **holding statement** within hours, then update.
- Do not speculate, blame or make promises you cannot keep.
- Tell staff first or at the same time, and tell customers what to do.
- Keep executive briefings short and decision-focused.

### Key terms

- **Stakeholder**: any person or group affected by, or involved in, the incident.
- **Holding statement**: a short, true initial message sent before details are known.
- **Single voice**: one approved spokesperson per audience.
- **Next-update commitment**: a stated time for the next message, which you must meet.
- **Q&A sheet**: a list of likely questions with approved answers.
