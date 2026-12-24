# Module 44: Security Automation and SOAR

A SOC receives more alerts than people can read, and much of the work on each one is the same: look up the address, check who the user is, see whether the file is known. **Security automation** hands those repeatable steps to software so analysts spend their time on judgement. **SOAR** (Security Orchestration, Automation and Response) is the name for the tools that do this. This module covers why SOCs automate, the building blocks of a SOAR playbook, automatic enrichment, the real risks of automating response, how to measure whether automation helps, and how to design the case records that hold the results. Examples use the documentation address ranges (198.51.100.0/24 and 203.0.113.0/24), invented names and the defensive view only.

The lessons follow one made-up team. Pinehurst Foods is a food distributor with a four-person SOC. Its staff report suspicious emails to a mailbox called phishing-report, and each report takes an analyst about twenty minutes by hand. Over the module you will see that single task analysed, automated step by step, protected with safeguards, measured and recorded in a case. The company, the mailbox and the numbers are examples.

## Lesson 1: Why SOCs automate: volume, speed and consistency

On a normal Tuesday the phishing-report mailbox at Pinehurst Foods receives about thirty messages. For each one an analyst opens the email, copies out the links, pastes them into a reputation website, searches the mail system for the same message in other inboxes, writes up what was found and replies to the employee. Almost every step is the same every time. By the end of this lesson you should be able to explain why SOCs automate work like this, say what automation, orchestration and response mean, decide which tasks are good candidates, and describe the preparation needed before any automation is built.

### The three pressures

A security operations centre (SOC) is a team that watches for attacks and responds to them. It is squeezed by three pressures at once.

The first is **volume**. Tools produce more alerts than people can read, a problem module 42 looked at under alert triage. If thirty phishing reports arrive each day and each takes twenty minutes, that is ten hours of work, which is more than one analyst can do before dealing with anything else. The queue grows, and the report that really matters waits behind twenty harmless ones.

The second is **speed**. The longer an attacker is active inside a network, the more damage they can do. If a malicious email is still sitting in forty inboxes while an analyst finishes the reports ahead of it, forty chances remain for someone to click.

The third is **consistency**. Two analysts handling the same alert may do different things. One may check the sender's domain and the other may not. One may write down what they found and the other may forget. Inconsistent handling makes results hard to trust, and it makes training new staff harder, because "how we do it" lives in people's heads.

### What can be automated and what cannot

Look closely at the phishing reports and you will see two kinds of step. Many are **repetitive, rule-based and low risk**: extract the links, look up their reputation, count how many mailboxes received the same message, create a ticket. A person adds little to these steps except time. They are good candidates for automation.

Other steps depend on **judgement and context**. Should the account of the finance director be disabled because of one suspicious sign-in? Should a production server be taken offline during the busiest week of the year? The right answer depends on business facts that a program does not know and that can change from week to week. These steps stay with people, though a program can prepare the evidence for the decision.

A useful test is to ask: if this step were done wrongly, how bad would it be, and could it be undone? Steps that only read information, and steps that are easy to reverse, are safe to hand over. Steps that are damaging and hard to reverse are not.

### Three words that are easy to mix up

The tools that do this work are grouped under the name **SOAR**, and the three words in its name mean different things. **Automation** means a task runs without a person performing each step, such as looking up a domain. **Orchestration** means connecting several separate tools so that they work together in one process, for example the mail system, the reputation service and the ticket system all taking part in one phishing workflow. **Response** is the action taken, such as quarantining an email, isolating a laptop or blocking a sender. A SOAR platform covers all three, usually through a visual editor for building workflows.

### What automation gives back

Automation does not replace analysts. It gives them their time back. Routine work clears automatically, which reduces **alert fatigue**, the loss of attention that comes from wading through too many low-value alerts. Handling becomes consistent, because the same steps run in the same order every time. And handling becomes recorded: the system notes what it did, which helps with audits, with training and with investigating mistakes. New analysts also learn faster, because the playbook shows them the order of work and the reason for each step, instead of leaving them to copy a colleague. And the saved time can go to work that machines cannot do, such as hunting for threats that no rule has caught yet or tuning noisy detections.

### Process before automation

There is one rule that matters more than the rest. You need a process that already works by hand before you automate it. If the manual steps are unclear, disputed or undocumented, a program will faithfully run a bad process, only faster. Pinehurst's first job is therefore not to buy a tool. It is to sit with the analysts and write down exactly what they do for a phishing report, and agree it. Automation also does not fix poor detections: a noisy rule still produces noise, just handled at machine speed.

### In practice

- Pick one common alert type and list every step an analyst takes. Mark each step as repetitive and safe, or judgement-based.
- Start with read-only tasks such as lookups and ticket creation. Add actions that change systems later, once the lookups are trusted.
- Ask analysts which tasks they find most tedious. Those are often the best first candidates, and asking them gives you their support.

### Common mistakes

- Trying to automate everything at once, including decisions that need a human.
- Automating a process nobody has written down, so each person's "how we do it" is lost.
- Expecting automation to fix poor detections. A noisy rule still produces noise, just faster.

### Key ideas

- SOCs automate because of volume, speed and consistency.
- Repetitive, rule-based, low-risk steps suit automation. Judgement-heavy and high-impact steps stay with people.
- Automation runs tasks, orchestration connects tools and response takes action. SOAR covers all three.
- Automation reduces alert fatigue and makes handling consistent and recorded.
- A process that works by hand comes first.

### Key terms

- **SOAR**: tools that orchestrate security products, automate repetitive tasks and run response actions.
- **Automation**: a task that runs without a person performing each step.
- **Orchestration**: connecting different tools so they work together in one workflow.
- **Alert fatigue**: reduced attention caused by too many low-value alerts.

## Lesson 2: SOAR concepts: playbooks, triggers, actions and integrations

Pinehurst's analysts have agreed what they do for each phishing report. Now that procedure has to be written in a form the SOAR platform can follow. This lesson explains the parts of that form: the playbook that holds the steps, the trigger that starts it, the actions it performs, the integrations that let it reach other tools, and the practices that keep a playbook safe to run.

### The playbook

A **playbook** is a defined sequence of steps for one type of event, such as "reported phishing email" or "malware detected on endpoint". Some teams call a written version for humans a **runbook**. In a SOAR platform the playbook is built as a workflow: boxes for the steps, joined by arrows that show the order. The platform runs the boxes for you and records what happened in each.

The value of a playbook is that it forces precision. An analyst can say "I check the links", but a playbook has to say which links, using which service, and what to do when the service finds nothing or fails.

### Triggers and actions

Every playbook begins with a **trigger**, the event that starts it. Examples are an alert from the SIEM (module 34), a message arriving in the phishing mailbox, a ticket being created, or an analyst clicking a button. Choosing the trigger decides when the work happens: a mailbox trigger runs the instant an employee reports an email, without waiting for anyone to notice.

After the trigger come the **actions**, the individual steps. An action can query a service, enrich data (lesson 3), create or update a ticket, send a message, or change something in another system, such as removing an email from mailboxes. It helps to separate actions into two groups. Read-only actions look at things and change nothing. Actions that change systems alter the world, so they need more care, which lesson 4 covers.

### Integrations

A playbook that can only talk to itself is useless. **Integrations**, also called connectors or apps, link the SOAR platform to other tools. They work through each tool's **API**, an application programming interface, which is a defined way for one program to ask another for data or to make it do something. When the playbook says "look up this domain", the integration turns that into a request to the reputation service's API, and turns the answer back into data the playbook can use.

Typical integrations at a company like Pinehurst are the SIEM, the endpoint detection and response (EDR) tool (module 14), the email security gateway, the identity provider that manages user accounts, the ticketing system and threat intelligence sources (module 38). The more integrations there are, the more a playbook can do, and the more damage a mistake or a stolen credential can cause. That is why each connection deserves attention.

### Conditions, loops and approvals

Real procedures are not straight lines. Playbooks use **conditions**, which choose a path depending on data: if the sender's domain is known bad, go one way, otherwise go another. They use **loops**, which repeat a step for each item: for every URL in the email, run the lookup. And they use **approval steps**, which pause until a person decides. An approval step is how you keep a human in charge of the steps that matter while a machine does the preparation.

The playbook also builds a **case**, an incident record that gathers everything it found. The analyst opens one summary instead of six different tools. Lesson 6 covers how to design it.

### Pinehurst's phishing playbook

Here is the procedure the team agreed, written as a playbook:

```text
Playbook: Reported phishing email
Trigger:   Message arrives in the phishing-report mailbox
Step 1:    Extract sender, URLs and attachments           (automatic)
Step 2:    Look up URLs, domains and file hashes          (automatic)
Step 3:    Search for the same message in other mailboxes (automatic)
Step 4:    If malicious: ask an analyst to approve removal (approval)
Step 5:    Remove the message, block the sender           (automatic after approval)
Step 6:    Reply to the reporter and close the case       (automatic)
```

Read it as a story. The trigger fires when an employee forwards a suspicious email. Steps 1 to 3 read information only, so they run on their own and do not need supervision. Step 4 contains a condition and an approval: the playbook only asks for permission when the lookups say the message is malicious, and it shows the analyst what it found. Step 5 changes systems, so it waits for that approval. Step 6 tells the employee, which is both good manners and good security practice, because people keep reporting when they see that someone replied.

### Treat playbooks like code

A playbook is a program. Store it in version control where the platform supports it, review changes before they go live, and test it before use. A broken playbook runs at machine speed, so a mistake that would affect one email by hand can affect every email at once. Treat a change to a playbook the way a developer treats a change to production code: someone other than the author reads it, it is tried on test data first, and the previous version is kept so that you can go back to it if the new one misbehaves.

### In practice

- Draw the playbook on paper first, as boxes and arrows: trigger, enrichment, decision, action, close. Build it only when the drawing makes sense to a colleague.
- Give each integration its own **service account** with only the permissions it needs (module 6 covers least privilege), not one shared administrator account.
- Write down what each playbook does and who owns it. When the email gateway is upgraded, the owner knows to retest it.

### Common mistakes

- Using one powerful account for every integration, so a stolen key gives full control of many systems.
- Hard-coding secrets such as API keys in the playbook instead of using the platform's secret storage.
- Building a playbook that no one owns, which breaks quietly after a tool is upgraded.

### Key ideas

- A playbook is a defined workflow for one type of event. A trigger starts it, and actions are its steps.
- Integrations connect the platform to other tools through their APIs.
- Conditions choose paths, loops repeat steps, and approval steps pause for a human decision.
- Read-only actions are safer than actions that change systems.
- Playbooks need version control, testing, owners and least-privilege accounts.

### Key terms

- **Playbook**: a defined workflow of steps for a type of security event.
- **Trigger**: the event that starts a playbook.
- **Integration**: a connector that links the SOAR platform to another tool.
- **API**: an interface that lets one program request data or actions from another.
- **Approval step**: a point where the playbook waits for a human decision.
- **Service account**: an account used by a program rather than a person.

## Lesson 3: Enrichment: looking up reputation, users and assets automatically

A report arrives: an employee named Mina Okafor forwarded an email with a link to hxxps://invoice-portal[.]example. The raw report says almost nothing. To decide what to do, an analyst needs to know whether that domain is known to be bad, whether Mina is a clerk or the finance director, and whether anyone else got the same message. Gathering this is **enrichment**, and it is the first and safest thing to automate. This lesson covers where enrichment data comes from, how to read what it says, and what can go wrong.

### What enrichment is

**Enrichment** means automatically adding information to an alert or report. A raw alert might say only "connection to 203.0.113.50". An enriched alert says what that address is, who owns the host that connected, what the host does and whether its user is travelling. The analyst then starts the investigation with context, instead of spending the first fifteen minutes gathering it.

Enrichment only reads information, so it changes nothing in your environment. That is why it is the best place to begin with automation: the worst a faulty lookup can do is show wrong or missing data, and a person is still deciding.

### Four common sources

Most enrichment draws on four kinds of source.

**Threat intelligence** answers "is this known to be bad?". You submit an address, domain or file hash to a reputation service or an intelligence platform (module 38) and read what it knows. For the invoice link, the playbook asks whether the domain has been seen in phishing and when it was registered. Newly registered domains are often a warning sign.

The **asset inventory** answers "what is this machine?": who owns it, what it does and how critical it is. The same alert on a domain controller matters far more than on a lab machine, and the inventory is how a playbook knows the difference.

The **identity system** answers "who is this person?": their department, role, manager and recent sign-ins. If Mina is in finance and her account signed in from a new country an hour after she clicked, the story changes.

**Internal history** answers "have we seen this before?". Has this domain been reported by other people, has this alert fired on this host last week, and what did we decide then? Your own past cases are often the most reliable evidence you have.

### Reading a reputation result

The most important habit in enrichment is to treat a result as **evidence, not a verdict**. A "malicious" result means someone or something has seen the indicator behaving badly, but the data may be stale or may describe a shared address that also hosts innocent sites (module 38 explains why). A "clean" result is weaker still. It means the service has no record of the indicator being bad, which is not the same as the indicator being safe. New attacker infrastructure has no history yet, and a phishing domain registered this morning will usually look clean this afternoon.

For that reason, show the analyst the source and the time of each lookup next to the result. An answer like "clean, checked 09:14 by service X" lets the analyst judge it. An answer that just says "safe" invites over-trust.

### Sandboxes

Sometimes a lookup is not enough and you need to see what an attachment or link does. A **sandbox** is an isolated environment that opens a suspicious file or visits a suspicious link and reports what happens: which files it creates, which addresses it contacts, what the page asks the user to type. Sandboxing is a standard enrichment step for phishing. It runs in the vendor's service or in your own isolated system, never on an analyst's workstation, because the point is to let the suspicious item run without risk to anything real.

### Risks of enrichment

Enrichment has costs that are easy to overlook. It can **leak data**: sending a file, URL or hash to a public lookup site tells that site about your organisation, and some sites share what they receive. A URL in a phishing email may contain an employee's address or an internal ID. Know what each service keeps, and do not upload sensitive documents to public services. For files, look up the hash first, which reveals nothing about the content, and upload the file itself only if policy allows.

It also has **limits**. Services apply rate limits, which cap how many requests you may send; they can be slow, and they can be down. A playbook must handle a failed lookup by carrying on and noting "lookup failed", not by stopping silently or by treating the failure as a clean result.

Finally, more is not better. If a playbook calls twelve services and the alert takes four minutes to appear, the analyst is worse off. Enrich what changes the decision and skip the rest.

### In practice

- Display enrichment results beside the alert, with the source and time of each lookup, so the analyst can judge how old and how reliable it is.
- Use the asset inventory to set priority automatically: the same alert on a domain controller outranks one on a lab machine.
- For files, submit the hash first, and only upload the file if your policy permits it.

### Common mistakes

- Treating "no results" as "safe".
- Submitting private documents to a public scanning site.
- Piling on so many lookups that the alert takes minutes to appear. Enrich what changes the decision.

### Key ideas

- Enrichment adds context to an alert automatically. It only reads, so it is the safest first automation.
- Typical sources are threat intelligence, the asset inventory, the identity system and internal history.
- A reputation result is evidence, not a verdict, and "clean" does not mean safe.
- A sandbox runs suspicious items in isolation and reports their behaviour.
- Beware of data leaks, rate limits and failed lookups, and enrich only what helps the decision.

### Key terms

- **Enrichment**: adding context, such as reputation, ownership and history, to an alert.
- **Sandbox**: an isolated environment where suspicious files or links can be run safely.
- **Reputation**: a service's opinion of whether an address, domain or file is known to be malicious.
- **Asset inventory**: the list of an organisation's devices, with owners and roles.
- **Rate limit**: a cap on how many requests a service accepts in a period.

## Lesson 4: Automation risks: false positives, approvals and rollback

Pinehurst's playbook works well, and someone suggests the next step: let it remove the email and block the sender without waiting for an analyst. That would save ten minutes on every report. It would also mean that a wrong decision happens without anyone looking. This lesson explains how automated action can go wrong, how to match the amount of automation to the risk, and the safeguards that keep a mistake small.

### The central risk

An automated action is only as safe as the detection that triggers it. A **false positive** is an alert about something that is not actually malicious. When a person sees a false positive, they usually notice and move on. When a playbook acts on one, the harm happens immediately and at machine speed. If a rule wrongly flags a partner's invoice emails and the playbook blocks the partner's domain, every invoice from that partner now bounces, and nobody has decided to do that.

Scale makes it worse. A person who makes a mistake affects one case. An automated mistake affects every case that matches, which could be hundreds of accounts or hosts within minutes.

### Choosing how much to automate

Match the level of automation to two things: the **confidence** of the signal, meaning how likely it is to be right, and the **impact** of the action, meaning how much it changes and how hard it is to undo. A common model has three levels.

| Level | When to use it | Example |
| --- | --- | --- |
| Fully automatic | The action is low-impact and easy to undo | Adding a note to a case, looking up a domain |
| Human-in-the-loop | The action changes something, so a person approves first | Removing a reported email from all mailboxes |
| Manual | The action is high-impact or needs business judgement | Disabling an executive's account, taking a server offline |

**Human-in-the-loop** means the playbook does the preparation and then pauses. A good approval request shows the evidence, the proposed action and what it will affect, such as "remove 14 copies of this message from 14 mailboxes". The approver should be able to decide in seconds.

### Prefer reversible actions

Design actions so they can be undone. Quarantining an email keeps a copy that can be restored, whereas permanently deleting it does not. Isolating a laptop with the EDR tool (module 14) cuts its network access but can be reversed by releasing the device from isolation (in Microsoft Defender for Endpoint, a "Release from isolation" action), while wiping it cannot. When you have a choice, pick the reversible action first.

Every action that changes something should have a defined **rollback**: the steps that put things back. Write the undo step when you write the action, and test it. An undo that has never been run is only a hope.

### Guardrails and a kill switch

Even a well-designed playbook needs limits. **Guardrails** stop automation from causing wide damage. Three are especially useful. A rate limit says a playbook may change at most a set number of hosts or accounts in an hour, so a runaway rule stops after a handful instead of after the whole company. An **allow-list** names systems it must never touch, such as domain controllers, executive accounts and the emergency access accounts that administrators rely on when other sign-ins fail. And a **kill switch** is a control that turns a playbook off quickly, which anyone on shift should be able to find and use.

### Automation can be turned against you

Automation also gives attackers something to abuse. Suppose an attacker learns that your playbook blocks any domain linked to a phishing report. They could send emails that look like phishing from a partner's domain, deliberately, so that your system blocks the partner. They have caused an outage without breaking into anything. For this reason, treat everything a playbook reads from outside, such as email contents, URLs and file names, as **untrusted** input (module 45 returns to this). Never pass such values to a command without checking them, and keep high-value targets on the allow-list.

### Logging and maintenance

Log everything the automation does: which playbook ran, on what input, who approved, what it changed and when. Without that record you cannot investigate a mistake, explain a block to an angry colleague or satisfy an audit.

Automation also needs **maintenance**. Tools change their APIs, accounts expire and detection rules are tuned. A playbook that worked in March may fail quietly in June. Test playbooks regularly, and monitor them so that a failure raises a visible alert instead of simply doing nothing. Pinehurst puts a quarterly reminder in the playbook owner's calendar to run each playbook against a harmless test email and check that every step still works. Silent failure is the worst kind: if the lookup step breaks and the playbook carries on, analysts may believe reports are being checked when nothing is checked at all.

### In practice

- Run a new playbook in **monitor mode** first: it records what it would have done, without doing it. Compare that with what analysts actually decided, and enable actions only when the two agree.
- Make approval requests show the evidence, the proposed action and what it will affect, so the approver can decide in seconds.
- Review playbook outcomes monthly. How often did an analyst reverse or override it? A high figure points to a weak rule or an overreaching action.

### Common mistakes

- Enabling automatic blocking straight away on a detection that has not been tuned (module 36).
- Letting the playbook act on high-value accounts or servers without a person.
- Building an action with no undo path.
- Forgetting to tell other teams. An automatic block is a surprise outage to the people who depend on that service.

### Key ideas

- A false positive that triggers an automated action causes harm at machine speed and scale.
- Match automation to confidence and impact: automatic for low-impact actions, human approval for changes, manual for high-impact decisions.
- Prefer reversible actions and write and test the rollback.
- Use guardrails (rate limits and allow-lists) and a kill switch.
- Treat playbook input as untrusted, log every action, and maintain playbooks.

### Key terms

- **Human-in-the-loop**: a design where a person must approve before an automated action runs.
- **Rollback**: undoing an action to return to the previous state.
- **Guardrail**: a limit that stops automation from causing wide damage.
- **Kill switch**: a control to disable an automation immediately.
- **Monitor mode**: running a playbook so that it records what it would do without doing it.

## Lesson 5: Measuring automation: time saved and mean time to respond

Three months after the phishing playbook went live, Pinehurst's SOC manager is asked whether it was worth the effort and the licence cost. "It feels faster" is not an answer. This lesson shows how to choose measures before you automate, how to read them without being misled, and how to turn them into a decision about what to automate next.

### Set the measures before you start

If you do not know how long the work took before, you cannot show that it improved. So decide your metrics first and record a **baseline**, which is a set of measurements taken before the change. Pinehurst spends a month measuring the manual process: how long each phishing report takes from arrival to containment, how many reports each analyst handles per day, and how many get closed without any real action.

Common security-operations measures include **mean time to detect (MTTD)**, the average time from when activity begins to when it is noticed, and **mean time to respond (MTTR)**, the average time from detection to the response. Others are the number of alerts handled per analyst and the share of alerts closed without manual work.

### Define the words exactly

"MTTR" is a trap. The R stands for **respond** in some organisations, **resolve**, **recover** or **remediate** in others, and these cover different spans of time. Two teams can report very different MTTR figures for the same performance simply because they start and stop the clock at different points. So always state two things: which R you mean, and exactly which events start and end the measurement. Pinehurst writes it down as "median time from the moment the employee's report arrives to the moment the malicious message is removed from all mailboxes". The same care applies to MTTD, whose start point, the moment activity began, is often only known after an investigation. Many teams therefore measure from when the alert was created, and say so.

### Means, medians and slow cases

A **mean**, the ordinary average, is easily distorted. Suppose nine reports are handled in 10 minutes each and one takes 5 hours because it needed a manager's sign-off. The mean is about 40 minutes, which describes none of the actual cases. The **median**, the middle value when the cases are sorted, is 10 minutes and describes the typical case well. So report the median alongside the mean, and list the slowest cases separately, because those are the ones that tell you what still goes wrong. For Pinehurst, the slowest cases might all be reports that arrived on Friday evening, which suggests a gap in out-of-hours cover that automation alone will not close.

### Estimating time saved

To estimate the time saved, multiply the number of runs by the minutes saved per run. If the playbook runs 600 times a month and saves 12 minutes each time, that is 7,200 minutes, or 120 hours. The key phrase is "minutes saved per run". Measure it by timing the manual process before automating, not by guessing, and be careful to count only the work that disappeared. If analysts still spend five minutes checking the playbook's output, the saving is smaller than the playbook's own running time suggests.

### Quality matters as much as speed

A faster wrong answer is not an improvement. So measure quality too. How often did an analyst reverse or correct the playbook's decision? How many false positives did the automation cause, and how many real threats did it miss? A playbook that closes 90 per cent of reports without analyst work looks wonderful until you learn that analysts reopened a third of them.

Beware **vanity metrics**, figures that sound impressive and prove nothing. "The playbook ran 10,000 times" says nothing about whether it helped. Always pair a volume figure with an outcome figure, such as the median time to containment or the number of reversals.

### Deciding what next

Measurement exists to support decisions. If a playbook saves time and has few reversals, automate more of the same kind. If it saves time but is often corrected, fix it before extending it. If it saves little and costs a lot to maintain, retire it and say so. Include maintenance effort in the assessment: the hours spent fixing broken integrations and updating steps count against the savings. If the numbers are mixed, resist declaring success. Write down what the figures show and what they do not, and agree with the SOC manager what you will measure again next quarter.

### In practice

- Record a baseline for a month before enabling the playbook, then compare the same measures afterwards using the same definitions.
- Include the cost of maintenance, meaning time spent fixing and updating playbooks, in your assessment.
- Share the figures with the SOC manager in a short report with one chart and one recommendation. The layout below shows what to fill in:

```text
Playbook: Reported phishing email    Period: before / after (illustrative layout)
Median time, report to containment:  [measured]  ->  [measured]
Reports closed without analyst work: [measured]  ->  [measured]
Analyst reversals of playbook action: n/a        ->  [measured]
```

### Common mistakes

- Reporting only the average and hiding the slow cases.
- Measuring speed with no measure of errors.
- Starting without a baseline, so any claim of improvement is a guess.

### Key ideas

- Choose metrics and record a baseline before you automate.
- Define MTTR precisely: say which R and which start and end events.
- Report the median as well as the mean, and list the slowest cases separately.
- Estimate time saved as runs multiplied by measured minutes saved, minus maintenance time.
- Measure quality as well as speed, avoid vanity metrics and use the results to decide what to do next.

### Key terms

- **MTTD**: mean time to detect, from when activity begins to when it is detected.
- **MTTR**: mean time to respond (or resolve, recover or remediate): always define which.
- **Median**: the middle value, less affected by extreme cases than the mean.
- **Baseline**: measurements taken before a change, used for comparison.
- **Vanity metric**: a figure that looks impressive but does not show whether anything improved.

## Lesson 6: Case management design

When the Pinehurst playbook finds a malicious message it does not just act and forget. Ten minutes later, three more employees report the same email, and an analyst notices one of them clicked. If each report lived in a separate ticket, nobody would see that they belong together. A **case** is the lasting record that solves this: one place that holds everything about a single investigation. This lesson covers how to design one, so that automation and analysts write to the same record.

### Alerts versus cases

An **alert** is a single signal from a tool: a rule fired, an email was reported. A **case** groups the alerts, evidence, decisions and actions that belong to one problem. Ten alerts about the same compromised account should become one case, not ten tickets. Grouping them shows the real size of the problem and prevents two analysts working the same incident without knowing. It also changes how you count: a month with 400 alerts and 25 cases tells a different story from a month with 400 cases, and the number of cases is closer to the amount of real work the SOC did.

### Design the record first

Before you build a workflow, decide what a case contains. A useful case has a unique ID, a title, a severity, a status, an owner, the affected assets and accounts, the linked alerts, a timeline and a closure code. Each field has a purpose. The owner says who is responsible right now. The linked alerts show what triggered the case. The timeline tells the story. The closure code feeds your reports later.

Where possible, make fields **fixed choices** instead of free text. If status can be typed freely, one analyst writes "in progress", another "investigating" and a third "WIP", and you can no longer count how many cases are open.

### Status, severity and priority

Keep **status values** few and clear. Five are usually enough: New, Triage, Investigating, Contained and Closed. Each status needs two rules: who owns the case in it and what must happen for it to move on. A long list of statuses means analysts guess which to use, and the data becomes unreliable.

**Severity** and **priority** are different things, and mixing them causes arguments. Severity describes how bad the event is if it is real: the potential impact on the business. Priority describes how soon someone must work on it. A severe event on a test machine may have low priority, and a minor event on a payroll server on pay day may have high priority. Define both in writing, and give each level a response target, such as "high: first response within 15 minutes".

### The timeline

The **timeline** is an ordered list of everything that happened in the case. Record each action with who or what did it and when. Actions taken by a playbook should appear under the automation's name, so a reader can tell human steps from automated ones. This matters when something goes wrong: if the sender was blocked by mistake, the timeline shows whether a person or the playbook did it, and on what evidence.

Here is a case record, shown as JSON, for a suspected account compromise:

```json
{
  "case_id": "CASE-2026-0412",
  "title": "Suspected account compromise: user jdoe",
  "severity": "high",
  "status": "Investigating",
  "owner": "analyst.a",
  "linked_alerts": ["ALRT-9921", "ALRT-9925"],
  "assets": ["WS-0142"],
  "timeline": [
    {"time": "2026-03-02T09:14:00Z", "actor": "playbook:phishing-report", "action": "Retrieved sender reputation"},
    {"time": "2026-03-02T09:31:00Z", "actor": "analyst.a", "action": "Reset password, revoked sessions"}
  ],
  "closure_code": null
}
```

Read it field by field. Two alerts are linked to one case, so the two alerts are one problem. The status says someone is actively working it, and `analyst.a` owns it. The first timeline entry has the actor `playbook:phishing-report`, which is the automation, and the second is a human. The `closure_code` is null because the case is still open.

### Evidence and access

Store **evidence** with the case: log extracts, screenshots, file hashes and exported emails, and note where each item came from. Evidence is what lets someone else check your conclusion later. Restrict who can open cases. A case can contain personal data, details of an unfixed weakness, or an investigation into a colleague's conduct, and not everyone in the company needs to see it. Give each case type a sensible default: most analysts can see ordinary malware cases, while a case about an employee is visible only to the people investigating it and to human resources. Keep a record of who opened sensitive cases, so that the access itself can be reviewed.

### Closing properly

Require a **closure code** and a short summary when a case closes. Typical codes are true positive (a real incident), benign true positive (the activity was real but allowed, such as an authorised security test), false positive (the alert was wrong) and duplicate. These codes feed the measures in lesson 5 and show which detections need tuning. A rule with a high false-positive rate is a candidate for fixing. Link cases to related cases and to the detection rule that created them, and over time repeat problems become visible.

### In practice

- Build a template for each common case type (phishing, malware, account compromise) with the fields and first tasks already in place.
- Let a playbook open a case, attach enrichment results and add timeline entries, but keep decisions such as closing a case or disabling an account as human approvals where the risk is high.
- Set **SLA** timers on the case, for time to first response and time to containment, and alert the shift lead when one is about to be missed.
- Review a sample of closed cases each month for missing evidence, weak summaries and wrong closure codes.

### Common mistakes

- Creating one case per alert, which splits a single incident into pieces that no one connects.
- Using free text for fields that should be fixed choices, which makes reporting impossible.
- Letting everyone see every case, including cases that involve staff conduct or personal data.
- Closing cases without a closure code or summary, so the lesson is lost.

### Key ideas

- A case groups the alerts, evidence, decisions and actions of one problem. An alert is a single signal.
- Design the record first: ID, title, severity, status, owner, assets, linked alerts, timeline and closure code.
- Use fixed choices, a few clear statuses, and separate severity from priority.
- Record every action in the timeline, with automated steps under the automation's name.
- Store evidence with the case, restrict access, and require a closure code and summary.

### Key terms

- **Case**: the record of one investigation, with its alerts, evidence, actions and outcome.
- **Timeline**: the ordered list of events and actions in a case.
- **SLA**: a service level agreement, here a target time for a response step.
- **Closure code**: a fixed value that states how and why a case was closed.
- **Severity / priority**: how bad an event is / how soon it must be worked on.
