# Module 68: Cloud Incident Response and Forensics

The incident response steps you already know (module 66) still apply in the cloud, but the evidence and the tools change. There is often no disk to pull and no network cable to unplug: the "scene" is a set of API calls, identities and virtual machines that can disappear in seconds. This module covers where the evidence lives, how to investigate a stolen access key, how to contain an incident without destroying evidence, how to collect and protect that evidence, and what to prepare before anything happens. Everything here is for accounts and tenants you are authorised to investigate.

## Lesson 1: Cloud log sources: CloudTrail, Azure Activity, Entra and GCP audit logs

When a laptop is compromised, you can pull its disk and read what happened. A cloud account has no disk to pull. What it has instead is a record, kept by the provider, of every request made to manage it. This lesson explains what each of the three big providers records, what it leaves out, and how long you can look back. By the end you should be able to say, for any cloud account, which log would show a given attacker action and whether that log was switched on.

The example running through this module is an invented company, Larkspur Analytics. It has an AWS account (ID 111122223333), an Azure subscription, and a Microsoft Entra ID tenant for staff sign-in. A build automation user named `build-bot` in the AWS account is about to have a bad week.

### Why almost everything is an API call

Every action in a cloud account, whether you click in the web console, run a command-line tool or use a script, ends up as a request to the provider's **API**, the programming interface that does the real work. Launching a server, adding a user and reading a stored file are all API requests. Because the provider receives every request, it can write down who made it, when, from which network address, and whether it worked. Those records are the closest thing the cloud has to a security camera, and they are often the only evidence of what an attacker did.

Cloud logs fall into two groups, and mixing them up is a common source of surprise. The **control plane** is the management side: creating a user, changing a firewall rule, starting a virtual machine. The **data plane** is the use of what you created: reading a file from storage, querying a database. Control-plane activity is usually logged by default. Data-plane activity is usually not, because it is far more voluminous and costs money to keep.

### AWS: CloudTrail

**AWS CloudTrail** records API calls in an AWS account. Each record, called an event, names the identity that made the call, the action (`eventName`), the time, the `sourceIPAddress`, the `userAgent` (the software that made the request, such as the command-line tool or a browser), the region and whether the call succeeded. **Management events**, the control-plane calls such as creating a user or changing a policy, are recorded by default. **Data events**, such as reading an S3 object or running a Lambda function, are recorded only if you switch them on.

CloudTrail gives you two ways to read events. The **Event history** is always there, costs nothing, and shows the last 90 days of management events, but only for one region at a time, it supports only one filter at a time, and it never shows data events. To keep records longer, to cover a whole organisation of accounts, or to capture data events, you create a **trail**, a configuration that delivers events as files to a storage bucket you choose. If Larkspur never created a trail, then an attack that began 120 days ago has left no CloudTrail record that anyone can read today.

### Azure: the Activity log, resource logs and Entra logs

Azure keeps its records in several places. The **Activity log** records control-plane operations on a subscription, such as creating a virtual machine, changing a key vault's access policy, or editing a network security group. It is on by default and cannot be changed or deleted, and Microsoft retains it for 90 days. It generally does not record read operations. It is also not a record of failed sign-ins: requests rejected during authentication never create an entry. The Activity log is also the only place that records who created a resource, so exporting it before the 90 days pass matters.

Data-plane activity goes in **resource logs**, such as a request to a database or reading a secret from a key vault. These are not collected unless you create a **diagnostic setting**, which tells Azure to send a resource's logs to a Log Analytics workspace, a storage account or an event hub. Identity events are separate again. **Microsoft Entra ID** keeps **sign-in logs**, which record each sign-in attempt, and **audit logs**, which record changes to the directory such as a new user or a changed role. The retention of Entra logs depends on your licence, so check it rather than assume.

### Google Cloud: Cloud Audit Logs

Google Cloud splits its audit records into types with different defaults. **Admin Activity** logs record changes to configuration or metadata. They are always written and cannot be turned off. **System Event** logs, which record Google-initiated changes, behave the same way. **Data Access** logs record reads and writes of user data. They are off by default for almost every service (BigQuery is the exception) and must be enabled, and enabling them can add cost. **Policy Denied** logs record requests blocked by security policy.

### The logs around the logs

Audit logs say who did what to the account. To understand what happened inside a workload you need more: **VPC flow logs** (records of network connections to and from your virtual network), DNS query logs, load balancer logs, and the operating system and application logs on the machines themselves. Module 30 covered building this logging; the point for incident response is that each source answers a different question, and you can only use what was already switched on and kept.

An attacker with enough privilege will try to blind you by stopping logging or deleting a trail. This is why logs should flow to a separate account the attacker cannot reach (lesson 5), and why a gap in the logs is itself a finding.

### In practice

During the Larkspur incident, you first confirm which evidence exists. Search for a particular action in the AWS event history, for example console sign-ins:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin \
  --max-results 20
```

`lookup-events` reads the Event history. The `--lookup-attributes` option filters by one field, here the event name, and `--max-results` limits the output. Each result shows the time, the username and the full record in JSON.

Next check whether a trail exists and is actually delivering:

```bash
aws cloudtrail describe-trails
aws cloudtrail get-trail-status --name org-trail
```

`describe-trails` lists trails, including whether each covers all regions. `get-trail-status` shows `IsLogging` and the time of the latest delivery. A trail that exists but has `IsLogging` false, or whose last delivery was weeks ago, means a hole in your evidence. For Azure, `az monitor activity-log list --offset 14d` lists the last fourteen days of Activity log events for the current subscription.

Write down, for each cloud account, which logs are on, where they go and how long they are kept. Gaps found during an incident are too late to fix.

### Common mistakes

- Relying on the 90-day event history and finding the attack started 120 days ago.
- Keeping logs in the same account the attacker controls, where they can be deleted.
- Assuming data access (who read which file) is logged when it is not turned on.
- Mixing time zones across sources. Convert everything to UTC.

### Key ideas
- Nearly every cloud action is an API call, and the provider logs those calls. These logs are your main evidence.
- Control-plane logs (management actions) are usually on by default. Data-plane logs (reading data) usually must be enabled.
- CloudTrail Event history shows 90 days of management events. A trail is needed for longer retention, data events and organisation-wide coverage.
- Azure's Activity log keeps 90 days. Resource logs need diagnostic settings, and Entra has its own sign-in and audit logs.
- Google's Admin Activity logs are always on. Data Access logs are mostly off by default.
- An attacker may stop or delete logs, so send them to a protected account and convert all times to UTC.

### Key terms
- **CloudTrail**: the AWS service that records account API activity.
- **Management event / data event**: control-plane actions versus actions on the data inside a resource.
- **Activity log**: Azure's record of control-plane operations.
- **Audit log**: a record of who did what, kept by the cloud provider.
- **Diagnostic settings**: Azure configuration that sends logs to storage or a log service.

## Lesson 2: Investigating access key compromise

A leaked access key is one of the most common cloud incidents. A developer pastes a configuration file into a public repository, or an old laptop is stolen, and now someone else can act as that identity from anywhere in the world. The question is never only "was the key used". It is "what did the person holding it do, and what did they leave behind". This lesson shows how to answer that from the logs of lesson 1. By the end you should be able to follow a stolen key through CloudTrail, recognise the typical sequence of attacker behaviour, and avoid the traps that make investigators miss half the story.

### What an access key is

To use AWS from a script or the command line, a person or program needs credentials. The standard form is an **access key**: two linked values, an **access key ID**, which is public enough to appear in logs, and a **secret access key**, which proves the holder owns it. Whoever has both can make API calls as that identity, with that identity's permissions, with no password and often no second factor.

The prefix of the ID tells you its kind. IDs that begin `AKIA` are long-term keys belonging to an IAM user. IDs that begin `ASIA` are temporary credentials, issued when a role is assumed, and they expire. In Larkspur's case, `build-bot` has a long-term key, `AKIAEXAMPLEEXAMPLE1`. That key ID is the thread you pull: every call made with the key records it in the `userIdentity.accessKeyId` field of the CloudTrail event.

### Read a CloudTrail record

A CloudTrail event is a JSON document. A few fields do most of the work. `eventTime` is when the call happened, in UTC. `eventName` is the action, such as `ListBuckets`. `sourceIPAddress` is where the call came from, and `userAgent` identifies the software, which separates a person in a browser from a script. `awsRegion` is the region. `errorCode` is present when the call failed, and `AccessDenied` there means the identity lacked permission. Together they answer who, what, when and from where.

### The usual pattern after a key leaks

Attackers tend to follow a recognisable sequence, and knowing it tells you where to look. This is not a script to run. It is a pattern to recognise, and it maps to the MITRE ATT&CK cloud matrix (module 40) so your report uses shared names.

First comes **discovery**, because the attacker does not know what the key can do. They ask who they are with `GetCallerIdentity`, then list what exists: `ListBuckets`, `DescribeInstances`, `ListUsers`, `ListRoles`. A burst of list calls from an address the key has never used is a strong signal, and a cluster of `AccessDenied` errors shows them probing for permissions. A failed call is never harmless: it shows what they tried.

Second comes **persistence**, ways to keep access if the stolen key is shut off. Typical calls are `CreateUser`, `CreateAccessKey` (a second key for the same or a new user), `AttachUserPolicy` and `CreateLoginProfile`. The new identity, not the original key, may be what you need to find next.

Third comes **defence evasion** and **impact**. Evasion looks like `StopLogging` or `DeleteTrail`. Impact varies: copying data out of storage, deleting resources, or starting many large virtual machines in regions you never use, which points to cryptocurrency mining (module 61).

### Following the key through the logs

For Larkspur, the first question is when and where the key was last used:

```bash
aws iam get-access-key-last-used --access-key-id AKIAEXAMPLEEXAMPLE1
```

The response gives the last-used date, service and region. If `build-bot` normally works in one region and the answer names a region it never uses, that is already a lead. Then list the calls the key made:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIAEXAMPLEEXAMPLE1 \
  --max-results 50
```

Read the results in time order. Suppose they show `GetCallerIdentity`, then `ListBuckets` and `ListUsers` from `203.0.113.25` (an example address from the documentation range) with a command-line user agent, then `CreateAccessKey` for a different user, `iam-admin`. The key's owner only ever signs in through the console from the office network. The address and user agent are wrong for them, and the new key on `iam-admin` is the persistence you must hunt down.

### Widen the search

Stopping at the original key is the classic mistake. Look for everything created in the time window: new users, keys, roles, policies, and the activity of those new identities, which you search by their own key IDs. Check every region, because global services such as IAM log in one region and attackers deliberately work in others. Remember also that the Event history is per region, which is one more reason to have an organisation trail.

Find out how the key leaked (module 54 covered secrets in code): a public repository, a configuration file, a laptop, a log. If you close only the key and not the route, the replacement key leaks the same way.

Finally, record the key's details before anything is changed: the ID, owner, creation date, last use and the permissions it had. Lesson 3 explains why you deactivate rather than delete.

### In practice

- Start a timeline in a spreadsheet or document with one row per event: time in UTC, identity, action, source address, result. Fill it from the commands above, and mark each row as normal, suspicious or unknown.
- Compare the source addresses and user agents with those the key's owner normally uses, and ask the owner directly whether they made the calls.
- Search again for every identity that appears in the timeline, not only the original key, until no new identities turn up.

### Common mistakes

- Looking only at the original key and missing the new key the attacker created.
- Searching only one region. Global services log to one region, and attackers use others.
- Treating a failed call as harmless. It shows what the attacker tried.
- Deleting the key before recording its details.

### Key ideas
- An access key is an ID plus a secret. `AKIA` marks long-term IAM user keys, `ASIA` marks temporary role credentials.
- The key ID appears in every CloudTrail record of its use, so it is the search term.
- Typical pattern: discovery, then persistence, then evasion or impact.
- Many `AccessDenied` results from an unfamiliar address mean someone is probing permissions.
- Widen the search to new identities and all regions, and find the leak route as well as the key.

### Key terms
- **Access key ID**: the public part of an access key, recorded in logs.
- **Temporary credentials**: short-lived credentials from a role, beginning `ASIA`.
- **Persistence**: actions that let an attacker keep access, such as creating a new key.
- **Discovery**: actions an attacker uses to learn what an environment holds.

## Lesson 3: Containment in the cloud: revoking sessions, quarantining roles and snapshotting disks

You have found the stolen key and its footprints. Now you must stop the attacker without destroying the evidence or breaking the business. In the cloud, containment means cutting off an identity or isolating a workload, and the right move depends on what the attacker holds. This lesson walks through the choices for AWS and Microsoft Entra ID, then for a compromised server. By the end you should be able to choose a containment step, say what it will not stop, and do it in an order that preserves evidence.

### Containing an identity

**Deactivate, do not delete.** An IAM access key can be set to **Inactive**. The key stops working at once, but its record, its last-used data and its history stay available, so you can still examine it and re-enable it if you made a mistake. Deleting removes your chance to look at it again.

A harder case is **temporary credentials**. When someone assumes an IAM role, AWS issues credentials valid for a set time, up to several hours depending on configuration. Deactivating a key does not cancel credentials that were already issued from it. For a role, the console offers **Revoke active sessions**, which attaches an inline policy named `AWSRevokeOlderSessions` that denies all actions to any session whose credentials were issued before a chosen time. AWS sets that time about 30 seconds in the future to allow for propagation. The deny applies to everyone using that role, so legitimate users also lose their sessions and must sign in again. It does not work on service-linked roles, and sessions started after the revoke are unaffected, which is why you must also fix the way the attacker got in. Roles created from IAM Identity Center permission sets cannot be edited in IAM, and you revoke those sessions in Identity Center instead.

In **Microsoft Entra ID** the equivalent is revoking the user's sessions. The sequence Microsoft documents for an emergency is: disable the account, revoke the user's sessions (refresh tokens), and disable their registered devices if needed. Understand the limit, though. Entra access tokens are valid for one hour by default, so an application that accepts a token it already holds can keep working until that token expires, unless the service supports continuous access evaluation, which can cut access in near real time. Applications that use their own session cookies must end those sessions themselves. In a hybrid environment you also disable the account in on-premises Active Directory and reset the password twice, because delays in password replication leave a window for stolen password hashes. Review the user's MFA methods and app registrations as well, since attackers add their own.

### Containing a workload

Suppose the investigation shows that a virtual machine, `i-0123456789abcdef0`, is running attacker code. The temptation is to terminate it. That destroys the disk and everything in memory, which is the evidence you need.

Instead, first **snapshot** the disk. A **snapshot** is a point-in-time copy of a disk volume, taken quickly and without stopping the machine. Then **isolate** the machine by moving it into a pre-built **isolation security group**, a firewall rule set that allows nothing in or out except your investigators' address. Be aware that existing connections can survive a security group change, because the rules govern new connections. If the attacker's session matters, use a network ACL or stop the application as well.

Memory is the one thing a snapshot misses. It is lost the moment the instance stops, so decide before shutting down whether you need it; module 71 covers memory forensics.

Finally, protect the workload from your own automation. An auto-scaling group may notice the isolated machine looks unhealthy and replace it, wiping the evidence. Detach it from the group, tag it with the case number, and turn on **termination protection**, which blocks accidental deletion.

### Containment has a cost

Revoking sessions or isolating a server will interrupt something. If you revoke the sessions of the role that Larkspur's deployment pipeline uses, the next deployment fails until the pipeline signs in again. If you isolate the server that runs the reporting database, the finance team cannot run its month-end reports. Neither is a reason to hesitate when an attacker is active, but both are reasons to tell the system owners first where time allows, and to agree the timing where it does not.

A useful order of work is: preserve what would be lost (snapshot, record key details), cut off the attacker's current access (deactivate keys, revoke sessions, isolate the workload), remove what they left behind (new users, keys, roles), and only then fix the underlying weakness. Record who approved each action and when. In a real incident the call is sometimes "contain now, apologise later", but it should still be written down, because the review afterwards will ask why each step was taken.

### In practice

Deactivate the key and take the snapshot, tagging it with the case number:

```bash
aws iam update-access-key --user-name build-bot \
  --access-key-id AKIAEXAMPLEEXAMPLE1 --status Inactive
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "IR-2026-014 evidence, taken before isolation" \
  --tag-specifications 'ResourceType=snapshot,Tags=[{Key=case,Value=IR-2026-014}]'
```

The first command sets the key to `Inactive`. The second creates a snapshot of the volume and labels it. Then move the instance into the isolation group, where `--groups` replaces all of its security groups with the one you name:

```bash
aws ec2 modify-instance-attribute --instance-id i-0123456789abcdef0 \
  --groups sg-0aaaaaaaaaaaaaaaa
```

In Azure, `az snapshot create` takes a disk snapshot, and you quarantine a virtual machine by adding a high-priority deny rule to its network security group.

After containing, check for the attacker's own persistence. The users, roles and keys they created in lesson 2 still work until you disable them.

### Common mistakes

- Terminating a compromised instance, which destroys the disk and memory.
- Rotating the key but leaving the attacker's temporary sessions alive.
- Forgetting the attacker's own persistence: new users, roles and keys.
- Isolating a server without telling the team that depends on it.

### Key ideas
- Deactivate keys rather than deleting them, so the evidence stays.
- Temporary credentials outlive a key change. Revoke role sessions (AWS) or user sessions (Entra), and remember a token already issued can work until it expires.
- Quarantine a workload with an isolation security group, and know that existing connections may continue.
- Snapshot the disk before changing anything. Memory is lost when the instance stops.
- Protect the workload from auto-scaling and deletion, tell owners, and remove the attacker's persistence.

### Key terms
- **Revoke sessions**: invalidate temporary credentials issued before a set time.
- **Isolation security group**: a network rule set that blocks nearly all traffic for a quarantined workload.
- **Snapshot**: a point-in-time copy of a disk volume.
- **Termination protection**: a setting that stops an instance from being deleted by accident.

## Lesson 4: Evidence collection and chain of custody in the cloud

Evidence must be complete, unchanged and traceable if it is to support a firing, an insurance claim or a legal case. The rules are the same as for a laptop seized from a desk, but in the cloud the copies are made with API calls and live in storage the attacker may be able to reach. This lesson shows how to collect cloud evidence so that you could later prove it is genuine. By the end you should be able to preserve a disk and a set of logs, move them out of a compromised account, and keep a record that stands up to challenge.

### Chain of custody and why it matters

**Chain of custody** is the written record of who handled each item of evidence, when, what they did with it and where it was kept. Imagine Larkspur's lawyers need to show that the logs prove a former contractor used the stolen key. The contractor's lawyer will ask whether anyone could have altered those logs. If you cannot show an unbroken record of who held them, with proof they did not change, the evidence loses its value. The same discipline helps even when no court is involved, because it stops two analysts from working on different versions of the truth.

### Preserve first, analyse a copy

Never investigate the original. Examining a live disk changes access times and can overwrite data, and an examiner who opens files on the original has altered the evidence they are trying to read. Take a snapshot or export, then work on a copy, and keep the first copy untouched as the master you can always return to.

Collect in **order of volatility**, a principle covered in module 69: things that vanish fastest first. That means memory and running state first, then disk snapshots, then logs and configuration, which last longest. In a cloud account, the list of what to gather for Larkspur's compromised server is: the disk snapshots of every attached volume, the instance's configuration (its security groups, attached role, tags and launch details), the relevant CloudTrail logs and VPC flow logs, the key and user details from the identity investigation, and screenshots or exports of anything that will change, such as the console view of the account's users. Resources that may be deleted soon, such as a temporary instance or a short-retention log group, go first.

### Move evidence out of the compromised account

If the attacker controls the account, or can, then evidence left inside it can be deleted or changed. The standard answer is a separate, tightly restricted **forensics account**, used only to hold and examine evidence. You share the snapshot with it, and copy logs into storage there. For stored logs, use write-once protection: S3 Object Lock in compliance mode, or Azure immutable blob storage, the same technique module 65 used for backups.

One detail catches people out. A snapshot encrypted with a customer-managed encryption key can only be used by an account that can also use that key, so share the key permission along with the snapshot. AWS also states that a snapshot encrypted with your default KMS key cannot be shared with other accounts at all, so it has to be copied and re-encrypted with a customer-managed key first. A snapshot you cannot decrypt is useless.

### Prove nothing changed

A **hash** is a fixed-length fingerprint calculated from a file's contents. If even one bit of the file changes, the hash changes completely. Calculating a SHA-256 hash when you collect an item and writing it in the record lets anyone later recompute it and confirm the file is unchanged.

CloudTrail can do part of this for you. With **log file integrity validation** switched on, CloudTrail creates a hash of every log file it delivers. Each hour it also writes a **digest file** that lists the hashes of the last hour's logs and is digitally signed. Later you can check that a log file was not modified or deleted, and even that no logs were delivered in a period. The AWS command-line tool can validate files where CloudTrail delivered them, so validate before you move or process the files. Validation must be enabled beforehand, which is one more thing to prepare (lesson 5).

Record every time in UTC, and note for each item the provider, account, region and resource ID.

Time deserves its own care. Cloud providers log in UTC, but your laptop, your ticketing system and the people you interview may use local time, and a clock that is a few minutes off can make events appear in the wrong order. Write each time with its zone, for example `2026-12-10T14:32:05Z`, convert anything else to UTC when you record it, and note whether any source's clock was known to be unreliable. When two logs disagree about the order of events, that note is what lets you explain why.

### In practice

Share the snapshot with the forensics account (ID 444455556666 in this invented example), attach a copy of the volume to an analysis machine in that account, and mount it read-only:

```bash
aws ec2 modify-snapshot-attribute --snapshot-id snap-0123456789abcdef0 \
  --attribute createVolumePermission --operation-type add \
  --user-ids 444455556666
sudo mount -o ro,noload /dev/xvdf1 /mnt/evidence
```

The first command lets the other account create a volume from the snapshot. In the forensics account you create and attach the volume, then mount it. `ro` means read-only, and `noload` stops an ext3 or ext4 file system from replaying its journal, which would write to the disk. Both are there so the evidence is not changed.

Check the logs and hash an export:

```bash
aws cloudtrail validate-logs \
  --trail-arn arn:aws:cloudtrail:us-east-1:111122223333:trail/org-trail \
  --start-time 2026-12-01T00:00:00Z
sha256sum cloudtrail-export-2026-12-10.json.gz
```

`validate-logs` checks the digest files against the delivered logs and reports any file that is missing or changed. `sha256sum` prints the fingerprint you record.

Keep a custody table with one row per item: what it is, where it came from, who collected it, the time in UTC, the SHA-256 hash, where it is stored, and every later transfer with the names of the people involved.

### Common mistakes

- Analysing the original volume and changing timestamps on it.
- Leaving evidence only in the account the attacker controls.
- Forgetting to share the encryption key along with an encrypted snapshot.
- Recording times in local time with no zone.

### Key ideas
- Chain of custody records who handled evidence, when and what they did, so it cannot be challenged as altered.
- Preserve first and analyse a copy, collecting the most volatile items first.
- Move evidence to a separate forensics account with write-once storage, and share encryption keys too.
- Hash everything at collection, and use CloudTrail log file integrity validation to detect changed or missing logs.
- Record times in UTC with provider, account, region and resource ID.

### Key terms
- **Chain of custody**: the documented history of who handled evidence.
- **Forensics account**: a separate, restricted cloud account used to hold and examine evidence.
- **Object Lock**: write-once storage that blocks deletion for a set period.
- **Hash**: a fixed-length fingerprint of a file used to prove it is unchanged.
- **Log file integrity validation**: a CloudTrail feature that detects changed or missing log files.

## Lesson 5: Cloud IR playbooks and permissions to set up in advance

The worst time to find out that nobody can snapshot a disk or read the logs is during an incident. Almost every problem in lessons 1 to 4 has the same cure: it was fixed before the incident. This lesson covers what to prepare. By the end you should be able to write a short playbook, name the roles and accounts a response needs, and plan how to test them.

### What a playbook is

A **playbook** is a short, written procedure for one kind of incident, such as a leaked access key, a compromised virtual machine or a publicly exposed storage bucket. It is not a long policy. It names the trigger that starts it, how to judge severity, the steps in order, who may approve disruptive actions, what evidence to keep and when the incident can be closed. It follows the response lifecycle in NIST SP 800-61 (preparation, detection and analysis, containment, eradication and recovery, and post-incident activity), which module 66 introduced.

The value of a playbook is that people under stress do not have to invent a procedure. The first ten minutes of a leaked-key incident, for example, should already be written down: deactivate the key, record its details, preserve the logs.

### The access responders need

Responders need to read broadly and change a little. Plan two roles. An **investigator role** is read-only across the accounts: AWS provides a managed policy called `SecurityAudit` as a starting point for reading configuration, and you add log access. A separate **responder role** can do the few disruptive things a response needs, such as disabling keys, changing security groups and creating snapshots. Do not give responders full administrator rights "just in case". Both roles should require MFA, be used only from a controlled place, and every use should raise an alert, following the identity monitoring in module 62. This is least privilege: each role has only the access its job needs.

### The infrastructure to build in advance

Several things cannot be created during an attack. **Central logging** sends logs from every account to a dedicated **log archive account** that ordinary administrators cannot change, with retention that matches your policy, and with CloudTrail log file integrity validation switched on. A **forensics account** and an **isolation security group** should already exist in each network, so responders are not designing them under pressure. A **break-glass account** is an emergency account kept for when normal sign-in is itself compromised or down, with credentials stored offline, for example in a sealed envelope in a safe, and every use is investigated. If the break-glass credentials live only in the system that is down, they are no use.

### The people and the contacts

Write down who owns each account, who can approve downtime, how to reach the cloud provider's support, and how to report abuse of the provider's services. Cloud providers publish ways to report abuse and security issues in their services, and some will contact you if they see your account being used to attack others. You want the right inbox and phone number to be already known, not hunted for.

Ownership matters more than it sounds. In a company with dozens of cloud accounts, the person who first sees an alert often does not know who owns the affected account. If the contact list says that account 111122223333 belongs to the data engineering team and that their manager can approve shutting down a pipeline, the decision takes minutes. If it does not, the decision waits while people search chat history. When a stolen key is mining cryptocurrency at 03:00, you want the owner's phone number already in the playbook.

### Choosing between playbook steps

A playbook cannot predict every detail, so it should say how to decide, not only what to do. For a leaked key the main question is how much the key could reach. A key that can only read one test bucket is a smaller problem than one with administrator rights, and the playbook can say so: for a low-privilege key, deactivating it and reviewing the last week of its activity may be enough, while an administrator key triggers the full response, with an incident lead, the forensics account and a search for new identities across every region. Writing down these severity rules in advance lets the first responder act at the right level without waiting for someone senior to wake up.

### Practise

A playbook nobody has tried contains mistakes. A **tabletop exercise**, a talked-through scenario with the people who would respond, finds missing steps cheaply (module 77 covers running them). A small simulated incident in a test account is better: one person follows the playbook for a leaked key while another notes every step where they lacked a permission, a log, or a phone number. Fix those gaps, and repeat. After any real incident, hold a lessons-learned review and update the playbook while it is fresh.

### In practice

A one-page playbook for a leaked access key has these parts:

1. **Trigger**: an alert from secret scanning, a report from a developer, or a provider notice.
2. **First ten minutes**: set the key to Inactive, record its ID, owner and permissions, and confirm the trail is logging.
3. **Scoping**: search the logs for the key ID in every region, then for any new identities it created.
4. **Containment**: revoke role sessions, disable persistence, isolate any affected workload after snapshotting it.
5. **Recovery**: rotate affected secrets and close the route the key leaked by.
6. **Closure**: write the report, hold the review, update the playbook.

Test it quarterly in a test account, and review the roles, log retention and contact list every quarter and after any reorganisation.

### Common mistakes

- Giving responders full administrator rights "just in case" and having no control over their use.
- Having a playbook that nobody has read or tried.
- Storing the break-glass credentials in the same system that may be down.
- Finding out during an incident that logs were never turned on.

### Key ideas
- A playbook is a short written procedure for one incident type: trigger, steps, approvals, evidence and closure.
- Set up an investigator role (read-only) and a separate responder role, both with MFA and monitored use.
- Prepare central logging in a protected account, a forensics account, isolation groups and a break-glass account.
- Keep the contact and ownership list current.
- Practise with tabletop and test-account exercises, and update the playbook after every incident.

### Key terms
- **Playbook**: a written procedure for responding to a specific kind of incident.
- **Break-glass account**: an emergency account kept for when normal access fails.
- **Log archive account**: a protected account that holds the organisation's logs.
- **Tabletop exercise**: a talk-through of an incident scenario to test the plan.
- **Least privilege**: giving each role only the access it needs.
