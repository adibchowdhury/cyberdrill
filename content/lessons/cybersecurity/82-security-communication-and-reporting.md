# Module 82: Security Communication and Reporting

Good security work that nobody understands does not get funded, followed or acted on. Defenders spend much of their time explaining: to a director who must decide on a budget, to a manager who must fix a finding, to a board that is accountable for risk. This module covers how to fit a message to its audience, how to choose metrics that mean something, how to write clear incident and risk reports, how to build honest dashboards, and how to present and answer questions. It builds on risk assessment (module 78), compliance (module 79) and the incident response lifecycle (module 66). Examples use invented names and figures.

## Lesson 1: Know your audience

The same facts need different words for different readers. Start with who is reading and what they must decide.

### Key ideas
- **Audience** means the people who will read or hear your message, and what they need from it. Ask: what do they already know, what decision or action do I want from them, and how much time will they give me?
- **Executives and the board** care about business impact, risk they are accountable for, cost and decisions needed. They do not need protocol detail.
- **Managers** care about what their team must do, by when, and what happens if it slips.
- **Technical staff** need exact detail: affected systems, indicators, commands and steps to fix.
- **All staff** need short, plain instructions: what to do and who to tell.
- Lead with the conclusion, then the evidence ("bottom line up front"). A reader who stops after two sentences should still know the point.
- Use plain language. Explain or avoid jargon; "attackers could read customer data" beats "unauthenticated access via an exposed API".
- Say what you want. Every report should end with a decision, an approval or a named action, not just information.

### In practice
Take one finding, an unpatched internet-facing server, and write it three ways:

- Board: "One customer-facing system is missing a critical fix. If attacked, customer data could be exposed. We need approval for a one-hour maintenance window this weekend."
- Manager: "Web team: patch the server by Friday. The fix is tested. Tell me if the window clashes with a release."
- Technical: "Server `web-02` (documentation address 192.0.2.20) lacks the vendor's October update. Apply it, restart the service, then re-scan to confirm."

Same fact, three audiences, three lengths.

### Common mistakes
- Writing one report for everyone, which suits nobody.
- Opening with background and burying the request on page three.
- Using fear to get attention. Overstating risk costs you trust the next time.
- Leaving out what you want the reader to do.

### Key terms
- **Audience**: the people a message is written for.
- **Bottom line up front**: putting the conclusion and request first.
- **Stakeholder**: anyone affected by or responsible for the security outcome.
- **Business impact**: the effect of a risk on money, operations, customers or legal position.

## Lesson 2: Choosing meaningful security metrics

A metric is only useful if it helps someone decide or act. Counting things because they are easy to count fills reports and teaches nothing.

### Key ideas
- A **metric** is a measurement; a **key risk indicator (KRI)** shows risk rising or falling; a **key performance indicator (KPI)** shows how well a process performs. Be clear which you mean.
- Good metrics are specific, repeatable, tied to a goal and understood by the reader. Ask: "If this number changed, what would we do differently?"
- **Outcome metrics** show results (time to detect, time to contain, number of critical vulnerabilities open past their deadline). **Activity metrics** show effort (scans run, emails blocked). Boards need outcomes; teams use activity to manage work.
- Useful examples for a small organisation: percentage of laptops with disk encryption and current patches; percentage of accounts with multi-factor authentication (MFA); critical vulnerabilities older than 30 days; mean time to detect and respond to incidents; percentage of staff who report simulated phishing (module 80); backups restored successfully in the last test (module 65).
- Use ratios and trends, not raw counts. "Blocked 2 million emails" is meaningless without context; "phishing reaching inboxes fell from 12 to 5 a month" shows a trend.
- Beware vanity metrics and targets that distort behaviour. If staff are rewarded for closing tickets fast, tickets get closed without being fixed.
- State how each number is calculated and where the data comes from, so it can be repeated and challenged.
- Show bad numbers honestly. A metric that always looks green is probably measuring the wrong thing.

### In practice
Pick five measures for a 150-person company and write a definition for each:

| Measure | Definition | Source | Target |
|---|---|---|---|
| MFA coverage | Active accounts with MFA enforced divided by all active accounts | Identity provider report | 100% for staff, admins first |
| Patch currency | Laptops with all critical updates installed within 14 days of release | Endpoint management | 95% |
| Overdue criticals | Critical vulnerabilities open longer than 30 days | Scanner export | 0 |
| Time to contain | Median time from alert to containment | Incident tickets | Under 4 hours |
| Restore test | Last backup restore test passed (yes or no, and date) | Backup log | Within 90 days |

### Common mistakes
- Reporting every number you can collect.
- Changing the definition between months, which breaks trends.
- Hiding a poor result with an average; show the worst group as well.
- Using a metric nobody owns.

### Key terms
- **Metric**: a defined, repeatable measurement.
- **KPI / KRI**: a performance indicator or a risk indicator.
- **Outcome metric**: a measure of results rather than effort.
- **Baseline**: the starting value you compare later results against.

## Lesson 3: Writing clear incident and risk reports

Reports are read later, often by people who were not there, and sometimes by auditors, insurers or regulators. They must stand on their own.

### Key ideas
- An **incident report** records what happened, when, what was affected, what was done and what changes next. It is built from the notes and timeline kept during the response (modules 66 to 69, 76).
- A good incident report has: a short summary, a timeline in a single time zone (UTC is common), impact, cause, actions taken, evidence, lessons learned and an owner and date for each follow-up.
- Separate **facts** (what logs show), **assessments** (what you conclude) and **unknowns** (what you could not establish). Say "we have no evidence that data left the network, but logs for that server only cover seven days".
- Be blameless. Describe what the process or control allowed, not who failed. This keeps people reporting (module 80).
- A **risk report** or register entry names the risk, its likelihood and impact, existing controls, the owner and the treatment: accept, reduce, transfer (for example insurance) or avoid (module 78).
- Keep it short. A one-page summary on top with detail underneath lets readers choose their depth.
- Handle sensitivity: mark reports with their handling level, share them only with those who need them, and avoid putting credentials or personal data in them.
- Legal and regulatory duties can affect wording and timing, for example breach notification deadlines (module 79). Involve the right people before sending an external statement.

### In practice
A skeleton incident summary:

```text
Incident IR-2026-014: Phishing leading to mailbox compromise
Status: Closed   Severity: Medium   Report date: 2026-03-02
Summary: One finance mailbox was accessed after a staff member entered credentials on a fake sign-in page. No payment changes were made.
Timeline (UTC):
 09:12 Phishing email delivered to 4 recipients
 09:40 User entered credentials
 10:05 Unusual sign-in reported by identity alert
 10:20 Account disabled, sessions revoked, password reset
Impact: 1 mailbox, 3 days of mail readable. No evidence of other access.
Cause: Credentials reused without MFA on that account.
Actions: MFA enforced for all finance staff (owner: IT, due 2026-03-09).
```

### Common mistakes
- Mixing speculation with fact.
- Writing a diary of every command when readers need the outcome.
- Naming and shaming an individual.
- Closing a report with lessons but no owners or dates.

### Key terms
- **Incident report**: the record of an incident and its handling.
- **Risk register**: the list of identified risks with owners and treatments.
- **Blameless review**: analysing events by process and control, not by fault.
- **Handling level**: a label showing who may read a document.

## Lesson 4: Dashboards and visual reporting

A dashboard shows a few measures at a glance. Done well it speeds decisions; done badly it is wallpaper.

### Key ideas
- A **dashboard** is a single view of current status. Design it for one audience and one purpose: a board view differs from a SOC wall display.
- Limit it to a handful of measures. If everything is highlighted, nothing is.
- Pick the chart for the question. A line chart shows change over time, a bar chart compares categories, a single number with a trend arrow shows status. Avoid 3D effects and decorative charts.
- Make the target visible. A number is hard to judge until you see what "good" is.
- Use colour carefully: red, amber and green help, but about one in twelve men has colour vision deficiency. Add words or symbols such as "On target" or "Overdue", never colour alone.
- Always label units, time range and data source, and show when the data was last updated. Stale dashboards mislead.
- Keep axes honest. A chart whose axis starts at a high value exaggerates small changes.
- Dashboards complement reports. They show status; a written summary explains what it means and what to do.
- Tools such as SIEM dashboards (module 34), spreadsheets or a business intelligence tool can all do the job. Choose the one your audience already opens.

### In practice
For the board, build one page: five measures, each with the current value, a target, a three-month trend and a one-line comment. Put the "what we need from you" box at the top. For a SOC team, a separate live view shows open alerts by age and severity, since that is what drives their next action.

### Common mistakes
- Filling the screen with every chart the tool can produce.
- Relying on colour alone to show state.
- Showing activity counts with no target or trend.
- Never checking whether anyone uses the dashboard.

### Key terms
- **Dashboard**: a one-page visual summary of current measures.
- **Trend**: how a value changes over time.
- **Target**: the value that counts as good.
- **Data freshness**: how recent the shown data is.

## Lesson 5: Presenting and answering questions

Delivering the message is part of the job. Boards and managers judge your credibility on how clearly you present and how honestly you handle questions.

### Key ideas
- **Structure**: say what you will cover, give the headline, show the few measures that support it, then state the decision or action you need. Aim for a few minutes of content so there is time for discussion.
- **Prepare for the likely questions.** Typical board questions: "Are we secure?", "How do we compare with others?", "What is the worst that could happen?", "What do you need from us?" Write short, honest answers in advance.
- Avoid claiming "we are secure". No organisation can promise that. Say what you measure, where you are strong, where the gaps are and what you are doing about them.
- **Be honest about uncertainty.** "I do not know yet; I will find out and reply by Friday" is a good answer. Guessing is not.
- Translate risk into impact and cost where you can, and give options with trade-offs rather than one demand.
- **Stay calm during incidents.** Give short, regular updates: what we know, what we do not, what we are doing next, when the next update comes.
- Listen to pushback. Questions often reveal the real concern, such as cost, disruption or reputation.
- Follow up in writing: decisions made, actions assigned, owners and dates. Then do what you said, because trust builds from repeated delivery.
- Practise out loud, ideally with a colleague who is not in security.

### In practice
Before the board meeting, rehearse a five-minute talk: one sentence on position, five measures, two risks needing a decision, and a close. Write down three hard questions, such as "Why is MFA not at 100%?", and agree an honest answer ("two legacy systems cannot support it; replacement is scheduled for next quarter, and compensating controls are in place"). After the meeting, send a short note recording what was decided.

### Common mistakes
- Reading slides aloud.
- Using jargon the room does not share.
- Answering a question you do not know with a confident guess.
- Treating the meeting as the end instead of following up.

### Key terms
- **Executive summary**: a short opening statement of position and request.
- **Risk appetite**: how much risk the organisation is willing to accept.
- **Escalation**: raising an issue to a higher level for a decision.
- **Follow-up**: written confirmation of decisions, owners and dates after a meeting.

## Lesson 6: Writing the one-page executive incident summary

During and after a serious incident, executives need one page they can read in two minutes and act on. This lesson brings together audience (lesson 1), clear reports (lesson 3) and honest presentation (lesson 5).

### Key ideas
- The **executive incident summary** is a single page, written for people who will not read more. Its job is to tell leaders where things stand, what it means for the business and what they must decide.
- Use a fixed structure so readers know where to look:
  1. **Headline**: one sentence on the situation and its status, such as "Contained" or "Under investigation".
  2. **Business impact**: which services, customers, data or money are affected, in plain terms, and how many.
  3. **What we know, and what we do not know yet**: separate confirmed facts from assumptions.
  4. **What we have done and what happens next**: the main actions, in order, with owners.
  5. **Decisions needed**: what leaders must approve, with the options, a recommendation and a deadline.
  6. **Legal and regulatory position**: whether a notification clock is running, with the owner (module 74).
  7. **Next update**: the exact time.
- Put the **most important thing first**. Do not tell the story in time order and bury the point at the end.
- Use **plain language and numbers**. Write "about 300 customer records may be affected" rather than "a subset of PII." Give a range if the figure is uncertain, and say why.
- Keep **uncertainty visible**. Label estimates as estimates and state confidence, for example "high confidence the attacker is no longer on the network; investigation of data theft continues."
- **Do not speculate or blame.** Leave out attacker names and causes until evidence supports them, and leave out technical detail that does not change a decision.
- Version and date every summary, and keep earlier ones. They form part of the decision record.

### In practice
- A short example, with invented details:

```text
INCIDENT SUMMARY - v3 - 10 March 2026, 12:00 UTC - Status: CONTAINED, investigation continuing

Headline: Ransomware encrypted the finance file server (FS01) overnight. The spread has been stopped.

Impact: Finance cannot reach shared files; month-end close is delayed by about 1 day.
Customer-facing systems are working. No evidence yet that data left the network.

Known: 1 server encrypted; the infected laptop is isolated; backups are intact (tested 09:30).
Not yet known: how the attacker got in; whether any data was copied out.

Done / next: FS01 isolated 02:40; restore from backup begins 13:00 (owner: IT Ops), done by about 22:00.

Decision needed by 14:00: approve paid overtime for the restore team (recommended) or restore in business hours only.

Legal: counsel is assessing whether personal data is involved; no deadline running yet.
Next update: 17:00 UTC.
```

- Write it, then cut it. Remove every sentence that does not help the reader decide or understand.
- Have a second person read it as a non-specialist. If they cannot explain the page back in two sentences, rewrite it.
- Send it the same way each time, to the same list, at the promised time, even if the message is "no change".

### Common mistakes
- Writing two pages "to be thorough". A longer page is read less.
- Filling it with indicators of compromise, tool names and log excerpts. Put those in the technical report.
- Stating hopes as facts, such as "no data was lost", without evidence.
- Changing numbers between versions without saying what changed and why.
- Forgetting the decision. A summary with no ask is only a news bulletin.

### Key terms
- **Executive incident summary**: a one-page, plain-language update for leaders.
- **Headline**: the opening sentence stating the situation and status.
- **Confidence statement**: a short note of how sure you are of a claim.
- **Decision needed**: the specific approval or choice requested from leadership, with a deadline.
