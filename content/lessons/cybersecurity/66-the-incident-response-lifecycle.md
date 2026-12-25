# Module 66: The Incident Response Lifecycle

When something goes wrong at 2 a.m., a team with a plan acts in minutes and a team without one argues about who is in charge. **Incident response (IR)** is the planned way an organisation notices, handles and learns from security incidents. This module covers what counts as an incident, the lifecycle most teams follow, roles and contacts, severity levels, and how to write and test a plan. It teaches the defender's side only. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24).

## Lesson 1: What an incident is

At 09:10 on a Tuesday, Mira in the accounts team at Larkspur Accounting, a made-up firm of forty people, tells the IT manager that a customer has phoned to ask why Larkspur emailed new bank details. Mira never sent that email. This is the kind of moment where a team either has a shared idea of what counts as an incident, who decides, and what happens next, or loses an hour arguing. This lesson defines the words precisely, shows how to tell an incident from noise, and teaches the first decision every responder makes. By the end you should be able to classify what you see, say why, and start a record.

### Events, alerts and incidents

Computers produce **events** constantly. An event is any observable occurrence in a system or network: a person signs in, a firewall drops a packet, a file changes. Nearly all events are harmless. Security tools turn a small share of them into **alerts**, which are messages that something matched a rule and deserves a look. An alert is a question, not an answer. "Sign-in from an unusual country" might be an employee on holiday or a stolen password.

A **security incident** is an event, or a set of events, that actually or potentially harms the confidentiality, integrity or availability of information or systems, or that breaks security policy. NIST's guide to incident handling, SP 800-61, uses a similar test: its definition covers events that jeopardise the confidentiality, integrity or availability of information or a system, and a violation or imminent threat of violation of law or security policy. The measure is the CIA triad from module 1. Ask which of the three is at risk: could someone who should not see the data see it (confidentiality), could it have been changed (integrity), or can people no longer use it (availability)?

Notice the word "potentially". A laptop with customer files lost on a train is an incident even if nobody has opened it, because the harm is possible and the organisation must act as though it is. Other examples are ransomware on a file server, a phished account sending spam, an administrator account used from an unexpected country, and a storage bucket that is public by mistake.

### Triage: the first decision

**Triage** is the quick first decision on something that has come to your attention. It has three outcomes: a false alarm, to be closed with a note; an event worth watching, with a reason and a time to look again; or an incident to declare. Declaring an incident is a deliberate act. It starts the plan, starts the clock for any deadlines, begins the written record and tells other people to get involved. For that reason it should be easy to do and not need a senior person's permission at 2 a.m.

Return to Larkspur. Mira's report is not yet proof, but it is a customer receiving a message with bank details that Larkspur did not send. The IT manager checks the mailbox's sign-in log and sees a login from an address in the documentation range 203.0.113.0/24 at 08:42, from a country where Larkspur has no staff, followed by a new inbox rule that moves replies to a hidden folder. That is enough. Someone other than Mira has used her account, and customers have received fraud attempts. The manager declares an incident.

### Incident versus breach

A **breach** is a narrower word: an incident in which data was accessed or taken by someone who should not have it. Every breach is an incident but many incidents are not breaches. A malware infection caught before it touched any data is an incident only. The difference matters because laws attach duties and deadlines to breaches, especially when personal data is involved (module 79), and the wording you put in records and messages can have legal consequences. Describe what you know and mark what you do not yet know; do not label something a breach, or rule it out, until the facts support it.

### Why the first minutes matter

Most of the damage in an incident grows with time. An attacker with a mailbox can send more fraudulent emails every minute, and may be reading other messages. At the same time, a quick reaction that destroys evidence, such as wiping the laptop, loses information you need to know how the attacker got in and what they touched (module 69). So the first minutes have two jobs: stop the obvious harm, and keep a record of what you saw and did. The record does not need to be elaborate. A running log with a time for every entry, the name of who said or did each thing, and what was observed is the most useful document you will write.

### Making problems easy to report

Many incidents are first noticed by a user, not a tool. Mira's report was the first sign at Larkspur. Staff will report only if it is easy and safe: a shared mailbox, a phone number, a clear statement that nobody is punished for reporting a mistake. A person who clicked a bad link and says so within minutes is far more useful than one who hopes it will go away. Tell new staff on their first day how to report, and thank people publicly when a report turns out to be a false alarm, so the next person is not afraid of being wrong. Late reporting makes every incident worse.

### In practice

Write a one-paragraph definition of an incident into your plan so staff do not have to guess. A useful test is: "Did something happen, or might it have happened, that affects our data, systems or service, and needs a coordinated response?" Add a reporting route that works when email is down, such as a phone number.

Start the log in the first minute. A simple format is enough:

```text
09:10  Mira (Accounts) reports customer received email with new bank details she did not send
09:18  Sign-in log shows login to Mira's mailbox at 08:42 from 203.0.113.45 (not a Larkspur location)
09:21  New inbox rule found moving replies to "RSS Feeds" folder
09:25  Incident declared by IT manager; severity High; commander: IT manager
```

Each line says when, who or what, and what was seen. Keep opinions out of it and mark guesses as guesses.

### Common mistakes

- Declaring everything an incident, which buries the team, or declaring nothing until it is obvious and already serious.
- Treating a single alert as the whole story. One suspicious login may be the visible part of a wider compromise.
- Hiding an incident out of embarrassment. Late reporting makes every incident worse.

### Key ideas

- An event is any occurrence, an alert is a rule match, and an incident is an event or set of events that harms or threatens confidentiality, integrity or availability, or breaks policy.
- Triage ends in three outcomes: false alarm, watch, or declare an incident. Declaring starts the plan, the clock and the record.
- A breach is an incident in which data was accessed or taken by someone unauthorised; use the word carefully because laws attach deadlines to it.
- Keep a timed log from the first minute and make reporting easy.

### Key terms

- **Event**: any observable occurrence in a system or network.
- **Incident**: an event that harms, or threatens, security or breaks policy.
- **Triage**: the first quick decision about what an alert is and how urgent it is.
- **Breach**: an incident in which data is accessed or taken by someone not authorised.

## Lesson 2: The lifecycle: preparation, detection, containment, recovery

Once Larkspur has declared its incident, everyone wants to do something at once: reset the password, wipe the laptop, email every customer, call the bank. Without a shape for the work, the team does these in a random order and misses things. Almost every incident plan uses the same shape because the work really does go in this order, with loops back. This lesson names the phases, explains what each one is for, and shows how the Larkspur incident moves through them. You will also see how the newer NIST guidance describes the same activities.

### The classic four phases

NIST SP 800-61 Revision 2, published in 2012, described a lifecycle with four phases that many teams still use. They are **preparation**; **detection and analysis**; **containment, eradication and recovery**; and **post-incident activity**. The point of the model is that incident response is a cycle: what you learn at the end feeds the preparation for the next incident. Each phase has a different goal and a different feel. Preparation is calm and planned, detection is uncertain, containment is urgent and the review is reflective, so people often need different skills and different leaders at each stage.

### Preparation: everything before the alarm

**Preparation** is the work done before anything goes wrong, and it decides how the rest goes. It covers the written plan, named people and their contact details, logging and monitoring so that evidence exists (modules 30 and 34), backups that have been tested (module 65), tools such as a way to isolate a machine, and training. At Larkspur, the reason the manager could see the 08:42 sign-in so quickly is that someone had turned on mailbox audit logging months earlier. That was preparation paying off. Equally, preparation includes accepting what you cannot do: if nobody on the team can analyse a server's memory, the plan should say who to call, such as a contracted forensic firm, before the day arrives.

### Detection and analysis: knowing what you have

**Detection** is noticing that something is wrong, from an alert, a user report, a customer, or a third party. **Analysis** is confirming it and working out the scope: which accounts and machines are involved, how the attacker got in, what they have done and whether they are still there. Analysis is where you ask more questions than you answer at first. At Larkspur, the questions are: was only Mira's mailbox used, how was her password obtained, which messages did the attacker read or send, and did they sign in anywhere else? MITRE ATT&CK, a public catalogue of attacker behaviour, helps describe what you find in a common vocabulary.

### Containment, eradication and recovery: stopping, removing, restoring

**Containment** stops the damage from spreading while you work out the rest. At Larkspur that means disabling Mira's sessions, resetting her password and blocking the attacker's address. **Eradication** removes the cause, such as malware, unauthorised accounts, malicious inbox rules and the weakness that was used. **Recovery** returns systems to normal service and watches them closely for signs the attacker is back. These three are separate steps, even though they are often written as one phase, and doing them in the wrong order is a classic error: restoring a system before removing the cause means rebuilding it for the attacker. Module 67 covers all three in depth.

### Post-incident activity: learning

**Post-incident activity** is a review soon after the incident while memories are fresh. It asks what happened, what worked, what was slow and what to change, and it produces actions with owners and dates. At Larkspur the review might find that the mail filter did not flag the phishing message, that multi-factor authentication was not required for webmail, and that nobody knew the out-of-hours number. Each becomes a change to preparation. Without this step, the same weakness is simply waiting to be used again, and the team has paid the cost of an incident without getting anything back for it.

### How the lifecycle loops

Phases are not strict steps. You may be containing one machine while still analysing three others, and a new piece of evidence can send you back to analysis after you thought you had finished. Eradication may reveal a second compromise, which means going back to containment. Treat the phases as a map of what must be covered, not a timetable. The commander's job is to know which phase each part of the incident is in, so that nothing is forgotten while attention is on the most urgent task.

### The newer NIST description

NIST published Revision 3 of SP 800-61 in April 2025, replacing Revision 2. It describes incident response using the six functions of the NIST Cybersecurity Framework (CSF) 2.0 instead of four phases, and treats it as part of overall risk management. The activities you have just read about are all still there, and Lesson 6 shows how they map across. For now, keep the four-phase picture in your head, because it is still the one used in most plans, exercises and job interviews, and because it makes a good checklist when you are not sure what to do next.

### In practice

Draw the cycle on one page and put it in the plan. During a real incident, people look for "what do I do next?", and a clear diagram answers it:

```text
Preparation -> Detection & analysis -> Containment, eradication & recovery -> Post-incident activity
      ^                                                                              |
      +------------------------------ lessons feed back -----------------------------+
```

Work through a simple scenario in the plan as an example. A user reports a strange invoice email. Detection confirms that the link was clicked. Containment disables the account and isolates the laptop. Eradication removes the malicious software. Recovery restores the laptop from a clean image. The review finds that the email filter missed the message and adds a rule.

### Common mistakes

- Skipping preparation and trying to build the plan during the incident.
- Wiping a machine immediately, which destroys evidence you need (module 69).
- Skipping the review once things are calm, so the same weakness is hit twice.

### Key ideas

- The lifecycle has four phases: preparation, detection and analysis, containment, eradication and recovery, and post-incident activity.
- Preparation decides how well the rest goes: logging, backups, people, tools and a plan.
- Contain first, then remove the cause, then restore; recovering before eradication rebuilds the problem.
- The phases overlap and loop, and the review feeds back into preparation.

### Key terms

- **Preparation**: work done in advance to be ready to respond.
- **Detection and analysis**: finding, confirming and scoping an incident.
- **Containment**: limiting the spread and damage.
- **Eradication**: removing the cause of the incident.
- **Recovery**: restoring systems to normal service.
- **Lessons learned**: the post-incident review that improves the next response.

## Lesson 3: Roles, contacts and communication

Back at Larkspur, three people are now working on the account takeover. One is resetting passwords, one is reading logs, and the managing director is asking everyone for updates. Nobody has phoned the bank, nobody has told staff not to open the fake invoice, and two people have both told the same customer different things. Technical skill is only part of response. People need to know their job, the right people must be told at the right time, and what is said must be consistent. This lesson covers who does what in an incident, who must be on your contact list, and how to communicate when the tools you normally use may not be safe.

### The response team

A **computer security incident response team (CSIRT)**, or simply the incident response team, is the group that handles incidents. In a firm like Larkspur it is the IT manager plus a few part-time helpers drawn from other jobs. A larger organisation has a dedicated team or a security operations centre (SOC, module 42). Whatever the size, the team should include someone with authority over IT systems and someone who can speak for the business. The size matters less than clarity: when an incident is declared, everyone should know who is on the team and what their part is.

### The roles

The following roles appear in nearly every plan. One person can hold several of them in a small organisation, but each role should be named, and each should have a backup because people are on holiday and ill. Write the names into the plan with their phone numbers, not just job titles.

| Role | What they do |
| --- | --- |
| Incident commander | Makes decisions, sets priorities, keeps order and decides when to escalate |
| Analysts | Investigate: read logs, examine machines, work out scope and cause |
| IT or systems lead | Carries out containment and recovery: isolates machines, resets accounts, restores from backup |
| Communications lead | Speaks to staff, customers, partners and the press, using agreed wording |
| Legal and privacy adviser | Advises on duties to notify regulators and customers, and on evidence |
| HR | Involved when an employee is a suspect, a victim or needs support |

The incident commander is the most important role to settle in advance. In a crisis, groups drift into everyone investigating and no one deciding. The commander does not need to be the most technical person. They need to stay calm, ask for status, make a call and record it. They should usually not be the person typing the commands, because the person typing cannot also watch the whole situation. In a small team, agree who takes the role for which kind of incident, and make sure a second person can step in, since incidents can last for days and an exhausted commander makes poor decisions.

### The contact list

Prepare a list of people to reach, with more than one way to reach each. Include team members' out-of-hours numbers, the managing director, legal counsel, your insurer if you have cyber insurance (many policies require early notice), key suppliers such as your internet, cloud and email providers, your bank's fraud team where money is involved, and the law enforcement or national cyber agency that handles reports in your country. At Larkspur, the first phone call after containment is to the bank, because a fraudulent payment can sometimes be stopped if the bank is told fast.

### Communication rules

Decide before an incident who speaks to whom. A small number of people should talk to customers and the press, using agreed wording, and staff should be told not to discuss the incident on social media or with outsiders. Inconsistent messages cause confusion and, in some cases, legal trouble. Internally, leaders need a regular, predictable update. A simple pattern works well: what we know, what we do not know, what we are doing, what we need, and when the next update is. It keeps managers informed without pulling analysts away from the work.

### Out-of-band communication

If an attacker controls a mailbox or the chat system, they may be reading your response. At Larkspur the attacker is inside Mira's mailbox, which means any email about the incident sent to or from that account could be read. **Out-of-band communication** means using a channel separate from the systems that may be compromised: phone calls, a messaging app on personal devices agreed in advance, or a separate meeting line. Plan it ahead, including how people will find each other if the network is down.

### Keeping a record of decisions

Record who authorised each major action, such as shutting down a service or paying a ransom demand (module 73 discusses that decision). Later, regulators, insurers and your own review will ask who decided what and why. A note made at the time is far more reliable than memory. Keep the decision record with the incident log, with the time, who decided, the options considered and the reason. If a decision turns out to be wrong, the record shows what was known at the time, which is fair to the person who made it and useful to the review. Rank the decisions by reversibility too: shutting a server down can be undone, while deleting data cannot.

### In practice

Keep a printed or offline copy of the contact list. If the network is down, a list that lives on the network is no use. Check it every quarter and whenever someone joins or leaves. Practise the status update pattern in exercises so it becomes a habit. Make sure the commander has a deputy who can take over after a long shift: incidents can last days, and tired people make mistakes.

### Common mistakes

- A contact list that is out of date, or lists only one person per role.
- Everyone investigating and nobody communicating, or the reverse.
- Sharing details in a channel the attacker may be watching.

### Key ideas

- A CSIRT is the team that handles incidents, and its size matters less than clear roles and backups.
- Name an incident commander who decides and communicates, separate from those doing technical work.
- Prepare a contact list covering the team, leadership, legal, insurer, suppliers, banks and authorities.
- Use agreed spokespeople, a regular update pattern and an out-of-band channel in case normal tools are compromised.

### Key terms

- **CSIRT**: the team that handles security incidents.
- **Incident commander**: the person who leads the response and makes decisions.
- **Out-of-band communication**: a channel separate from the systems that may be compromised.
- **Escalation contact**: the person you notify when an incident passes a set point.

## Lesson 4: Severity levels and escalation

An alert about one employee clicking a link in a phishing email and an alert about ransomware spreading across the file servers should not wake the same people at the same hour. Equally, treating the ransomware like a minor ticket would be a disaster. Severity levels solve this by matching the size of the response to the size of the harm, so that small things are handled quickly by the right person and big things reach decision makers fast. This lesson explains how to rate an incident, how escalation works, which fixed deadlines you cannot choose, and how to avoid the common failures of a rating system.

### What a severity level is

A **severity level** is a rating, normally Low, Medium, High and Critical (or numbered 1 to 4), that sets how fast the team responds and who is told. NIST does not dictate the levels or their names. Each organisation defines them to suit its own business, which is why your plan has to say what each level means in your terms and not borrow someone else's. Write a short description and one or two examples for each level, so a new analyst can place an incident without asking.

### How to rate an incident

Two questions do most of the work. The first is **impact**: how much harm is there, or could there be, to data, service, people, money or reputation? An account takeover that can send fraudulent invoices has a financial impact. A server holding personal data has a privacy impact. A production system being down has an availability impact. The second is **scope**: how many systems, users or records are affected? One laptop is smaller than a whole network segment.

Add a third question about urgency: is the incident still spreading, or is it over? Ransomware that is encrypting files right now needs a faster response than the same ransomware found a week later on an isolated machine. Rating on several factors, written down, helps two different people give the same incident the same level.

At Larkspur, the first rating is High: one account is compromised, but it has already been used to send fraud to customers, and client financial data may have been read. Had the log shown only a failed login attempt, it would have been Low.

### Response targets

Each level gets a **response target**: how soon someone must acknowledge it, how soon work starts, and how often updates are sent. These are targets the organisation chooses, not standards from outside. They should be realistic for the staff you have: a target of fifteen minutes that nobody can meet teaches people to ignore targets. Match the speed to the harm, so a Low incident can wait for the next working day, while a Critical one is worked on straight away by whoever is available, with the rest of the team called in. The table is an example of a small organisation's levels:

| Level | Example | First response | Who is told |
| --- | --- | --- | --- |
| Low | One user clicks a phishing link; no sign of compromise | Next business day | IT lead |
| Medium | One workstation infected; contained | Within 4 hours | IT lead, security |
| High | Admin account compromised, or personal data exposed | Within 1 hour | Commander, legal, managing director |
| Critical | Ransomware spreading, or core service down | Immediately | Whole response team, board |

### Escalation

**Escalation** means raising an incident to more senior people or more teams as its severity grows. Write the triggers in the plan so that nobody has to judge in the moment whether to wake someone. Examples are: "any incident involving personal data goes to legal within one hour", "any incident that stops customer service for more than 30 minutes goes to the managing director", or "if containment has not worked after two hours, escalate to the next level". A trigger is better than a vague instruction to use judgement, because it works the same at 3 a.m. as at 3 p.m.

Escalation can also go sideways to other teams. Customer support must know if customers are receiving fraudulent email, and finance must know if a payment may be affected.

### Fixed legal clocks

Most response targets are your choice, but some deadlines are set by law. For example, the EU and UK GDPR require a controller to tell the regulator of a personal data breach without undue delay and, where feasible, within 72 hours of becoming aware of it, unless the breach is unlikely to result in a risk to people's rights and freedoms. The GDPR text also lists what the notice must contain, such as the nature of the breach, the likely consequences and the measures taken. The clock starts when you become aware, which is why a written log with times is valuable. Other laws and contracts have their own deadlines (module 79). Ask legal advisers instead of guessing, and put "does personal data seem to be involved?" in your rating checklist so the question is asked early.

### Re-rating as you learn

The first rating is a best guess from limited facts. Re-rate when the facts change. Many incidents start Low and rise as scope becomes clear. It is safer to rate up early and lower the level later than the reverse, because the cost of over-reacting for an hour is small compared with the cost of reacting late to a serious problem. Also remember to lower the level when the danger passes, so the team does not stay on alert for weeks.

### In practice

Keep the level table in the plan and in the incident log template. Include the level in every status update. Review the levels after each incident: if the rating was wrong, change the wording that caused the error. Have the commander confirm and record each re-rating with a time and a reason.

### Common mistakes

- Levels so vague that two people rate the same incident differently.
- Leaving out personal data and legal duties from the rating.
- Never lowering the level, so teams stay on alert long after the danger passes.

### Key ideas

- A severity level sets how fast and how widely an organisation responds, and each organisation defines its own.
- Rate by impact, scope and urgency, and write the rules down so ratings are consistent.
- Escalation triggers should be written rules, not judgement calls at 3 a.m.
- Some deadlines, such as the GDPR's 72-hour breach notice to regulators, are fixed by law. Re-rate as facts change.

### Key terms

- **Severity level**: the rating that sets the urgency and size of the response.
- **Impact**: the amount of harm an incident causes or could cause.
- **Scope**: how many systems, users or records are affected.
- **Escalation**: raising an incident to more senior people or teams.

## Lesson 5: Writing and testing the plan

Larkspur's account takeover went reasonably well, but only because the IT manager happened to remember the bank's fraud number. Next time the manager may be on leave. A plan that nobody has read or practised is only a document, and a plan that sits on a shared drive nobody can reach during an outage is worse. The last step of preparation is writing the plan so people can use it under stress and then proving, by practice, that they can. This lesson covers what goes in the plan, how playbooks fit alongside it, how to keep it alive, and how to test it without touching live systems.

### What the plan contains

An **incident response plan** is the written guide to how the organisation handles incidents. A usable plan has these parts:

1. Purpose and scope: what the plan covers and who it applies to.
2. The definition of an incident and how to report one (Lesson 1).
3. Roles, with names, backups and contact details (Lesson 3).
4. Severity levels and escalation triggers (Lesson 4).
5. The steps for each phase: detect and analyse, contain, eradicate, recover and review (Lesson 2).
6. Communication rules, including who may speak to customers and the press.
7. Where records and evidence are kept, and who may access them.

The plan should be short enough to use at 3 a.m. A twenty-page document that nobody has time to read during an incident does not help. If the plan is long because the organisation is complex, split it: a short core plan that everyone knows, plus appendices for contact lists, system diagrams and playbooks that the right people open when they need them. Put the one-page version first, and the detail behind it. Use plain headings and short numbered steps rather than long paragraphs, and avoid jargon that a new starter or a manager from another department would not know, because those are the people who will read it in a crisis.

### Playbooks: how, not just who

The plan says who does what and when. A **playbook** says how, step by step, for one type of incident that happens often. Common ones are phishing, a compromised account, ransomware (module 73), a lost or stolen device, and a public storage exposure. A good playbook has a trigger ("a user reports clicking a link and entering a password"), numbered steps with an owner for each, decisions at the points where the response can go two ways, and a note of when to escalate to the main plan. Larkspur's account-takeover playbook would include: confirm from the sign-in log, revoke sessions, reset the password, remove inbox rules, check sent mail, notify affected customers and call the bank.

### Ownership and review

Every plan needs an **owner**, someone accountable for keeping it current, approval from management, so that people with authority back it, and a **review date**. Update it after every incident, after major changes in staff or systems, and at least once a year. An out-of-date contact list or an instruction about a system that has been replaced does active harm: it tells people to do something that no longer works. Put review dates in the owner's calendar and note changes at the top of the document, with a version number, so everyone can tell the copy they hold is current.

### Testing: finding the gaps before an attacker does

You learn what is wrong with a plan by using it. A **tabletop exercise** is a talk-through of a made-up scenario around a table, with no systems touched (module 77 covers running them). A facilitator describes what is happening ("it is 9:10, an employee reports that files on the shared drive have strange names and a note on screen"), and each person says what they would do, who they would tell and what they would need. Gaps appear quickly: nobody knows who may approve shutting down the file server, the number for the cloud provider is out of date, two people think they are in charge. A good exercise is blame-free and a little uncomfortable. The aim is to discover problems on a calm afternoon, not to test whether people remember the plan by heart. Add surprises as the scenario proceeds, such as the email system becoming unavailable or a journalist calling, to see how the team copes when the plan does not fit exactly.

Technical drills test the tools instead. Restoring a system from backup in a test environment shows how long it takes and whether the backup works (module 65). Isolating a test machine shows whether your tooling can do it. Together, exercises test people and drills test technology. Start with a simple tabletop once or twice a year and add more as the team matures.

### Turning findings into fixes

An exercise that does not end in changes has been wasted. Record every gap, assign each an owner and a date, and track them until done. After a real incident the same applies, through the review in Lesson 2. NIST SP 800-61 treats the plan as part of preparation and the review as the way it improves. Fixes can be small: update a phone number, add a step to a playbook, turn on a log source, or schedule training for the people who hesitated. Report progress on the list to management, so the work is visible and gets time.

### In practice

Start with one page per phase and add detail from real use. Keep the language plain and avoid jargon that new staff will not know. Test on paper first. Store copies where they can be found when the network is down: printed in a folder at the office, and a copy outside the main systems. Make sure the team knows where those copies are before they need them.

### Common mistakes

- Writing a long document nobody reads, or copying a template without changing the names and numbers.
- Never testing, so the first real use is the first test.
- Forgetting to update the contact list when people leave.

### Key ideas

- A good plan states scope, definitions, roles and contacts, severity levels, phase steps, communication rules and where records live, in a form short enough to use under stress.
- Playbooks give step-by-step instructions for common incident types, while the plan sets roles and rules.
- Give the plan an owner, management approval and a review date, and update it after incidents and changes.
- Test with tabletop exercises and technical drills, and turn every gap into a tracked fix.

### Key terms

- **Incident response plan**: the written guide to how the organisation handles incidents.
- **Playbook**: a step-by-step procedure for one type of incident.
- **Tabletop exercise**: a discussion-based practice run of a scenario.
- **Review date**: the date the plan must next be checked and updated.

## Lesson 6: NIST SP 800-61 Rev. 3 and CSF 2.0

Many incident response plans, including ones you may inherit at a first job, are still written around the four phases of NIST SP 800-61 Revision 2. NIST published Revision 3 in April 2025, and it changes how the guidance is organised. If you only know the old version, the new document looks unfamiliar. If you only know the new one, older plans look dated. This lesson shows how the two fit together so you can read either, update a plan without starting again, and use the same vocabulary as people who work with the NIST Cybersecurity Framework.

### What changed and what did not

SP 800-61 Revision 2, from 2012, is the older guide. It describes the four phases from Lesson 2. Revision 3, titled *Incident Response Recommendations and Considerations for Cybersecurity Risk Management: A CSF 2.0 Community Profile*, replaces it. NIST says organisations should use whichever incident response life cycle model suits them best, but Revision 3 builds its own on the six functions of the NIST Cybersecurity Framework (CSF) 2.0. A **community profile** is a version of a framework tailored to one use, here incident response.

The activities themselves have not changed. You still prepare, detect, analyse, contain, remove the cause, restore service and learn. What is different is the framing: incident response is presented as part of overall cybersecurity risk management, connected to asset management, risk assessment, policy and supply chain work, instead of a separate activity that begins when an alert fires.

### The six CSF 2.0 functions

CSF 2.0 organises cybersecurity outcomes into six functions. NIST's wording for them is:

| Function | Meaning |
| --- | --- |
| Govern | The organisation's cybersecurity strategy, expectations and policy are established, communicated and monitored |
| Identify | The organisation's current cybersecurity risks are understood |
| Protect | Safeguards to manage those risks are used |
| Detect | Possible attacks and compromises are found and analysed |
| Respond | Actions regarding a detected incident are taken |
| Recover | Assets and operations affected by an incident are restored |

Govern was added in version 2.0. It sits across the other five because strategy, roles and policy shape everything else. Revision 3 explains that Govern, Identify and Protect do not form part of the incident response itself. They are the broader risk management that prepares for incidents, prevents some of them and reduces their impact. Incident response proper is Detect, Respond and Recover. This helps explain why a plan that only describes what to do after an alert is incomplete: if nobody governs it, nobody has an asset list, and nothing is protected or logged, the response phase starts with nothing to work with.

### Mapping the old phases to the new functions

NIST gives a table linking the old phases to the CSF functions, which is the key to reading both documents. Preparation maps to Govern, to Identify (all its categories) and to Protect. Detection and analysis maps to Detect, together with the Improvement category of Identify. Containment, eradication and recovery maps to Respond and Recover, again with Improvement. Post-incident activity maps to the Improvement category of Identify.

Put in Larkspur's terms: the policy that says who owns the plan, the asset list, the multi-factor authentication rule and the mailbox audit logging are Govern, Identify and Protect. Noticing Mira's odd sign-in is Detect. Disabling her sessions and removing the inbox rules is Respond. Restoring normal mail use is Recover. The review after the incident is Improvement.

### Improvement everywhere

The biggest conceptual change is that learning is no longer only a meeting at the end. Revision 3 shows improvement as continuous: lessons from every activity in every function are fed into the Improvement category (ID.IM) of the Identify function, analysed, prioritised and used to adjust all the functions. A new threat noticed during detection, a slow step found in a drill, or a near miss that never became an incident all count. The practical effect is that small events and exercises should lead to changes, not only large incidents.

### What this means for your plan

You do not need to rewrite a plan built on the four phases. Add the matching CSF function beside each section so readers using either vocabulary can follow. This also helps when you talk to auditors, insurers and customers, who increasingly ask about security in CSF terms and not in terms of phases. Check that Govern is covered: someone owns the plan, someone approves it, the relevant policies and legal duties are written down, and results are reported to management. Check that Identify and Protect support response: a current asset list, known critical systems, tested backups and the access controls that make containment possible. Add a standing improvement step with an owner and a date after each incident or exercise.

These documents are guidance, not law. Use them as a shared vocabulary and checklist, and adapt them to the size and obligations of your organisation. A forty-person firm like Larkspur will not run a large programme under each function, but it can still name an owner for each one, write a few sentences about what it does, and check the gaps once a year.

### In practice

Take an existing plan with the four Revision 2 phases and add a column showing the matching CSF 2.0 function for each section. When citing the guidance in the plan, name the document, revision and year, for example "NIST SP 800-61 Rev. 3 (2025)", so a reader knows which version applies. If your plan cites Revision 2, note that it has been replaced.

### Common mistakes

- Thinking Rev. 3 makes the lifecycle you learned in this module wrong. The activities still apply; only the organisation and mapping changed.
- Citing Revision 2 in a new plan without noting it has been replaced.
- Treating "lessons learned" as a meeting at the end of a big incident. Improvement should also come from small incidents, exercises and near misses.
- Ignoring Govern, so the plan has steps but no owner, approval or reporting line.
- Copying framework language into the plan without saying who does what.

### Key ideas

- Rev. 3 (April 2025) replaces Rev. 2 and builds incident response on the six CSF 2.0 functions: Govern, Identify, Protect, Detect, Respond and Recover.
- Govern, Identify and Protect are preparation that supports response. Detect, Respond and Recover are the response itself.
- The old phases map onto the new functions, and improvement runs through all of them through the Identify function's Improvement category.
- You can adopt the new vocabulary by mapping an existing plan, not by rewriting it.

### Key terms

- **NIST SP 800-61**: NIST's guide to computer security incident handling. Revision 3 was published in 2025.
- **CSF 2.0**: version 2.0 of the NIST Cybersecurity Framework, with six functions.
- **Govern**: the CSF 2.0 function for strategy, roles, policy and oversight.
- **Community profile**: a version of a framework tailored to one use, here incident response.
- **Improvement**: the continuing practice of changing plans, tools and training based on what incidents and exercises show.
