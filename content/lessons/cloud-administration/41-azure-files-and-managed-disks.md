# Module 41: File Shares and Block Storage

Many companies still run on shared drives and virtual machine disks, and moving them to the cloud is one of the most common first projects for a junior cloud administrator. This module compares block, file and object storage, then shows how a cloud file share replaces an office file server, how users mount it from Windows and Linux, how Azure File Sync keeps an on-premises server and the cloud in step, and how to choose the right storage for each workload.

## Lesson 1: Block, file and object storage compared

Module 40 introduced the three storage shapes. Here they are side by side, with the questions that choose between them.

### Key ideas
- **Block storage** gives a VM a disk. The operating system owns the file system on it. In Azure these are **managed disks**; in AWS they are **EBS volumes**. A disk lives in one region and zone, and one VM uses it at a time in most designs.
- **File storage** gives many clients a shared folder over **SMB** (the Windows protocol) or **NFS** (the Linux and Unix protocol). The service owns the file system, and handles locking so several people can use the same files.
- **Object storage** gives applications named objects over HTTPS, with no folders, locking or drive letters.
- Latency and features differ: block is fastest and most flexible for one machine, file is the easiest to share, and object is the cheapest and most scalable for large amounts of data.
- Managed disk types run from **Standard HDD** to **Standard SSD**, **Premium SSD** and **Ultra Disk**. EBS has comparable gp3 (general purpose SSD) and io2 (high performance) types. A higher tier buys more IOPS and throughput.
- A rule of thumb: OS and database disks are block, department shares are file, and backups, logs and media are object.

### In practice
- List the disks and file shares you already have:

```bash
az disk list --query "[].{name:name, sku:sku.name, sizeGb:diskSizeGb, state:diskState}" --output table
az storage share list --account-name stfinance01 --auth-mode login --output table
```

- A disk with `diskState: Unattached` is still billed. Finding unused disks is a classic saving (module 66).

### Common mistakes
- Putting shared user documents on a VM disk and then needing to share the VM.
- Choosing Premium or Ultra disks for a lightly used data volume.
- Assuming a file share and a blob container behave the same way.
- Forgetting that an unattached disk costs money.

### Key terms
- **Managed disk**: an Azure block storage volume managed by the platform.
- **SMB**: Server Message Block, the file sharing protocol used by Windows.
- **NFS**: Network File System, the file sharing protocol used by Linux and Unix.
- **IOPS**: input and output operations per second, a measure of disk speed.

## Lesson 2: Cloud file shares

A cloud file share replaces the file server, its disks and its patching with a service you configure and then use.

### Key ideas
- **Azure Files** offers fully managed file shares in a storage account, reached over SMB (and NFS 4.1 on premium shares). The AWS equivalents are **Amazon FSx for Windows File Server** (SMB) and **Amazon EFS** (NFS, for Linux).
- You choose a **tier**: standard shares run on HDD, premium shares run on SSD with low latency. Shares have a **quota**, the maximum size you set, and you can raise it later.
- Redundancy options from module 40 (LRS, ZRS, GRS) apply to the storage account that holds the share.
- **Identity-based access** lets users sign in with their existing accounts. For SMB, Azure Files can use on-premises Active Directory, Microsoft Entra Domain Services or, for hybrid identities, Microsoft Entra Kerberos.
- Permissions work at two layers. A **share-level** Azure RBAC role such as *Storage File Data SMB Share Contributor* decides who may connect. Then ordinary Windows **NTFS permissions** (ACLs) on the folders decide what they can do. Both must allow it.
- **Snapshots** of a share are read-only, point-in-time copies that let users restore earlier versions of a file.
- The storage account key also works, but it gives full control. Use it only for setup, not for users.

### In practice
- Create a share in an existing storage account and set its size:

```bash
az storage share-rm create --resource-group rg-docs --storage-account stfinance01 \
  --name finance --quota 500 --enabled-protocols SMB
```

- Give the Finance group the share-level role:

```bash
az role assignment create --assignee-object-id <finance-group-object-id> \
  --assignee-principal-type Group \
  --role "Storage File Data SMB Share Contributor" \
  --scope "/subscriptions/<sub-id>/resourceGroups/rg-docs/providers/Microsoft.Storage/storageAccounts/stfinance01/fileServices/default/fileshares/finance"
```

### Common mistakes
- Setting only the share-level role and then wondering why folders are read-only, or the reverse.
- Giving everyone the storage account key.
- Making the quota too small and leaving users with a full share.
- Choosing a premium share for archive-type data.

### Key terms
- **Azure Files**: Azure's managed SMB and NFS file shares.
- **Quota**: the maximum size of a file share.
- **Share-level permission**: the RBAC role that allows a connection to the share.
- **NTFS permission**: the file and folder access control list inside the share.

## Lesson 3: Mounting a share on Windows and Linux

A share is only useful once users can reach it in the way they are used to: a drive letter on Windows or a folder on Linux.

### Key ideas
- SMB uses **TCP port 445**. Many home and public networks block outbound 445, so a share that works in the office can fail from a café. The fix is a VPN or ExpressRoute connection (module 36), not an open internet port.
- On Windows you **map a drive**. With identity-based access, a domain-joined or Entra-joined machine signs in automatically as the user. Otherwise you can supply the storage account name and key.
- On Linux you **mount** the share into a folder, using `cifs` for SMB or `nfs` for NFS. Install the `cifs-utils` package first for SMB.
- A mount that does not survive a reboot is a support ticket waiting to happen. On Windows use a persistent mapping, on Linux an `/etc/fstab` entry.
- The share's address is `\\<account>.file.core.windows.net\<share>` on Windows and `//<account>.file.core.windows.net/<share>` on Linux.
- For a drive letter to stay the same after a migration, users keep their usual letter and only the path behind it changes. This is often how a migration is made nearly invisible.

### In practice
- Test that port 445 is reachable, then map a persistent drive on Windows:

```powershell
Test-NetConnection -ComputerName stfinance01.file.core.windows.net -Port 445
New-PSDrive -Name Z -PSProvider FileSystem -Root "\\stfinance01.file.core.windows.net\finance" -Persist
```

- Mount the share on Linux:

```bash
sudo apt install cifs-utils
sudo mkdir -p /mnt/finance
sudo mount -t cifs //stfinance01.file.core.windows.net/finance /mnt/finance \
  -o vers=3.1.1,username=stfinance01,password="$STORAGE_KEY",serverino,dir_mode=0770,file_mode=0770
```

- Never write the key into a script. Read it from a secret store (module 61).

### Common mistakes
- Blaming the share when port 445 is blocked by the user's network.
- Hard-coding the account key in a logon script.
- Mapping the drive for one session only, so it vanishes at the next login.
- Using NFS from Windows clients, or SMB from machines that lack the SMB client packages.

### Key terms
- **Mapped drive**: a drive letter that points to a network share.
- **Mount**: attaching a file system to a folder on Linux.
- **CIFS**: the Linux client implementation of SMB.
- **Port 445**: the TCP port used by SMB.

## Lesson 4: Azure File Sync

A company may not be able to move everything to the cloud at once, or may need fast local access in a branch office. Azure File Sync bridges the two.

### Key ideas
- **Azure File Sync** keeps a Windows Server file server in sync with an Azure file share. Users keep using the local server, and the cloud copy gives you backup, disaster recovery and access from other offices.
- The pieces are: a **Storage Sync Service** (the Azure resource), a **sync group** (what is synchronised together), one **cloud endpoint** (the Azure file share) and one or more **server endpoints** (a folder on a registered Windows Server). You install the **Azure File Sync agent** on the server and register it.
- **Cloud tiering** is optional. Frequently used files stay on the server and cold files are replaced by small placeholders that download when opened, so a small server disk can front a very large share.
- Several servers can join one sync group, so branch offices share the same data.
- Synchronisation is a copy, not a backup. Deleting a file on the server deletes it in Azure too, so keep share snapshots or backups (module 45).
- A typical migration: sync the server to Azure, let tiering free up space, move users over, then retire the old server.

### In practice
- Check the state of a sync group's server endpoints with the Az.StorageSync PowerShell module:

```powershell
Get-AzStorageSyncServerEndpoint -ResourceGroupName rg-docs `
  -StorageSyncServiceName sync-finance -SyncGroupName finance-sync
```

- In the portal the **Storage Sync Service** shows each endpoint's health and any files that failed to sync. Fix the listed errors, which are usually open locked files or unsupported characters in names.

### Common mistakes
- Treating sync as backup.
- Enabling cloud tiering with no free-space target and filling the server disk.
- Pointing a sync group at a system folder or the root of the boot volume.
- Forgetting to keep the agent updated, so the server falls out of support.

### Key terms
- **Storage Sync Service**: the Azure resource that manages synchronisation.
- **Sync group**: the set of endpoints that hold the same data.
- **Server endpoint**: a folder on a registered Windows Server in a sync group.
- **Cloud tiering**: replacing cold local files with placeholders and keeping them in Azure.

## Lesson 5: Choosing storage for each workload

Most real environments use all three shapes. The job is matching each workload to the right one.

### Key ideas
- Ask first **who or what reads the data**: a server operating system (block), many users or servers through a shared path (file), or an application over HTTPS (object).
- Then ask about **protocol**: Windows clients need SMB, Linux clients can use NFS, and applications written for the cloud usually call the object API.
- **Performance**: databases and busy servers need Premium SSD or better. Office documents are fine on standard shares. Backups and archives belong in cheap object tiers.
- **Cost**: file shares are billed on provisioned or used capacity depending on tier, disks on their size even when empty, and object storage on what you actually store.
- **Resilience**: disks are tied to a zone unless you choose zone-redundant disks, so design for it (module 22). Shares and blobs use the redundancy of their storage account.
- **Migration**: lift-and-shift of a file server is a file share, and an application that expects a drive letter keeps working.
- Write down the choice and the reason. A migration plan with a mapping guide and a rollback step is part of the job.

### In practice
- A worked example from the project: the Finance share lives on an old server, users map it as `F:`. Create a premium or standard share in a ZRS account, grant the Finance group the share-level role, copy the data with `robocopy` or AzCopy, map `F:` to the new path through a logon script or policy, and test with one user before everyone.

```powershell
robocopy D:\Finance Z:\ /MIR /COPYALL /R:1 /W:1 /LOG:finance-copy.log
```

- Keep the old server read-only for an agreed period before shutting it down.

### Common mistakes
- Moving data without testing with a real user first.
- Using `/MIR` into a share that already holds newer files. It deletes anything not in the source.
- Choosing by price alone and ignoring the protocol.
- Leaving the old server running with write access, so two copies diverge.

### Key terms
- **Lift and shift**: moving a workload to the cloud with little or no change.
- **Provisioned capacity**: storage you pay for whether or not you fill it.
- **Cutover**: the moment users switch from the old system to the new one.
- **Rollback plan**: the steps to return to the old system if the move fails.
