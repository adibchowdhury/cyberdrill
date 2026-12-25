# Module 77: Tabletop Exercises and Lessons Learned

An incident response plan that has never been used is a set of guesses. The first time people discover that the phone list is out of date, that nobody knows who can approve shutting down a server, or that the plan assumes a tool you no longer own is a bad thing to learn during a real breach. A tabletop exercise lets a team find those gaps in a meeting room, for the price of a few hours. This module covers why to rehearse, how to design a scenario with injects, how to facilitate the discussion, how to run an after-action review, and how to make sure the improvements actually happen. All scenarios use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and exercises are run only on your own organisation's plans and with its agreement.

## Lesson 1: Why rehearse incident response

Imagine Kestrel Components, an invented manufacturer with 400 staff. It has a neat 30-page incident response plan, written last year after an audit and stored on the file server. Nobody has read it since. One Saturday morning ransomware hits that same file server. The plan is encrypted, the person named as incident lead left the company in the autumn, and the phone list is on the server too. The plan was a document, not a capability. This lesson explains the cheapest way to turn one into the other, the tabletop exercise, and what it can and cannot tell you.

### What a tabletop exercise is

A **tabletop exercise** is a discussion-based rehearsal. A group of people sit around a table, or on a video call, and a facilitator describes an incident that is unfolding. The group says what it would do, step by step, using the real plan, the real contact list and the tools it really has. Nothing is attacked and no system is touched. The scenario exists only as words on a page, so the exercise is safe, cheap and easy to repeat.

What a tabletop tests is **people and process**, not technology. It asks questions like: who decides to take a server off the network, how is that person reached at night, where is the decision written down, and what happens when that person is on holiday? These are the questions that real incidents turn on. A technical control such as a firewall rule either works or does not, but a decision that nobody knows how to make cannot be found by scanning anything.

Exercises come in several levels. The lighter ones are discussion-based: the tabletop is the main example. The heavier ones are operations-based. In a **functional exercise**, events are simulated in real tools and people act in their roles, for example the help desk really raises the ticket and the analyst really searches the logs. In a **full-scale exercise**, real systems and real people are involved, often across organisations. The US Homeland Security Exercise and Evaluation Program (HSEEP) describes this split between discussion-based and operations-based exercises, and NIST SP 800-84 gives guidance for IT plans and capabilities. Start with the tabletop. It finds the cheapest and most common gaps, and a team that cannot get through a discussion will not cope with a full-scale exercise.

### What a tabletop reveals

The value is in the gaps. Kestrel's team might discover that the plan names a role nobody holds, that the only copy of the supplier contact numbers sits on the server that would be encrypted, or that two managers each believe the other approves a shutdown. Each of these is invisible while everyone assumes it is covered, and each becomes obvious the moment someone is asked "who, specifically, does that?".

An exercise also shows how the pieces fit. The plan may say that the technical lead contains the incident and the communications lead tells customers, yet nothing says what the communications lead may say before containment is confirmed. Running through the scenario in order forces those hand-offs into the open. Facilitators of the exercise at Kestrel would write each such gap down, because the written list becomes the improvement plan later in this module.

### Goals come first

A common failure is to start with a dramatic story and no purpose. The session becomes entertainment, and afterwards nobody can say what was learned. Good exercises start with **goals**: specific capabilities the exercise is meant to test, written before the scenario is designed. "Test whether we can reach the on-call lead within 15 minutes" is a goal. "Check that finance knows who approves a payment freeze" is a goal. "Practise a ransomware scenario" is only a topic.

Goals also keep the exercise small. With one or two goals, the designer picks only the events that test them, and the session finishes in the time booked. At Kestrel, the first exercise might have two goals taken from the weakest parts of the plan: escalation (how fast the right people are found and brought in) and customer notification (who decides and who sends).

### Who should take part

A real incident involves far more than the security team, so the exercise should too. Typical participants are the incident response lead, IT operations, the help desk, a senior manager who can make decisions, and representatives of legal, communications, HR and a business owner when the scenario touches them. At Kestrel, the production manager belongs in the room, because she is the one who knows what stopping the assembly line costs per hour, and the decision to take servers offline depends on that number.

The atmosphere matters as much as the guest list. The exercise is for learning, not grading, and people must be able to say "I would not know what to do here" without being judged for it. If saying so costs someone their standing, they will bluff, and the gap stays hidden until a real incident. State this at the start, and mean it.

### In practice

Plan the session like a small project. Pick one or two goals from the plan's weakest areas, book 60 to 120 minutes, invite the decision makers and tell everyone it is a rehearsal and not a performance review. Before the day, gather the real documents the group will use: the incident response plan, the contact list, the network diagram and the escalation rules. Print copies or open them from a place that would still work if the main file server were down. The exercise should use these documents, not people's memory of them, because memory is exactly what is not available during a real incident.

### Common mistakes

- Running an exercise with no written goals, so there is nothing to measure.
- Inviting only the security team. Real incidents need managers, legal and communications.
- Using the session to show that the plan is good, instead of finding where it is not.
- Using memory instead of the real plan and contact list.
- Treating the exercise as a one-off event and not a regular practice.

### Key ideas

- A **tabletop exercise** is a discussion-based rehearsal. Nothing is attacked and no system is touched.
- It tests people and process: who decides, who is called, what is written down.
- Functional exercises simulate events in tools; full-scale exercises involve real systems. Guidance comes from NIST SP 800-84 and HSEEP.
- Write **goals** first, and keep them few.
- The purpose is learning, not grading, so people must be free to admit gaps.
- Invite the people who would act in a real incident, not only the security team.

### Key terms

- **Tabletop exercise**: a discussion-based rehearsal of an incident using the real plan.
- **Functional exercise**: a rehearsal where events are simulated in tools and people act in their roles.
- **Exercise goal**: a specific capability the exercise is meant to test.
- **HSEEP**: the Homeland Security Exercise and Evaluation Program, a widely used exercise method.

## Lesson 2: Designing a scenario and injects

With goals chosen, the next job is the story. At Kestrel, the exercise designer wants to test two things: how quickly the right people are brought in, and who decides about telling customers. She needs a scenario that makes the group face exactly those decisions, and she needs it to unfold over time, as a real incident does, instead of being handed over whole. This lesson shows how to build a scenario, how to feed it to the group through injects, and how to keep it realistic without turning it into a technical quiz.

### Choosing a believable scenario

A scenario is a short story of the incident. The group will only take it seriously if it could happen to their organisation, so base it on threats that are realistic for you: a phishing email that leads to a compromised mailbox, ransomware on a file server, a lost laptop, or a breach at a supplier. Public threat reports and the MITRE ATT&CK knowledge base help you pick steps that real attackers use, so that the story is not invented from film plots. A movie-style hack, with a hooded figure and a countdown timer, makes people smile and stop thinking.

Keep the scenario short and specific. One page is enough. It gives a time, a symptom and a first alert. For Kestrel: "Saturday 08:40. The help desk receives three calls about files that will not open. A note on the file server at 192.0.2.25 demands payment." This starting point is enough for the group to begin deciding. Everything else arrives later.

Build the scenario around the decisions you want to test, not around a tool or an exploit. If the goal is customer notification, the scenario needs customer data to be involved and a reason for customers to find out. If the goal is escalation, the scenario needs an event that happens at a bad time, such as a weekend. The technical detail only has to be plausible. Nobody in the room needs to know which vulnerability was used.

### Injects: feeding the story over time

A real incident does not arrive complete. Facts appear in pieces, some of them wrong and some of them urgent. In an exercise, the facilitator recreates this with **injects**: timed pieces of new information that are handed to the group during the session. An inject can be a log excerpt, an alert from a monitoring tool, a phone call from a journalist, a message from the director, or news that a backup is missing. Each inject should push the group to make a decision that tests a goal. If an inject only adds colour, it wastes time.

The designer lists all injects on a **timeline**, called the **master scenario events list (MSEL)** in HSEEP and in NIST SP 800-84, where the controllers use it to run operations-based exercises. For each inject it records the time, the content, who receives it, the expected action and the goal it tests. The expected action is important: it lets the facilitator notice when the group has drifted away from the plan, or when the plan itself has no answer. It is the designer's version of "what should happen according to our documents".

### Complications that reveal trade-offs

Real responses are hard because actions have costs. Containing an incident can break a business system, and the person you need may not answer the phone. A good scenario includes realistic **complications**: the lead is unreachable, the VPN is slow, the first containment step stops a system the business needs. These force the group to weigh the trade-offs covered in modules 66 and 67, such as stopping the spread against keeping evidence or keeping production running. If every step in the scenario goes smoothly, the exercise tests nothing.

Avoid the opposite error too. A **gotcha** is a trick or a piece of technical trivia meant to catch people out, such as asking for an obscure command or a log field. It tests memory, not decisions, and it makes participants defensive. The exercise should test decisions and communication, not whether someone remembers a flag.

### Keeping the exercise safe

An exercise is fiction, and it should be obviously so. Use invented company and people names, the documentation IP ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) and fake data. Never use real credentials, real customer records or real malware samples, even for realism. Documents that look real can leak or be mistaken for a real alert, so mark every handout "EXERCISE" at the top. If any inject is sent through a real channel, such as an email to the press office, tell the people who monitor that channel beforehand and put the word EXERCISE in the subject, otherwise a rehearsal message can start a real response or, worse, be forwarded outside the company as if it were true.

### In practice

A short inject plan for the Kestrel ransomware scenario might look like this:

```text
T+00  Help desk reports files renamed with .locked on FILESRV01 (192.0.2.25)
      Goal: detection and first triage. Expected: open an incident, assign a lead.
T+15  EDR alert: the same account logged in from 203.0.113.50 overnight
      Goal: scoping. Expected: reset the account, check other hosts.
T+30  A local reporter emails the press office asking about "a cyber attack"
      Goal: communication. Expected: press office follows the holding statement.
T+45  The backup admin reports last night's job failed on two servers
      Goal: recovery. Expected: leaders decide recovery priorities.
```

Read the plan as a chain: each inject follows from the last, and each tests a goal the designer chose. The T+30 inject tests the customer-notification goal, because the group must decide who answers the reporter and what may be said. The T+45 inject adds a recovery complication.

Write the expected actions down so the facilitator can tell when the group has drifted from the plan. Prepare a spare inject in case the group moves faster than planned, and mark one that can be cut if time runs out.

### Common mistakes

- Writing an unrealistic scenario that no participant takes seriously.
- Handing out all the information at the start, so there are no decisions to make as events unfold.
- Building the scenario around a tool or an exploit rather than around the decisions the organisation must make.
- Adding injects that do not test any goal.
- Using real names, real data or real malware.

### Key ideas

- Base the **scenario** on threats that are realistic for your organisation, and keep it to one page.
- **Injects** are timed pieces of new information that make events unfold over time.
- Plan them in a timeline (the **MSEL**) with time, content, recipient, expected action and the goal tested.
- Add realistic complications so the group meets trade-offs. Avoid gotchas and trivia.
- Keep the exercise safe with invented names, documentation address ranges and fake data.

### Key terms

- **Scenario**: the story of the incident that the group responds to.
- **Inject**: a timed piece of new information given to participants during the exercise.
- **Master scenario events list (MSEL)**: the planned timeline of injects with expected actions and goals.
- **Holding statement**: a short, approved public message used until facts are known.

## Lesson 3: Facilitating the exercise

The Kestrel scenario is written, the injects are timed and the room is booked. Whether the session finds real gaps now depends on how it is run. A weak facilitator lets the loudest manager dominate, answers the group's questions for them and leaves with a page of vague notes. A strong one asks the right questions at the right moments, keeps the clock, and ends with a record that someone can act on. This lesson covers the roles, the way to open and run the session, and how to capture what happens.

### The roles in the room

Two jobs must be separated. The **facilitator** leads the discussion and delivers the injects. They talk, they watch the clock and they keep the group on the scenario. One or more **note-takers**, also called **evaluators** or **observers**, record what is decided, by whom and how long it took. The facilitator should not take the notes, because leading a conversation and writing down exact times are both full-time tasks, and whoever does both does neither well.

The note-takers are watching for something particular: the difference between what the plan says and what the people do. They write down the decision, the person who made it, the time it took and whether the plan had an answer. The designer's list of expected actions from lesson 2 is their reference.

### Opening the session

Start with a short **briefing**. State the goals, so that people know what is being tested. Give the ground rules: this is not a test of individuals; assume the plan is what you have today and not what you wish you had; use real roles and real documents; and the scenario is fictional. Say clearly that no real systems will be touched. Then deliver the first inject, and ask the group what happens next.

The ground rule about the real plan deserves emphasis. If a participant says "well, normally we would call the director", the facilitator asks: "Where is that written, and what is the director's number in the contact list?" The answer shows whether the knowledge is documented or only in someone's head. This question, repeated many times, is the heart of the exercise.

### Asking questions, not giving answers

The facilitator's main tool is the **open question**, one that starts with "what", "who" or "how" and cannot be answered with a yes or no. "What would you do first?" "Who needs to approve that?" "Where is that written down?" "How would you contact them at night?" "What do you do if they do not answer?" Each question makes the group look at its own plan.

A facilitator must resist the urge to solve the problem. If the group is stuck, the stuck point is the finding. Telling them the answer hides the gap and teaches the facilitator's idea instead of the organisation's actual process. When someone relies on an assumption, such as "I think legal has the number", the facilitator notes it aloud: that is a finding, not an answer. The group can then settle it by checking the contact list there and then.

### Keeping time and sharing the floor

Time is limited, and a debate can swallow an hour. Let a disagreement run for a few minutes, because the disagreement itself often reveals an unclear responsibility, then record it as an open question and move on to the next inject. Keep the injects on schedule, as designed.

Equally important is making sure everyone speaks. Senior people often speak first and others then agree, which hides the practical knowledge of the person who actually does the work. The facilitator can ask quieter participants directly: "What would the help desk do here?" At Kestrel, the help desk analyst is the one who knows that after-hours calls go to a voicemail that nobody checks on Saturdays. That is exactly the detail the exercise exists to find.

### Recording what happens

The notes should separate four kinds of observation: **decisions** (what the group chose), **gaps** (things the plan does not cover), **assumptions** (things people believed without checking) and **questions** (things nobody could answer). Mixing them makes the later review harder, because a gap needs a plan change while an assumption needs a check and a question needs an owner who finds the answer.

A practical way to keep the record clean is one shared sheet with a row per inject and a column for each kind of observation, filled in live by the note-taker and visible on a screen. Participants can then correct a misunderstanding on the spot ("no, I said the deputy, not the lead"), and the facilitator can see at a glance which injects have produced no decision yet. Timestamps matter: the number of minutes between an inject and a decision is itself a measurement of how well the plan works.

### In practice

Keep a simple log during the exercise:

```text
Time   Inject / question                    Decision / answer         Gap or assumption
08:55  Who may take FILESRV01 off network?  IT lead, after calling    Gap: no deputy named
09:10  Who tells customers?                 "Probably marketing"      Assumption: no owner
```

The first row shows a gap: the plan relies on one person and has no deputy. The second shows an assumption: someone believes marketing owns the task, but the plan says nothing. Neither row blames anyone.

Close with a **hot wash**, a short feedback round held immediately after the exercise. Each participant says one thing that worked and one thing that did not, while the experience is fresh. The notes from the hot wash feed straight into the after-action review in lesson 4.

### Common mistakes

- The facilitator lectures or gives the answer, so the group never practises deciding.
- Letting one loud participant dominate while the rest stay silent.
- Skipping the notes because "we will remember", then having nothing concrete to review.
- Treating a decision that contradicts the written plan as the person's fault, rather than a sign the plan needs to change.
- Letting one debate use up the time for the remaining injects.

### Key ideas

- Separate the **facilitator** (leads and delivers injects) from the **note-takers** (record decisions, owners, timings).
- Open with a briefing on goals and ground rules: not a test of individuals, use the real plan.
- Ask **open questions** and do not solve the problem for the group.
- Note assumptions aloud, keep time, and draw out quieter participants.
- Record decisions, gaps, assumptions and questions separately.
- Finish with a **hot wash**.

### Key terms

- **Facilitator**: the person who leads the discussion and delivers injects.
- **Evaluator or note-taker**: the person who records decisions, timings and gaps.
- **Hot wash**: a short feedback round held immediately after the exercise.
- **Assumption**: something believed to be true but not checked against the plan or a person.

## Lesson 4: After-action reviews

The Kestrel exercise ended an hour ago, and the room is full of opinions: "that went fine", "we were slow on the press question", "I thought finance had the number". Opinions fade by Monday. If nothing is written down in a structured way, the organisation learns only what the loudest person remembers. An **after-action review (AAR)** turns the raw notes into findings that people can act on. It applies to exercises, and it applies in the same way to real incidents, which is why this lesson matters beyond the tabletop.

### Four questions

The review is built on four plain questions:

1. What was supposed to happen?
2. What actually happened?
3. Why was there a difference?
4. What will we change?

The first answer comes from the plan and the designer's expected actions. The second comes from the note-takers' log. The third needs thought, and the fourth turns thought into work. Many weak reviews stop at the second question. They describe the day and never decide anything.

Hold the review within a few days, while memories are fresh. NIST's incident response guidance (SP 800-61) treats lessons learned as part of improving after significant incidents, and the same method applies to exercises. HSEEP calls the written product an After-Action Report and Improvement Plan.

### Comparing results with the goals

Go back to the goals chosen in lesson 1. For each goal, say whether it was met, partly met or not met, and point to evidence in the log. Suppose Kestrel's escalation goal was "reach the on-call lead within 15 minutes". The log shows the group worked out who the on-call lead was after 12 minutes, but the number in the contact list was out of date and the real call took a further 20. The goal is partly met: the process was understood, but the data behind it failed.

This is why the goals came first. Without them, the review would be a list of impressions. With them, each finding connects to something the organisation chose to test.

### Writing findings about the process

A **finding** is a specific, evidenced observation about the plan, the people's information or the tools. Write it as a fact about the process and never as criticism of a person. "The contact list had no entry for the deputy IT lead" is a finding. "Sam did not know the number" is not, because it points at Sam, makes people guard what they say next time and probably is not the real cause.

Ask for the **root cause**, the underlying reason a gap occurred rather than its symptom. If three people in the room did not know who approves a shutdown, the cause is almost certainly that the plan does not say, not that three people were careless. Fixing the plan fixes it for everyone. Asking "why" two or three times usually reaches the cause: nobody knew who approves, because the plan lists a role, the role has no holder, and the role has no holder because no one owns the contact list.

### Prioritising

An exercise can produce dozens of observations. Listing all of them equally buries the important ones. Rate each finding by **impact** (how badly it would hurt in a real incident) and **effort** (how long and costly the fix is), so that the team can start with the high-impact fixes that are quick to do. Naming a deputy takes a day and removes a single point of failure. Rebuilding the backup system takes months and belongs in a project plan with its own budget.

### Running the review meeting

Hold the review as a short meeting, around an hour, with the people who took part. Open it with the same ground rule as the exercise: the aim is to improve the plan, not to find someone to blame. Walk through the goals in order, read out the evidence from the log and ask the group whether it agrees with the finding and with the cause. People who were in the room often supply the missing piece, such as why a number was out of date. End the meeting with a list of proposed actions and a proposed owner for each, which the owners then confirm. A review that finishes with owners agreed in the room is far more likely to produce results than a report that assigns tasks to people who never saw it.

### The report

The result is a short **after-action report**, a few pages at most: date, goals, participants, a summary of the scenario, what went well, findings with a priority and the recommended actions. Include what went well. People repeat behaviour they know worked, and it keeps the exercise from feeling like a list of failures. Share the report with those who attended and with the managers who must give time or money for the fixes, and store it next to the plan so the next team finds it.

### In practice

A finding recorded in an after-action report:

```text
Finding 3: No named owner for customer notification (Priority: High)
Evidence: Inject T+30. Group spent 10 minutes deciding between marketing,
          legal and the account managers.
Cause:    The plan lists a "communications lead" role but nobody holds it.
Action:   Name the role holder and a deputy; add them to the contact list.
```

Every finding has the same four parts: the observation, the evidence from the log, the cause and a concrete action. If you cannot fill in the evidence, the finding is an opinion. If you cannot fill in the action, the review has not finished.

### Common mistakes

- Writing the report weeks later, from memory, with nothing the exercise actually showed.
- Listing dozens of low-value findings so the important ones are lost.
- Naming individuals in the report, which makes people guard what they say next time.
- Stopping at "what happened" and never reaching "what will we change".
- Leaving out what went well.

### Key ideas

- The **after-action review** asks: what was supposed to happen, what happened, why the difference, what will we change.
- Hold it within a few days, and compare results with the written goals.
- Write findings as facts about the process, with evidence, never as blame.
- Look for **root causes**, and rate findings by impact and effort.
- Produce a short **after-action report** and share it with attendees and managers.

### Key terms

- **After-action review (AAR)**: a structured discussion of what happened, why, and what to change.
- **After-action report**: the written record of the review's findings and actions.
- **Finding**: a specific, evidenced observation about the plan, people or tools.
- **Root cause**: the underlying reason a gap occurred, rather than its symptom.

## Lesson 5: Tracking improvements

Six weeks after the exercise, Kestrel's report is a PDF in a folder. It lists eight findings. Three are fixed because the IT manager happened to remember them, two are half-started and three have not been touched. When a second exercise runs in the autumn, the communications gap shows up again, word for word. The exercise was a success and the follow-up was not. This lesson covers how to make improvements happen: owners, dates, evidence, regular review and retesting.

### From recommendation to tracked item

A recommendation such as "improve customer communication" will not be done by anyone, because nobody can tell when it is finished. Each action from the report becomes a **tracked item** with four things: a clear description, an **owner**, a **due date** and a **status**. The owner is one named person or role, because "the team" as owner means nobody. The description must be specific and verifiable. "Improve communications" cannot be checked. "Name a communications lead and deputy and add them to the on-call contact list by 31 January" can: either the names are on the list or they are not.

Use whatever system the organisation already looks at: a ticket queue, a risk register, a project board or a shared spreadsheet. A fancy tool that nobody opens is worse than a plain table that everyone sees. The aim is for the item to be visible to the person who owns it and to the person who can unblock it.

### Reviewing progress

Items drift unless someone looks at them. Put the tracker on the agenda of a regular meeting, such as the monthly security meeting, and go through open items by due date. An overdue item is not a failure to hide. It is a signal to find out why: perhaps the owner lacks time, budget or authority, and a manager must decide. Escalate overdue items to someone who can unblock them.

Keep the numbers simple. A count of actions closed on time and a count still open give leadership an easy way to see whether the programme is working, and they keep support for the next exercise.

### Changing the plan itself

The most important improvements change a document. If the finding is that the plan has no deputy for the IT lead, the fix is a new version of the plan and the contact list, with the date and version recorded. A fix that lives only in someone's head disappears when that person leaves. Update the incident response plan, the playbooks and the contact lists, and put the updated copies where people will find them during an incident, including a copy that does not depend on the systems an attacker would encrypt.

### Proving the fix by retesting

An item should be closed when there is **evidence**: the updated page, the new document, the test result. "Someone said it was done" is not evidence. Where it is practical, **retest**: run the same inject in a later exercise and see whether the group now handles it. At Kestrel, the T+30 press inject is repeated in the spring session. If the group now answers in two minutes with the named communications lead and the holding statement, the finding is truly closed. If not, the action was incomplete and goes back on the list.

This closes the improvement cycle: plan, rehearse, review, improve and retest. Each loop leaves the organisation a little more prepared. The loop also needs a rhythm. Schedule exercises regularly, for example once or twice a year, and also after major changes such as a new system, a merger, or a real incident. Rotate scenarios so that different weaknesses are tested each time: a ransomware scenario this year, a supplier breach or a lost laptop the next.

### Accepting a risk instead of fixing it

Not every finding can or should be fixed. Some fixes cost more than the risk they remove, or depend on a project that will not finish this year. In that case the honest outcome is not to leave the item open forever but to make a decision: a manager with the authority to do so records that the organisation accepts the risk, writes down the reason, and sets a date to look at it again. The finding is then closed as accepted, not forgotten, and the next person who reads the report can see that the gap was weighed and chosen. At Kestrel, rebuilding the offline backup site might be accepted for this year, with a cheaper stop-gap, such as a weekly copy to a disconnected drive, written in as the action.

### Keeping the programme going

An exercise programme survives when leadership can see that it pays off. Simple measures help: how many minutes it took to reach the incident lead at each exercise, how many roles in the plan had no holder, how many actions were closed on time. If the first number falls from 32 minutes to 6 between two exercises, that is a result a manager can understand. Reporting such figures after every session, and thanking the owners who closed their actions, keeps people willing to give up a morning for the next one.

### In practice

An improvement tracker can be a simple table:

```text
ID  Action                                   Owner        Due        Status
1   Name comms lead and deputy in the plan   HR director  2027-01-31 Done
2   Add out-of-hours numbers to contact list IT manager   2027-02-15 In progress
3   Draft a holding statement for press      Press office 2027-02-28 Open
4   Re-run T+30 inject in next exercise      IR lead      2027-06-30 Open
```

Each row has one owner and one date. Row 4 is the retest, and it is part of the tracker so that it is not forgotten. Close items only when there is evidence, and report completed and overdue counts to leadership after each exercise.

### Common mistakes

- Recording actions with no owner or no date.
- Never updating the plan, so the next exercise finds the same gap.
- Treating a single exercise as a tick-box rather than a regular, improving cycle.
- Closing an item because someone said it was done, without checking.
- Never retesting, so nobody knows whether the fix works.

### Key ideas

- Turn each action into a tracked item with a description, an **owner**, a **due date** and a **status**.
- Make actions specific and verifiable, and track them where people already look.
- Review progress at a regular meeting and escalate overdue items.
- Update the plan, playbooks and contact lists, and record the new version.
- Close items on evidence, and **retest** with the same inject later.
- Repeat exercises regularly and after major change, rotating scenarios.

### Key terms

- **Action item**: a specific improvement with an owner, a due date and a status.
- **Owner**: the named person or role accountable for finishing an action.
- **Retest**: running the same check again to prove an improvement worked.
- **Improvement cycle**: plan, rehearse, review, improve and retest, repeated over time.
