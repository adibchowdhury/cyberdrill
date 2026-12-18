# Module 74: Incident Command and Crisis Management

A serious incident is rarely lost on technical skill alone. It is lost when nobody is in charge, ten people give orders at once, the lawyers hear about it from the news, or the customers get three different stories. **Incident command** is the discipline of running the response as an organised team, and **crisis management** covers the wider business around it: legal duties, regulators and communication. This module covers the incident commander's role, running the bridge, working with lawyers and insurers, notification deadlines and talking to stakeholders. It builds on the incident response lifecycle (module 66), containment (module 67) and security communication (module 82). Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Legal rules differ by country, state and sector, and change often: treat the dates here as examples to check with your legal counsel, not as legal advice.

## Lesson 1: The incident commander role and ICS-style structure

Large incidents need one person who decides and a clear structure around them.

### Key ideas
- The **Incident Command System (ICS)** is a standard way, from emergency services, of organising people in a crisis. Security teams borrow it because it scales from a small event to a company-wide emergency.
- The **incident commander (IC)** owns the response: sets priorities, approves actions, and makes the call when people disagree. The IC **coordinates and does not do the hands-on work**. An IC who is also reading logs loses sight of the whole.
- Common roles in a cyber incident: **technical lead** (directs the analysts and responders), **communications lead** (internal and external messages), **legal and privacy lead**, **business or operations lead** (impact on the business), **liaison** (regulators, insurer, law enforcement, vendors) and **scribe** (records everything).
- Roles belong to **functions, not job titles**. The IC on a bad night may be a security manager, not the CISO. Write down who holds each role and a named deputy for each.
- **Span of control**: one person can manage about three to seven people well. Add a layer of leads when the team grows instead of having everyone report to the IC.
- Fatigue causes mistakes. Plan **handovers** for long incidents, with a written briefing, and rotate people off after a long shift.
- The IC needs authority in advance. The incident response plan (module 66) should say that the IC may isolate systems, pull people from other work and speak for the response.

### In practice
- Keep a one-page role card for each role with its duties and contact numbers, and store it where it can be reached if email is down.
- At the start of an incident the first responder says: "I am declaring an incident, and I am acting as IC until relieved." Then they hand over to the planned IC as soon as that person joins, saying clearly: "You are now IC."
- Example: a ransomware alert at 02:00. The on-call analyst starts as IC, pages the security manager, briefs them in two minutes and hands over. The manager then names the technical lead, the scribe and the communications lead.

### Common mistakes
- Having no named IC, so nobody makes the hard decisions.
- Letting the most senior person present take over by default even when they have no incident training. Seniority is not the same as skill at running an incident.
- Making the IC the hands-on investigator.

### Key terms
- **Incident commander (IC)**: the person in charge of the whole response.
- **ICS**: the Incident Command System, a standard crisis structure.
- **Span of control**: the number of people one leader can manage well.
- **Handover**: a briefing that passes a role to a new person.

## Lesson 2: Running the bridge: cadence, scribe and decision log

The **bridge** is the shared call, chat room or meeting room where the response is coordinated. Running it well keeps everyone moving the same way.

### Key ideas
- Set a **cadence**: a regular rhythm of short check-ins, for example every 30 to 60 minutes depending on severity. Between check-ins, workers work. This stops constant interruptions and keeps leadership informed.
- A check-in follows a fixed pattern: what is **new** since the last one, what each lead is **doing next**, what is **blocked**, and **decisions needed**. The IC keeps it to minutes.
- The **scribe** keeps a timestamped log of events, actions and decisions. The **decision log** records each decision, who made it, the time, the reason and the options rejected. It later supports the post-incident review (module 77) and, if needed, legal or regulatory questions.
- Use a **single source of truth** such as one shared document or ticket, and one place for the current status. Avoid facts living in six chat threads.
- Keep a **parking lot** for ideas and questions that are not urgent, so that the bridge stays on the critical path.
- **Assume your normal tools may be compromised.** If the attacker may read email and chat, move to an out-of-band method agreed in advance, such as a separate collaboration tenant, phone bridge or messaging group that is not tied to the compromised directory.
- Separate **facts, assumptions and hypotheses** when you speak and in the log. "Server A is encrypted" is a fact. "The attacker came through the VPN" is a hypothesis until evidence shows it.

### In practice
- A simple log format:

```text
2026-03-10 02:40Z  DECISION  IC (A. Rahman)  Isolate file server FS01 from network.
                   Reason: encryption in progress. Rejected: power off (loses memory evidence).
2026-03-10 02:55Z  ACTION   Tech lead        FS01 isolated via EDR. Confirmed no new encrypted files.
2026-03-10 03:00Z  OPEN     Comms lead       Draft holding statement for staff by 03:30.
```

- Write times in UTC and say so, so people in different time zones read the same log.
- End each check-in by reading back the actions and owners.

### Common mistakes
- No scribe, so the log is reconstructed from memory days later.
- Letting the bridge fill with spectators. Keep it to people with a role, and give others a read-only summary.
- Debating for an hour instead of deciding. The IC decides, records the dissent and moves on.
- Using the compromised email system to coordinate the response to its compromise.

### Key terms
- **Bridge**: the shared channel where the response is coordinated.
- **Cadence**: the planned rhythm of status check-ins.
- **Decision log**: a record of decisions, owners, times and reasons.
- **Out-of-band**: communication that does not use the possibly compromised systems.

## Lesson 3: Legal privilege, insurers and outside counsel

Cyber incidents are also legal events. Involving lawyers early protects the organisation, but only if it is done properly.

### Key ideas
- **Attorney-client privilege** can protect confidential communications made to obtain legal advice. It may help keep sensitive investigation findings from being disclosed in later lawsuits. Whether it applies depends on the facts and the jurisdiction.
- Courts have, in some cases, ordered organisations to hand over forensic reports because the reports were written for general business purposes (to restore systems, or to share with regulators and auditors) and not mainly to help counsel give legal advice. This is why many organisations have **outside counsel** hire the forensic firm, direct its work and receive its reports. The exact steps to take are for your lawyers to decide.
- **Cyber insurance** policies have conditions. Usually you must **notify the insurer promptly**, may need to use approved vendors (forensics, negotiators, notification services) and may need the insurer's consent before spending money or paying a ransom. Missing a condition can put the claim at risk. Know your policy's notice contact in advance.
- Involve **legal and privacy early**, not after the fix. They decide what is a reportable breach, what regulators to call and what to say.
- **Law enforcement** can be informed, and in many countries reporting a ransomware attack is encouraged or required. Payment of a ransom raises legal questions, including sanctions law, and is a business and legal decision, not a technical one.
- Be careful with **written speculation**. Chat messages and emails can be disclosed later. Stick to facts, avoid guessing at blame or legal conclusions and do not label something a "breach" in writing before counsel has decided. Do not hide or alter records: the aim is accuracy, not concealment.
- A **legal hold** tells staff not to delete relevant data. Preserve logs, tickets and messages about the incident.

### In practice
- The pre-incident checklist: names and 24-hour numbers for outside counsel, the insurer's incident line and policy number, the forensics firm on retainer, the PR firm, and law enforcement contacts.
- Early in the incident the legal lead asks: Is personal data involved? Which countries and sectors apply? Are contracts triggering notification to customers? Should counsel engage the forensic firm?
- Mark the investigation's documents as requested by counsel only if counsel tells you to, and follow their handling instructions.

### Common mistakes
- Finding out the insurance conditions during the crisis.
- Sharing the full forensic report widely by email, which can undermine any protection and spreads sensitive details.
- Assuming privilege covers everything labelled "privileged". A label does not decide it.
- Deleting evidence to "clean up".

### Key terms
- **Privilege**: legal protection that can keep certain communications confidential.
- **Outside counsel**: an external law firm advising on the incident.
- **Legal hold**: an instruction to keep records that may be relevant.
- **Retainer**: a prepaid or pre-agreed arrangement with a firm for urgent help.

## Lesson 4: Regulatory and breach notification timelines

Many laws set deadlines for telling regulators and the people affected. The clock often starts when you become aware, not when the investigation ends.

### Key ideas
- **Breach notification** is the legal duty to tell authorities, affected people or customers about certain incidents, usually those involving personal data or significant disruption.
- Examples of timelines, which you must check against current law for your organisation:
  - **GDPR** (EU) and **UK GDPR**: notify the supervisory authority without undue delay and, where feasible, within **72 hours** of becoming aware of a personal data breach, unless it is unlikely to result in a risk to people. Tell affected individuals without undue delay when the risk is high. A processor must tell its controller without undue delay.
  - **NIS2** (EU, for covered entities): an early warning within **24 hours** of becoming aware of a significant incident, a fuller notification within **72 hours**, and a final report within about a month.
  - **DORA** (EU financial sector): tight deadlines for major ICT incidents, with initial reports in hours. Check the current technical standards.
  - **US Securities and Exchange Commission** rules for listed companies: report a material cybersecurity incident on Form 8-K within **four business days of determining it is material**. The determination must be made without unreasonable delay.
  - **HIPAA** (US healthcare): notify affected individuals without unreasonable delay and no later than **60 days** after discovery, with additional reporting to the regulator and, for large breaches, the media.
  - **US state laws** vary widely in deadlines and thresholds. **CIRCIA** (US critical infrastructure) will add federal reporting once its final rule takes effect, so check its status.
- **Contracts** may also demand notice, often in 24 to 72 hours. Customers' agreements and supplier agreements are a common trap.
- Notices must be **accurate**. Say what is known, do not guess. It is normal to send an initial notice with the facts you have and update it as the investigation progresses.
- The **trigger** matters. "Becoming aware" and "determining materiality" are legal tests. The decision about when the clock starts belongs to legal counsel, and the IC's job is to give them facts quickly and record the time of each key discovery.

### In practice
- Keep a **notification matrix**: rows for each law and contract that could apply, columns for the trigger, deadline, who is told, who sends and the template. Prepare it before an incident.
- During the incident the scribe logs the time of each key fact (for example "2026-03-10 03:10Z: confirmed customer data in the encrypted share"), because that time may start a clock.
- Draft the regulator notice as a template with blanks: what happened, when, what data, how many people, what you have done, a contact person.

### Common mistakes
- Waiting for the full investigation before telling legal that personal data may be involved.
- Quoting deadlines from memory. Rules change, and they differ by place and sector.
- Sending a notice that overstates certainty, then correcting it twice.
- Forgetting contractual and insurer notices while focusing on regulators.

### Key terms
- **Breach notification**: the duty to report certain incidents to authorities or affected people.
- **Awareness trigger**: the legal point at which a notification clock starts.
- **Materiality**: whether an incident is significant enough to matter to investors, used in US securities rules.
- **Notification matrix**: a prepared table of who must be told what, and by when.

## Lesson 5: Stakeholder and customer communication under pressure

People can accept bad news. They struggle with silence, contradictions and spin. Good communication keeps trust while you fix the problem.

### Key ideas
- Identify **stakeholders**: staff, executives and the board, customers, partners and suppliers, regulators, insurers, law enforcement, the media and the public. Each needs a message suited to them (module 82), at the right time.
- Appoint **one communications lead** and **one voice** for each audience. Everyone else sends questions to them. Conflicting statements are worse than short ones.
- A good update has four parts: **what we know, what we do not know yet, what we are doing, and when you will hear from us next**. Always give the next update time, and keep it.
- Start with a **holding statement**: a short, true message you can send within hours, such as "We have detected a security incident affecting some of our systems. We have taken steps to contain it and are investigating with external experts. We will update you by 17:00 UTC." Prepare templates in advance.
- **Do not speculate.** Do not name an attacker, state a cause or promise "no data was taken" until you have evidence. If something is later wrong, correct it openly.
- Tell **staff** first or at the same time as outsiders so they do not learn it from the news. Give them a short script and tell them where to send customer or press questions.
- Tell **customers** what it means for them and what to do, such as reset a password or watch for phishing. Give a contact point and keep it staffed.
- Work with **law enforcement and counsel** before saying anything about ransom payments or attackers.
- **Executive briefings** should be short: status, business impact, decisions needed and the next update time.

### In practice
- Example holding statement for staff:

```text
Subject: Security incident - what you need to know

At 02:00 UTC on 10 March our security team detected unusual activity on some file servers.
We have isolated the affected systems and are working with external specialists.
What to do: do not use the shared drive until further notice; do not discuss the incident
outside the company; send customer or press questions to comms@example.com.
Next update: 12:00 UTC today.
```

- Keep a **Q&A sheet** of likely questions and approved answers, updated at each check-in.
- Record every external statement in the decision log with who approved it.

### Common mistakes
- Going silent for a day because "there is nothing new".
- Different leaders giving different numbers, such as the count of affected customers.
- Blaming a vendor or an employee in public before the facts are clear.
- Promising that it "can never happen again".

### Key terms
- **Stakeholder**: any person or group affected by, or involved in, the incident.
- **Holding statement**: a short, true initial message sent before details are known.
- **Single voice**: one approved spokesperson per audience.
- **Next-update commitment**: a stated time for the next message, which you must meet.
