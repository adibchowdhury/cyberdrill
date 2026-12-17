# Module 57: Cloud Security Incident Response

Prevention fails sometimes. A leaked key, an unpatched server or a phished administrator can lead to a compromise, and what you do in the first hour decides how much damage follows. This module covers how incident response works in the cloud, how to detect a compromise with Microsoft Defender for Cloud and Amazon GuardDuty, how to contain a virtual machine or an account, how to preserve evidence, and how to learn from the incident afterwards.

## Lesson 1: Incident response in the cloud

A **security incident** is an event that threatens the confidentiality, integrity or availability of your systems or data. **Incident response** is the planned way of handling one.

### Key ideas
- The common lifecycle (from NIST's incident handling guide) has four stages: **preparation**; **detection and analysis**; **containment, eradication and recovery**; and **post-incident activity**. Each stage feeds the next.
- Cloud changes the work. Resources can be isolated, snapshotted and rebuilt with API calls in minutes, and logs are centralized. But you depend on the provider for the infrastructure under your resources, and you can only investigate what you logged. **Shared responsibility** applies: the provider secures the platform, you investigate and respond inside your accounts, subscriptions and guest operating systems.
- **Preparation** is what you do before anything happens: logging turned on and kept, contact lists, named roles, tested runbooks, and permissions for responders that work during an emergency.
- Common cloud incidents are leaked access keys, a compromised administrator account, a VM running cryptocurrency mining, a storage container made public by mistake, and ransomware.
- Roles matter: someone **leads** the incident, someone does the technical work, someone communicates with the business, and someone keeps the **timeline**. At a small company one person may wear several hats, but write down who decides.
- Keep a running log from the first minute: what was seen, what was done, by whom and when, in UTC.

### In practice
- Know where the evidence lives before you need it: Azure Activity log, Microsoft Entra sign-in and audit logs, NSG flow logs and resource logs in a Log Analytics workspace; AWS CloudTrail, VPC Flow Logs and GuardDuty findings.
- Keep a short runbook per common incident, for example "suspected compromised VM" and "leaked access key", with the first five steps and who to call.
- Practise with a tabletop exercise: talk through a scenario and find the gaps (no one knows who can isolate a VM) while nothing is on fire.

### Common mistakes
- Having no logs, or logs that expire before the incident is noticed.
- Deleting the affected resource immediately, which destroys evidence and hides the cause.
- No clear lead, so several people make conflicting changes.
- Not keeping a timeline, then reconstructing events from memory.
- Telling nobody. Some incidents carry legal or contractual duties to report within set times, so involve management and the security or legal team early.

### Key terms
- **Incident response**: the organized handling of a security incident.
- **Runbook**: a written, step-by-step procedure for a known situation.
- **Timeline**: the ordered record of what happened and what was done.
- **Tabletop exercise**: a discussion-based rehearsal of an incident.

## Lesson 2: Detecting a compromise

You cannot respond to what you do not see. Detection combines the provider's threat detection services, your own alerts and the reports of people.

### Key ideas
- **Microsoft Defender for Cloud** gives security recommendations (posture) and, with its Defender plans enabled, **security alerts** about threats to servers, storage, databases and more. **Amazon GuardDuty** analyzes CloudTrail events, VPC Flow Logs and DNS logs and produces **findings**, such as "UnauthorizedAccess:EC2/SSHBruteForce" or "CryptoCurrency:EC2/BitcoinTool.B".
- **Microsoft Sentinel** is a SIEM (security information and event management) that collects logs, correlates them and raises **incidents**. AWS offers Security Hub to gather findings from several services.
- Typical signs of a compromised VM: sustained high CPU with no scheduled work, outbound connections to unfamiliar addresses or mining pools, new local users or scheduled tasks, security tools disabled, and logins from unusual countries or at odd hours.
- Typical signs of a compromised account: sign-ins from impossible locations, new MFA methods, new access keys, role assignments or policies that nobody requested, and resources created in regions you do not use.
- **Triage** decides what an alert means and how urgent it is. Ask: what resource is affected, what does it hold or reach, is the alert a true positive, and is it still happening?
- False positives are normal. Do not ignore alerts for that reason. Tune them over time and record why you closed each one.

### In practice
- List recent Azure Activity log events for a resource group, to look for unexpected changes:

```bash
az monitor activity-log list --resource-group rg-prod --offset 2d \
  --query "[].{time:eventTimestamp, who:caller, op:operationName.value}" -o table
```

- Query sign-in failures in a Log Analytics workspace with Kusto Query Language (KQL):

```kusto
SigninLogs
| where TimeGenerated > ago(24h) and ResultType != 0
| summarize failures = count() by UserPrincipalName, IPAddress
| order by failures desc
```

- List GuardDuty findings in AWS:

```bash
aws guardduty list-detectors
aws guardduty list-findings --detector-id <detector-id> \
  --finding-criteria '{"Criterion":{"severity":{"Gte":7}}}'
```

- Send alerts to a place people watch, such as email, a chat channel or a ticket queue, and define who is on call.

### Common mistakes
- Turning on detection services but never reading the alerts.
- Treating every alert as an emergency until people stop caring.
- Looking only at the alerted VM and not at the account and keys that touched it.
- Forgetting other regions. Attackers often start resources in regions you do not use.
- Closing an alert without recording the reason.

### Key terms
- **Triage**: deciding the meaning and urgency of an alert.
- **SIEM**: a system that collects and correlates security logs.
- **Finding / alert**: a detection raised by a security service.
- **True positive / false positive**: an alert that is real, or one that is not.

## Lesson 3: Containing a VM or account

**Containment** limits the damage while you work out what happened. The aim is to stop the attacker's access and spread without destroying evidence.

### Key ideas
- Containment is a balance. Acting fast stops the damage, but changes that wipe memory or delete resources lose evidence. Prefer **isolation** over deletion, and **restricting** over shutting down, unless the harm is severe.
- To isolate a **VM**: move it to a quarantine network security group (NSG) or security group that blocks all inbound and outbound traffic except what responders need, such as your management address. Remove or detach a public IP. In Azure, you can also apply a deny-all NSG to the VM's network interface. In AWS, replace the instance's security groups with a quarantine group, and remember that existing connections already tracked may continue for a time.
- Shutting the VM down stops the attack but **loses memory contents** (running processes, network connections, keys in memory). If you need memory evidence, capture it first or isolate instead.
- To contain a **compromised account or key**: disable the user or access key, revoke sessions and refresh tokens, reset the password and credentials, remove unexpected MFA methods, and review what the identity did and created. In AWS, deactivating an access key is better than deleting it, because you can still see its ID in logs.
- Rotate **any secret** the compromised machine or identity could read: Key Vault secrets, database passwords, application keys. Assume that what it could access is exposed.
- Look for **persistence**: new users, keys, role assignments, scheduled tasks, startup items, extra VMs and automation. Removing the obvious backdoor but leaving another means the attacker returns.
- Write down each containment action with its time, in your timeline.

### In practice
- Quarantine an Azure VM by attaching a deny-all NSG to its network interface:

```bash
az network nsg create --resource-group rg-prod --name nsg-quarantine
az network nsg rule create --resource-group rg-prod --nsg-name nsg-quarantine \
  --name deny-all-in --priority 100 --direction Inbound --access Deny \
  --protocol '*' --source-address-prefixes '*' --destination-port-ranges '*'
az network nsg rule create --resource-group rg-prod --nsg-name nsg-quarantine \
  --name deny-all-out --priority 100 --direction Outbound --access Deny \
  --protocol '*' --destination-address-prefixes '*' --destination-port-ranges '*'
az network nic update --resource-group rg-prod --name vm-web-01-nic \
  --network-security-group nsg-quarantine
```

- Deactivate a leaked AWS access key and keep it for the investigation:

```bash
aws iam update-access-key --user-name build-bot \
  --access-key-id <access-key-id> --status Inactive
```

- Disable a Microsoft Entra user and revoke their sessions:

```bash
az ad user update --id <user-object-id> --account-enabled false
az rest --method POST --url "https://graph.microsoft.com/v1.0/users/<user-object-id>/revokeSignInSessions"
```

- Confirm containment worked: check that no new outbound connections appear and that the credential no longer authenticates.

### Common mistakes
- Deleting the VM or the account first and asking questions later.
- Resetting only the password and leaving access keys, tokens and sessions alive.
- Isolating the VM but leaving its managed identity with broad permissions, so the attacker can still act from outside.
- Not checking for persistence.
- Making changes without telling the incident lead, which confuses the timeline.

### Key terms
- **Containment**: limiting the spread and damage of an incident.
- **Quarantine**: isolating a resource so it cannot talk to anything except responders.
- **Persistence**: a method an attacker uses to keep access, such as a new user or scheduled task.
- **Session revocation**: invalidating existing sign-in tokens.

## Lesson 4: Preserving evidence

**Evidence** is the data that shows what happened. If you cannot show how the attacker got in and what they did, you cannot be sure they are gone, and you may not be able to meet legal or insurance needs.

### Key ideas
- **Snapshot the disks** of an affected VM before changing anything on them. A snapshot is a point-in-time copy. In Azure, snapshot the OS and data managed disks. In AWS, create EBS snapshots. Store copies in a separate, locked-down account or subscription, so a compromised identity cannot delete them.
- Capture **volatile data** (memory, running processes, network connections) if the situation calls for it, before shutting the machine down. This needs tools and practice, and some teams rely on specialist help or the provider's capture capabilities.
- **Preserve logs**: export the Activity log, CloudTrail, sign-in logs and flow logs for the time window, and copy them to storage with **immutability** (write once, read many) and restricted access. Default retention can be short, so extend it at once.
- Keep a **chain of custody**: who collected what, when, from where, how it was stored, and a **hash** (such as SHA-256) of each file so you can show it did not change. If the matter might become legal, tell the legal team before you start collecting.
- Work on **copies**. Create a new disk from the snapshot and attach it to a clean, isolated analysis VM. Never investigate by logging in to the compromised machine and browsing around, because that changes timestamps and may run attacker tools.
- Do not forget evidence outside the VM: storage access logs, key vault logs, DNS logs, and the audit trail of identity changes.

### In practice
- Snapshot an Azure VM's OS disk:

```bash
az snapshot create --resource-group rg-forensics --name snap-vm-web-01-os \
  --source <os-disk-resource-id> --tags incident=INC-3057
```

- Snapshot an AWS volume:

```bash
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "INC-3057 evidence" \
  --tag-specifications 'ResourceType=snapshot,Tags=[{Key=incident,Value=INC-3057}]'
```

- Record a hash of an exported log file so you can prove it is unchanged:

```bash
sha256sum cloudtrail-export.json > cloudtrail-export.json.sha256
```

- Write the details in a case note: resource IDs, snapshot IDs, times in UTC, who did what, and where the copies are stored.

### Common mistakes
- Rebooting or rebuilding the VM before taking snapshots.
- Letting logs expire. Check retention on day one.
- Storing evidence where the compromised identity can still reach it.
- Poor records, so nobody can say where a file came from.
- Analyzing on the original system.

### Key terms
- **Snapshot**: a point-in-time copy of a disk.
- **Volatile data**: data that disappears on shutdown, such as memory.
- **Chain of custody**: the record of who handled evidence and when.
- **Immutable storage**: storage that cannot be changed or deleted for a set period.

## Lesson 5: Post-incident review

After the immediate danger has passed, the work that prevents the next incident begins. A **post-incident review** (also called a post-mortem or lessons-learned meeting) records what happened and what will change.

### Key ideas
- **Eradication** removes the cause: delete the attacker's resources, close the entry point, patch the flaw, remove persistence. **Recovery** restores service safely, usually by rebuilding from a known-good image or infrastructure as code rather than cleaning a compromised machine, then watching closely for signs of return.
- Work out the **root cause**: how did they get in (exposed management port, leaked key, unpatched software, weak password, phishing)? Then ask why that was possible: a missing control, a missed alert, a gap in process.
- Build the **timeline** from the logs: first malicious activity, detection, containment, recovery. The gap between first activity and detection (dwell time) shows how well monitoring worked.
- A good review is **blameless**. The aim is to fix systems and processes, not to punish a person. People who fear blame hide mistakes.
- Produce an **incident report** with a summary, impact (what data or systems were affected), timeline, root cause, what went well, what did not, and a list of **actions** with an owner and a due date.
- Typical actions: enforce MFA, remove public management ports, rotate and vault secrets, enable missing logs, add alerts, tighten roles, patch faster, and update the runbook. Track them to completion.
- Consider whether you must **notify** customers, regulators or partners. Decide this with the legal and management teams, not alone.

### In practice
- Rebuild the VM from its image or template and compare it with the original configuration, instead of repairing the compromised one:

```bash
az vm create --resource-group rg-prod --name vm-web-02 \
  --image Ubuntu2204 --size Standard_B2s \
  --admin-username azureuser --ssh-key-values ~/.ssh/id_ed25519.pub
```

- Use this outline for the report:

```text
Summary
Impact
Timeline (UTC)
Root cause
What went well / what did not
Actions (owner, due date)
```

- Hold the review within a few days, while memory is fresh, and share the result with everyone who was involved.
- Update the runbook and run a short exercise to test the changes.

### Common mistakes
- Restoring service and never doing the review.
- Cleaning a compromised machine and putting it back, instead of rebuilding.
- Blaming an individual, so people hide the next problem.
- Writing actions with no owner or date, so nothing changes.
- Fixing the symptom (delete the miner) but not the entry point.

### Key terms
- **Eradication**: removing the attacker's access and the cause.
- **Root cause**: the underlying reason the incident was possible.
- **Dwell time**: the time between the first malicious activity and its detection.
- **Blameless review**: a review that looks for system fixes, not someone to blame.
