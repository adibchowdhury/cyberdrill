[technical-reviewer] verdict: PASS
commit: a6c995b119d8b37984c221273068875d9141e6a4

File: content/lessons/windows-administration/43-database-administration.md
Curriculum fit: module 43 Database Administration, five lessons with exact titles and order, all four sections each, no visuals, only this file changed.
Accuracy checked: setup.exe unattended switches (/Q /ACTION=Install /FEATURES=SQLENGINE /INSTANCENAME=MSSQLSERVER /SQLSYSADMINACCOUNTS /SQLSVCACCOUNT with gMSA 'name$' needing no password /AGTSVCACCOUNT /AGTSVCSTARTUPTYPE /SQLBACKUPDIR /TCPENABLED /IACCEPTSQLSERVERLICENSETERMS); Windows-only auth is the default without /SECURITYMODE; mixed mode needs /SECURITYMODE=SQL and /SAPWD; services MSSQLSERVER, SQLSERVERAGENT, MSSQL$NAME, SQLAgent$NAME; port 1433; max server memory 26624 MB on a 32 GB server; Configuration Manager for service accounts; login/user/role model; ALTER LOGIN sa DISABLE; backup types, recovery models, WITH COMPRESSION, CHECKSUM, INIT; RESTORE VERIFYONLY/HEADERONLY; MOVE with default logical names LedgerDB and LedgerDB_log; Express has no Agent; DBCC CHECKDB, sys.dm_db_index_physical_stats, sp_updatestats, xp_fixeddrives, sp_readerrorlog, Invoke-Sqlcmd from the SqlServer module. All correct.
Non-blocking: RESTORE HEADERONLY lists the backup sets in the file; RESTORE FILELISTONLY lists the files and is what you need for the MOVE names.
