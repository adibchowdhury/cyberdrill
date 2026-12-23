# Module 62: Cloud Identity and Monitoring

In the cloud, identity is the new perimeter. There is no office firewall to hide behind: anyone who holds valid credentials and the right permissions can create, change or delete resources from anywhere. That makes two things matter more than almost anything else: who can do what (identity and access management), and a record of what was done (audit logging and alerts). This module covers cloud IAM, least privilege with roles and policies, protecting the most powerful accounts, audit logs and alerts for risky activity. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and the defensive view only.

## Lesson 1: Cloud identity and access management basics

Suppose a small company, Fabrikam Retail, moves its website and reports to a cloud provider. Within a week there are developers who deploy code, analysts who read reports, a backup program that copies files at night and an accountant who only needs to see invoices. Every one of these needs different access, and every one of them reaches the cloud the same way: over the internet, with credentials. This lesson explains how cloud providers decide who may do what, which kinds of identity exist, and how to keep an inventory of them. You will be able to describe a cloud request in IAM terms and spot the weak habits that cause most cloud breaches.

### Every action is a request that gets a decision

When you click a button in a cloud console, or run a command, the console or tool turns it into an application programming interface (API) call, a structured request sent to the provider. Creating a server, reading a file in storage and deleting a database are all API calls. So there is one place to control everything: the check the provider makes on each call.

That check is **identity and access management (IAM)**, and it answers three questions in order. Who is asking? Proving that is **authentication**. What are they trying to do, and to which resource? That is the **action** on the resource, for example "read this file". Is that allowed for this identity? Deciding that is **authorisation**. A request from a developer to read a storage file might pass authentication, pass authorisation and succeed. The same developer trying to delete the production database might pass authentication and fail authorisation. Most of cloud security is making sure the second answer is "denied" far more often than people expect.

### The kinds of identity

A **principal** is any identity that can make a request, and there are several kinds. **Human users** are staff. Ideally they do not have separate cloud passwords but sign in through single sign-on with the company directory (module 47). **Groups** are collections of users who share permissions, so you grant access to "Finance" once instead of to each person. **Roles** are sets of permissions that an identity **assumes** temporarily. You do not log in as a role. You borrow it for a limited session, and the credentials expire by themselves. **Service identities** are for applications and automation, such as an AWS IAM role attached to a server, an Azure managed identity or a Google Cloud service account. They exist so a program never needs a person's password.

The providers use different words for similar ideas. AWS has IAM users, groups, roles and policies. Microsoft Azure uses Microsoft Entra ID for the identities and Azure role-based access control (RBAC) for permissions on resources. Google Cloud uses IAM principals and roles that are bound to resources. Learn the idea once and you can read any of them.

### Credentials: short-lived is safer

Programs authenticate with **access keys** or **tokens** instead of passwords. A long-lived key, one that never expires, is a standing risk. It may be pasted into a script, committed to a code repository or left on an old laptop, and it works for whoever finds it, from anywhere, until someone notices. Short-lived credentials issued to roles expire in hours and are safer (modules 46 and 51). AWS states that where possible you should rely on temporary credentials instead of IAM users with long-term keys.

### Federation and leavers

**Federation** means staff sign in with the company's identity provider and receive temporary access in the cloud account. The benefit is easiest to see when someone leaves. If the cloud has its own separate user for each person, an administrator must remember to delete each one. With federation, disabling the person's directory account removes their cloud access in the same step. The same logic applies to contractors, whose access should end on a set date, and to interns and temporary staff. Federation also puts one set of sign-in rules, including MFA, in one place, instead of in every cloud account.

### Where permissions attach

Providers arrange resources in levels, such as an organisation, then subscriptions or projects, then individual resources. A permission granted at a higher level is **inherited** by everything below it. Granting someone broad rights on a whole subscription "to save time" therefore gives them access to every resource in it, including ones that were created later. Always ask at which level a permission is being attached. For instance, a role given on one resource group lets a person manage only the web servers in it, while the same role on the subscription also covers the databases, the storage and the networks, and it will cover next year's resources too.

### In practice

The first useful task is an inventory of identities: list users, roles, service accounts and access keys, and write down an owner for each. Anything without an owner is a candidate for removal. In an AWS account you are authorised to review, this command lists the names of the IAM users. The `--query` option filters the output with a JMESPath expression, here picking just the `UserName` of each entry.

```bash
aws iam list-users --query "Users[].UserName"
```

If the answer includes `deploy-bot` and nobody can say who created it or what it does, find out before anything else, because an unowned account with a key is exactly what attackers hope to find. Disable identities with no owner and keys that have not been used for a long time, for example 90 days if your policy sets that, then watch for anything that breaks before deleting them.

### Common mistakes

- Creating a shared account "for the team", so nobody can tell who did what.
- Giving applications a human user's credentials.
- Forgetting to remove access for contractors and leavers.

### Key ideas

- IAM checks every API request: who is asking, what action on which resource, and whether it is permitted.
- Principals include human users, groups, roles and service identities. Roles are assumed temporarily.
- Short-lived credentials and federation are safer than permanent keys and separate cloud passwords.
- Permissions are inherited down the hierarchy, so the level at which you grant them matters.
- Keep an inventory of identities with an owner for each.

### Key terms

- **IAM**: the system that controls who can do what in a cloud account.
- **Principal**: any identity that can make a request.
- **Role**: a set of permissions assumed temporarily.
- **Federation**: signing in with an external identity provider instead of separate cloud passwords.

## Lesson 2: Roles, policies and least privilege

Knowing who is asking is half the job. The other half is deciding what each identity may do, and the safe answer is almost always "less than you first think". This lesson shows how permissions are written down, why wildcards cause so many leaks, and how to give people and programs exactly the access they need. You will be able to read a simple policy, spot an over-broad one and choose a better design.

### What a policy says

A **policy** is a document that states which actions are allowed or denied on which resources. In AWS a policy is written in JSON, with an effect (Allow or Deny), a list of actions and a list of resources. In Azure the same idea is a **role assignment**, which links a role (a bundle of permissions), a principal (who gets it) and a scope (where it applies, such as one resource group). The details differ, but you can always read any of them as who, may do what, to which things.

**Least privilege** is the principle that each identity gets only the permissions its job needs, and only for as long as it needs them (module 6). The reason is practical. A permission that is never needed costs nothing to have until an account is stolen, and then it becomes something the attacker can use for free.

### How wildcards go wrong

Policies allow a `*` wildcard that matches everything. It is quick to write and dangerous to leave. Compare two policies for a reporting tool that reads files from storage. The first is easy and far too broad:

```json
{
  "Effect": "Allow",
  "Action": "s3:*",
  "Resource": "*"
}
```

It allows every action in the S3 storage service, including deleting objects and changing who can read them, on every bucket in the account. The second is narrow:

```json
{
  "Effect": "Allow",
  "Action": ["s3:GetObject"],
  "Resource": "arn:aws:s3:::example-reports-bucket/*"
}
```

It lets the tool read objects in one bucket and nothing else. If the tool's credentials leak, the first policy hands over the company's storage and the second hands over some reports. A policy of `"Action": "*"` on `"Resource": "*"` grants everything in the account, which is what AWS's `AdministratorAccess` effectively is.

### Built-in roles, custom roles and separated duties

You do not need to write every policy from scratch. Providers publish **built-in** or **managed roles** for common jobs, such as a reader of storage or a virtual machine operator. Use them where they fit and write a **custom role** where they are too broad. Be especially careful with the most powerful ones, Owner in Azure and Google Cloud and `AdministratorAccess` in AWS, and keep them off everyday work. When an administrator must act, make the elevated role something they step into for the task, so that normal browsing and email are not done with an account that can delete the company.

Also separate duties. The person or pipeline that deploys applications should not automatically be able to turn off logging or delete the backups, because those are exactly the actions an intruder would take to cover their tracks. Assign permissions to **groups and roles** rather than to individuals, so a change is made in one place and a person who moves to another team can be moved between groups.

### Finding access that nobody uses

Over time permissions accumulate. Providers offer tools that compare what an identity is allowed to do with what it has actually done. In AWS, IAM Access Analyzer and the "last accessed" data show unused permissions. Azure has access reviews, where owners confirm whether people still need their roles, and Google Cloud has the IAM Recommender. Use them on a schedule to remove what is not used. A common finding is a service account that was given full storage access during a migration and has read one folder since, and the report lets you shrink its policy to that folder with evidence that nothing else is used.

### Conditions and temporary access

Many platforms let a permission depend on a **condition**. You can allow an action only when the request comes from the company's network range, or only when the user signed in with MFA. Conditions reduce the value of a stolen password, since the attacker's request fails the test. Temporary access should have an end date written into it, because a project that finishes on Friday rarely remembers to give back its permissions. Some platforms let a role assignment expire automatically, and Azure Privileged Identity Management is one example. Where they cannot, record the end date in the access request and put a reminder in the calendar of the person who approved it.

### In practice

Create new identities with no access and add only what is requested, with a reason. Review access every quarter and remove permissions that were never used. When someone asks for administrator rights, ask what task needs them and find the narrower permission, or a role that allows only that task. When reviewing a policy, search for `*` in the `Action` and `Resource` fields first, because those are the fastest way to find over-broad grants. For a group, do not trust its name. "ReadOnly" may have been edited long ago, so check what it can actually do.

### Common mistakes

- Granting administrator access because "it is quicker than finding the right permission".
- Leaving temporary access in place after the project ends.
- Trusting group names. Check what a group can really do.

### Key ideas

- A policy or role assignment states which principal may do which actions on which resources.
- Least privilege means the minimum permissions for the minimum time.
- Wildcards are the main source of excess access, so prefer named actions and named resources.
- Use managed roles where they fit, custom roles where they do not, and separate duties.
- Review access regularly with the provider's tools and use conditions where available.

### Key terms

- **Policy**: a rule document listing allowed or denied actions.
- **Least privilege**: only the access needed for the task.
- **Wildcard**: a `*` that matches every action or resource.
- **Access review**: a scheduled check that permissions are still needed.

## Lesson 3: Protecting the root and admin accounts

A few accounts in every cloud environment can do anything, including switching off the controls that would catch them. If one of these is stolen, the attacker does not need to hunt for weaknesses, because they already hold the keys to everything. This lesson explains which accounts those are, how the providers advise protecting them, and what to prepare for emergencies. You will be able to review the protection of a cloud account's most powerful identities and explain each safeguard.

### The accounts with total power

Each platform has its own most powerful identities. The **root account** in AWS is the original identity created with the account, with complete access to all resources including billing. The **Global Administrator** role in Microsoft Entra ID can change almost everything in the directory. The **Owner** role in Azure and Google Cloud can manage resources and who has access to them. If any of these is compromised, the usual outcome is complete loss of control, because the attacker can create new accounts, read all data and delete the logs.

### Multi-factor authentication and its strength

**Multi-factor authentication (MFA)** adds a second proof of identity beyond the password, such as a code or a security key. Turn it on for every human account, and treat the powerful accounts as the first priority. AWS now requires MFA for the root user of every account type, with a grace period of 14 days from the first console sign-in attempt, and allows up to eight MFA devices for a root user so that losing one does not lock you out.

Not every method is equal. Text messages can be intercepted or redirected, and codes can be relayed by a phishing page. **Phishing-resistant** methods such as FIDO2 security keys and passkeys check the real website address and cannot be relayed (module 6). Use them for administrators.

### Do not use the root account for daily work

AWS advises against using the root user except for the few tasks that require it. The correct pattern is to create the root account once, secure it, record where the credentials are kept, and use named administrator identities for routine work. AWS also strongly recommends not creating access keys for the root user, because a key is a long-lived credential for the most powerful identity there is.

The email address on a root account matters too. If it belongs to one person, that person's departure, holiday or mistake can leave the company unable to recover the account. AWS recommends an address managed by the business that forwards to a group of people and is used for nothing else, and a strong unique password held in a company vault, ideally with two-person control so no single person has both the password and the MFA device.

### Break-glass accounts

Sometimes normal sign-in fails: the identity provider is down, MFA service is unavailable or a misconfigured policy locks everyone out. For this, keep one or two **break-glass accounts**, emergency administrator accounts with long random passwords or hardware keys stored securely offline. Microsoft's guidance for Entra ID says these should be cloud-only, excluded from the conditional access rules that could lock them out and protected with a phishing-resistant method. The rule that makes them safe is to **alert on every use**, so that sign-in by one is either a planned test or an emergency and never a surprise. Send the alert to more than one person and through more than one route, such as a phone call and a shared mailbox, so that a single missed message does not hide a real use. Test them on a schedule, because an untested account may fail exactly when it is needed.

### Just-in-time access and guardrails

Standing administrator rights are a constant risk. **Just-in-time** elevation, such as Microsoft Entra Privileged Identity Management, makes an administrator request a role for a short window, possibly with approval and a reason, and the right disappears afterwards (module 48). An attacker who steals an account on a quiet Tuesday then finds it has no powers. The approval record also gives auditors a list of who held administrator rights and why, which a standing assignment cannot provide.

Finally, set **guardrails** at the organisation level so that even a project administrator cannot do certain things. AWS service control policies, Azure Policy and Google Cloud organisation policies can, for example, prevent anyone from turning off audit logging or creating resources outside approved regions. For member accounts, AWS also suggests removing root credentials or restricting root actions with a service control policy.

### In practice

Check that every human account has MFA enrolled, using the provider's credential report or the identity provider's list of accounts without MFA. Record who holds the root and break-glass credentials and where they are stored, and make sure two people can retrieve them. Rehearse sign-in with the break-glass account every few months under supervision, confirm that the alert fires, and write down the procedure so that someone on call at 3 a.m. can follow it. Finally, search the logs for the last time the root account was used and confirm there was a good reason.

### Common mistakes

- A single administrator with the root credentials in their own password manager.
- Leaving MFA as optional "for now".
- Break-glass accounts that no one has tested, or that are used for routine work.

### Key ideas

- Root, Global Administrator and Owner roles hold total power, so their compromise is a total loss.
- Enable MFA everywhere, prefer phishing-resistant methods and treat the most powerful accounts first.
- Use named administrator identities for daily work and create no root access keys.
- Keep tested break-glass accounts and alert on every use.
- Use just-in-time elevation and organisation guardrails to limit even administrators.

### Key terms

- **Root account**: the original, all-powerful account of a cloud account.
- **MFA**: a second proof of identity beyond the password.
- **Break-glass account**: an emergency admin account kept for outages.
- **Guardrail**: an organisation-wide rule that limits what any account can do.

## Lesson 4: Cloud audit logging

When something goes wrong in the cloud, such as a deleted database or a surprise bill, the first questions are who did it, what exactly did they do, from where and when. Nothing in the building can tell you, because there is no building. Only the provider's records can. This lesson explains what those records contain, which settings you must switch on, how to protect them and how to read one. You will be able to check that an account is logged properly and find an action in a log.

### Control plane and data plane

Cloud activity has two layers. The **control plane** is the set of API calls that create, change and delete resources: starting a server, editing a firewall rule, creating a user. The **data plane** is access to the data inside those resources: reading a file from storage or querying a database. Each provider records the control plane in a service of its own: **AWS CloudTrail**, the **Azure Activity Log** together with the Microsoft Entra sign-in and audit logs, and **Google Cloud Audit Logs**.

Control-plane logs show how an attacker changed your environment. Data-plane logs show what they read. The second kind is larger and is often switched off by default, so it must be enabled on purpose for sensitive data such as a bucket of customer files. Imagine an attacker who stole a key and listed every storage bucket. Without data events you can see the listing calls but not which files they downloaded, so you cannot tell the business what was taken.

### What is logged by default, and what is not

Providers log some activity automatically, but only briefly. AWS CloudTrail, for instance, gives every account an Event history of the past 90 days of management events in each region, which you can search and download. That is useful for a quick question but not enough for an investigation that starts months after the event. For a continuing record, you create a **trail**, a configuration that delivers events to a storage bucket you choose, and AWS recommends a multi-Region trail so that activity in every enabled region is captured. Delivery typically takes around five minutes, so logs are close to real time and not instant.

Other useful sources sit beside the audit log: network flow logs such as VPC Flow Logs and NSG flow logs, load balancer and DNS logs, and application logs (module 28).

### Follow a leaked key through the logs

The diagram shows a real kind of incident. A developer's access key leaks, and someone uses it from an address nobody recognises. Each call the attacker makes is recorded in the audit log with its source IP address, and revoking the key stops the next attempt. Follow how the log lets you reconstruct the attacker's steps in order and how the revocation closes the door. The order of events is the key lesson: the log gives you the evidence to scope the damage only if it was switched on before the incident began.

{{visual:leaked-key-audit-trail}}

### Reading an event

Every event records who (the principal), what (the action), when, from where (the source IP address) and the result. This trimmed, invented example shows a console sign-in:

```json
{
  "eventTime": "2026-03-04T09:12:44Z",
  "eventName": "ConsoleLogin",
  "userIdentity": { "userName": "a.rahman" },
  "sourceIPAddress": "203.0.113.45",
  "responseElements": { "ConsoleLogin": "Success" }
}
```

Read it field by field. `eventTime` is when it happened, in UTC. `eventName` is the action, `ConsoleLogin`. `userIdentity` says who, the user `a.rahman`. `sourceIPAddress` tells you where the request came from, and `responseElements` shows it succeeded. If a.rahman works in London and this address is in a country the company has no staff in, you have a lead. CloudTrail also marks calls made by an AWS service on a user's behalf, so a single action can produce several events.

### Protecting the logs

An attacker with administrator rights will try to stop or delete logging to hide what they did, so the logs need their own protection. Send them to a **separate account or project** with restricted write access, so that the account being attacked cannot erase them. Turn on **integrity validation** or immutability where available, such as CloudTrail's log file integrity validation, which lets you verify that files have not changed since delivery. Encrypt the log storage (module 50) and apply a retention period that matches your policy and legal needs.

Finally, send the logs to a SIEM or log analytics service so that you can search across accounts and correlate events (module 31). Searching one account's trail for one user is easy. Finding the same address in five accounts and two identity systems at once needs everything in one place. Logs nobody can search are almost as useless as no logs.

### In practice

Check, in every account and region, that logging is on, where the logs go and how long they are kept. Do not assume logging exists because the account is new. Then practise two searches until they are routine: all actions by one identity in the last day, and every change to a network security group or firewall rule. In AWS, `aws cloudtrail lookup-events` searches the 90-day Event history from the command line, filtering on one attribute at a time, such as a user name or an event name. Run the practice in a test account first, so you know how a normal day looks before an incident.

### Common mistakes

- Assuming logs exist because the account is new.
- Storing logs in the same account where an intruder with admin rights can delete them.
- Collecting everything but never looking at it.

### Key ideas

- The control plane records changes to resources, and the data plane records access to the data itself.
- Default retention is short, so create a trail or equivalent covering all regions and send logs to long-term storage.
- Data-plane logging usually needs enabling for sensitive data.
- Protect logs in a separate account with integrity validation, encryption and retention.
- Every event answers who, what, when, where and with what result.

### Key terms

- **Control plane**: the API layer that manages cloud resources.
- **CloudTrail**: AWS's record of API activity.
- **Data event**: a log entry for access to the data itself.
- **Log integrity**: proof that logs have not been altered.

## Lesson 5: Alerts for risky activity

Logs answer questions after someone asks them. Alerts ask the question for you, all day, and tap you on the shoulder when the answer is worrying. This lesson explains which events deserve an alert first, which provider tools help, and how to keep alerts useful instead of ignored. You will be able to design a starting set of alerts, write each one as a clear response card and prove that it works.

### Start with a short list of high-value events

You cannot alert on everything, so choose the events that most clearly signal trouble. These are common starting points, and the CIS Benchmarks for the major clouds contain similar monitoring recommendations.

- Use of the root account or a break-glass account.
- Console sign-in without MFA, or repeated failed sign-ins.
- Changes to IAM policies, new users, new access keys and new role assignments.
- Logging being stopped, changed or deleted.
- Network rules opened to the whole internet (`0.0.0.0/0`).
- Storage made public, or encryption keys scheduled for deletion.
- Activity from unusual locations or in regions you do not use.

Each item marks a step in a typical intrusion. The attacker signs in, gives themselves more power, hides their tracks, opens a path in or out and then takes the data. An alert on any one step gives you a chance to stop the rest. The order helps you rank them. The first signs, such as a sign-in from a new country, are common and usually harmless, while a change that turns off logging is rare and almost always urgent, so the second should page someone and the first can wait for the next working day.

### Tools that help

Providers supply services that watch for suspicious activity so you do not write everything yourself. **Amazon GuardDuty**, **Microsoft Defender for Cloud** and **Google Security Command Center** analyse activity and raise findings. You can also build your own rules over the logs with metric filters and alert rules, for example in Amazon CloudWatch or Azure Monitor. AWS documents how to be notified when the root user signs in, using CloudWatch or EventBridge with Amazon SNS to send the message, and GuardDuty can report root credential use as well.

It also helps to map alerts to attacker behaviour with MITRE ATT&CK's cloud techniques, such as valid accounts (T1078) and impair defences (T1562). Listing which techniques your alerts cover shows the gaps (module 34). If nothing on your list covers defence impairment, you would not know if an attacker stopped your logging.

### Every alert needs an owner and a response

An alert that goes to nobody is no alert. For each one, decide who receives it, how it reaches them, what they should check first and what counts as an incident. Write that down as a **runbook**. A noisy alert is worse than none, because people learn to ignore the channel and then miss the real one. **Tuning** means adjusting thresholds and suppressing known-good activity so that what remains is worth attention (modules 32 and 35). For example, if a nightly automation legitimately creates access keys, exclude that identity from the rule and keep watching everything else.

### A worked example: the root sign-in alert

Take the first item on the list. At 02:14 a root sign-in appears in the log, from 198.51.100.77. Your alert rule matches the sign-in event for the root identity and sends a message to the on-call phone and the shared security mailbox. The responder opens the runbook and asks three questions. Did the named root holder sign in? Is the address one the company uses? Was MFA used? If the holder says yes and the address matches, record the reason and close the alert. If nobody did, the account is treated as compromised, so the responder rotates the credentials, checks the audit log for what the root user did, looks for new users, keys and policy changes, and starts the incident process. The example shows how a single well-chosen alert connects log, person and decision in minutes instead of weeks. Build the others the same way, with a clear trigger and a first question.

### Prove the alert works

An untested alert is a guess. In a test account, make a harmless approved change, such as opening a test security group to the internet, and confirm that the alert fires, reaches a person and tells them enough to act. If it arrives with no account name or address in it, the responder will spend the first ten minutes just finding the event again. Do this when you create an alert and again after changes to the logging set-up, because a moved log bucket or a changed permission can silently break the pipeline. AWS also advises that responders know how to validate whether a root sign-in is expected and how to escalate if it is not.

### In practice

Write each alert as a short card with four lines: what it detects, why it matters, who is told, and the first check. For example: "Root sign-in. Detects any sign-in as the root user. Matters because root has unlimited power. Told: the on-call security team and the account's group mailbox. First check: ask the named holder whether they signed in. If not, start the incident process (module 55)." Review the alerts monthly, retire the ones that never fire and never matter, and add one for each lesson an incident teaches you. Count alerts and how many led to action, so tuning has numbers behind it.

### Common mistakes

- Sending alerts to an email inbox that nobody watches.
- Alerting on everything, which trains people to ignore alerts.
- Not testing: finding out during an incident that the alert never worked.

### Key ideas

- Start with a short list of high-value events that mark steps in an intrusion.
- Use the provider's threat detection services alongside your own rules.
- Give each alert an owner, a delivery route and a runbook.
- Tune rules to cut false alarms without hiding real events.
- Test every alert with a harmless approved change.

### Key terms

- **Alert rule**: a condition on logs or metrics that notifies someone.
- **Threat detection service**: a provider tool that flags suspicious account activity.
- **Tuning**: adjusting rules to cut false alarms without missing real events.
- **Runbook**: written steps for responding to a type of alert.
