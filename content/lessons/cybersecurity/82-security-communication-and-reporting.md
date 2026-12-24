# Module 82: Security Communication and Reporting

Good security work that nobody understands does not get funded, followed or acted on. Defenders spend much of their time explaining: to a director who must decide on a budget, to a manager who must fix a finding, to a board that is accountable for risk. This module covers how to fit a message to its audience, how to choose metrics that mean something, how to write clear incident and risk reports, how to build honest dashboards, how to present and answer questions, and how to write a one-page summary during a serious incident. It builds on risk assessment (module 78), compliance (module 79) and the incident response lifecycle (module 66). Examples follow an invented food distributor, Redwater Foods, with 150 staff and a security lead called Aisha Rahman. Names and figures are made up.

## Lesson 1: Know your audience

Aisha has just found that Redwater's customer ordering website runs on a server that is missing a critical vendor fix, and she has to tell three different groups on the same afternoon: the board, the head of web development and the two engineers who will do the work. If she sends all three the same message, one of them will be lost and another will be bored. A message works when it gives its reader what that reader needs in order to act. This lesson shows how to work out what each audience needs, and how to write it so the point lands in the first few seconds.

### Start with the reader, not the facts

Before you write, answer three questions about the person who will read it. What do they already know about this topic? What do I want them to do after reading it: decide, approve, fix something, or simply be aware? And how much time will they give it? A director may read the first two sentences, while an engineer will read every line because they need the detail to do the work.

Most communication problems come from skipping this step. A technically perfect paragraph about a missing fix is a failure if the reader needed to approve a weekend maintenance window and never found the request.

### What each group needs

Different groups care about different things, and the same facts have to be arranged to match.

**Executives and the board** are accountable for the organisation's risk, so they need the **business impact**: what could be lost in money, operations, customers or legal standing, what it would cost to prevent, and what decision you need from them. They do not need protocol detail. **Managers** need to know what their team must do, by when, and what happens if it slips. **Technical staff** need exact detail: which systems, which versions, which commands and how to confirm the fix worked. **All staff** need short, plain instructions: what to do and who to tell, with no background they did not ask for.

A **stakeholder** is anyone affected by or responsible for the outcome. A quick list of stakeholders at the start of a piece of work, with what each one needs, saves a great deal of rewriting. For Aisha's finding, the list is short: the board (approval), the head of web development (a date to schedule), the engineers (the steps) and the customer support lead (who should be ready in case customers notice the window). Writing it down also exposes the people you would otherwise forget, who tend to be the ones who complain afterwards.

### Bottom line up front

Whatever the audience, put the conclusion first and the evidence after it. This is often called "bottom line up front". A reader who stops after two sentences should still know the point and what you want. Compare "Over the last quarter, our scanning programme has identified a range of vulnerabilities of varying severity, one of which..." with "One customer-facing server is missing a critical fix and needs a one-hour maintenance window this weekend." The second sentence can be understood by anyone, and it contains the ask.

The conclusion goes first even when the news is bad. Leaders who find out about a problem in the last paragraph feel misled, and they stop reading your reports closely.

### Plain language and honest tone

Use words the reader already uses. "Attackers could read customer data" is understood by everybody; "unauthenticated access through an exposed interface" is understood by a few. If you must use a technical term, explain it the first time. This is not talking down to people. Senior readers in every field prefer plain language because they have less time, not less intelligence. A useful test is to read your message aloud to someone from another department. Wherever they hesitate or ask what a word means, replace it with the plain version or add a half-sentence of explanation, and the message becomes clear to everyone, including the specialists, who also appreciate not having to decode it.

Describe risk at its real size. Using fear to get attention works once. If you call every finding "critical" and nothing bad happens, the next time you say "critical" you will not be believed. State what could happen, how likely you think it is and why, and let the reader judge.

### Always say what you want

Every message to a decision-maker should end in a clear request: approve this, choose between these two options, assign someone to this by Friday. If it contains only information, the reader's reasonable response is to do nothing. Make the request specific enough that "yes" or "no" is a complete answer. "We should think about improving patching" invites a nod and nothing else. "Please approve a one-hour window on Saturday at 07:00" can be answered in one word, and the answer starts the work. If you have a recommendation, state it: leaders prefer to approve or amend a clear proposal than to design one from a list of possibilities.

### In practice

Aisha writes the same finding three ways. For the board: "One customer-facing system is missing a critical fix. If attacked, customer orders and contact details could be exposed. We need approval for a one-hour maintenance window this Saturday morning." For the head of web development: "Please patch the ordering server by Friday. The fix is tested. Tell me today if Saturday clashes with the release." For the engineers: "Server `web-02` (address 192.0.2.20, from the range reserved for documentation) is missing the vendor's October update. Apply it, restart the web service, then re-scan to confirm the finding has cleared."

The facts are identical. The length, the vocabulary and the request are different, and each reader can act in under a minute.

### Common mistakes
- Writing one report for everyone, which suits nobody.
- Opening with background and burying the request on page three.
- Using fear to get attention. Overstating risk costs you trust the next time.
- Leaving out what you want the reader to do.

### Key ideas
- Write for a specific reader: what they know, what you want them to do, and how much time they have.
- Executives need business impact and a decision; managers need actions and dates; technical staff need exact detail; all staff need short instructions.
- Lead with the conclusion and the request, then the evidence.
- Use plain language, and describe risk at its real size.
- End every message to a decision-maker with a specific request.

### Key terms
- **Audience**: the people a message is written for.
- **Bottom line up front**: putting the conclusion and request first.
- **Stakeholder**: anyone affected by or responsible for the security outcome.
- **Business impact**: the effect of a risk on money, operations, customers or legal position.

## Lesson 2: Choosing meaningful security metrics

Redwater's previous security report ran to twelve pages and reported that the email filter had blocked 2.1 million messages, the scanner had run 340 scans and 1,400 staff had completed training modules. The chief executive read it, said "that sounds like a lot" and asked what he was supposed to do about it. The report contained plenty of numbers and no information. A metric is useful only if it helps someone decide or act. This lesson explains how to choose a small set that does, and how to define each one so it can be repeated and challenged.

### What a metric is

A **metric** is a defined, repeatable measurement: a number with an agreed formula, a source and a time period. Two kinds are used so often that they have their own names. A **key performance indicator (KPI)** shows how well a process is working, for example the share of critical fixes applied within 14 days. A **key risk indicator (KRI)** shows whether risk is rising or falling, for example the number of internet-facing systems with a known critical flaw. The same number can serve as either, so be clear which job you are asking it to do.

The test for a metric is a single question: if this number changed, what would we do differently? If the answer is "nothing", it is decoration.

### Outcomes and activity

**Outcome metrics** measure results: how long it takes to detect and contain an incident, how many critical vulnerabilities are still open past their deadline, whether the last backup restore test passed. **Activity metrics** measure effort: scans run, emails blocked, training modules completed. Activity is not worthless, and a team uses it to manage its own workload. But a board is accountable for results, so boards should mostly see outcomes. Redwater's twelve-page report was almost all activity.

Activity numbers are also easy to inflate. Running 340 scans proves the scanner is switched on and says nothing about whether anyone fixed what it found.

### Ratios and trends beat raw counts

"We blocked 2.1 million emails" has no meaning without context. Was that a lot? More than last month? What fraction of all mail? Convert counts into ratios and trends. "Phishing messages reaching inboxes fell from 12 a month to 5 over the quarter" tells a story: something is working, and the reader can ask what. A percentage is better than a count whenever the size of the estate changes, because 50 unpatched laptops means one thing in a company of 100 and another in a company of 5,000.

### Targets and the problem with gaming

A number needs a **target** or a **baseline**, the starting value you compare against, so the reader can see what good looks like. But targets change behaviour, and not always in the way you wish. If analysts are rated on tickets closed per day, they will close tickets quickly, whether or not the problem is fixed. If a team is rewarded for "zero overdue vulnerabilities", it may reclassify findings as exceptions. Choose metrics that are hard to satisfy without doing the real work, and pair a speed measure with a quality measure, for example time to close and the share of closed tickets that are reopened. Review the set once or twice a year too. A measure that has been green for eighteen months has probably done its job and can make room for one that tells you about a newer risk, while a measure nobody has quoted in a meeting for a year can simply be removed.

### Define every metric

Write down, for each metric, exactly how it is calculated and where the data comes from. "MFA coverage" could mean enabled accounts, or enforced accounts, or all accounts including service accounts. The definition decides the number. Keep it fixed. If you must change a definition, say so in the report and restate the earlier months, or the trend becomes meaningless. Name an owner for each metric as well: one person responsible for producing the number on time and for explaining it when it moves. A measure with no owner is reported late, argued over and eventually dropped, and the first time it turns red there is nobody whose job it is to respond.

Show bad numbers honestly. Reporting a poor result along with the reason and the plan is a strength: it shows that your measurements are real and that you are in control of them. A dashboard that is always green is usually measuring the wrong thing, and an executive who later learns that a red number was averaged away will doubt everything else.

### In practice

Aisha replaces the twelve pages with five measures, each defined in a table:

| Measure | Definition | Source | Target |
| --- | --- | --- | --- |
| MFA coverage | Active accounts with MFA enforced, divided by all active accounts | Identity provider report | 100% of staff, admins first |
| Patch currency | Laptops with all critical updates installed within 14 days of release | Endpoint management tool | 95% |
| Overdue criticals | Critical vulnerabilities open longer than 30 days | Scanner export | 0 |
| Time to contain | Median time from alert to containment | Incident tickets | Under 4 hours |
| Restore test | Date of the last passed backup restore test | Backup log | Within 90 days |

Each row names a number someone can check, a place it comes from and what good looks like. When "Overdue criticals" shows 7, the chief executive's question is no longer "what does this mean?" but "who owns the seven?"

### Common mistakes
- Reporting every number you can collect.
- Changing the definition between months, which breaks trends.
- Hiding a poor result with an average; show the worst group as well.
- Using a metric nobody owns.

### Key ideas
- A metric is a defined, repeatable measurement; a KPI shows how well a process performs, a KRI shows risk moving.
- Ask: if this number changed, what would we do differently?
- Boards need outcome metrics; teams use activity metrics to manage work.
- Use ratios and trends, not raw counts, and compare against a target or baseline.
- Beware targets that reward the wrong behaviour, and pair speed with quality.
- Define each metric precisely, keep the definition stable and report bad numbers honestly.

### Key terms
- **Metric**: a defined, repeatable measurement.
- **KPI**: a key performance indicator, showing how well a process performs.
- **KRI**: a key risk indicator, showing whether risk is rising or falling.
- **Outcome metric**: a measure of results rather than effort.
- **Baseline**: the starting value you compare later results against.
- **Target**: the value that counts as good.

## Lesson 3: Writing clear incident and risk reports

Three months after a phishing incident at Redwater, the company's cyber insurer asks for a report on what happened, and the auditor asks the same question a week later. The two people who handled it have both moved to other projects, and the only record is a chat thread with 400 messages. Reports are read later, often by people who were not there, and sometimes by insurers, auditors or regulators. A good report has to stand on its own. This lesson shows what an incident report and a risk report should contain, how to keep facts apart from opinion, and how to write them without blaming anyone.

### What an incident report is for

An **incident report** records what happened, when, what was affected, what was done, and what will change as a result. It serves several readers at once: leaders who need the outcome, the team that will use it to improve, and outsiders who may need evidence of how the organisation behaved. It is built from the notes and timeline you kept during the response (modules 66 to 69, and module 76 on timelines), so the habit of writing things down as you go decides how good the report can be. Aisha's insurer report was possible only because someone on the response team had pasted each action, with its time, into a shared note. A report reconstructed from memory three months later contains gaps that nobody can fill, and the gaps look like carelessness to an auditor.

A solid structure covers: a short **summary**, a **timeline** in one time zone (UTC is common, so that no one has to convert), the **impact**, the **cause**, the **actions taken**, the **evidence** you relied on, the **lessons learned**, and for each follow-up an **owner** and a **date**. A lessons section without owners and dates is a list of good intentions.

### Facts, assessments and unknowns

The most useful discipline in report writing is to keep three things separate. **Facts** are what the evidence shows: "the identity provider logged a sign-in from a new country at 10:05". **Assessments** are what you conclude from the facts: "we believe the attacker used credentials from the fake page". **Unknowns** are what you could not establish: "log retention on the mail server is seven days, so we cannot say whether earlier access occurred".

Mixing them is how reports mislead. If an assessment is written as a fact, and later turns out wrong, the whole document loses credibility. If an unknown is left out, a reader assumes the answer is "no". A sentence such as "we have no evidence that data left the network, but logs for that server only cover seven days" is honest, specific and useful, because it tells the reader exactly how far the evidence goes.

### Write without blame

Describe what the process or control allowed, not who failed. "The finance account had no MFA, and credentials reused from another site were enough" points to a fixable gap. "Nina clicked a link" does not, and it teaches staff to hide mistakes, which is the worst possible result for a security team that relies on early reports. A **blameless review** examines events by process and control, and the reason is practical: people who fear being named stop reporting suspicious things (module 80), and the organisation then learns about problems later and from worse sources.

### Risk reports and register entries

A **risk report**, or an entry in the **risk register**, is the forward-looking sibling of the incident report. It names the risk, estimates likelihood and impact, lists existing controls, names an owner, and records the treatment: **accept** it, **reduce** it with controls, **transfer** it, for example with insurance, or **avoid** it by stopping the activity (module 78). The owner should be a person who has the authority to act on it, usually a business leader and not the security team. Give the entry a review date as well, because a risk register that is written once and filed becomes a record of what people were worried about in the past. For example, an entry for the legacy ordering system should be re-read each quarter and updated when the replacement is approved, delayed or finished.

### Length, handling and legal care

Keep the report short and layered. A one-page summary on top, with detail underneath, lets each reader stop at the depth they need. Mark the report with a **handling level**, such as internal or confidential, share it only with those who need it, and keep credentials and personal data out of it: refer to "one customer record" and not to the record itself.

Legal and regulatory duties can affect what you write and when. Notification deadlines (module 74) may be running, and statements to customers or regulators may need review by legal counsel first. Involve the right people before anything leaves the organisation.

### In practice

A skeleton of the summary page Aisha writes for the insurer:

```text
Incident IR-2026-014: Phishing leading to mailbox compromise
Status: Closed   Severity: Medium   Report date: 2026-03-02
Summary: One finance mailbox was accessed after a staff member entered credentials
on a fake sign-in page. No payment changes were made.
Timeline (UTC):
 09:12 Phishing email delivered to 4 recipients
 09:40 User entered credentials
 10:05 Unusual sign-in reported by identity alert
 10:20 Account disabled, sessions revoked, password reset
Impact: 1 mailbox; 3 days of mail readable. No evidence of other access.
Cause: Credentials reused on another site; no MFA on the account.
Actions: MFA enforced for all finance staff (owner: IT, due 2026-03-09).
Unknowns: Mail logs retained 7 days; earlier access cannot be ruled out.
```

Each line can be checked against a log, and the unknown is stated up front.

### Common mistakes
- Mixing speculation with fact.
- Writing a diary of every command when readers need the outcome.
- Naming and shaming an individual.
- Closing a report with lessons but no owners or dates.

### Key ideas
- An incident report records what happened, the impact, the cause, the actions and the follow-ups with owners and dates.
- Use one time zone, usually UTC, for the timeline.
- Keep facts, assessments and unknowns apart, and say how far the evidence goes.
- Write blamelessly: describe what the process or control allowed.
- A risk register entry names the risk, likelihood, impact, controls, owner and treatment (accept, reduce, transfer or avoid).
- Put a short summary first, label the handling level, and check legal duties before sending anything outside.

### Key terms
- **Incident report**: the record of an incident and its handling.
- **Risk register**: the list of identified risks with owners and treatments.
- **Blameless review**: analysing events by process and control, not by fault.
- **Handling level**: a label showing who may read a document.
- **Timeline**: an ordered list of events with times in one time zone.

## Lesson 4: Dashboards and visual reporting

Redwater's IT manager built a security dashboard in a week. It has 26 tiles, nine shades of red and amber, three pie charts and a map of the world with dots where login attempts came from. When Aisha asks the finance director whether he uses it, he says he opened it once and could not tell whether things were good or bad. A dashboard that nobody can read is wallpaper. A good one answers a question at a glance, and a glance is all most readers will give it. This lesson covers how to choose what goes on a dashboard, how to pick charts, how to use colour without excluding anyone, and how to keep the picture honest.

### One audience, one purpose

A **dashboard** is a single view of current status. The first design decision is who it is for and what they will do with it. A board dashboard asks "are we on track, and do you need anything from us?" and is looked at once a quarter. A SOC wall display asks "what needs attention in the next ten minutes?" and is looked at all day. These are different tools. If you try to serve both, you get something that is too detailed for the board and too slow for the analysts.

Limit it to a handful of measures. The aim is to direct attention, and when everything is highlighted, nothing is. For a board, five to seven measures with a clear target is plenty. Everything else can be one click away in a report.

### Choose the chart for the question

Each common chart answers a different question:

| Question | Chart | Why |
| --- | --- | --- |
| How has this changed over time? | Line chart | The eye follows direction and speed of change |
| How do these groups compare? | Bar chart | Bar length is easy to compare |
| What is the status now? | One large number with a trend arrow | Needs no reading effort |
| Which items are overdue? | Sorted table | Lets the reader act on each row |

Avoid 3D effects, decorative shading and pie charts with more than a few slices, because they make accurate comparison harder. Put the **target** on the chart as a line or a label. A figure of 91% means nothing until you can see that the target is 95%. Choosing the chart before the data is a common error: ask what decision the reader will make, then pick the form that makes that comparison easiest. A line chart with six months of patch rates lets the board see whether the team is catching up or falling behind; a pie chart of the same data lets nobody see anything.

### Use colour without relying on it

Red, amber and green are familiar and useful, but they cannot be the only signal. Roughly one in twelve men and a much smaller share of women have a colour vision deficiency, and red and green are exactly the pair many of them cannot tell apart. Add words or symbols as well: "On target", "At risk", "Overdue", or an arrow. This also helps anyone looking at the screen in poor light or a black-and-white printout, so it is a design gain for everyone.

### Be honest in the details

Label every chart with its **units**, the **time range** and the **source** of the data, and show when the data was last updated, because a dashboard that quietly stopped refreshing three weeks ago looks exactly like a working one. This is called **data freshness**, and a stale number can mislead more than no number.

Keep axes honest. A bar chart whose vertical axis starts at 90% instead of zero makes a change from 91% to 93% look like a doubling. If you must zoom in, say so on the chart. And do not hide a bad result inside an average: if the overall patch rate is 94% but one business unit sits at 60%, show the unit.

### Dashboards support reports, they do not replace them

A dashboard shows status. It does not explain what the status means, why it moved or what you need. For anything a leader has to act on, put a short written comment beside the number, and a "what we need from you" box at the top. The dashboard directs attention, and the words carry the argument.

Build it in the tool your audience already opens. A SIEM dashboard (module 34) suits the SOC. A spreadsheet or a business intelligence tool may suit an executive team that lives in them. A beautiful dashboard in a system nobody logs in to is no dashboard at all. When you hand the dashboard over, tell its readers how often it refreshes and who to ask if a number looks wrong, so a surprising figure leads to a question and not to a loss of trust in the whole page. Agree one owner who checks the figures against their sources each month. Finally, check usage: if nobody has opened it in a month, ask why, and remove or rebuild it.

### In practice

For the board, Aisha builds one page with five measures from lesson 2. Each shows the current value, the target, a three-month line and a one-line comment such as "7 overdue; 5 are on the legacy order system, replacement due in Q3". At the top sits a box headed "Decision needed: approve funding for the order-system replacement". She sets the page to show the date the data was pulled. For the small SOC-style view that IT runs, she asks for something different: open alerts by age and severity, sorted so the oldest critical alert is at the top, because that is what drives the next action.

### Common mistakes
- Filling the screen with every chart the tool can produce.
- Relying on colour alone to show state.
- Showing activity counts with no target or trend.
- Never checking whether anyone uses the dashboard.

### Key ideas
- Design a dashboard for one audience and one purpose, and keep it to a handful of measures.
- Match the chart to the question: line for change over time, bar for comparison, a single number for status.
- Show the target on the chart.
- Do not rely on colour alone; add words or symbols.
- Label units, time range, source and last update, and keep axes honest.
- Add written comments and a clear request, and use the tool your audience already opens.

### Key terms
- **Dashboard**: a one-page visual summary of current measures.
- **Trend**: how a value changes over time.
- **Target**: the value that counts as good.
- **Data freshness**: how recent the shown data is.
- **Colour vision deficiency**: reduced ability to tell some colours apart, such as red from green.

## Lesson 5: Presenting and answering questions

On Thursday Aisha has ten minutes at the Redwater board meeting. The agenda item is "Security update", and the chair is a retired grocer who has never worked in IT. Aisha knows her material well. What she does not know is whether she will be believed. Boards and managers judge your credibility on two things: how clearly you present, and how honestly you answer the question you did not expect. This lesson covers how to structure a short talk, how to prepare for the questions you will get, and how to handle the ones you cannot answer.

### Structure a short talk

A ten-minute slot is about three minutes of talking and seven of discussion, and a talk that fills the whole slot leaves no room for the board to do its job. Use a simple order. First say what you will cover and give the headline in one sentence: "Our position is better than a year ago, with two risks that need your decision." Then show the few measures that support it, with their trend. Then describe the one or two risks that need a decision. Finish by stating exactly what you are asking for.

Do not read slides aloud. The audience reads faster than you speak, and reading removes the reason for you to be in the room. Slides should carry the numbers and the picture, and you carry the meaning.

### Prepare for the questions you will get

Boards ask a small set of questions repeatedly. Write a short, honest answer to each in advance.

"Are we secure?" is the hardest, because no organisation can promise yes. Do not claim it. Say what you measure, where you are strong, where the gaps are and what you are doing about them: "We have MFA on 96% of accounts and tested restores every quarter. Our weakest area is the legacy ordering system, which is why I am asking for the funding."

"How do we compare with others?" Use an honest answer: name a published framework or survey you can cite, or say you do not have a reliable benchmark and explain what you use instead. Never invent a comparison.

"What is the worst that could happen?" Describe a realistic bad case in business terms, such as a week without online ordering, and say what has been done to reduce its likelihood and impact.

"What do you need from us?" Be ready with a specific request and, where you can, two or three options with their costs and trade-offs, rather than a single demand. Options let the board choose, and a choice feels better than an ultimatum.

### When you do not know

Sooner or later someone asks something you cannot answer. The right response is "I do not know yet. I will find out and reply by Friday." It is a good answer, because it shows that you know where your knowledge ends, and it is believable. A confident guess that turns out to be wrong, however, is remembered, and it makes everything else you said less certain.

If you do not know, and the matter is urgent, say what you do know, what you will do to find out, and when you will report back. Then do it, on time.

### Pushback and the real question

When someone challenges you, assume there is a concern behind the words. "Why do we need this?" might mean "I do not understand the risk", or "this costs more than I expected", or "last time we spent money on security nothing seemed to change". Ask a short question back: "What worries you most about it?" and answer that. Treat disagreement as information, not as an attack.

Translate risk into impact and cost wherever you can. "Roughly a week of lost online orders, which is the largest part of our turnover" gets a better reaction than "a significant availability risk".

### Staying calm when something is happening

During an incident, the rules above matter more. Give short, regular updates with the same four parts: what we know, what we do not know, what we are doing next, and when the next update will come. Predictable updates calm people, because they stop asking for news every ten minutes. Keep your own tone steady as well: say plainly what has gone wrong without drama, and avoid guessing about the cause while it is unproven. People take their cue from the person leading the response, so if you sound controlled, they behave in a controlled way. Lesson 6 turns this into a written format.

### Follow up in writing

After the meeting, send a short note listing the decisions made, the actions assigned, the owners and the dates. This protects everybody from different memories of the meeting, and it is also the moment where your credibility is built or lost, because trust grows from saying you will do something and then doing it. Check the list at the next meeting and report on every item.

Finally, practise out loud before the real thing, ideally with a colleague who is not in security. If they stop you to ask what a word means, replace it.

### In practice

Before the board meeting, Aisha rehearses a three-minute talk: one sentence on position, five measures, two risks needing a decision, and the request. She writes down three hard questions, among them "Why is MFA not at 100%?", and agrees an honest answer with the IT manager: "Two legacy systems cannot support it. Replacement is scheduled for next quarter, and in the meantime access to them is limited to the office network." On the day, the chair asks a question she had not prepared for, about the insurer's requirements. She says she will check the policy and reply by Friday. She does, with the policy wording, and her follow-up note records the board's decision to fund the replacement.

### Common mistakes
- Reading slides aloud.
- Using jargon the room does not share.
- Answering a question you do not know with a confident guess.
- Treating the meeting as the end instead of following up.

### Key ideas
- Keep the talk short: headline, a few measures, the risks needing a decision, then the request.
- Prepare honest answers to the standard questions and never claim "we are secure".
- Say "I do not know yet" when it is true, with a date for the answer.
- Listen for the concern behind pushback, and give options with trade-offs.
- Translate risk into business impact and cost.
- Follow up in writing with decisions, owners and dates, and then deliver.

### Key terms
- **Executive summary**: a short opening statement of position and request.
- **Risk appetite**: how much risk the organisation is willing to accept.
- **Escalation**: raising an issue to a higher level for a decision.
- **Follow-up**: written confirmation of decisions, owners and dates after a meeting.

## Lesson 6: Writing the one-page executive incident summary

At 02:40 on a Tuesday, Redwater's finance file server begins encrypting its own files. By 08:00 Aisha has the spread contained, and the chief executive, the finance director and the company's lawyer all want to know where things stand. If she writes a long message in the order things happened, they will skim it and still ask her for the answer. During and after a serious incident, leaders need one page they can read in two minutes and act on. This lesson brings together audience (lesson 1), clear reporting (lesson 3) and honest communication (lesson 5) in a single format you can reuse.

### What the summary is for

The **executive incident summary** is written for people who will not read more than one page. Its job is not to describe everything the team is doing. It is to tell leaders where things stand, what that means for the business, and what they must decide. Everything else goes in the technical report. If a sentence does not help a leader decide or understand, it does not belong. The reason for being so strict is that the people reading are making decisions under pressure, with calls waiting and other work interrupted. Every extra line costs attention that they need for the decision, and a summary that makes them hunt for the main point teaches them to stop reading your updates carefully. At Redwater the chief executive and the finance director have a board call in an hour, and they will decide on the overtime request from this page alone.

### A fixed structure

Use the same layout every time so readers learn where to look, and so that you do not have to design the page while under pressure. Seven parts, in this order:

1. **Headline**: one sentence on the situation and its status, such as "Contained" or "Under investigation".
2. **Business impact**: which services, customers, data or money are affected, in plain terms and with numbers.
3. **What we know, and what we do not know yet**: confirmed facts kept apart from open questions.
4. **What we have done and what happens next**: the main actions in order, with owners.
5. **Decisions needed**: what leaders must approve, with options, a recommendation and a deadline.
6. **Legal and regulatory position**: whether a notification clock is running and who owns it (module 74).
7. **Next update**: the exact time.

Put the most important thing first. It is tempting to tell the story in time order, as it unfolded, but a leader who must act wants the situation and the decision before the history. The history is still needed, and it goes in the timeline section of the technical report, where the response team and later reviewers can find it. The summary only points to it.

A few of the seven parts need a word of explanation. **Business impact** is measured in what the company does, not in what the attacker did: late month-end close, customers unable to order, a contract at risk. **Decisions needed** should always include your recommendation and the consequence of the alternative, so a leader can say "yes, as recommended" without having to reconstruct your reasoning. And **Legal and regulatory position** tells the reader whether a deadline is running, because notification clocks (module 79) often start when you become aware of a breach, and leaders must know that before they talk to anyone outside the company.

### Plain language, numbers and honest uncertainty

Write "about 300 customer records may be affected" rather than "a subset of personally identifiable information". Give a range if the figure is uncertain, and say why: "between 300 and 900 records, depending on whether the old archive was also reached; we will know by 17:00".

Keep uncertainty visible, and label estimates as estimates. Statements of **confidence** help: "high confidence the attacker is no longer on the network; investigation of whether data was copied continues". This is more useful than either a flat "we are safe" or a vague "we are looking into it", because it tells leaders which parts they can rely on now.

### Leave out speculation and blame

Do not name an attacker group or a cause until the evidence supports it. Early guesses have a way of becoming "what we told the board", and corrections later look like cover-ups. Leave out technical detail that does not change a decision: indicators of compromise, tool names and log excerpts belong in the technical report. And keep blame out of it, as in lesson 3. Version and date every summary and keep the earlier ones. They form part of the decision record, and a later reader can see what was known at each point. When a figure changes between versions, say so in one line at the top: "Changed since v2: affected records revised from about 300 to between 300 and 900". Leaders forgive a number that was corrected openly. They do not forgive one that changed without explanation.

### Write it, then cut it

Write the page, then cut it. Remove every sentence that does not help the reader decide or understand. Then have a second person read it, ideally someone who is not in security. If they cannot explain the page back to you in two sentences, rewrite it.

Send it the same way each time, to the same list, at the promised time, even when the message is "no change". Leaders who know when the next update arrives stop interrupting the response team for news, which gives the team time to work.

### In practice

Aisha's first summary for the ransomware incident, with invented details:

```text
INCIDENT SUMMARY - v3 - 10 March 2026, 12:00 UTC - Status: CONTAINED, investigation continuing

Headline: Ransomware encrypted the finance file server (FS01) overnight. The spread has been stopped.

Impact: Finance cannot reach shared files; month-end close is delayed by about 1 day.
Customer-facing systems are working. No evidence yet that data left the network.

Known: 1 server encrypted; the infected laptop is isolated; backups are intact (tested 09:30).
Not yet known: how the attacker got in; whether any data was copied out.

Done / next: FS01 isolated 02:40; restore from backup begins 13:00 (owner: IT Ops), done by about 22:00.

Decision needed by 14:00: approve paid overtime for the restore team (recommended)
or restore in business hours only (finance back about 24 hours later).

Legal: counsel is assessing whether personal data is involved; no deadline running yet.
Next update: 17:00 UTC.
```

Notice that the headline gives the status in one line, the impact is stated in business terms, the unknowns are named, and the decision has a recommendation, a deadline and the consequence of the other option. A leader can read it in under two minutes and make the call.

### Common mistakes
- Writing two pages "to be thorough". A longer page is read less.
- Filling it with indicators of compromise, tool names and log excerpts. Put those in the technical report.
- Stating hopes as facts, such as "no data was lost", without evidence.
- Changing numbers between versions without saying what changed and why.
- Forgetting the decision. A summary with no ask is only a news bulletin.

### Key ideas
- The executive summary is one page for people who will not read more: where things stand, what it means and what they must decide.
- Use a fixed seven-part structure: headline, impact, known and unknown, actions, decisions, legal position, next update.
- Put the most important thing first, in plain language with numbers.
- Show uncertainty and confidence openly; leave out speculation, blame and detail that changes no decision.
- Version and date every summary and send updates on schedule.

### Key terms
- **Executive incident summary**: a one-page, plain-language update for leaders.
- **Headline**: the opening sentence stating the situation and status.
- **Confidence statement**: a short note of how sure you are of a claim.
- **Decision needed**: the specific approval or choice requested from leadership, with a deadline.
- **Notification clock**: a legal or contractual deadline for reporting an incident.
