# Module 47: Database Administration

Vendor applications often need a database, and on Windows that database is usually **Microsoft SQL Server**. You do not need to be a database developer to run one. The sysadmin's job is to install it securely, run it under the right accounts, control who can connect and what they can do, back it up, prove the backups restore, and keep it healthy. This module covers those five jobs, using one example server, HQ-SQL01, and one application database, LedgerDB.

## Lesson 1: Install SQL Server

SQL Server installs as an **instance**: one copy of the database engine with its own databases, settings and services. The **default instance** is reached by the server name alone (HQ-SQL01). A **named instance** is reached as `HQ-SQL01\NAME`. A vendor application usually works with the default instance unless its documentation says otherwise.

### Key ideas
- Plan before you run setup. Decide the edition, the instance name, the service accounts, the disk layout and who the administrators are. Several of these are hard to change later.
- Check the vendor's list of supported SQL Server versions first. An application certified for one version may not be supported on a newer one.
- Install SQL Server on a member server, never on a domain controller. Give it enough memory and put data files, log files and backups on **separate volumes** when you can. A full backup disk should not stop the database.
- **Authentication mode** is chosen at install time. **Windows authentication** uses Active Directory accounts and is the secure default. **Mixed mode** also allows SQL logins with passwords, including the built-in `sa` account. Choose mixed mode only if the application needs it.
- You must name at least one **sysadmin**: the account that has full control of the instance. Use a named admin group, not a personal account.
- Install only the features you need. For most applications that is the **Database Engine Services**. Every extra feature adds services and attack surface.
- SQL Server Management Studio (SSMS) is a separate download. It is a tool for administrators, so install it on an admin workstation rather than on every server.

### In practice
- The setup wizard works, but a command-line install is repeatable and easy to document. Run it from the installation media:

```cmd
setup.exe /Q /ACTION=Install /FEATURES=SQLENGINE /INSTANCENAME=MSSQLSERVER ^
  /SQLSYSADMINACCOUNTS="CORP\SQL-Admins" ^
  /SQLSVCACCOUNT="CORP\svc-sql$" ^
  /AGTSVCACCOUNT="CORP\svc-sqlagent$" /AGTSVCSTARTUPTYPE=Automatic ^
  /SQLBACKUPDIR="D:\SQLBackup" /TCPENABLED=1 ^
  /IACCEPTSQLSERVERLICENSETERMS
```

- `MSSQLSERVER` is the instance name that means "the default instance". Leaving out `/SECURITYMODE` keeps Windows authentication only. Mixed mode needs `/SECURITYMODE=SQL` and an `/SAPWD` value.
- A dollar sign at the end of an account name, as in `svc-sql$`, is how a **group managed service account (gMSA)** is written. Setup does not need a password for it.
- Confirm the install:

```powershell
Get-Service -Name 'MSSQLSERVER','SQLSERVERAGENT'
sqlcmd -S HQ-SQL01 -E -Q "SELECT @@VERSION"
```

`-E` means "use my Windows login".

### Common mistakes
- Adding the person doing the install, instead of a group, as the only sysadmin.
- Choosing mixed mode "just in case". It adds a password-guessing target.
- Installing every feature on the media.
- Putting databases, logs and backups on the C: drive with the operating system.
- Installing a SQL Server version the application vendor does not support.

### Key terms
- **Instance**: one running copy of the SQL Server database engine.
- **Default instance**: the instance reached by the server name alone.
- **Authentication mode**: Windows only, or Windows plus SQL logins (mixed).
- **sysadmin**: the fixed server role with full control of an instance.
- **SSMS**: SQL Server Management Studio, the graphical admin tool.

## Lesson 2: SQL Server services

An instance is a set of Windows services. Knowing which service does what, and which account each runs as, lets you troubleshoot a server that will not start and keep a compromised service from taking over the domain.

### Key ideas
- The main services are **SQL Server (MSSQLSERVER)**, the database engine, and **SQL Server Agent (SQLSERVERAGENT)**, which runs scheduled jobs such as backups. A named instance shows as `MSSQL$NAME` and `SQLAgent$NAME`.
- The **SQL Server Browser** service helps clients find named instances. A server with only a default instance does not need it.
- Run each service under its own low-privileged account. A **gMSA** is best, because Active Directory manages and rotates its password. A normal domain user account with a long password is the next choice. Never use a domain admin account.
- Service accounts need only the rights setup gives them. Do not add them to administrator groups.
- Clients reach a default instance on **TCP port 1433**. A named instance uses a port picked at startup unless you fix it. Open only the ports the application needs in Windows Firewall, and allow only the application servers if you can.
- SQL Server uses as much memory as it is allowed. On a server that also runs other things, set **max server memory** so the operating system keeps some.
- Change service accounts in **SQL Server Configuration Manager**, not in the Services console. Configuration Manager also sets the file permissions and keys the service needs.

### In practice
- List the services and the accounts they use:

```powershell
Get-CimInstance Win32_Service -Filter "Name like '%SQL%'" |
  Select-Object Name, State, StartMode, StartName
```

- Set Agent to start automatically, so scheduled backups run after a reboot:

```powershell
Set-Service -Name SQLSERVERAGENT -StartupType Automatic
Start-Service -Name SQLSERVERAGENT
```

- Open the SQL port for the application subnet only:

```powershell
New-NetFirewallRule -DisplayName "SQL Server 1433" -Direction Inbound `
  -Protocol TCP -LocalPort 1433 -RemoteAddress 192.168.10.0/24 -Action Allow
```

- Cap memory on a 32 GB server so Windows keeps about 6 GB:

```sql
EXEC sp_configure 'show advanced options', 1; RECONFIGURE;
EXEC sp_configure 'max server memory (MB)', 26624; RECONFIGURE;
```

- If SQL Server will not start, read the **SQL Server error log** (SSMS, or the `Log` folder of the instance) and the Windows Application event log. A wrong service account password or a locked file is a common cause.

### Common mistakes
- Running SQL Server as a domain admin or as Local System because "it just works".
- Changing the service account in the Services console and breaking file access.
- Leaving max server memory at its default on a shared server.
- Opening port 1433 to the whole network, or to the internet.
- Forgetting to start SQL Server Agent, so the nightly jobs never run.

### Key terms
- **SQL Server Agent**: the service that runs scheduled jobs.
- **gMSA**: a group managed service account with an automatically managed password.
- **SQL Server Browser**: the service that tells clients which port a named instance uses.
- **Max server memory**: the cap on memory the database engine may use.
- **Configuration Manager**: the tool for SQL Server services and network settings.

## Lesson 3: Logins and permissions

Access has two layers. A **login** lets someone connect to the instance. A **database user** maps a login into one database and carries that database's permissions. Giving people exactly the access their job needs, and no more, is the main way you protect the data.

### Key ideas
- With Windows authentication, create the login for an **Active Directory group**, such as `CORP\LedgerApp-Users`, not for each person. Membership changes in AD and nothing changes in SQL Server.
- **Server roles** grant instance-wide rights. `sysadmin` can do anything, so keep it to a small group of administrators.
- **Database roles** grant rights inside one database. `db_datareader` can read all tables, `db_datawriter` can change data, and `db_owner` has full control of that database.
- A vendor's application often asks for `db_owner` or `sysadmin`. Ask what it really needs. Many work with read, write and a few extra permissions.
- The built-in **`sa` login** is a well-known target. With Windows-only authentication it cannot be used to sign in. If mixed mode is on, give it a long random password and disable it.
- Use **least privilege**: a user starts with nothing and receives only what is needed. Prefer a role you have created for the application over `db_owner`.
- Permissions are **granted**, **denied** or **revoked**. A `DENY` overrides a `GRANT`, so use it sparingly.

### In practice
- Create the database, a login for the application group, and the user inside the database:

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

- Disable `sa` if mixed mode is on:

```sql
ALTER LOGIN sa DISABLE;
```

- Check who is in the sysadmin role:

```sql
SELECT m.name
FROM sys.server_role_members rm
JOIN sys.server_principals r ON r.principal_id = rm.role_principal_id
JOIN sys.server_principals m ON m.principal_id = rm.member_principal_id
WHERE r.name = 'sysadmin';
```

- Review this list after every change. It should contain your admin group and the service accounts setup adds, and nothing else.

### Common mistakes
- Granting `sysadmin` or `db_owner` to an application account to make an error go away.
- Creating one login per person instead of using a group.
- Leaving `sa` enabled with a weak password.
- Forgetting the database user, so the login connects but cannot open the database.
- Never reviewing who has sysadmin.

### Key terms
- **Login**: the account that lets someone connect to the instance.
- **Database user**: the login's identity inside one database.
- **Role**: a named set of permissions you can add members to.
- **db_owner**: the database role with full control of one database.
- **Least privilege**: giving only the access needed for the job.

## Lesson 4: Backups and restores

A database is useless without a backup you have actually restored. SQL Server writes its own backup files, which are consistent even while the database is in use. Copying the `.mdf` and `.ldf` files of a running database is not a backup.

### Key ideas
- A **full backup** copies the whole database. A **differential backup** copies what changed since the last full backup. A **transaction log backup** copies the log, and lets you restore to a point in time.
- The **recovery model** decides whether log backups are possible. In **Simple**, the log clears itself and you can only restore to the last full or differential backup. In **Full**, you must back up the log regularly (or it grows without limit), and you can restore to any moment.
- Match the recovery model to what the business can lose. A nightly full backup in Simple recovery means up to a day of lost work. If that is too much, use Full recovery and frequent log backups.
- Write backups to a different disk from the data, and copy them off the server as well. Follow the 3-2-1 idea from Module 44.
- Use `WITH CHECKSUM` so SQL Server checks pages as it writes them, and `WITH COMPRESSION` to save space where your edition supports it.
- **A backup you have not restored is a guess.** `RESTORE VERIFYONLY` checks the file is readable, but only a real restore, to another name or another server, proves it works.
- SQL Server Agent runs the schedule. The free Express edition has no Agent, so use Task Scheduler with `sqlcmd` there.
- Retention is not automatic. Something has to delete old files, or the disk fills.

### In practice
- Take a full backup:

```sql
BACKUP DATABASE LedgerDB
TO DISK = 'D:\SQLBackup\LedgerDB_full.bak'
WITH COMPRESSION, CHECKSUM, INIT;
```

- Check it, then list what is in it:

```sql
RESTORE VERIFYONLY FROM DISK = 'D:\SQLBackup\LedgerDB_full.bak' WITH CHECKSUM;
RESTORE HEADERONLY FROM DISK = 'D:\SQLBackup\LedgerDB_full.bak';
```

- Test a restore under a different name, so the live database is untouched. `MOVE` gives the restored files new paths:

```sql
RESTORE DATABASE LedgerDB_Test
FROM DISK = 'D:\SQLBackup\LedgerDB_full.bak'
WITH MOVE 'LedgerDB' TO 'D:\SQLTest\LedgerDB_Test.mdf',
     MOVE 'LedgerDB_log' TO 'D:\SQLTest\LedgerDB_Test.ldf',
     RECOVERY;
```

- Schedule it nightly as a SQL Server Agent job (SSMS: SQL Server Agent, then Jobs, then New Job, with a T-SQL step and a daily schedule), or as a maintenance plan with a cleanup task.
- Delete backups older than 14 days with a PowerShell step or a scheduled task:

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

### Key terms
- **Full backup**: a copy of the whole database.
- **Differential backup**: a copy of the changes since the last full backup.
- **Transaction log backup**: a copy of the log, used for point-in-time restore.
- **Recovery model**: Simple, Full or Bulk-logged, which sets what you can restore.
- **RESTORE VERIFYONLY**: a check that a backup file is readable.

## Lesson 5: Maintenance basics

A database that works on day one slows down and fills up without care. Maintenance is a small set of regular jobs. Set them up once, schedule them, and look at the results.

### Key ideas
- **Integrity checks** (`DBCC CHECKDB`) read every page and report corruption. Run one at least weekly, so you find damage while you still have backups that predate it.
- **Index maintenance** keeps lookups fast. As data changes, indexes become **fragmented**. A common rule is to reorganize at moderate fragmentation and rebuild at high fragmentation, and to ignore small indexes.
- **Statistics** tell the query optimizer how data is spread. Out-of-date statistics lead to slow plans. SQL Server updates them automatically, and a scheduled update helps on busy tables.
- **Disk space** is the most common cause of an outage. Watch data, log and backup volumes, and the size of the log file.
- Keep the **msdb** database tidy. It stores job and backup history and grows over time. Use the cleanup tasks to prune it.
- Read the **error log** regularly. Failed logins, failed backups and corruption warnings show up there.
- Do not shrink data files on a schedule. It fragments indexes and the file just grows again.
- Many teams use a well-known free maintenance script set, the Ola Hallengren solution, instead of writing their own. Whatever you use, test it before relying on it.
- Schedule heavy jobs outside business hours, and keep them from overlapping with backups.

### In practice
- Check a database for corruption:

```sql
DBCC CHECKDB (LedgerDB) WITH NO_INFOMSGS;
```

- See how fragmented a database's indexes are:

```sql
SELECT OBJECT_NAME(ips.object_id) AS table_name, i.name AS index_name,
       ips.avg_fragmentation_in_percent, ips.page_count
FROM sys.dm_db_index_physical_stats(DB_ID('LedgerDB'), NULL, NULL, NULL, 'LIMITED') ips
JOIN sys.indexes i ON i.object_id = ips.object_id AND i.index_id = ips.index_id
WHERE ips.page_count > 1000
ORDER BY ips.avg_fragmentation_in_percent DESC;
```

- Fix a fragmented index:

```sql
ALTER INDEX ALL ON dbo.Invoices REORGANIZE;   -- moderate fragmentation
ALTER INDEX ALL ON dbo.Invoices REBUILD;      -- heavy fragmentation
```

- Update statistics, and see free space on the drives:

```sql
EXEC sp_updatestats;
EXEC xp_fixeddrives;
```

- Read recent errors:

```sql
EXEC sp_readerrorlog 0, 1, 'error';
```

- Run a maintenance job from the command line, which is also how you schedule it outside SQL Server Agent:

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

### Key terms
- **DBCC CHECKDB**: the command that checks a database for corruption.
- **Fragmentation**: index pages stored out of order or only partly full.
- **Statistics**: data distribution information the optimizer uses.
- **msdb**: the system database that holds Agent jobs and backup history.
- **Maintenance plan**: a scheduled set of maintenance tasks.
