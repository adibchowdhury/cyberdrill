# Module 62: Cloud Identity and Monitoring

In the cloud, identity is the new perimeter. There is no office firewall to hide behind: anyone who holds valid credentials and the right permissions can create, change or delete resources from anywhere. That makes two things matter more than almost anything else: who can do what (identity and access management), and a record of what was done (audit logging and alerts). This module covers cloud IAM, least privilege with roles and policies, protecting the most powerful accounts, audit logs and alerts for risky activity. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and the defensive view only.

## Lesson 1: Cloud identity and access management basics

Every action in a cloud account is an API call made by an identity. IAM decides whether that call is allowed.

### Key ideas
- **Identity and access management (IAM)** answers three questions for each request: who is asking (**authentication**), what are they trying to do (**action**) and on which resource, and is that permitted (**authorisation**).
- Common identity types: **human users** (staff, ideally through single sign-on with the company directory, module 47), **groups** (collections of users that share permissions), **roles** (a set of permissions that an identity assumes temporarily) and **service identities** (for applications and automation, such as AWS IAM roles for EC2, Azure managed identities or Google Cloud service accounts).
- Providers use different names. AWS has IAM users, groups, roles and policies. Microsoft Azure uses Microsoft Entra ID for identities and Azure role-based access control (RBAC) for permissions on resources. Google Cloud uses IAM principals and roles bound to resources. The ideas carry over.
- **Access keys and tokens** are credentials for programs. A long-lived key that never expires is a standing risk; short-lived credentials from roles are safer (modules 46 and 51).
- Prefer **federation**: staff sign in with the company identity provider and receive temporary access, so leavers lose cloud access when their directory account is disabled.
- Permissions attach at different levels, such as organisation, subscription or project, and resource. A permission granted high up is inherited by everything below.

### In practice
- Build an inventory of identities: list users, roles, service accounts and access keys, with an owner for each. In AWS you can list IAM users with the AWS CLI (only in accounts you are authorised to review):

```bash
aws iam list-users --query "Users[].UserName"
```

- Remove or disable identities with no owner, and keys unused for a long time (for example 90 days, if your policy sets that).

### Common mistakes
- Creating a shared account "for the team", so nobody can tell who did what.
- Giving applications a human user's credentials.
- Forgetting to remove access for contractors and leavers.

### Key terms
- **IAM**: the system that controls who can do what in a cloud account.
- **Principal**: any identity that can make a request.
- **Role**: a set of permissions assumed temporarily.
- **Federation**: signing in with an external identity provider instead of separate cloud passwords.

## Lesson 2: Roles, policies and least privilege

A permission that is not needed is a risk that costs nothing for an attacker to use.

### Key ideas
- A **policy** is a document that states which actions are allowed or denied on which resources. In AWS it is JSON. In Azure, a **role assignment** links a role, a principal and a scope.
- **Least privilege** means giving each identity only the permissions its job needs, for only as long as it needs them (module 6).
- Wildcards are the usual cause of excess access. A policy that allows `"Action": "*"` on `"Resource": "*"` grants everything. Compare an over-broad rule with a narrow one:

```json
{
  "Effect": "Allow",
  "Action": "s3:*",
  "Resource": "*"
}
```

```json
{
  "Effect": "Allow",
  "Action": ["s3:GetObject"],
  "Resource": "arn:aws:s3:::example-reports-bucket/*"
}
```

- The second rule lets an identity read objects in one bucket and nothing else.
- Use **built-in or managed roles** for common jobs, and write **custom roles** where they are too broad. Avoid assigning the most powerful roles, such as Owner or AdministratorAccess, to everyday work.
- **Separate duties**: the person who deploys is not always the person who can change logging or delete backups.
- Use **groups and roles** instead of attaching permissions to individuals, so changes happen in one place.
- Provider tools help find unused permissions: AWS IAM Access Analyzer and last-accessed data, Azure access reviews, and Google Cloud IAM Recommender.

### In practice
- Start new identities with no access and add what is needed. Review access on a schedule, such as every quarter, and remove permissions that were never used.
- Apply **conditions** where available, such as allowing an action only from a company network range or only with MFA.

### Common mistakes
- Granting administrator access because "it is quicker than finding the right permission".
- Leaving temporary access in place after the project ends.
- Trusting group names. Check what a group can really do.

### Key terms
- **Policy**: a rule document listing allowed or denied actions.
- **Least privilege**: only the access needed for the task.
- **Wildcard**: a `*` that matches every action or resource.
- **Access review**: a scheduled check that permissions are still needed.

## Lesson 3: Protecting the root and admin accounts

Some accounts can do anything, including turning off the controls that would catch them. They need extra protection.

### Key ideas
- The **root account** (AWS), the **global administrator** role (Microsoft Entra ID) and **owner** roles (Azure, Google Cloud) have the widest power. Compromise of one is usually a total loss of control of the environment.
- Enable **multi-factor authentication (MFA)** on every human account, and especially on these. Prefer phishing-resistant methods such as FIDO2 security keys or passkeys over text messages (module 6).
- Do not use the root account for daily work. Create it once, secure it, store it away, and use named administrator identities for routine tasks. AWS recommends not creating access keys for the root user.
- Use a **shared mailbox or distribution list** as the root account's email address, with a strong unique password kept in a company vault, so the account does not depend on one person.
- Keep **break-glass accounts**: one or two emergency administrator accounts, with long random passwords stored securely offline, used only when normal sign-in fails. Exclude them from conditional access rules that could lock you out, and **alert on every use**.
- Use **just-in-time** elevation where the platform supports it, such as Microsoft Entra Privileged Identity Management, so admin rights are granted for a short window after approval (module 48).
- Apply **organisation-level guardrails** (AWS service control policies, Azure Policy, Google Cloud organisation policies) so even administrators in a project cannot disable audit logging.

### In practice
- Check that every human account has MFA enrolled. Reports in the provider console or identity provider list accounts without MFA.
- Record who holds the root and break-glass credentials, test sign-in on a schedule, and document the process.

### Common mistakes
- A single administrator with the root credentials in their own password manager.
- Leaving MFA as optional "for now".
- Break-glass accounts that no one has tested, or that are used for routine work.

### Key terms
- **Root account**: the original, all-powerful account of a cloud account.
- **MFA**: a second proof of identity beyond the password.
- **Break-glass account**: an emergency admin account kept for outages.
- **Guardrail**: an organisation-wide rule that limits what any account can do.

## Lesson 4: Cloud audit logging

If you cannot see what happened in the account, you cannot investigate or prove anything.

In the diagram, a leaked access key is used from an unknown address, each call lands in the audit log with its source IP, and revoking the key stops the next attempt.

{{visual:leaked-key-audit-trail}}

### Key ideas
- Each provider records control-plane activity (the API calls that create, change and delete resources): **AWS CloudTrail**, the **Azure Activity Log** with Microsoft Entra sign-in and audit logs, and **Google Cloud Audit Logs**.
- Management events are usually recorded by default for a short period. **Longer retention, data events and all regions** need to be set up on purpose. For example, a CloudTrail trail covering all regions sends logs to a storage bucket for long-term keeping.
- **Data-plane logs** record access to the data itself, such as object reads in storage. They are larger and often off by default, so enable them for sensitive data.
- Other useful sources: network flow logs (VPC Flow Logs, NSG flow logs), load balancer and DNS logs, and application logs (module 28).
- Protect the logs: send them to a **separate account or project** with restricted write access, enable **integrity validation** or immutability where available, and encrypt them (module 50). An attacker with admin rights will try to delete or stop logging.
- Send logs to a SIEM or log analytics service so you can search and correlate them (module 31).
- Each event records who (the principal), what (the action), when, from where (the source IP address) and the result. The event below is a trimmed, invented example of a console sign-in:

```json
{
  "eventTime": "2026-03-04T09:12:44Z",
  "eventName": "ConsoleLogin",
  "userIdentity": { "userName": "a.rahman" },
  "sourceIPAddress": "203.0.113.45",
  "responseElements": { "ConsoleLogin": "Success" }
}
```

### In practice
- Check whether logging is on in every account and region, where the logs are kept, and for how long. Match retention to your policy and legal needs.
- Practise the search: find all actions by one identity in the last day, or every change to a security group.

### Common mistakes
- Assuming logs exist because the account is new.
- Storing logs in the same account where an intruder with admin rights can delete them.
- Collecting everything but never looking at it.

### Key terms
- **Control plane**: the API layer that manages cloud resources.
- **CloudTrail**: AWS's record of API activity.
- **Data event**: a log entry for access to the data itself.
- **Log integrity**: proof that logs have not been altered.

## Lesson 5: Alerts for risky activity

Logs are most useful when they tell you quickly that something is wrong.

### Key ideas
- Start with a short list of **high-value events**. These are common starting points (the CIS Benchmarks for the major clouds include similar monitoring recommendations):
  - Use of the root or a break-glass account.
  - Console sign-in without MFA, or repeated failed sign-ins.
  - Changes to IAM policies, new users, new access keys or new role assignments.
  - Logging being stopped, changed or deleted.
  - Network rules opened to the whole internet (`0.0.0.0/0`).
  - Storage made public, or encryption keys scheduled for deletion.
  - Activity from unusual locations or in regions you do not use.
- Provider services help: **Amazon GuardDuty**, **Microsoft Defender for Cloud**, **Google Security Command Center**, plus metric filters and alert rules on logs (for example Amazon CloudWatch or Azure Monitor).
- Map alerts to attacker behaviour with MITRE ATT&CK's cloud techniques, such as valid accounts (T1078) and impair defences (T1562), to check coverage (module 34).
- Every alert needs an **owner and a response step**. A noisy alert nobody reads is worse than none, so tune thresholds and suppress known good activity (modules 32 and 35).
- Test the alerts: make a harmless, approved change in a test account and confirm that the alert arrives and reaches a person.

### In practice
- Write each alert as a short card: what it detects, why it matters, who is told, and the first check. For example, "Root sign-in: check with the account's holder; if unexpected, start the incident process (module 55)."
- Review alerts monthly and add one for each incident lesson learned.

### Common mistakes
- Sending alerts to an email inbox that nobody watches.
- Alerting on everything, which trains people to ignore alerts.
- Not testing: finding out during an incident that the alert never worked.

### Key terms
- **Alert rule**: a condition on logs or metrics that notifies someone.
- **Threat detection service**: a provider tool that flags suspicious account activity.
- **Tuning**: adjusting rules to cut false alarms without missing real events.
- **Runbook**: written steps for responding to a type of alert.
