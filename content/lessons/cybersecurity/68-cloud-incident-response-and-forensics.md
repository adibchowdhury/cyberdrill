# Module 68: Cloud Incident Response and Forensics

The incident response steps you already know (module 66) still apply in the cloud, but the evidence and the tools change. There is often no disk to pull and no network cable to unplug: the "scene" is a set of API calls, identities and virtual machines that can disappear in seconds. This module covers where the evidence lives, how to investigate a stolen access key, how to contain an incident without destroying evidence, how to collect and protect that evidence, and what to prepare before anything happens. Everything here is for accounts and tenants you are authorised to investigate.

## Lesson 1: Cloud log sources: CloudTrail, Azure Activity, Entra and GCP audit logs

In the cloud, almost every action is an API call, and the provider records those calls. These logs are the first place to look and often the only record of what an attacker did.

### Key ideas
- **AWS CloudTrail** records API calls made in an account: who (the identity), what (the event name), when, from where (source IP address and user agent) and whether it succeeded. **Management events** (creating a user, changing a policy) are recorded by default. **Data events** (reading an S3 object, invoking a Lambda function) must be switched on.
- CloudTrail's **Event history** shows the last 90 days of management events for free. For anything longer, or for a whole organisation, create a **trail** that delivers logs to a storage bucket.
- **Azure Activity log** records control-plane operations on a subscription (creating a virtual machine, changing a network security group). **Microsoft Entra ID** keeps separate **sign-in logs** and **audit logs** for identity events. Resource-level logs are turned on through **diagnostic settings**. Default retention is short, so check yours.
- **Google Cloud Audit Logs** have several types. **Admin Activity** logs are always on and cannot be disabled. **Data Access** logs are off by default for most services and must be enabled.
- Network and workload logs add detail: VPC flow logs, DNS query logs, load balancer logs and operating-system logs from the virtual machines (module 30).
- Logs are only useful if they were kept. Attackers who gain enough access try to stop logging or delete trails.

### In practice
- Search recent AWS management events for a specific action:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin \
  --max-results 20
```

- Check that a trail exists, is logging, and covers all regions:

```bash
aws cloudtrail describe-trails
aws cloudtrail get-trail-status --name org-trail
```

- Write down, for each cloud account, which logs are on, where they go and how long they are kept. Gaps found during an incident are too late to fix.

### Common mistakes
- Relying on the 90-day event history and finding the attack started 120 days ago.
- Keeping logs in the same account the attacker controls, where they can be deleted.
- Assuming data access (who read which file) is logged when it is not turned on.
- Mixing time zones across sources. Convert everything to UTC.

### Key terms
- **CloudTrail**: the AWS service that records account API activity.
- **Management event / data event**: control-plane actions versus actions on the data inside a resource.
- **Activity log**: Azure's record of control-plane operations.
- **Audit log**: a record of who did what, kept by the cloud provider.
- **Diagnostic settings**: Azure configuration that sends logs to storage or a log service.

## Lesson 2: Investigating access key compromise

A leaked access key is one of the most common cloud incidents. The question is not only "was it used" but "what did the attacker do with it".

### Key ideas
- An AWS **access key** is a pair: an access key ID and a secret. IDs beginning `AKIA` belong to long-term keys on IAM users. IDs beginning `ASIA` are temporary credentials issued for a role or session.
- Every API call made with the key is logged with that key ID in the `userIdentity` section of the CloudTrail record. That makes the key ID the thread to pull.
- Useful fields on each record: `eventTime`, `eventName`, `sourceIPAddress`, `userAgent`, `awsRegion`, `errorCode` and `userIdentity.accessKeyId`.
- Attackers who have a new key usually start with discovery: they ask who they are (`GetCallerIdentity`), then list what exists (`ListBuckets`, `DescribeInstances`, `ListUsers`). A burst of list calls from an address the key has never used is a strong signal. Many `AccessDenied` errors show them probing for permissions.
- Next come actions that give them staying power or hide them: creating a user or a new key (`CreateUser`, `CreateAccessKey`), attaching a policy (`AttachUserPolicy`), or stopping logging (`StopLogging`, `DeleteTrail`). Starting virtual machines in an unused region points to cryptocurrency mining (module 61).
- Map what you find to the **MITRE ATT&CK cloud matrix** (module 40) to keep the report consistent.

### In practice
- Find when and where the key was last used, then list every call it made:

```bash
aws iam get-access-key-last-used --access-key-id AKIAEXAMPLEEXAMPLE1
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIAEXAMPLEEXAMPLE1 \
  --max-results 50
```

- Compare source addresses and user agents with the key owner's normal ones. A key used from a documentation-range address such as `203.0.113.25` (an example address), with a command-line user agent, when the owner only uses the console, deserves a closer look.
- Look wider than the one key: any new users, keys, roles or policies created during the window, and anything the new identities then did.
- Find where the key leaked (module 54): a public repository, a configuration file or a laptop. If you do not close that route, the next key leaks the same way.

### Common mistakes
- Looking only at the original key and missing the new key the attacker created.
- Searching only one region. Global services log to one region, and attackers use others.
- Treating a failed call as harmless. It shows what the attacker tried.
- Deleting the key before recording its details.

### Key terms
- **Access key ID**: the public part of an access key, recorded in logs.
- **Temporary credentials**: short-lived credentials from a role, beginning `ASIA`.
- **Persistence**: actions that let an attacker keep access, such as creating a new key.
- **Discovery**: actions an attacker uses to learn what an environment holds.

## Lesson 3: Containment in the cloud: revoking sessions, quarantining roles and snapshotting disks

Containment in the cloud means cutting off an identity or isolating a workload while keeping evidence intact. The right move depends on what the attacker holds.

### Key ideas
- **Deactivate, do not delete.** Setting an IAM access key to inactive blocks its use at once and keeps its record for the investigation. Deleting it removes your chance to look at it again.
- **Temporary credentials outlive a key change.** Credentials from a role session stay valid until they expire. In AWS, the console's **Revoke active sessions** action attaches a policy that denies any session issued before a chosen time. The attacker then has to get new credentials, which they can no longer do if you have fixed the cause.
- **Entra ID**: revoking a user's sign-in sessions invalidates their refresh tokens. A token already issued can still work until it expires, usually within an hour, unless the service supports continuous access evaluation. Also reset the password and review the user's MFA methods and app registrations.
- **Quarantine a workload** by moving it to an isolation security group (or network security group) that allows nothing in or out except your investigators. Connections that were already open may continue, so also use a network ACL or stop the application if needed.
- **Snapshot before you change anything.** A disk snapshot is quick and keeps the state of the volume. Volatile data in memory is lost if the instance is stopped, so decide first whether you need it (module 71).
- Protect the workload from automation: tag it, turn on termination protection and take it out of any auto-scaling group so it is not replaced and wiped.
- Containment has a cost. Revoking sessions or isolating a server can interrupt production, so tell the owners and record who approved it.

### In practice
- Deactivate a key and snapshot a volume:

```bash
aws iam update-access-key --user-name build-bot \
  --access-key-id AKIAEXAMPLEEXAMPLE1 --status Inactive
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "IR-2026-014 evidence, taken before isolation" \
  --tag-specifications 'ResourceType=snapshot,Tags=[{Key=case,Value=IR-2026-014}]'
```

- Move an instance into a pre-built isolation group:

```bash
aws ec2 modify-instance-attribute --instance-id i-0123456789abcdef0 \
  --groups sg-0aaaaaaaaaaaaaaaa
```

- In Azure, create a snapshot with `az snapshot create` and add a deny rule to the network security group.

### Common mistakes
- Terminating a compromised instance, which destroys the disk and memory.
- Rotating the key but leaving the attacker's temporary sessions alive.
- Forgetting the attacker's own persistence: new users, roles and keys.
- Isolating a server without telling the team that depends on it.

### Key terms
- **Revoke sessions**: invalidate temporary credentials issued before a set time.
- **Isolation security group**: a network rule set that blocks nearly all traffic for a quarantined workload.
- **Snapshot**: a point-in-time copy of a disk volume.
- **Termination protection**: a setting that stops an instance from being deleted by accident.

## Lesson 4: Evidence collection and chain of custody in the cloud

Evidence must be complete, unchanged and traceable if it is to support a firing, an insurance claim or a legal case. In the cloud, the same rules apply as for a laptop, but the copies are made with API calls.

### Key ideas
- **Chain of custody** is the written record of who handled each item of evidence, when, what they did and where it was kept. Without it, someone can argue the evidence was altered.
- **Preserve first, analyse a copy.** Never investigate on the original. Make a snapshot or export, then work on the copy.
- Collect in **order of volatility** (module 69): memory and running state first, then disk snapshots, then logs and configuration, which last longest.
- **Move evidence out of the compromised account.** Share snapshots with a separate, locked-down **forensics account** and copy logs into storage with **write-once protection**, such as S3 Object Lock in compliance mode or Azure immutable blob storage. If the attacker controls the original account, they can delete what is left there.
- **Encrypted snapshots** need the encryption key shared with the forensics account too. A snapshot you cannot decrypt is useless.
- **Hash everything.** A SHA-256 hash recorded at collection lets anyone later prove the file has not changed. CloudTrail's **log file integrity validation** does this for trail logs.
- Record time in **UTC**, and note the provider, account, region and resource ID of each item.

### In practice
- Share a snapshot with the forensics account, then attach a copy of the volume read-only to an analysis machine there:

```bash
aws ec2 modify-snapshot-attribute --snapshot-id snap-0123456789abcdef0 \
  --attribute createVolumePermission --operation-type add \
  --user-ids 111122223333
sudo mount -o ro,noload /dev/xvdf1 /mnt/evidence
```

- Check that CloudTrail logs were not altered, and hash an exported file:

```bash
aws cloudtrail validate-logs \
  --trail-arn arn:aws:cloudtrail:us-east-1:111122223333:trail/org-trail \
  --start-time 2026-12-01T00:00:00Z
sha256sum cloudtrail-export-2026-12-10.json.gz
```

- Keep a simple custody table: item, source, collected by, time (UTC), SHA-256, stored at, and every later transfer.

### Common mistakes
- Analysing the original volume and changing timestamps on it.
- Leaving evidence only in the account the attacker controls.
- Forgetting to share the encryption key along with an encrypted snapshot.
- Recording times in local time with no zone.

### Key terms
- **Chain of custody**: the documented history of who handled evidence.
- **Forensics account**: a separate, restricted cloud account used to hold and examine evidence.
- **Object Lock**: write-once storage that blocks deletion for a set period.
- **Hash**: a fixed-length fingerprint of a file used to prove it is unchanged.
- **Log file integrity validation**: a CloudTrail feature that detects changed or missing log files.

## Lesson 5: Cloud IR playbooks and permissions to set up in advance

The worst time to find out that nobody can snapshot a disk or read the logs is during an incident. Cloud response goes well when the access, the logging and the steps were agreed beforehand.

### Key ideas
- A **playbook** is a short, written procedure for one kind of incident, such as a leaked access key, a compromised virtual machine or a public storage bucket. It names the trigger, how to judge severity, the steps in order, who may approve disruptive actions, what evidence to keep and when to close. NIST SP 800-61 describes the response lifecycle these playbooks follow.
- **Permissions to set up in advance**: a read-only investigator role (AWS provides the managed `SecurityAudit` policy as a starting point) and a separate, tightly controlled responder role that can disable keys, change security groups and create snapshots. Both should need MFA, and every use should be logged and alerted on (module 62).
- **Central logging**: send logs from every account to a dedicated log archive account that ordinary administrators cannot change, with retention that matches your policy.
- **A forensics account** and an isolation security group already created in each network, so responders are not designing them under pressure.
- **A break-glass account** with its credentials stored offline, for the case where normal sign-in is the thing that is compromised.
- **Contacts**: who owns each account, who approves downtime, how to reach the cloud provider's support and how to report abuse of its services.
- **Practise.** A tabletop exercise (a discussion of a scenario) or a small simulated incident in a test account shows the missing permission before it matters.
- After each incident, hold a lessons-learned review and update the playbook.

### In practice
- Write a one-page playbook for a leaked access key: trigger (alert or report), first ten minutes (deactivate key, record details, preserve logs), scoping (key ID search in the logs), containment (revoke sessions), recovery (rotate secrets, fix the leak source) and closure (report and review).
- Test it: ask someone on the team to follow it in a test account and note every step where they lacked access or information.
- Review the roles, log retention and contact list every quarter, and after any reorganisation.

### Common mistakes
- Giving responders full administrator rights "just in case" and having no control over their use.
- Having a playbook that nobody has read or tried.
- Storing the break-glass credentials in the same system that may be down.
- Finding out during an incident that logs were never turned on.

### Key terms
- **Playbook**: a written procedure for responding to a specific kind of incident.
- **Break-glass account**: an emergency account kept for when normal access fails.
- **Log archive account**: a protected account that holds the organisation's logs.
- **Tabletop exercise**: a talk-through of an incident scenario to test the plan.
- **Least privilege**: giving each role only the access it needs.
