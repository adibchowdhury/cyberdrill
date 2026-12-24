# Module 43: Data Lifecycle, Tiering and Redundancy

Most stored data is written once and read rarely, yet it often sits in the most expensive tier for years. This module shows how to match data to the cheapest tier that still meets its needs, automate the moves with lifecycle rules, protect against accidental deletion, keep records for as long as the law requires, and choose a redundancy level with its cost in mind. Throughout the module we follow one example: a law firm, Northwind Legal, which keeps client contracts and application logs in an Azure storage account named `stcontracts01`. Azure is the main example, with the AWS Amazon S3 equivalent named alongside.

## Lesson 1: Access tiers: hot, cool and archive

Imagine the storage bill at Northwind Legal. Every contract the firm has scanned since 2015 sits in `stcontracts01`, and the bill is much higher than the partners expect. When you look at who actually opens those files, you find that nearly all the reads are for contracts signed in the last few months. The 2015 contracts have not been opened in years, but they are billed at the same rate as this week's. Access tiers exist to fix exactly this: you pay a lower price to store data you rarely touch, and a higher price when you do touch it. By the end of this lesson you will be able to explain what each tier trades away, choose a tier from how often data is used, and avoid the surprises that catch beginners: early deletion fees and archived data that cannot be read for hours.

### Why storage has tiers

Storage costs have two parts. The first is the price of keeping each gigabyte (GB) on disk for a month. The second is the price of working with it: every read, every write and every GB you retrieve is a billable operation. Cloud providers cannot make both parts cheap for everyone, so they let you choose where to put the cost. Data you open all day should have cheap operations, and you accept a higher monthly storage price. Data nobody opens should have a very low storage price, and you accept expensive operations because they will rarely happen. An **access tier** is that choice, applied to a blob (a file stored in Azure Blob Storage, the object storage service from module 40) or to an object in Amazon S3.

This also means a colder tier is not automatically a saving. If you move data that is actually read every day to a cold tier, the per-read charges can cost more than the storage you saved. The skill is matching the tier to how the data is really used, which is why the first step in any tiering project is to look at access patterns and not at file age alone.

### The four Azure Blob Storage tiers

Azure Blob Storage has four tiers, and the first three are called **online** tiers because the data is available immediately.

The **hot** tier is for data that is read or changed often. It has the highest storage price and the lowest cost per operation. New contracts that staff open every day belong here.

The **cool** tier is for data that is accessed infrequently but must still open instantly when someone asks. It stores data more cheaply than hot and charges more to read it. Microsoft says data should stay in cool for at least 30 days. A contract from last year that is occasionally pulled up for a renewal fits well.

The **cold** tier comes next: cheaper storage again, dearer reads again, with a recommended minimum of 90 days. It suits data you rarely open but cannot afford to wait for, such as contracts from two or three years ago.

The **archive** tier is different in kind, and we cover it in the next section. Its minimum is 180 days.

Notice that the three online tiers behave the same way from the user's point of view. A person who opens a cool blob sees no difference from opening a hot one. Microsoft documents slightly lower availability for cool and cold, and the same durability, retrieval delay and throughput as hot. So you change the bill without changing how people work, as long as the data really is infrequently used. Azure also offers a **smart tier**, which watches usage and moves data between hot, cool and cold for you. It is a good fit when you cannot predict access, and the rest of this module covers the rule-based approach that works when you can.

You can set a tier only on **block blobs**, the ordinary kind of file blob. Append blobs and page blobs (used for logs written line by line and for virtual machine disks) cannot be tiered.

### Archive: cheapest to keep, slowest to read

The **archive** tier has the lowest storage price of all, and in return the data goes **offline**. You cannot read or change an archived blob. If a lawyer clicks on an archived 2015 contract, the request fails until someone **rehydrates** it, meaning that the blob is brought back to hot, cool or cold. Rehydration is not instant. With the default standard priority it can take up to 15 hours for a blob under 10 GB. A high-priority request is faster, and Microsoft says it may finish in under an hour for blobs under 10 GB, but it costs more and the service handles at most 10 GiB per hour per storage account at high priority.

While a blob is archived you can still list it and read its name, properties, metadata and index tags, so you can find what you need before you pay to bring it back. Archive also has a limit that matters when you plan redundancy: according to the current Microsoft documentation it is supported only on accounts that use LRS, GRS or RA-GRS, and not on accounts that use ZRS, GZRS or RA-GZRS. Lesson 5 explains those abbreviations. The practical point is to check this before you design an archive plan for a zone-redundant account.

Use archive for data you are required to keep but expect almost never to read: old backups, raw source data after processing, closed-case files kept for compliance. Do not use it for anything where "we need that now" is a realistic sentence.

### What you pay when you move or delete early

Each colder tier has a minimum storage period: 30 days for cool, 90 for cold and 180 for archive. If you delete a blob, overwrite it or move it to another tier before the period ends, Azure charges an **early deletion fee**. The fee is prorated: it equals the storage cost of the days you did not use. Put a blob in cool, delete it after 21 days, and you pay for the other 9 days of the 30. Archive follows the same rule, so a blob deleted from archive after 45 days is charged as if it had stayed 180.

The period exists because the colder tiers are priced on the assumption that data stays there. Moving data out early gets you the benefit of neither tier. The practical lesson is to tier by evidence: move a contract to cool when you know it will be left alone for a month or more, not as an experiment.

### Default tier and changing a blob's tier

A storage account has a **default access tier**, which is hot unless you change it to cool or cold. Any blob uploaded without an explicit tier takes the account default, and the portal shows it as "Hot (inferred)". You can override it for any single blob. Archive cannot be the account default.

To change one blob's tier, you call the **Set Blob Tier** operation, which the `az storage blob set-tier` command wraps. Moving from a warmer tier to a cooler one, or from cool or cold to hot, is instant. Moving out of archive is rehydration, which can take hours. Microsoft recommends copying the archived blob to a new blob in an online tier with **Copy Blob** for most rehydration jobs, because copying leaves the archived original in place and avoids the early deletion fee, although you then pay to store two copies until you delete one. Lifecycle policies, the topic of the next lesson, can tier data down but cannot rehydrate it.

### The same idea in Amazon S3

S3 calls its tiers **storage classes** and has more of them. **S3 Standard** is for frequently accessed data. **S3 Standard-IA** (infrequent access) charges a per-GB retrieval fee and has a 30-day minimum storage duration. **S3 Glacier Instant Retrieval** is for data read about once a quarter, still with millisecond access, and has a 90-day minimum. **S3 Glacier Flexible Retrieval** and **S3 Glacier Deep Archive** are archive classes: objects must be restored before reading, with minimums of 90 and 180 days. **S3 Intelligent-Tiering** moves objects between access levels automatically for a small monitoring fee per object and with no retrieval fees, which is AWS's counterpart to Azure's smart tier. S3 Standard-IA and Glacier Instant Retrieval also bill every object as at least 128 KB, which is one reason millions of tiny files are poor candidates for colder classes.

### In practice

- Change one blob's tier, then read the tier back:

```bash
az storage blob set-tier --account-name stcontracts01 \
  --container-name archive --name 2019/report.pdf --tier Cool --auth-mode login
az storage blob show --account-name stcontracts01 \
  --container-name archive --name 2019/report.pdf \
  --query properties.blobTier --auth-mode login
```

The first command sets the tier of a single blob; the second reads the blob's properties and prints only its `blobTier` value, so you can confirm the change. `--auth-mode login` uses your Microsoft Entra sign-in instead of an account key.

- The AWS equivalent copies the object onto itself with a new storage class:

```bash
aws s3 cp s3://docs-bucket/2019/report.pdf s3://docs-bucket/2019/report.pdf \
  --storage-class STANDARD_IA
```

- Before you choose a tier, look at what is stored: how big it is, how old it is and how often it is read. Storage metrics and, for S3, storage class analysis report this without guessing.

### Common mistakes

- Archiving data that someone needs the same day. Rehydration takes hours.
- Ignoring minimum storage periods and paying early deletion fees.
- Moving millions of tiny files to a colder tier. Per-operation charges can cancel the saving.
- Choosing tiers without looking at real access patterns.

### Key ideas

- An access tier trades storage price against the price of reading. Hot is dear to store and cheap to use; archive is the reverse.
- Azure has hot, cool (30-day minimum), cold (90) and archive (180). Hot, cool and cold are online; archive is offline.
- An archived blob must be rehydrated before it can be read. Standard priority can take up to 15 hours.
- Moving or deleting data before its minimum period triggers a prorated early deletion charge.
- Only block blobs can be tiered, and archive depends on the account's redundancy option.
- Amazon S3 has equivalent storage classes, and S3 Intelligent-Tiering (like Azure's smart tier) moves data for you.

### Key terms

- **Access tier**: a price and availability level for stored data.
- **Online tier**: a tier whose data can be read immediately (hot, cool, cold).
- **Rehydrate**: move an archived blob back to an online tier.
- **Early deletion charge**: a fee for removing data before the tier's minimum period.
- **Storage class**: the S3 name for an access tier.

## Lesson 2: Lifecycle management rules

Back at Northwind Legal, someone has now agreed on a plan: application logs older than a month should be cheaper to keep, and logs older than seven years should disappear. The plan is easy to write down and miserable to carry out by hand. There are thousands of new log files every day, and nobody wants to run `set-tier` commands on them. A **lifecycle management policy** solves this by letting the storage service apply the plan itself, every day, forever. In this lesson you will learn how a policy is built, how to write one, how often it runs, and what it will refuse to do.

### What a lifecycle policy is made of

A lifecycle management policy is one JSON document attached to a storage account. It contains a list of rules, and each rule has three parts. The **filter** says which blobs the rule applies to: a blob type (usually `blockBlob`; append blobs are supported too, but only block blobs can be tiered), and optionally a name prefix, such as `logs/`, or blob index tags. If you give more than one filter they are combined with AND, and there is no way to say "everything except". The **conditions** say when something happens, and they are based on the blob's age: days since it was created, since it was last modified, or, if you switch on **last access time tracking** for the account, since it was last read. The **actions** say what happens: move to cool, move to cold, move to archive, or delete.

You can apply actions to the current version of a blob, to its previous versions, and to its snapshots, which matters once versioning is on (lesson 3). Every rule must have at least one action. A prefix list can hold up to ten prefixes per rule.

Lifecycle management itself is free. You pay the ordinary cost of the **Set Blob Tier** calls it makes, and delete operations are free. Remember that last-access tracking adds a small charge, because the service records each access (at most once every 24 hours per blob).

### Choosing the age that triggers a move

The conditions are where your lesson-1 knowledge goes to work. You pick them from the evidence about how the data is used. For logs at Northwind Legal the story is simple: they are read in the first few weeks when someone investigates a problem, and then almost never. So a reasonable rule is to move them to cool 30 days after they were last modified, to archive after 180 days, and to delete after seven years, which is 2,555 days (365 × 7 = 2,555, which ignores leap days, so confirm the exact requirement with whoever owns the records policy).

Notice the ordering. A blob moves to cool at day 30, which satisfies cool's 30-day minimum only if it stays there at least that long. Here it stays until day 180, so there is no early deletion fee. If you wrote a rule that moved a blob to cool and then archived it ten days later, you would pay a prorated early deletion fee on every blob. Setting each threshold at least as far from the last as the minimum period of the tier you are leaving avoids that.

One subtlety: rules based on last access time can move a blob back from cool to hot automatically when it is read, which is useful for data that goes quiet for months and then becomes popular again. A rule that archives a blob after it has been rehydrated can also cause trouble: if you bring a blob back from archive and the policy's archive action only looks at last modified time, the policy can send the blob straight back to archive. Microsoft's documentation recommends adding a condition on the number of days since the last tier change to prevent this.

### When the policy runs

A lifecycle policy is not a trigger that fires the instant a blob turns 30 days old. The service evaluates the policy periodically, in the background, and when you add or edit rules it can take up to 24 hours for the change to take effect and for the first run to start. The consequences are practical: do not test a new rule by uploading a file and waiting five minutes, and do not promise a manager that data will disappear on an exact day.

Policies are read and written as a whole document. If you want to change one rule, you retrieve the policy, edit it and send the entire thing back. To switch a policy off, the safe order is to disable the rules, wait 24 hours so any run in progress stops, and then delete it.

{{visual:blob-tiering-lifecycle}}

Follow a single blob through the diagram: it begins in hot, drops to cool when its age passes the first threshold, then to archive, and finally disappears at the delete threshold. Each step is a separate action in the same rule.

### What a policy will not do

The restrictions are worth knowing before you rely on a rule. A lifecycle policy cannot rehydrate archived blobs, so getting data back is always a manual or scripted job. It cannot tier blobs in premium block blob accounts, and it cannot touch the system containers `$logs` and `$web`. Its **delete** action does nothing to a blob in an immutable container (lesson 4), and it does not bypass soft delete: if soft delete is on, the policy's delete only moves the blob into the soft-deleted state, where it is kept until the soft delete period ends (lesson 3). Those interactions are on purpose: the protections win over the cost rule.

A rule with no prefix filter applies to every block blob in the account. A "delete after 30 days" rule written that way will quietly remove contracts along with the logs it was meant for. Always scope destructive rules narrowly, and test them on a small prefix in a test account first.

### The same idea in Amazon S3

An S3 bucket takes a **lifecycle configuration** with the same shape. A rule has a filter (prefix, tag or object size), **transition** actions that move objects to another storage class after a number of days, and **expiration** actions that delete them. S3 applies a new configuration to objects that already exist as well as to new ones: if you add "expire after 30 days", S3 queues anything older than 30 days for removal. One S3-specific warning: a bucket policy cannot stop a lifecycle rule from deleting or transitioning objects, so protect data with Object Lock (lesson 4) and not with a deny policy.

### In practice

- A policy that cools logs after 30 days, archives after 180 and deletes after 2,555 days (about seven years):

```json
{
  "rules": [
    {
      "name": "age-out-logs",
      "enabled": true,
      "type": "Lifecycle",
      "definition": {
        "filters": { "blobTypes": ["blockBlob"], "prefixMatch": ["logs/"] },
        "actions": {
          "baseBlob": {
            "tierToCool": { "daysAfterModificationGreaterThan": 30 },
            "tierToArchive": { "daysAfterModificationGreaterThan": 180 },
            "delete": { "daysAfterModificationGreaterThan": 2555 }
          }
        }
      }
    }
  ]
}
```

The `prefixMatch` line limits the rule to blobs under `logs/`, and `baseBlob` means the current version of each blob.

```bash
az storage account management-policy create --account-name stcontracts01 \
  --resource-group rg-docs --policy @policy.json
```

The `@policy.json` form reads the policy from a file in the current folder.

- In S3, the same idea uses `aws s3api put-bucket-lifecycle-configuration` with a JSON file of transitions and expiration.

### Common mistakes

- Writing a delete rule without a prefix filter.
- Expecting the rule to act immediately.
- Forgetting that small objects may not save money after transition charges.
- Not checking the legal retention period before adding a delete action.

### Key ideas

- An Azure lifecycle management policy is one JSON document on the storage account, made of rules with filters, conditions and actions.
- Conditions use days since creation, last modification or (with tracking on) last access.
- Actions are `tierToCool`, `tierToCold`, `tierToArchive` and `delete`.
- A change can take up to 24 hours to take effect, and the policy runs in the background.
- The policy cannot rehydrate blobs, and it will not delete immutable blobs; with soft delete on, deletes go to the soft-deleted state first.
- S3 uses a lifecycle configuration with transitions and expiration, which also applies to existing objects.
- Lifecycle rules are cost tools, not backups. Scope destructive rules with a prefix and test them first.

### Key terms

- **Lifecycle management policy**: rules that move or delete data by age.
- **Filter**: the part of a rule that selects which data it applies to.
- **Last access time tracking**: an account setting that records when each blob was last read, so rules can use it.
- **Transition**: an S3 move to another storage class.
- **Expiration**: automatic deletion at a set age.

## Lesson 3: Versioning and soft delete

At Northwind Legal a paralegal opens a contract template, makes edits meant for one client, and saves over the original. The next morning another paralegal asks why every new contract has the wrong clause. Or worse, someone deletes a whole folder of signed contracts by mistake. In both cases the cloud did exactly what it was told. Cloud storage is built to be durable, which means it faithfully keeps whatever you last wrote, including your mistakes. This lesson covers the two features that let you undo them: **soft delete** and **versioning**. You will learn what each one does, how they differ, what they cost, and what they do not protect against.

### Why redundancy does not protect you from mistakes

It is tempting to think that because Azure stores several copies of your data (lesson 5), a deleted file can be recovered from another copy. It cannot. Redundancy copies every change to every copy, so a deletion is replicated just as faithfully as an upload. Redundancy protects you from hardware failing, because if a drive or even a datacenter is lost, another copy takes over. It does nothing for a deletion, because a delete is just another change that every copy applies. Soft delete and versioning protect you from people instead: they keep the earlier state of the data so you can go back to it. A well-run account uses redundancy and these two features together, each for its own job.

### How soft delete works

With **blob soft delete** turned on, deleting a blob does not remove it. The blob is marked as deleted and kept, invisible to normal listings, for a retention period you choose between 1 and 365 days. During that period you can **undelete** it, which restores the blob with its snapshots and versions. When the period ends, the blob is deleted for good. Overwriting also counts: when a blob is overwritten, Azure keeps the earlier content as a soft-deleted snapshot for the same retention period, so one accidental overwrite is recoverable too.

Soft delete has limits you should know. It protects individual blobs, not containers: to recover a deleted container you must separately enable **container soft delete**. It does not record changes to a blob's metadata or properties. You cannot restore a blob to a path where a new blob of the same name now exists until you delete or rename the new one. And retained data is still data you store, so it is billed at the tier's rate until the period ends.

Soft delete is also a delay in a cost rule, not an exception to it. If a lifecycle policy deletes a blob in an account with soft delete on, the blob goes into the soft-deleted state and is only really removed at the end of the period.

### How versioning works

**Blob versioning** is more thorough. After you enable it, every time a blob is created or changed, Azure keeps the old content as a **previous version** with its own version ID (a timestamp). A blob has exactly one **current version**, the one a normal read returns, and any number of previous versions. When you delete the blob without naming a version, the current version simply becomes a previous version and there is no current one, so the history survives. Versions can be read or restored individually, which is how you get back last Tuesday's version of a contract rather than only the most recent one. Previous versions cannot be modified.

Versioning differs from a snapshot, which is a point-in-time copy you take on purpose. A version is automatic and a snapshot is manual. Once versioning is on, Microsoft recommends you stop taking snapshots of block blobs.

The cost is that every write makes a new version, and every version is stored and billed. A frequently updated blob can accumulate hundreds of versions, and Microsoft advises keeping fewer than 1,000 per blob because listing slows down. The answer is a lifecycle rule on previous versions, for example deleting versions 90 days after they stop being current, which lesson 2's rules support.

Versioning cannot save you from deleting a whole container or the account itself. For that, apply a resource lock to the storage account and turn on container soft delete.

### Choosing between them, and combining them

Use soft delete for the fast "oops" cases: delete or overwrite, noticed within days. Use versioning when you need history, such as being able to compare or restore any of the last several edits. Using both is common: Microsoft recommends blob soft delete and container soft delete together, and versioning adds the edit history. If you also turn on soft delete, deleted versions are retained until the soft delete period ends.

Neither feature is a backup. Both live in the same storage account as the data, so a deleted account takes everything with it, and an attacker with enough rights could turn them off or delete the data after the retention period. For broader protection such as account deletion or ransomware, add Azure Backup, which module 45 covers.

### The same idea in Amazon S3

S3 has **bucket versioning**. Once enabled, every overwrite keeps the older version. A delete does not remove anything: S3 adds a **delete marker**, a placeholder that makes the object look gone, and the older versions stay. Deleting the delete marker brings the object back. Once enabled, versioning can only be suspended, not turned off, and old versions are billed until a lifecycle rule or a delete with a version ID removes them. S3 has no separate soft delete, because versioning with delete markers plays that role.

### In practice

- Turn on blob soft delete for seven days and versioning:

```bash
az storage account blob-service-properties update --account-name stcontracts01 \
  --resource-group rg-docs --enable-delete-retention true --delete-retention-days 7 \
  --enable-versioning true
```

This one command changes the blob service settings of the account: soft delete is on with a seven-day period, and versioning is on.

- Turn on S3 versioning:

```bash
aws s3api put-bucket-versioning --bucket docs-bucket \
  --versioning-configuration Status=Enabled
```

- Add a lifecycle action for old versions, for example delete versions 90 days after they stop being current.

### Common mistakes

- Assuming soft delete is free. Retained data is billed.
- Turning on versioning and never cleaning up old versions.
- Setting soft delete to a few days and noticing a mistake after it expired.
- Treating soft delete as a backup. It does not protect against a deleted account or a corrupted account.

### Key ideas

- Redundancy copies deletions too. Soft delete and versioning are what let you undo a human mistake.
- Soft delete keeps deleted or overwritten blobs for 1 to 365 days so you can undelete them. Container soft delete is a separate setting.
- Versioning keeps every earlier version of a blob, and a delete leaves the history in place.
- Versions are billed, so pair versioning with a lifecycle rule for old versions.
- In S3, bucket versioning and delete markers do the same job.
- Neither feature replaces a backup, because both live in the account they protect.

### Key terms

- **Soft delete**: a recoverable deletion held for a set time.
- **Versioning**: automatic retention of earlier versions of an object.
- **Delete marker**: the S3 placeholder that hides a deleted versioned object.
- **Current version**: the newest version a normal read returns.
- **Snapshot**: a point-in-time copy of a blob that you create on purpose.

## Lesson 4: Retention and legal hold

Northwind Legal is required by its regulator to keep client contracts unchanged for seven years, and when a dispute is under way, the files related to it must be kept even longer, until a lawyer says otherwise. Soft delete and versioning do not satisfy this: an administrator with enough permission can still turn them off and delete the data. What the firm needs is protection that nobody can remove, not even the account owner, for a defined time. That is **immutable storage**. In this lesson you will learn the two kinds of protection Azure offers, how locking works and why it is hard to undo, how to choose a retention period, and how S3 Object Lock compares.

### The WORM model

Immutable storage follows the **WORM** model: write once, read many. A blob can be created and read, but it cannot be changed or deleted while a protection is in force. Azure supports two types: a time-based retention policy and a legal hold. They can be applied together.

A **time-based retention policy** protects blobs for a fixed number of days, from 1 up to 146,000. While it applies, blobs cannot be modified or deleted. When the period ends, they can be deleted but still not overwritten. The period counts from the blob's creation, so if you set five years and a blob is a year old, it has four years left. If you later extend the period, the new value is used for all blobs.

A **legal hold** has no end date. It protects the data until someone explicitly clears it, and it is meant for investigations and litigation, where nobody knows how long the case will last. You attach one or more text tags to the hold, such as a case number, so that each reason for the hold can be cleared separately.

You can scope protection to a whole container, or, with version-level immutability (which needs versioning enabled), to the account, a container or a single version.

### Unlocked and locked policies

When you create a time-based retention policy it starts **unlocked**, so you can test it. An unlocked policy already blocks deletes and overwrites, but an administrator can still shorten or extend the period, or remove the policy. You then **lock** it, and that is the step that makes it compliant with strict record-keeping rules such as SEC 17a-4(f). After locking, the period can only be extended, never shortened, and the policy cannot be deleted. For a policy set on a container, Microsoft allows at most five increases over its lifetime. Protected data also blocks deletion of the container or account that holds it until it is gone. Nobody on your team can undo it, which is the point of the feature and also its risk.

So the working method is: create the policy unlocked, test it on realistic data, check that it covers only what you intend, and only then lock it. If you lock a policy over the wrong container or with a period ten times too long, you will be paying to store that data for years.

### Choosing the retention period

The period comes from a rule you must meet, such as a regulation, a contract or a company policy. It does not come from a guess or from what feels safe. Ask the person who owns records management, and write down the rule that justifies the number. Note that retention length and cost are linked: data under retention cannot be deleted, so you pay to store it for the whole period. Pair it with lifecycle rules (lesson 2) that move it to a cheaper tier, which is allowed, and avoid delete rules that conflict with the period, which will simply fail on immutable blobs.

Also separate the two controls in your mind. Retention says "this data must be kept at least this long". A lifecycle delete rule says "remove this data at this age". Set the lifecycle delete age to be the same as or later than the retention period.

### S3 Object Lock

In Amazon S3, **Object Lock** does the same job, and it works only on buckets that have versioning enabled. A **retention period** protects an object version until a retain-until date, and a **legal hold** protects it indefinitely. Retention has two modes. In **governance mode**, users with a special permission can still override the lock, which makes it suitable for testing and for internal rules. In **compliance mode**, nobody can shorten the period or delete the version, not even the account's root user. Compliance mode is the counterpart of a locked Azure policy and carries the same warning.

Object Lock protects the specific version you lock. It does not stop someone from uploading a new version of the same key or from adding a delete marker on top of it, though the locked version itself stays.

### In practice

- Add a container-level retention policy of seven years (2,555 days is about seven years; confirm the exact rule with legal):

```bash
az storage container immutability-policy create --account-name stcontracts01 \
  --resource-group rg-docs --container-name records --period 2555
```

The policy is created unlocked. Locking is a separate command, `az storage container immutability-policy lock`, which also needs the policy's ETag; do it only after testing.

- Set a legal hold with a tag:

```bash
az storage container legal-hold set --account-name stcontracts01 \
  --resource-group rg-docs --container-name records --tags case2026
```

- Document who may place and clear holds, and record which rule justified each period.

### Common mistakes

- Locking a policy before testing it, then discovering it covers data you meant to delete.
- Mixing up a retention policy with a lifecycle delete rule that conflicts with it.
- Using immutable storage for ordinary files that have no retention requirement.
- Forgetting that data under retention still costs storage money.

### Key ideas

- Immutable (WORM) storage stops changes and deletes for a set time, even by administrators.
- A time-based retention policy protects blobs for a fixed number of days; a legal hold protects them until it is cleared.
- Policies start unlocked for testing. Locking is permanent: the period can only be extended.
- Pick the period from the rule you must meet, and keep lifecycle delete ages at or after it.
- S3 Object Lock needs versioning and has governance mode (overridable) and compliance mode (not overridable by anyone).
- Test with an unlocked policy first.

### Key terms

- **WORM**: write once, read many. Data cannot be changed or deleted for a period.
- **Retention policy**: a fixed minimum time to keep data.
- **Legal hold**: protection with no end date until cleared.
- **Locked policy**: an immutability policy that can no longer be shortened or removed.
- **Object Lock**: the S3 feature that provides retention and legal hold.

## Lesson 5: Redundancy options and cost comparison

The last decision for Northwind Legal's storage account is how many copies of its data should exist, and where. A hard drive fails, a rack loses power, a whole building floods, or a region goes offline: each of these is a different kind of failure, and each costs a different amount to guard against. **Redundancy** is the setting that decides how many copies the provider keeps and how far apart they are, and more protection costs more. After this lesson you will be able to read the Azure options, from LRS to RA-GZRS, say what each survives, explain what asynchronous replication means for data loss, and choose with two recovery numbers in hand.

### Failures and the copies that survive them

Start with the three levels at which things go wrong. A **drive, server or rack** can fail inside a datacenter. A **whole datacenter** can lose power, burn or flood. A whole **region**, a geographic area with several datacenters, can be hit by a disaster or a large outage. Each redundancy option protects against one more level than the one before it.

In the primary region, Azure offers two options. **Locally redundant storage (LRS)** keeps three copies of your data inside a single datacenter. It is the cheapest, and it protects against drive, server and rack failures, but if the datacenter itself is lost, so is your data. **Zone-redundant storage (ZRS)** copies the data synchronously across three or more **availability zones**, which are separate physical locations in one region with independent power, cooling and networking (module 4 introduced them). ZRS keeps working if one zone is lost.

Synchronous means a write is not confirmed until the copies are written, so the copies always agree. That is why ZRS and LRS protect data without any loss.

### Copying to a second region

For regional disasters you add a second region hundreds of miles away. **Geo-redundant storage (GRS)** keeps LRS in the primary region and then copies the data to a secondary region, where it is again stored three times. **Geo-zone-redundant storage (GZRS)** uses ZRS in the primary region and then copies to the secondary region. The secondary copy is made **asynchronously**: the write is confirmed after the primary copy is safe, and the copy to the other region follows a little later.

Asynchronous replication is the detail to remember, because it means a recent write may not yet exist in the secondary region when the primary fails. The gap is the amount of data you could lose, and Azure does not promise zero. Azure reports a **last sync time** that tells you how far behind the secondary is, and you can check it before a planned failover. There is also a difference in how you use the secondary. With plain GRS or GZRS the secondary copy cannot be read unless Microsoft or you start a failover. The **RA-GRS** and **RA-GZRS** versions ("read access") let applications read from the secondary at any time, which helps with availability during an outage. Failing over to the secondary for writes is a separate step, the account failover, and it is not instant.

Microsoft's current documentation also lists the durability numbers: at least 11 nines for LRS, 12 nines for ZRS, and 16 nines for the geo-redundant options. Durability is about not losing data, and not the same thing as availability, which is about being able to reach it.

### Choosing with RPO and RTO

You choose a level by asking what failure you can survive, and for that you need two numbers set by the business. **RPO**, the recovery point objective, is how much recent data you can afford to lose, measured in time ("up to 15 minutes of writes"). **RTO**, the recovery time objective, is how long you can be down. A replicated secondary region with asynchronous copying gives a small but non-zero RPO and an RTO of however long the failover takes.

At Northwind Legal, scanned client contracts are the heart of the business and the firm accepts only a short outage, so zone redundancy in the primary region, plus a second region, is justified for that account. Test copies of data and reproducible logs can sit on LRS, since losing them costs only some work to regenerate. Apply the cheaper level to what you can recreate and the expensive level to what you cannot. Remember archive tier support from lesson 1: archive works with LRS, GRS and RA-GRS accounts, not with the zone-redundant options, so a plan that needs archive and ZRS needs two accounts.

### The same idea in Amazon S3

Most S3 storage classes already store data across at least three Availability Zones in a Region, so they work like ZRS by default. The exception is **S3 One Zone-IA**, which keeps data in one zone and is cheaper for data you can recreate. To copy to another Region, you create a **replication rule**: **Cross-Region Replication (CRR)** copies objects to a bucket in a different Region, and **Same-Region Replication (SRR)** to a bucket in the same Region (for example to keep a copy in a separate account). Both source and destination buckets need versioning. Replication is asynchronous, and by default it covers only objects written after the rule exists. Existing objects need **S3 Batch Replication**. **S3 Replication Time Control** is covered by a service-level agreement and replicates most objects in seconds, and 99.9 percent of them within 15 minutes.

### Putting a price on it

Cost is not only the monthly storage price per GB. Compare options by adding up storage in each tier, read and write operations, retrieval fees and, for geo-redundancy, the data transfer that copies to the second region. To estimate a saving, multiply the GB in each tier by its current price from the Azure or AWS pricing pages, subtract that from today's bill, and include the read and transaction costs of the new design. Always take prices from the current pricing page and put the date in your report.

### In practice

- Check and change the redundancy of an account:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs --query sku.name
az storage account update --name stcontracts01 --resource-group rg-docs --sku Standard_GRS
```

The first command prints the account's SKU, the name that combines its performance level and redundancy, for example `Standard_LRS`. The second asks Azure to change it to geo-redundant.

- Some conversions are done by request and take time, and an account with archived blobs has restrictions. Read the current conversion guidance before planning a change.
- To estimate a saving: multiply the GB in each tier by its price, compare before and after, and include read and transaction costs.

### Common mistakes

- Paying for geo-redundancy on data that can be recreated.
- Believing geo-redundancy gives instant failover with no data loss.
- Choosing redundancy by habit and not by recovery targets.
- Leaving out transaction and retrieval costs in a savings estimate.

### Key ideas

- Redundancy decides how many copies exist and how far apart. LRS survives drive and rack failures, ZRS a zone failure, GRS and GZRS a regional disaster.
- Replication within a region is synchronous. Replication to a second region is asynchronous, so a recent write can be lost.
- RA-GRS and RA-GZRS add read access to the secondary copy.
- Choose with RPO (data loss you accept) and RTO (downtime you accept), not by habit.
- In S3, replication rules (CRR and SRR) copy to another bucket and need versioning.
- Compare cost with storage, operations, retrieval and transfer all included, using current prices.

### Key terms

- **LRS, ZRS, GRS, GZRS**: Azure redundancy options, from one datacenter to multiple regions.
- **RA-GRS, RA-GZRS**: the geo options with read access to the secondary region.
- **RPO**: recovery point objective, the amount of data loss you accept.
- **RTO**: recovery time objective, the downtime you accept.
- **Replication rule**: an S3 rule that copies objects to another bucket.
