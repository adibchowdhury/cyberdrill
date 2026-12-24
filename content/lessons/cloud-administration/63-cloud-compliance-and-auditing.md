# Module 63: Compliance, Auditing and Regulation

Sooner or later someone outside IT asks you to prove that the cloud is run properly: a customer's security questionnaire, a regulator, or an auditor with a list of evidence requests. Compliance is the work of meeting the rules that apply to your data and showing that you did. This module covers the main laws and frameworks, the reports providers publish, the audit logs you collect yourself, how to gather evidence, and how long to keep it. Azure is the main example, with the AWS equivalent named alongside. It is not legal advice: your compliance lead or lawyer decides which rules apply.

## Lesson 1: Common regulations and frameworks

Imagine your first month on the cloud team at Contoso, a company that sells payroll software to customers across Europe and the United States. A prospective customer sends a spreadsheet with 200 questions: do you comply with GDPR, are you ISO 27001 certified, can you send a SOC 2 report? Nobody explained these names to you. This lesson gives you the vocabulary, so that when a request like this arrives you know what is being asked and which part of it is your job.

### Laws and frameworks are different things

A **regulation** is a law. You must follow it if it applies to you, and breaking it can bring fines or legal action. A **framework** or **standard** is a published set of requirements that an organisation chooses to follow, usually because customers ask for it. Nobody is legally forced to be ISO 27001 certified, but a large customer may refuse to buy from you without it, and then it becomes a contract term. The practical difference is who enforces it: a regulator enforces a law, while an independent auditor checks you against a framework and a customer holds you to what the contract says.

Both are broken down into **controls**, which are single, checkable requirements, such as "access to production is reviewed every quarter" or "logs are kept for a year". Frameworks overlap heavily, so one control often satisfies several. Requiring multifactor authentication for administrators, for example, appears in nearly all of them. That is good news: you do not build a separate security system for each framework.

### The regulations you will meet most

**GDPR**, the General Data Protection Regulation, is European Union law on personal data, meaning any information about an identifiable person. It applies to any organisation that handles the personal data of people in the EU, wherever the organisation is based, so a company in Texas with European customers is covered. It requires a lawful reason to process personal data and rules for passing data to other companies that process it for you, and it requires you to tell the regulator about a breach within 72 hours of becoming aware of it. For a cloud administrator this means knowing where personal data lives and being able to say who can reach it.

**PCI DSS** applies to any organisation that stores, processes or transmits payment card data. **HIPAA** applies to health information in the United States. Each has its own technical demands, such as encrypting card numbers or limiting access to patient records, and each is the reason a cloud team sometimes keeps a particular workload in a separate subscription with stricter rules.

### Where the data lives

Two terms come up in almost every compliance conversation. **Data residency** is the physical place where data is stored: which country or Region. **Data sovereignty** is the question of whose laws apply to it, which can depend on where it is stored and on who controls the company holding it. Because a cloud Region is a physical place (module 4), choosing a Region is therefore not only a question of price and speed. If Contoso promises its European customers that their data stays in Europe, then creating a database in a United States Region breaks that promise, even if nobody notices at the time.

### Frameworks and what they certify

**ISO/IEC 27001** is an international standard for an **information security management system**, which is the set of policies, processes and controls an organisation uses to manage security risk. An independent certification body audits you and, if you pass, issues a certificate valid for a fixed period with regular check-ups. It certifies how you manage security, not that nothing can ever go wrong.

**SOC 2** is not a certificate but a report written by an accountancy firm about a service organisation's controls, measured against criteria for security, availability, confidentiality, processing integrity and privacy. A **Type I** report describes the design of controls on one date. A **Type II** report tests whether the controls actually worked across a period, often six to twelve months. Customers usually want Type II because it shows consistency rather than a snapshot. Mixing the two up is one of the most common beginner errors in questionnaires.

### Compliance is not the same as security

Passing an audit shows that you had the required controls and followed them. It does not prove that you cannot be breached. A company can be certified and still leave a storage account open by mistake. Treat compliance as a minimum that makes your security visible to others, and security as the real goal. The gap also runs the other way: an environment can be very well protected and still fail an audit, because the controls were never written down or nobody kept evidence that they ran. Both halves matter. Do the security work because it protects your customers, and do the documentation work because it lets everyone else see that you did.

### Turning rules into things you can enforce

The useful skill is converting a sentence in a rulebook into a setting. "Personal data of EU customers stays in the EU" becomes an Azure Policy that denies creating resources outside chosen Regions (module 57). "Access is reviewed regularly" becomes a scheduled access review in Microsoft Entra ID (module 17). "Changes are approved" becomes a branch rule and approval step in the pipeline (module 55). A rule that is only written in a document drifts; a rule enforced by a setting holds. A one-page table that maps each rule to its control and the cloud feature that enforces it is also the first thing an auditor asks for.

### In practice

- Ask the compliance lead which rules apply before you design anything: where the customers live, whether you take card payments, and which contracts name a framework.
- Turn the answer into constraints you can enforce. For example, "EU personal data stays in EU Regions" becomes an allowed-locations policy assignment. The ID is that of the built-in "Allowed locations" definition, and the parameter lists the permitted Regions:

```bash
az policy assignment create --name eu-only \
  --policy "e56962a6-4747-49cd-b67b-bf8b01975c4c" \
  --params '{"listOfAllowedLocations":{"value":["northeurope","westeurope"]}}' \
  --scope /subscriptions/<subscription-id>
```

- Write a one-page table mapping each rule to the control that meets it and the cloud feature that enforces it.

| Rule | Control | Cloud feature |
|---|---|---|
| GDPR | Personal data stays in the EU | Allowed-locations policy |
| ISO 27001 | Access is reviewed | Entra access reviews (module 17) |
| SOC 2 | Changes are approved | Pull request and pipeline approval (module 55) |

### Common mistakes

- Treating GDPR as only a European company's problem.
- Assuming that being in a certified cloud makes you certified.
- Choosing a Region by price without asking where the data may legally live.
- Confusing a SOC 2 Type I report with a Type II report.

### Key ideas

- A regulation is a law; a framework is a set of controls an organisation chooses or a customer demands.
- GDPR covers the personal data of people in the EU wherever the organisation is, and requires breach notification within 72 hours.
- Data residency is where data sits; data sovereignty is whose laws apply to it, so a Region is a compliance decision.
- ISO 27001 certifies a management system; SOC 2 Type II tests controls over a period.
- Compliance is not security; turn written rules into enforced settings.

### Key terms

- **GDPR**: EU law protecting personal data.
- **Data residency**: the physical location where data is stored.
- **ISO/IEC 27001**: a certifiable standard for managing information security.
- **SOC 2**: an audit report on a service organisation's controls.
- **Control**: a single requirement a framework asks you to meet.

## Lesson 2: Provider compliance reports

A customer's questionnaire often asks whether your cloud provider is certified. You do not have to take Microsoft's or Amazon's word for it, because both are audited against dozens of frameworks and publish the results. Knowing where to find those reports, how to read them and, above all, what they do not prove is a large part of answering audits honestly.

### Who is responsible for what

Recall the shared responsibility model from module 2. The provider runs the buildings, the hardware and the platform software. You run everything you put on top: identities, configuration, networks, data, and who is allowed to reach any of it. The same split applies to compliance. When Microsoft's report says that physical access to its data centres is controlled, that is true of Microsoft's data centres. It says nothing about whether you left a database open to the internet.

This is the point beginners most often miss. Handing an auditor the provider's ISO 27001 certificate in answer to "show that your environment is secure" is like handing over the landlord's fire certificate to prove that your flat has no fire risk. It supports part of the story, the part the provider owns, but your own configuration still has to be shown separately.

### Where to find the reports

Microsoft publishes its audit reports, certificates and compliance documents in the **Service Trust Portal**. AWS publishes its equivalent in **AWS Artifact**. You sign in with an account, and some documents require you to accept a confidentiality agreement before you can download them. That agreement matters: you are allowed to use the report to satisfy your own customers' and auditors' requests, but passing it around publicly breaks the terms you accepted.

The reports you will be asked for most are the ISO 27001 certificate, the SOC 2 Type II report and, for organisations handling card data, the PCI DSS attestation. Many more exist for particular countries and industries.

### How to read a report

A report is not a pass mark. Read three things before relying on it.

First, the **scope**: which services and which Regions the audit covers. A provider has hundreds of services, and a new or preview service may not be in the report yet. If you are using a service that is not listed, the report does not support you for that service.

Second, the **period**. A report covers a window of time, and an old report is weaker evidence than a recent one. Download the latest, note the date you did so, and refresh it at least annually.

Third, the section often called **complementary user entity controls**. This lists the things the provider assumes you are doing, such as "the customer manages access for its own users" or "the customer configures logging". They are, in plain words, your homework. An auditor who reads the same report will ask you to show you did it.

### Tools that measure your side

Provider reports describe the provider. Other tools help you measure yourself against a framework. **Microsoft Purview Compliance Manager** assesses your own Microsoft cloud setup against a regulation and gives you a score together with a list of improvement actions. **Microsoft Defender for Cloud** has a regulatory compliance dashboard that checks Azure resources against a standard such as ISO 27001. **Azure Policy** has built-in **regulatory compliance initiatives** (module 57), which bundle many policies for one framework so you can assign them together and see which resources fail. On AWS, **AWS Audit Manager** collects evidence continuously against a chosen framework.

A score from these tools is a guide, not a certification. A high percentage does not mean the auditor will pass you, and a lower one does not mean you will fail. Use the non-compliant list as a work queue, and remember that some controls, such as having an incident response plan, are about people and procedures that no scanner can check.

### A worked example

At Contoso, the questionnaire asks, "Do you encrypt customer data at rest, and is your hosting provider SOC 2 audited?" You answer the second half by downloading Microsoft's current SOC 2 Type II report from the Service Trust Portal, checking that Azure SQL Database and the Regions Contoso uses are in its scope, and noting the report period. You answer the first half from your own environment, with an export showing that every storage account and database has encryption enabled. Two different sources answer two halves of one question, and you keep the two clearly separate.

### In practice

- Download the provider's current ISO 27001 certificate and SOC 2 Type II report from the Service Trust Portal or AWS Artifact, and save them in the evidence folder with the date you downloaded them.
- Check whether the services you use appear in the report's scope.
- Assign a regulatory initiative to see how your resources measure up, then read the non-compliant list. This command lists which policy assignments exist at the subscription, so you can see what is already being measured:

```bash
az policy assignment list --scope /subscriptions/<subscription-id> \
  --query "[].{name:name, initiative:policyDefinitionId}" --output table
```

- Read the report's user-entity controls and tick off the ones you meet, such as "customer manages user access".

### Common mistakes

- Giving an auditor the provider's report as proof that your own configuration is compliant.
- Using a report that does not cover the service or Region you use.
- Forgetting that a Compliance Manager score is a guide, not a certification.
- Sharing a confidential report outside the terms you accepted.

### Key ideas

- The provider is responsible for its platform and facilities; you are responsible for your configuration, identities and data.
- Microsoft publishes reports in the Service Trust Portal and AWS in AWS Artifact; some need a confidentiality agreement.
- Check each report's scope, its period, and its complementary user entity controls.
- Compliance Manager, Defender for Cloud, Azure Policy initiatives and AWS Audit Manager measure your own setup.
- Scores guide your work; they are not certifications.

### Key terms

- **Service Trust Portal**: Microsoft's site for audit reports and compliance documents.
- **AWS Artifact**: AWS's portal for compliance reports and agreements.
- **Scope**: the services and locations that an audit report covers.
- **Complementary user entity controls**: responsibilities the provider's report assigns to the customer.
- **Compliance Manager**: a Microsoft Purview tool that scores your setup against a regulation.

## Lesson 3: Audit logs and activity logs

An auditor's most common question is "show me who did what, to which resource, and when." The cloud records a great deal, but it is spread across several logs with different contents and different lifetimes. Your job is to know which log answers which question, to make sure the right ones are switched on before anyone asks, and to keep them long enough.

### Four questions, four logs

Think of the events in your environment in layers. Each layer has its own record.

The first layer is changes to the cloud itself: someone creates a virtual machine, edits a network rule or deletes a storage account. These management actions go through the control plane, the layer used to create and change resources. In Azure, the **activity log** records them for every subscription, showing who made the call, what the operation was and whether it succeeded. It is on by default and keeps 90 days of history. It records changes (create, update, delete) and actions, not ordinary reads, and a request that Azure Resource Manager rejects at sign-in or authorisation before the operation starts leaves no entry, so it is not a complete record of everything attempted. If you ask "who deleted that resource group last Thursday?", the activity log is where you look.

The second layer is what happens inside a resource: someone reads a blob from a storage account, a query runs against a database, an application reads a secret. These are recorded in **resource logs**, and the important thing is that they are not collected until you create a **diagnostic setting** that sends them to a destination such as a Log Analytics workspace (module 49) or a storage account. A beginner who looks for last month's storage reads and finds nothing has usually just never turned the log on.

The third layer is identity. **Microsoft Entra ID** keeps **sign-in logs** (who signed in, from where, and whether multifactor authentication was used) and **audit logs** (who changed users, groups, roles and policies). Its own retention is short: about 7 days on a free tenant and 30 days with a paid licence. For longer, you must export them with a diagnostic setting.

The fourth layer, on AWS, is **CloudTrail**, which records API calls made in an account, whether from the console, the command line or code. Event history shows the last 90 days of management events, separately for each Region, without any set-up. To keep them longer, you create a **trail**, which delivers the events to an S3 bucket for as long as you choose.

### Making a log trustworthy

A log is evidence only if it covers the period in question, has not been tampered with, and was not controlled by the people it records. Three habits follow.

Turn logging on before the audit, not during it. You cannot collect last June's events in December if you started recording in November. Switch on the activity log export, the Entra log export and the trails when the environment is built.

Send logs to one central place with tight access: a Log Analytics workspace in a separate logging subscription, or an S3 bucket in a separate logging account, with only a few people able to read it and nobody able to delete from it. If the administrators being audited can edit their own audit trail, the trail is worthless.

Use integrity features. **CloudTrail log file validation** creates signed digests, so you can later prove that the log files have not been changed since delivery. On Azure, immutable storage for archived logs (lesson 5) does a similar job.

### Cover every Region

A trail that only logs one Region misses everything done in the others, and an attacker will happily use the Region you did not watch. Create a **multi-Region trail** on AWS so that all Regions are recorded in one place, and on Azure export the subscription-level activity log, which covers resources whatever their Region. Do the same for every subscription or account, not just production: attackers often start in a forgotten test subscription with weaker controls and move sideways. If the organisation has many AWS accounts, an organisation trail created from the management account (or a delegated administrator account) records every member account automatically, so a new account cannot be created without being logged.

### Reading them together

Real investigations use several logs together. Suppose a storage account was made public. The activity log shows who changed its settings and when. The Entra sign-in log shows how that person signed in and from which address. The resource log of the storage account shows whether anyone read data while it was open. Each log answers one part, and an auditor's request will often need two or three of them side by side. This is also why you want them in one searchable place: joining three logs by hand from three portals during an incident is slow, while one workspace with all of them lets a single query line up the events by time. Agree on one clock too, since all of these logs record in UTC, and convert only when you present results to people.

### In practice

- Look at who changed things in the last week. The query keeps only entries that carry an operation, and shows time, caller and action:

```bash
az monitor activity-log list --offset 7d \
  --query "[?authorization.action!=null].{time:eventTimestamp, who:caller, action:authorization.action}" \
  --output table
```

- Send the subscription's activity log to a Log Analytics workspace so it lasts longer than 90 days:

```bash
az monitor diagnostic-settings subscription create --name export-activity \
  --location northeurope \
  --workspace <log-analytics-workspace-id> \
  --logs '[{"category":"Administrative","enabled":true},{"category":"Security","enabled":true}]'
```

- Create a multi-Region CloudTrail with file validation, then search it:

```bash
aws cloudtrail create-trail --name org-trail --s3-bucket-name audit-logs-example \
  --is-multi-region-trail --enable-log-file-validation
aws cloudtrail start-logging --name org-trail
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteBucket --max-results 5
```

The bucket needs a policy that lets CloudTrail write to it before `create-trail` succeeds.

### Common mistakes

- Assuming resource logs are on by default.
- Relying on the 90-day activity log when the audit covers a year.
- Letting administrators edit or delete the logs that record their own actions.
- Logging in one Region only and missing activity elsewhere.

### Key ideas

- The activity log records control-plane changes, kept 90 days; resource logs record activity inside resources and need a diagnostic setting.
- Entra ID sign-in and audit logs have short built-in retention, so export them.
- CloudTrail records AWS API calls; a multi-Region trail with log file validation keeps them safely.
- Centralise logs where those being audited cannot change them.
- Turn logging on before the audit begins.

### Key terms

- **Activity log**: the Azure record of control-plane operations on a subscription.
- **Diagnostic setting**: the rule that sends a resource's logs to a destination.
- **CloudTrail**: the AWS service that records API calls.
- **Control plane**: the management layer used to create and change resources.
- **Log file validation**: a CloudTrail feature that proves log files were not changed.

## Lesson 4: Collecting evidence

When the audit starts, you receive a list of requests: "Provide the list of users with administrator rights", "Show that logging is enabled for production", "Show a sample of access reviews from the last year." Collecting evidence is the work of answering each one with something that proves it. Good evidence is a dated record, taken from the system itself, showing who produced it. A hasty screenshot is fine for a quick check, but an export is better, and a well-organised folder is what turns a week of audit stress into a routine.

### What counts as evidence

Evidence proves one of two things about a control. A **configuration** record shows how a system is set up right now: the role assignments, the policy that requires encryption, the setting that turns on logging. An **activity record** shows what actually happened over the audit period: a sample of log entries, completed access reviews, approved change tickets. Auditors often ask for both, because a setting proves the intention and a record proves the behaviour. "Multifactor authentication is required" is a configuration; the sign-in logs showing it was used in the last year are the activity.

Each piece of evidence should answer three questions: who produced it, from which system, and on what date. An export with no date or source can be rejected, because nobody can tell whether it describes the audit period or last week's emergency fix.

### Start from the request list

Work from the **audit request list**, line by line, and answer exactly what is asked. The temptation is to gather everything about a system and sort it out later; that wastes time and often hands over more than the auditor needs, which creates new questions. Take each request, identify the control behind it, decide which export proves it, and note the result.

Typical requests fall into groups. For access control: the list of role assignments, the list of users with administrator rights, proof that multifactor authentication is required, and a record of a recent access review. For logging: the diagnostic setting or trail configuration, the retention setting, and a sample of entries from the period. For change management: pull requests and approvals from the pipeline (module 55). For data protection: the encryption settings and key vault configuration.

### Producing good exports

Prefer a command or portal export over a screenshot, because it contains every row rather than what fit on the screen, and it can be repeated later to show how things changed. If a screenshot is the only option, make sure it shows the account, the page title and the date and time.

Store the evidence in a controlled location in a form that cannot be quietly edited, such as a read-only file or a storage container with immutability (lesson 5). An auditor wants confidence that the file they received is the file you collected.

### Protecting people and secrets

Evidence often contains information that should not travel. A role assignment export lists names; a log sample can contain customers' personal data; a configuration dump can contain keys or connection strings. **Redaction** means removing what the auditor does not need before sharing. Never send secrets, keys or customers' personal data, and check files before upload rather than after. A good habit is to open each export and search it for words such as password, key and secret, and for obvious personal data such as email addresses, before it leaves the evidence folder. Once a file has gone to an external auditor you cannot take it back, and a leaked connection string in an audit pack is a real incident that you will then have to explain and rotate.

### The evidence index

An **evidence index** is a simple table with one row per item: the control it supports, the request number, the file name, who collected it, the date and where it is stored. It saves the auditor and you hours, because a follow-up question of "where is the evidence for request 14?" is answered by looking up a row. It also forces you to notice gaps while there is still time to fix them, which is much better than being told by the auditor.

A consistent file name helps too. A name such as `AC-01-role-assignments-2026-12-17.csv` tells you the control area, the item and the date at a glance, and sorts neatly alongside its neighbours.

### A worked example

Request 7 says, "Provide evidence that production logging is enabled and retained for one year." At Contoso you first export the subscription's diagnostic settings, which prove that logs are sent to the central workspace. Then you export the workspace's retention setting, which proves the one-year period. Finally, you run a query that returns the oldest log entry in the workspace, which proves that logs really are old enough. Two configuration records and one activity record, each dated, named and indexed against request 7, form a complete answer.

### In practice

- List who has access to what (Azure) and take the credential report (AWS). The Azure command includes inherited assignments, so it shows the full picture; the AWS commands generate the report and then decode it into a CSV file:

```bash
az role assignment list --all --include-inherited \
  --query "[].{who:principalName, role:roleDefinitionName, scope:scope}" --output table
aws iam generate-credential-report
aws iam get-credential-report --query Content --output text | base64 --decode > credential-report.csv
```

- Export the configuration that proves logging is on:

```bash
az monitor diagnostic-settings subscription list --output json > diagnostic-settings.json
aws cloudtrail describe-trails --output json > trails.json
aws cloudtrail get-trail-status --name org-trail > trail-status.json
```

- Name files so they sort with the request list, for example `AC-01-role-assignments-2026-12-17.csv`, and add each to the index with the control it supports.

### Common mistakes

- Collecting everything and sorting it later. Work from the request list.
- Providing evidence with no date or source.
- Sending a screenshot that shows the page but not the account or time.
- Including secrets or personal data in an export.

### Key ideas

- Evidence is a dated, sourced record from the system, either a configuration or an activity record; auditors often want both.
- Work from the audit request list and answer exactly what is asked.
- Prefer exports to screenshots, and store them where they cannot be quietly edited.
- Redact secrets and personal data before sharing.
- An evidence index maps each request to a control, a file, an owner and a date.

### Key terms

- **Evidence**: a dated record that proves a control exists or worked.
- **Audit request list**: the auditor's list of controls and the proof they want.
- **Evidence index**: a table of items, the controls they support and where they are stored.
- **Redaction**: removing sensitive details from a document before sharing it.

## Lesson 5: Retention

Retention is the question of how long you keep records, and how you stop them being changed while you do. It sounds like a storage detail, but it decides whether you can answer an auditor's question about last year, and whether you are holding personal data you should have deleted. Get it too short and you cannot prove what happened. Get it too long and you pay for storage you do not need and may break privacy rules.

### Where the number comes from

Different rules set different periods. A contract might say logs for twelve months, a financial rule might require invoices for several years, and a privacy rule might say personal data must be deleted once its purpose has ended. You do not choose these periods; your compliance lead or lawyer gives you the number and you apply it. Guessing is the mistake to avoid: a guess that is too short fails an audit, and one that is too long can itself breach a rule.

Write the decision down. For each kind of record, such as audit logs, backups and invoices, note the period, who approved it and the rule it comes from. That table goes into the evidence index, because the auditor will ask.

### Retention policies and lifecycle rules

A **retention policy** sets a minimum time you must keep data. A **lifecycle rule** automates what happens as the data ages: for example, move logs to a cheaper access tier after 90 days and delete them after seven years (module 40). The two work together: retention is the promise, and the lifecycle rule carries it out as cheaply as possible.

Log Analytics shows how a service handles this. A workspace keeps data for 30 days by default and can be set to keep it interactively for up to two years, so you can still query it quickly. Older data stays in the table as cheaper long-term retention, which is slower and costs more to search, and the total retention of a table can be set up to 12 years. On AWS, CloudWatch log groups have their own retention setting, and an S3 lifecycle configuration moves or expires files.

### Making records unchangeable

Keeping a record is not enough if an administrator, or an attacker with stolen administrator rights, can delete it. **Immutable storage** prevents that. Azure Blob Storage offers time-based retention policies and legal holds on a container, so that data can be added and read but not edited or deleted until the period ends. S3 has **Object Lock**, which provides the same write-once, read-many protection and requires versioning on the bucket. It has two modes: in governance mode people with a special permission can still change or remove the lock, while in compliance mode nobody can, not even the account's root user, until the retention date passes.

Take care before you lock anything. A locked policy can be extended but never shortened or deleted, and for a policy set on a whole container the number of extensions is limited to five. If you lock a container for ten years by mistake, you will pay for ten years of storage whatever happens, so confirm the number with the compliance lead before you lock it.

A **legal hold** is a separate mechanism. When a legal case or investigation begins, the organisation must keep relevant data even if its normal retention period would have ended. A legal hold overrides deletion until someone releases it, and it should be applied to the specific data in question rather than everything.

### Retention versus privacy

Retention pulls against privacy law. GDPR expects personal data to be kept no longer than needed for its purpose, so "keep everything forever" is not a safe default. Logs often contain personal data, such as user names and IP addresses, so they need a defined end date as well as a minimum. The right answer is a stated period and an automatic deletion at the end of it. Where the rules conflict, for example a security rule asking for two years of logs while a privacy rule asks for personal data to be removed sooner, do not decide alone. Take it to the compliance lead, who may allow longer retention of the logs if the personal details in them are masked or if a lawful reason is documented.

### Cost

Retention costs money every month. A year of detailed logs from a busy system can be large. Choose the cheapest tier that still meets the rule: keep recent logs where they are fast to search, and move older ones to archive or cold storage (module 65 covers cost in more detail). Compare the options with real numbers: ask what a month of logs from the busiest system costs at each tier, multiply by the retention period, and add the cost of searching archived data when you need it. Often the biggest saving is not the tier but ingesting less, by dropping noisy log categories nobody needs, since you pay for every gigabyte that goes in and then again for every month it stays.

### Test your retrieval

A retention setting that nobody has tested is a hope rather than a control. At least once a year, pick an archived log or backup from the oldest part of the period and actually retrieve and read it. Many teams discover during an audit that the archive format cannot be read, a key has been deleted or a permission was removed. Do the test when nothing depends on it, and record the result as evidence. Write down how long it took and who did it, so that in a real emergency you know whether getting a year-old log back is a ten-minute job or a two-day one. If the test fails, you have found a gap while it is cheap to repair, which is the whole point of testing.

### In practice

- Set a workspace to keep a year of logs:

```bash
az monitor log-analytics workspace update --resource-group rg-logging \
  --workspace-name law-audit --retention-time 365
```

- Lock an audit-log container so records cannot be deleted for 365 days. This command creates the policy; it stays editable until you lock it, so check the number first:

```bash
az storage container immutability-policy create --account-name stauditlogs \
  --container-name audit --period 365
```

- On AWS, create the bucket with Object Lock enabled (it needs versioning, which this option turns on):

```bash
aws s3api create-bucket --bucket audit-logs-example \
  --create-bucket-configuration LocationConstraint=eu-west-1 \
  --object-lock-enabled-for-bucket
```

- Put the retention periods and who approved them in the evidence index.

### Common mistakes

- Keeping everything forever, which costs money and breaks privacy rules.
- Locking a container with a very long period before checking the rule. A locked policy can be extended but not shortened.
- Letting logs expire before the audit ends.
- Never testing a restore of archived logs.

### Key ideas

- Retention periods come from the rules that apply, given to you by the compliance lead; never guess.
- Retention policies set the minimum; lifecycle rules move and delete data as it ages.
- Immutable storage and Object Lock stop records being altered or deleted during the period.
- A legal hold keeps specific data beyond its normal period while a case is open.
- Privacy law expects an end date; choose the cheapest tier that meets the rule, and test retrieval.

### Key terms

- **Retention**: how long data must be kept.
- **Immutable storage**: storage that cannot be changed or deleted for a set period.
- **Object Lock**: the S3 feature that provides write-once, read-many storage.
- **Legal hold**: a rule that keeps data until a case is closed.
- **Lifecycle rule**: an automatic move or deletion of data based on its age.
