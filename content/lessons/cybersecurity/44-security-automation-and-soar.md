# Module 44: Security Automation and SOAR

A SOC receives more alerts than people can read, and much of the work on each one is the same: look up the address, check who the user is, see whether the file is known. **Security automation** hands those repeatable steps to software so analysts spend their time on judgement. **SOAR** (Security Orchestration, Automation and Response) is the name for the tools that do this. This module covers why SOCs automate, the building blocks of a SOAR playbook, automatic enrichment, the real risks of automating response, and how to measure whether automation helps. Examples use the documentation address ranges (198.51.100.0/24 and 203.0.113.0/24), invented names and the defensive view only.

## Lesson 1: Why SOCs automate: volume, speed and consistency

Automation is a way to give analysts their time back, not a way to remove them.

### Key ideas
- A SOC faces three pressures: **volume** (more alerts than people can review, module 42), **speed** (the longer an attacker is active, the more damage is possible) and **consistency** (two analysts handling the same alert may do different things).
- Many alert types need the same first steps every time: look up the indicators, collect context about the user and host, and check for similar alerts. These steps are repetitive, rule-based and low risk, which makes them good candidates for automation.
- Judgement-heavy steps are poor candidates: deciding whether a senior executive's account should be disabled, or whether to take a production server offline, depends on business context.
- **Automation** means a task runs without a person doing each step. **Orchestration** means connecting several tools so they work together in one process. **Response** is the action taken, such as isolating a host or blocking a sender. SOAR covers all three.
- Automation reduces **alert fatigue** (module 42) by clearing routine work, and it makes handling **consistent and recorded**, which helps audits and training.
- Before automating, you need a process that already works by hand. Automating a poor process only produces poor results faster.

### In practice
- List the steps analysts take for one common alert, then mark each as repetitive and safe, or judgement-based.
- Start with read-only tasks such as lookups and ticket creation. Add actions that change systems later, once the lookups are trusted.
- Ask analysts which tasks they find most tedious; those are often the best first candidates.

### Common mistakes
- Trying to automate everything at once, including decisions that need a human.
- Automating a process nobody has written down, so each person's "how we do it" is lost.
- Expecting automation to fix poor detections. A noisy rule still produces noise, just faster.

### Key terms
- **SOAR**: tools that orchestrate security products, automate repetitive tasks and run response actions.
- **Orchestration**: connecting different tools so they work together in one workflow.
- **Alert fatigue**: reduced attention caused by too many low-value alerts.

## Lesson 2: SOAR concepts: playbooks, triggers, actions and integrations

A playbook is a written procedure that a machine can follow.

### Key ideas
- A **playbook** (sometimes called a runbook) is a defined sequence of steps for a type of event, such as "reported phishing email" or "malware detected on endpoint". In SOAR it is built as a workflow of connected steps.
- A **trigger** starts the playbook: a SIEM alert (module 34), an email sent to a phishing mailbox, a ticket created or a manual click by an analyst.
- **Actions** are the steps: query a service, enrich data, create or update a ticket, send a message, or change something in another system such as quarantining an email.
- **Integrations** (also called connectors or apps) link the SOAR platform to other tools through their **APIs** (application programming interfaces). Typical integrations are the SIEM, the EDR (module 14), the email security gateway, the identity provider, a ticketing system and threat intelligence sources (module 38).
- Playbooks use **conditions** (if the sender domain is known bad, then...), **loops** (for each URL in the email) and **approval steps** that pause until a person decides.
- A **case** or incident record collects everything the playbook found, so the analyst sees one summary instead of opening six tools.
- Treat playbooks like code: store them in version control where the platform allows it, review changes and test before use. A broken playbook runs at machine speed.

### In practice
- Draw the playbook on paper first as boxes and arrows: trigger, enrichment, decision, action, close. Build it only when the drawing makes sense to a colleague.
- Give each integration its own **service account** with the least privilege needed (module 6), not a shared administrator account.
- Write what each playbook does and who owns it. When the email gateway changes, the owner knows to retest it.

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

### Common mistakes
- Using one powerful account for every integration, so a stolen key gives full control of many systems.
- Hard-coding secrets such as API keys in the playbook instead of using the platform's secret storage.
- Building a playbook that no one owns, which breaks quietly after a tool is upgraded.

### Key terms
- **Playbook**: a defined workflow of steps for a type of security event.
- **Trigger**: the event that starts a playbook.
- **API**: an interface that lets one program request data or actions from another.
- **Approval step**: a point where the playbook waits for a human decision.

## Lesson 3: Enrichment: looking up reputation, users and assets automatically

Enrichment adds context to an alert before a person looks at it.

### Key ideas
- **Enrichment** means automatically adding information to an alert. A raw alert might say only "connection to 203.0.113.50"; an enriched alert says what that address is, who owns the host and whether the user is travelling.
- Common enrichment sources are: **threat intelligence** (reputation of an address, domain or file hash, module 38), the **asset inventory** (who owns the host, what it does, how critical it is), the **identity system** (the user's department, role and recent sign-ins) and **internal history** (has this alert fired for this host before?).
- Enrichment is **read-only**, so it is the safest and most valuable thing to automate first.
- A reputation result is **evidence, not a verdict**. A clean result means "not known to be bad", not "safe". New attacker infrastructure has no history yet. A bad result may come from stale or shared data.
- A **sandbox** can open a suspicious attachment or URL in an isolated environment and report what it does. This is a standard enrichment step for phishing, run in the vendor's or your own isolated system, never on an analyst's workstation.
- Enrichment can leak data. Sending an internal file hash or URL to a public lookup site tells that site about your organisation. Know what each service retains and avoid submitting sensitive documents.
- Enrichment has limits: services apply **rate limits**, can be slow or can be down. A playbook should handle a failed lookup and carry on with a note, not stop silently.

### In practice
- Show enrichment results next to the alert, with the source and time of each lookup, so the analyst can judge how old and how reliable it is.
- Use the asset inventory to raise priority: the same alert on a domain controller matters more than on a lab machine.
- For file lookups, submit the hash first. Only upload the file itself if policy allows.

### Common mistakes
- Treating "no results" as "safe".
- Submitting private documents to a public scanning site.
- Piling on so many lookups that the alert takes minutes to appear. Enrich what changes the decision.

### Key terms
- **Enrichment**: adding context, such as reputation, ownership and history, to an alert.
- **Sandbox**: an isolated environment where suspicious files or links can be run safely.
- **Reputation**: a service's opinion of whether an address, domain or file is known to be malicious.

## Lesson 4: Automation risks: false positives, approvals and rollback

An automated action is only as safe as the detection that triggers it.

### Key ideas
- The main risk is a **false positive** that triggers a harmful action. If a playbook automatically disables an account or blocks an address on a weak signal, a mistake can lock out a real employee or cut off a customer, at machine speed and at scale.
- Match the level of automation to the **confidence** of the signal and the **impact** of the action. A common model has three levels: fully automatic for low-impact actions such as adding a note; **human-in-the-loop** where a person approves before an action that changes something; and manual for high-impact decisions.
- Prefer **reversible actions**. Quarantining an email or isolating a host with an EDR tool (module 14) can be undone. Deleting data cannot. Design each action with an **undo** or **rollback** step and test it.
- Use **guardrails**: limits on how many hosts or accounts a playbook can change in an hour, allow-lists of systems it must never touch (domain controllers, executive accounts, emergency access accounts), and a **kill switch** to turn a playbook off quickly.
- Automation expands what an attacker can abuse. If an attacker can make your detection fire on purpose, for example by sending emails that look like phishing from a partner's domain, a playbook that blocks the domain could be used to cause an outage. Treat playbook input as **untrusted** (module 45).
- Log everything the automation does: which playbook ran, on what input, who approved, and what changed. Without that record you cannot investigate a mistake or satisfy an audit.
- Automation needs **maintenance**. Tools change their APIs, and detection rules change. Test playbooks regularly and monitor for failures.

### In practice
- Run a new playbook in **monitor mode** first: it records what it would have done without doing it. Compare with what analysts actually decided, then enable actions.
- Approval requests should show the evidence, the proposed action and what it will affect, so the approver can decide in seconds.
- Review playbook outcomes monthly: how often did analysts reverse or override it?

### Common mistakes
- Enabling automatic blocking straight away on a detection that has not been tuned (module 36).
- Letting the playbook act on high-value accounts or servers without a person.
- Building an action with no undo path.
- Forgetting to tell other teams. An automatic block is a surprise outage to the people who depend on that service.

### Key terms
- **Human-in-the-loop**: a design where a person must approve before an automated action runs.
- **Rollback**: undoing an action to return to the previous state.
- **Guardrail**: a limit that stops automation from causing wide damage.
- **Kill switch**: a control to disable an automation immediately.

## Lesson 5: Measuring automation: time saved and mean time to respond

If you cannot show that automation helped, you cannot know whether to keep it.

### Key ideas
- Choose metrics before you automate so you can compare before and after. Common ones are **mean time to detect (MTTD)**, **mean time to respond (MTTR)**, the number of alerts handled per analyst and the share of alerts closed without manual work.
- Be careful with "MTTR": the R is used for **respond**, **resolve**, **recover** or **remediate** by different organisations. State which one you mean and which start and end times you measure, for example from alert creation to containment.
- A **mean** (average) is pulled up by a few very slow cases. Report the **median** as well, and the slowest cases separately.
- **Time saved** can be estimated as: runs per month multiplied by minutes saved per run. Measure the minutes saved by timing the manual process before automation, not by guessing.
- Measure **quality** as well as speed: how often did analysts reverse or correct the playbook's decision, and how many false positives did it cause? A faster wrong answer is not an improvement.
- Beware of **vanity metrics**. "The playbook ran 10,000 times" says nothing about whether it helped. Pair a volume figure with an outcome figure.
- Use the results to decide what next: automate more, fix a weak playbook or retire one that costs more to maintain than it saves.

### In practice
- Record a baseline for a month before enabling the playbook, then compare the same measures afterwards.
- Include the cost of maintenance in your assessment: time spent fixing and updating playbooks.
- Share the figures with the SOC manager in a short report with one chart and one recommendation.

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

### Key terms
- **MTTD**: mean time to detect, from when activity begins to when it is detected.
- **MTTR**: mean time to respond (or resolve, recover or remediate): always define which.
- **Median**: the middle value, less affected by extreme cases than the mean.
- **Baseline**: measurements taken before a change, used for comparison.

## Lesson 6: Case management design

Alerts and playbook runs come and go, but an investigation needs a lasting record. A case is that record: one place that holds everything about a single incident or investigation.

### Key ideas
- An **alert** is a single signal. A **case** groups the alerts, evidence, decisions and actions that belong to one problem. Ten alerts about the same compromised account should become one case, not ten tickets.
- Design the **case record** before you build the workflow. Useful fields are: a unique ID, title, severity, status, owner, affected assets and accounts, linked alerts, a timeline, and a closure code.
- Keep **status values** few and clear, for example New, Triage, Investigating, Contained, Closed. Every status should have a defined owner and a rule for moving on. A long list of statuses means analysts guess which to use.
- **Severity** and **priority** are different. Severity describes the impact of the event. Priority describes how soon someone must work on it. Define both in writing, with a response target for each level.
- Record each **action in the timeline** with who or what did it and when. Actions taken by a playbook should appear in the timeline under the automation's name, so a person can tell human and automated steps apart.
- Store **evidence** with the case (logs, screenshots, file hashes, exported emails) and note where each item came from. Restrict access, because a case can contain personal data and details of an unfixed weakness.
- Require a **closure code** and a short summary when a case closes, such as true positive, benign true positive, false positive or duplicate. These codes feed the metrics from lesson 5 and show which detections need tuning.
- Link cases to other cases and to the detection rule that created them. Over time this shows repeat problems.

### In practice
- Build a template for each common case type (phishing, malware, account compromise) with the fields and first tasks already in place.
- Let a playbook open a case, attach enrichment results and add timeline entries, but keep decisions such as closing a case or disabling an account as human approvals where the risk is high.
- Set **SLA** timers on the case: time to first response and time to containment, and alert the shift lead when one is about to be missed.
- Review a sample of closed cases each month for missing evidence, weak summaries and wrong closure codes.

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

### Common mistakes
- Creating one case per alert, which splits a single incident into pieces that no one connects.
- Using free text for fields that should be fixed choices, which makes reporting impossible.
- Letting everyone see every case, including cases that involve staff conduct or personal data.
- Closing cases without a closure code or summary, so the lesson is lost.

### Key terms
- **Case**: the record of one investigation, with its alerts, evidence, actions and outcome.
- **Timeline**: the ordered list of events and actions in a case.
- **SLA**: a service level agreement, here a target time for a response step.
- **Closure code**: a fixed value that states how and why a case was closed.
