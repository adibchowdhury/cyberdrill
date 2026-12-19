# Module 43: Data Lifecycle, Tiering and Redundancy

Most stored data is written once and read rarely, yet it often sits in the most expensive tier for years. This module shows how to match data to the cheapest tier that still meets its needs, automate the moves with lifecycle rules, protect against accidental deletion, keep records for as long as the law requires, and choose a redundancy level with its cost in mind.

## Lesson 1: Access tiers: hot, cool and archive

Storage services price data by how often you expect to touch it. Frequently used data costs more to store and less to read. Rarely used data costs less to store and more to read.

### Key ideas
- Azure Blob Storage has four **access tiers**: **hot** (frequent access), **cool** (infrequent, kept at least 30 days), **cold** (rare, kept at least 90 days) and **archive** (almost never, kept at least 180 days).
- Colder tiers have a lower storage price per GB but a higher price to read, write and retrieve data. Check current prices on the Azure pricing page before you plan savings.
- **Archive is offline.** You cannot read an archived blob until you **rehydrate** it to hot, cool or cold. Standard priority rehydration can take up to 15 hours. High priority costs more and is usually faster for small blobs.
- Moving or deleting data before the minimum period ends triggers an **early deletion charge**.
- Amazon S3 has similar classes: **S3 Standard**, **S3 Standard-IA** (infrequent access), **S3 Glacier Instant Retrieval**, **S3 Glacier Flexible Retrieval** and **S3 Glacier Deep Archive**. **S3 Intelligent-Tiering** moves objects between access levels for you.
- The default tier of an Azure storage account (hot or cool) applies to blobs that have no tier set. You can also set the tier on each blob.

### In practice
- Change one blob's tier, then read the tier back:

```bash
az storage blob set-tier --account-name stcontracts01 \
  --container-name archive --name 2019/report.pdf --tier Cool --auth-mode login
az storage blob show --account-name stcontracts01 \
  --container-name archive --name 2019/report.pdf \
  --query properties.blobTier --auth-mode login
```

- The AWS equivalent copies the object into a new storage class:

```bash
aws s3 cp s3://docs-bucket/2019/report.pdf s3://docs-bucket/2019/report.pdf \
  --storage-class STANDARD_IA
```

- Before you choose a tier, look at what is stored: how big it is, how old it is and how often it is read.

### Common mistakes
- Archiving data that someone needs the same day. Rehydration takes hours.
- Ignoring minimum storage periods and paying early deletion fees.
- Moving millions of tiny files to a colder tier. Per-operation charges can cancel the saving.
- Choosing tiers without looking at real access patterns.

### Key terms
- **Access tier**: a price and availability level for stored data.
- **Rehydrate**: move an archived blob back to an online tier.
- **Early deletion charge**: a fee for removing data before the tier's minimum period.
- **Storage class**: the S3 name for an access tier.

## Lesson 2: Lifecycle management rules

Moving data by hand does not scale. A lifecycle rule tells the service to move or delete data automatically as it ages.

### Key ideas
- An Azure **lifecycle management policy** is a set of rules in JSON on the storage account. Each rule has a **filter** (blob type and optional name prefix or tags) and **actions**.
- Actions run on age: `tierToCool`, `tierToCold`, `tierToArchive` and `delete`, using `daysAfterModificationGreaterThan` or `daysAfterCreationGreaterThan`. Another option is days since last access, which needs **last access time tracking** turned on.
- The service evaluates policies about once a day, so a new rule can take up to 24 hours to take effect.
- In S3, a **lifecycle configuration** on a bucket does the same with **transitions** (move to another class) and **expiration** (delete).
- Use a **prefix** so the rule only touches the data you mean. A rule on the whole account that deletes after 30 days is a data-loss incident waiting to happen.
- Lifecycle rules are cost tools, not backups. Test a rule on a small prefix first.

{{visual:blob-tiering-lifecycle}}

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

```bash
az storage account management-policy create --account-name stcontracts01 \
  --resource-group rg-docs --policy @policy.json
```

- In S3, the same idea uses `aws s3api put-bucket-lifecycle-configuration` with a JSON file of transitions and expiration.

### Common mistakes
- Writing a delete rule without a prefix filter.
- Expecting the rule to act immediately.
- Forgetting that small objects may not save money after transition charges.
- Not checking the legal retention period before adding a delete action.

### Key terms
- **Lifecycle management policy**: rules that move or delete data by age.
- **Filter**: the part of a rule that selects which data it applies to.
- **Transition**: an S3 move to another storage class.
- **Expiration**: automatic deletion at a set age.

## Lesson 3: Versioning and soft delete

People delete and overwrite the wrong file. Versioning and soft delete let you undo it.

### Key ideas
- **Soft delete** keeps a deleted blob (or container) for a retention period you choose, from 1 to 365 days, so you can restore it. Until the period ends you still pay for the stored data.
- **Blob versioning** automatically keeps the previous version every time a blob is overwritten or deleted. You can restore or read any earlier version.
- In S3, **bucket versioning** keeps every version of an object. A delete adds a **delete marker** and the older versions stay. Once enabled, versioning can be suspended but not removed.
- Versions add up. Without a lifecycle rule that moves or removes old versions, the bill keeps growing.
- Redundancy does not replace these. If someone deletes a file, every copy is deleted (module 40).

### In practice
- Turn on blob soft delete for seven days and versioning:

```bash
az storage account blob-service-properties update --account-name stcontracts01 \
  --resource-group rg-docs --enable-delete-retention true --delete-retention-days 7 \
  --enable-versioning true
```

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

### Key terms
- **Soft delete**: a recoverable deletion held for a set time.
- **Versioning**: automatic retention of earlier versions of an object.
- **Delete marker**: the S3 placeholder that hides a deleted versioned object.
- **Current version**: the newest version a normal read returns.

## Lesson 4: Retention and legal hold

Some data must be kept, unchanged, for years. Retention controls make that a technical guarantee.

### Key ideas
- **Immutable storage** (also called WORM, write once read many) in Azure blocks changes and deletion of blobs for a set time.
- A **time-based retention policy** protects data for a fixed number of days. When it is locked, nobody, including the account owner, can shorten it.
- A **legal hold** protects data until the hold is cleared, with no fixed end date. It is used for investigations or litigation.
- S3 has **Object Lock** with a retention period or a legal hold. **Governance mode** lets users with a special permission override the lock. **Compliance mode** lets nobody override it, including the root account. Object Lock needs versioning.
- Choose the retention period from the rule you must meet (a regulation, a contract or company policy), not from a guess. Ask the records owner.
- Locking is hard to reverse. Test with an unlocked policy first.

### In practice
- Add a container-level retention policy of seven years (2,555 days is about seven years; confirm the exact rule with legal):

```bash
az storage container immutability-policy create --account-name stcontracts01 \
  --container-name records --period 2555
```

- Set a legal hold with a tag:

```bash
az storage container legal-hold set --account-name stcontracts01 \
  --container-name records --tags case2026
```

- Document who may place and clear holds.

### Common mistakes
- Locking a policy before testing it, then discovering it covers data you meant to delete.
- Mixing up a retention policy with a lifecycle delete rule that conflicts with it.
- Using immutable storage for ordinary files that have no retention requirement.
- Forgetting that data under retention still costs storage money.

### Key terms
- **WORM**: write once, read many. Data cannot be changed or deleted for a period.
- **Retention policy**: a fixed minimum time to keep data.
- **Legal hold**: protection with no end date until cleared.
- **Object Lock**: the S3 feature that provides retention and legal hold.

## Lesson 5: Redundancy options and cost comparison

Redundancy decides how many copies of your data exist and where. More protection costs more.

### Key ideas
- **LRS** (locally redundant storage) keeps three copies in one datacenter in one region. It is the cheapest and does not survive the loss of that datacenter.
- **ZRS** (zone-redundant storage) spreads copies across three availability zones in one region.
- **GRS** (geo-redundant storage) keeps LRS in the primary region and copies the data asynchronously to a secondary region. **GZRS** uses ZRS in the primary region plus a secondary region. The **RA** versions (RA-GRS, RA-GZRS) add read access to the secondary copy.
- Geo-replication is asynchronous, so a recent write may not yet exist in the secondary region when a failure happens.
- In S3, classes such as Standard already store across at least three zones. **Cross-Region Replication** and **Same-Region Replication** copy objects to another bucket by rule. Both buckets need versioning.
- Decide with two numbers: how much data you can afford to lose (RPO) and how long you can be down (RTO). Test data and logs usually need less redundancy than customer records.
- Check prices on the current Azure and AWS pricing pages before putting savings in a report.

### In practice
- Check and change the redundancy of an account:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs --query sku.name
az storage account update --name stcontracts01 --resource-group rg-docs --sku Standard_GRS
```

- Some conversions are done by request and take time. Read the current conversion guidance before planning a change.
- To estimate a saving: multiply the GB in each tier by its price, compare before and after, and include read and transaction costs.

### Common mistakes
- Paying for geo-redundancy on data that can be recreated.
- Believing geo-redundancy gives instant failover with no data loss.
- Choosing redundancy by habit and not by recovery targets.
- Leaving out transaction and retrieval costs in a savings estimate.

### Key terms
- **LRS, ZRS, GRS, GZRS**: Azure redundancy options, from one datacenter to multiple regions.
- **RPO**: recovery point objective, the amount of data loss you accept.
- **RTO**: recovery time objective, the downtime you accept.
- **Replication rule**: an S3 rule that copies objects to another bucket.
