# Module 94: IT Service Management

IT service management (ITSM) is the discipline of running IT as a service people can rely on: every request and failure becomes a tracked ticket, work follows agreed rules, and the knowledge gained is kept for next time. Tools such as ServiceNow and Jira Service Management are built around it, but the habits matter more than the product. This module teaches you to sort tickets into the right type, set priority and SLAs, write notes others can use, escalate well, and turn solved problems into knowledge articles.

## Lesson 1: Incidents, requests and problems

Not every ticket is the same kind of work. ITSM, and the ITIL framework it grew from, separates **incidents**, **service requests** and **problems**, because each is handled differently and measured differently.

### Key ideas
- An **incident** is an unplanned interruption or reduction in quality of a service. "Nobody in Finance can open the shared drive" is an incident. The goal is to restore service quickly.
- A **service request** is a formal request for something that is normally provided: a new account, a software install, access to a folder. Request types are predictable and often follow an approved workflow.
- A **problem** is the underlying cause of one or more incidents. Fixing the cause stops incidents coming back. A problem record is opened when incidents repeat or a cause is unknown.
- Restoring service and finding the cause are separate jobs. A **workaround** (restart the service, use the secondary printer) closes the incident while the problem stays open until the cause is fixed.
- A **change** is a planned modification to the environment. A fix that needs a change is raised through change management (see Module 96).
- Classification drives everything after it: which queue the ticket enters, which SLA clock applies, who is allowed to approve it.
- Many tickets arrive mislabelled. A user writing "please fix my email" may be reporting an incident; "my email needs to be bigger" is a request. Read the content, not the title.

### In practice
- Sorting a morning queue:

```text
INC  "Cannot print to Floor 2 printer, all staff affected"      -> incident
REQ  "New starter Maria Lopez needs laptop and AD account"      -> service request
INC  "VPN drops every afternoon for three users this week"      -> incident, link to a problem
PRB  "Root cause of afternoon VPN drops"                        -> problem record
```

- Linking records keeps the history clear: attach the three VPN incidents to the one problem record. When the cause is fixed, the problem record explains why the incidents stopped.
- If a ticket system supports categories and sub-categories, pick the most specific one. Reports about "Email" are far less useful than reports about "Email > Mailbox full".

### Common mistakes
- Treating every ticket as an incident, which hides routine requests and inflates incident counts.
- Closing an incident with a workaround and never opening a problem, so the same failure returns every week.
- Changing production to fix an incident without a change record.
- Choosing a vague category because it is quicker, which ruins reporting.

### Key terms
- **Incident**: an unplanned interruption or degradation of a service.
- **Service request**: a standard request for something the service desk normally provides.
- **Problem**: the underlying cause of one or more incidents.
- **Workaround**: a temporary way to restore service without fixing the cause.
- **ITIL**: a widely used set of IT service management practices.

## Lesson 2: Priority and SLAs

With a full queue, the order of work matters. **Priority** decides what gets attention first, and a **service level agreement (SLA)** puts a time on it.

### Key ideas
- **Impact** is how much of the business is affected: one user, a department, everyone. **Urgency** is how quickly the business needs it fixed. A single executive unable to work may be low impact but high urgency.
- Many organizations combine the two in a **priority matrix**. A common pattern is P1 (critical), P2 (high), P3 (medium), P4 (low), but the labels and rules belong to each organization.
- An **SLA** is an agreement with the customer about service levels, usually a time to respond and a time to resolve per priority. An **OLA** (operational level agreement) is an internal agreement between teams, and an **underpinning contract** is the same kind of commitment from an outside vendor.
- The SLA clock normally runs only during agreed **business hours** or support hours, and it can be **paused** when the ticket waits on the customer. Know what your tool allows.
- Response and resolution are different. **Response** means someone acknowledged and began work; **resolution** means service is restored.
- Priority can change. If a "low" issue turns out to affect a whole site, raise it and note why.
- Do not set priority by who shouts loudest. Base it on impact and urgency and record the reasoning.

### In practice
- An example matrix (your organization's will differ):

```text
Impact \ Urgency   High   Medium   Low
Company-wide       P1     P2       P3
Department         P2     P3       P3
Single user        P3     P4       P4
```

- Example targets, only illustrative:

```text
P1  respond 15 min   resolve 4 h    (24x7)
P2  respond 1 h      resolve 8 h
P3  respond 4 h      resolve 3 days
P4  respond 1 day    resolve 5 days
```

- Working a queue: handle breaching or soon-to-breach P1 and P2 first, then take P3 and P4 by their due times, not by arrival order. Most ticketing tools show time remaining; sort by it.
- If an SLA will be missed, say so early in the ticket and tell the requester, rather than letting it breach silently.

### Common mistakes
- Setting every ticket to high priority, which makes the priority field meaningless.
- Pausing the SLA clock for reasons the agreement does not allow.
- Confusing response and resolution times.
- Ignoring a ticket that is "only" low priority until it breaches.

### Key terms
- **Impact**: how much of the business is affected.
- **Urgency**: how quickly a fix is needed.
- **SLA**: an agreed service target between provider and customer.
- **OLA**: an internal agreement between support teams.
- **Breach**: missing an SLA target.

## Lesson 3: Write good ticket notes

A ticket is a record that other people will read when you are not there: the next shift, the escalation team, an auditor, or you in six months. Good notes make all of those readers faster.

### Key ideas
- Write notes so someone with no context can understand them. State what the problem is, who is affected, what you checked and what happened.
- Record **facts**, not impressions. "Ping to 10.20.1.5 failed from the user's PC, succeeded from my PC" beats "network seems bad".
- Note each step in order with the **result**, including steps that did not help. Negative results save the next person from repeating them.
- Include exact **error messages**, event IDs, hostnames and timestamps. Copy them rather than paraphrase.
- Use **internal notes** for technical detail and **customer-visible updates** for plain-language status. Never put passwords or sensitive personal data in either; reference the vault entry or secure channel.
- Update the ticket when something changes, not only at the end. A short update every time the status changes keeps the requester informed.
- A good **resolution note** says what the cause was, what you did and how you confirmed it worked.
- Stay professional. Tickets can be read by the customer and by auditors.

### In practice
- A weak note and a strong one:

```text
Weak:   Fixed. User OK.

Strong: Cause: user's profile cached an old password after reset, so Outlook
        kept prompting. Action: removed the stored credential for the mail
        server in Credential Manager, restarted Outlook, signed in with the
        new password. Verified: mail synced and user confirmed 14:20.
```

- A customer-visible update in plain language:

```text
We have found that your laptop is low on disk space, which is slowing
Outlook. We are clearing temporary files now and will confirm by 15:00.
```

- Before closing, check the ticket against a simple list: Is the cause stated? Is the fix described? Did the requester confirm it works? Is the category correct?

### Common mistakes
- Closing a ticket with a one-word note such as "done".
- Writing only what worked and leaving out what was ruled out.
- Pasting credentials or private data into the ticket.
- Writing customer updates full of jargon.

### Key terms
- **Internal note**: a ticket entry visible only to staff.
- **Customer update**: a ticket entry the requester can see.
- **Resolution note**: the closing summary of cause, action and verification.
- **Audit trail**: the recorded history of what was done on a ticket.

## Lesson 4: Escalation

No one resolves every ticket alone. **Escalation** means handing a ticket to someone with more skill, authority or time, and doing it in a way that loses nothing.

### Key ideas
- **Functional escalation** moves a ticket to a team with deeper skills (from tier 1 to tier 2 to a specialist or vendor). **Hierarchical escalation** raises it to a manager when authority or resources are needed, or when an SLA is at risk.
- Escalate when you are out of steps in the runbook, the SLA is about to breach, the impact is bigger than first thought, or a decision above your authority is needed. Do not escalate just to avoid work.
- Before escalating, **do the basics** and write them down: reproduce the problem, check the obvious causes, and gather logs and error text.
- An escalation note should let the receiver start work without calling you: summary, impact, what you tried, what you found, relevant logs and the exact ask.
- **Major incidents** (a P1 affecting many users) follow a defined process: an incident manager, a communication cadence and often a bridge call.
- Keep ownership clear. If you hand over a ticket, say who owns it now. If you only ask for help, say you still own it.
- Tell the requester that the ticket moved and what happens next. Follow up if the new team has not responded within their target.

### In practice
- An escalation note that works:

```text
To: Server team (tier 2)
Impact: 40 users in Finance cannot open \\fs01\finance since 09:10. P2.
Checked: fs01 is up; ping and RDP work; the Server service is running.
Found: Event ID 7 in System log on fs01 at 09:08 for the disk driver;
       Disk Management shows the E: volume offline.
Tried: nothing changed on the server, to avoid risk.
Ask: bring E: online or advise; SLA resolve target is 17:10.
```

- Contact lists and on-call rotations should be documented so you know whom to reach and how out of hours.
- When a vendor ticket is needed, include the vendor reference number in your own ticket so both stay linked.

### Common mistakes
- Escalating with "please look" and no detail.
- Waiting until the SLA has already breached.
- Changing things while troubleshooting, then handing over without saying what changed.
- Losing track of who owns the ticket after a handover.

### Key terms
- **Tier 1 / tier 2 / tier 3**: levels of support, from first contact to deep specialists.
- **Functional escalation**: handing to a team with more skill.
- **Hierarchical escalation**: raising to management.
- **Major incident**: a high-impact incident handled with a special process.
- **Handover**: transfer of ownership of a ticket.

## Lesson 5: Knowledge articles

Every solved ticket is a chance to solve the next one faster. A **knowledge article** captures the fix in a form others can find and follow, which reduces repeat tickets and lets users help themselves.

### Key ideas
- Write an article when a problem recurs, the fix is not obvious, or you would otherwise explain it again. Not every ticket deserves one.
- A good article has a **title that matches how people describe the problem**, the symptoms, the cause where known, the steps to fix and how to confirm it worked.
- Write for the reader's skill level. An article for the service desk can use tools they have; one for end users must avoid admin rights and jargon.
- Keep each article to one problem. Two problems means two articles.
- Include applicable versions, such as the Windows or Office version, and screenshots only where they genuinely help.
- Add **tags or keywords** so search finds it, including the exact error text.
- Articles need a lifecycle: draft, review by a second person, published, then periodically reviewed and retired when obsolete. Many tools let you attach an article to the ticket that used it, which shows which articles are actually helping.
- Never put secrets in articles.

### In practice
- A short article:

```text
Title:    Outlook keeps asking for a password after a reset
Symptoms: Outlook shows repeated sign-in prompts after the user's
          password was changed.
Cause:    An old credential is stored in Windows Credential Manager.
Fix:
  1. Close Outlook.
  2. Open Credential Manager > Windows Credentials.
  3. Remove entries for the mail server.
  4. Start Outlook and sign in with the new password.
Verify:   Mail syncs without further prompts.
Applies:  Windows 10 and 11, Outlook desktop client.
Owner:    Service desk lead   Reviewed: 2026-12-01
```

- Linking: when you resolve a ticket with an article, link it. When no article exists and you wrote one, link the new article to the ticket.
- Track usage: articles never linked to tickets after several months are candidates for review.

### Common mistakes
- Writing articles nobody can find because the title uses internal jargon.
- Combining several fixes in one long article.
- Never reviewing articles, so they describe retired software.
- Writing the article in the ticket only and not publishing it.

### Key terms
- **Knowledge article**: a documented problem and its tested solution.
- **Self-service**: letting users solve common issues themselves from the knowledge base.
- **Knowledge base**: the searchable collection of articles.
- **Article lifecycle**: draft, review, publish, review again, retire.
