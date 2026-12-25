# Module 80: Security Awareness and Culture

Most breaches involve a person at some point: someone opens a booby-trapped attachment, reuses a password, or approves a request that looks routine. Technical controls (modules 1 to 60) reduce how often that matters, but they cannot remove people from the picture. This module covers what awareness training can and cannot do, how to design short training that people remember, how to run phishing simulations fairly, how to measure behaviour rather than attendance, and how to build a culture in which people report problems quickly instead of hiding them. It builds on email and phishing defence (module 18) and on the incident response lifecycle (module 66). Examples follow an invented firm, Marlowe & Finch Accountants, with 200 staff, and use invented names.

## Lesson 1: What awareness training can and cannot do

Last spring a clerk at Marlowe & Finch received an email that looked like it came from a supplier, asking her to update the bank details for an invoice. She had completed the annual security course three weeks earlier and passed the quiz with full marks. She paid the invoice to the new account anyway, because the message arrived at the end of a long day, used the supplier's real logo and quoted a real invoice number. The money went to a fraudster. The course did not fail because it was bad. It failed because nobody had decided what training is for, what it can reasonably achieve and what else must back it up. This lesson sets those expectations so that you can plan a programme that works.

### What awareness actually means

**Security awareness** means that people know the risks that apply to their own job and know what to do about them. **Training** is the activity: a video, a workshop, a message. **Behaviour change** is the goal: people acting differently from how they did before. Training that ends with people able to recite a definition but still paying the fake invoice has produced knowledge and no change.

The distinction matters because it tells you what to measure. If the goal is knowledge, a quiz is enough. If the goal is behaviour, you need to look at what people do: whether they report a suspicious email, whether they check bank-detail changes by phone, whether they use the password manager. The rest of this module comes back to that difference.

### Where training works well

Training works best on a small number of specific, common risks where a person's decision is the deciding factor. Good examples are spotting and reporting phishing, using a password manager and multi-factor authentication (MFA), handling sensitive data correctly, and knowing how to report a problem. In each, the learner can be told a clear action: forward the email with the report button, never type the password into a page reached from an email link, call the supplier on a known number before changing bank details.

Different people face different threats, so different groups need different emphasis. Finance staff face invoice fraud and fake payment requests. Administrators face credential theft because their accounts are powerful. Developers face leaked secrets in code (module 54). Executives face impersonation, because their names carry authority. A programme that gives everyone the same generic course spends most of its time on things that do not matter to them.

### Where training does not work alone

People make mistakes when they are tired, rushed or targeted by a message designed to be convincing. No amount of training removes that, and a good attacker will craft a message that gets past a careful person on a bad day. So awareness is one layer among several, not the main defence. Email filtering should stop most phishing before anyone sees it, MFA should limit what a stolen password can do, least privilege should limit what a compromised account can reach, and endpoint protection should catch what executes. This is **defence in depth** applied to people: when a person makes the mistake, a control behind them catches it.

At Marlowe & Finch, that would have meant a rule that bank-detail changes need a call-back to a known number, enforced in the payment process, not left to each clerk's judgement. Training taught the clerk to be suspicious; the process would have made the safe action the default.

### Compliance training is not the same as effective training

Many organisations run an annual slide deck with a quiz because an auditor expects it. Standards such as ISO/IEC 27001 and the NIST Cybersecurity Framework expect awareness and training to exist, and NIST SP 800-50 Rev. 1 (2024), "Building a Cybersecurity and Privacy Learning Program", describes how to build one and suggests metrics for evaluating it. None of them make a poor programme effective. A completion report proves that people clicked through, not that anyone will act differently. Use the compliance requirement as the minimum, and build the real programme on top, with the same evidence the auditor sees plus the behaviour figures the auditor does not ask for.

### Setting goals as behaviours

Write goals as things you can observe: "more suspicious emails are reported", "fewer people approve MFA prompts they did not start", "fewer sensitive files are shared outside the company". Start from your own incidents and risks. If last year's incidents were mostly credential phishing and misdirected email, train on those first, because that is where the evidence says the risk is. Pick three behaviours, say how you would notice change, and then design training around them. A goal such as "finance staff phone the supplier on a known number before changing bank details" is useful because the finance manager can check it by sampling payment records, and because it describes the exact action the clerk at Marlowe & Finch skipped.

### In practice

Before planning anything, write down three behaviours you want to change and the existing data that shows them: counts of reported phishing, helpdesk tickets about lost devices, incident records. Pair every training topic with a control that backs it up. If you teach "report phishing", make sure a one-click report button exists and that a named person answers the reports, otherwise people learn that reporting is pointless. Finally, give the programme an owner and a budget. A programme with no owner stops after the first quarter.

### Common mistakes

- Promising that training will "fix the human problem". It reduces risk; it does not eliminate it.
- Measuring success by completion rates alone.
- Blaming staff after an incident. Blame teaches people to hide mistakes (see lesson 5).
- Treating awareness as a once-a-year event instead of a steady, light programme.
- Teaching an action with no control or process behind it.

### Key ideas

- **Awareness** is knowing the risks of your role and the right response; the real goal is **behaviour change**.
- Training works best on a few specific, common risks, tailored by role.
- It is not a lone defence: technical controls and processes must catch what people miss.
- Compliance training satisfies an auditor but rarely changes behaviour.
- Set goals as observable behaviours drawn from your own incidents.
- Give the programme an owner and a budget.

### Key terms

- **Security awareness**: knowing the risks that apply to your role and the right response.
- **Behaviour change**: people actually acting differently, which is the real goal of training.
- **Defence in depth**: layering controls so one failure does not cause a breach.
- **Human risk**: the part of an organisation's risk that depends on people's decisions and habits.

## Lesson 2: Designing short effective training

Priya, the security officer at Marlowe & Finch, inherits the annual course: 45 minutes of slides, 30 questions and a certificate. Most staff click through it on a Friday afternoon. Three weeks later, few could say what it contained. She decides to replace it with something people will remember, because remembering is the point. This lesson explains why short, specific and repeated training works better than one long session, and how to design it so that it fits real work.

### Why short and repeated beats long and rare

People forget most of what they hear in a single long session within days. Memory improves when material is delivered in small pieces and revisited after a gap, a pattern often called **spaced repetition**. A five-minute lesson on one topic, delivered four times a year on different topics and refreshed by reminders, will be remembered better than the same hour of content delivered once. It is also easier to maintain, because updating one short unit costs far less than rewriting a whole course. This style is called **microlearning**: short, focused learning units, usually a few minutes each.

The same logic applies to the message. A single clear action beats ten loosely connected warnings. If the topic is phishing, the whole lesson might come down to one behaviour: when something feels wrong, use the report button.

### Teach actions, not just fears

Many courses spend their time on the scary stories: how much a breach cost, what ransomware does. Fear gets attention but leaves people unsure what to do. Training should tell people the action. "Check the sender's address, and if you are unsure, click Report" is more useful than a list of attack types. Each lesson should end with the same simple question: "what will you do differently on Monday?" A good test of any slide is whether a reader could name something specific they would do differently after seeing it.

Use examples from the learners' own work. A clerk at Marlowe & Finch learns more from a fake supplier invoice that looks like the ones she handles every day than from a generic story about a bank. When you must show a realistic message, build it with invented names and data, never real customers or real staff.

### Make the safe action the easy one

Training that asks people to follow a long procedure from memory will fail, because under time pressure people take the easiest path. The reliable fix is to build the right action into the tools: a report-phishing button in the mail client, a password manager that fills in credentials so nobody invents or reuses them, and single sign-on so there are fewer passwords to manage. When the secure choice is also the convenient one, training only has to explain why. Where convenience cannot be arranged, make the process short and put the steps where the user will see them at the point of need.

### Reaching everyone

A mix of formats reaches different people, and the mix also keeps the message fresh for those who have seen the same video three times: short videos, a one-page guide, a team discussion, a poster by the printer, a message from a manager. Check that every format is accessible: captions on video, readable text, and no reliance on colour alone to carry meaning. Plan for staff who do not sit at a desk, work shifts or share a device, because a course that needs a laptop and a quiet half hour excludes them. A printed card and a five-minute team briefing can reach the warehouse as well as a video reaches the office.

Give new starters a short security briefing in their first week. They face the most unfamiliar processes, do not yet know who normally asks for what, and are a favourite target of "message from the new CEO" scams. A clear way to ask questions in the first weeks is worth more than a long induction document.

Add **role-based training** for people whose jobs expose them to particular threats: a short extra module for finance on payment fraud, for administrators on protecting privileged accounts, for executives on impersonation.

### Building a yearly calendar

A year plan keeps the programme steady and light. One topic per quarter, each taught briefly and backed by a control, spreads the effort for the learners and for the team that runs it. Choose the order from your own risks: a firm that was hit by phishing last year starts there. Leave a gap in the calendar for the unexpected, such as a short alert when a new scam is spreading in your sector, because a timely message about a real threat is remembered far better than a scheduled one. The table below is one example for Marlowe & Finch.

### In practice

| Quarter | Topic | Format | Backed by |
| --- | --- | --- | --- |
| 1 | Spotting and reporting phishing | 5-minute video, report button demo | Report button, mailbox triage |
| 2 | Passwords, MFA and approval fatigue | One-page guide, team talk | Password manager, MFA enforced |
| 3 | Handling sensitive data and sharing | Short scenario quiz | Data classification (module 59) |
| 4 | Working away from the office | Poster and email reminder | VPN, device encryption (module 60) |

Add a one-off onboarding session and extra modules for finance and administrators. Notice that every row names the control that backs the topic. If a topic has no control behind it, ask whether the control should exist before you teach the behaviour.

Test each unit on a few real users before release, and keep the first version modest, because a small programme that runs every quarter beats an ambitious one that stops. Ask them what they would do after watching it. If they cannot say, the lesson is unclear, and no completion statistic will show that.

### Common mistakes

- Making the course so long people click through to the end without reading.
- Using fear and shocking stories instead of clear actions.
- Quizzing trivia ("what does the acronym stand for?") rather than decisions ("what would you do with this message?").
- Forgetting staff who do not sit at a desk, who work shifts, or who use a shared device.
- Teaching a behaviour that the tools make hard.

### Key ideas

- Short, specific, repeated training is remembered better than a long annual course (**microlearning**, **spaced repetition**).
- Tell people what to do, using examples from their own work.
- Make the safe action the easy one with tools such as a report button and a password manager.
- Use several accessible formats and reach people who do not sit at a desk.
- Brief new starters in week one, and add **role-based training** for exposed jobs.
- Plan a yearly calendar and test each unit on real users.

### Key terms

- **Microlearning**: short, focused learning units, usually a few minutes.
- **Role-based training**: extra training for people whose job exposes them to particular threats.
- **Onboarding briefing**: security introduction for new starters.
- **Spaced repetition**: revisiting a topic at intervals to improve memory.

## Lesson 3: Phishing simulations done fairly

Priya wants to know whether her new training works, and a **phishing simulation** gives a way to find out. It is an authorised, harmless fake phishing message sent to staff to give practice and produce data. Done well, it teaches people to spot and report suspicious mail and shows where help is needed. Done badly, it makes staff feel tricked by their own employer, teaches them to distrust the security team and drives reports down. This lesson covers how to run simulations that are safe, fair and useful, and what to do with the results.

### Authorisation and safety first

A simulation imitates an attack, so it must only ever be run against your own organisation, with written approval from management and from HR. Check employment and privacy rules where your staff work, because some countries restrict how employee data may be gathered and used. Your policy and training should say that simulations take place, without announcing the dates, so that nobody can say they were never told.

Use a purpose-built platform or the simulation feature of your email security tool, and send only to your own users. Do not build your own credential-harvesting pages or use real malware, and never imitate attacks against systems you do not own. The simulation should be fully under your control from sending to cleaning up.

### Choosing fair lures

The **lure** is the story or pretext of the message. A fair lure tests the kinds of messages real attackers commonly send: a package delivery notice, a shared-document request, a password-expiry alert, an invoice. These are things people meet every week, so the practice is relevant.

Avoid lures that exploit real distress: fake pay rises or bonuses, redundancy notices, health scares, family emergencies. Real criminals do use these, but a security team that does so to its own colleagues causes anger, harms trust and teaches nothing the milder lures do not. The aim is to improve judgement, not to prove that anyone can be fooled, because everyone can.

Match difficulty to the audience and raise it gradually. Start with obvious clues, such as a mismatched sender address, so that people learn what to look for, then add subtler cues. Rate each simulation (for example easy, medium or hard) so that you can compare results over time. A drop in clicks that coincides with easier lures means nothing.

Think also about how often to send. Simulations every week wear people out and teach them to expect a test in every odd message, which makes them dismiss real ones as tests. One a month or one a quarter per group, at varied times and with varied lures, keeps attention up without turning the exercise into a game of catching the security team out. Vary the sending days and times too, so that the results are not shaped by what staff happen to be doing on the one morning you always send.

### Teaching at the moment of the click

When someone clicks, the moment is a chance to teach. Show a short, friendly **landing page**: "This was a test. Here is what gave it away, and here is what to do next time." Keep the tone helpful. Shaming the person who clicked, or sending a copy to their manager, makes people hide mistakes in real incidents too.

Keep individual results private. Report group results by department or role, never a list of names. A single click is not grounds for discipline. HR may deal with rare cases of repeated, deliberate disregard of clearly stated rules, but that is handled outside the programme and should be agreed in advance.

### Rewarding reporting and testing triage

The most valuable result of a simulation is not the click rate. It is the **report rate**: the share of recipients who reported the message, and how quickly. Each report is also a test of your own process, and it is the part of the exercise most organisations forget to look at. A reported simulation must travel the same route as a real report: the report button, the mailbox, the analyst who reads it, the reply to the reporter. If nobody replies for two days, that is a finding about the process, and it is more important than any click statistic.

Tell the security team, the helpdesk and any managed provider before each campaign, so that they do not escalate a simulation as a real incident or spend a day investigating a fake. The mail system must also deliver it: allow-list the sending address or header, and check that the report button still works on it.

### In practice

Plan every simulation as a short document: the goal, the audience, the lure, the difficulty, the send window, who has been informed, what the landing page says, how reports are handled and how results will be shared. Check landing pages with a screen reader and make sure the text is not alarming. Decide in advance how you will handle the unexpected: a user who forwards the simulation to the whole department with a warning, which is the right instinct and deserves thanks, or a manager who asks for the list of people who clicked, which should be refused, because individual names are not part of the agreement with staff. A message to the team after the campaign, thanking those who reported it and explaining the clues, turns a test into a lesson for everyone, including those who never clicked.

### Common mistakes

- Treating the click rate as the only number, and celebrating a low rate that comes from easy lures.
- Naming and shaming individuals, which drives people to stop reporting.
- Using painful lures (bonus, redundancy, medical results).
- Running simulations without telling the helpdesk, so they spend a day investigating a fake.
- Sending simulations to customers or anyone outside the organisation.

### Key ideas

- Run simulations only on your own organisation, with written approval from management and HR, using a purpose-built tool.
- Choose fair lures, avoid real distress, and raise difficulty gradually.
- Teach at the moment of the click, and never shame people.
- Keep individual results private and report by group.
- The headline result is the **report rate** and time to report.
- Simulations also test your triage process, so inform the team beforehand.

### Key terms

- **Phishing simulation**: an authorised, harmless fake phishing message sent to staff for training and measurement.
- **Lure**: the story or pretext of a phishing message.
- **Landing page**: the page a person sees after clicking a simulated link, used to teach.
- **Report rate**: the proportion of recipients who report the message.

## Lesson 4: Measuring behaviour

After two quarters, Priya's manager asks the obvious question: is the programme working? Priya has a report saying that 97 per cent of staff completed the training, and she knows that number answers a different question. Completion shows that people attended. It does not show that they behave more safely. This lesson explains the kinds of measures, which ones tell you something, how to avoid misleading yourself, and how to report results honestly.

### Three kinds of measure

**Activity metrics** count what you did: courses sent, completion percentage, emails delivered. They are easy to collect and easy to improve, and they say little about risk. A programme could reach 100 per cent completion while nothing changes.

**Behaviour metrics** show what people do: the proportion who report simulated phishing, the number of real suspicious emails reported each month, how many users have enrolled in MFA, how many approved an MFA prompt they did not start, how many sensitive files were shared outside the company. These are closer to the risk, and they respond to training.

**Outcome metrics** link to actual harm: incidents caused by user error, the time from first click to report, the number of credentials reset after a phishing campaign. They matter most, but they are rarer, so they move slowly and can be noisy. A balanced view uses all three, with the weight on behaviour. Behaviour measures are sometimes called leading indicators, because they predict risk, whereas incidents are lagging indicators, because they report harm that has already happened.

### Why reports matter more than clicks

It is tempting to use the click rate as the headline: lower is better. But a low click rate can come from easy lures or from people ignoring email altogether. The report rate and the **time to report** say more. When a user reports a phishing email within minutes, the security team can find and remove the same message from every mailbox before others open it. A company where 60 per cent of people report within an hour is safer than one with a low click rate and almost no reporting, because the second company only discovers attacks that succeed.

For the same reason, a rise in real reported emails after training is good news. It means people are noticing more, not that attackers are sending more.

### Baselines, noise and fair comparison

Before training starts, record a **baseline**: the starting figure for each measure. Without it, no later number has meaning. Then measure at fixed intervals and state targets as trends, for example "reports within an hour rise from 20 to 50 per cent over the year".

Expect noise. A simulation's results depend on the lure, the time of day, the department and the size of the group, and these effects can be larger than the effect of training. A group of 12 people cannot support a conclusion from a change of one person. To compare fairly, use the same difficulty level over time, compare like with like and be cautious about small groups. Departments with different roles and email volumes should not be ranked against each other as if they were equal.

### Using the data

Data is there to adjust the programme. If one department reports very little, ask why before concluding that its staff are careless. The causes are usually practical: no report button in their mail client, no time, fear of blame, or no feedback when they reported before. Each cause has a different fix. Dig into the cause, change one thing, and measure again.

Respect privacy while doing this. Work with aggregated data, be clear about what you collect and why, and keep this in line with your privacy policy and local law. Do not collect data you will never use.

### Telling the story to leadership

Report to leadership in plain terms: the trend, what you changed and what you will do next. A table of four numbers with a sentence of interpretation is better than a dashboard. Be honest about the limits: say which numbers are noisy, and resist declaring victory after one good quarter. Leaders make better decisions when they know how far to trust a figure, and a programme that has been straight about its weak spots is believed when it reports a real improvement. End the report with the one change you intend to make next and what you expect it to move, so that the next report can show whether the change worked.

### In practice

A small quarterly table is enough:

| Measure | Baseline | This quarter | Target |
| --- | --- | --- | --- |
| Simulated phish reported (all users) | 18% | 34% | 50% |
| Median time to report | 3 h | 55 min | under 30 min |
| Real suspicious emails reported / month | 22 | 61 | rising |
| Users with MFA enabled | 71% | 92% | 100% |

Read the table as a story: reporting has nearly doubled and the median time has fallen from three hours to under an hour, so more bad messages are being caught while they are fresh. The real-report count has almost tripled. Treat that as good news, not as a sign that things got worse.

### Common mistakes

- Reporting a drop in clicks without showing the reporting rate or the difficulty of the lure.
- Comparing departments unfairly when their roles and email volumes differ.
- Using individual results for ranking or punishment.
- Collecting data you never use.
- Declaring victory from one good quarter.

### Key ideas

- **Activity metrics** count what you did, **behaviour metrics** show what people do, and **outcome metrics** link to harm.
- Report rate and time to report matter more than click rate.
- Set a **baseline** and measure at fixed intervals, with targets stated as trends.
- Expect noise from lures, timing and group size, and compare like with like.
- Use data to find causes and adjust, and respect privacy.
- Report plainly to leadership, including the limits.

### Key terms

- **Baseline**: the starting measurement you compare later results against.
- **Click rate**: the share of recipients who followed a link in a simulation.
- **Report rate**: the share who reported the message.
- **Time to report**: how long after delivery someone reports a suspicious message.
- **Leading and lagging indicators**: behaviours that predict risk versus incidents that already happened.

## Lesson 5: Building a reporting culture

Back at Marlowe & Finch, the clerk who paid the fake invoice realised her mistake two days later. She hesitated for a whole afternoon before telling anyone, afraid she would lose her job. Those hours mattered: the bank could have recalled the payment more easily on the first day. Every programme from this module depends on what happened in that afternoon. People tell you about problems only if they believe telling is safe. This lesson explains how to build that belief, how to make reporting easy and how to turn reports into learning.

### Why speed of reporting matters

An early report shortens an incident (module 66) and often prevents it. A user who mentions a strange email in the first ten minutes lets the team remove it from every mailbox. A user who admits a click within the hour lets the team reset the password before the attacker uses it. A user who hides it for a day may leave the attacker a day of free access. So the number of problems you catch depends less on how clever your tools are than on how quickly people are willing to speak up.

### Psychological safety and a just culture

**Psychological safety** is the shared belief that speaking up will not lead to blame or embarrassment. It is the foundation. If the first person to admit a click is humiliated, everyone else learns to stay quiet, and the attacker benefits.

A **just culture** puts this into practice. It separates honest mistakes from reckless or deliberate behaviour. Honest mistakes lead to learning: what made the message convincing, which control should have caught it. Only repeated, deliberate disregard of clear rules leads to disciplinary action, handled by HR and not by the security team. People who see this line in practice can tell the difference between "I made a mistake" and "I broke the rules", and report the first without fear. The idea comes from fields such as aviation and healthcare, where hiding errors costs lives and open reporting is what makes systems safer.

### Making reporting effortless

Anything that adds friction reduces reports. Provide one button in the mail client, one phone number or chat channel, and a clear sentence on the intranet: "Not sure? Report it." Do not ask for a long form or require the person to know what kind of problem it is. The user's job is to say "this looks odd", and the analyst's job is to work out what it is. Make the route work on a phone as well, because a warehouse worker or a salesperson on the road will not open a laptop to fill in a form. The simplest route that people will actually use is better than the most complete one that they will not.

### Closing the loop

A report that disappears into silence teaches the reporter that it was pointless. **Closing the loop** means telling the reporter what happened: "Thanks, that was a real phishing email and we removed it from 40 mailboxes." Even "that one was harmless, but good call" helps, because it tells the person where the line is. Feedback also trains people on what real attacks look like, and it is one of the cheapest ways to improve judgement. Thank people in general terms in newsletters or team meetings, sharing short stories of good catches with permission and without names.

### The roles of managers, champions and the security team

Managers set the tone. If a team leader laughs at someone who clicked, the team stops reporting. Brief team leads on how to respond when someone says "I think I clicked something": thank them, tell them how to report it and do not ask who is to blame.

A **security champion** is a volunteer in each team who answers questions and passes on messages. Champions extend a small security team's reach and give colleagues someone they know to ask. At Marlowe & Finch, a champion in the finance team would have been the natural person for the clerk to call.

The security team's own manner matters as well. A team seen as a police force gets fewer reports than one seen as a partner. Answer questions in plain language, avoid jargon and explain the reason behind a rule, because people follow rules they understand. Include contractors, temporary staff and people who work in other languages or shift patterns, so that the process works for everyone.

### Learning from near misses

A **near miss** is an event that could have caused harm but did not: a phishing email that was reported before anyone clicked, or a bank-detail change that was caught on the call-back. Treat them as gifts. When a report reveals a gap in a control, run a short, blameless review (module 77) and fix the control. The reporter, thanked and told what changed, becomes your best advocate. Keep a simple record of near misses with what was caught, by whom and what was changed afterwards, because over a year it shows leaders the value of reporting in concrete terms and shows staff that their reports lead to action.

### In practice

Test your reporting path yourself: report a harmless message and time how long it takes to get a reply. If nobody answers within a working day, fix that before encouraging more reports, because an unanswered report path is worse than none. Add a line to onboarding: "If you make a mistake, tell us straight away. You will not be punished for reporting." Say it to managers as well, and watch whether leaders follow the same rules; staff notice when executives skip training or bypass controls.

### Common mistakes

- Punishing people who click, then wondering why reports dry up.
- Receiving reports and never answering.
- Making the report process slow, formal or hard to find.
- Relying on one yearly campaign instead of a steady message.
- Forgetting leadership: if executives skip training or bypass controls, staff notice.

### Key ideas

- Early reports shorten incidents and often prevent them.
- **Psychological safety** and a **just culture** make people willing to report honest mistakes.
- Make reporting effortless, with one button or number and no long form.
- **Close the loop** by telling reporters what happened, and thank people in general terms.
- Managers set the tone; **security champions** extend the security team's reach.
- Treat **near misses** as learning opportunities and review them without blame.

### Key terms

- **Psychological safety**: the shared belief that speaking up will not lead to blame or embarrassment.
- **Just culture**: treating honest mistakes as learning opportunities while handling reckless behaviour separately.
- **Security champion**: a volunteer who promotes security within their own team.
- **Near miss**: an event that could have caused harm but did not.
- **Closing the loop**: telling a reporter what happened as a result.
