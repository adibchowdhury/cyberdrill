# Module 68: Incident Management, On-Call and Runbooks

Every cloud estate has outages: an expired certificate, a bad deployment, a full disk, a provider problem. What separates a calm team from a chaotic one is not that it avoids incidents. It is that everyone knows who is in charge, what to do first, how to talk about it and how to learn afterwards. This module covers severity levels and roles, runbooks, the provider health tools, blameless postmortems and safe change. Module 67 covered security incidents specifically. This module covers the operational side that applies to every kind of outage.

## Lesson 1: Severity levels, incident commander and communications

An **incident** is an unplanned event that disrupts a service or lowers its quality. Teams handle many of them, so they need a shared way to say how bad one is and who is running it.

### Key ideas
- A **severity level** classifies an incident by its impact on users and the business, not by how interesting the cause is. A common scheme is Sev 1 (critical: the service is down or data is at risk), Sev 2 (major feature broken or many users slowed), Sev 3 (minor, workaround exists). Each organization defines its own, so learn yours.
- Severity decides the response: who is paged, how fast they must respond, how often updates go out, and whether leadership is told. It can be raised or lowered as facts arrive. Raise it early when unsure.
- During a serious incident, separate the **roles**. The **incident commander** coordinates and decides but does not debug. **Responders** investigate and fix. A **communications lead** updates stakeholders. A **scribe** keeps a timeline. On a small team one person may hold two roles, but the commander should not also be the main investigator.
- **Communications** have two audiences. The working channel (a chat room or a call) is for responders. Stakeholders need regular short updates in a fixed shape: what is affected, what we know, what we are doing, when the next update is. Send the update even when there is nothing new.
- Use a **status page** for customers where the service is public. State the effect on users, not internal guesses.
- **Mitigate first, find the cause later.** Roll back, fail over or turn a feature off to restore service. The root cause can wait for the postmortem.
- An **on-call rotation** shares the duty of being reachable. Good rotations have a primary and a backup, handovers, and fair limits so people can sleep.

### In practice
- Opening lines for an incident channel: "Sev 2 declared at 14:05. I am incident commander. Alex investigating, Priya on communications. Next update at 14:30."
- A stakeholder update template:

```text
Status: Investigating | Mitigating | Monitoring | Resolved
Impact: Customers cannot sign in to the portal (about 40% of attempts fail).
Known: Started 14:02 after the 14:00 certificate renewal job.
Doing: Rolling back the certificate change.
Next update: 14:30
```

- Page people with an alerting tool or with an Azure Monitor action group (module 48) that routes to phone, SMS or a paging service.
- Write the severity table down, with examples from your own services, so people do not argue about it during an incident.

### Common mistakes
- Letting the person who is debugging also try to run communications.
- Waiting for the cause before restoring service.
- Silence for an hour because "nothing has changed".
- Declaring a high severity late because nobody wanted to be alarmist.
- No handover when the on-call shift ends mid-incident.

### Key terms
- **Incident**: an unplanned disruption to a service.
- **Severity**: a level that ranks an incident's impact.
- **Incident commander**: the person who coordinates the response.
- **On-call**: the duty to respond to alerts outside normal hours.

## Lesson 2: Writing and automating runbooks

A **runbook** is a written procedure for a known task or failure. It lets a tired person at 3 a.m. act correctly without having to remember or invent the steps.

### Key ideas
- A good runbook has a clear **trigger** (which alert or symptom starts it), a **check** to confirm the problem, numbered **steps** with exact commands, a **verification** step, **escalation** contacts if it fails, and a **rollback** if a step makes things worse.
- Write for someone who has not seen the system before. Name the subscription, resource group and resource exactly. Link the dashboard to look at.
- Link alerts to runbooks. An alert that fires with no guidance trains people to ignore it, and the alert text should include the runbook link.
- Runbooks go stale. Review them after every incident that used them, and on a schedule. A runbook that fails during an incident should be fixed straight afterwards.
- **Automate** the stable, safe steps. Azure Automation runbooks (PowerShell or Python), Logic Apps, Azure Functions and Azure Monitor alert-triggered actions can restart a service or scale a resource. On AWS, **Systems Manager Automation** documents and EventBridge rules with Lambda do the same.
- Start by automating the diagnosis (collect logs, check status) before automating the fix. Add approval or a safe limit to any automated action that changes production, and log everything it does.
- Automation needs a **least-privilege identity** (module 14). A runbook that can delete anything is a risk of its own.

### In practice
- A runbook excerpt for an expired certificate:

```text
Trigger: Alert "Certificate expiring in 7 days" or users report certificate warnings.
Check:   Open the site and view the certificate dates, or run the command below.
Fix:     Renew in Key Vault, then update the binding on the gateway.
Verify:  Reload the site and confirm the new expiry date.
Escalate: Platform on-call, then the security lead.
```

```bash
echo | openssl s_client -connect www.contoso.example:443 -servername www.contoso.example 2>/dev/null | openssl x509 -noout -enddate
```

- A small automated diagnosis step, restarting an App Service after approval:

```bash
az webapp restart --resource-group rg-web --name app-contoso-prod
```

- Keep runbooks in the same place as your code or wiki, under version control, so changes are reviewed and dated.

### Common mistakes
- Runbooks that say "restart the server" without saying which one or how.
- Writing the runbook once and never testing it.
- Automating a risky fix with broad permissions and no limit.
- Putting passwords in a runbook instead of pointing to Key Vault (module 61).
- Hiding runbooks where on-call staff cannot reach them during an outage.

### Key terms
- **Runbook**: a documented, repeatable procedure.
- **Trigger**: the alert or symptom that starts a runbook.
- **Escalation**: passing the problem to a more senior or specialist person.
- **Rollback**: returning to the last known good state.

## Lesson 3: Service Health, Resource Health and provider outages

Not every outage is your fault. Providers have incidents, and you need to tell quickly whether the problem is in your configuration or theirs.

### Key ideas
- **Azure Service Health** shows problems on Azure itself that affect your subscriptions: service issues, planned maintenance and health advisories. It is personalized to the services and regions you use.
- **Azure Resource Health** shows the health of one specific resource, such as a VM, and says whether it is available, degraded or unavailable, with a reason (for example a platform event or something you did).
- The public **Azure status** page lists broad incidents. Service Health is more useful because it is filtered to you.
- On AWS the **AWS Health Dashboard** has the same two views: a public service status and a personal view of events affecting your account and resources. AWS Health events can also be sent to EventBridge.
- Create **Service Health alerts** and route them to an action group (module 48), so you hear from the provider before your users do.
- A provider outage changes what you do. You cannot fix it, but you can communicate, check whether your design allows a **failover** to another zone or region (module 46), and avoid making things worse with panic changes.
- Check the provider first for a sudden widespread failure across many resources, and check your own recent changes first when only your resources fail.

### In practice
- Create a Service Health alert for your subscription's regions and services:

```bash
az monitor activity-log alert create \
  --name sh-alert-prod --resource-group rg-ops \
  --scope /subscriptions/<subscription-id> \
  --condition category=ServiceHealth \
  --action-group <action-group-id>
```

- A triage order: Is Service Health showing an issue for my region and service? What does Resource Health say about the affected resource? What changed in the Activity Log in the last hour (module 63)?
- Check an AWS account's open events:

```bash
aws health describe-events --region us-east-1 --filter eventStatusCodes=open
```

- The AWS Health API has regional endpoints and may require a Business, Enterprise On-Ramp or Enterprise Support plan for programmatic access. Confirm the current rules.

### Common mistakes
- Spending two hours debugging your configuration during a provider incident.
- Never checking Service Health until someone asks.
- Blaming the provider for something an unreviewed change caused.
- Having no Service Health alert, so the first sign is a customer ticket.

### Key terms
- **Service Health**: Azure's view of provider incidents affecting you.
- **Resource Health**: the health status of one specific resource.
- **AWS Health Dashboard**: AWS's view of events affecting an account.
- **Failover**: switching to a standby copy of a service.

## Lesson 4: Blameless postmortems

A **postmortem** (or post-incident review) is the written review after an incident. A **blameless** one asks what in the system allowed the mistake, not who made it.

### Key ideas
- People make mistakes in every system. If a review punishes the person, people hide mistakes and the organization learns nothing. If it asks "how did our process make this easy to do?", it finds fixes that last.
- Hold the review soon, while memory is fresh, usually within a few days, and for every incident above an agreed severity.
- A postmortem contains: a short **summary**, the **impact** (who, how many, how long), a **timeline** with times, **detection** (how we found out, and how long it took), the **cause** and **contributing factors**, what went **well**, what went poorly, and **action items**.
- Use techniques such as the **five whys** to dig past the first answer. "The certificate expired" is a symptom. Why was nobody warned? Why was renewal manual? Why had the alert been removed?
- There is rarely one **root cause**. Incidents usually have several contributing factors, such as a missing alert, an out-of-date runbook and unclear ownership.
- Every action item needs an **owner**, a date and a way to check it was done. Prefer fixes that remove the risk (automatic renewal) over reminders to be careful.
- Share the report widely. Others in the company can avoid the same failure.

### In practice
- Draft a timeline from evidence, not memory: alert times, chat messages, the Activity Log and deployment records.
- An action item table:

| Action | Owner | Due | Type |
|---|---|---|---|
| Enable automatic certificate renewal in Key Vault | Platform team | 15 Jan | Prevent |
| Add expiry alert at 30 and 7 days | Monitoring | 8 Jan | Detect |
| Update the certificate runbook | On-call lead | 8 Jan | Respond |

- Language to prefer: "The renewal job was disabled during the migration and no alert covered it" over "Sam forgot to renew the certificate".

### Common mistakes
- Naming and shaming a person.
- Stopping at the first cause.
- Writing action items nobody owns, such as "be more careful".
- Holding the review weeks later, when details are lost.
- Writing the report and never checking the actions.

### Key terms
- **Postmortem**: a written review of an incident.
- **Blameless**: focused on system causes, not individual fault.
- **Contributing factor**: a condition that helped cause or worsen an incident.
- **Action item**: a tracked fix with an owner and due date.

## Lesson 5: Change management and safe deployment

Many incidents are caused by changes, which is why change is the first thing to check in an outage. Safe change practices reduce both the number of incidents and their size.

### Key ideas
- **Change management** is the process for deciding, approving, scheduling and recording changes. It can be light for low-risk changes and stricter for risky ones. Its purpose is to make sure someone has thought about impact and rollback, not to create paperwork.
- Classify changes: **standard** (pre-approved, low risk, routine), **normal** (reviewed and approved) and **emergency** (done fast to resolve an incident, reviewed afterwards).
- Every change should have a **plan**, a **test**, a **rollback plan**, and a time chosen to limit impact. Avoid large changes before weekends and holidays.
- Prefer **small changes**. A small change is easier to review, easier to roll back and easier to blame when something breaks.
- Use **safe deployment** techniques (module 55). Deploy to a test environment first. Use **blue-green** (switch traffic between two full environments), **canary** (send a small share of traffic to the new version) or **rolling** (replace instances gradually). Use **deployment slots** in App Service to swap after a warm-up, and **feature flags** to turn a feature off without redeploying.
- Make changes through infrastructure as code (modules 51 and 52) so they are reviewed, versioned and repeatable. Use **resource locks** and Azure Policy (module 57) to prevent accidental deletions.
- Include **health checks** and automatic rollback conditions. If error rates climb after a deployment, the pipeline should stop or revert.
- Keep a **change record** so that in an incident you can list what changed in the last hours.

### In practice
- Run a what-if before a template deployment to see what will change:

```bash
az deployment group what-if \
  --resource-group rg-web \
  --template-file main.bicep
```

- Swap an App Service staging slot into production, and swap back to roll back:

```bash
az webapp deployment slot swap \
  --resource-group rg-web --name app-contoso-prod \
  --slot staging --target-slot production
```

- A short change checklist: What is changing? Who approved it? How will we test it? How do we roll back? What will we watch afterwards, and for how long?
- Protect critical resources from deletion:

```bash
az lock create --name no-delete --lock-type CanNotDelete --resource-group rg-prod
```

### Common mistakes
- Treating every change as equally risky, so the process is skipped.
- A rollback plan that was never tried.
- Large batches of changes that make the cause of a failure impossible to find.
- Changing production directly in the portal and recording nothing.
- Making an emergency change and never reviewing it.

### Key terms
- **Change management**: the process of approving and recording changes.
- **Canary deployment**: releasing to a small share of users first.
- **Blue-green deployment**: switching traffic between two full environments.
- **Rollback plan**: the steps to undo a change.
