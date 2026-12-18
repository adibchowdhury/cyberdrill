# Module 65: Security Awareness and Culture

Most breaches involve a person at some point: someone opens a booby-trapped attachment, reuses a password, or approves a request that looks routine. Technical controls (modules 1 to 50) reduce how often that matters, but they cannot remove people from the picture. This module covers what awareness training can and cannot do, how to design short training that people remember, how to run phishing simulations fairly, how to measure behaviour rather than attendance, and how to build a culture in which people report problems quickly instead of hiding them. It builds on email and phishing defence (module 17) and on the incident response lifecycle (module 55). Examples use invented names.

## Lesson 1: What awareness training can and cannot do

Awareness training is one control among many. Knowing what it is good for stops you promising more than it can deliver.

### Key ideas
- **Security awareness** means people know the risks that apply to their job and what to do about them. **Training** is the activity; **behaviour change** is the goal.
- Training works best on a small number of specific, common risks: spotting and reporting phishing, using the password manager and multi-factor authentication (MFA), handling sensitive data correctly, and knowing how to report a problem.
- It works poorly as a lone defence. Even well-trained people make mistakes when tired, rushed or targeted by a convincing message. Technical controls (email filtering, MFA, least privilege, endpoint protection) must catch what people miss. This is defence in depth applied to people.
- Compliance-driven training (an annual slide deck with a quiz) satisfies an auditor but rarely changes behaviour. Frameworks such as ISO/IEC 27001 and the NIST Cybersecurity Framework expect awareness and training to exist; they do not make a bad programme effective.
- Set goals as behaviours you can observe, not as "everyone has completed the course". For example: "more suspicious emails are reported", "fewer people approve MFA prompts they did not start", "fewer sensitive files are shared outside the company".
- Start from your own incidents and risks. If last year's incidents were mostly credential phishing and misdirected email, train on those first.
- Ask who needs different training. Finance staff face invoice fraud, administrators face credential theft, developers face leaked secrets (module 46), executives face impersonation.

### In practice
- Before planning anything, write down three behaviours you want to change and how you would notice the change. Reported-phish counts, helpdesk tickets about lost devices and incident records are all existing data.
- Pair every training topic with a control that backs it up. If you teach "report phishing", make sure a one-click report button exists and someone answers the reports.
- Keep an owner and a budget in mind. A programme with no owner stops after the first quarter.

### Common mistakes
- Promising that training will "fix the human problem". It reduces risk; it does not eliminate it.
- Measuring success by completion rates alone.
- Blaming staff after an incident. Blame teaches people to hide mistakes (see lesson 5).
- Treating awareness as a once-a-year event instead of a steady, light programme.

### Key terms
- **Security awareness**: knowing the risks that apply to your role and the right response.
- **Behaviour change**: people actually acting differently, which is the real goal of training.
- **Defence in depth**: layering controls so one failure does not cause a breach.
- **Human risk**: the part of an organisation's risk that depends on people's decisions and habits.

## Lesson 2: Designing short effective training

People forget long, general courses within days. Short, specific, repeated training is easier to remember and easier to maintain.

### Key ideas
- **Keep it short.** Aim for a few minutes per topic, delivered several times a year, rather than one long session. A single clear message beats ten loosely connected ones.
- **Tell people what to do, not only what to fear.** "Hover over the sender, and if you are unsure, click Report" is more useful than a list of attack types.
- **Use their own work.** Examples from the payroll team's invoices or the helpdesk's password resets land better than generic stock stories. Use invented names and data if you must show a realistic message.
- **Mix formats.** Short videos, a one-page guide, a team discussion, a poster at the printer and a message from a manager all reach different people. Check that every format is accessible: captions on video, readable text, and no reliance on colour alone.
- **Make the safe action easy.** Training that asks people to remember a long procedure fails. A report-phishing button, a password manager and single sign-on turn the right action into the default.
- **Repeat and space it out.** Revisiting a topic after a few weeks helps people retain it. A yearly calendar might put one topic in each quarter: phishing, passwords and MFA, data handling, travelling and remote work.
- **Onboarding matters.** New starters see the most unfamiliar processes and are targeted by "message from the new CEO" scams. Give them a short security briefing in their first week and a clear way to ask questions.
- **Role-based training.** Give administrators, finance and executives a short extra module on the threats aimed at them.

### In practice
A simple year plan for a 200-person company might look like this:

| Quarter | Topic | Format | Backed by |
|---|---|---|---|
| 1 | Spotting and reporting phishing | 5-minute video, report button demo | Report button, mailbox triage |
| 2 | Passwords, MFA and approval fatigue | One-page guide, team talk | Password manager, MFA enforced |
| 3 | Handling sensitive data and sharing | Short scenario quiz | Data classification (module 49) |
| 4 | Working away from the office | Poster and email reminder | VPN, device encryption (module 50) |

Add a one-off onboarding session and extra modules for finance and administrators.

### Common mistakes
- Making the course so long people click through to the end without reading.
- Using fear and shocking stories instead of clear actions.
- Quizzing trivia ("what does the acronym stand for?") rather than decisions ("what would you do with this message?").
- Forgetting staff who do not sit at a desk, who work shifts, or who use a shared device. Plan how they will receive training.

### Key terms
- **Microlearning**: short, focused learning units, usually a few minutes.
- **Role-based training**: extra training for people whose job exposes them to particular threats.
- **Onboarding briefing**: security introduction for new starters.
- **Spaced repetition**: revisiting a topic at intervals to improve memory.

## Lesson 3: Phishing simulations done fairly

A phishing simulation sends staff a harmless, realistic fake message to test whether they report it. Done well, it gives practice and data. Done badly, it damages trust.

### Key ideas
- **Get permission first.** Run simulations only against your own organisation, with written approval from management and HR, and check local employment and privacy rules. Tell staff in your policy and training that simulations happen, without announcing dates.
- **Use a purpose-built platform or your email security tool's simulation feature,** and send only to your own users. Never use real malware or real credential harvesting you cannot control. Never imitate attacks on systems you do not own.
- **Pick fair lures.** Test the kinds of messages real attackers send: a package delivery notice, a shared-document request, a password-expiry alert. Avoid lures that exploit real distress, such as fake pay rises, bonuses, layoffs, health scares or family emergencies. They anger staff and teach nothing useful.
- **Match difficulty to the audience and increase it gradually.** Start with obvious clues so people learn what to look for, then include subtler ones. Rate each simulation (for example easy, medium, hard) so you can compare results over time.
- **Teach at the moment of the click.** If someone clicks, show a short, friendly page: here is what to look for, here is what to do next time. Do not shame them.
- **Keep individual results private.** Report group results by department or role, never a "wall of shame". Do not use one click as grounds for discipline, except in rare, previously stated cases of repeated deliberate disregard handled by HR.
- **Reward reporting.** The headline result is how many people reported the message, and how quickly.
- **Handle the real alert.** A simulation message that gets reported must be reported exactly as a real one would, so also test your triage process. Tell the security team, helpdesk and any managed provider in advance so they do not escalate it as a real incident.
- **Accessibility and wellbeing.** Check that simulations and landing pages work with screen readers and do not cause unnecessary distress.

### In practice
- Plan a simulation as a short document: goal, audience, lure, difficulty, send window, who is informed, what the landing page says, how reports are handled, and how results will be shared.
- Ask for a sample email header review: the mail system should deliver the simulation (allow-listed by sending address or header), and the report button should still work on it.

### Common mistakes
- Treating the click rate as the only number, and celebrating a low rate that comes from easy lures.
- Naming and shaming individuals, which drives people to stop reporting.
- Using painful lures (bonus, redundancy, medical results).
- Running simulations without telling the helpdesk, so they spend a day investigating a fake.
- Sending simulations to customers or anyone outside the organisation.

### Key terms
- **Phishing simulation**: an authorised, harmless fake phishing message sent to staff for training and measurement.
- **Lure**: the story or pretext of a phishing message.
- **Landing page**: the page a person sees after clicking a simulated link, used to teach.
- **Report rate**: the proportion of recipients who report the message.

## Lesson 4: Measuring behaviour

If you do not measure, you cannot tell whether the programme works. The trick is measuring behaviour, not activity.

### Key ideas
- **Activity metrics** count what you did: courses sent, completion percentage, emails delivered. They are easy to collect and easy to game, and say little about risk.
- **Behaviour metrics** show what people do: the proportion who report simulated phishing, the number of real suspicious emails reported each month, how many users enrolled in MFA, how many approved an MFA prompt they did not start, how many sensitive files were shared externally.
- **Outcome metrics** link to risk: incidents caused by user error, time from first click to report, and how many credentials were reset after a phishing campaign.
- **Report rate and time to report matter more than click rate.** A culture where 60 per cent of people report within an hour is safer than one with a low click rate and almost no reporting, because a report lets the security team find and remove the message for everyone.
- **Expect noise.** Differences between simulations (lure, timing, department size) can change results more than training does. Compare like with like, use the same difficulty level over time, and avoid conclusions from tiny groups.
- **Set a baseline** before training starts, then measure at fixed intervals. State your target as a trend ("reports within an hour rise from 20 to 50 per cent over the year").
- **Use data to adjust.** If one department reports little, ask why: no button, no time, fear of blame, or no feedback.
- **Respect privacy.** Aggregate data. Be clear about what you collect and why, in line with your privacy policy and local law.
- **Report to leadership in plain terms** (module 67): trend, what you changed, and what you will do next.

### In practice
A small monthly table is enough:

| Measure | Baseline | This quarter | Target |
|---|---|---|---|
| Simulated phish reported (all users) | 18% | 34% | 50% |
| Median time to report | 3 h | 55 min | under 30 min |
| Real suspicious emails reported / month | 22 | 61 | rising |
| Users with MFA enabled | 71% | 92% | 100% |

Treat a rising count of real reports as good news, not a sign things got worse.

### Common mistakes
- Reporting a drop in clicks without showing the reporting rate or the difficulty of the lure.
- Comparing departments unfairly when their roles and email volumes differ.
- Using individual results for ranking or punishment.
- Collecting data you never use.
- Declaring victory from one good quarter.

### Key terms
- **Baseline**: the starting measurement you compare later results against.
- **Click rate**: the share of recipients who followed a link in a simulation.
- **Report rate**: the share who reported the message.
- **Time to report**: how long after delivery someone reports a suspicious message.
- **Leading and lagging indicators**: behaviours that predict risk versus incidents that already happened.

## Lesson 5: Building a reporting culture

Awareness succeeds when people tell you things: a strange email, a lost laptop, a mistake they made five minutes ago. Early reports shorten incidents (module 55) and often prevent them.

### Key ideas
- **Psychological safety is the foundation.** People report when they expect thanks or neutral help, not blame. If the first person to admit a click is humiliated, the next will stay quiet and the attacker gets more time.
- **A just culture** separates honest mistakes from reckless or deliberate behaviour. Honest mistakes lead to learning; only repeated deliberate disregard leads to disciplinary action, handled by HR.
- **Make reporting effortless.** One button in the mail client, one phone number or chat channel, and a clear sentence on the intranet: "Not sure? Report it." Do not demand a long form.
- **Close the loop.** Tell the reporter what happened: "Thanks, that was a real phishing email and we removed it from 40 mailboxes." Feedback proves reports matter and trains people on what real attacks look like.
- **Thank people publicly, in general terms.** Share short stories of good catches (with permission and no names) in newsletters or team meetings.
- **Managers set the tone.** If managers mock mistakes, staff stay quiet. Brief team leads on how to respond when someone says "I think I clicked something".
- **Security champions** are volunteers in each team who answer questions and relay messages. They extend a small security team's reach.
- **Make security a partner, not a police force.** Respond to questions in plain language, avoid jargon, and explain the reason behind a rule.
- **Include everyone, including contractors and temporary staff,** and make sure the process works in the languages and working patterns of your organisation.
- **Learn from near misses.** Run a short, blameless review (module 62) when a report reveals a gap in a control.

### In practice
- Test your reporting path yourself: report a harmless message and see how long it takes to get a reply. If nobody answers within a working day, fix that before encouraging more reports.
- Add a line to onboarding: "If you make a mistake, tell us straight away. You will not be punished for reporting."

### Common mistakes
- Punishing people who click, then wondering why reports dry up.
- Receiving reports and never answering.
- Making the report process slow, formal or hard to find.
- Relying on one yearly campaign instead of a steady message.
- Forgetting leadership: if executives skip training or bypass controls, staff notice.

### Key terms
- **Psychological safety**: the shared belief that speaking up will not lead to blame or embarrassment.
- **Just culture**: treating honest mistakes as learning opportunities while handling reckless behaviour separately.
- **Security champion**: a volunteer who promotes security within their own team.
- **Near miss**: an event that could have caused harm but did not.
- **Closing the loop**: telling a reporter what happened as a result.
