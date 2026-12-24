# Module 41: File Shares and Block Storage

Many companies still run on shared drives and virtual machine disks, and moving them to the cloud is one of the most common first projects for a junior cloud administrator. This module compares block, file and object storage, then shows how a cloud file share replaces an office file server, how users mount it from Windows and Linux, how Azure File Sync keeps an on-premises server and the cloud in step, and how to choose the right storage for each workload. The example is the Finance department of Contoso, which keeps its spreadsheets on an old file server mapped as drive `F:`, and wants to move that server to Azure without anyone noticing a difference.

## Lesson 1: Block, file and object storage compared

Contoso's Finance team has three different storage needs at once. The accounting application's database needs a fast disk that only its server uses. Fifteen people need a shared folder for spreadsheets. And the audit logs and old reports have to be kept for years as cheaply as possible. It is tempting to give all three the same kind of storage, but they are different problems, and the cloud sells three different answers. This lesson sets the three shapes side by side so that you can pick the right one for a given workload.

### Block storage: a disk for one machine

**Block storage** is a raw disk. It is divided into fixed-size blocks, and the operating system of the machine it is attached to puts a file system such as NTFS or ext4 on it and decides what goes where. That is exactly how a physical hard drive works, which is why a block volume is what a virtual machine uses for its system drive and its data drives. In Azure these are **managed disks**, where the platform handles the underlying storage account for you. In AWS they are **Elastic Block Store** volumes, or **EBS** volumes.

A disk belongs to one region, and often to one availability zone within it, because it has to sit close to the machine that uses it. In nearly all designs one VM uses a disk at a time. Azure and AWS both offer special shared or multi-attach options for clustered software, but those are the exception.

Block storage is the fastest and most flexible of the three for a single machine. The price of that flexibility is that the machine is in charge: the service has no idea what files are inside, so it cannot share them with other computers by itself.

### File storage: a shared folder

**File storage** is the shared folder you already know from offices. Many clients connect to the same set of files over the network using a standard protocol. **SMB**, which stands for Server Message Block, is the Windows protocol and the one behind `\\server\share` paths. **NFS**, the Network File System, is the Linux and Unix protocol. The big difference from block storage is who owns the file system. Here the service does, and it takes care of **file locking**, which stops two people overwriting each other's changes to one spreadsheet.

Azure's managed file service is **Azure Files**. AWS offers Amazon EFS for NFS, mostly for Linux, and Amazon FSx for Windows File Server for SMB. Lesson 2 shows how to set one up.

### Object storage: files for applications

**Object storage** stores whole files called objects, each with a name, the data and some metadata, in a flat container with no real folders. Applications reach it over HTTPS with requests such as "get this object" and "put this object". There is no drive letter, no mounting and no locking. Because it is so simple, it scales almost without limit and is the cheapest of the three per gigabyte. Azure Blob Storage and Amazon S3 are the examples. Module 40 covered it in detail, so here it is only the third point of comparison.

### Choosing by the questions to ask

The decision is easier if you ask a few questions about the data in order.

First, who or what reads it? If one server's operating system uses it as a disk, it is block. If many people or servers need a shared path, it is file. If an application written for the cloud fetches it through an API, it is object.

Second, what protocol do the clients speak? Windows users and many business applications expect SMB. Linux servers often use NFS. A program that only knows `C:\data` cannot use object storage without being changed.

Third, how fast must it be? A busy database wants low latency and many operations a second, which means a fast disk. Office documents are happy on a shared folder. Logs and old backups can sit in object storage, where the first byte may take longer but the price is low.

Fourth, what does it cost? A managed disk is billed for the size you provisioned even if it is half empty. File storage is billed differently by tier, covered in the next lesson. Object storage is billed on what you actually store. The rule of thumb for Contoso is therefore: the accounting database and its server's operating system sit on block disks, the Finance spreadsheets move to a file share, and audit logs and old reports go to object storage with a cheaper tier.

### Disk types and what they buy

Managed disks come in tiers. In Azure they run from **Standard HDD**, which uses spinning disks and is cheap for backups and rarely used data, through **Standard SSD** for light workloads and web servers, to **Premium SSD** for production workloads such as databases, and **Ultra Disk** and Premium SSD v2 for the most demanding ones, where you can tune performance separately from size. AWS offers similar steps, with gp3 as the general purpose SSD and io2 for high performance.

What a higher tier buys is mainly **IOPS**, the number of input and output operations per second, and throughput, the megabytes per second. Think of a database that does thousands of small reads every second: it is limited by IOPS, not by size. A larger or faster disk costs more, so match the tier to the measured need. Microsoft's pages list the exact numbers for each tier and they change, so check them when you design.

Azure managed disks are encrypted at rest by default, with keys managed by Microsoft unless you choose your own, so you rarely need to encrypt them yourself. AWS is different: an EBS volume is encrypted only if you ask for it or if you turn on "encryption by default", a setting that applies to one Region at a time and does not change volumes that already exist. In an AWS account, check that setting.

### The unattached disk problem

A disk that no VM uses is still billed, and it is easy to create one by accident. If someone deletes a VM and leaves its disks, each disk keeps costing money and nobody notices. In Azure the `diskState` of such a disk is `Unattached`. Finding and removing these is one of the quickest savings an administrator can find, and module 66 returns to it. Before deleting one, check its tags and its last attached VM, and take a snapshot if there is any doubt, because deleting a disk cannot be undone. Snapshots are cheap compared with the cost of losing data that somebody still needed.

### In practice

List the disks and file shares you already have:

```bash
az disk list --query "[].{name:name, sku:sku.name, sizeGb:diskSizeGb, state:diskState}" --output table
az storage share list --account-name stfinance01 --auth-mode login --enable-file-backup-request-intent --output table
```

The first command prints one row per managed disk, showing its tier, size and whether it is attached. The `--query` part is a filter that picks four fields. The second lists the file shares in the `stfinance01` account, signing in with your own identity instead of a key. For file shares, the CLI requires `--enable-file-backup-request-intent` alongside `--auth-mode login`, and that option bypasses file and folder permissions, so you need a suitable data role on the account.

A disk with `diskState: Unattached` is still billed. Finding unused disks is a classic saving (module 66).

### Common mistakes

- Putting shared user documents on a VM disk and then needing to share the VM.
- Choosing Premium or Ultra disks for a lightly used data volume.
- Assuming a file share and a blob container behave the same way.
- Forgetting that an unattached disk costs money.

### Key ideas

- Block storage is a disk owned by one machine's operating system, and is the fastest and most flexible for that machine.
- File storage is a shared folder over SMB or NFS, where the service owns the file system and handles locking.
- Object storage holds named objects over HTTPS and is the cheapest and most scalable.
- Choose by who reads the data, which protocol they use, how fast it must be and how it is billed.
- Disk tiers trade cost for IOPS and throughput, and an unattached disk still costs money.

### Key terms

- **Managed disk**: an Azure block storage volume managed by the platform.
- **SMB**: Server Message Block, the file sharing protocol used by Windows.
- **NFS**: Network File System, the file sharing protocol used by Linux and Unix.
- **IOPS**: input and output operations per second, a measure of disk speed.

## Lesson 2: Cloud file shares

Contoso's old Finance file server is seven years old. Somebody has to patch it, replace its failing disks, back it up and keep its antivirus alive, and when it breaks the department stops working. A cloud file share takes over that whole job. You configure a share once, say who may use it, and the provider runs everything under it. This lesson shows how that works in Azure, what the choices mean and how permissions are decided.

### What Azure Files gives you

**Azure Files** offers fully managed file shares inside a **storage account**, the Azure resource you met in module 40. The share is reached over SMB, and also over NFS version 4.1 on solid-state (premium) shares. NFS on standard hard-disk shares was still a sign-up preview when this was checked. Clients see an ordinary network path, so the Finance staff's spreadsheets and macros that expect a `\\server\share` location keep working. The AWS counterparts are Amazon FSx for Windows File Server for SMB and Amazon EFS for NFS.

You create a share inside a storage account and give it a **quota**, which is the maximum size you allow. You can raise the quota later, and a share never grows past it, which protects you from a runaway copy filling the account.

### Tiers

The share runs on one of two kinds of hardware. **Standard** shares use hard-disk-based storage. They have two billing models. With pay-as-you-go billing you are charged mainly for the data you store, and you pick an access tier, such as transaction optimised, hot or cool, that trades the price of storing data against the price of reading it. With the newer provisioned v2 model, which Microsoft recommends for new shares, you set the capacity, IOPS and throughput yourself and pay for what you provision. **Premium** shares use solid state drives, give low latency and predictable performance, and are billed on the capacity you provision, whether you use it or not. Premium shares are created in a special kind of storage account, the FileStorage kind.

For Finance's documents, standard is normally enough. Use premium when many users work with a large number of small files, or when an application needs consistent low latency. Choosing premium for an archive is a waste of money, because you pay for provisioned SSD capacity that sits idle.

The redundancy options you learned in module 40, such as LRS, ZRS and GRS, belong to the storage account, so they apply to the share inside it. A share in a zone-redundant account survives the loss of one data centre in the region.

### Who is allowed in: two layers

Permissions are the part that most often goes wrong, so learn the model carefully. There are two separate checks, and both must pass.

The first layer is **share-level** access, decided by Azure role-based access control, which you studied in the identity modules. Built-in roles such as **Storage File Data SMB Share Reader**, **Storage File Data SMB Share Contributor** and **Storage File Data SMB Share Elevated Contributor** decide who may connect to the share at all, and whether they can read, change or also manage permissions. You assign them to users or groups at the share, storage account or higher scope.

The second layer is the ordinary Windows **NTFS permissions**, the access control lists on files and folders inside the share. They decide which folders a connected user can open and change. Finance could have a folder that only managers see, and the NTFS permissions on it enforce that. Someone with the Contributor role but no NTFS permission on a folder still cannot use it, and someone with NTFS rights but no share-level role cannot connect. When folders are read-only unexpectedly or a share refuses a connection, check both layers.

### Where identities come from

For the roles and ACLs to refer to real people, the share needs an **identity source**. Azure Files can use the company's on-premises Active Directory Domain Services, Microsoft Entra Domain Services, or, for users whose accounts exist in Microsoft Entra ID as hybrid identities, Microsoft Entra Kerberos. With one of these set up, a user on a joined PC reaches the share with their normal sign-in and sees no password prompt. This is how the migration can be invisible to the staff.

Every storage account also has **account keys**, which give full control of everything in it. The key works for mounting a share and is how you first set up the NTFS permissions, but it is not a way for users to sign in. A key does not identify a person, it cannot be limited, and anyone who has it can read and change every file. Use it for setup and then keep it out of daily use.

### Snapshots as an undo button

A **share snapshot** is a read-only, point-in-time copy of the share. It stores only what changed since the previous snapshot, so it is cheap. Windows users can open the Previous Versions tab on a folder to restore a file they deleted or overwrote, without calling the help desk, as long as snapshots exist. Snapshots are held inside the same account, so they are no help if the account itself is lost. Module 45 covers real backup. They are a convenience for users, not a recovery plan, so schedule them daily or more often for shared work and decide how many to keep, because each retained snapshot adds to the storage you pay for.

### In practice

Create a share in an existing storage account and set its size. The quota is in gibibytes:

```bash
az storage share-rm create --resource-group rg-docs --storage-account stfinance01 \
  --name finance --quota 500 --enabled-protocols SMB
```

This creates a share called `finance` with a quota of 500 GiB that accepts SMB.

Give the Finance group the share-level role. The scope narrows the role to this one share instead of the whole subscription:

```bash
az role assignment create --assignee-object-id <finance-group-object-id> \
  --assignee-principal-type Group \
  --role "Storage File Data SMB Share Contributor" \
  --scope "/subscriptions/<sub-id>/resourceGroups/rg-docs/providers/Microsoft.Storage/storageAccounts/stfinance01/fileServices/default/fileshares/finance"
```

Then use a connection made with an administrator's role or the key to set the NTFS permissions on the folders, with the usual Windows tools such as File Explorer's Security tab or `icacls`.

### Common mistakes

- Setting only the share-level role and then wondering why folders are read-only, or the reverse.
- Giving everyone the storage account key.
- Making the quota too small and leaving users with a full share.
- Choosing a premium share for archive-type data.

### Key ideas

- Azure Files is a managed SMB and NFS share in a storage account, replacing a file server.
- Premium shares are billed by provisioned SSD capacity. Standard shares are billed by use or, with provisioned v2, by what you provision. The account's redundancy applies to them.
- Access needs two layers to pass: an Azure RBAC role at the share, and NTFS permissions on folders.
- An identity source such as Active Directory or Entra Kerberos lets users sign in as themselves.
- Account keys are for setup only, and snapshots give a cheap way to restore earlier versions.

### Key terms

- **Azure Files**: Azure's managed SMB and NFS file shares.
- **Quota**: the maximum size of a file share.
- **Share-level permission**: the RBAC role that allows a connection to the share.
- **NTFS permission**: the file and folder access control list inside the share.
- **Share snapshot**: a read-only, point-in-time copy of a share.

## Lesson 3: Mounting a share on Windows and Linux

The share exists and the permissions are set. Now Finance needs to use it, and nobody wants to learn a new way of working. On Windows that means the same `F:` drive as before. On Linux servers, which also read the reports, it means a folder such as `/mnt/finance`. This lesson covers connecting, the port that most often blocks it and how to make the connection last.

### The path to the share

Every share has an address built from the storage account name. On Windows it is `\\stfinance01.file.core.windows.net\finance`, and on Linux it is `//stfinance01.file.core.windows.net/finance`. The part before the first dot is the account, and the part after the last slash is the share. Because it is a network path over SMB, the client talks to the service on **TCP port 445**, and that single detail causes more support tickets than any other. Port numbers identify the service on a machine, much as an extension number identifies a person in a building, so a network that blocks 445 is closing the door that file sharing uses. Everything in the rest of this lesson assumes that door can be reached.

### The port 445 problem

SMB was designed for private networks, and many internet providers and public networks block outbound port 445 as a precaution. From the Contoso office the share works. From a staff member's home broadband or a café, the connection simply times out, and the cause is not the share at all. Before debugging permissions, always test whether the port is reachable, as in the practice section.

The fix is not to open the port to the world. Instead, connect from remote locations through a VPN or an ExpressRoute circuit (module 36), and reach the share through a private endpoint (module 37) so the traffic stays on the private network. Azure File Sync, covered in the next lesson, is another way to give a remote office local access.

### Mapping a drive on Windows

On Windows you **map a drive**, which gives a network path a drive letter. If the computer is joined to the domain or to Entra and identity-based access is configured, mapping uses the signed-in user's credentials automatically, and the user never types a password. `net use` or PowerShell's `New-PSDrive` with `-Persist` makes the mapping come back after sign-out and restart. A mapping that is not persistent vanishes at the next sign-in and generates a ticket.

If the machine is not joined, you can supply the storage account name and key as credentials. That is acceptable for a test or an administrator, but it is not how to give users access, because it means sharing the key.

A migration can be almost invisible if you keep the user's habits. The Finance staff are used to `F:`. If you map the same letter to the new path with a logon script or a group policy, nothing changes for them except the path behind the letter. That is how a good migration feels to its users. Where the share is used by scripts and applications as well, update their configured paths too, and search for the old server name in scheduled tasks and shortcuts before the cutover, because those are what break quietly.

### Mounting on Linux

On Linux you **mount** the share, which attaches it to an empty folder. For SMB the file system type is `cifs`, the Linux client's name for SMB, and it needs the `cifs-utils` package. The mount command takes options such as the SMB version, `3.1.1` for current systems, the user name, which for a key-based mount is the storage account name, and the permission bits that Linux shows for files and directories, since SMB does not carry Linux permissions.

A mount made at the command line vanishes when the machine restarts. To make it permanent you add a line to `/etc/fstab`, the file Linux reads at boot. Keep the credentials out of that line. Put them in a separate file readable only by root, and reference it with the `credentials=` option, and add `_netdev` so the system waits for the network before mounting. A key typed on the command line also ends up in the shell history, which is why the practice example reads it from an environment variable and why a secret store is better still.

NFS shares work differently. They do not use passwords or keys. Access is controlled by the network, so an NFS share is reached through a private endpoint or a service endpoint, and the clients mount it with `-t nfs`. Use NFS for Linux servers and SMB for Windows and mixed clients.

### In practice

Test that port 445 is reachable, then map a persistent drive on Windows:

```powershell
Test-NetConnection -ComputerName stfinance01.file.core.windows.net -Port 445
New-PSDrive -Name Z -PSProvider FileSystem -Root "\\stfinance01.file.core.windows.net\finance" -Persist
```

The first command reports `TcpTestSucceeded : True` when the port is open. If it says False, look at the user's network before touching the share. The second maps the drive.

Mount the share on Linux:

```bash
sudo apt install cifs-utils
sudo mkdir -p /mnt/finance
sudo mount -t cifs //stfinance01.file.core.windows.net/finance /mnt/finance \
  -o vers=3.1.1,username=stfinance01,password="$STORAGE_KEY",serverino,dir_mode=0770,file_mode=0770
```

The first line installs the SMB client, the second creates the folder to attach to and the third mounts the share. `dir_mode` and `file_mode` set the permissions Linux displays.

Never write the key into a script. Read it from a secret store (module 61).

### Common mistakes

- Blaming the share when port 445 is blocked by the user's network.
- Hard-coding the account key in a logon script.
- Mapping the drive for one session only, so it vanishes at the next login.
- Using NFS from Windows clients, or SMB from machines that lack the SMB client packages.

### Key ideas

- A share's path comes from the account name, and SMB uses TCP port 445.
- Many networks block outbound 445, so test the port first and give remote users a VPN or ExpressRoute with a private endpoint.
- On Windows, map a persistent drive, keeping the user's usual letter so the migration is invisible.
- On Linux, mount with `cifs` for SMB, keep credentials in a protected file, and use `/etc/fstab` with `_netdev` for permanence.
- NFS shares rely on the network for security instead of keys.

### Key terms

- **Mapped drive**: a drive letter that points to a network share.
- **Mount**: attaching a file system to a folder on Linux.
- **CIFS**: the Linux client implementation of SMB.
- **Port 445**: the TCP port used by SMB.

## Lesson 4: Azure File Sync

Contoso's Finance team is also in a branch office with a slow internet link. Opening a large workbook from a share in Azure takes a long time, and the company is not ready to throw away the server in the branch yet. **Azure File Sync** keeps a Windows file server and an Azure file share in step, so the branch gets fast local access and the company gets the cloud copy.

### What it does

With Azure File Sync, you keep using a Windows Server as a file server. Users connect to it as before, over the local network. The Azure File Sync **agent**, software you install on the server, watches the folders you choose and copies changes up to an Azure file share, and copies changes made in Azure down to the server. The cloud share becomes the central copy. Other offices can have their own servers synced to the same share, and changes reach all of them. If the branch server is lost, a new server can sync the data back down from Azure.

### The pieces and what each does

There are four terms to learn, because the portal and PowerShell use them all. The **Storage Sync Service** is the Azure resource that manages all synchronisation. Inside it, a **sync group** defines one set of data that stays identical everywhere. A sync group has exactly one **cloud endpoint**, which is the Azure file share, and one or more **server endpoints**, each a folder on a registered Windows Server. To add a server you install the agent on it and **register** it with the Storage Sync Service, which ties it to your subscription, then add a server endpoint in a sync group.

For Contoso, the Storage Sync Service is `sync-finance`, the sync group is `finance-sync`, the cloud endpoint is the `finance` share, and the server endpoint is `D:\Finance` on the branch server.

### Cloud tiering

A branch server may have a small disk, while the share may hold terabytes. **Cloud tiering** is an optional feature that solves this. When it is on, the server keeps frequently used files in full, and replaces files that have not been used recently with small placeholders, called stubs, that look like normal files in Explorer. When someone opens one, the agent downloads it on demand. You control it with a **volume free space policy**, which keeps a percentage of the disk free, and optionally a date policy that tiers files not touched for a number of days.

Tiering makes the first opening of a cold file slow, so it suits data that is mostly cold. It is a poor choice for files that everyone opens daily. Set the free-space target so that the disk cannot fill, and remember that antivirus or backup software that reads every file can trigger downloads of everything. Use products that understand tiered files, or back up the Azure share instead of the server.

### Sync is not backup

This is the mistake with the largest consequences. Azure File Sync copies changes, including deletions. If a user deletes a folder on the server, the deletion is synced to Azure and to every other server. It is replication, not backup. You still need share snapshots or Azure Backup (module 45) so that a deleted or encrypted file can be restored from a point in time.

Be aware too that changes made directly in the Azure share are found by a change-detection job that starts only once every 24 hours, so a file edited in the cloud can take up to a day to appear on a server. Where possible, let people work through one side and avoid editing the same file in both places.

### Using it for a migration

File Sync is also a gentle migration tool. Install the agent on the old file server, sync it to a new Azure share, and let the data upload while people keep working. When the upload is complete, enable cloud tiering so the server's disk frees up, then move users to the Azure share directly. When nobody uses the old server any more, remove its server endpoint and retire it. At no point did anyone have to stop working while the data was copied.

### Keeping it healthy

The Storage Sync Service shows the health of every endpoint and lists files that failed to sync. The usual causes are files that are open and locked, names with characters that are not allowed, and files over a limit. Fix them from the list. The agent also needs updates, because Microsoft supports only recent versions, and a server with an old agent can stop syncing. A server endpoint on the system volume is allowed, but cloud tiering cannot be used on it, so keep the data on a separate data volume.

### In practice

Check the state of a sync group's server endpoints with the Az.StorageSync PowerShell module:

```powershell
Get-AzStorageSyncServerEndpoint -ResourceGroupName rg-docs `
  -StorageSyncServiceName sync-finance -SyncGroupName finance-sync
```

The output lists each server endpoint with its path and provisioning state. A healthy endpoint reports a succeeded state, and the portal shows more detail about the last sync.

In the portal the **Storage Sync Service** shows each endpoint's health and any files that failed to sync. Fix the listed errors, which are usually open locked files or unsupported characters in names.

### Common mistakes

- Treating sync as backup.
- Enabling cloud tiering with no free-space target and filling the server disk.
- Putting a server endpoint on the system volume, where cloud tiering is not available.
- Forgetting to keep the agent updated, so the server falls out of support.

### Key ideas

- Azure File Sync keeps a Windows file server in step with an Azure file share, so offices get fast local access and a cloud copy.
- A Storage Sync Service holds sync groups, each with one cloud endpoint (the share) and one or more server endpoints (folders on registered servers).
- Cloud tiering replaces cold files with placeholders and downloads them when opened, which lets a small disk front a large share.
- Sync copies deletions too, so it needs share snapshots or backup beside it.
- It also works as a migration path: sync, tier, move users, retire the old server.

### Key terms

- **Storage Sync Service**: the Azure resource that manages synchronisation.
- **Sync group**: the set of endpoints that hold the same data.
- **Server endpoint**: a folder on a registered Windows Server in a sync group.
- **Cloud endpoint**: the Azure file share in a sync group.
- **Cloud tiering**: replacing cold local files with placeholders and keeping them in Azure.

## Lesson 5: Choosing storage for each workload

Contoso is ready to move. Its estate contains a file server with Finance documents, an accounting database, a web server that writes logs, and a folder of seven years of scanned invoices. The task is no longer to understand each storage type but to decide, for each workload, which one it should use and how to move it without a bad day for the users. This lesson turns the earlier ones into a method, and walks through the Finance file server migration from start to finish.

### A way to decide

Work through the workload with a short list of questions, and write down the answer to each, because the reasons will be needed in a review.

Start with who or what reads the data. A server's operating system and its database use block storage. People and servers that need a shared path use file storage. Applications that fetch whole files over HTTPS use object storage. Then look at protocol: Windows users and legacy applications need SMB, Linux servers can use NFS, and software built for the cloud calls the object API. If the protocol does not fit, the storage type does not matter.

Next comes performance. A database with heavy random reads needs Premium SSD or better. Office documents are fine on a standard share. Archives and logs belong in cool or archive object tiers. After that, cost: disks are billed by provisioned size even when empty, premium shares by provisioned capacity, standard shares and object storage by what you store. Finally, resilience. A disk lives in one zone unless you choose zone-redundant disks, so design for failure (module 22), while shares and blobs inherit the redundancy of their storage account.

For Contoso the answers are: the accounting database goes on a Premium SSD data disk, the Finance documents on a standard SMB share in a zone-redundant account, the web logs in blob storage with a lifecycle rule, and the scanned invoices in a cool or archive tier, because nobody reads them often.

### Lift and shift of a file server

Moving the file server to a share is a classic **lift and shift**, a move with little or no change to how things work. It is popular because applications that expect a drive letter keep working. A good plan has these steps, in order.

First create the share in a ZRS storage account, with the right tier and quota. Then give the Finance group the share-level role and set the NTFS permissions to match the old server. Next copy the data. Two common tools are `robocopy` for a copy from Windows and AzCopy for large transfers. Do a first full copy while the old server is still in use, then run it again shortly before the cutover to catch changes. Then change the drive mapping so that `F:` points to the new path, through a logon script or a group policy, and test with one real user before everyone. At the **cutover**, the moment users switch, make the old server read-only so that nobody writes to it by mistake.

### What the robocopy options do

The practice command uses several options. `/MIR` mirrors the source: it copies new and changed files and also deletes files in the destination that are not in the source, so it can erase work if you point it the wrong way or at a share that already has newer files. `/COPYALL` copies data, attributes, timestamps, permissions, owner and auditing information, which is what you want for a faithful migration when the identities are available in the destination. `/R:1 /W:1` makes it retry a failed file once and wait one second, instead of the default of a million retries, which would stall for days on a single locked file. `/LOG` writes a record you can review for files that failed.

### Cutover and rollback

A migration is finished only when users have worked on the new share without problems and the old server has been kept for a safe period. Keep the old server read-only for an agreed time, such as a few weeks, then switch it off, and keep a backup after that. Write a **rollback plan**: the steps that point users back at the old server if the new one fails, including how to bring back any files that were changed in the meantime. A plan without a rollback is only a hope.

Also give users a short guide. It should say that nothing changes except where to look for help, how to reach the share from home, and whom to call. Most migration tickets are not about storage at all. They are about a mapped drive that did not reconnect, and a guide plus a pilot with one friendly user prevents most of them.

### What to record

Write the decision for each workload and the reason in the ticket or the design document: what, where, why, cost per month, who has access and how to restore it. A reviewer a year from now will want to know why invoices are in archive storage and why the database is on Premium. The reasons are as important as the choices. If a workload changes later, for example the invoices must suddenly be searched every day, the record shows what assumption has to be revisited, and the team can re-run the same questions in this lesson to reach a new answer.

### In practice

A worked example from the project: the Finance share lives on an old server, and users map it as `F:`. Create a premium or standard share in a ZRS account, grant the Finance group the share-level role, copy the data with `robocopy` or AzCopy, map `F:` to the new path through a logon script or policy, and test with one user before everyone.

```powershell
robocopy D:\Finance Z:\ /MIR /COPYALL /R:1 /W:1 /LOG:finance-copy.log
```

Here `D:\Finance` is the old data and `Z:\` is the mapped Azure share. Read the log afterwards for lines that mention failures.

Keep the old server read-only for an agreed period before shutting it down.

### Common mistakes

- Moving data without testing with a real user first.
- Using `/MIR` into a share that already holds newer files. It deletes anything not in the source.
- Choosing by price alone and ignoring the protocol.
- Leaving the old server running with write access, so two copies diverge.

### Key ideas

- Choose by who reads the data, the protocol, performance, cost and resilience, and write the reasons down.
- Databases and servers use block disks, shared documents use file shares, and logs and archives use object tiers.
- A file server migration is a lift and shift: build the share, set permissions, copy, remap the drive, test with one user, cut over.
- `robocopy /MIR` deletes extra files in the destination, so use it with care.
- Keep the old server read-only for a set period and write a rollback plan.

### Key terms

- **Lift and shift**: moving a workload to the cloud with little or no change.
- **Provisioned capacity**: storage you pay for whether or not you fill it.
- **Cutover**: the moment users switch from the old system to the new one.
- **Rollback plan**: the steps to return to the old system if the move fails.
