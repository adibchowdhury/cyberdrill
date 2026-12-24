# Module 40: Storage Accounts and Object Storage

Almost every cloud workload keeps data somewhere: scanned contracts, application logs, website images, backups. Object storage is the cloud's general-purpose answer, and it is also the service behind many "we leaked customer files" headlines. This module explains the three kinds of storage, how an Azure storage account and an Amazon S3 bucket are organised, what the redundancy options (LRS, ZRS, GRS) really protect against, and how to create, fill and choose storage in practice.

## Lesson 1: Object, file and block storage

The human resources team at a company has years of scanned contracts, thousands of PDF files, and the office file server that holds them is nearly full. They ask you to move them to the cloud. Before you can choose a service, you need to know that cloud providers sell storage in three different shapes, and that the right one depends on how the data will be used. Pick the wrong shape and you get a system that is slow, expensive or impossible to use. By the end of this lesson you should be able to explain what block, file and object storage are, say which one fits a given job, and recognise why the contracts in this module's example belong in object storage.

### Block storage: a disk you attach to a machine

Think of the hard disk inside a computer. The operating system sees a long run of fixed-size **blocks** of space, writes a file system onto them (NTFS on Windows, ext4 or XFS on Linux), and then stores files and folders in that file system. **Block storage** in the cloud is the same thing delivered as a service: a virtual disk that is attached to a virtual machine, which formats it and uses it as a local drive. In Azure these are **managed disks**; in AWS they are **Amazon EBS** volumes (Elastic Block Store).

Block storage is fast and supports the small, frequent, in-place changes that an operating system or a database makes: changing a few bytes in the middle of a file, thousands of times a second. The trade-off is that a disk normally belongs to one machine at a time, and it only exists as a drive letter or mount point on that machine. You cannot hand it to a web browser or open it from a phone. Virtual machine disks are covered in module 21.

### File storage: a shared folder

Office workers know the other shape well: a network drive such as `\\fileserver\hr`, or a folder mounted on a Linux server. **File storage** presents a shared file system over a network protocol, usually **SMB** (common with Windows) or **NFS** (common with Linux). Many machines can open the same folders at the same time, and the system takes care of things such as locking a file while someone edits it. Azure calls its service **Azure Files**, and AWS has **Amazon EFS** for Linux (module 41 covers them). Choose file storage when people or programs expect folders and a mounted drive, for example when you move an old application that reads `D:\reports`.

### Object storage: named objects fetched over the web

**Object storage** works differently, and it is the shape of this module. There is no disk to format and no real folder tree. You store an **object**, which is the file's bytes together with **metadata** (information about the data such as its type, size and any labels you add) and a unique name. You read it back by asking for that name over HTTPS, the same protocol your browser uses for websites. An object for one of the HR scans could live at:

```text
https://stcontracts01.blob.core.windows.net/scans/2026/hr-001.pdf
```

Read the address from left to right: `stcontracts01` is the storage account, `blob.core.windows.net` shows that this is Azure Blob Storage, `scans` is a container, and `2026/hr-001.pdf` is the name of the object. The slash in the name looks like a folder, but in object storage it is only a character in the name; later lessons return to this. In AWS the equivalent service is **Amazon S3** (Simple Storage Service), where the group is called a **bucket**.

Object storage is designed for large amounts of data that is written once and read many times: documents, photographs, videos, backups, log files and the raw material for data analysis. It scales to petabytes without you planning disks, it keeps several copies of everything automatically, and you pay for what you store and read. Because every object has a web address, an application can fetch data directly, without a server mounting anything.

### Why you cannot swap one for another

The limits of object storage follow from how it works. You cannot change part of an object in place. To edit one line of a text file you normally upload a whole new version, so a database that updates tiny pieces of its files all day would be slow and unsupported. There is also no file locking in the sense that SMB shares provide, so two people editing the same object do not get a warning. And because objects are reached by URL, access control matters from the first day: a storage account that is open to the internet by mistake is a common cause of data leaks.

The table puts the three side by side:

| | Block | File | Object |
| --- | --- | --- | --- |
| How it is used | A disk attached to one machine | A shared folder many machines mount | Named objects fetched over HTTPS |
| Typical use | Operating system, databases | Shared team folders, lift-and-shift applications | Documents, images, backups, logs, data lakes |
| Azure | Managed disks | Azure Files | Blob Storage |
| AWS | EBS | EFS (and FSx) | S3 |

### Choosing for the HR contracts

Apply the questions to the HR request. Will a server mount the scans as a drive? No: staff and applications open individual documents. Will the files be edited in place many times a day? No: a signed contract is scanned once and then rarely changes. Is the total large and growing? Yes. Does it need to be cheap for years? Yes. Those answers point to object storage. The rest of this module builds that choice into a working design, and lesson 5 returns to the same request to check each decision against it.

### In practice

- A new request arrives: a vendor wants its application to write 50 GB of log files each night and read them back in the morning. Application writes whole files and reads them by name, so object storage fits. The same vendor also wants the application's database files placed there; you explain that a database needs block storage, and put the database on a managed disk.
- To see what a subscription already holds, list the Azure storage accounts and the S3 buckets:

```bash
az storage account list --query "[].{name:name, kind:kind, sku:sku.name}" --output table
aws s3 ls
```

The first command asks Azure for every storage account and uses a `--query` expression to show only the name, the kind (for example `StorageV2`) and the SKU, which is the redundancy and performance choice such as `Standard_ZRS`. The second lists the buckets in the AWS account you are signed in to.

### Common mistakes

- Using object storage as a network drive and expecting file locking and instant partial edits.
- Putting a database on object storage.
- Treating the object URL as secret. A URL is a name, not a password.
- Choosing a storage type by habit instead of by how the data is used.

### Key ideas

- Block storage is a disk for one machine, file storage is a shared folder, and object storage is named objects fetched over HTTPS.
- An object is data plus metadata plus a name; it is replaced as a whole, not edited in place.
- Object storage suits large, write-once, read-many data, and does not suit databases or operating system disks.
- Objects have web addresses, so access control has to be designed from the start.

### Key terms

- **Block storage**: raw disk volumes attached to a VM.
- **File storage**: shared folders over SMB or NFS.
- **Object storage**: named objects with metadata, fetched over HTTPS.
- **Object**: the stored data plus its metadata and name.
- **Metadata**: information about the data, such as its type, size or labels.

## Lesson 2: Storage accounts and containers or buckets

Once you know that the HR scans belong in object storage, the next job is to create the place that holds them. In Azure that place is a storage account, and in AWS it is an S3 bucket. This lesson explains how each is organised, which choices you make when you create one, and why those choices matter so much: the settings on the top-level resource decide who can reach the data, how it is protected and what it costs. Throughout the lesson we build the HR example, an account called `stcontracts01` in resource group `rg-docs`.

### The Azure hierarchy: account, container, blob

A **storage account** is the top-level Azure resource for storage. It is a pool of storage with its own name, its own web address and its own settings, and everything you store lives inside one. Its name becomes part of the address, so the rules are strict: 3 to 24 characters, only lowercase letters and numbers, and unique across all of Azure, not just in your subscription. `stcontracts01` follows them; `HR-Contracts` would be refused for its capital letters and hyphen.

The storage account is not only for blobs. The same account can hold **blobs** (objects), **file shares** (module 41), **queues** and **tables**, each reached through its own address: `stcontracts01.blob.core.windows.net` for blobs, `stcontracts01.file.core.windows.net` for files, and so on. That is why it is called a storage account and not a blob account. Redundancy and several other settings are shared by everything in the account, so Microsoft's advice is to use separate accounts for data with different needs.

Inside a storage account you create **containers**. A container is a group of blobs, a little like a top-level folder, and it is the level at which you set a few access rules. Inside a container you store **blobs**. There are no real nested folders in a standard account: a blob called `2026/hr-001.pdf` has a name that contains a slash, and tools such as the portal display the slash as if there were a folder `2026`. This is a naming convention that helps you find things, not a directory you can set permissions on. An account can turn on a **hierarchical namespace**, which provides real directories for big data analysis, but that is a separate feature chosen when the account is created.

### Account types and performance

When you create the account you choose its type, and you cannot change the type afterwards; you would have to create a new account and copy the data. The type for nearly every case is **Standard general-purpose v2**, which supports blobs, files, queues and tables and all the redundancy options. **Premium** account types use solid-state drives to give consistently low delay for workloads with many small, fast operations, and they cost more per gigabyte. Premium block blob accounts, for instance, suit applications with very high transaction rates. For archives of scanned contracts, Standard is the right choice, and choosing Premium would only add cost.

Older account types exist, such as general-purpose v1 and the legacy Blob Storage account. Microsoft is retiring them and advises upgrading to general-purpose v2, so do not create them for new work.

### Access tiers: paying for how often you read

Within a standard account, each blob has an **access tier**, which trades the price of storing data against the price of reading it. **Hot** has the highest storage price and the lowest access price, for data used all the time. **Cool** is cheaper to store and dearer to read, meant to stay for at least 30 days. **Cold** goes further, with a recommended minimum of 90 days. **Archive** is the cheapest to store, but the data is offline: it cannot be read until you restore it, which can take hours, and it should stay for at least 180 days. Deleting, overwriting or moving a blob to another tier before the minimum period has passed can cost an early deletion charge. A new blob goes into the account's default tier, usually Hot, unless you say otherwise. Lesson 4 shows how to move data between tiers automatically.

### The AWS equivalent

In AWS the top-level object is the **bucket**. Bucket names must be unique across all AWS accounts in a partition, and they appear in the web address, so the same advice applies: choose carefully and avoid names that reveal company or data. The things inside are **objects**, each identified by a **key**, which is its full name such as `2026/hr-001.pdf`. As in Azure, the slash is just part of the key. There is no separate "account" resource for storage. S3 offers **storage classes** that play the part of access tiers, with S3 Standard for frequent access and several cheaper classes for infrequent access and archives.

### Settings you decide at creation

A handful of settings on the account or bucket matter more than the rest. Some can be changed later and some cannot, and a wrong guess about public access or region is expensive to repair, so decide them deliberately every time, with the requirement in front of you, and write the choices into the ticket:

| Setting | What it controls |
| --- | --- |
| Region | Where the data physically lives, which affects delay, cost and legal rules |
| Redundancy | How many copies, and across what (lesson 3) |
| Public access | Whether anyone on the internet can be allowed to read blobs without signing in |
| Minimum TLS version | The oldest version of the encryption protocol on the connection that is accepted |
| Network access | Which networks may connect (module 42) |
| Default access tier | Where new blobs start: Hot, Cool or Cold |
| Tags | Owner and cost centre, so the bill can be traced (module 7) |

Encryption of stored data is on by default in both services, so you do not turn it on; module 42 covers how it works and how to manage the keys.

### Creating the HR account

The commands below create the resource group, the account with the safe settings and a container. Read the options as you go:

```bash
az group create --name rg-docs --location uksouth
az storage account create --name stcontracts01 --resource-group rg-docs \
  --location uksouth --sku Standard_ZRS --kind StorageV2 \
  --allow-blob-public-access false --min-tls-version TLS1_2 \
  --tags owner=hr costcentre=1042
az storage container create --account-name stcontracts01 --name scans --auth-mode login
```

`--sku Standard_ZRS` picks the performance level (Standard) and the redundancy (zone-redundant). `--kind StorageV2` is general-purpose v2. `--allow-blob-public-access false` forbids anonymous reads on the whole account, and `--min-tls-version TLS1_2` refuses old, weak connections. `--auth-mode login` on the last line makes the command use your Entra ID sign-in instead of an account key, which lesson 4 explains. The AWS equivalent creates a bucket and then blocks public access on it:

```bash
aws s3 mb s3://stcontracts01-example --region eu-west-2
aws s3api put-public-access-block --bucket stcontracts01-example \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

`aws s3 mb` ("make bucket") creates the bucket in the chosen region. The four settings in the second command are S3 Block Public Access, which together stop the bucket from being made public through access lists or policies.

### In practice

- A colleague wants one account for all departments' files "to keep it simple". You explain that redundancy, network rules and the bill are set per account, so HR's confidential contracts and the marketing team's public images would share security settings and a single cost line. You create `stcontracts01` for HR only, with tags that name its owner.
- A creation command fails with a message that the name is not available. The name is already used somewhere in the world: choose a different one, for example by adding a short random suffix, and check the length and characters first.
- After creation, check the settings with `az storage account show --name stcontracts01 --resource-group rg-docs` and look at `allowBlobPublicAccess` and `minimumTlsVersion` in the output.

### Common mistakes

- Picking a name that is taken, or one that reveals the company or the data inside.
- Creating one account for everything. Separate accounts for different owners, environments and security needs are easier to secure and to bill.
- Leaving anonymous (public) access allowed "for now".
- Forgetting tags, then not knowing whose data it is.

### Key ideas

- A storage account is the top-level Azure resource; its name is globally unique, 3 to 24 lowercase letters and numbers.
- Containers group blobs; slashes in a blob name only look like folders unless the hierarchical namespace is on.
- Use Standard general-purpose v2 unless you have a clear need for Premium; the type cannot be changed later.
- Access tiers (Hot, Cool, Cold, Archive) trade storage price against access price and have minimum storage periods.
- In AWS the bucket and its objects with keys play the same roles, with storage classes in place of tiers.
- Region, redundancy, public access, TLS version, network access and tags are decided at creation.

### Key terms

- **Storage account**: the Azure resource that holds blobs, files, queues and tables.
- **Container**: a group of blobs inside a storage account. The S3 equivalent of the group is the **bucket**.
- **Blob**: an object in Azure Blob Storage.
- **Access tier**: the hot, cool, cold or archive setting that sets storage and access prices.
- **Hierarchical namespace**: an optional feature that gives a storage account real directories.

## Lesson 3: Redundancy options: LRS, ZRS, GRS

Hardware fails. A disk wears out, a server loses power, a data centre floods, and very rarely an entire region has an outage. A storage service that kept only one copy of the HR contracts would lose them at the first of these events, so cloud storage always keeps several copies. What you choose is where those copies live, and that decision, called **redundancy**, sets both how big a failure your data survives and how much you pay. This lesson explains the four main options, what each one protects against, what none of them protect against, and how to match the choice to a requirement.

### Copies in one place: LRS

**Locally redundant storage (LRS)** is the simplest option. Azure keeps three copies of your data in one data centre in the region you chose, spread across different drives, servers and racks. If a disk or a rack fails, the data is still there and Azure repairs the missing copy. Microsoft states a durability of at least eleven nines (99.999999999%) of objects over a year for LRS.

LRS is the cheapest option, and its limit is in the name: everything is in one building. A fire, a flood or a long power problem in that data centre can destroy or block all three copies. It is a reasonable choice for data that can be recreated, for development work, or when rules require the data to stay in one site. It is not what you pick for the only copy of signed contracts.

### Copies in several zones: ZRS

Module 4 introduced availability zones: physically separate locations inside one region, each with independent power, cooling and networking. **Zone-redundant storage (ZRS)** writes your data to three or more zones in the primary region. A write is confirmed only after the data has reached all of the zones that are available, which is called **synchronous** replication. If one zone is lost, the data remains readable and writable. ZRS gives at least twelve nines of durability and protects against the loss of a whole data centre, at a higher price than LRS. It does not protect against the loss of the whole region, because all the copies are still in it.

### Copies in two regions: GRS and GZRS

For a regional disaster you need a second region. **Geo-redundant storage (GRS)** keeps three LRS copies in the primary region and then copies the data to a **secondary region**, hundreds of miles away, where it again holds three copies. The secondary is the **paired region** that Azure assigns to your primary region; you cannot choose it. **Geo-zone-redundant storage (GZRS)** is the same, except the primary region uses ZRS, so it survives both a zone loss and a regional loss. Both are designed for at least sixteen nines of durability.

The copy to the secondary region is **asynchronous**: Azure confirms your write once it is safely in the primary region and sends it to the secondary afterwards. So the secondary is slightly behind. If the primary region fails for good, writes made in the last few minutes may be lost. The gap between the latest write and the last one that reached the secondary is called the **recovery point objective (RPO)**.

Two more things about the second region. With plain GRS and GZRS, your applications cannot read the secondary copy while the primary is healthy or even during an outage, unless Microsoft or you start a **failover**, which makes the secondary the new primary. If you need to read from the secondary at any time, you choose the read-access variants, **RA-GRS** and **RA-GZRS**. They expose a second address, `stcontracts01-secondary.blob.core.windows.net`, that applications can read from.

The visual below shows the copies for each option. Follow where the three copies sit for LRS, how they spread across zones for ZRS, and which options add a copy in the second region.

{{visual:storage-redundancy-copies}}

### Matching the choice to the failure

| Option | Copies | Survives a failed disk or rack | Survives a lost data centre or zone | Survives a lost region |
| --- | --- | --- | --- | --- |
| LRS | 3 in one data centre | Yes | No | No |
| ZRS | 3 or more across zones | Yes | Yes | No |
| GRS | 3 in primary, 3 in secondary | Yes | Yes (a failover is needed to write again) | Yes, after failover |
| GZRS | zones in primary, 3 in secondary | Yes | Yes | Yes, after failover |

Choose by asking what failure the business must survive and how much a loss would cost. "We must keep working if a data centre goes down" means ZRS or better. "We must be able to recover if the whole region is lost" means GRS or GZRS, and you should agree how much recent data the business can afford to lose. A requirement written in the ticket, such as "survive the loss of a data centre", maps directly onto a row of the table, so quote it in your answer.

Not every option exists everywhere. ZRS and GZRS need a region with availability zones, and GZRS also needs a paired region. There is also a restriction that matters for archives: the **Archive** access tier from lesson 2 is not supported on ZRS, GZRS or RA-GZRS accounts, only on LRS, GRS and RA-GRS. If a design needs both zone redundancy and archived data, it needs a different plan, such as keeping the data in Cool or Cold, which allow every redundancy option.

### What redundancy does not protect

All the copies are kept identical. If someone deletes a blob, or an application overwrites a contract with an empty file, that change is copied to every replica at once. Microsoft's documentation says it directly: redundancy protects against hardware failure, not against data-modifying operations. Protection from mistakes and attacks needs other features: soft delete, versioning, immutable storage (lesson 4) and backups (module 45). People who treat GRS as a backup find this out at the worst moment, usually when an automated clean-up script deletes the wrong folder and both regions obediently delete it too.

### Amazon S3

S3 Standard automatically stores each object across at least three availability zones in the region, so it behaves like ZRS by default. S3 One Zone-IA is a cheaper class kept in a single zone, similar in spirit to LRS. To get a copy in another region you turn on **Cross-Region Replication**, which you configure per bucket, and it too is asynchronous. The same warning applies as in Azure: replication to another region protects against losing a region, not against deleting an object, so S3 also offers versioning and object lock for that purpose. When a requirement says "survive the loss of a data centre", S3 Standard already meets it in a single region, which is one reason the answer to the same ticket differs between the two providers.

### In practice

- Check what an account uses now, and change it when the requirement changes:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "{sku:sku.name, primary:primaryLocation, secondary:secondaryLocation}"
az storage account update --name stcontracts01 --resource-group rg-docs --sku Standard_GZRS
```

The first command prints the redundancy (the SKU, such as `Standard_ZRS`), the primary region and, for geo-redundant accounts, the secondary region. The second asks to change the account to GZRS. Some changes between redundancy types are made as a live conversion that takes time, and some need a manual migration, so check the documentation for the pair you are moving between before promising a date.

- A manager asks whether the HR contracts need GRS. You ask the real question: must the contracts remain readable if the UK South region is lost for days? If the answer is no, ZRS is enough and costs less.

### Common mistakes

- Believing LRS means the data cannot be lost. It means one site.
- Assuming redundancy is a backup. A deleted blob is deleted in every copy.
- Choosing GRS for everything without asking what the business needs or what it costs.
- Planning to archive data in an account that uses ZRS or GZRS.

### Key ideas

- LRS keeps three copies in one data centre, ZRS spreads copies across zones, and GRS and GZRS add an asynchronous copy in a paired region.
- Each step up survives a bigger failure and costs more per gigabyte.
- Geo-replication is asynchronous, so recent writes can be lost in a regional disaster; RA-GRS and RA-GZRS allow reading the secondary.
- The Archive tier needs LRS, GRS or RA-GRS.
- Redundancy protects against hardware and facility failure, not deletion or overwriting.
- S3 Standard spreads copies across zones by default; another region needs Cross-Region Replication.

### Key terms

- **LRS, ZRS, GRS, GZRS**: the redundancy levels, from one data centre to a second region.
- **Availability zone**: a physically separate data centre inside a region.
- **Paired region**: the secondary region that GRS replicates to.
- **Asynchronous replication**: the copy is made after the write is confirmed, so it can lag.
- **Failover**: switching the secondary region to become the primary.

## Lesson 4: Uploading and managing data

The storage account `stcontracts01` now exists and is private, but it is empty and nobody can use it yet. The daily work of a storage administrator is moving data in and out, deciding who is allowed to do that, and stopping the bill and the risk from growing unnoticed. This lesson covers those three jobs in order: getting data in, controlling access to it, and managing it over time with tiers, lifecycle rules, soft delete and immutable storage. The example is the HR team's scanned contracts, which must be kept for seven years and are rarely read after the first month.

### Getting data in

There are several ways to upload, and they suit different amounts of data. The Azure portal and **Azure Storage Explorer**, a free desktop app, are fine for a handful of files. The command line tools suit scripts. **AzCopy** is Microsoft's command line utility for copying large amounts of data to and from storage; it runs transfers in parallel and can resume after a failure. AWS has `aws s3 cp` to copy one file and `aws s3 sync` to make a folder and a bucket match. Applications upload with an SDK, a software library for a programming language.

Large files are not sent in one piece. The tools cut them into blocks, send several blocks at once and assemble the object at the end, which is why a failed transfer can usually be resumed instead of restarted. For the HR example, an administrator can upload one scan like this:

```bash
az storage blob upload --account-name stcontracts01 --container-name scans \
  --name 2026/hr-001.pdf --file ./hr-001.pdf --auth-mode login
```

The command sends the local file `hr-001.pdf` into the `scans` container and gives the blob the name `2026/hr-001.pdf`. The last option is the important one: `--auth-mode login` tells the tool to authenticate as the person who signed in with `az login`, using their Microsoft Entra ID identity, and not an account key. The next section explains why that matters.

### Controlling who may read and write

There are three common ways to authorise access to blob data, and they differ greatly in safety.

The first is **identity-based access with Azure RBAC**, the role-based access control you met in module 11. You assign a user, group or managed identity (module 14) a role on the storage account, container or subscription. The roles that cover blob data have "Data" in the name: **Storage Blob Data Reader** can read blobs, **Storage Blob Data Contributor** can read, write and delete them, and **Storage Blob Data Owner** adds control over access settings. This is the method to prefer, because each person has their own identity, access can be removed in one place, and the sign-in log shows who did what.

A trap catches many beginners here. Roles such as Owner or Contributor on the subscription control the storage account as a resource: they let you create it, change its settings and delete it. They do not by themselves let you read the files inside when you use Entra ID sign-in, because that needs a data role. A person who can see the account in the portal but gets an `AuthorizationPermissionMismatch` error when uploading usually has the right sign-in and the wrong role, and the fix is to assign Storage Blob Data Contributor, not a bigger resource role.

The second method is the **account key**: a long secret that gives complete control over everything in the account to anyone who holds it, with no way to tell who used it. Treat it like a root password: do not paste it in chat or code, and prefer to turn off its use where you can. The third is the **shared access signature (SAS)**, a link carrying a signed token that grants limited access to chosen blobs for a limited time, such as "read this one file until Friday". It is safer than handing out a key, and module 42 covers it. In AWS the same split exists between IAM identities and policies on one side and long-lived access keys on the other.

### Choosing tiers and moving data automatically

Remember the access tiers from lesson 2. A scan that is read daily in its first month and almost never afterwards should not stay in Hot for seven years. You can move a blob by hand, but for thousands of files you use a **lifecycle management policy**. It is a set of rules held in the account, each rule with a filter (which blobs, for example those whose names begin with `2026/`), a condition based on age, and an action such as moving to a cooler tier or deleting. For the HR scans, a sensible set is: move to Cool 30 days after the last change, to Cold after 90 days, and delete after seven years once the retention period has passed.

Two details are worth knowing. Azure runs the policy periodically and a new or changed policy can take up to 24 hours to take effect, so it is not instant. And a policy mainly moves blobs to a cooler tier or deletes them (with last-access tracking turned on it can also move a blob from Cool back to Hot when it is read); it cannot rehydrate an archived blob, and tiering applies only to block blobs and not to Premium block blob accounts. Remember too the limit from lesson 3: the Archive tier is not available on accounts with ZRS or GZRS, so on the HR account the cooler end of the scale is Cold, unless the design is changed to use a redundancy level that supports Archive. S3 has the same idea under the name lifecycle configuration, with rules that transition objects between storage classes and expire them.

### Protecting against mistakes

Redundancy does not help when someone deletes the wrong file, so storage provides separate protections. **Soft delete** keeps a deleted blob, or a deleted container, recoverable for a number of days you choose, like a recycle bin. **Versioning** keeps earlier versions of a blob when it is overwritten, so you can go back to yesterday's version. Both cost storage for the copies they hold, and both should be on for important data.

For records that the law says must not be changed, there is **immutable storage**. With a time-based retention policy, blobs can be created and read but not changed or deleted until the period ends, and a legal hold does the same until it is removed. This stops everyone, including administrators and attackers who have stolen an administrator's credentials. A new time-based policy starts unlocked, so you can change or delete it while you test. Once you lock it, it cannot be deleted or shortened, so lock it only when the period is final. Immutable containers also block the delete action of lifecycle rules until the retention period has passed.

### In practice

- Give the HR group access to the scans. Assign **Storage Blob Data Contributor** to the HR security group on the `stcontracts01` account, then ask a team member to upload with `--auth-mode login`. If the upload fails with `AuthorizationPermissionMismatch`, check that the role is assigned at a scope that includes the account, and allow a few minutes for new role assignments to take effect.
- List the contents and download a copy, again with sign-in authentication:

```bash
az storage blob list --account-name stcontracts01 --container-name scans \
  --auth-mode login --output table
az storage blob download --account-name stcontracts01 --container-name scans \
  --name 2026/hr-001.pdf --file ./copy.pdf --auth-mode login
```

- The S3 equivalents copy a file up and list a prefix:

```bash
aws s3 cp ./hr-001.pdf s3://stcontracts01-example/2026/hr-001.pdf
aws s3 ls s3://stcontracts01-example/2026/
```

- A developer sends you an account key "so the upload script works". Do not accept it: create a managed identity for the script, give it Storage Blob Data Contributor on the container, and let it sign in with its identity.

### Common mistakes

- Sharing the account key in chat or code so people can "just upload".
- Granting Owner and expecting data access to follow.
- Uploading everything to the hot tier forever.
- Setting a locked retention policy on test data, which then cannot be removed.

### Key ideas

- Upload with the portal, Storage Explorer, `az`, AzCopy or `aws s3`; large files are sent in parallel blocks and can be resumed.
- Prefer Entra ID identities with data roles such as Storage Blob Data Contributor; account keys give unlimited, untraceable access.
- Owner on the subscription does not grant access to blob data.
- Lifecycle rules move blobs to cooler tiers and delete them by age, but take up to 24 hours to apply and cannot rehydrate archives.
- Soft delete and versioning recover from mistakes; immutable storage prevents changes for a fixed period.

### Key terms

- **RBAC data role**: a role that grants access to the data in a storage account, not only the resource.
- **Account key**: a shared secret that gives full access to a storage account.
- **Shared access signature (SAS)**: a signed link that gives limited access for a limited time.
- **Lifecycle rule**: an automatic move or delete of blobs by age.
- **Soft delete**: a recycle bin for deleted blobs.
- **Immutable storage**: storage that cannot be changed or deleted until a retention period ends.

## Lesson 5: Choosing a storage type

A request rarely arrives as "please create a zone-redundant general-purpose v2 account with a lifecycle rule". It arrives as a sentence from a person: "HR needs somewhere to keep scanned contracts for seven years." Your job is to turn that sentence into a design you can build, defend and hand over. This lesson gives you a short method for doing that, using the HR request as the worked example, and ties together everything in the module: the three storage shapes, the account settings, redundancy, tiers, access and protection. The result is a design that a reviewer can follow from the ticket to each setting.

### Start from how the data is used

The first question is what kind of access the data needs, because that picks the shape of storage from lesson 1. Does a server need the data as a drive letter or mount point? Then it is block storage on a disk, or file storage if many machines share it. Do people or applications fetch whole files by name over the web? Then it is object storage. For the HR request, people open individual scans and nothing mounts a drive, so the answer is object storage in a storage account.

### Ask the requirement questions

Next, turn the request into facts by asking a fixed set of questions. Write the answers down; you will need them to justify each choice.

| Question | HR contracts answer |
| --- | --- |
| How much data, and how fast will it grow? | About 2 TB now, growing by a few GB a month |
| How often is it read, and by whom? | Often in the first month, then rarely; only HR staff |
| How fast must it open? | A few seconds is fine; it is not an application's live data |
| How long must it be kept? | Seven years |
| What must it survive? | The loss of one data centre, as the ticket states |
| Who must not see it? | Everyone outside HR; no public access |
| Where may it live? | The UK, for legal reasons |
| May it be changed or deleted early? | No: legal records |

The figures here are examples for the exercise; in real work you take them from the person who made the request, and you ask again if an answer is vague. "Rarely" means once a year to some people and once a day to others, and the difference decides whether a cold tier saves money or costs more in read charges. Do not start building until every row has an answer, because a missing row, such as the retention period, is exactly the kind of gap that forces a rebuild later.

### Turn the answers into settings

Each answer maps to a setting you already know. The paragraphs below take them in order, and the reason for each is as important as the setting itself.

The **shape and type** come first: object storage in a Standard general-purpose v2 account. Premium would add cost for speed that scanned documents do not need. The **region** is UK South, to satisfy the legal rule about location.

For **redundancy**, the requirement says to survive the loss of a data centre, which lesson 3 maps to ZRS. Nothing says the contracts must survive the loss of a whole region, so GRS would cost more than the stated need. If the business later asks for protection against a regional disaster, you can change to GZRS.

The **access tier** follows the read pattern. Reads fall sharply after the first month, so new blobs start in Hot, then a lifecycle rule moves them to Cool and later Cold. Here you must apply the limit from lessons 2 and 3: the Archive tier does not work on ZRS accounts, so a plan that says "ZRS and Archive" cannot be built. Cold is the coolest tier available to this design, and it keeps the data online so an auditor can open a contract in seconds. If the business insisted on Archive, you would have to choose LRS or GRS and explain that this trades zone redundancy for cheaper storage and hours of delay to read.

**Access** is private: public access is off, the HR group gets the Storage Blob Data Contributor role, and no one holds the account key. Network limits and encryption keys are covered in module 42. For **protection**, turn on soft delete and versioning, because redundancy will not recover a deleted file. Because the law says the records must not be altered, add an immutable time-based retention policy of seven years, tested first on a throw-away container, as locked policies cannot be undone. Finally, add **tags** such as `owner=hr` and `costcentre=1042` so the bill can be traced to the team.

### Check the result against the requirement

A design is not finished until you have confirmed the live resource matches it. One command can show the main settings:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "{sku:sku.name, publicBlobAccess:allowBlobPublicAccess, tls:minimumTlsVersion, tags:tags}"
```

Read the output line by line against your table: the `sku` should read `Standard_ZRS`, `publicBlobAccess` should be `false`, `tls` should show `TLS1_2`, and the tags should name the owner and cost centre. A mismatch means the creation step did not do what you intended, and it is better to catch that now than when an auditor does. Repeat the check after any later change to the account, because settings drift when several people have access to the portal.

### Write down the decision

The last step is the one people skip. In the ticket, record the requirement, the design and the reason for each main choice in plain sentences: "ZRS because the ticket requires surviving the loss of a data centre; GRS was not chosen because no regional requirement was given and it costs more; no Archive tier because it is not supported with ZRS; Cold after 90 days to reduce cost while keeping contracts readable." A reviewer can then agree or challenge a specific reason, and the person who inherits the account in two years knows why it looks as it does.

### When the request changes

Requests change, and a good design allows for it. A different redundancy level can usually be applied to an existing account, though it may need a live conversion that takes time. The account type cannot be changed, so a wrong type means a new account and a copy. Tiers move by lifecycle rule at any time. Retention locks cannot be shortened. Knowing which choices are easy to change and which are not tells you where to be careful before you click Create.

### In practice

- A manager asks for "the cheapest option" for the HR scans. You answer with the table above: the cheapest account is LRS in Cool or Archive, but it fails the requirement to survive a data centre loss. The cheapest design that meets the requirement is ZRS with a lifecycle rule to Cool and then Cold, and you show the difference in cost using the Azure pricing calculator instead of guessing figures.
- A reviewer asks why the account is not GZRS. You point to the ticket: the requirement named a data centre, not a region, and note that the choice can be changed later if the business changes the requirement.
- An auditor asks to read a six-year-old contract. Because it is in Cold, it opens in milliseconds, with a small per-read charge. In an Archive design you would first have had to rehydrate it, which can take up to 15 hours.

### Common mistakes

- Choosing Premium because it sounds better.
- Choosing the cheapest option without checking the retention or recovery need.
- Forgetting that archived blobs take hours to restore before they can be read, and that Archive is not available with ZRS or GZRS.
- Skipping the explanation. "ZRS because the ticket says to survive a data centre loss" is a complete answer.

### Key ideas

- Start from how the data is used, then collect the requirements: size, access pattern, speed, retention, survival, who may see it, location and change rules.
- Map each answer to a setting: type, region, redundancy, tier, access, protection and tags.
- Choose the cheapest tier that meets the access pattern and the redundancy that matches the impact of the loss.
- Archive cannot be combined with ZRS or GZRS, so check that the pieces of a design fit together.
- Verify the live account against the design, and record the reasons in the ticket.

### Key terms

- **Access pattern**: how often, how fast and by whom data is read or changed.
- **Retention period**: how long the data must be kept.
- **Private by default**: no access until it is deliberately granted.
- **Rehydration**: bringing an archived blob back to an online tier so it can be read.
- **Requirement**: a stated need, such as surviving the loss of a data centre, that a design must meet.
