# Module 63: Compliance, Auditing and Regulation

Sooner or later someone outside IT asks you to prove that the cloud is run properly: a customer's security questionnaire, a regulator, or an auditor with a list of evidence requests. Compliance is the work of meeting the rules that apply to your data and showing that you did. This module covers the main laws and frameworks, the reports providers publish, the audit logs you collect yourself, how to gather evidence, and how long to keep it. Azure is the main example, with the AWS equivalent named alongside. It is not legal advice: your compliance lead or lawyer decides which rules apply.

## Lesson 1: Common regulations and frameworks

A **regulation** is a law you must follow. A **framework** is a set of controls you choose to follow, often because customers ask for it. Knowing the names and what each one cares about lets you understand an audit request when it arrives.

### Key ideas
- **GDPR** (General Data Protection Regulation) is EU law on personal data. It applies to any organisation handling the personal data of people in the EU, wherever the organisation is. It requires a lawful reason to process data, rules for sharing data with processors, and notifying the regulator of a breach within 72 hours of becoming aware of it.
- **Data residency** is where data is physically stored. **Data sovereignty** is whose laws apply to it. Choosing a Region (module 4) is a compliance decision as well as a performance one.
- **ISO/IEC 27001** is an international standard for an information security management system. An independent body certifies an organisation against it.
- **SOC 2** is an audit report from an accountancy firm on controls for security, availability, confidentiality, processing integrity and privacy. A **Type I** report looks at the design of controls at one date. A **Type II** report tests that they worked over a period, often six to twelve months.
- **PCI DSS** applies to card payment data. **HIPAA** applies to US health information.
- A framework is not a law. A customer may still make it a contract term.
- **Controls** are the individual requirements, such as "access is reviewed every quarter" or "logs are kept for a year". Most frameworks overlap, so one control (for example multifactor authentication) often satisfies several.
- Compliance is not the same as security. A firm can pass an audit and still be breached. The audit shows that you had controls and followed them.

### In practice
- Ask the compliance lead which rules apply before you design anything: where the customers live, whether you take card payments, and which contracts name a framework.
- Turn the answer into constraints you can enforce. For example, "EU personal data stays in EU Regions" becomes an allowed-locations policy (module 57):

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

### Key terms
- **GDPR**: EU law protecting personal data.
- **Data residency**: the physical location where data is stored.
- **ISO/IEC 27001**: a certifiable standard for managing information security.
- **SOC 2**: an audit report on a service organisation's controls.
- **Control**: a single requirement a framework asks you to meet.

## Lesson 2: Provider compliance reports

Microsoft and AWS are audited against many frameworks, and they publish the results. These reports prove how the provider runs its data centres and services. They say nothing about how you configured yours.

### Key ideas
- **Shared responsibility** (module 2) applies to compliance. The provider is responsible for the facilities, hardware and platform. You are responsible for your identities, configuration, data and who can reach it.
- Microsoft publishes its audit reports and certificates in the **Service Trust Portal**. AWS publishes its in **AWS Artifact**. Both need you to sign in, and some reports need you to accept a confidentiality agreement.
- The reports you will be asked for most are the ISO 27001 certificate, the SOC 2 Type II report and, for card data, the PCI attestation.
- A report has a **scope**: the services and Regions it covers. Check that the service you use is listed.
- A report has a **period**. An old report is weaker evidence than a recent one.
- Many reports list **complementary user entity controls**: the things the provider expects you to do. Read those. They are your part of the job.
- **Microsoft Purview Compliance Manager** assesses your own Microsoft cloud setup against a regulation and gives a score with improvement actions. **Microsoft Defender for Cloud** has a regulatory compliance dashboard for Azure resources. **AWS Audit Manager** collects evidence against a framework.
- Azure Policy has built-in **regulatory compliance initiatives** (module 57) that group policies for a framework such as ISO 27001.

### In practice
- Download the provider's current ISO 27001 certificate and SOC 2 Type II report from the Service Trust Portal or AWS Artifact, and save them in the evidence folder with the date you downloaded them.
- Check whether the services you use appear in the report's scope.
- Assign a regulatory initiative to see how your resources measure up, then read the non-compliant list:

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

### Key terms
- **Service Trust Portal**: Microsoft's site for audit reports and compliance documents.
- **AWS Artifact**: AWS's portal for compliance reports and agreements.
- **Scope**: the services and locations that an audit report covers.
- **Complementary user entity controls**: responsibilities the provider's report assigns to the customer.
- **Compliance Manager**: a Microsoft Purview tool that scores your setup against a regulation.

## Lesson 3: Audit logs and activity logs

An auditor wants to see who did what, to which resource, and when. The cloud records this, but you must know which log answers which question and turn the right ones on.

### Key ideas
- The Azure **activity log** records control-plane actions on resources in a subscription: who created, changed or deleted something. It is kept for 90 days.
- **Resource logs** (collected by diagnostic settings) record what happens inside a resource, such as reads of a storage account or Key Vault access. They are not collected until you set up a diagnostic setting.
- **Microsoft Entra ID** keeps sign-in logs and audit logs for the directory: who signed in, and who changed users, groups and roles. Retention in Entra itself is short (7 days on a free tenant, 30 days with a paid licence), so export them if you need longer.
- On AWS, **CloudTrail** records API calls. Event history shows the last 90 days of management events. A **trail** delivers events to an S3 bucket and keeps them as long as you choose.
- **CloudTrail log file validation** produces a signed digest so you can show that log files were not altered.
- Send logs to a central place, such as a Log Analytics workspace (module 49) or an S3 bucket, with access limited to a few people.
- Logs are only evidence if they cover the period asked about. Turn logging on before the audit, not after.

### In practice
- Look at who changed things in the last week:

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

### Key terms
- **Activity log**: the Azure record of control-plane operations on a subscription.
- **Diagnostic setting**: the rule that sends a resource's logs to a destination.
- **CloudTrail**: the AWS service that records API calls.
- **Control plane**: the management layer used to create and change resources.
- **Log file validation**: a CloudTrail feature that proves log files were not changed.

## Lesson 4: Collecting evidence

Evidence is a record that a control exists and worked. Good evidence is dated, comes from the system itself, and shows who produced it. A screenshot of a settings page is fine, but an export is better.

### Key ideas
- Start from the **audit request list**. Each line names a control and asks for proof. Answer exactly what was asked.
- Two kinds of evidence: a **configuration** (how the system is set up now) and an **activity record** (what actually happened over the audit period). Auditors often want both.
- Typical access control evidence: the list of role assignments, the list of users with administrator rights, proof that multifactor authentication is required, and a record of a recent access review.
- Typical logging evidence: the diagnostic setting or trail configuration, the retention setting, and a sample of log entries from the period.
- Record the **who, what and when** for each item: who exported it, from which system, and on what date.
- Export in a form that cannot be quietly edited: a signed or read-only file in a controlled location.
- Redact what the auditor does not need. Do not send secrets, keys or customers' personal data.
- An **evidence index** lists each item, the control it supports and where the file is. It saves the auditor and you hours.

### In practice
- List who has access to what (Azure) and take the credential report (AWS):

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

### Key terms
- **Evidence**: a dated record that proves a control exists or worked.
- **Audit request list**: the auditor's list of controls and the proof they want.
- **Evidence index**: a table of items, the controls they support and where they are stored.
- **Redaction**: removing sensitive details from a document before sharing it.

## Lesson 5: Retention

Retention is how long you keep records, and how you stop them being changed while you do. Too short and you cannot answer the auditor. Too long and you hold personal data you should have deleted.

### Key ideas
- Each rule sets its own period. Your compliance lead gives you the number; you apply it. Never guess.
- A **retention policy** keeps data for a minimum time. A **lifecycle rule** moves old data to cheaper storage (module 40) and deletes it at the end.
- **Immutable storage** stops anyone, including administrators, from editing or deleting data during the retention period. Azure Blob has time-based retention and legal holds. S3 has **Object Lock**.
- A **legal hold** keeps data beyond its normal period while a case is open.
- Log Analytics workspaces keep data for 30 days by default on the free tier and can be set to up to two years of interactive retention, with longer archive retention for old data.
- Retention and privacy pull against each other. GDPR expects personal data to be kept no longer than necessary, so set a delete date, not "forever".
- Retention costs money, so choose the cheapest tier that still meets the rule (module 65).
- Test that you can actually retrieve old logs. A retention setting nobody has tested is a hope.

### In practice
- Set a workspace to keep a year of logs:

```bash
az monitor log-analytics workspace update --resource-group rg-logging \
  --workspace-name law-audit --retention-time 365
```

- Lock an audit-log container so records cannot be deleted for 365 days:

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

### Key terms
- **Retention**: how long data must be kept.
- **Immutable storage**: storage that cannot be changed or deleted for a set period.
- **Object Lock**: the S3 feature that provides write-once, read-many storage.
- **Legal hold**: a rule that keeps data until a case is closed.
- **Lifecycle rule**: an automatic move or deletion of data based on its age.
