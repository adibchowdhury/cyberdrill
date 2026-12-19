# Module 40: Storage Accounts and Object Storage

Almost every cloud workload keeps data somewhere: scanned contracts, application logs, website images, backups. Object storage is the cloud's general-purpose answer, and it is also the service behind many "we leaked customer files" headlines. This module explains the three kinds of storage, how an Azure storage account and an Amazon S3 bucket are organised, what the redundancy options (LRS, ZRS, GRS) really protect against, and how to create, fill and choose storage in practice.

## Lesson 1: Object, file and block storage

Cloud providers sell storage in three shapes. Each one matches a different way of using data.

### Key ideas
- **Block storage** is a raw disk. The operating system formats it and treats it like a local drive. Azure managed disks and Amazon EBS volumes are block storage, attached to one virtual machine at a time (in most cases).
- **File storage** is a shared folder reached over a network protocol such as SMB or NFS. Many machines can open the same files. Azure Files and Amazon EFS are examples (module 41).
- **Object storage** keeps data as **objects**: the file's bytes plus metadata, stored under a unique name and fetched over HTTPS. There are no real folders and no disk to format. Azure Blob Storage and Amazon S3 are object storage.
- Object storage is built for huge amounts of data that is written once and read many times: documents, images, video, backups, logs and data lakes. It scales to petabytes and you pay for what you store.
- It is not a good fit for a database's data files or an operating system disk, which need fast, small, in-place updates. Use block storage for those.
- Objects are reached by a URL, for example `https://stcontracts01.blob.core.windows.net/scans/2026/hr-001.pdf`, so access control matters from day one.

### In practice
- A quick way to decide: does a server need a drive letter or a mount point (block or file), or does an application fetch data by name over HTTPS (object)?
- Look at what an existing subscription holds:

```bash
az storage account list --query "[].{name:name, kind:kind, sku:sku.name}" --output table
aws s3 ls
```

### Common mistakes
- Using object storage as a network drive and expecting file locking and instant partial edits.
- Putting a database on object storage.
- Treating the object URL as secret. A URL is a name, not a password.
- Choosing a storage type by habit instead of by access pattern.

### Key terms
- **Block storage**: raw disk volumes attached to a VM.
- **File storage**: shared folders over SMB or NFS.
- **Object storage**: named objects with metadata, fetched over HTTPS.
- **Object**: the stored data plus its metadata and name.

## Lesson 2: Storage accounts and containers or buckets

Object storage has a simple hierarchy. The top of it is where most security and cost settings live.

### Key ideas
- In Azure, a **storage account** is the top-level resource. Its name becomes part of the URL, so it must be **globally unique**, 3 to 24 characters, lowercase letters and numbers only.
- Inside an account you create **containers**, and inside a container you store **blobs** (objects). Names can contain slashes such as `2026/hr-001.pdf`, which look like folders but are only part of the blob's name. (An account can also enable a hierarchical namespace, used for data lakes.)
- The same account can also hold file shares, queues and tables, which is why it is called a storage account and not a blob account.
- The usual account type is **standard general-purpose v2**. **Premium** accounts use SSDs for low latency and cost more per GB. Choose the type when you create the account.
- In AWS, the equivalent is an **S3 bucket**. Bucket names are globally unique, the objects have a **key** (the full name), and the account itself is not a storage resource.
- Settings that apply to the whole account or bucket include redundancy, encryption, network access, public access and the default access tier.
- **Tags** (module 7) on the account record the owner and cost centre, so the bill can be traced.
- Blob **access tiers** trade price per GB against price to read: **Hot** for frequent access, **Cool** and **Cold** for infrequent access, and **Archive** for rarely read data that can wait hours to be restored. S3 has matching storage classes.

### In practice
- Create a storage account and a container in Azure:

```bash
az group create --name rg-docs --location uksouth
az storage account create --name stcontracts01 --resource-group rg-docs \
  --location uksouth --sku Standard_ZRS --kind StorageV2 \
  --allow-blob-public-access false --min-tls-version TLS1_2 \
  --tags owner=hr costcentre=1042
az storage container create --account-name stcontracts01 --name scans --auth-mode login
```

- The same idea in AWS creates a bucket and blocks public access:

```bash
aws s3 mb s3://stcontracts01-example --region eu-west-2
aws s3api put-public-access-block --bucket stcontracts01-example \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

### Common mistakes
- Picking a name that is taken, or one that reveals the company or the data inside.
- Creating one account for everything. Separate accounts for different owners, environments and security needs are easier to secure and to bill.
- Leaving anonymous (public) access allowed "for now".
- Forgetting tags, then not knowing whose data it is.

### Key terms
- **Storage account**: the Azure resource that holds blobs, files, queues and tables.
- **Container**: a group of blobs inside a storage account. The S3 equivalent of the group is the **bucket**.
- **Blob**: an object in Azure Blob Storage.
- **Access tier**: the hot, cool, cold or archive setting that sets storage and access prices.

## Lesson 3: Redundancy options: LRS, ZRS, GRS

Disks fail, data centres lose power and, rarely, whole regions go down. Redundancy decides which of those your data survives.

{{visual:storage-redundancy-copies}}

### Key ideas
- **LRS** (locally redundant storage) keeps three copies in one data centre of one region. It survives a failed disk or rack, but not the loss of the data centre.
- **ZRS** (zone-redundant storage) keeps copies in three **availability zones** (module 4) in the primary region. It survives the loss of a whole zone, and the data stays available.
- **GRS** (geo-redundant storage) keeps three copies in the primary region (LRS) and copies them to a **paired secondary region** hundreds of miles away, where they are held as LRS. It survives a regional disaster. **GZRS** combines ZRS in the primary with a copy in the secondary.
- Replication to the secondary region is **asynchronous**, so a very recent write can be lost if the primary region fails. The secondary copy cannot be read by your applications unless you choose the read-access variants, **RA-GRS** and **RA-GZRS**.
- Higher redundancy costs more per GB, and each step protects against a bigger failure.
- Redundancy protects against **hardware and facility failure**. It does not protect against someone deleting a file or overwriting it, because the deletion is replicated too. Use soft delete, versioning and backups for that (module 45).
- Amazon S3 Standard stores objects across at least three availability zones by default. Cross-Region Replication is a separate feature you turn on for copies in another region.

### In practice
- Check, and change, an account's redundancy:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "{sku:sku.name, primary:primaryLocation, secondary:secondaryLocation}"
az storage account update --name stcontracts01 --resource-group rg-docs --sku Standard_GZRS
```

- Match the choice to the requirement. "Survive a data centre loss" needs ZRS or better. "Survive a region loss" needs GRS or GZRS. Say that in the ticket.

### Common mistakes
- Believing LRS means the data cannot be lost. It means one site.
- Assuming redundancy is a backup. A deleted blob is deleted in every copy.
- Choosing GRS for everything without asking what the business needs or what it costs.
- Forgetting that some changes between redundancy types need a conversion that takes time.

### Key terms
- **LRS, ZRS, GRS, GZRS**: the redundancy levels, from one data centre to a second region.
- **Availability zone**: a physically separate data centre inside a region.
- **Paired region**: the secondary region that GRS replicates to.
- **Asynchronous replication**: the copy is made after the write is confirmed, so it can lag.

## Lesson 4: Uploading and managing data

Once the account exists, the daily work is moving data in and out, controlling who may do so and keeping the bill under control.

### Key ideas
- You can upload with the portal, a storage explorer app, the command line tools, **AzCopy** or **`aws s3 cp` and `sync`**, or from application code using an SDK.
- Prefer **identity-based access**: give a user, group or managed identity (module 14) an RBAC role such as **Storage Blob Data Contributor**. Having the Owner role on the subscription does not by itself let you read blob data when you sign in with Entra ID. The data roles are separate.
- **Account keys** give full control of the whole account to whoever holds them. Treat them like a root password, and prefer role-based access or time-limited shared access signatures (module 42).
- Large uploads are split into blocks and run in parallel, and a failed transfer can be resumed.
- **Lifecycle management rules** move blobs to cooler tiers or delete them after a number of days. For example: move to Cool after 30 days, Archive after 180 days, delete after seven years.
- **Soft delete** and **versioning** keep deleted or overwritten blobs for a set time, so an accidental delete can be undone.
- **Immutable storage** (a legal hold or time-based retention) stops anyone, including administrators, from changing or deleting data until a date. Records with a legal retention period need this.

### In practice
- Upload, list and download with Entra ID sign-in:

```bash
az storage blob upload --account-name stcontracts01 --container-name scans \
  --name 2026/hr-001.pdf --file ./hr-001.pdf --auth-mode login
az storage blob list --account-name stcontracts01 --container-name scans \
  --auth-mode login --output table
az storage blob download --account-name stcontracts01 --container-name scans \
  --name 2026/hr-001.pdf --file ./copy.pdf --auth-mode login
```

- The S3 equivalents:

```bash
aws s3 cp ./hr-001.pdf s3://stcontracts01-example/2026/hr-001.pdf
aws s3 ls s3://stcontracts01-example/2026/
```

- A `AuthorizationPermissionMismatch` error on upload usually means you have the right sign-in but not a data role.

### Common mistakes
- Sharing the account key in chat or code so people can "just upload".
- Granting Owner and expecting data access to follow.
- Uploading everything to the hot tier forever.
- Setting a retention lock on test data, which then cannot be removed.

### Key terms
- **RBAC data role**: a role that grants access to the data in a storage account, not only the resource.
- **Account key**: a shared secret that gives full access to a storage account.
- **Lifecycle rule**: an automatic move or delete of blobs by age.
- **Soft delete**: a recycle bin for deleted blobs.

## Lesson 5: Choosing a storage type

A good choice starts from the data and the requirement, not from the product list.

### Key ideas
- Start with **how the data is used**: opened by a server as a drive (block), shared as a folder by many people (file), or fetched by name by an application or a person (object).
- Then ask the requirement questions: how much data, how often is it read, how fast must it be, how long must it be kept, who may see it, and what must it survive?
- Pick the **cheapest tier that meets the access pattern**. Scanned contracts that are rarely read after a month belong in Cool or Archive after a delay, not in Hot forever.
- Pick the **redundancy that matches the impact** of the loss, and write the reason down.
- Make it **private by default**: no anonymous access, access by role, network limits where possible (module 42), encryption on (it is on by default) and tags for cost and ownership.
- Check the data's **legal needs**: where it may be stored (the region), how long it must be kept and whether it must be unchangeable.
- Record the decision in the ticket so a reviewer can follow it.

### In practice
- A worked example for the HR request in this module's project: scanned contracts, kept for seven years, read rarely, must survive a data centre loss. A sensible answer is object storage in a general-purpose v2 account, ZRS in one region, private access with a role for HR, a lifecycle rule to Cool then Archive, and tags for owner and cost centre.
- Confirm the result:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "{sku:sku.name, publicBlobAccess:allowBlobPublicAccess, tls:minimumTlsVersion, tags:tags}"
```

### Common mistakes
- Choosing Premium because it sounds better.
- Choosing the cheapest option without checking the retention or recovery need.
- Forgetting that archived blobs take hours to restore before they can be read.
- Skipping the explanation. "ZRS because the ticket says to survive a data centre loss" is a complete answer.

### Key terms
- **Access pattern**: how often, how fast and by whom data is read or changed.
- **Retention period**: how long the data must be kept.
- **Private by default**: no access until it is deliberately granted.
- **Rehydration**: bringing an archived blob back to an online tier so it can be read.
