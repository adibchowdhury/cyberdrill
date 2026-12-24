# Module 47: Database Administration

Vendor applications often need a database, and on Windows that database is usually **Microsoft SQL Server**. You do not need to be a database developer to run one. The sysadmin's job is to install it securely, run it under the right accounts, control who can connect and what they can do, back it up, prove the backups restore, and keep it healthy. This module covers those five jobs, using one example server, HQ-SQL01, and one application database, LedgerDB.


## Lesson 1: Install SQL Server

Northwind's finance team has bought an accounting application called Ledger. Its vendor's installation guide says: "Requires Microsoft SQL Server." Someone has to build that server, and the choices made on the day of installation, such as who the administrators are, how users sign in and where the files go, are the hardest ones to change later. This lesson explains what a SQL Server **instance** is, what to decide before you run setup, and how to install one from the command line so that the result is repeatable and documented. You should be able to finish it with a plan for installing a SQL Server on HQ-SQL01 and the command that does it.

### What you are installing

SQL Server installs as an **instance**: one running copy of the database engine, with its own databases, settings and Windows services. A server can host more than one instance. The **default instance** has no name of its own, so clients reach it with just the server name, `HQ-SQL01`. A **named instance** is reached as `HQ-SQL01\NAME`, for example `HQ-SQL01\LEDGER`. Most vendor applications expect the default instance unless their documentation says otherwise, so use the default unless you have a reason not to.

An instance holds **databases**. LedgerDB, the database the Ledger application will use, will live inside the instance on HQ-SQL01. The instance also contains system databases that SQL Server needs for itself, and you will meet two of them, `master` and `msdb`, later in the module.

### Decisions to make before setup

Planning is most of the work. Several choices cannot be changed afterwards without a reinstall, and the others are easy to get wrong.

**Version.** Check the application vendor's list of supported SQL Server versions first. An application certified for one version may not be supported on a newer one, and being unsupported can mean the vendor refuses to help when something breaks.

**Where it runs.** Install on a member server, never on a domain controller. Give the server enough memory, and put data files, log files and backups on **separate volumes** when you can. A backup disk that fills up should not be able to stop the database.

**How people sign in.** The **authentication mode** is chosen at install time. **Windows authentication** uses Active Directory accounts and is the secure default: no database passwords exist to be guessed. **Mixed mode** also allows **SQL logins**, which are accounts stored inside SQL Server with their own passwords, including the built-in `sa` account. Choose mixed mode only if the application genuinely needs it.

**Who administers it.** You must name at least one **sysadmin**, the account with full control of the instance. Use a named group such as `CORP\SQL-Admins` and not a personal account, so the access follows the team and not one person.

**What to install.** Install only the features you need. For most applications that is the **Database Engine Services**, which is the database itself. Every extra feature adds services and attack surface. **SQL Server Management Studio (SSMS)**, the graphical administration tool, is a separate download. Install it on an admin workstation and not on every server.

**Service accounts.** SQL Server runs as Windows services, and each runs as an account. Use dedicated, low-privileged accounts, ideally group managed service accounts (gMSAs). Lesson 2 explains why.

### Disks and memory

Where the files live matters as much as which options you tick. SQL Server writes data files and log files in different ways. Data files are read and written in many places at once, while the log is written one entry after another, and each commit waits until its log entry is safely on disk. Putting them on separate volumes avoids the two fighting over the same disk, and it also means a full log volume does not take the data with it. Backups go on a third volume, or better, somewhere off the server. On a virtual machine, ask for the memory SQL Server will need, because the database is much faster when its working data fits in memory.

### Installing from the command line

The setup wizard works, but a command-line install is repeatable and easy to document: the command itself records every decision. Setup is run from the installation media, and the options correspond to the decisions above. Read the command in the next section line by line and match each option to one of them: the action, the features, the instance name, the sysadmin group, the two service accounts, the backup folder, and the TCP setting that lets clients connect over the network. Keep the command in your build documentation. When a second SQL Server is needed, or this one must be rebuilt after a failure, you run the same command and get the same result, and you do not have to remember which boxes someone ticked.

### In practice

Run this from the installation media. `^` continues a command onto the next line in cmd:

```cmd
setup.exe /Q /SUPPRESSPRIVACYSTATEMENTNOTICE /ACTION=Install /FEATURES=SQLENGINE /INSTANCENAME=MSSQLSERVER ^
  /SQLSYSADMINACCOUNTS="CORP\SQL-Admins" ^
  /SQLSVCACCOUNT="CORP\svc-sql$" ^
  /AGTSVCACCOUNT="CORP\svc-sqlagent$" /AGTSVCSTARTUPTYPE=Automatic ^
  /SQLBACKUPDIR="D:\SQLBackup" /TCPENABLED=1 ^
  /IACCEPTSQLSERVERLICENSETERMS
```

`/Q` runs setup quietly with no windows, and Microsoft's documentation requires `/SUPPRESSPRIVACYSTATEMENTNOTICE` alongside it in an unattended install. `MSSQLSERVER` is the instance name that means "the default instance". Leaving out `/SECURITYMODE` keeps Windows authentication only, while mixed mode needs `/SECURITYMODE=SQL` and an `/SAPWD` value. A dollar sign at the end of an account name, as in `svc-sql$`, is how a gMSA is written, and no password parameter is needed for a managed account.

Confirm the install:

```powershell
Get-Service -Name 'MSSQLSERVER','SQLSERVERAGENT'
sqlcmd -S HQ-SQL01 -E -Q "SELECT @@VERSION"
```

The first command shows the two services and whether they are running. `sqlcmd` is the command-line client. `-S` names the server, `-E` means "use my Windows login", and `-Q` runs one query and exits. The query returns the SQL Server version, which proves you can connect.

### Common mistakes

- Adding the person doing the install, instead of a group, as the only sysadmin.
- Choosing mixed mode "just in case". It adds a password-guessing target.
- Installing every feature on the media.
- Putting databases, logs and backups on the C: drive with the operating system.
- Installing a SQL Server version the application vendor does not support.

### Key ideas

- An instance is one running copy of the database engine; the default instance is reached by the server name alone.
- Decide version, location, authentication mode, administrators, features and service accounts before running setup.
- Windows authentication is the secure default; mixed mode only when required.
- A command-line install documents every decision and can be repeated.

### Key terms

- **Instance**: one running copy of the SQL Server database engine.
- **Default instance**: the instance reached by the server name alone.
- **Authentication mode**: Windows only, or Windows plus SQL logins (mixed).
- **sysadmin**: the fixed server role with full control of an instance.
- **SSMS**: SQL Server Management Studio, the graphical admin tool.

## Lesson 2: SQL Server services

One morning at Northwind, the Ledger application reports it cannot connect, and HQ-SQL01 has just been restarted after patching. Is the database service running? Did the nightly backup job run last night? To answer questions like these you need to know what a SQL Server instance is made of, because an instance is not one program but a small set of Windows services, each with its own job and its own account. Knowing the services lets you troubleshoot a server that will not start, and running them under the right accounts keeps a compromised service from taking over the domain. After this lesson you should be able to list an instance's services, say what each does, choose the accounts they run as, and set the network and memory settings that every SQL Server needs.

### The services of an instance

The main service is **SQL Server (MSSQLSERVER)**, the database engine itself. If it is stopped, no one can use any database. The second is **SQL Server Agent (SQLSERVERAGENT)**, which runs scheduled jobs such as the nightly backup in Lesson 4. Agent is a separate service and starts separately, so a server can be up and answering queries while all of its scheduled jobs silently do not run. For a named instance, the names carry the instance name: `MSSQL$LEDGER` and `SQLAgent$LEDGER`.

A third service, **SQL Server Browser**, helps clients find named instances, because named instances may listen on a changing port. A server with only a default instance does not need it, and stopping it removes a service that would otherwise answer queries from anyone on the network.

### Which accounts the services use

Each service runs as a Windows account, and that account decides what the service can touch. If SQL Server runs as a domain administrator and an attacker finds a way to run commands through the database, they act as a domain administrator. If it runs as a low-privileged account, they do not.

The best choice is a **group managed service account (gMSA)**. Active Directory creates and rotates its password automatically, so nobody knows the password and nobody has to change it. The next choice is an ordinary domain user account with a very long password. Never use a domain admin account, and avoid Local System because it has far more rights than a database needs. The account needs only the rights that setup gives it, so do not add it to administrator groups.

When you need to change a service's account later, use **SQL Server Configuration Manager**, not the Services console. Microsoft's documentation says to use SQL Server tools for this, because Configuration Manager also updates the Windows local security store that protects the engine's service master key. The Services console changes only the logon, and it misses settings that the service depends on, so the engine can fail to start or fail to read its own protected data. Restarting the engine makes every database unavailable until it is back, so schedule the change for a maintenance window.

### How clients connect

Clients reach a default instance on **TCP port 1433**. A named instance uses a dynamic port by default, picking a free one each time it starts, unless you fix one in Configuration Manager, which Microsoft recommends. Clients find a dynamic port by asking SQL Server Browser, which listens on UDP port 1434, so a named instance on a dynamic port needs that port open as well. Open in Windows Firewall only the ports the application needs, and allow only the application servers if you can. A database port open to the whole network is open to every infected laptop on it, and one open to the internet will be attacked within hours. If the Ledger application runs on a server at `192.168.10.20`, the narrowest rule allows only that address. The firewall rule in the examples below uses a whole application subnet, which is a reasonable middle ground when several servers need access. Remember that a named instance on a changing port makes such rules hard to write, which is a good reason to give it a fixed port.

### Memory

By default SQL Server will use as much memory as it can get, because the database is faster when more data is cached in memory. On a dedicated server that is fine. On a server that also runs other software, or simply needs memory for Windows itself, SQL Server can starve everything else. Set **max server memory** to leave the operating system a share. The default is effectively no limit (2,147,483,647 MB), and Microsoft recommends setting an upper limit on every version. Since SQL Server 2019, setup suggests a value based on the memory it finds. On a 32 GB server, a cap of 26,624 MB leaves about 6 GB for Windows and other programs. This is a round figure for the example. Microsoft's starting formula subtracts the memory used by SQL Server's worker threads and a further 25 percent for allocations the cap does not control, so check the current page for your version, and watch memory use before you settle on a number.

### When it will not start

Start with the logs. The **SQL Server error log** shows what the engine was doing when it stopped, and the Windows **Application event log** shows service-level problems. A wrong service account password, a locked or missing file, or a port already in use are the usual causes. Read the first error in the log, not the last, because later errors are often consequences. For example, if the engine cannot open the file for the `master` database, many following lines complain about databases that are simply never started. Fix the first cause and the rest disappear. If the service stops immediately after you start it, check the account's password and its permission to the data folders before you do anything more drastic.

### In practice

List the services and the accounts they run as:

```powershell
Get-CimInstance Win32_Service -Filter "Name like '%SQL%'" |
  Select-Object Name, State, StartMode, StartName
```

`StartName` is the account. Anything unexpected here, such as an admin account, is a finding to fix.

Set Agent to start automatically, so scheduled backups run after a reboot:

```powershell
Set-Service -Name SQLSERVERAGENT -StartupType Automatic
Start-Service -Name SQLSERVERAGENT
```

Open the SQL port for the application subnet only:

```powershell
New-NetFirewallRule -DisplayName "SQL Server 1433" -Direction Inbound `
  -Protocol TCP -LocalPort 1433 -RemoteAddress 192.168.10.0/24 -Action Allow
```

Cap memory at 26,624 MB on a 32 GB server so Windows keeps about 6 GB:

```sql
EXEC sp_configure 'show advanced options', 1; RECONFIGURE;
EXEC sp_configure 'max server memory (MB)', 26624; RECONFIGURE;
```

The first line makes advanced options visible, because this setting is hidden by default. `RECONFIGURE` applies the change without a restart.

### Common mistakes

- Running SQL Server as a domain admin or as Local System because "it just works".
- Changing the service account in the Services console and breaking file access.
- Leaving max server memory at its default on a shared server.
- Opening port 1433 to the whole network, or to the internet.
- Forgetting to start SQL Server Agent, so the nightly jobs never run.

### Key ideas

- An instance is made of services: the engine, Agent, and Browser for named instances.
- Run each service as its own low-privileged account, ideally a gMSA, and change it in Configuration Manager.
- Port 1433 is the default; open it only to the machines that need it.
- Cap memory on shared servers, and read the error log first when a service will not start.

### Key terms

- **SQL Server Agent**: the service that runs scheduled jobs.
- **gMSA**: a group managed service account with an automatically managed password.
- **SQL Server Browser**: the service that tells clients which port a named instance uses.
- **Max server memory**: the cap on memory the database engine may use.
- **Configuration Manager**: the tool for SQL Server services and network settings.

## Lesson 3: Logins and permissions

The Ledger application is installed and the database exists, and now the question is who may do what in it. The finance team must read and change invoices. The vendor's installer says it needs "full rights". An intern in accounting should see nothing. Getting this right is the main way you protect the data, and the principle behind it is **least privilege**: every account starts with nothing and receives only what its job needs. This lesson explains the two layers of access in SQL Server, the roles that bundle permissions, and how to set up and review access for LedgerDB. You should finish able to give an application group exactly the access it needs and check that nobody has more.

### Two layers: login and user

Access has two layers, and people often confuse them. A **login** lets someone connect to the **instance**. It is the front door. It belongs to the instance, not to any database. A **database user** is that login's identity inside **one database**, and it carries the permissions in that database. A login with no user in a database can connect to the server but cannot open that database. This is a very common "it connects, but I get an error" problem.

With Windows authentication, the login is an Active Directory account. Create it for a **group**, such as `CORP\LedgerApp-Users`, instead of for each person. Then access changes happen in Active Directory by adding or removing group members, and nothing changes in SQL Server. This also gives you one place to answer the question "who can reach this database?".

### Roles: bundles of permissions

Granting permissions one by one is slow and error-prone, so SQL Server provides **roles**, named bundles of permissions that you add members to. There are two kinds.

**Server roles** give rights across the whole instance. The most powerful is `sysadmin`, which can do anything, including reading every database and changing the security settings, so keep it to a small administrator group.

**Database roles** give rights inside one database. `db_datareader` can read every table, `db_datawriter` can add, change and delete data in every table, and `db_owner` has full control of the database, including deleting it. The finance group in our example needs to read and write invoices, so `db_datareader` and `db_datawriter` are enough. It does not need `db_owner`.

### When the vendor asks for too much

Vendor documentation often says the application needs `sysadmin` or `db_owner`, because that is the quickest way for them to avoid permission problems. Ask what it really needs. Many applications need `db_owner` only during installation or upgrades, to create tables, and then work fine with read and write. A good practice is to grant the high role for the installation, then remove it and give the application the lower rights for daily use. Prefer a role you create for the application over `db_owner`.

### The sa login and permission states

The built-in **`sa` login** is a well-known target, because every attacker knows the name. With Windows-only authentication it cannot be used to sign in at all. If mixed mode is on, give it a long random password and disable it, since your own administrators sign in with their Windows accounts. Microsoft's advice is not to enable `sa` unless an application requires it, and setup creates it disabled when you choose Windows authentication.

Permissions themselves come in three states. A **grant** gives a permission. A **deny** blocks it, and it overrides any grant, even one coming from a different group or role. The one exception is `sysadmin`: Microsoft states that permissions cannot be denied to members of that role. A **revoke** simply removes an earlier grant or deny, returning to "nothing said". Because a deny wins over everything, it is hard to debug when it is forgotten, so use it sparingly.

### Reviewing access

Access drifts. People change jobs, someone adds a temporary account, and a support call ends with `sysadmin` granted "for now". Review the members of `sysadmin` regularly, and after every change. The list should contain your admin group and the service accounts that setup adds, and nothing else. Do the same for database roles, especially `db_owner`, and for logins that no longer match a real person. A login for someone who left the company two years ago is an open door, and removing the person from Active Directory does not remove a SQL login or a database user made for them directly, which is another reason to use groups. Write down who may have sysadmin and why, so that a surprising name in the list is easy to spot. When an application upgrade truly needs elevated rights, add the account for the upgrade window, note the date, and remove it afterwards. Adding and removing takes a minute, and forgetting to remove it is how "temporary" rights become permanent.

### In practice

Create the database, a login for the application group, and the user inside the database, with read and write rights:

```sql
CREATE DATABASE LedgerDB;
GO
CREATE LOGIN [CORP\LedgerApp-Users] FROM WINDOWS;
GO
USE LedgerDB;
CREATE USER [CORP\LedgerApp-Users] FOR LOGIN [CORP\LedgerApp-Users];
ALTER ROLE db_datareader ADD MEMBER [CORP\LedgerApp-Users];
ALTER ROLE db_datawriter ADD MEMBER [CORP\LedgerApp-Users];
```

`GO` is not SQL. It is a batch separator that tools such as SSMS and `sqlcmd` understand. The three steps run in order: the login at instance level, then the user in the database, then the roles.

Disable `sa` if mixed mode is on:

```sql
ALTER LOGIN sa DISABLE;
```

Check who is in the `sysadmin` role:

```sql
SELECT m.name
FROM sys.server_role_members rm
JOIN sys.server_principals r ON r.principal_id = rm.role_principal_id
JOIN sys.server_principals m ON m.principal_id = rm.member_principal_id
WHERE r.name = 'sysadmin';
```

This lists every member of the role. Anyone you do not recognise is a question to answer today.

### Common mistakes

- Granting `sysadmin` or `db_owner` to an application account to make an error go away.
- Creating one login per person instead of using a group.
- Leaving `sa` enabled with a weak password.
- Forgetting the database user, so the login connects but cannot open the database.
- Never reviewing who has sysadmin.

### Key ideas

- A login connects to the instance; a database user carries permissions inside one database.
- Use Active Directory groups as logins, and roles to bundle permissions.
- Give the application the read and write rights it needs, not `db_owner` or `sysadmin`.
- Deny overrides grant; review sysadmin membership regularly.

### Key terms

- **Login**: the account that lets someone connect to the instance.
- **Database user**: the login's identity inside one database.
- **Role**: a named set of permissions you can add members to.
- **db_owner**: the database role with full control of one database.
- **Least privilege**: giving only the access needed for the job.

## Lesson 4: Backups and restores

Imagine that at Northwind someone runs a faulty update in the Ledger application at 14:10 and half of the invoice amounts are overwritten. Last night's backup would bring back the data, but the whole morning's real work would be lost with it. Whether you can restore to 14:09 instead depends on decisions you made months earlier: the **recovery model** of the database and whether you were taking log backups. This lesson explains the kinds of SQL Server backup, how the recovery model decides what you can restore, and how to back up, check and test a restore of LedgerDB. You should finish able to design a backup plan for a database from what the business can afford to lose.

### Why SQL Server does its own backups

A database is in constant motion. SQL Server keeps recent changes in memory and in a **transaction log**, a file that records every change as it happens. If you simply copy the data file (`.mdf`) and log file (`.ldf`) of a running database, you capture them at different moments, and the copy may not open. SQL Server's own `BACKUP` command writes a consistent backup even while users are working, so a real backup always goes through it. File-copy tools and Windows backup (Module 44) are fine when they use SQL Server's VSS writer, but a plain file copy of a live database is not a backup.

### Three kinds of backup

A **full backup** copies the whole database. A **differential backup** copies what has changed since the last full backup. A **transaction log backup** copies the log, which holds the changes since the previous log backup. Before any restore on a database in Full recovery, take a **tail-log backup**, a log backup of the changes made since the last one, so that the latest work is not lost. Restoring means putting these back in order: the last full, then the latest differential if any, then every log backup after that. The log backups are what let you stop at an exact moment, such as 14:09, which is called a **point-in-time restore**. For the faulty update at 14:10, the sequence is: restore last night's full backup with the `NORECOVERY` option, which leaves the database ready for more restores, apply each log backup in order, and stop at 14:09. The database then comes back exactly as it was one minute before the damage, with the morning's real work intact.

### The recovery model decides what is possible

Each database has a **recovery model**, and it sets whether log backups are possible. In **Simple** recovery, SQL Server clears the log by itself, so there are no log backups, and you can restore only to the last full or differential backup. In **Full** recovery, SQL Server keeps the log until you back it up, so you can restore to any moment, but only if you take log backups regularly. If you choose Full and never back up the log, the log file grows until it fills the disk and the database stops.

New databases use the model of the instance's `model` database, which is Full in Standard and Enterprise editions and Simple in Express, so check it rather than assume. A third model, Bulk-logged, behaves like Full except that point-in-time restore is not supported. Match the model to what the business can lose. If a nightly full backup in Simple recovery is enough, up to a day of work could be lost, and finance must accept that. If one hour is the limit, use Full recovery with log backups every 15 minutes or so. This is the recovery point objective from Module 44, applied to a database.

### Where backups go, and how to trust them

Write backups to a different disk from the data, and copy them off the server too, following the 3-2-1 idea from Module 44. Use `WITH CHECKSUM`, so SQL Server checks each page as it writes it and can detect damage later, and `WITH COMPRESSION` to save space where your edition supports it.

A backup you have not restored is a guess. `RESTORE VERIFYONLY` checks that the file is readable and complete, which catches a damaged file, but only a real restore, under another name or on another server, proves that the database comes back and the application works with it.

### Scheduling and retention

SQL Server Agent runs the schedule, as a job with a T-SQL step and a time. The free Express edition has no Agent, so on Express you use Windows Task Scheduler to run `sqlcmd`. Retention is not automatic either. Something has to delete old backup files, or the disk fills, which brings us back to the full disk that stops a database. Decide how long you keep backups, for example 14 days on the server and longer in the off-site copy, and make the same job both write and clean up, so the two cannot drift apart. A backup job that only writes will work for weeks and then fail on the day the disk is full.

### In practice

Take a full backup:

```sql
BACKUP DATABASE LedgerDB
TO DISK = 'D:\SQLBackup\LedgerDB_full.bak'
WITH COMPRESSION, CHECKSUM, INIT;
```

`INIT` overwrites any backup already in that file, so use a different file name for each backup unless you mean to replace it.

Check it, then list what is inside it:

```sql
RESTORE VERIFYONLY FROM DISK = 'D:\SQLBackup\LedgerDB_full.bak' WITH CHECKSUM;
RESTORE HEADERONLY FROM DISK = 'D:\SQLBackup\LedgerDB_full.bak';
```

Test a restore under a different name, so the live database is untouched. `MOVE` gives the restored files new paths, which is needed because the original paths are in use:

```sql
RESTORE DATABASE LedgerDB_Test
FROM DISK = 'D:\SQLBackup\LedgerDB_full.bak'
WITH MOVE 'LedgerDB' TO 'D:\SQLTest\LedgerDB_Test.mdf',
     MOVE 'LedgerDB_log' TO 'D:\SQLTest\LedgerDB_Test.ldf',
     RECOVERY;
```

The first name after `MOVE` is the **logical file name** stored inside the backup, which `RESTORE FILELISTONLY` shows. `RECOVERY` finishes the restore and brings the database online.

Schedule it nightly as a SQL Server Agent job (in SSMS: SQL Server Agent, then Jobs, then New Job, with a T-SQL step and a daily schedule), or as a maintenance plan with a cleanup task. Delete backups older than 14 days with a PowerShell step or a scheduled task:

```powershell
Get-ChildItem D:\SQLBackup -Filter *.bak |
  Where-Object LastWriteTime -lt (Get-Date).AddDays(-14) |
  Remove-Item
```

Run the restore test on a schedule too, for example monthly, and write down the result.

### Common mistakes

- Copying database files while SQL Server is running and calling it a backup.
- Using Full recovery without log backups, until the log fills the disk.
- Keeping backups only on the same drive as the database.
- Never testing a restore.
- Setting up the job but leaving SQL Server Agent stopped.
- Overwriting the only backup, or keeping backups forever.

### Key ideas

- Use SQL Server's own backup; copying files of a live database is not a backup.
- Full, differential and log backups are restored in order, and log backups allow point-in-time restore.
- The recovery model decides whether log backups exist: Simple has none, Full needs them.
- Match the plan to the data the business can lose, and prove it with a test restore.

### Key terms

- **Full backup**: a copy of the whole database.
- **Differential backup**: a copy of the changes since the last full backup.
- **Transaction log backup**: a copy of the log, used for point-in-time restore.
- **Recovery model**: Simple, Full or Bulk-logged, which sets what you can restore.
- **RESTORE VERIFYONLY**: a check that a backup file is readable.

## Lesson 5: Maintenance basics

HQ-SQL01 has run quietly for a year. Then the Ledger month-end reports start taking ten minutes instead of two, and one Monday the D: drive is full and the database stops. Nothing was changed, and that is the point: a database that works on day one slows down and fills up unless someone looks after it. Maintenance is a small set of regular jobs, and the skill is knowing which ones matter, how often, and how to read the results. This lesson covers the checks for corruption, the care of indexes and statistics, disk space and the logs. By the end you should be able to put together a basic maintenance routine for an instance and explain why each part is there.

### Checking for corruption

Disks and memory can write bad data, and SQL Server only notices when it reads the damaged page. **`DBCC CHECKDB`** reads every page in a database and reports corruption. A weekly run is a common routine, and Microsoft says how often depends on the business and the environment. It also offers `WITH PHYSICAL_ONLY`, a lighter check designed for frequent use on busy production systems, with a full check run periodically. The reason to run it often is timing: if corruption appears and you find it a month later, every backup since then may contain it. Finding it quickly means you still have older, healthy backups to restore from. With `NO_INFOMSGS`, a clean database returns only "The command(s) completed successfully", and a clean result is what you want to see. If it reports errors, do not run its repair options as a first reaction. Microsoft recommends restoring from the last known good backup, and describes `REPAIR_ALLOW_DATA_LOSS` as an emergency last resort, because the repairs can delete pages and rows, sometimes losing more than a restore would. Instead, stop and find the last backup taken before the damage, restore it under another name and compare. Corruption is also a reason to look at the disk and the memory of the server, because the hardware that damaged one page will damage others.

### Keeping lookups fast: indexes and statistics

A table with a million invoices is searched using **indexes**, which work like the index of a book: a sorted list that lets SQL Server find rows without reading everything. As rows are added, changed and removed, the index pages end up out of order or only half full, which is **fragmentation**, and lookups slow down.

There are two repairs. **Reorganize** tidies the index in place and is light, so use it for moderate fragmentation. **Rebuild** creates the index again, which is heavier but thorough, so use it for high fragmentation. Older guides give fixed thresholds, such as reorganize between 5 and 30 percent and rebuild above 30 percent, and ignore small indexes. Microsoft's current guidance is more careful: index maintenance uses a lot of processor, memory and disk, and its benefit varies by workload, so measure whether it helps queries before doing it on a schedule, and prefer reorganizing, which is lighter and always online. Rebuilding every index every night is wasteful and generates large logs. A rebuild also refreshes the statistics described next, and often that is the real reason queries speed up afterwards.

**Statistics** are summaries of how the data is spread, such as how many invoices belong to each customer. The query optimizer reads them to choose a plan. When the statistics are out of date, it chooses badly, and a query that was fast becomes slow without any change to the query. SQL Server updates statistics automatically, and a scheduled update helps on busy tables.

### Watching space and the logs

Disk space is the most common reason a database stops. Watch the data volume, the log volume and the backup volume, and the size of the log file in particular, because a database in Full recovery whose log is never backed up (Lesson 4) fills the disk. Do not **shrink** data files on a schedule. Shrinking moves pages around, which fragments the indexes you have just repaired, and the file grows again the next day.

The **msdb** system database stores Agent job history and backup history, and it grows over time. Use the cleanup tasks to prune it. Also read the **error log** regularly. Failed logins, failed backups and corruption warnings all show up there, and often before users notice a problem.

### Scheduling

Many teams use a well-known free set of maintenance scripts, the Ola Hallengren solution, instead of writing their own. Whatever you choose, test it before relying on it. Schedule heavy jobs outside business hours, and make sure they do not overlap with backups, which would slow both. And look at the results: a job that fails every night but nobody reads is the same as having no job. A simple weekly rhythm works well: integrity check on the weekend, index and statistics maintenance on quiet nights, and a short daily look at disk space, failed jobs and the error log. A daily five-minute check catches most problems while they are still small, and it costs far less than the Monday outage.

### In practice

Check a database for corruption. `NO_INFOMSGS` hides the long list of normal messages so only problems appear:

```sql
DBCC CHECKDB (LedgerDB) WITH NO_INFOMSGS;
```

See how fragmented the indexes of a database are, ignoring the small ones:

```sql
SELECT OBJECT_NAME(ips.object_id) AS table_name, i.name AS index_name,
       ips.avg_fragmentation_in_percent, ips.page_count
FROM sys.dm_db_index_physical_stats(DB_ID('LedgerDB'), NULL, NULL, NULL, 'LIMITED') ips
JOIN sys.indexes i ON i.object_id = ips.object_id AND i.index_id = ips.index_id
WHERE ips.page_count > 1000
ORDER BY ips.avg_fragmentation_in_percent DESC;
```

The result shows the most fragmented indexes first. Fix a fragmented table with one of the two commands:

```sql
ALTER INDEX ALL ON dbo.Invoices REORGANIZE;   -- lighter, always online
ALTER INDEX ALL ON dbo.Invoices REBUILD;      -- heavy fragmentation
```

Update statistics, and see how much free space the drives have:

```sql
EXEC sp_updatestats;
EXEC xp_fixeddrives;
```

Read recent errors from the error log:

```sql
EXEC sp_readerrorlog 0, 1, 'error';
```

Run a maintenance command from PowerShell, which is also how you schedule one outside SQL Server Agent:

```powershell
Invoke-Sqlcmd -ServerInstance HQ-SQL01 -Query "DBCC CHECKDB (LedgerDB) WITH NO_INFOMSGS;"
```

`Invoke-Sqlcmd` comes with the SqlServer PowerShell module.

### Common mistakes

- Never running `DBCC CHECKDB`, then finding corruption after every backup also contains it.
- Rebuilding every index every night.
- Shrinking databases on a schedule.
- Ignoring disk space until the server stops.
- Scheduling maintenance during the backup window or during business hours.
- Setting up jobs and never reading their results.

### Key ideas

- Run `DBCC CHECKDB` weekly so corruption is found while older backups are still healthy.
- Reorganize first and rebuild only heavily fragmented indexes that matter; measure the benefit instead of rebuilding by habit.
- Keep statistics fresh, watch disk space and log size, and never shrink on a schedule.
- Prune msdb, read the error log, schedule outside business hours and read the results.

### Key terms

- **DBCC CHECKDB**: the command that checks a database for corruption.
- **Fragmentation**: index pages stored out of order or only partly full.
- **Statistics**: data distribution information the optimizer uses.
- **msdb**: the system database that holds Agent jobs and backup history.
- **Maintenance plan**: a scheduled set of maintenance tasks.
