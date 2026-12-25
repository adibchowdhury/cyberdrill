# Module 67: Cloud Security Incident Response

Prevention fails sometimes. A leaked key, an unpatched server or a phished administrator can lead to a compromise, and what you do in the first hour decides how much damage follows. This module covers how incident response works in the cloud, how to detect a compromise with Microsoft Defender for Cloud and Amazon GuardDuty, how to contain a virtual machine or an account, how to preserve evidence, and how to learn from the incident afterwards.

## Lesson 1: Incident response in the cloud

On a Tuesday morning the cloud bill alert at a company called Wingtip Studios fires: compute spend in one subscription has tripled overnight. Somebody is running machines that nobody ordered. Several people notice at once, three of them start changing things, and an hour later nobody can say what was done or in what order. This lesson is about the discipline that stops that happening. By the end you should be able to define a security incident, describe the stages of incident response, explain what is different about doing it in the cloud, and say what must exist before the first alert.

### What counts as an incident

A **security incident** is an event that threatens the confidentiality, integrity or availability of your systems or data, meaning that someone who should not can read it, change it, or stop you using it. **Incident response** is the planned way of handling one. Not every odd event is an incident. A failed login is an event. A thousand failed logins followed by a success from another country is an incident. The skill is in telling the two apart quickly, which the next lesson covers.

Common cloud incidents are a leaked access key, a compromised administrator account, a virtual machine used to mine cryptocurrency, a storage container made public by mistake, and ransomware. Wingtip's tripled bill looks like the third one.

It helps to think about severity from the start. Ask what is at risk: customer data, the ability to run the business, or only money. A leaked key on a test account with no data is serious but small. The same key on the production account is an emergency. Agreeing a simple scale of severity in advance, with who must be told at each level, saves the argument at three in the morning about whether to wake someone.

### The stages of a response

The best-known model comes from the US standards body NIST. Its long-standing guide (Special Publication 800-61 revision 2) describes four stages. **Preparation** is what you do before anything happens. **Detection and analysis** is noticing the incident and working out what it is. **Containment, eradication and recovery** is stopping the damage, removing the cause and restoring service. **Post-incident activity** is learning from it. The stages feed each other, so a lesson from one incident improves the preparation for the next.

NIST published revision 3 in April 2025, which supersedes revision 2. It places incident response inside the NIST Cybersecurity Framework 2.0 instead of describing a separate cycle, so response activities connect to the framework's functions such as detect, respond and recover. The four-stage picture is still widely used in runbooks and training, and it is a good way to learn, but you will see both in the wild.

### What changes in the cloud

Cloud helps in some ways. You can isolate a machine with a single API call, snapshot a disk in seconds, and rebuild a server from a template in minutes. Logs are collected centrally and can be searched. But there are two catches. First, **shared responsibility** applies to incidents as it does to everything else: the provider secures the platform underneath, and you investigate and respond inside your own subscriptions, accounts and guest operating systems. You cannot ask the provider to hand you the hypervisor. Second, you can only investigate what you logged. If audit logging was off or expired before the incident, the evidence is gone and nothing can bring it back.

### Preparation, roles and the log

Preparation is the stage that determines how the rest goes. It means logging turned on and retained long enough, a contact list, named roles, written runbooks and permissions for responders that work in an emergency, so nobody discovers at midnight that the on-call engineer cannot isolate a VM.

Roles matter even in a small team. Someone **leads** the incident and makes decisions. Someone does the technical work. Someone talks to the business and keeps managers informed. Someone keeps the **timeline**, the running log of what was seen, what was done, by whom and when, written in UTC so people in different time zones agree. At a small company one person may fill several roles, but write down who decides, because the alternative is Wingtip's morning, where three people made conflicting changes.

Finally, involve management and the legal or security team early. Some incidents carry legal or contractual duties to report within set times, and those clocks start when you become aware of the problem, not when you finish investigating.

### In practice

- Know where the evidence lives before you need it. In Azure that is the Activity log, Microsoft Entra sign-in and audit logs, network security group flow logs and resource logs sent to a Log Analytics workspace. In AWS it is CloudTrail, VPC Flow Logs and GuardDuty findings.
- Keep a short runbook per common incident, such as "suspected compromised VM" and "leaked access key", with the first five steps and who to call.
- Practise with a **tabletop exercise**: gather the team, talk through a scenario such as Wingtip's tripled bill, and find the gaps, for example that nobody knows who is allowed to isolate a VM, while nothing is on fire.

### Common mistakes

- Having no logs, or logs that expire before the incident is noticed.
- Deleting the affected resource immediately, which destroys evidence and hides the cause.
- No clear lead, so several people make conflicting changes.
- Not keeping a timeline, then reconstructing events from memory.
- Telling nobody. Some incidents carry legal or contractual duties to report within set times, so involve management and the security or legal team early.

### Key ideas

- An incident threatens confidentiality, integrity or availability. Response is the planned way of handling it.
- The classic lifecycle is preparation, detection and analysis, containment, eradication and recovery, and post-incident activity. NIST's revision 3 ties it to the Cybersecurity Framework 2.0.
- Cloud makes isolation and rebuilding fast, but you can only investigate what you logged, and shared responsibility still applies.
- Roles, a timeline in UTC, tested runbooks and early escalation belong to preparation.

### Key terms

- **Incident response**: the organized handling of a security incident.
- **Runbook**: a written, step-by-step procedure for a known situation.
- **Timeline**: the ordered record of what happened and what was done.
- **Tabletop exercise**: a discussion-based rehearsal of an incident.

## Lesson 2: Detecting a compromise

Wingtip's cost alert was luck. The company has no other way of knowing that someone has taken over an account, and the cost alert fired only because the attacker was greedy. You cannot respond to what you do not see, so detection comes first. Detection combines the provider's threat detection services, your own alerts and the reports of people. By the end of this lesson you should be able to name the main detection services in Azure and AWS, recognise the typical signs of a compromised machine and a compromised account, and triage an alert in a sensible order.

### Services that watch for you

**Microsoft Defender for Cloud** does two jobs. It reports your security posture, meaning recommendations such as "this storage account allows public access". With its Defender plans switched on, it also raises **security alerts** about active threats to servers, storage, databases and other services. **Amazon GuardDuty** is AWS's counterpart for threats. It analyses CloudTrail events, VPC Flow Logs and DNS logs and produces **findings** with names that describe the behaviour. `UnauthorizedAccess:EC2/SSHBruteForce` says that an instance is being attacked by repeated SSH login attempts, and `CryptoCurrency:EC2/BitcoinTool.B` says that an instance is talking to a cryptocurrency-related address, which is how Wingtip's rogue servers would show up.

Neither service replaces the other, and neither is useful if nobody reads what it produces. Each also needs to be switched on in every subscription or account and region you use, because a service that watches only one of your three accounts leaves two unprotected. A related tool is the **SIEM**, a security information and event management system that collects logs from many sources, correlates them and raises incidents. **Microsoft Sentinel** is Azure's SIEM, and AWS Security Hub gathers findings from several AWS security services in one place.

### Signs of a compromised machine

A virtual machine that has been taken over often shows some of these signs: sustained high CPU with no scheduled work behind it, which is the classic mark of cryptocurrency mining; outbound connections to unfamiliar addresses or mining pools; new local users or scheduled tasks that nobody created; security tools switched off; and logins at odd hours or from countries where you have no staff. No single sign proves a compromise, but several together almost always mean one. Compare what you see with what is normal for that machine. A build server that runs at 90% CPU every night for an hour is normal, and the same pattern on a file server is not. This is why a baseline, meaning a record of ordinary behaviour, makes detection much easier, and it is another reason to keep your monitoring running before anything goes wrong.

### Signs of a compromised account

Account takeover is often harder to see because the attacker is using real credentials. Look for sign-ins from impossible locations, such as one login from London and another from Singapore ten minutes later. Look for new MFA methods added to an account, new access keys, role assignments or policies that nobody requested, and resources created in regions you never use. Attackers like unused regions because nobody is watching them. If a new account in Wingtip's directory has the Owner role on the subscription, that is a finding worth an immediate call. People report incidents too: a colleague who says they received a sign-in approval request they did not initiate, or a customer who sees odd messages from your system, is a detection source as valuable as any alert, and the help desk needs to know to pass such reports to the security team at once.

### Triage: deciding what an alert means

**Triage** means deciding what an alert means and how urgent it is, and it is a short list of questions. What resource is affected? What does it hold, and what can it reach? Is the alert a **true positive**, something real, or a **false positive**, something harmless that looked suspicious? Is it still happening? A suspicious login to a test machine with no data is a different priority from the same login to the machine that holds customer records.

False positives are normal. A detection service is tuned to catch more than it should, because missing a real attack costs more than checking a false alarm. The answer is not to ignore alerts. Tune the detection over time, and write down why you closed each alert, so that a later investigator can see whether the same activity was seen before.

### In practice

- List recent Azure Activity log events for a resource group to look for unexpected changes. This command shows time, caller and operation for the last two days:

```bash
az monitor activity-log list --resource-group rg-prod --offset 2d \
  --query "[].{time:eventTimestamp, who:caller, op:operationName.value}" -o table
```

- Query sign-in failures in a Log Analytics workspace with Kusto Query Language (KQL). A `ResultType` other than 0 is a failure, and the query counts failures per user and address:

```kusto
SigninLogs
| where TimeGenerated > ago(24h) and ResultType != 0
| summarize failures = count() by UserPrincipalName, IPAddress
| order by failures desc
```

- List the more serious GuardDuty findings in AWS. The first command finds your detector and the second lists findings of severity 7 or higher:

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

### Key ideas

- Defender for Cloud and GuardDuty detect threats, and a SIEM such as Sentinel collects and correlates logs.
- A compromised VM shows unexplained CPU, odd outbound traffic, new users and disabled tools. A compromised account shows odd sign-ins, new keys, MFA methods and roles, and resources in unused regions.
- Triage asks what is affected, what it can reach, whether the alert is real and whether it is still happening.
- Tune alerts and record why you closed them, instead of ignoring them.

### Key terms

- **Triage**: deciding the meaning and urgency of an alert.
- **SIEM**: a system that collects and correlates security logs.
- **Finding / alert**: a detection raised by a security service.
- **True positive / false positive**: an alert that is real, or one that is not.

## Lesson 3: Containing a VM or account

Wingtip's responders have confirmed it: one of their build servers is mining cryptocurrency, and the access key that created more servers belongs to a build account. Every minute the attacker keeps access, the bill and the risk grow. **Containment** limits the damage while you work out what happened. The aim is to stop the attacker's access and spread without destroying evidence. By the end of this lesson you should be able to isolate a virtual machine, contain a compromised account or key, and explain why deleting things first is usually the wrong move.

### The balance: speed against evidence

Containment is always a trade-off. Acting fast stops the damage, but some fast actions destroy information. If you delete the VM, you lose the disk contents and any chance of learning how the attacker got in. If you shut it down, you lose its memory, which holds running processes, open network connections and sometimes encryption keys. So the rule is to prefer **isolating** a resource over deleting it, and **restricting** over shutting down, unless the harm is so severe that you must stop it at any cost. If you need the memory contents, capture them before you do anything that clears them.

### Isolating a virtual machine

To isolate a VM, cut it off from the network while keeping it running. The usual method is a **quarantine** rule set: a network security group (in Azure) or a security group (in AWS) that blocks all traffic in and out, except what responders need, such as a connection from your management address. Detach or remove any public IP address. In Azure you apply the deny-all group to the VM's network interface. In AWS you replace the instance's security groups with a quarantine group. One AWS detail matters: connections that the old rules already allowed and that the firewall is tracking may continue for a time after the change, so confirm with flow logs that traffic has actually stopped. In Azure, a network security group applied to the network interface takes effect for new and existing flows quickly, but you should still check, because a second interface or a public load balancer in front of the VM can offer another route in.

Do not forget what the VM can reach. If it has a **managed identity** or an instance role with broad permissions, the attacker may still be able to act from outside through that identity. Remove or reduce the role assignments as well.

### Containing an account or a key

For a compromised user, key or application, the steps are different but the aim is the same: end the attacker's ability to authenticate and act. Disable the user or the access key. Revoke the **sessions** and refresh tokens that were already issued, because those continue to work after a password change, which the last lesson of this module explains. Reset the password and other credentials, remove any MFA methods you do not recognise, and then review what the identity did and created. In AWS, deactivating an access key is better than deleting it, because the key's ID stays visible in logs and in the console while you investigate.

Then assume everything the machine or identity could read is exposed. Rotate any secret it could reach: Key Vault secrets, database passwords, application keys. The attacker may already have copied them.

### Looking for persistence

An attacker who has been inside for hours usually leaves a way back in, called **persistence**. Look for new users, access keys and role assignments, scheduled tasks, startup items, additional virtual machines, and automation or functions that run on a timer. If you remove the obvious backdoor and leave another, the attacker returns the next day, and you have also told them they were noticed. Check the whole subscription or account, not just the one machine that raised the alert.

Write down every containment action with its time in the timeline. Tell the incident lead before you act, even in a small team. Wingtip's three engineers each made a sensible change, but one disabled the account while another was using its session to take a snapshot, and the result was a half-finished evidence copy and an unclear record. Containment changes the system, and later you will need to separate what the attacker did from what you did.

Finally, decide who may undo containment. When the incident is over, someone must remove the quarantine group and re-enable accounts, and that should happen only after the lead agrees that eradication is complete. A quarantine that is lifted early because a manager wants the service back is a common way for an attacker to return.

### In practice

- Quarantine an Azure VM by creating a group with deny-all rules in both directions and attaching it to the VM's network interface:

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

- Deactivate a leaked AWS access key and keep it for the investigation. `Inactive` stops it working but leaves it listed:

```bash
aws iam update-access-key --user-name build-bot \
  --access-key-id <access-key-id> --status Inactive
```

- Disable a Microsoft Entra user and revoke their sessions. The first command blocks sign-in, and the second invalidates tokens already issued:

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

### Key ideas

- Containment trades speed against evidence. Prefer isolating over deleting and restricting over shutting down.
- Isolate a VM with a deny-all security group and no public IP, and reduce its identity's permissions.
- Contain an account by disabling it, revoking sessions, resetting credentials and removing unknown MFA methods, and rotate every secret it could read.
- Search for persistence, and record every action and its time.

### Key terms

- **Containment**: limiting the spread and damage of an incident.
- **Quarantine**: isolating a resource so it cannot talk to anything except responders.
- **Persistence**: a method an attacker uses to keep access, such as a new user or scheduled task.
- **Session revocation**: invalidating existing sign-in tokens.

## Lesson 4: Preserving evidence

Wingtip's build server is quarantined. Now two questions follow: how did the attacker get in, and what else did they touch? The only way to answer is evidence, the data that shows what happened. If you cannot show how the attacker entered and what they did, you cannot be sure they are gone, and you may be unable to meet legal, insurance or regulatory needs. By the end of this lesson you should be able to capture disk and log evidence correctly, protect it from tampering and keep a record that makes it trustworthy.

### Snapshots come first

The first piece of evidence is the disk. A **snapshot** is a point-in-time copy of a disk. Before you change anything on the affected VM, snapshot its disks: in Azure, the OS disk and the data disks, and in AWS, EBS snapshots of each volume. A snapshot freezes the state of the disk as it was, whatever you do next. Then protect it. Store the copies in a separate, locked-down account or subscription, so a compromised identity cannot delete them, and tag them with the incident number so they can be found.

### Volatile data, if the situation calls for it

Some evidence exists only while the machine is running. **Volatile data** includes memory, running processes and network connections, and it disappears when the machine stops or restarts. Capturing it needs tools and practice, and it is a specialist task, because the act of capturing changes the machine slightly and has to be documented. Some teams rely on a forensic specialist or on the provider's capture features. The decision is part of the containment trade-off from the last lesson: if the incident is serious enough that memory evidence could matter, capture it before you stop the machine. If it is not, isolation and disk snapshots may be enough.

### Preserving logs

Logs are the other half of the story, and they expire. Export the Azure Activity log, CloudTrail events, Entra sign-in logs and flow logs for the relevant time window, and copy them to storage with **immutability**, meaning that the files cannot be changed or deleted for a set period. Default retention can be short, in some cases only a few weeks, so extend it on the first day. Do not limit yourself to the VM, and note the time zone of each source, since some logs use local time. Collect the logs for a window that starts well before the first alert, because the intrusion usually began earlier. Collect storage access logs, Key Vault logs, DNS logs and the audit trail of identity changes, because an attacker's path often runs through several services.

### Chain of custody and hashes

If the matter might reach a court, an insurer or a regulator, you will need to show that the evidence is genuine and unchanged. A **chain of custody** is the record of who collected each item, when, from where, how it was stored and who handled it afterwards. A **hash** is a fixed-length fingerprint calculated from a file's contents. Two copies of a file give the same hash only if they are identical, so recording a SHA-256 hash when you collect a file lets you show later that nothing has changed. If you suspect legal action, tell the legal team before you start collecting, because the rules about how evidence is gathered can matter.

### Work on copies

Never investigate by logging in to the compromised machine and browsing around. Doing so changes file timestamps, writes new log entries and may run tools the attacker planted. Instead, create a new disk from the snapshot and attach it, read-only if possible, to a clean, isolated analysis VM. The original snapshot stays untouched, and you can create another copy if you make a mistake. The analysis VM should be built for the job: no access to your production network, no shared credentials, and no internet route except what the tools need. If the disk holds malware, an analysis machine connected to your network is a new way in.

Be careful about who holds the evidence. If the person who investigates the incident can also edit or delete the evidence store, a later reviewer cannot be certain nothing was altered, so keep write access to the store narrow and log every access to it. Evidence also has a lifetime: agree with the legal team how long it must be kept, and delete it on schedule afterwards, since it may contain personal data that you should not keep longer than needed.

### In practice

- Snapshot an Azure VM's OS disk. The tag ties the snapshot to the incident:

```bash
az snapshot create --resource-group rg-forensics --name snap-vm-web-01-os \
  --source <os-disk-resource-id> --tags incident=INC-3057
```

- Snapshot an AWS volume the same way:

```bash
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "INC-3057 evidence" \
  --tag-specifications 'ResourceType=snapshot,Tags=[{Key=incident,Value=INC-3057}]'
```

- Record a hash of an exported log file so you can prove later that it is unchanged:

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

### Key ideas

- Snapshot the disks first, keep the copies in a separate locked-down account, and tag them.
- Capture volatile data before shutdown when it could matter, and preserve logs in immutable storage with extended retention.
- Chain of custody and hashes show evidence is genuine and unchanged.
- Analyse copies on a clean, isolated machine, never the original.

### Key terms

- **Snapshot**: a point-in-time copy of a disk.
- **Volatile data**: data that disappears on shutdown, such as memory.
- **Chain of custody**: the record of who handled evidence and when.
- **Immutable storage**: storage that cannot be changed or deleted for a set period.

## Lesson 5: Post-incident review

Three days after the miners were stopped, Wingtip's servers are back, the bill is normal and everyone wants to move on. That is the moment the most valuable work begins, because the same hole will be used again if nobody finds out what it was. A **post-incident review**, also called a post-mortem or lessons-learned meeting, records what happened and what will change. By the end of this lesson you should be able to describe how to eradicate and recover properly, find a root cause, run a blameless review and write a report whose actions actually get done.

### Eradication and recovery

**Eradication** removes the cause. Delete the attacker's resources, close the entry point, patch the flaw and remove every persistence mechanism you found. **Recovery** restores service safely. The safest way to recover a compromised machine is not to clean it, since you can never be sure you found everything, but to rebuild it from a known-good image or from infrastructure as code, which you used earlier in this path, and then restore data from a backup taken before the compromise. After recovery, watch the new system closely for signs that the attacker is back, such as the same outbound connections or the same sign-in patterns.

### Finding the root cause

The **root cause** is the underlying reason the incident was possible. Ask how the attacker got in: an exposed management port, a leaked key, unpatched software, a weak password or a phishing email. Then ask why that was possible, which is the more useful question. A leaked key in a public code repository leads to a deeper cause: no scanning for secrets, a key that never expires, and a build account with far more permissions than it needed. Stopping at the first answer fixes one door and leaves the pattern in place. Wingtip's answer might be that the build account's key was stored in a repository, the key had no expiry and the account could create virtual machines in any region.

### Building the timeline

Use the logs to build a timeline with four points: the first malicious activity, the detection, the containment and the recovery. The gap between first activity and detection is the **dwell time**, and it is one of the best measures of how well your monitoring works. If the attacker was inside for nine days before the cost alert fired, then the review should ask what would have shown them on day one. Check also how long containment took after detection. A short dwell time with a long containment time points to unclear roles or missing permissions, not to poor monitoring.

### A blameless review

A good review is **blameless**. The point is to improve systems and processes, not to punish a person. If an engineer who made a mistake is blamed, the next engineer who makes one will hide it, and you will learn about the incident much later. Ask what made the mistake easy, what did not stop it and what could catch it next time. People can still be held accountable for their work, but the review is not the place for it.

### The report and its actions

Write an **incident report** that the whole organisation could read: a summary, the impact (which data and systems were affected), the timeline, the root cause, what went well, what did not, and a list of **actions**. Each action needs an owner and a due date, because an action with neither will not be done. Typical actions are enforcing MFA, closing public management ports, rotating and vaulting secrets, enabling missing logs, adding alerts, tightening roles, patching faster and updating the runbook. Track them until they are complete.

Also decide whether you must notify customers, regulators or partners. That is a decision for the legal and management teams, made with the facts from the review, never by the engineer alone.

Be realistic about recovery order. Restore the systems that the business needs first, and bring them back one at a time with extra monitoring, instead of switching everything on at once. Rotate every credential the attacker could have seen before the rebuilt system goes live, otherwise the new machine starts life with a secret the attacker already holds. Write down what was rebuilt, from which image and which backup, so the record shows exactly what state the service returned to.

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

### Key ideas

- Eradicate the cause, then recover by rebuilding from a known-good image and watching for a return.
- Find the root cause by asking why the entry point was possible, not only what it was.
- Build a timeline and measure dwell time to judge monitoring.
- Keep the review blameless and give every action an owner and a date.

### Key terms

- **Eradication**: removing the attacker's access and the cause.
- **Root cause**: the underlying reason the incident was possible.
- **Dwell time**: the time between the first malicious activity and its detection.
- **Blameless review**: a review that looks for system fixes, not someone to blame.

## Lesson 6: Investigating with activity and sign-in logs in Sentinel

Earlier lessons showed you how to spot a compromise and keep the evidence. Now you ask the logs what actually happened. Wingtip's investigators suspect that an employee account, alex@example.com, was used to create the rogue servers, and they need to prove it, find out how the attacker signed in and see what else was changed. Microsoft Sentinel keeps sign-in, directory and Azure control-plane logs in one workspace, so one query language answers "who signed in, from where, and what did they change?" By the end of this lesson you should be able to name the tables that matter, write the core queries and follow an attacker's trail by pivoting from one clue to the next.

### Where the logs live

**Microsoft Sentinel** is a SIEM built on a Log Analytics workspace. The first fact to check in any investigation is whether the log source was connected before the incident, because data that was never collected cannot be queried afterwards. Sentinel stores data in tables, and the language for asking questions is **KQL**, Kusto Query Language, which you have used in earlier modules. A query starts with a table name and passes the rows through a chain of steps separated by the pipe symbol.

Three tables answer most questions about cloud accounts. `SigninLogs` records interactive user sign-ins to Microsoft Entra ID: who, from which IP address, to which application, whether it worked and what the conditional access result was. `AuditLogs` records changes inside Entra ID, such as new users, role changes, application credentials and consent grants. `AzureActivity` is the subscription activity log, the control-plane record of who created, changed or deleted Azure resources.

There is a trap in this. Entra logs reach the workspace through diagnostic settings or the Entra ID connector, and not everything lands in `SigninLogs`. Non-interactive sign-ins and service principal sign-ins go to other tables, for example `AADNonInteractiveUserSignInLogs` and `AADServicePrincipalSignInLogs`. An attacker using a stolen token or an application identity will not show up in `SigninLogs` at all, so a query there finds nothing and tempts the investigator to say that nothing happened.

### Reading a sign-in record

In `SigninLogs`, the `ResultType` column is a code. Microsoft documents `0` as success and any other value as a failure, with a specific error code. That makes patterns easy to find. A run of failures from one IP address, against one account or many, followed by one success, is the classic shape of password guessing or password spraying, where an attacker tries a few common passwords against many accounts. The success is the moment the account was lost. The IP address, the application and the user agent in that row become your clues.

### Working in a timeline and pivoting

Do not read logs at random. Find the first suspicious event, put its time in your notes, and **pivot**. A pivot means using one clue to search for related activity: take the account and see what else it did, take the IP address and see which other accounts it touched, take the application and see who else used it. Work forwards from the first event to see what the attacker did next, and backwards to see how they arrived. Write all times in UTC.

Sentinel also groups related alerts and entities into **incidents**. The investigation graph and entity pages show what else an account or address touched, which is helpful for orientation. But the queries you wrote are what you can quote in a report, so keep them. A query you can run again is also a way to check later whether a suspicious pattern has returned, so save the useful ones as a Sentinel analytics rule or a hunting query, instead of leaving them in someone's notes.

### Treat the logs as evidence

Logs are evidence too. Record each query, the time range and the workspace in your notes, so that another person can repeat the search and get the same answer. A narrow time range is the most common cause of a wrong conclusion, so search wider than you think you need. Do not change the workspace or its retention settings during an incident, because that can remove the evidence you depend on. If the retention is about to run out, export the relevant tables to protected storage first, and note when you did it.

Keep in mind that a query returns what the logs hold, not the whole truth. If sign-ins from the attacker's address are missing, the attacker may have used a path that is logged elsewhere, or the log source may have a delay of several minutes before data appears. Cross-check a finding with a second table before you state it as fact, and say in the report which sources you used.

### In practice

- Find successful sign-ins for the suspect account in the last two days, with where they came from:

```kusto
SigninLogs
| where TimeGenerated > ago(2d)
| where UserPrincipalName =~ "alex@example.com"
| where ResultType == "0"
| project TimeGenerated, IPAddress, Location, AppDisplayName, ConditionalAccessStatus, UserAgent
| order by TimeGenerated asc
```

- Look for an IP address with many failures and then a success. The query counts both per address and account and keeps those with more than ten failures and at least one success:

```kusto
SigninLogs
| where TimeGenerated > ago(1d)
| summarize failures = countif(ResultType != "0"), successes = countif(ResultType == "0") by IPAddress, UserPrincipalName
| where failures > 10 and successes > 0
```

- See what the account did in Azure after the suspicious sign-in time:

```kusto
AzureActivity
| where TimeGenerated > datetime(2027-01-10T14:00:00Z)
| where Caller =~ "alex@example.com"
| project TimeGenerated, OperationNameValue, ResourceGroup, ActivityStatusValue, CallerIpAddress
| order by TimeGenerated asc
```

- Check Entra changes in the same window, such as new credentials on an app or role assignments:

```kusto
AuditLogs
| where TimeGenerated > datetime(2027-01-10T14:00:00Z)
| where OperationName has_any ("role", "credential", "consent")
| project TimeGenerated, OperationName, InitiatedBy, TargetResources
```

### Common mistakes

- Reading only `SigninLogs` and missing that the attacker used a service principal, a token or a non-interactive sign-in.
- Searching a short default time range and concluding "nothing happened".
- Trusting a country or city alone. VPNs and proxies make location a hint, not proof.
- Finding the first sign-in but not the persistence, such as a new app credential or a mailbox rule created afterwards.
- Changing the workspace or its retention during an incident, which can remove the evidence.

### Key ideas

- Sentinel is a SIEM on a Log Analytics workspace, and only connected sources can be queried.
- `SigninLogs` shows interactive sign-ins, `AuditLogs` shows Entra changes and `AzureActivity` shows resource changes. Non-interactive and service principal sign-ins sit in other tables.
- A `ResultType` of 0 is success. Many failures then one success from an address suggests guessing or spraying.
- Work in a UTC timeline, pivot on account, IP address and app, and record every query.

### Key terms

- **SIEM**: a security information and event management system that collects and analyzes logs from many sources.
- **KQL**: Kusto Query Language, used to query Sentinel and Log Analytics.
- **Pivot**: using one clue (an account, IP or app) to search for related activity.
- **Control plane**: the management layer where resources are created and changed, as opposed to the data inside them.

## Lesson 7: Revoking sessions and rotating a compromised service principal

Wingtip's responders reset Alex's password, and an hour later the rogue activity starts again. The attacker was never locked out. Resetting a password does not always end access: tokens that were already issued keep working, and application credentials do not care about a user's password at all. Containing an identity means ending existing sessions and replacing exposed secrets. By the end of this lesson you should be able to explain why tokens outlive passwords, revoke a user's sessions, rotate a leaked application secret without an unplanned outage, and apply the same ideas in AWS.

### Why a password reset is not enough

When you sign in, the application you use does not keep asking for your password. It receives **tokens**. An **access token** is a short-lived pass that the service checks on each request. A **refresh token** lasts longer and lets the application quietly obtain new access tokens without asking you to sign in again, which is why you stay signed in to your mail for weeks. An attacker who has stolen a refresh token can keep getting new access tokens after the owner changes the password, because the token was issued by an earlier sign-in and the reset does not undo it.

Microsoft documents the default access token lifetime as a random value between 60 and 90 minutes. So even after you cut off the refresh token, an access token that was already issued can still work until it expires. Services and clients that support **continuous access evaluation** can reject tokens in near real time after a critical event such as a revocation or account disablement, but not every service does, so plan for a gap of up to about an hour and a half. During that gap, watch the logs for the account and treat any activity as the attacker's, because by then you have already decided that the account is compromised.

### Revoking a user's sessions

For a user, the order of actions matters. First **revoke the sign-in sessions**. In Microsoft Entra this invalidates the user's refresh tokens and the session cookies in their browsers, forcing every application to ask for a sign-in again. Microsoft's documentation notes that there can be a delay of a few minutes before the revocation takes effect. Then reset the password, so the attacker cannot sign in again with it. Then review the user's MFA methods and remove any you do not recognise, because attackers often add their own method as a way back in. Remove suspicious registered devices, and finally check for new application consents and mailbox forwarding rules, which are common footholds.

### Service principals and their secrets

An application also has an identity. A **service principal** is an app's identity in a tenant, and it signs in with a client secret, a certificate or a federated credential, not a password. If Wingtip's build pipeline leaks its secret, the attacker can sign in as that application from anywhere, no user needed, and a password reset of any person changes nothing.

Replacing the secret has a trap: if you delete the old one first, the legitimate application breaks. So rotate in order. **Add a new credential**, update the workload that uses it, confirm that it works, and only then **delete the old one**. If the attacker is actively using the secret and the risk is high, accept a short outage and remove the old credential immediately. That is a decision for the incident lead, and it should be written in the timeline.

Rotation is not complete until you have reviewed what the principal could do and what changed on it. Look at its role assignments, the permissions granted to the app, and any credentials, owners or federated credentials added during the incident, since an attacker may have added their own to keep access after you rotate yours.

### Managed identities and the AWS equivalent

A **managed identity** has no secret that can leak, which is why it is the better design. But a compromised host can still ask for tokens from it, so the response is to contain the host and remove unneeded role assignments from the identity.

AWS has the same ideas under different names. An access key can be deactivated, replaced with a new one and then deleted. For roles, whose credentials are temporary, IAM lets you revoke all sessions issued before a chosen time, which invalidates credentials that were already handed out. That action also affects legitimate users of the role, who must authenticate again, so use it deliberately. It cannot be applied to service-linked roles.

### In practice

- Revoke all sign-in sessions for a user through Microsoft Graph with the Azure CLI:

```bash
az rest --method POST \
  --url "https://graph.microsoft.com/v1.0/users/alex@example.com/revokeSignInSessions"
```

- List an app's credentials, add a new secret without removing the old ones (`--append`), then delete the compromised one by its key ID:

```bash
az ad app credential list --id <app-id> --output table
az ad app credential reset --id <app-id> --append --display-name "rotated-2027-01" --years 1
az ad app credential delete --id <app-id> --key-id <old-key-id>
```

- Store the new secret in Key Vault or, better, move the workload to a managed identity or federated credential so there is no secret to rotate.
- Check what the principal can do in Azure:

```bash
az role assignment list --assignee <app-id> --all --output table
```

- AWS: deactivate a leaked access key, create a replacement, then delete the old one:

```bash
aws iam update-access-key --user-name build-bot --access-key-id <old-key-id> --status Inactive
aws iam create-access-key --user-name build-bot
aws iam delete-access-key --user-name build-bot --access-key-id <old-key-id>
```

### Common mistakes

- Resetting the password but not revoking sessions or checking added MFA methods.
- Deleting the leaked secret before the workload has a new one and taking production down without a plan.
- Rotating one secret while a second compromised credential, or a new owner added by the attacker, remains.
- Forgetting where the old secret was copied: pipelines, config files, a laptop, source control history.
- Not noting the revocation time in the timeline, so nobody can tell which tokens could still be alive.

### Key ideas

- Tokens outlive passwords. Revoke sessions first, then reset the password, and expect access tokens to last up to about 90 minutes where continuous access evaluation is not in use.
- Remove MFA methods, devices, app consents and mail rules the attacker may have added.
- Rotate a service principal secret by adding a new one, updating the workload and then deleting the old one, unless active abuse demands an immediate cut.
- Review the principal's roles and changes, and move to managed identities where possible. AWS keys and role sessions follow the same pattern.

### Key terms

- **Refresh token**: a long-lived token a client uses to get new access tokens without signing in again.
- **Revoke sessions**: invalidating a user's refresh tokens so they must sign in again.
- **Credential rotation**: replacing a secret or certificate with a new one and retiring the old.
- **Continuous access evaluation (CAE)**: a mechanism letting some services reject tokens soon after a critical event such as revocation.
