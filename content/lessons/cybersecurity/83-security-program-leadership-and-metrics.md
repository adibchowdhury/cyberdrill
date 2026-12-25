# Module 83: Security Program Leadership and Metrics

Running a security programme is different from doing security work. A leader decides what to do first, argues for money, measures progress, looks after the team and answers to people outside it: auditors, lawyers and the board. This module covers building a roadmap, writing a business case, using maturity models, keeping a team healthy, and working with audit, legal and the board. It builds on risk assessment (module 78), compliance (module 79) and security communication (module 82). Examples follow an invented company, Harbourlight Logistics, a freight firm with 400 staff, a small IT team and a new head of security, Priya Nair. All names and figures are made up for teaching.

## Lesson 1: Building a security roadmap

On her first Monday, Priya Nair is handed a spreadsheet with 63 security "to-dos": some from an audit, some from a penetration test, some from the IT manager's wish list, and a few from a ransomware scare at a competitor. Nobody can do 63 things at once, and the finance director has asked a fair question: "What will you do first, what will it cost, and how will I know it worked?" A **security roadmap** is the answer. It is a time-ordered plan, usually covering 12 to 36 months, that takes the organisation from where it is to where it needs to be, and it is the first thing a new security leader has to produce. After this lesson you should be able to turn a pile of worries into an ordered plan that the business can fund and that your team can actually deliver.

### Start from three inputs

A roadmap is built from three things, and skipping any of them produces a plan that looks tidy and is wrong.

The first is the **current state**: what you have today and how well it works. You gather it from the sources you already know from earlier modules: the risk assessment (module 78), audit and compliance findings (module 79), recent incidents, vulnerability scan results and the penetration test report. Priya's 63 items are really a rough current-state inventory. Before she plans anything she merges duplicates (nine of them turn out to say "improve patching") and writes each as a gap: what should be true, and what is true now.

The second is the **risk that matters to this business**. A freight company lives on its booking system and on trucks arriving on time, so a week without the booking system costs far more than a defaced marketing page. Ask the executives which systems and data the company cannot operate without, and let that shape the order of work. The risk register from module 78 is where those answers should already be written down.

The third is the **constraints**: budget, headcount, the calendar and what the IT team is already committed to. Harbourlight has a peak season from October to December, during which IT will not accept big changes. A roadmap that schedules a firewall migration for November will simply be ignored. Constraints are not an excuse to do less; they are information that decides when each thing can happen.

### Turning gaps into initiatives

A gap is not yet a plan. "We do not have multi-factor authentication (MFA)" becomes an **initiative** when it has four things: an **owner** (one named person, not a team), an **outcome** you can check, a rough **cost** and a **date**. "Improve email security" is a wish. "Enforce DMARC at the reject policy on the main domain by the end of Q2" is an initiative, because anyone can look up the domain's DMARC record and see whether it is true. DMARC is the email standard that tells receiving servers what to do with messages that fail sender checks, and `p=reject` is its strictest setting.

Writing the outcome as something checkable has a second benefit later: when the board asks whether the work is done, the answer is yes or no, not "mostly".

### Deciding the order

Two questions decide the order: how much risk does this remove for the effort, and what must exist first?

For the first question, compare the **risk reduction per unit of effort**. Turning on MFA for remote access is cheap and closes one of the most common ways in for attackers, so it goes early. Replacing the whole network design is expensive and removes a risk that, for now, is less likely, so it goes later or is broken into stages. You do not need precise numbers for this; a simple High, Medium or Low for risk removed and for effort is enough to sort the list into a first set of picks.

For the second question, look for **dependencies**: work that must be finished before another piece can start. You cannot tune detection rules until the logs they read are being collected, and you cannot automate incident response until the manual process is written down and has been tried. Draw the dependencies on a whiteboard as arrows between initiatives. Anything with many arrows going out of it is a foundation and belongs early, even if it does not look exciting.

### Balancing quick wins, foundations and long bets

A healthy roadmap mixes three kinds of work. **Quick wins** take weeks and show people the programme is real: turning on MFA for email, closing an exposed remote desktop port. **Foundations** take months and make later work possible: central logging, an asset inventory, tested backups. **Long-term bets** take a year or more and change the shape of the environment: network segmentation, a privileged access management system.

A plan made only of quick wins runs out of ideas in six months with the hard problems untouched. A plan made only of foundations looks, to the people paying, as if nothing happens for a year. Mixing them keeps credibility while the deeper work proceeds.

Leave slack as well. Incidents, audits and surprises will take part of the team's time, and a roadmap packed to 100% of capacity is already late on day one. A common rule of thumb is to plan for well under the full capacity and to say so openly; the exact fraction depends on how much unplanned work your team really sees, which you can learn from its ticket history.

### Keeping the roadmap alive

A roadmap is not a document you write once. Review it every quarter with the same people who approved it. Say what finished, what slipped and why, and what changed in the threat picture or the business. When the competitor's ransomware incident turns into a real supplier warning, an initiative may move up, and something else moves down. Showing that trade-off openly is what makes executives trust the plan; a roadmap that silently changes teaches them to ignore it. Keep a short change log at the end of the document with the date, the change and the reason, so that anyone who approved the first version can see how the current one differs.

### In practice

Here is a simplified first-year roadmap for Harbourlight:

```text
Quarter  Initiative                          Owner        Outcome you can check
Q1       MFA for all remote access           IT lead      100% of VPN and email accounts enrolled
Q1       Central logging for servers         SecOps       Domain controllers and firewalls visible in the SIEM
Q2       Tested backups with an offline copy Infra lead   Restore test passes and is documented
Q3       Phishing-resistant MFA for admins   IAM lead     Every admin account uses a FIDO2 security key
Q4       Incident response tabletop          Priya        Plan updated from the exercise findings
```

Notice what the table does. Every row has one owner and an outcome you can verify. Central logging in Q1 comes before any detection tuning later. Nothing lands in the October to December peak except an exercise that needs no system changes. Priya can show this one page to the finance director and answer all three of the director's questions.

### Common mistakes

- Filling the plan with tools instead of outcomes. "Buy a SIEM" says what to purchase, not what will be true afterwards.
- Ignoring dependencies, so year-two projects start with nothing to build on.
- Promising more than the team can deliver, then losing trust when dates slip. It is better to commit to fewer things and finish them.
- Writing the roadmap once and never reviewing it, so it no longer matches the business by the third quarter.

### Key ideas
- A **security roadmap** is a time-ordered plan of initiatives that moves the organisation from its current state to a target state.
- Build it from three inputs: the current state, the risks that matter most to the business, and constraints such as budget, people and the calendar.
- An initiative needs one owner, a checkable outcome, a rough cost and a date.
- Order work by risk reduction for the effort, and by dependencies: foundations such as logging and inventory come before the work that relies on them.
- Mix quick wins, foundations and long-term bets, and leave slack for incidents.
- Review the roadmap every quarter and show openly what moved and why.

### Key terms
- **Roadmap**: a time-ordered plan of security initiatives.
- **Current state**: an honest description of the controls and gaps that exist today.
- **Quick win**: a low-effort improvement that delivers value in weeks.
- **Foundation**: work, such as logging or an asset inventory, that other initiatives depend on.
- **Dependency**: work that must finish before another initiative can start.
- **Initiative**: a defined piece of work with an owner, a checkable outcome, a cost and a date.
- **Constraint**: a limit on what can be done and when, such as budget, staffing or a change freeze.

## Lesson 2: Budget and business cases

Priya's roadmap lists a managed detection service. It costs real money, and the finance director has three other requests on the same desk: a new warehouse scanner system, a salary review and a replacement for the aging delivery-tracking app. Security competes with every other team for the same budget, and the people deciding are not security specialists. A **business case** is the written argument that makes the decision easy: what you want, why it matters in the business's own terms, what the alternatives are, and what happens if the answer is no. By the end of this lesson you should be able to write one that a finance director can approve or reject on its merits.

### What a business case contains

A business case answers six questions in this order. What is the **problem**? What do you **propose**? What **options** did you consider, including doing nothing? What will each option **cost**? What **benefit** does the organisation get? What are you **assuming**? A reader should be able to find each answer in a few seconds.

Start with the problem, stated in the business's terms and backed by evidence from your own organisation. "Our antivirus is out of date" is a technical complaint. "Our current antivirus missed two incidents last year; both were found by staff, not by the tool, and one took four days to contain" is a problem the finance director can weigh. Use your own incident records, audit findings and customer contract requirements. If you do not have local evidence, say so, and cite published industry reports by name rather than quoting a number you cannot source.

### Options, including doing nothing

Always present at least three options. The first is **do nothing**, with its honest consequences: the risk stays where it is, which is a choice the business is allowed to make once it understands it. The second is a **minimum** option that closes the worst of the gap cheaply. The third is the **recommended** option, and sometimes a fourth, a **stretch** option, for if money turns out to be available.

Giving options does two things. It shows you have thought about alternatives rather than falling for one product. And it hands the decision to the people who own the budget, with the trade-offs laid out: what each choice leaves uncovered. A single "approve this or else" proposal pushes an executive toward saying no.

### Counting the whole cost

Cost has two parts. **One-off cost**, sometimes called capital cost, covers licences bought up front, hardware and the project work to get it running. **Running cost** covers subscriptions, support, training and, most often forgotten, the staff time to operate the thing. A tool that costs 40,000 to buy and half a person's time to run is not a 40,000 tool. Finance teams usually want the **total cost over three years**, who pays (which team's budget), and when the money is spent, so give those figures in the proposal.

### Describing the benefit honestly

Benefit usually comes in four forms. The main one is **risk reduction**: a lower chance or a smaller impact of a bad event. The others are **avoided cost** (for example, one fewer manual task), **meeting a requirement** (a contract or regulation that demands the control) and **enabling revenue** (a customer that will only sign if you hold a particular audit report).

To express risk reduction in money, security teams use a simple idea called **annualised loss expectancy**: how often you expect an event per year multiplied by what it costs each time. If you estimate a ransomware event once every ten years, which is 0.1 a year, costing 800,000 in lost trading and recovery, the expected annual loss is 80,000. A control that halves the likelihood is then worth roughly 40,000 a year in reduced risk. The arithmetic is simple, and so is the trap: both inputs are guesses. Show them as ranges, say who produced them and what they are based on, and invite finance to challenge them. Never invent statistics. A number you cannot source and defend destroys the credibility of the whole case, and executives notice inflated claims.

### Writing for the reader

Keep the case to one or two pages with the recommendation at the top, then the support below. Use the finance team's language: total cost, payback, who pays. Avoid fear. "We could be hacked tomorrow" is true of everyone and persuades nobody; "two of our three largest customers require a monitored detection capability in their contracts" is a reason with a name on it.

Finally, agree in advance how success will be measured, for example "mean time to detect an incident falls from days to hours". A business case that promises a measurable result and then reports it makes the next request easier.

### In practice

Priya's one-page proposal for the managed detection service:

```text
Proposal: Endpoint detection and response (EDR) for 450 laptops and servers
Problem:  Current antivirus missed two incidents last year; staff found both,
          one took four days to contain.
Options:  A) Keep current tool            Cost: 0      Risk: unchanged
          B) EDR run by our own team      Cost: 62,000 a year plus half a person
          C) EDR with a managed service   Cost: 95,000 a year, 24x7 monitoring
Recommend: C. We have no night cover, and ransomware is often launched out of hours.
Benefit:  Faster detection, lower likely loss, meets two customer contract clauses.
Success measure: median time to detect falls to under 8 hours within 6 months.
Assumptions: figures are estimates, reviewed with finance, and re-checked at renewal.
```

She also sends a second table to finance showing three-year cost for each option, because finance asked for it by name.

### Common mistakes
- Using fear instead of evidence. Executives notice inflated claims and discount everything that follows.
- Showing the purchase price but not the staff time and support needed to run the tool.
- Asking for money without saying what the organisation gets, or how you will show that it worked.
- Offering only one option, so the only choices are yes and no.

### Key ideas
- A business case states the problem, the proposal, the options (including doing nothing), the cost, the benefit and the assumptions.
- Back the problem with your own evidence, in the business's terms.
- Cost is one-off spend plus running cost, including staff time; finance wants a three-year total.
- Benefit is mainly risk reduction, but also avoided cost, meeting requirements and enabling revenue.
- Expected annual loss is likelihood per year multiplied by impact; the inputs are estimates, so show ranges and assumptions and never invent figures.
- Offer options and a measure of success you will report on later.

### Key terms
- **Business case**: a written argument for a spending decision.
- **One-off cost**: spend paid once, such as licences, hardware or project work.
- **Running cost**: ongoing spend, including subscriptions, support and the staff time to operate a tool.
- **Expected annual loss**: likelihood per year multiplied by impact if the event happens.
- **Options analysis**: comparing alternatives, including doing nothing.
- **Success measure**: a number you agree in advance to report to show the spend worked.

## Lesson 3: Maturity models and measuring progress

Six months into her roadmap, Priya is asked a deceptively simple question by the chief executive: "Are we more secure than we were?" "Yes" is not an answer, because the next question is "by how much, and compared with what?" To answer, she needs two tools. A **maturity model** describes stages of capability, so she can say where each area of security stands and where it should be. **Metrics** are numbers measured the same way every month, so she can show movement. This lesson explains how to use both without fooling yourself or the board.

### What a maturity model is

A maturity model rates how well something is done, not just whether it exists. Take incident response. At the lowest level it depends on whoever happens to be on shift, with no written steps. At a higher level there is a written plan that people have read. At a higher level still, the plan is tested, its results are measured, and the lessons feed back into improvements. The model gives each stage a name so that you can say "incident response is at level 2" and everyone knows what that means.

A typical generic scale runs from **ad hoc** (done by individuals, differently each time), through **defined** (written down and followed), then **managed** (measured and checked), to **optimised** (continually improved using what the measurements show). Real models word these differently, so always use the exact definitions of the model you have chosen rather than the labels from memory.

### Models you will meet

Three published sources are common in security programmes, and each answers a slightly different question.

The **NIST Cybersecurity Framework (CSF) 2.0** organises security outcomes under six functions: Govern, Identify, Protect, Detect, Respond and Recover. It also describes four **implementation tiers** (Partial, Risk Informed, Repeatable and Adaptive) that describe how rigorous an organisation's risk management practice is. NIST describes them as a progression from informal, ad hoc responses to agile, risk-informed and continuously improving ones, and says moving to a higher tier is encouraged when risks or mandates are greater or when a cost-benefit analysis shows it is feasible and worthwhile. So a higher tier is not automatically the goal for every organisation: choose the tier the risk justifies and use it to start a conversation, not as a scoreboard.

The **CIS Critical Security Controls** list prioritised safeguards, and version 8.1 groups them into three **implementation groups**. Group 1 is the essential hygiene for any organisation with limited resources, and the groups above it add safeguards for larger or more exposed organisations. A 400-person company without a dedicated security team normally starts with group 1 and works up.

The **Cybersecurity Capability Maturity Model (C2M2)** was developed with the US energy industry and is published by the US Department of Energy, and it was written for energy and critical infrastructure. It groups practices into domains and rates each of its ten domains with a **maturity indicator level** from 0 (practices not performed) to 3 (managed). Even if you are not in energy, its structure shows how a domain-by-domain maturity assessment is built.

You do not need all three. Pick one that fits your sector and size and keep using it. Changing models every year makes it impossible to show progress.

### Choose a target, not just a score

Higher is not automatically better. Reaching the top level in every area costs far more than most organisations should spend, and some areas simply do not carry enough risk to deserve it. For each area, choose a **target level** based on the risk and on what the business can afford. Harbourlight might decide that incident response and backups need level 3 because a ransomware outage would stop trucks, while physical security at its one office is fine at level 2.

The gap between current and target is the useful number. It tells you where to spend, and it feeds straight into the roadmap from lesson 1. An area where the current level already equals the target needs maintenance, not new money.

### Scoring with evidence

Self-assessment is easy to inflate. People rate their own area optimistically, and a policy that exists is easily mistaken for a control that works. Protect the scores in three ways. Require **evidence** for each rating: a document, a log, a test result, a screenshot with a date. Score what operates today, not what is planned. And have someone **independent of the area** review the ratings, whether that is a colleague from another team, internal audit or an outside assessor.

For example, Harbourlight's logging team rates itself at level 3 ("managed") because logs are collected. The reviewer asks for evidence that anyone measures coverage. The team has no list of which servers send logs. The honest score is level 2, and "build a log source inventory" becomes a roadmap item.

### Measuring progress with metrics

A maturity score moves slowly, perhaps once a year. Metrics tell you how things are going each month. Choose a small set and keep it stable. Four groups cover most needs:

| Group | What it tells you | Example metric |
| --- | --- | --- |
| Coverage | How much of the estate a control reaches | Percentage of laptops with EDR installed and reporting |
| Speed | How fast you notice and fix things | Mean time to detect and mean time to respond |
| Hygiene | How well routine duties are done | Percentage of critical patches applied within policy |
| Outcomes | What actually happened | Incidents by severity per quarter |

A good metric has a clear definition, a known data source, an owner and a direction (up is good or down is good). "Percentage of critical patches within 14 days" is a metric; "patching status" is not. NIST SP 800-55 describes how to develop, prioritise and evaluate security measures. A sound habit, whatever the guide you use, is to tie every measure to a goal.

Report **trends**, not single numbers. "MFA coverage is 88%" invites no reaction. "MFA coverage rose from 71% to 88% in a quarter, and the remaining 12% are contractors, due in Q4" shows direction and a plan. Beware of metrics that reward the wrong behaviour: counting "alerts closed" encourages closing alerts quickly rather than correctly.

Above all, keep the method stable. If you change how you count coverage, say so and restate the earlier numbers. A score that rises only because the ruler changed is not progress, and the first auditor who spots it will doubt everything else.

### In practice

Priya's first assessment table for the board pack:

```text
Area               Current  Target  Evidence
Asset inventory    2        3       CMDB covers servers, not laptops
Logging            2        3       Log sources not listed; coverage unmeasured
Incident response  2        3       Plan exists, never tested
Vendor risk        1        2       No vendor reviews done
```

The gaps (1 for each of the first three, and 1 for vendor risk) go straight into the next roadmap review, and each has a named piece of evidence she can show if challenged.

### Common mistakes
- Chasing a high score for its own sake instead of the risk it addresses.
- Changing the model or the scoring method each year and then claiming progress.
- Counting a control as mature because a policy exists, with no evidence it operates.
- Tracking dozens of metrics nobody reads instead of a handful the leadership uses.

### Key ideas
- A maturity model describes stages of capability, so you can say where an area is and where it should be.
- NIST CSF 2.0, the CIS Controls and C2M2 are common starting points; pick one that fits and keep using it.
- Set a target level per area from risk and cost; the gap between current and target feeds the roadmap.
- Score with evidence and get an independent review.
- Metrics fall into coverage, speed, hygiene and outcomes; each needs a definition, a data source and an owner.
- Report trends, and keep the method stable so a change in score reflects a real change.

### Key terms
- **Maturity model**: a staged description of how well a capability is performed.
- **Target state**: the maturity level chosen as right for the organisation's risk.
- **Implementation tier**: in NIST CSF, a description of how rigorous an organisation's risk management practice is.
- **Implementation group**: in the CIS Controls, a set of safeguards matched to an organisation's size and risk.
- **Metric**: a measurement used to track a result over time.
- **Trend**: how a metric changes across reporting periods.
- **Evidence**: a document, log or test result that proves a rating.

## Lesson 4: Hiring and running a team, and on-call health

Harbourlight's security team is three people. Dev handles detection and alerts, Mara looks after identity and access, and Tomas is a junior analyst who started in the autumn. Dev is on call every second week, has not taken a full holiday in a year and is the only person who understands how the logging pipeline works. Priya's roadmap depends on these three. If Dev resigns, the programme loses a large share of its knowledge in a single afternoon. A security team is its people, and keeping them skilled, rested and engaged is part of the leader's job, not a soft extra. This lesson covers hiring, onboarding, growth and the health of the on-call rota.

### Hiring for the work in front of you

Begin with the work, not a job title. Look at the roadmap and ask what skills the next 12 months actually need. If the big items are central logging and detections, hire someone who can work with log data and a SIEM. If they are identity projects, hire for identity.

Write a job description with real requirements. A long list of certifications that nobody on the team holds, or five years of experience in a tool that is three years old, discourages good candidates, and can quietly exclude people who would do the job well. Separate what is **essential** from what is **useful to learn**. For junior roles, hire for fundamentals and curiosity: someone who understands how networks and operating systems work and likes taking things apart will learn your tools. Tools can be taught in weeks; the habit of investigating cannot.

Interview with a **structured** approach: the same questions for every candidate, scored against the same criteria, plus a short practical exercise such as reading a small set of log lines and saying what they suggest. This makes comparison fair, reduces the pull toward hiring someone just because they are easy to talk to, and tells you more about how a person thinks than a list of tools they have used. Involve people from outside the security team, such as IT or HR, to check how the candidate works with others. Follow your local employment rules and your HR team's process throughout.

### Onboarding

The first week sets the tone. A new analyst needs access to the systems they will use, a tour of the tools, the escalation process (who to call about what), and a first small task they can finish. Name a **buddy**, a colleague who answers questions and checks in daily. Without one, new hires wait quietly for access and guess at unwritten rules. Keep an onboarding checklist and let each new person correct it, since they see the gaps the team has stopped noticing.

### Growth and cover

People stay where they are learning. Give each person a development plan: skills they want, time set aside for training and lab work, and a visible path such as analyst, senior analyst and lead, or a technical path next to the management one. Rotate people through detection, response and engineering where you can, because a team where each person knows only one area is fragile.

Fragility is the real risk behind Dev's situation. A **single point of failure** is a person whose absence stops a process. Reduce it with documentation, pairing on tasks and cross-training. Test it by asking: if this person were away for a month, what would break? Fix the answer.

### Alert fatigue

Analysts who face hundreds of alerts a shift, most of them false, stop treating alerts as important. This is **alert fatigue**, and it causes real misses, since the true positive is buried in noise. Track two figures: alerts per analyst per shift, and the proportion closed as false positives. A high rate means the detection rules need tuning (module 36), not that analysts should work harder. Retire or tune the rules that produce the most noise first, because that frees the most time.

### Keeping on-call fair and survivable

If alerts can arrive outside working hours, someone has to be reachable. An **on-call rota** names that person, and a few simple rules keep it humane:

1. Rotate fairly, with enough people that nobody is on call more often than the team agreed, for example one week in four rather than one in two.
2. Give time off after a night of interrupted sleep. A person who handled an incident at 3 a.m. should not be at full duty at 9 a.m.
3. Require a **handover**: notes on open issues and anything unusual, passed to the next person in writing.
4. Publish a clear escalation path, so the person on call knows who to wake and when, instead of carrying every decision alone.
5. Compensate on-call time in line with local law and company policy; this is for HR and legal to set, and it varies by country.

Review the numbers monthly with the team and treat bad numbers as faults to fix in the system, not in the people. If one person is paged far more than the others, ask why: it is usually a rota with too few people on it, or one noisy system that only that person knows how to quiet. Both are problems you can solve by adding cover or fixing the source, and both get worse if you wait.

### Blameless reviews and noticing burnout

After an incident, run a **blameless review**: ask what happened and which process or control would have helped, not who is at fault. If people fear blame, they hide mistakes and near misses, and the organisation loses the very information that would let it improve. Blameless does not mean consequence-free for repeated disregard of rules; it means the first question is about the system.

Watch for early signs of **burnout**: more sick days, cynicism, missed handovers, disengagement in meetings and resignations. Ask directly and regularly in one-to-one meetings, and act on what you hear, by moving work, adding cover or pushing back on demands.

### In practice

Each month Priya checks four figures with the team:

```text
Metric                           This month  Target
Pages outside working hours      14          under 10 per person
Alerts closed as false positive  62%         under 40%
Handover notes completed         90%         100%
Overtime hours per analyst       11          under 8
```

The false-positive figure is the clue: 62% of alerts are noise. She asks Dev which three rules cause most of them, schedules a week to tune those, and recruits Tomas into the on-call rota as soon as his training plan allows, so Dev is no longer on call every second week.

### Common mistakes
- Leaving one expert as the only person who can handle an area.
- Treating on-call as free time the business may use at will.
- Rewarding heroics at 3 a.m. instead of fixing what caused the page.
- Writing job descriptions with every certification imaginable, then wondering why nobody applies.

### Key ideas
- Hire from the work the roadmap needs, with honest requirements and structured interviews.
- Onboard with access, tools, the escalation path, a first task and a buddy.
- Give people development plans and rotate them so no one is a single point of failure.
- Alert fatigue is fixed by tuning detections, not by asking analysts to endure more.
- On-call needs a fair rota, time off after night work, written handovers and a clear escalation path.
- Use blameless reviews, and watch for burnout.

### Key terms
- **Structured interview**: an interview using the same questions and scoring for every candidate.
- **Single point of failure**: a person or component whose loss stops a process.
- **On-call rota**: the schedule of who responds to alerts outside normal hours.
- **Alert fatigue**: reduced attention caused by too many low-value alerts.
- **Handover**: passing current context from one shift or person to the next.
- **Blameless review**: a post-incident review focused on process, not fault.
- **Burnout**: lasting exhaustion and disengagement caused by sustained overload.

## Lesson 5: Working with audit, legal and the board

A security leader is accountable to people who are not security specialists. Auditors check whether the controls work. Lawyers say what the law and the contracts require. The board of directors oversees the company and decides how much risk it will accept. None of them wants a lecture on firewalls; each needs something specific from you, and each can make your year easier or harder. Priya meets all three within her first quarter at Harbourlight, and the relationships she builds before anything goes wrong decide how well things go when something does. After this lesson you should know what each group needs and how to work with them.

### Audit: evidence, not argument

**Internal audit** is an independent team inside the organisation that tests whether controls work. **External audit** is done by an outside firm, often for a customer contract or a standard such as ISO/IEC 27001 or SOC 2 (module 79). Both ask the same underlying question: show me.

Treat auditors as partners. Agree the **scope** early so no one is surprised: which systems, which period, which controls. Give clear evidence promptly, the kind described in module 79: a configuration export, a dated screenshot, a ticket showing a review was done. When a finding arrives, resist the urge to argue. If the finding is wrong, show the evidence; if it is right, write a response that names an **owner**, an action and a date, and track it to closure. Auditors read the follow-through at the next visit. Never hide a weakness, because a gap you disclosed is a finding, and a gap you concealed that they discover is a question about your honesty.

### Legal and privacy counsel: before the incident, not during

Lawyers tell you what you must do and by when. Contracts with customers may require you to notify them within a set time of a security incident. Privacy laws may require telling a regulator and the people affected. Evidence may need to be preserved properly in case of a dispute. **Privilege** is legal protection that can apply to communications with a lawyer, and it can be lost by careless sharing. For this reason, many organisations have counsel direct sensitive investigations, so a draft report with a candid assessment is not later forced into the open. Whether privilege applies depends on the country and the facts, so take advice from your own counsel rather than assuming.

Know your **notification clocks** before an incident. Under the EU General Data Protection Regulation, Article 33, a controller must notify the supervisory authority of a personal data breach without undue delay and, where feasible, not later than 72 hours after becoming aware of it, unless the breach is unlikely to result in a risk to people's rights and freedoms. If notification comes later, the notice must explain the delay. Other laws, sector rules and contracts set their own clocks, some shorter. The wrong time to find out which apply to Harbourlight is at 2 a.m. on day one of a breach.

The practical step is simple: sit down with counsel and communications in advance and write down who is called, who approves what, what the clocks are and who speaks to regulators, customers and the press. Exercise it in a tabletop (module 77).

### The board: oversight, not operations

The board's role is **oversight**. It does not run security; it checks that management understands the risks, has a sensible plan and is accountable for results. Many board members are not technical, and they have limited time. Give them what they need to ask good questions and make decisions:

- The top few risks, in business terms, with how they are changing.
- A small set of metrics as trends (lesson 3), with a sentence on what each means.
- Significant incidents, what they cost and what was learned.
- Progress on the roadmap, including what slipped.
- The decisions you need from them, such as approving funding or accepting a risk.

Use a consistent one-page format so members learn to read it. Replace jargon with plain words: "an attacker could have taken control of every laptop" says more than "domain compromise". And bring bad news early; the board that hears about a problem from you can help, and the board that hears about it from a newspaper cannot.

### Honesty about uncertainty

Auditors, lawyers and directors all make decisions based on what you tell them, so accuracy matters more than polish. If you are not certain of a figure, say how sure you are and what you are doing about it. "We believe MFA coverage is 92%; we are verifying the remaining accounts and will confirm next week" earns more trust than a confident number that proves wrong. This applies equally in an incident: "we have confirmed X, we suspect Y, we do not yet know Z" is a complete and honest status.

### Agreeing who speaks

Regulators, customers and the media should hear from named, prepared people. If the first analyst to answer the phone speaks to a journalist, the company may say something wrong, premature or legally damaging. Agree in advance who the spokespeople are, who approves statements, and what everyone else says. A short, polite line is enough: "I'm not able to comment; please contact the communications team." Put that line, and the names and phone numbers of the spokespeople, in the incident plan, and rehearse it in the tabletop exercise so it is automatic when the real call arrives.

### In practice

A one-page quarterly board summary from Priya:

```text
Security update: Q3
Top risks:   1) Ransomware  2) Third-party data exposure  3) Account takeover
Trend:       MFA coverage 88% (was 71%); critical patches on time 94% (was 89%)
Incidents:   1 medium (phishing, contained, no data lost)
Roadmap:     4 of 5 Q3 initiatives complete; backup test moved to Q4 (staff shortage)
Decisions:   Approve funding for the managed detection service (business case attached)
```

Before the next incident, she also books a 45-minute call with legal and communications to confirm contacts, approval steps and notification deadlines, and files the one-page result where the on-call analyst can find it.

### Common mistakes
- Meeting legal for the first time in the middle of a breach.
- Giving the board raw technical metrics with no explanation of what they mean.
- Arguing with an audit finding instead of agreeing a fix and tracking it.
- Letting whoever is nearest speak to the media or a regulator.

### Key ideas
- Auditors test whether controls work; give evidence promptly, agree scope early and respond to findings with an owner and a date.
- Legal and privacy counsel set obligations and may direct sensitive investigations; involve them before an incident.
- Know notification clocks in advance; GDPR Article 33 expects notice to the supervisory authority without undue delay and, where feasible, within 72 hours of becoming aware of a breach.
- The board oversees rather than operates; give it top risks, metric trends, incidents, roadmap progress and the decisions you need.
- Be candid about what you do not yet know.
- Agree in advance who speaks to regulators, customers and the press.

### Key terms
- **Internal audit**: an independent function inside the organisation that tests controls.
- **External audit**: an assessment by an outside firm, often required by a customer or standard.
- **Scope**: the systems, period and controls an audit covers.
- **Privilege**: legal protection that can apply to communications with counsel.
- **Breach notification**: the duty to tell regulators or affected people about certain incidents.
- **Board oversight**: the board's responsibility to supervise, not run, risk management.
- **Notification clock**: the deadline set by law or contract for reporting an incident.
