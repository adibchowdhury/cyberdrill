# Module 62: Tabletop Exercises and Lessons Learned

An incident response plan that has never been used is a set of guesses. The first time people discover that the phone list is out of date, that nobody knows who can approve shutting down a server, or that the plan assumes a tool you no longer own is a bad thing to learn during a real breach. A tabletop exercise lets a team find those gaps in a meeting room, for the price of a few hours. This module covers why to rehearse, how to design a scenario with injects, how to facilitate the discussion, how to run an after-action review, and how to make sure the improvements actually happen. All scenarios use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and exercises are run only on your own organisation's plans and with its agreement.

## Lesson 1: Why rehearse incident response

A tabletop exercise is a discussion-based rehearsal: people talk through how they would respond to a described incident, using the real plan, contacts and tools.

### Key ideas
- A **tabletop exercise** is discussion-based. Nothing is attacked and no system is touched; the group reads a scenario and says what it would do. This makes it safe, cheap and easy to repeat.
- It tests the **people and process**, not the technology: who decides, who is called, what is written down, and what happens when someone is on holiday.
- Exercises come in levels. A tabletop is the lightest; a **functional exercise** simulates events in tools and roles; a **full-scale exercise** involves real systems and people. Guidance such as NIST SP 800-84 and the US HSEEP framework describes these types.
- Good exercises have **goals** written first, for example "test whether we can reach the on-call lead within 15 minutes" or "check that finance knows who approves a payment freeze". Without goals, the session becomes a story rather than a test.
- The purpose is learning, not grading. People must be able to say "I would not know what to do here" without blame, or the gaps stay hidden.
- Typical participants: the incident response lead, IT operations, the help desk, a senior manager who can make decisions, and representatives from legal, communications, HR and a business owner when the scenario touches them.

### In practice
- Pick one or two goals from the plan's weakest areas, such as escalation, evidence handling or customer notification.
- Book 60 to 120 minutes, invite the decision makers, and tell everyone it is a rehearsal and not a performance review.
- Gather the real documents beforehand: the incident response plan, contact list, network diagram and escalation rules. The exercise should use these, not memory.

### Common mistakes
- Running an exercise with no written goals, so there is nothing to measure.
- Inviting only the security team. Real incidents need managers, legal and communications.
- Using the session to show that the plan is good, instead of finding where it is not.

### Key terms
- **Tabletop exercise**: a discussion-based rehearsal of an incident using the real plan.
- **Functional exercise**: a rehearsal where events are simulated in tools and people act in their roles.
- **Exercise goal**: a specific capability the exercise is meant to test.
- **HSEEP**: the Homeland Security Exercise and Evaluation Program, a widely used exercise method.

## Lesson 2: Designing a scenario and injects

A scenario is a realistic story. **Injects** are the new pieces of information fed to the group over time, so the situation develops the way a real incident does.

### Key ideas
- Base the scenario on **realistic threats to your organisation**: a phishing email that leads to a compromised mailbox, ransomware on a file server, a lost laptop, or a supplier breach. Public threat reports and MITRE ATT&CK help you choose believable steps.
- Keep it **short and specific**: one page with a time, a symptom and a first alert. For example, "08:40: the help desk receives three calls about files that will not open. A server at 192.0.2.25 shows a note demanding payment."
- An **inject** is a timed message that adds a fact or a problem: a log excerpt, a call from a journalist, a message from the director, an alert from a monitoring tool, or news that a backup is missing. Each inject should push the group to make a decision that tests a goal.
- Plan injects on a **timeline** (the "master scenario events list"): the time, the inject, who receives it, the expected action, and which goal it tests.
- Include **realistic complications**: the lead is unreachable, the VPN is slow, the first containment step breaks a business system. Complications reveal the trade-offs from modules 55 and 56.
- Avoid **gotchas** and technical trivia. The exercise should test decisions and communication, not whether someone remembers a command.
- Add safe-by-design rules: use invented names, documentation IP ranges and fake data, and never real credentials or real malware samples.

### In practice
A short inject plan for a ransomware scenario might look like this:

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

- Write down expected actions so the facilitator can tell when the group has drifted from the plan.
- Have a spare inject ready in case the group moves faster than planned, and another to cut if time runs out.

### Common mistakes
- Writing an unrealistic scenario, such as a movie-style hack that no participant takes seriously.
- Handing out all the information at the start, so there are no decisions to make as events unfold.
- Building the scenario around a tool or exploit rather than around the decisions the organisation must make.

### Key terms
- **Scenario**: the story of the incident that the group responds to.
- **Inject**: a timed piece of new information given to participants during the exercise.
- **Master scenario events list (MSEL)**: the planned timeline of injects with expected actions and goals.
- **Holding statement**: a short, approved public message used until facts are known.

## Lesson 3: Facilitating the exercise

The facilitator keeps the discussion useful. A strong session depends more on how it is run than on how clever the scenario is.

### Key ideas
- Appoint a **facilitator** who guides the discussion and delivers injects, and one or more **note-takers** (also called evaluators or observers) who record what was decided, by whom and how long it took. The facilitator should not also take the notes.
- Begin with a **briefing**: the goals, the ground rules ("this is not a test of individuals", "assume the plan is what you have today", "use real roles and real documents"), and the fact that the scenario is fictional.
- Ask **open questions** that start with "what", "who" and "how": "What would you do first?", "Who needs to approve that?", "Where is that written down?", "How would you contact them at night?"
- When the group relies on assumptions, note them. "I think legal has the number" is a finding, not an answer.
- Keep the time. Move from inject to inject, let a debate run for a few minutes, then record it as an open question and carry on.
- Make sure everyone speaks. Senior people often talk first and others then agree; ask quieter participants directly.
- Record **decisions, gaps, assumptions and questions** separately. Gaps are things the plan does not cover; assumptions are things people believed without checking.

### In practice
Keep a simple log during the exercise:

```text
Time   Inject / question                    Decision / answer         Gap or assumption
08:55  Who may take FILESRV01 off network?  IT lead, after calling    Gap: no deputy named
09:10  Who tells customers?                 "Probably marketing"      Assumption: no owner
```

- Stay neutral. The facilitator does not solve the problem for the group; they ask questions until the plan, and the people, have answered.
- Close with a short **hot wash**: each person says one thing that worked and one thing that did not, while the exercise is fresh.

### Common mistakes
- The facilitator lectures or gives the answer, so the group never practises deciding.
- Letting one loud participant dominate while the rest stay silent.
- Skipping the notes because "we will remember", and then having nothing concrete to review.
- Treating a decision that contradicts the written plan as the person's fault, rather than a sign the plan needs to change.

### Key terms
- **Facilitator**: the person who leads the discussion and delivers injects.
- **Evaluator or note-taker**: the person who records decisions, timings and gaps.
- **Hot wash**: a short feedback round held immediately after the exercise.
- **Assumption**: something believed to be true but not checked against the plan or a person.

## Lesson 4: After-action reviews

The exercise is only useful if what you learned is written down and understood. An **after-action review (AAR)** turns notes into findings.

### Key ideas
- Hold the review within a few days, while memories are fresh. Real incidents get the same treatment: NIST SP 800-61 includes a "lessons learned" step after every significant incident, and the same method applies to exercises.
- Four plain questions structure an AAR: **What was supposed to happen? What actually happened? Why was there a difference? What will we change?**
- Compare the notes with the **goals**. For each goal, say whether it was met, partly met or not met, with evidence from the log.
- Write findings as **facts about the process**, not criticism of people: "The contact list had no entry for the deputy IT lead" is a finding; "Sam did not know the number" is not.
- Look for **root causes**. If three people did not know who approves a shutdown, the cause is probably that the plan does not say, not that three people were careless.
- Rate findings by **impact and effort** so the team can start with what matters most and can be done soon.
- Produce a short **after-action report**: the date, goals, participants, scenario summary, what went well, findings with a priority, and recommended actions. Keep it to a few pages.
- Share the report with the people who attended and with the managers who must provide time or money for the fixes.

### In practice
A finding recorded in an after-action report:

```text
Finding 3: No named owner for customer notification (Priority: High)
Evidence: Inject T+30. Group spent 10 minutes deciding between marketing,
          legal and the account managers.
Cause:    The plan lists a "communications lead" role but nobody holds it.
Action:   Name the role holder and a deputy; add them to the contact list.
```

- Also record what went well. People repeat behaviour they know worked, and positive findings keep morale up.
- Keep the report in the same place as the plan, so the next team can find it.

### Common mistakes
- Writing the report weeks later, from memory, with nothing the exercise actually showed.
- Listing dozens of low-value findings so the important ones are lost.
- Naming individuals in the report, which makes people guard what they say next time.
- Stopping at "what happened" and never reaching "what will we change".

### Key terms
- **After-action review (AAR)**: a structured discussion of what happened, why, and what to change.
- **After-action report**: the written record of the review's findings and actions.
- **Finding**: a specific, evidenced observation about the plan, people or tools.
- **Root cause**: the underlying reason a gap occurred, rather than its symptom.

## Lesson 5: Tracking improvements

An after-action report that is filed and forgotten has wasted the exercise. Improvements need an owner, a date and a way to check they were done.

### Key ideas
- Turn each recommended action into a **tracked item** with a clear description, an **owner** (one named person or role), a **due date**, and a **status**. A single "the team" owner means nobody.
- Make actions **specific and verifiable**. "Improve communications" cannot be checked; "Name a communications lead and deputy and add them to the on-call contact list by 31 January" can.
- Use whatever the organisation already uses: a ticket queue, a risk register, a project board or a shared spreadsheet. A tool nobody looks at does not help.
- Review progress at a **regular meeting**, for example the monthly security meeting. Overdue items are escalated to someone who can unblock them.
- Update the **plan itself**: change the incident response plan, playbooks and contact lists, and record the new version and date. A finding fixed only in someone's head is not fixed.
- **Retest** the fix. A later exercise can reuse the same inject to see whether the group now handles it. This closes the loop: plan, rehearse, review, improve, retest.
- Schedule exercises on a regular rhythm, for example once or twice a year, and after major changes such as a new system, a merger or a real incident. Rotate scenarios so different weaknesses are tested.
- Measure simple things that show improvement: time to reach the incident lead, number of unassigned roles, number of actions closed on time.

### In practice
An improvement tracker can be a simple table:

```text
ID  Action                                   Owner        Due        Status
1   Name comms lead and deputy in the plan   HR director  2027-01-31 Done
2   Add out-of-hours numbers to contact list IT manager   2027-02-15 In progress
3   Draft a holding statement for press      Press office 2027-02-28 Open
4   Re-run T+30 inject in next exercise      IR lead      2027-06-30 Open
```

- Close items only when there is evidence: the updated page, the new document or the test result.
- Report overdue and completed counts to leadership after each exercise, so the programme keeps its support.

### Common mistakes
- Recording actions with no owner or no date.
- Never updating the plan, so the next exercise finds the same gap.
- Treating a single exercise as a tick-box rather than a regular, improving cycle.
- Closing an item because someone said it was done, without checking.

### Key terms
- **Action item**: a specific improvement with an owner, a due date and a status.
- **Owner**: the named person or role accountable for finishing an action.
- **Retest**: running the same check again to prove an improvement worked.
- **Improvement cycle**: plan, rehearse, review, improve and retest, repeated over time.
