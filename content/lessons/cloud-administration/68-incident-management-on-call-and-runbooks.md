# Module 68: Incident Management, On-Call and Runbooks

Every cloud estate has outages: an expired certificate, a bad deployment, a full disk, a provider problem. What separates a calm team from a chaotic one is not that it avoids incidents. It is that everyone knows who is in charge, what to do first, how to talk about it and how to learn afterwards. This module covers severity levels and roles, runbooks, the provider health tools, blameless postmortems and safe change. Module 67 covered security incidents specifically. This module covers the operational side that applies to every kind of outage.

## Lesson 1: Severity levels, incident commander and communications

At 14:02 on a Tuesday, customers of Contoso Shop (an example online store) start seeing a browser warning, "Your connection is not private", when they open `www.contoso.example`. The certificate that proves the site's identity has expired. Within minutes the support inbox fills, two engineers start digging into the web servers, the sales director asks in three different chat rooms what is going on, and nobody is sure who is allowed to decide anything. We will follow this one outage through the whole module. This lesson is about the first minutes: how a team agrees how bad an incident is, who runs it and how it keeps everyone else informed. By the end you will be able to classify an incident, name the roles in a response and write a clear status update.

### What an incident is and why teams rank them

An **incident** is an unplanned event that disrupts a service or lowers its quality. A web server restarting by itself once is an event; the store being unusable for customers is an incident. Teams handle many incidents, and they cannot treat them all as emergencies, or people burn out and real emergencies get lost in the noise. So they agree a shared scale called **severity levels**.

A severity level ranks an incident by its effect on users and the business, never by how interesting the cause is. A common scheme has three levels. Sev 1 is critical: the service is down, or data is at risk. Sev 2 is major: an important feature is broken or many users are slowed. Sev 3 is minor: something is wrong but a workaround exists. There is no universal standard. Each organization defines its own levels and its own examples, so the first thing to do in a new job is find yours.

The level matters because it decides the response: who is paged, how quickly they must answer, how often updates go out and whether senior leaders are told. For Contoso, a certificate error on the customer-facing site means customers cannot safely buy anything, so the team declares Sev 1. Severity is not fixed. It can be raised or lowered as facts arrive. When you are unsure, raise it early. Lowering a level costs nothing, while declaring it late costs time.

### Roles during a serious incident

A good response separates the jobs that people otherwise try to do all at once. In a Sev 1 or Sev 2 the usual roles are these.

The **incident commander** coordinates the response and makes the decisions: what to try, when to escalate, when to call the incident over. The commander does not debug. This feels odd to technical people, but someone who is looking at logs cannot also be watching the clock, keeping the stakeholders informed and deciding whether to roll back. If the commander starts typing commands, the role is empty.

**Responders**, sometimes called subject matter experts, investigate and fix. They report what they find to the commander. The **communications lead** writes the updates for people outside the response. The **scribe** keeps a timeline of what was seen and done, with times, which becomes the raw material for the postmortem in Lesson 4.

On a small team one person may hold two roles, for example commander and scribe. What matters is that the commander is not also the main investigator and that everyone knows who holds which role. The commander says so at the start, in plain words.

### Keeping people informed

A response has two audiences with different needs. The **working channel**, a chat room or a call, is for the responders: it is noisy, technical and full of half-formed ideas. Stakeholders such as managers, support staff and customers do not want that stream. They want a short update at a predictable rhythm, always in the same shape: what is affected, what we know, what we are doing and when the next update comes.

Send the update on time even if nothing has changed ("Still investigating, no change, next update at 14:30"). An hour of silence makes people assume the worst and start asking for private status, which pulls the responders away from the work. Where the service is public, a **status page** tells customers what is happening. Describe the effect on users, such as "some customers cannot sign in", and keep internal guesses about causes off it.

### Mitigate first, find the cause later

The most important rule of incident management is to **restore service first and investigate afterwards**. Mitigation means any action that reduces the harm quickly: rolling back a change, failing over to a standby, switching a feature off, adding capacity or installing a temporary fix. It does not need to explain why the problem happened. At Contoso the quickest mitigation is to install a fresh certificate, and the question of why the old one was allowed to expire waits for the postmortem. Teams that insist on understanding the cause before acting prolong outages.

### Sharing the duty of being reachable

Incidents do not wait for office hours, so teams share the duty with an **on-call rotation**. At any time one person, the primary, is expected to respond to alerts within an agreed time, and a second person, the backup, is reachable if the primary is not. Good rotations have fair limits, so people can sleep and are not on call every week, and a handover at the end of each shift so an incident that runs across the boundary is not dropped. On-call works only if alerts are meaningful: an alert that wakes someone must mean that someone needs to act.

### In practice

- Open an incident channel with a clear first message. The commander states the level, the roles and the next update time:

```text
Sev 1 declared at 14:05. I am incident commander.
Alex is investigating, Priya is on communications, Sam is scribe.
Customers see a certificate warning on www.contoso.example.
Next update at 14:30.
```

- Use the same shape for every stakeholder update:

```text
Status: Investigating | Mitigating | Monitoring | Resolved
Impact: Customers cannot safely use the store (browser warning on every visit).
Known: Started 14:02. The site certificate expired at 14:00.
Doing: Installing a renewed certificate on the gateway.
Next update: 14:30
```

- Page people through an alerting tool, or an Azure Monitor **action group** (a saved list of who and what to notify, covered in module 48) that routes to phone, text message or a paging service.
- Write the severity table down with examples from your own services, so people do not argue about it in the middle of an incident.

### Common mistakes

- Letting the person who is debugging also try to run communications.
- Waiting for the cause before restoring service.
- Silence for an hour because "nothing has changed".
- Declaring a high severity late because nobody wanted to be alarmist.
- No handover when the on-call shift ends mid-incident.

### Key ideas

- A severity level ranks an incident by impact on users and the business, and decides how big the response is. It can change as facts arrive, and when unsure you raise it.
- A serious incident has separate roles: commander, responders, communications lead and scribe. The commander decides and does not debug.
- Responders and stakeholders need different channels. Stakeholder updates have a fixed shape and a promised time, even when nothing has changed.
- Restore service first and find the cause afterwards.
- On-call rotations share the duty with a backup, fair limits and handovers.

### Key terms

- **Incident**: an unplanned disruption to a service.
- **Severity**: a level that ranks an incident's impact.
- **Incident commander**: the person who coordinates the response.
- **Mitigation**: an action that reduces harm quickly without necessarily fixing the cause.
- **On-call**: the duty to respond to alerts outside normal hours.

## Lesson 2: Writing and automating runbooks

Contoso's certificate expired because renewing it was something one engineer knew how to do, and that engineer was on holiday. The steps were in a head, not on a page. A **runbook** is a written procedure for a known task or failure, and it exists so that a tired person at 3 a.m. can act correctly without having to remember or invent the steps. After this lesson you will be able to write a runbook someone else can follow, link it to the alert that needs it, and decide which steps are safe to automate.

### What a good runbook contains

A runbook is only useful if a person who has never touched the system can follow it under stress. That shapes what goes in it.

It starts with a **trigger**: which alert or symptom means this runbook applies, for example "Certificate expiring in 7 days" or "users report browser warnings". Then comes a **check** that confirms the problem is real before you change anything, such as a command that prints the certificate's expiry date. Then come numbered **steps**, each with the exact command or portal location, not "restart the server" but "restart the App Service `app-contoso-prod` in resource group `rg-web`". After the steps comes a **verification**: how to prove the fix worked. Last come **escalation** contacts, who to call if the runbook fails, and a **rollback**, how to undo a step that makes things worse.

Writing for a stranger means naming everything: the subscription, resource group and resource, and linking to the dashboard to look at. Anything you would have to know in advance should be written down.

### Connecting runbooks to alerts

A runbook nobody finds is no help. Link each alert to its runbook, and put the link in the alert's text. An alert that fires with no guidance trains people to ignore it, while an alert that says "certificate expires in 7 days, runbook: <link>" lets the on-call person start in the right place. If you have two hundred alerts and ten runbooks, the gap is itself a to-do list: write a runbook for each alert that wakes someone.

Runbooks also go stale. Systems change, commands change, and a runbook that was right last year may now be wrong. Review a runbook every time an incident uses it, and on a schedule even when none does. If a runbook fails during an incident, fixing it is the first action afterwards. Keep runbooks in the same place as the code or in a wiki under version control, so changes are reviewed and dated, and make sure on-call staff can reach them during an outage. A runbook stored on the server that is down is no help.

### Automating the safe steps

Once a procedure is stable and well understood, a machine can do some of it. Azure offers several tools: Azure Automation runbooks (written in PowerShell or Python), Logic Apps, Azure Functions, and alert-triggered actions from Azure Monitor that can restart a service or scale a resource. AWS offers Systems Manager Automation, which runs documents (also called runbooks) that perform steps, and EventBridge rules that start functions in response to events.

Automate in a sensible order. Start with **diagnosis**: a script that collects the logs, checks the certificate expiry and posts the result into the incident channel saves minutes and cannot break anything. Automate the fix later, and only when it is safe to repeat. For any automated action that changes production, add an approval step or a safe limit (for example, "restart at most one instance at a time"), and log everything it does.

Automation needs an identity to act as, and that identity should follow **least privilege**, which means giving it only the permissions its task needs (module 14 explains service principals and managed identities). A runbook that is allowed to delete anything is a risk of its own: a bug or an attacker turns it into the outage. In the Contoso case the best fix is not a better runbook but removing the manual step altogether: Key Vault can renew certificates automatically when they come from a certificate authority it has a partnership with (DigiCert and GlobalSign at the time of writing), and it can email contacts before expiry for any other certificate. With automatic renewal in place, the runbook becomes "check that renewal is working" instead of "renew by hand".

### Keeping secrets out

Runbooks often need credentials, for example to log in to a device or to call a vendor's support line. Never write a password or key in a runbook. Instead, point to where it is stored, such as a Key Vault secret (module 61), and say who may read it and how to request access. A runbook is meant to be shared widely and copied into tickets and chat, which makes it a poor place for secrets, and a secret pasted into one is hard to take back once it has spread.

### In practice

- A runbook for an expired or expiring certificate, written as plain text a stranger can follow:

```text
Trigger:  Alert "Certificate expiring in 7 days", or users report certificate warnings.
Check:    Open the site and view the certificate dates, or run the command below.
Fix:      Renew the certificate in Key Vault, then update the binding on the gateway.
Verify:   Reload the site and confirm the new expiry date.
Rollback: Re-bind the previous certificate if the new one is rejected.
Escalate: Platform on-call, then the security lead.
```

- The check command reads the certificate the server presents and prints when it expires. `s_client` connects to the site, `-servername` sets the name the site expects, and `x509 -noout -enddate` prints only the expiry date:

```bash
echo | openssl s_client -connect www.contoso.example:443 -servername www.contoso.example 2>/dev/null | openssl x509 -noout -enddate
```

The output is a single line such as `notAfter=Dec 15 14:00:00 2026 GMT`. If that date is in the past, you have found the problem.

- A small step that could be automated after approval is restarting a web app. `az webapp restart` restarts an App Service app by name:

```bash
az webapp restart --resource-group rg-web --name app-contoso-prod
```

- Keep runbooks next to the code, review changes to them like any other change and date every edit.

### Common mistakes

- Runbooks that say "restart the server" without saying which one or how.
- Writing the runbook once and never testing it.
- Automating a risky fix with broad permissions and no limit.
- Putting passwords in a runbook instead of pointing to Key Vault (module 61).
- Hiding runbooks where on-call staff cannot reach them during an outage.

### Key ideas

- A runbook has a trigger, a check, numbered steps with exact commands, a verification, escalation contacts and a rollback, and is written for someone who has never seen the system.
- Link every alert to its runbook, review runbooks after each use and keep them where on-call staff can reach them.
- Automate diagnosis first and fixes later, with approvals or limits, and give automation a least-privilege identity.
- Where possible, remove the manual step entirely, as with automatic certificate renewal.
- Never put secrets in a runbook.

### Key terms

- **Runbook**: a documented, repeatable procedure.
- **Trigger**: the alert or symptom that starts a runbook.
- **Escalation**: passing the problem to a more senior or specialist person.
- **Rollback**: returning to the last known good state.
- **Least privilege**: giving an identity only the permissions its task needs.

## Lesson 3: Service Health, Resource Health and provider outages

Suppose that, instead of an expired certificate, Contoso's web servers had suddenly become unreachable at 14:02 with no change made by anyone. Is the fault in Contoso's configuration or in the cloud provider's data center? The answer decides everything: if it is the provider, no amount of debugging will fix it, but communicating and failing over might. After this lesson you will know where Azure and AWS publish their own health information, how to read it and how to be told before your users tell you.

### Three views of Azure's health

Azure Service Health is not one tool but a combination of three views, from broad to specific.

**Azure status** is the public page that lists outages across all Azure services and regions. It is global and the same for everyone, so it is useful for a big, widespread incident but usually too coarse for you.

**Service Health** is the personalized view. It shows service issues, planned maintenance and health advisories that affect the services and regions your subscriptions actually use. If a storage problem exists in a region where you have nothing, you will not see it, and that filter is what makes it valuable. You can open it in the portal at any time.

**Resource Health** looks at one specific resource, such as a virtual machine. It reports a status of Available (no problem detected), Unavailable (an ongoing problem was detected), Degraded (the resource is still usable but performance has dropped) or Unknown (no information for over 10 minutes, which is common for a virtual machine that is stopped and deallocated). It also gives a reason where it knows one, for example a platform event, or something you did such as a restart.

### How AWS does the same

AWS has the **AWS Health Dashboard**, which also has two parts: a public status of AWS services, and a personal view of events that affect your own account and resources. Health events can be sent into EventBridge so that your own automation can react to them. Programmatic access to the AWS Health API requires a Business, Enterprise On-Ramp, Enterprise or Unified Operations support plan, so on a basic plan you can read the dashboard but not call the API. Check the current rules before you build on it.

### Hearing about it first

A provider problem you discover from a customer ticket is a problem you found late. **Service Health alerts** notify you as soon as the provider posts an issue that affects you. You create one that watches the services and regions you use and sends it to an action group, the same notification list used for any alert (module 48), so the on-call person is paged before the first customer complains. Because Service Health also announces planned maintenance, the same alert gives you advance warning of a restart or a retirement that you can schedule around, instead of discovering it when something stops. Make sure the alert goes to a group that is watched all day, not to one person's mailbox, or a notice sent during their holiday will be missed.

### Deciding where to look first

When something fails, the first question is whether it is you or the provider, and the pattern of the failure helps. If many unrelated resources in one region fail at the same time, suspect the provider and check Service Health first. If only one thing is broken and someone changed it recently, suspect the change and check your own change record and the Activity Log first. A useful order is: is Service Health showing an issue for my region and service? What does Resource Health say about the affected resource? What changed in the Activity Log in the last hour?

A provider outage changes what you do. You cannot fix it, but you can still act well. Tell stakeholders it is a provider issue and what the effect on users is, and check whether your design lets you **fail over**, switch to a standby copy in another zone or region, which module 46 covers. And avoid panic changes: reconfiguring healthy resources during a regional incident often creates a second incident. The opposite mistake matters too: spending two hours debugging your own configuration while the provider has already posted a notice. Checking Service Health takes thirty seconds and either rules the provider in or out.

### In practice

- Create a Service Health alert for a subscription. `--condition category=ServiceHealth` selects health notices, `--scope` is the subscription to watch and `--action-group` is who to notify:

```bash
az monitor activity-log alert create \
  --name sh-alert-prod --resource-group rg-ops \
  --scope /subscriptions/<subscription-id> \
  --condition category=ServiceHealth \
  --action-group <action-group-id>
```

You can narrow the alert further with extra conditions on the level or on the services and regions affected, which keeps the on-call person from being paged for events that do not touch them.

- Follow the triage order on a real symptom: open Service Health for your region, open Resource Health for the failing VM, then list recent changes in the Activity Log.
- Check an AWS account's open events with the AWS Health API. `--filter eventStatusCodes=open` keeps only events that are still going on, and the Health API is called through a specific regional endpoint, so `us-east-1` is given explicitly:

```bash
aws health describe-events --region us-east-1 --filter eventStatusCodes=open
```

If this fails with a message about the support plan, the account does not have a plan that allows API access, and the dashboard is the place to look.

### Common mistakes

- Spending two hours debugging your configuration during a provider incident.
- Never checking Service Health until someone asks.
- Blaming the provider for something an unreviewed change caused.
- Having no Service Health alert, so the first sign is a customer ticket.

### Key ideas

- Azure's health information has three views: the public Azure status page, personalized Service Health, and per-resource Resource Health.
- Resource Health reports Available, Unavailable, Degraded or Unknown, with a reason where known.
- AWS has a public status view and a personal AWS Health Dashboard, and its API needs a qualifying support plan.
- Service Health alerts tell you about provider problems before customers do.
- Many unrelated failures at once point to the provider. One failure after a recent change points to your own change.

### Key terms

- **Service Health**: Azure's view of provider incidents affecting you.
- **Resource Health**: the health status of one specific resource.
- **AWS Health Dashboard**: AWS's view of events affecting an account.
- **Failover**: switching to a standby copy of a service.

## Lesson 4: Blameless postmortems

By 16:00 Contoso's site has a new certificate and the browser warnings are gone. The outage lasted two hours. Everyone is tired and wants to move on, and a manager asks who forgot to renew the certificate. The way the team answers that question decides whether it will have this outage again. A **postmortem** (also called a post-incident review) is the written review after an incident, and a **blameless** one asks what in the system allowed the mistake instead of who made it. After this lesson you will be able to run a blameless review and write a postmortem that produces fixes.

### Why blame makes things worse

People make mistakes in every system. If the review punishes the person who made one, people learn to hide mistakes, to delay reporting them and to avoid taking responsibility for anything risky. The organization then learns nothing, and the next incident is found later and costs more. If the review asks "how did our process make this easy to get wrong?", it finds fixes that last, such as an alert, an automation or a clearer owner.

Blameless does not mean nobody is accountable. It means the review looks at conditions instead of character. In the Contoso case, "Sam forgot to renew the certificate" explains nothing. "The renewal was a manual task held by one person, with no calendar reminder and no alert" explains why any person could have missed it.

### When and how to hold the review

Hold the review soon, while memory is fresh, usually within a few days, and for every incident above an agreed severity. Invite everyone who was involved, with someone who was not there to ask the obvious questions. Appoint a facilitator whose job is to keep the discussion on causes and conditions and to steer it back whenever it drifts toward a person. Build the timeline from evidence, not memory: alert times, chat messages, the Activity Log and deployment records. Memory tends to compress and smooth events, and the evidence often shows a different order. For Contoso, the scribe's notes from the incident channel are the starting point, and the review adds what the notes could not show, such as why a decision looked sensible at the time with the information available.

### What goes in a postmortem

A postmortem has a standard shape so that readers, including people who join the company next year, know where to look. It opens with a short **summary**, two or three sentences on what happened, so that a busy reader can stop there. The **impact** says who and how many were affected and for how long: for Contoso, every visitor to the store for two hours. The **timeline** lists what happened with times. The **detection** section records how the team found out and how long that took, because a customer reporting the problem is a different story from an alert firing before anyone was affected.

Next come the **cause and contributing factors**, which explain why it happened, and an honest account of what went well and what went poorly. Include the good parts on purpose: if the incident commander kept the updates on schedule, say so, so the habit is kept. The report ends with the **action items**, which are what will change.

### Digging past the first answer

The first answer to "why?" is almost always a symptom. The **five whys** technique asks "why?" repeatedly until you reach something you can change. Why was the site down? The certificate expired. Why was nobody warned? There was no expiry alert. Why was there none? It was removed during a monitoring cleanup. Why was renewal manual? Nobody had automated it when the site was set up. Why did only one person know how? The steps were never written as a runbook. The number five is a guide, not a rule. You stop when the answer is something the team can act on.

You will rarely find a single **root cause**. Incidents usually have several **contributing factors**, conditions that helped cause or worsen them, such as a missing alert, an outdated runbook and an unclear owner. Listing them all gives you more places to fix.

### Action items that actually change things

Every action item needs an **owner**, a due date and a way to check it was done. "Be more careful with certificates" is not an action item, because nobody can tell whether it was done. "Enable automatic certificate renewal in Key Vault, owned by the platform team, due 15 January" is. Prefer actions that remove the risk (automatic renewal) over actions that rely on people remembering (a reminder). It helps to label each action by what it does: **prevent** the problem, **detect** it sooner, or **respond** to it better.

Share the finished report widely, since other teams may have the same hidden risk. Another team that also renews certificates by hand can fix it in an afternoon after reading Contoso's report, instead of waiting for its own outage. Check at the next review that the actions were done, and tell the people affected what changed. A postmortem whose actions are never followed up is just a story.

### In practice

- Draft the Contoso timeline from evidence:

```text
13:58  Last successful health check on www.contoso.example
14:00  Certificate expires
14:02  First customer report received by support
14:05  Sev 1 declared, incident commander named
14:20  Cause identified: expired certificate
15:40  New certificate installed on the gateway
16:00  Browser warnings gone, incident closed
```

From this the detection gap is two minutes after the failure, and it was customers who reported it, which becomes a finding in itself.

- Turn findings into an action table:

| Action | Owner | Due | Type |
| --- | --- | --- | --- |
| Enable automatic certificate renewal in Key Vault | Platform team | 15 Jan | Prevent |
| Add expiry alerts at 30 and 7 days | Monitoring | 8 Jan | Detect |
| Write and test the certificate runbook | On-call lead | 8 Jan | Respond |

- Prefer blameless wording: "The renewal job was disabled during the migration and no alert covered it" instead of "Sam forgot to renew the certificate".

### Common mistakes

- Naming and shaming a person.
- Stopping at the first cause.
- Writing action items nobody owns, such as "be more careful".
- Holding the review weeks later, when details are lost.
- Writing the report and never checking the actions.

### Key ideas

- A blameless postmortem looks for the conditions that made a mistake easy, so people keep reporting problems honestly.
- Hold it within days, and build the timeline from evidence.
- The report has a summary, impact, timeline, detection, causes, what went well and badly, and action items.
- The five whys digs past the symptom, and most incidents have several contributing factors instead of a single root cause.
- Every action has an owner, a due date and a check, and the best actions remove the risk instead of reminding people.

### Key terms

- **Postmortem**: a written review of an incident.
- **Blameless**: focused on system causes, not individual fault.
- **Contributing factor**: a condition that helped cause or worsen an incident.
- **Five whys**: asking "why?" repeatedly to reach a cause that can be fixed.
- **Action item**: a tracked fix with an owner and due date.

## Lesson 5: Change management and safe deployment

Contoso's outage came from something that did not change, a certificate that aged out. Many incidents come from the opposite: someone changed something. That is why the first question in any outage is "what changed?" Safe change practices reduce both how often changes cause incidents and how big those incidents are. After this lesson you will be able to classify a change, plan it with a test and a rollback, and use the deployment techniques that limit the damage of a bad one.

### What change management is for

**Change management** is the process for deciding, approving, scheduling and recording changes. Its purpose is to make sure someone has thought about the impact and about how to undo the change, not to produce paperwork. A process that treats every change as dangerous gets skipped. A process that matches effort to risk gets used.

For that reason changes are usually sorted into three kinds. A **standard** change is routine, low risk and pre-approved, such as adding a user to a group by following a documented procedure. A **normal** change is reviewed and approved before it is made, such as changing a firewall rule. An **emergency** change is made quickly to resolve an incident, with the review done afterwards. Contoso installing the new certificate at 15:40 is an emergency change, and the action to review it belongs in the postmortem.

### What every change needs

Whatever its type, a change should have four things: a **plan** that says what will be done and in what order, a **test** that shows it worked, a **rollback plan** that says how to undo it, and a **time** chosen to limit the impact. A rollback plan that has never been tried is a hope, not a plan. Avoid large changes before weekends and holidays, when fewer people are around to notice and fix a problem.

Prefer **small changes**. A small change is easier to review, easier to roll back and easier to blame when something breaks. If you make fifty changes in one night and the site fails, you have fifty suspects.

### Deploying in ways that limit damage

How you release a change matters as much as what it is. Several techniques exist so that a bad release harms few people for a short time (module 55 covers pipelines). They trade cost and complexity against safety, so you choose by how risky the change is and how fast you must be able to undo it. A canary suits a change you cannot fully test before real traffic arrives. Blue-green suits a release where you want an instant switch back, at the price of running two full copies for a while. A rolling update costs the least extra capacity but is slower to reverse.

- **Test first.** Deploy to a test environment that resembles production before production.
- **Blue-green** keeps two full environments. You deploy to the idle one and then switch traffic over, and switching back is the rollback.
- **Canary** sends a small share of traffic, say five percent, to the new version and watches before widening.
- **Rolling** replaces instances a few at a time, so most of the service stays on the old version until the new one proves healthy.
- **Deployment slots** in Azure App Service (available in the Standard, Premium and Isolated tiers) give a web app a separate staging copy. You deploy there, let it warm up, and then **swap** it with production. Swapping back is a fast rollback.
- **Feature flags** let you switch a feature off without redeploying anything.

Combine these with automatic **health checks** and rollback conditions. A health check is a small request the platform sends to the application to see whether it answers correctly, for example a page that returns a success code only when the app can reach its database. If the checks fail, or the error rate climbs after a deployment, the pipeline should stop or revert on its own instead of waiting for a human to notice. The slot swap in App Service helps here: the staging copy is started and warmed up first, and production traffic only moves once every instance has answered, while the production slot stays online throughout, whether or not the swap succeeds. Be aware that App Service treats any HTTP response as "warmed up", so the swap itself does not prove the app is correct. Your own health check or a quick test of the staging slot does that job.

### Making changes repeatable and protected

Make changes through **infrastructure as code** (modules 51 and 52), where a file describes the environment and a tool applies it, so each change is reviewed, versioned and repeatable. Changing production by hand in the portal leaves no record and cannot be reviewed. Before applying a template, run a preview, which shows what will be created, changed or deleted, so surprises appear before they happen.

Add guards against accidents. A **resource lock** stops a resource group or resource from being deleted or modified by mistake, and Azure Policy (module 57) can prevent whole categories of unsafe changes. A lock is a safety net for the day someone is tired or in a hurry, not a replacement for permissions: an owner can remove it, which is deliberate, because it forces a second thought before something irreversible. Finally, keep a **change record**, so that when an incident starts you can list what changed in the last few hours in seconds instead of asking around. For Contoso, a record that included "certificate renewal job disabled during migration" would have pointed straight at the cause, and a change calendar showing the renewal date would have prevented the outage altogether.

### In practice

- Preview a Bicep deployment before running it. `what-if` shows what would be created, modified or deleted without changing anything:

```bash
az deployment group what-if \
  --resource-group rg-web \
  --template-file main.bicep
```

The output lists each resource with a symbol such as create, modify or delete. A delete you did not expect is a reason to stop.

- Swap an App Service staging slot into production, and run the same command again to roll back, since a swap exchanges the two slots:

```bash
az webapp deployment slot swap \
  --resource-group rg-web --name app-contoso-prod \
  --slot staging --target-slot production
```

- Ask five questions before any change: What is changing? Who approved it? How will we test it? How do we roll back? What will we watch afterwards, and for how long?
- Protect a critical resource group from deletion. A `CanNotDelete` lock lets people read and change resources but blocks deleting them:

```bash
az lock create --name no-delete --lock-type CanNotDelete --resource-group rg-prod
```

### Common mistakes

- Treating every change as equally risky, so the process is skipped.
- A rollback plan that was never tried.
- Large batches of changes that make the cause of a failure impossible to find.
- Changing production directly in the portal and recording nothing.
- Making an emergency change and never reviewing it.

### Key ideas

- Change management matches effort to risk: standard, normal and emergency changes.
- Every change needs a plan, a test, a rollback plan and a well-chosen time, and small changes are safer than large ones.
- Blue-green, canary, rolling, deployment slots and feature flags limit how many people a bad release reaches.
- Infrastructure as code and previews make changes reviewable, and locks and policy block accidents.
- A change record lets you answer "what changed?" quickly during an incident.

### Key terms

- **Change management**: the process of approving and recording changes.
- **Canary deployment**: releasing to a small share of users first.
- **Blue-green deployment**: switching traffic between two full environments.
- **Rollback plan**: the steps to undo a change.
- **Resource lock**: a setting that prevents a resource from being deleted or modified by mistake.
