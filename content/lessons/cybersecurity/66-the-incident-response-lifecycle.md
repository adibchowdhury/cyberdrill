# Module 66: The Incident Response Lifecycle

When something goes wrong at 2 a.m., a team with a plan acts in minutes and a team without one argues about who is in charge. **Incident response (IR)** is the planned way an organisation notices, handles and learns from security incidents. This module covers what counts as an incident, the lifecycle most teams follow, roles and contacts, severity levels, and how to write and test a plan. It teaches the defender's side only. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24).

## Lesson 1: What an incident is

Not every alert is an incident, and not every incident starts with an alert. Knowing the difference decides how much work you create and how fast you move.

### Key ideas
- An **event** is any observable occurrence in a system or network: a login, a blocked packet, a file change. Most events are harmless.
- A **security incident** is an event, or a set of events, that actually or potentially harms the confidentiality, integrity or availability of information or systems, or that violates security policy. NIST SP 800-61 describes an incident as a violation or imminent threat of violation of policies or standard security practices. The CIA triad from module 1 is the measure: ask which of the three is at risk.
- Examples of incidents: ransomware on a file server, a phished account sending spam, a laptop with customer data lost on a train, an admin account used from an unexpected country, a public storage bucket exposing files.
- **Triage** is the first quick decision on an alert: false alarm, event to watch, or incident to declare. Declaring an incident starts the plan, the clock and the record.
- A **breach** is a narrower word: an incident where data was accessed or taken by someone who should not have it. Some laws attach deadlines to breaches (module 79), so the wording matters.

### In practice
- Write a one-paragraph definition into your plan so staff do not guess. A useful test is: "Did something happen, or might it have happened, that affects our data, systems or service, and needs a coordinated response?"
- Give staff an easy way to report problems, such as a shared mailbox and a phone number. Many incidents are first noticed by a user who says "this looks odd".
- Keep a log from the first minute: time, who said what, what was seen, what was done.

### Common mistakes
- Declaring everything an incident, which buries the team, or declaring nothing until it is obvious and already serious.
- Treating a single alert as the whole story. One suspicious login may be the visible part of a wider compromise.
- Hiding an incident out of embarrassment. Late reporting makes every incident worse.

### Key terms
- **Event**: any observable occurrence in a system or network.
- **Incident**: an event that harms, or threatens, security or breaks policy.
- **Triage**: the first quick decision about what an alert is and how urgent it is.
- **Breach**: an incident in which data is accessed or taken by someone not authorised.

## Lesson 2: The lifecycle: preparation, detection, containment, recovery

Most incident plans follow the same shape, because the work really does go in this order, with loops back.

### Key ideas
- NIST SP 800-61 Revision 2 (2012) gave the classic four-phase lifecycle: **preparation**; **detection and analysis**; **containment, eradication and recovery**; and **post-incident activity** (lessons learned). Many teams still use these names. Revision 3 (2025) reorganises incident response around the functions of the NIST Cybersecurity Framework 2.0, treating it as part of overall risk management, but the same activities remain.
- **Preparation** happens before anything goes wrong: the plan, the people, logging and monitoring (modules 30 and 34), backups (module 65), tools, contact lists and training.
- **Detection and analysis** is noticing something is wrong, confirming it and working out the scope: what is affected, how it got in, and what the attacker has done. MITRE ATT&CK helps describe what you find in common terms.
- **Containment** stops the damage spreading. **Eradication** removes the cause: malware, bad accounts, the vulnerability used. **Recovery** returns systems to normal service and watches them closely. Module 67 covers these in depth.
- **Post-incident activity** is a review soon after: what happened, what worked, what to change. It feeds back into preparation, so the lifecycle is a cycle, not a line.

### In practice
- Draw the cycle on one page and put it in the plan. In a real incident, people look for "what do I do next?" and a clear diagram answers it.
- Phases overlap. You may contain one machine while still analysing others, and go back to analysis when new evidence appears.
- A simple scenario: a user reports a strange invoice email. Detection confirms the link was clicked. Containment disables the account and isolates the laptop. Eradication removes the malicious software. Recovery restores the laptop from a clean image. The review finds the email filter missed the message and adds a rule.

```text
Preparation -> Detection & analysis -> Containment, eradication & recovery -> Post-incident activity
      ^                                                                              |
      +------------------------------ lessons feed back -----------------------------+
```

### Common mistakes
- Skipping preparation and trying to build the plan during the incident.
- Wiping a machine immediately, which destroys evidence you need (module 69).
- Skipping the review once things are calm, so the same weakness is hit twice.

### Key terms
- **Preparation**: work done in advance to be ready to respond.
- **Detection and analysis**: finding, confirming and scoping an incident.
- **Containment**: limiting the spread and damage.
- **Eradication**: removing the cause of the incident.
- **Recovery**: restoring systems to normal service.
- **Lessons learned**: the post-incident review that improves the next response.

## Lesson 3: Roles, contacts and communication

Technical skill is only part of response. People need to know their job, and the right people must be told at the right time.

### Key ideas
- A **computer security incident response team (CSIRT)**, or incident response team, is the group that handles incidents. In a small company it may be the IT manager plus a few part-time helpers; a larger one has a dedicated team or a SOC (module 42).
- Common roles: an **incident commander** who makes decisions and keeps order; **analysts** who investigate; an **IT or systems lead** who carries out containment and recovery; a **communications lead** who handles staff, customers and the press; **legal and privacy** advisers; and **HR** when an employee is involved. One person can hold several roles, but name each role and a backup.
- **Contacts** to list in advance: team members' out-of-hours numbers, the managing director, legal counsel, your insurer, key suppliers and your internet and cloud providers, and law enforcement or a national cyber agency for your country.
- **Communication** needs rules. Decide who speaks to whom, and who may talk to the press (usually only one named person). Staff should not discuss the incident on social media.
- Plan for **out-of-band communication**: if email or chat is compromised, attackers may read your response. Have a phone tree or a separate channel.

### In practice
- Keep a printed or offline copy of the contact list. If the network is down, a list that lives on the network is no use.
- Use a simple status update pattern for leaders: what we know, what we do not know, what we are doing, what we need, and when the next update is.
- Keep a clear record of who authorised each major action, such as shutting down a service.

### Common mistakes
- A contact list that is out of date, or lists only one person per role.
- Everyone investigating and nobody communicating, or the reverse.
- Sharing details in a channel the attacker may be watching.

### Key terms
- **CSIRT**: the team that handles security incidents.
- **Incident commander**: the person who leads the response and makes decisions.
- **Out-of-band communication**: a channel separate from the systems that may be compromised.
- **Escalation contact**: the person you notify when an incident passes a set point.

## Lesson 4: Severity levels and escalation

Not every incident needs the managing director at 3 a.m. Severity levels match the response to the harm.

### Key ideas
- A **severity level** is a rating, usually Low, Medium, High and Critical (or 1 to 4), that sets how fast the team responds and who is told. NIST does not dictate the levels; each organisation defines them to suit its own business.
- Base the rating on **impact** (how much harm to data, service, people, money or reputation) and **scope** (how many systems or users). Add urgency: is it spreading, is it ongoing?
- **Escalation** means raising an incident to more senior people or more teams as its severity grows. Write down the triggers, such as "any incident involving personal data goes to legal within one hour".
- Each level gets a **response target**: how soon someone acknowledges it and how often updates are sent. These are targets the organisation chooses, not fixed standards.
- Some legal clocks are fixed. For example, the EU and UK GDPR generally require notifying the regulator of a personal data breach within 72 hours of becoming aware of it, where it is likely to risk people's rights. Other laws and contracts have their own deadlines (module 79). Ask legal advisers rather than guessing.

### In practice
- A short table in the plan works well:

| Level | Example | First response | Who is told |
|---|---|---|---|
| Low | One user clicks a phishing link; no sign of compromise | Next business day | IT lead |
| Medium | One workstation infected; contained | Within 4 hours | IT lead, security |
| High | Admin account compromised, or personal data exposed | Within 1 hour | Commander, legal, managing director |
| Critical | Ransomware spreading, or core service down | Immediately | Whole response team, board |

- Re-rate the incident as you learn more. Many start as Low and rise.
- It is safer to rate up and lower it later than the reverse.

### Common mistakes
- Levels so vague that two people rate the same incident differently.
- Leaving out personal data and legal duties from the rating.
- Never lowering the level, so teams stay on alert long after the danger passes.

### Key terms
- **Severity level**: the rating that sets the urgency and size of the response.
- **Impact**: the amount of harm an incident causes or could cause.
- **Scope**: how many systems, users or records are affected.
- **Escalation**: raising an incident to more senior people or teams.

## Lesson 5: Writing and testing the plan

A plan nobody has read or practised is only a document. The last step is writing it to be used under stress, then proving it works.

### Key ideas
- An **incident response plan** states purpose and scope, the incident definition, roles and contacts, severity levels, the steps for each phase, communication rules and where records are kept. It should be short enough to use at 3 a.m.
- Add **playbooks**: step-by-step guides for common cases such as phishing, ransomware (module 73), lost devices and a compromised account. The plan says who and when; a playbook says how.
- Plans need an **owner**, an approval from management and a **review date**. Update them after every incident and after major changes in staff or systems.
- **Testing** finds the gaps. A **tabletop exercise** is a talk-through of a made-up scenario around a table with no systems touched (module 77). Technical drills, such as restoring from backup (module 65), test the tools.
- NIST SP 800-61 treats the plan as part of preparation, and the post-incident review as the way it improves.

### In practice
- Start with one page per phase, as in the project brief, and add detail from real use. Keep the language plain.
- Test on paper first. Give the team a scenario ("an employee reports that files on the shared drive have strange names and a note on the screen") and ask each person what they do, who they tell and what they need.
- Record every gap found, assign each an owner and a date, and fix them.
- Store copies where they can be found when the network is down.

### Common mistakes
- Writing a long document nobody reads, or copying a template without changing the names and numbers.
- Never testing, so the first real use is the first test.
- Forgetting to update the contact list when people leave.

### Key terms
- **Incident response plan**: the written guide to how the organisation handles incidents.
- **Playbook**: a step-by-step procedure for one type of incident.
- **Tabletop exercise**: a discussion-based practice run of a scenario.
- **Review date**: the date the plan must next be checked and updated.

## Lesson 6: NIST SP 800-61 Rev. 3 and CSF 2.0

Many incident response plans are still written around the four phases of NIST SP 800-61 Revision 2. NIST published Revision 3 in 2025, and it changes how the guidance is organised. This lesson shows how the two fit together so you can read either one and update a plan without starting again.

### Key ideas
- **SP 800-61 Rev. 2** (2012) is the older guide. It describes four phases: preparation; detection and analysis; containment, eradication and recovery; and post-incident activity. Rev. 3 replaces it, so a plan that cites Rev. 2 should be updated to cite Rev. 3.
- **SP 800-61 Rev. 3** presents incident response as one part of cybersecurity risk management and ties it to the **NIST Cybersecurity Framework (CSF) 2.0**. It is written as a community profile of CSF 2.0 rather than as a stand-alone phase list.
- **CSF 2.0** has six functions: **Govern**, **Identify**, **Protect**, **Detect**, **Respond** and **Recover**. Govern is new in version 2.0 and covers strategy, roles, policy and oversight.
- A rough mapping: Rev. 2 preparation is spread across Govern, Identify and Protect. Detection and analysis maps to Detect (and the analysis part of Respond). Containment, eradication and recovery maps to Respond and Recover. Post-incident activity becomes **improvement**, which Rev. 3 treats as continuous and applies to every function, not only to the end of an incident.
- The activities do not disappear. You still prepare, detect, analyse, contain, remove the cause, restore and learn. What changes is the framing: incident response is connected to asset management, risk assessment, policy and supply chain work, not a separate silo.
- Both documents are guidance, not law. Use them as a shared vocabulary and checklist, and adapt them to the organisation's size and the rules it must follow.

### In practice
- Take an existing plan with the four Rev. 2 phases and add a column that shows the matching CSF 2.0 function for each section. You do not need to rewrite the plan to start using the new language.
- Check that **Govern** is covered: who owns the plan, who approves it, which policies and legal duties apply, and how incident results are reported to management.
- Check that **Identify** and **Protect** support response: an up-to-date asset list, known critical systems, backups and access controls that make containment possible.
- Add a standing improvement step. After each incident or exercise, record what to change, an owner and a date, and feed it back into the plan, tools and training.
- When citing the guidance in the plan, name the document, revision and year, for example "NIST SP 800-61 Rev. 3 (2025)", so a reader knows which version applies.

### Common mistakes
- Thinking Rev. 3 makes the lifecycle you learned in this module wrong. The activities still apply; only the organisation and mapping changed.
- Citing Revision 2 in a new plan without noting it has been replaced.
- Treating "lessons learned" as a meeting at the end of a big incident. Improvement should also come from small incidents, exercises and near misses.
- Ignoring Govern, so the plan has steps but no owner, approval or reporting line.
- Copying framework language into the plan without saying who does what.

### Key terms
- **NIST SP 800-61**: NIST's guide to computer security incident handling. Revision 3 was published in 2025.
- **CSF 2.0**: version 2.0 of the NIST Cybersecurity Framework, with six functions.
- **Govern**: the CSF 2.0 function for strategy, roles, policy and oversight.
- **Community profile**: a version of a framework tailored to one use, here incident response.
- **Improvement**: the continuing practice of changing plans, tools and training based on what incidents and exercises show.
