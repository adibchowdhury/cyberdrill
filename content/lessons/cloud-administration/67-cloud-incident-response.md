# Module 67: Cloud Security Incident Response

Prevention fails sometimes. A leaked key, an unpatched server or a phished administrator can lead to a compromise, and what you do in the first hour decides how much damage follows. This module covers how incident response works in the cloud, how to detect a compromise with Microsoft Defender for Cloud and Amazon GuardDuty, how to contain a virtual machine or an account, how to preserve evidence, and how to learn from the incident afterwards.

## Lesson 1: Incident response in the cloud

At 02:14 UTC an alert arrives for a company called Hartwell Logistics (an example company, used through this module): a production virtual machine named `vm-web-01` is making connections that look like cryptocurrency mining. Nobody has planned for this exact night, yet within the hour someone has to decide whether to switch the machine off, whether customer data is at risk and who needs to be woken up. That decision-making is **incident response**: the planned way an organization handles a **security incident**, which is an event that threatens the confidentiality, integrity or availability of its systems or data. After this lesson you will be able to describe the stages of a response, say what is different about doing it in the cloud, and explain what must be prepared before anything goes wrong.

### Why a plan beats improvising

Imagine the on-call administrator at Hartwell, awake and alarmed, with no plan. The quickest-looking action is to delete the VM. It feels decisive, but it also destroys the disk that shows how the attacker got in, so the same hole stays open and the attacker returns next week. Another administrator, trying to help, changes the firewall at the same moment, and now nobody knows which change stopped the mining. A third person tells a customer "we were hacked" before anyone has confirmed it.

Each mistake is understandable under stress. A response plan exists so that the decisions are made calmly in advance: who is in charge, what the first steps are, what must never be done in a hurry, and who is told what. You do not need a perfect plan. You need one that exists, that people know about, and that has been practised.

### The stages of a response

Most teams describe the work as a cycle with four stages. This is the lifecycle from the NIST incident handling guide, SP 800-61 Revision 2, and it is still the clearest way to teach the order of events. (NIST published Revision 3 in 2025, which replaces Revision 2 and fits incident response into its Cybersecurity Framework 2.0 functions of Detect, Respond and Recover. The activities are the same; the labels differ.)

1. **Preparation** happens before any incident: turning on logging, deciding who does what, writing runbooks and giving responders the access they will need.
2. **Detection and analysis** answers "is this real, how bad is it and what is affected?" An alert arrives, and someone decides whether it is a true problem.
3. **Containment, eradication and recovery** stops the damage, removes the attacker's foothold and puts services back safely. These three steps are separate: containing something (cutting it off) is not the same as removing the cause, and neither is the same as restoring service.
4. **Post-incident activity** is the review afterwards, where the team writes down what happened and what will change.

The stages feed each other. What you learn in the review improves the preparation for next time, which is why the lifecycle is drawn as a circle rather than a line.

### What changes in the cloud

Responding in the cloud is different from responding in your own server room in three ways. First, speed: with a few API calls you can isolate a machine, copy its disk and build a clean replacement, work that once meant walking to a rack. Second, centralized records: every action taken through the provider's management interface is logged, so a great deal of evidence already exists. Third, a limit: you depend on the provider for everything under your resources. You cannot walk into Microsoft's data center and pull a disk out of a server, and you can only investigate what was logged.

This follows the **shared responsibility model** from the first module of the path. The provider secures the platform: buildings, hardware and the virtualization layer. You respond inside your own accounts (called **subscriptions** in Azure and **accounts** in AWS), your virtual networks and the operating systems running in your VMs. If a Hartwell VM is mining cryptocurrency, that is Hartwell's incident to handle, though the provider's own security teams may contact you about abusive traffic.

### Preparing before anything happens

Preparation decides how the first hour goes. Four things matter most.

**Logging that was turned on and kept.** You cannot investigate what you did not record. In Azure that means the Activity log (what was done to resources), Microsoft Entra sign-in and audit logs (who signed in and what changed in the directory), and network and resource logs sent to a Log Analytics workspace. In AWS it means CloudTrail (the record of API calls), VPC Flow Logs (network connections) and GuardDuty findings. Default retention is short: Azure keeps Activity log events for 90 days, Microsoft Entra sign-in and audit logs for 7 days on the free tier and 30 days on paid tiers, and the CloudTrail event history covers 90 days of management events. Incidents are often noticed weeks after they start, so the logs need to be copied somewhere with longer retention in advance.

**Named roles.** Someone leads the incident and makes the decisions. Someone does the technical work. Someone talks to the business, and someone keeps the **timeline**, the written, time-ordered record of what was seen and done. In a small company one person may wear several hats, but write down who decides.

**Runbooks.** A **runbook** is a short, step-by-step procedure for a known situation, such as "suspected compromised VM" or "leaked access key". It holds the first five steps and the names of the people to call.

**Access that works in an emergency.** Responders need permission to isolate a VM, snapshot a disk and read logs, and they need it at 02:14 without asking someone who is asleep. Decide this in advance, and make sure the access is itself protected.

### Telling a first response from a panic

When the alert arrives, the first moves are the same for most cloud incidents, and they are what the first task of this module's project asks for. Open the incident and record the time in UTC. Decide who leads. Check what the affected resource is and what it can reach. Then **isolate** the machine instead of deleting it: cut its network access so the attack stops spreading, but keep the disk and memory for investigation. The next lessons cover each step in detail: detecting and sizing the problem (Lesson 2), containing it (Lesson 3), preserving evidence (Lesson 4) and learning from it (Lesson 5).

A **tabletop exercise** is the cheapest way to find gaps. The team sits around a table and talks through a scenario such as the Hartwell alert, step by step. Questions like "who can isolate a VM?" or "where is the on-call phone list?" often reveal that nobody knows, while nothing is yet on fire.

### In practice

- You are the on-call administrator and the alert has just fired. Before touching `vm-web-01`, start the timeline in a text file with the first line in UTC, so every later action can be placed after it:

```bash
date -u +"%Y-%m-%dT%H:%M:%SZ"
```

The `-u` option prints Coordinated Universal Time, so entries from different people and time zones line up. Write down who decided what and when.

- Check which evidence exists before you need it. This command lists the diagnostic settings that send a subscription's Activity log somewhere with longer retention; an empty list means the log is only kept for the default 90 days:

```bash
az monitor diagnostic-settings subscription list --output table
```

- Keep a one-page runbook per common incident. For "suspected compromised VM", the first five lines might be: record the time, tell the incident lead, isolate the VM without deleting it, snapshot its disks, and open the logs for the previous 24 hours.

### Common mistakes

- Having no logs, or logs that expire before the incident is noticed.
- Deleting the affected resource immediately, which destroys evidence and hides the cause.
- No clear lead, so several people make conflicting changes.
- Not keeping a timeline, then reconstructing events from memory.
- Telling nobody. Some incidents carry legal or contractual duties to report within set times, so involve management and the security or legal team early.

### Key ideas

- Incident response is a planned way to handle a security incident, made in calm conditions so the night-time decisions are easy.
- The classic lifecycle has four stages: preparation, detection and analysis, containment, eradication and recovery, and post-incident activity.
- The cloud makes isolation and rebuilding fast and centralizes logs, but you only control what is inside your own accounts, and you can investigate only what was logged.
- Preparation means logs turned on and kept long enough, named roles, runbooks and emergency access.
- Isolate before you delete, and keep a timeline in UTC from the first minute.

### Key terms

- **Incident response**: the organized handling of a security incident.
- **Security incident**: an event that threatens the confidentiality, integrity or availability of systems or data.
- **Runbook**: a written, step-by-step procedure for a known situation.
- **Timeline**: the ordered record of what happened and what was done.
- **Tabletop exercise**: a discussion-based rehearsal of an incident.

## Lesson 2: Detecting a compromise

You cannot respond to what you do not see, and the Hartwell alert at 02:14 UTC only exists because someone turned detection on months earlier. Detection in the cloud has three sources: the provider's threat detection services, your own log analysis and alerts, and reports from people. After this lesson you will know what Microsoft Defender for Cloud, Amazon GuardDuty and Microsoft Sentinel each do, how to recognize a compromised VM or account, and how to decide in a few minutes whether an alert is real and how urgent it is.

### What the detection services do

Detection services read large amounts of data about your environment and raise an alert when something matches a known attack pattern or looks unusual.

**Microsoft Defender for Cloud** has two jobs. It checks your configuration and gives **recommendations**, such as "this storage account allows public access". That is called security posture. Separately, once you turn on its paid **Defender plans** (for example Defender for Servers), it produces **security alerts** about threats to the resources the plan covers. A security alert in the portal names the resource, says what was seen, gives a severity and suggests next steps. Without a plan turned on for VMs, Defender for Cloud will not raise threat alerts about them, which is a common surprise.

**Amazon GuardDuty** is the AWS equivalent. Once it is enabled in an account, it analyzes CloudTrail management events, VPC Flow Logs and DNS logs, and produces **findings**. Each finding has a type that reads like a sentence. `UnauthorizedAccess:EC2/SSHBruteForce` means that someone is repeatedly guessing the SSH password of an EC2 instance, and `CryptoCurrency:EC2/BitcoinTool.B` means that an instance is talking to a known cryptocurrency-related address. Each also carries a severity number, where 7.0 and above counts as high.

**Microsoft Sentinel** is different in kind. It is a **SIEM**, a security information and event management system. Instead of looking at one service, it collects logs from many sources into one place, correlates them and raises **incidents** that group related alerts. AWS has a similar role for Security Hub, which gathers findings from several AWS services in one view.

### Signs of a compromised VM

Suppose the alert is not the only hint. An administrator who logs in to `vm-web-01` or looks at its metrics might see several things at once. The typical signs of a compromised machine are:

- sustained high CPU with no scheduled work (miners use all the processor they can get);
- outbound connections to unfamiliar addresses or to mining pools;
- new local users, scheduled tasks or startup entries nobody created;
- security tools or logging switched off;
- logins from unusual countries or at odd hours.

No single sign proves anything. A busy CPU could be a month-end report, and a new scheduled task could be something a colleague added and forgot to mention. Several signs together, especially ones that appeared at the same time, make a compromise likely. In the Hartwell case the CPU graph for `vm-web-01` jumps from 10 percent to 95 percent at 01:52 UTC and stays there, while the network graph shows a steady stream of outbound traffic to one unfamiliar address. Either alone would be a question for the application owner. Together, and combined with the Defender alert, they are a strong reason to treat the machine as compromised.

### Signs of a compromised account

Attackers often want the account, not the machine. Because an account works from anywhere, signs of a compromise show up in the identity logs:

- sign-ins from impossible locations, such as two countries within an hour;
- a new MFA method that the owner did not add;
- new access keys, role assignments or policies that nobody requested;
- resources created in regions your company never uses (attackers start miners there because nobody is looking).

Why does this matter for a VM incident? An attacker who gets into a machine will usually look there for cloud credentials too: access keys in a configuration file, or the token that the VM's managed identity can request from the platform. A compromised VM and a compromised account therefore often go together, and cutting off the machine while leaving the stolen key alive leaves the attacker free to return from somewhere else. Never assume that investigating the VM alone is enough. Check what the machine could reach, and look in the identity logs for that identity being used from addresses that are not yours.

### Triage: is this real and how urgent?

**Triage** means deciding what an alert means and what to do first. Work through four questions in order. What resource is affected? What does it hold or reach: customer data, other servers, a role with wide permissions? Is the alert a **true positive** (something real happened) or a **false positive** (the detector was wrong)? And is it still happening?

For Hartwell, the alert says `vm-web-01` is running a process that looks like a cryptocurrency miner. The VM serves the company's web application and has a managed identity, so the next question is what that identity can reach. Then you check whether the miner is still running by looking at CPU and outbound connections. If it is, the alert is a true positive and still active, and the right priority is high.

False positives are normal and should not make you stop reading alerts. Over time, tune the noisy ones, and record why you closed each one, so someone else reading the history can tell a dismissed alert from an ignored one. If, during triage, you see signs that someone is inside the machine, do not log in and look around: that changes files and may run the attacker's own tools. Prefer to inspect through logs and the provider's tools, and take a snapshot of the disk before anything else changes (Lesson 4 explains how). Triage also begins the search for the **entry point**, the way the attacker got in, because the answer decides what else must be closed.

### In practice

- List recent Azure Activity log events for the resource group to look for changes nobody made. The `--offset 2d` option means "the last two days", and `--query` picks only the fields you need:

```bash
az monitor activity-log list --resource-group rg-prod --offset 2d \
  --query "[].{time:eventTimestamp, who:caller, op:operationName.value}" -o table
```

The output has one line per operation: when it happened, who did it and what it was. Look for callers you do not recognize or operations at hours when nobody was working.

- Query failed sign-ins in a Log Analytics workspace with Kusto Query Language (KQL). In `SigninLogs`, a `ResultType` of `0` means success, so `!= 0` selects failures. The query counts failures per user and address, most active first:

```kusto
SigninLogs
| where TimeGenerated > ago(24h) and ResultType != 0
| summarize failures = count() by UserPrincipalName, IPAddress
| order by failures desc
```

- List serious GuardDuty findings in AWS. First find the detector, which is the GuardDuty switch for the account and region, then ask for findings with severity 7 or higher:

```bash
aws guardduty list-detectors
aws guardduty list-findings --detector-id <detector-id> \
  --finding-criteria '{"Criterion":{"severity":{"Gte":7}}}'
```

- Send alerts somewhere people watch, such as email, a chat channel or a ticket queue, and define who is on call.

### Common mistakes

- Turning on detection services but never reading the alerts.
- Treating every alert as an emergency until people stop caring.
- Looking only at the alerted VM and not at the account and keys that touched it.
- Forgetting other regions. Attackers often start resources in regions you do not use.
- Closing an alert without recording the reason.

### Key ideas

- Defender for Cloud gives posture recommendations and, with its paid plans on, threat alerts. GuardDuty analyzes CloudTrail, VPC Flow Logs and DNS logs. Sentinel is a SIEM that correlates logs from many sources.
- A compromised VM shows up as unusual CPU, unfamiliar outbound connections, new users or tasks, and disabled security tools. A compromised account shows up as strange sign-ins, new MFA methods, new keys or roles, and resources in unused regions.
- Triage asks what is affected, what it can reach, whether the alert is real and whether it is still happening.
- Inspect through logs and snapshots rather than by logging in to the compromised machine.

### Key terms

- **Triage**: deciding the meaning and urgency of an alert.
- **SIEM**: a system that collects and correlates security logs.
- **Finding / alert**: a detection raised by a security service.
- **True positive / false positive**: an alert that is real, or one that is not.
- **Entry point**: the way an attacker first got in.

## Lesson 3: Containing a VM or account

By 02:25 UTC the Hartwell team has confirmed that `vm-web-01` is a true positive and the miner is still running. The next question is how to stop it without losing the evidence of how it got there. **Containment** limits the damage while you work out what happened: it stops the attacker's access and spread but does not yet remove the cause. After this lesson you will be able to isolate a VM, shut down an account's access completely, and avoid the common actions that make an incident worse.

### Containment is a balance

There are two opposing pressures. Acting fast stops the damage, such as stolen data leaving or more machines being infected. But some quick actions destroy evidence. Shutting a VM down erases its memory, which holds running processes, open network connections and sometimes encryption keys. Deleting it destroys the disk. Rebooting changes timestamps. So the rule is to prefer **isolation** over deletion and **restricting** over shutting down, unless the harm is severe and growing. If customer data is leaving right now, stopping that outranks keeping a perfect record.

Before you contain, spend a moment on one question: do you know enough about the entry point to avoid tipping off the attacker or missing a second foothold? In practice, a short look at the Activity log and sign-in logs (the next lessons show how) usually tells you which account or key to cut off alongside the machine.

### Isolating a VM

To isolate a VM, you remove its ability to talk to anything except the people investigating it. In Azure, the usual method is a **network security group (NSG)**, a set of allow and deny rules for network traffic. Rules have a priority number between 100 and 4096, and lower numbers are checked first; as soon as a rule matches, the checking stops. Azure's built-in default rules sit at priorities 65000 and above, so a deny rule at priority 100 overrides the defaults, including the default that allows traffic inside the virtual network.

The isolation plan is therefore: create an NSG that denies all inbound and all outbound traffic, then put it on the VM's network interface. If your responders need to reach the machine, add one allow rule from their address with a smaller priority number than the denies, so it is checked first. An NSG can also be attached to a subnet. Traffic must pass both the subnet's NSG and the network interface's NSG, so check both.

Two cautions are important. First, NSGs are stateful, and Azure's documentation notes that removing a rule that allowed a connection does not interrupt connections that already exist. Existing flows end only when the connection stops and traffic is quiet for a few minutes. Do not assume a new rule has cut a live session; check the VM's outbound connections afterwards to be sure. Second, also remove or detach any public IP address, since that is how the machine is reachable from the internet.

In AWS the equivalent is a **security group**. You create a quarantine security group with no inbound and no outbound rules and replace the instance's security groups with it. Security groups are also stateful, so connections already being tracked may continue for a while after the change.

If you need the contents of memory, capture them before shutting down. This takes specialist tools and practice, and many teams ask for help or rely on isolation alone. Shutting the VM down stops the attack for certain but loses memory contents, so it is a deliberate choice, not a reflex.

### Containing an account or key

If an identity was involved, cutting it off is as important as isolating the machine. For a compromised user, you disable the account, **revoke their sessions** so tokens already issued stop working, reset the password and credentials, remove any MFA methods the attacker added, and then review what the identity did and created. Lesson 7 explains revoking sessions in depth, because a password reset alone does not end an attacker's access.

For an access key in AWS, prefer deactivating over deleting. A deactivated key can still be traced in the logs by its ID, and you can reactivate it if you made a mistake. Deletion removes the label you will want to search for.

Then think about what the machine or identity could read. Anything it could reach must be treated as exposed: Key Vault secrets, database passwords, application keys. Rotate them. Hartwell's `vm-web-01` has a managed identity, so isolating the VM is not enough if that identity has wide permissions, because a stolen token can be used from outside the network. Remove unneeded role assignments from it too.

### Hunting for persistence

Attackers who get in usually leave a way back. This is **persistence**: a new local user, a new access key, a role assignment, a scheduled task, a startup entry, an extra VM or an automation that recreates their tools. If you remove the obvious miner but miss the scheduled task that downloads it again, the problem returns within hours. After containing, look at what changed on and around the machine since the first malicious activity, and write down each finding.

Finally, record every containment action in the timeline with its UTC time. Later, when someone asks "why did the CPU drop at 02:41?", the answer should be written down.

### In practice

- Quarantine an Azure VM. The first command creates an empty NSG. The next two add deny-all rules at priority 100, one per direction. The last one attaches the NSG to the VM's network interface (the `--network-security-group` option sets which NSG the interface uses):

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

- To let your own investigators in, add an allow rule with a lower priority number than the denies, for example priority 90 from your management address only.

- Deactivate a leaked AWS access key without deleting it. `update-access-key` flips the key's status, and `Inactive` stops it working while keeping its ID:

```bash
aws iam update-access-key --user-name build-bot \
  --access-key-id <access-key-id> --status Inactive
```

- Disable a Microsoft Entra user and revoke their sessions. The first command sets `--account-enabled false`; the second calls the Microsoft Graph `revokeSignInSessions` action, which invalidates the user's refresh tokens:

```bash
az ad user update --id <user-object-id> --account-enabled false
az rest --method POST --url "https://graph.microsoft.com/v1.0/users/<user-object-id>/revokeSignInSessions"
```

- Confirm containment worked. Check that no new outbound connections appear in the flow logs and that the credential no longer authenticates, instead of trusting that the command succeeded.

### Common mistakes

- Deleting the VM or the account first and asking questions later.
- Resetting only the password and leaving access keys, tokens and sessions alive.
- Isolating the VM but leaving its managed identity with broad permissions, so the attacker can still act from outside.
- Assuming a new network rule has already cut existing connections.
- Not checking for persistence.
- Making changes without telling the incident lead, which confuses the timeline.

### Key ideas

- Containment balances speed against evidence: prefer isolating over deleting and restricting over shutting down, unless the harm is severe.
- Isolate a VM with a deny-all network rule at a low priority number, remove its public IP and let responders in through one allow rule. Verify that the traffic really stopped.
- Contain identities by disabling the account, revoking sessions, deactivating keys, and removing added MFA methods.
- Rotate every secret the machine or identity could read.
- Hunt for persistence, and log each action with its time.

### Key terms

- **Containment**: limiting the spread and damage of an incident.
- **Quarantine**: isolating a resource so it cannot talk to anything except responders.
- **Network security group (NSG)**: an Azure set of allow and deny rules for network traffic.
- **Persistence**: a method an attacker uses to keep access, such as a new user or scheduled task.
- **Session revocation**: invalidating existing sign-in tokens.

## Lesson 4: Preserving evidence

Once `vm-web-01` is isolated, the Hartwell team has a quiet moment and one important job: making sure that what happened can be proved later. **Evidence** is the data that shows what happened. Without it you cannot say how the attacker got in, what they touched or whether they are really gone, and you may be unable to meet legal, insurance or customer reporting needs. After this lesson you will know what to collect, in what order, how to store it so it can be trusted, and how to analyze it without damaging it.

### What counts as evidence, and the order to collect it

Evidence differs in how long it lasts. **Volatile data** disappears quickly: the contents of memory, running processes and open network connections vanish when the VM shuts down. Disks last longer but change whenever the system runs. Logs last as long as their retention setting allows and then are deleted automatically. Collect in that order, from most fragile to least.

In the cloud the most useful tool is the **snapshot**, a point-in-time copy of a disk. In Azure you take a snapshot of the managed OS disk and of any data disks. In AWS you create an EBS (Elastic Block Store) snapshot of the volume. Both are created without logging in to the VM, which matters because logging in changes things. Take the snapshot before you change anything on the disk, including cleaning up the miner.

For volatile data, decide deliberately. Capturing memory is the right choice when you suspect malware that lives only in memory or you need running keys, but it needs tools and practice. Many teams rely on isolation and snapshots and call in specialists for the rest. Whatever you decide, write it in the timeline.

### Preserving logs

The disk shows what the machine looked like, but the logs show who did what over time, often including actions off the machine. Export the relevant window from the Azure Activity log, Microsoft Entra sign-in and audit logs, network flow logs, CloudTrail and VPC Flow Logs. Remember the retention numbers from Lesson 1: Entra sign-in and audit logs may be kept for only 7 or 30 days. If the first sign of trouble was found late, the early part of the story may be about to expire, so extending retention or exporting immediately is one of the first jobs.

Do not forget evidence outside the VM: storage access logs, Key Vault logs, DNS logs and the audit trail of identity changes. If the attacker used a stolen key, the record of that key being used is in the account logs, not on the machine.

### Making evidence trustworthy

Evidence is only useful if you can show it has not been altered, or that it has not been seen by the wrong people. Three practices achieve this.

First, **store evidence away from the incident**. Copy snapshots and exported logs to a separate, locked-down subscription or account that the compromised identity cannot reach. If the attacker can still delete your evidence, it is not safe. Use **immutable storage**, which can be written once and then cannot be changed or deleted for a set period.

Second, record a **hash** of every file. A hash is a fixed-length fingerprint calculated from the file's contents, for example with the SHA-256 algorithm. If even one byte of the file changes, the hash changes completely, so a matching hash shows the file is unchanged since you recorded it.

Third, keep a **chain of custody**: a record of who collected each item, when, from where, how it was stored and who has handled it since. If the matter might become a legal case, tell the legal team before you start collecting, because they may want a specific method.

### Analyzing safely

Never investigate by logging in to the compromised machine and looking around. Doing so changes file timestamps, may overwrite deleted data and can run attacker tools or traps. Instead, work on **copies**. Create a new disk from the snapshot and attach it to a clean, isolated **analysis VM** that was built for the purpose, then examine the files from there. Keep the analysis VM in a network with no route to production. The original evidence stays untouched in storage, and if you make a mistake you can create another copy.

For Hartwell, that means the team snapshots the `vm-web-01` OS disk into a separate resource group called `rg-forensics`, tags it with the ticket number INC-3057, exports the last seven days of Activity log and sign-in logs into immutable storage, and records hashes of each export. Only then do they plan to rebuild the VM. The next lesson explains why they rebuild instead of cleaning it.

### In practice

- Snapshot an Azure VM's OS disk. `--source` is the full resource ID of the disk, and `--tags` labels the snapshot with the incident so it can be found later:

```bash
az snapshot create --resource-group rg-forensics --name snap-vm-web-01-os \
  --source <os-disk-resource-id> --tags incident=INC-3057
```

- Snapshot an AWS volume. The `--tag-specifications` option attaches the incident tag at creation:

```bash
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "INC-3057 evidence" \
  --tag-specifications 'ResourceType=snapshot,Tags=[{Key=incident,Value=INC-3057}]'
```

- Record a hash of an exported log file, then check it later. `sha256sum` prints the fingerprint and the file name, and `-c` re-checks it, printing `OK` when it matches:

```bash
sha256sum cloudtrail-export.json > cloudtrail-export.json.sha256
sha256sum -c cloudtrail-export.json.sha256
```

- Write a case note with resource IDs, snapshot IDs, times in UTC, who did what, and where the copies are stored.

### Common mistakes

- Rebooting or rebuilding the VM before taking snapshots.
- Letting logs expire. Check retention on day one.
- Storing evidence where the compromised identity can still reach it.
- Poor records, so nobody can say where a file came from.
- Analyzing on the original system.

### Key ideas

- Collect from the most fragile evidence to the least: memory, then disks, then logs.
- Snapshot disks before anything changes, and export logs before they expire.
- Store copies in a separate, locked-down place, ideally immutable, and record a hash of each file.
- Keep a chain of custody, and tell the legal team early if the matter may go further.
- Analyze copies on a clean, isolated VM, never the original machine.

### Key terms

- **Snapshot**: a point-in-time copy of a disk.
- **Volatile data**: data that disappears on shutdown, such as memory.
- **Hash**: a fingerprint of a file that changes if the file changes.
- **Chain of custody**: the record of who handled evidence and when.
- **Immutable storage**: storage that cannot be changed or deleted for a set period.

## Lesson 5: Post-incident review

Three days after the alert, `vm-web-01` is no longer mining, the evidence is stored, and everyone wants to go back to normal work. This is exactly the moment the most valuable part of incident response is most likely to be skipped. A **post-incident review** (also called a post-mortem or lessons-learned meeting) records what happened and what will change, so the same incident does not happen again. This lesson also covers the two steps before it, eradication and recovery, because the review depends on them. After it you will be able to remove an attacker's foothold, restore service safely, find the root cause and write an incident report that leads to real changes.

### Eradication and recovery

Containment stopped the damage, but the cause is still there. **Eradication** removes it: delete the attacker's resources, close the entry point, patch the flaw and remove every persistence mechanism found earlier. **Recovery** restores service safely.

The best way to recover is usually to rebuild, not repair. A compromised machine cannot be trusted. You can delete the miner you found, but you cannot be sure you found everything else the attacker did to it. So Hartwell creates a new VM from a known-good image or from its infrastructure-as-code template, which is a text description of the environment that a tool can build repeatedly, and then restores the application's data from a clean backup. The old VM stays isolated until the review is finished, then it is deleted.

After recovery, watch closely for signs that the attacker returns: the same alerts, the same unusual sign-ins, connections to the same addresses. Recovery is not finished the moment the service is up.

### Finding the root cause

The **root cause** is the underlying reason the incident was possible. Finding it takes two questions. First, how did the attacker get in? Common answers are an exposed management port such as SSH or RDP open to the internet, a leaked access key, unpatched software, a weak password or a phishing email. Second, why was that possible? Perhaps there was a missing control, an alert that fired and was ignored, or a gap in the process.

At Hartwell the logs show that `vm-web-01` had SSH (port 22) open to the whole internet, and that a single address made thousands of failed attempts before one succeeded. The immediate cause is a weak password. The root cause is that nobody had a rule requiring management ports to be closed to the internet, and nobody read the brute-force alerts. Fixing only the password treats the symptom. Fixing the rule and the alert process prevents the next one.

Use the logs to build the **timeline**: first malicious activity, detection, containment, recovery. The gap between first activity and detection is the **dwell time**, and it is the most honest measure of how well your monitoring worked. If the attacker was active for nine days and you found them on the tenth, the finding is about detection, not just about the miner.

### Holding a blameless review

A good review is **blameless**. The aim is to learn what in the systems and processes allowed a person to make a mistake, not to punish the person. This is practical, not soft: people who fear blame hide mistakes and delay reporting them, which makes the next incident much worse. Ask "what let this happen?" instead of "who did this?"

Hold the review within a few days, while memory is fresh, and invite everyone involved. Walk through the timeline, then discuss what went well (the alert fired, the isolation worked), what did not (nobody knew who could snapshot the disk) and what to change.

### Writing the incident report

The result is an **incident report** that someone who was not there can read. It contains a summary, the impact (which data or systems were affected, and for how long), the timeline in UTC, the root cause, what went well, what did not, and a list of **actions**. Each action must have an owner and a due date, or nothing will change. Typical actions are enforcing MFA, closing public management ports, rotating and storing secrets in a vault, turning on missing logs, adding alerts, tightening roles, patching faster and updating the runbook. Track them until they are done.

The last question is whether anyone outside must be told. Customers, regulators and partners may have rights to be notified, sometimes within fixed periods set by law or contract. Decide this with the legal and management teams, not on your own, and record the decision in the report.

### In practice

- Rebuild the VM from a clean image instead of repairing the compromised one. This command creates a new VM named `vm-web-02` from the Ubuntu 22.04 image, using an SSH key for the administrator instead of a password. Compare its configuration with the original's, and apply the fix (no public SSH) before it takes traffic:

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

- Share the result with everyone involved, update the runbook with what you learned, and run a short exercise to test the changed steps.

### Common mistakes

- Restoring service and never doing the review.
- Cleaning a compromised machine and putting it back, instead of rebuilding.
- Blaming an individual, so people hide the next problem.
- Writing actions with no owner or date, so nothing changes.
- Fixing the symptom (delete the miner) but not the entry point.

### Key ideas

- Eradication removes the cause and every persistence mechanism. Recovery restores service, usually by rebuilding from a known-good image or template, then watching for the attacker's return.
- The root cause answers both how the attacker got in and why that was possible.
- Dwell time, the gap between first malicious activity and detection, measures your monitoring.
- A blameless review fixes systems and processes, not people.
- The report ends in actions with owners and due dates, and a decision about who must be notified.

### Key terms

- **Eradication**: removing the attacker's access and the cause.
- **Recovery**: restoring service safely after eradication.
- **Root cause**: the underlying reason the incident was possible.
- **Dwell time**: the time between the first malicious activity and its detection.
- **Blameless review**: a review that looks for system fixes, not someone to blame.

## Lesson 6: Investigating with activity and sign-in logs in Sentinel

Earlier lessons showed you how to spot a compromise and keep the evidence. Now you ask the logs what actually happened. At Hartwell, the team needs answers to three questions about INC-3057: who signed in, from where, and what did they change afterwards? Microsoft Sentinel keeps sign-in, directory and Azure control-plane logs in one workspace, so one query language answers all three. After this lesson you will know which tables to read, how to write the basic queries and how to turn what you find into a timeline.

### Where the logs live and how to query them

Sentinel is built on a **Log Analytics workspace**, a store where logs from many sources are kept and searched. It is only useful if the data was connected before the incident: Entra logs arrive through the Microsoft Entra ID connector or through diagnostic settings, and Azure subscription logs through the Azure Activity connector. So the first check in any investigation is whether the log source was on, and for how long data is retained. If a table is empty for the time you need, you may have to fall back on the shorter retention built into the source itself.

You search the workspace with **KQL**, Kusto Query Language. A KQL query starts with a table name and passes the rows through a series of steps separated by the pipe character `|`. Each step filters, shapes or summarizes the rows from the one before. `where` keeps matching rows, `project` chooses columns, `summarize` counts or groups, and `order by` sorts. Reading a query from top to bottom is reading what happens to the data.

### The three tables that answer most questions

Three tables answer most questions about a cloud account.

`SigninLogs` records interactive user sign-ins to Microsoft Entra ID: who, from which IP address, which application, whether it succeeded and what Conditional Access decided. Its `ResultType` column holds an error code as text, and `"0"` means the sign-in succeeded. Any other value is a failure with a specific reason.

`AuditLogs` records changes inside Entra ID itself: new users, role changes, app credentials, consent grants.

`AzureActivity` is the subscription's Activity log, the **control plane** record of who created, changed or deleted Azure resources. The control plane is the management layer where resources are configured, as opposed to the data stored inside them.

Be aware of what is not in `SigninLogs`. Sign-ins by applications and background sign-ins are written to other tables, for example `AADNonInteractiveUserSignInLogs` and `AADServicePrincipalSignInLogs`. Attackers who steal a token or a secret may never appear in the interactive table, so checking only one is a common way to conclude "nothing happened".

### Reading the sign-in pattern

Some patterns are worth recognizing. A run of failed sign-ins for one account from one address, followed by a success, looks like password guessing. The same address failing across many different accounts, a few attempts each, is **password spraying**: the attacker tries a few common passwords against many accounts to avoid lockouts. A success from a country the user never visits, soon after a failure from the same address, deserves attention.

Treat location as a hint, not proof. VPNs, proxies and mobile networks make a city or even a country unreliable, so confirm with other details such as the application used and the user agent string, which names the browser or tool.

### Working in a timeline

An investigation is easier with a method. Find the first suspicious event. Then **pivot**: take one clue, such as the account, the IP address or the application, and search for everything else connected to it. Each answer gives a new clue to pivot on. Write each finding with its time in UTC as you go, because the timeline you build here becomes the one in the incident report.

For Hartwell's case, suppose the alert pointed to an administrator account. You find a successful sign-in at 01:37 UTC from an address in a country the administrator has never worked from. You then ask what that account did in Azure afterwards (`AzureActivity`), and what changed in the directory (`AuditLogs`), such as a new role assignment or credential added to an application. Each answer extends the timeline.

Sentinel also groups related alerts and entities into **incidents**, and its investigation graph shows what an account or IP touched. That is a good way to explore, but the queries are what you can quote in the report: record each query, the time range and the workspace, so another person can repeat it and reach the same result. Treat the logs as evidence: do not change the workspace or its retention during the incident.

### In practice

- Find successful sign-ins for a suspect account in the last two days. `=~` is a case-insensitive match, and `ResultType == "0"` keeps only successes. The `project` step selects the columns that matter and the last step sorts oldest first, so the output reads as a timeline:

```kusto
SigninLogs
| where TimeGenerated > ago(2d)
| where UserPrincipalName =~ "alex@example.com"
| where ResultType == "0"
| project TimeGenerated, IPAddress, Location, AppDisplayName, ConditionalAccessStatus, UserAgent
| order by TimeGenerated asc
```

- Look for an address with many failures and then a success. `countif` counts only rows matching a condition, so the query gives both counts per address and account, and the last line keeps only those with more than ten failures and at least one success:

```kusto
SigninLogs
| where TimeGenerated > ago(1d)
| summarize failures = countif(ResultType != "0"), successes = countif(ResultType == "0") by IPAddress, UserPrincipalName
| where failures > 10 and successes > 0
```

- See what the account did in Azure after the suspicious sign-in. The `datetime(...)` value is a fixed UTC time:

```kusto
AzureActivity
| where TimeGenerated > datetime(2027-01-10T14:00:00Z)
| where Caller =~ "alex@example.com"
| project TimeGenerated, OperationNameValue, ResourceGroup, ActivityStatusValue, CallerIpAddress
| order by TimeGenerated asc
```

- Check Entra changes in the same window, such as new credentials on an app or role assignments. `has_any` matches any of the listed words:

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

- Sentinel runs on a Log Analytics workspace, and you only find what was connected before the incident.
- `SigninLogs` shows who signed in (with `ResultType` `"0"` meaning success), `AuditLogs` shows directory changes and `AzureActivity` shows what was done to Azure resources.
- Non-interactive and service principal sign-ins live in other tables and must be checked too.
- Find the first suspicious event, pivot on the account, address and application, and write every finding with its UTC time.
- Record each query, time range and workspace so the work can be repeated.

### Key terms

- **SIEM**: a security information and event management system that collects and analyzes logs from many sources.
- **KQL**: Kusto Query Language, used to query Sentinel and Log Analytics.
- **Pivot**: using one clue (an account, IP or app) to search for related activity.
- **Control plane**: the management layer where resources are created and changed, as opposed to the data inside them.
- **Password spraying**: trying a few common passwords against many accounts to avoid lockouts.

## Lesson 7: Revoking sessions and rotating a compromised service principal

The Hartwell investigation finds two stolen things: an administrator's account and the secret of a deployment application. The team resets the administrator's password and thinks the account is safe, but an hour later the attacker is still reading mail. Resetting a password does not always end access, because tokens already issued keep working, and application credentials do not use a user's password at all. Containing an identity means ending existing sessions and replacing exposed secrets. After this lesson you will understand why, and be able to revoke a user's sessions and rotate a service principal's credential without causing an outage.

### Why a password reset is not enough

When you sign in, you do not send your password to every app you open. The sign-in service gives the app **tokens**. An **access token** is a short-lived proof that you may use a service; by default Microsoft access tokens last about one hour. A **refresh token** is a longer-lived token that the app uses to quietly get new access tokens without asking you to sign in again. This is convenient, and it is what an attacker steals. An attacker holding your refresh token can keep getting new access tokens after you change your password, because the refresh token was already issued.

So there are two separate things to end: the refresh tokens, and the access tokens that already exist.

### Revoking a user's sessions

**Revoking sign-in sessions** invalidates the user's refresh tokens and their browser session cookies, which forces every app to make the user sign in again. Microsoft Graph, the API behind Microsoft Entra, provides this as the `revokeSignInSessions` action. Its documentation notes that there can be a delay of a few minutes before the change takes effect, and that access tokens already issued can stay valid until they expire, which is typically around an hour. Some services support **continuous access evaluation (CAE)**, which lets them reject a token soon after a critical event such as revocation or a password change, instead of waiting for the token to expire. Do not rely on CAE being present for every app; assume up to an hour and note the revocation time in the timeline, so nobody wonders which tokens could still be alive.

The full sequence for a compromised user is: disable or restrict the account if needed, revoke the sessions, reset the password, review and re-register their MFA methods (the attacker may have added their own), remove suspicious devices, then check for new application consents and mailbox forwarding rules that would let the attacker keep reading mail without signing in at all.

### Service principals and their secrets

Applications also have identities. A **service principal** is an application's identity in your Entra tenant, and it signs in with a **client secret** (a long random string, like a password), a **certificate**, or a **federated credential**, not a user password. So resetting a human's password does nothing about a leaked client secret. If the deployment application's secret has leaked, anyone holding it can act as that application, with whatever roles it was given.

The fix is **credential rotation**: replacing the secret with a new one and retiring the old. The order matters, because applications that use the secret will fail when it disappears:

1. Create a new credential and keep the old one for now.
2. Update the workload that uses it, such as a pipeline or a web app, and confirm it works.
3. Delete the old credential.

If the attacker is actively using the old secret, accept a short outage: delete it at once, then fix the workload. Also look at what the principal could do. List its role assignments and the permissions granted to the app, and look for credentials, owners or federated credentials added during the incident, since an attacker who can add a second secret keeps access after you delete the first.

A **managed identity** is a service principal whose credentials Azure manages for you, so it has no secret that could be copied from a file. That makes it the better design, but it is not immune: anyone who controls the VM can still request tokens from it. When a host is compromised, contain the host and trim the identity's role assignments.

AWS follows the same ideas. A user's access key can be deactivated, replaced and then deleted. For an IAM role, the console offers a "Revoke active sessions" action, which attaches an inline policy named `AWSRevokeOlderSessions` that denies all actions to anyone who assumed the role before that moment. People who assume the role afterwards are unaffected, so you must also fix whatever let the attacker assume it.

### Finding every copy of a secret

A secret is rarely in one place. Before you declare rotation complete, ask where the old value was copied: pipeline variables, configuration files, a developer's laptop, a wiki page and source control history. Rotating the secret makes the old value useless, but a leaked secret in a repository's history should also be treated as public until it is rotated. Where possible, remove the secret from the design entirely by moving the workload to a managed identity or a federated credential.

### In practice

- Revoke all sign-in sessions for a user through Microsoft Graph with the Azure CLI. `az rest` sends an authenticated request to any Azure or Graph API; the call needs permission such as `User.RevokeSessions.All` and answers with a small response containing `true` when it succeeds:

```bash
az rest --method POST \
  --url "https://graph.microsoft.com/v1.0/users/alex@example.com/revokeSignInSessions"
```

- Rotate an application secret. `list` shows existing credentials without their values, `reset --append` adds a new secret without removing the old ones (without `--append`, the command replaces all of them), and `delete` removes the compromised one by its key ID once the workload uses the new one:

```bash
az ad app credential list --id <app-id> --output table
az ad app credential reset --id <app-id> --append --display-name "rotated-2027-01" --years 1
az ad app credential delete --id <app-id> --key-id <old-key-id>
```

The `reset` command prints the new secret once. Store it in Key Vault at once, never in a chat or a ticket.

- Check what the principal can do in Azure, including at subscription scope, with `--all`:

```bash
az role assignment list --assignee <app-id> --all --output table
```

- AWS: deactivate a leaked access key, create a replacement, then delete the old one after the workload has switched over:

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

- Sign-in produces tokens, and a refresh token can outlive a password change, so revoke sessions as well as resetting the password.
- Access tokens already issued can work for about an hour unless the service supports continuous access evaluation.
- A service principal signs in with a secret, certificate or federated credential, so rotate it separately from any user's password.
- Rotate in order: new credential, update the workload, remove the old one, unless the attacker is active and a short outage is acceptable.
- Check what the principal can do and what was added during the incident, and find every copy of the old secret.

### Key terms

- **Access token**: a short-lived proof that a client may use a service.
- **Refresh token**: a long-lived token a client uses to get new access tokens without signing in again.
- **Revoke sessions**: invalidating a user's refresh tokens so they must sign in again.
- **Service principal**: an application's identity in a tenant.
- **Credential rotation**: replacing a secret or certificate with a new one and retiring the old.
- **Continuous access evaluation (CAE)**: a mechanism letting some services reject tokens soon after a critical event such as revocation.
