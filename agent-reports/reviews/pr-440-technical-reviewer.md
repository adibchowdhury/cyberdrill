[technical-reviewer] verdict: CHANGES NEEDED
commit: ccf39face3b5c56f728f17aad1cf002b8f325b10

File: content/lessons/windows-administration/41-backup-and-recovery.md
Fit/structure: file name, 6 lessons, exact titles/order, and sections all match the curriculum JSON. No visuals used. Checked and correct: wbadmin start backup/systemstatebackup syntax, the WB* cmdlets and Set-WBSchedule, network-share backups keeping only the latest copy, VSS default schedule (7 AM and 12 noon on weekdays) and 64-copy limit, `vssadmin resize shadowstorage ... /maxsize=20%`, Win32_ShadowCopy.Create, wbadmin `-version:MM/DD/YYYY-HH:MM`, `-overwrite:CreateCopy|Skip`, Start-WBFileRecovery `-Option CreateCopyIfExists`, the Microsoft-Windows-Backup event log, Get-WBSummary properties, and 3-2-1-1-0.

Must fix:
1. Lesson 5 "In practice": both restore examples (`wbadmin start recovery ...` and `Start-WBFileRecovery ...`) leave out the switch that restores the original ACLs. They need `-restoreAllPermissions` for wbadmin and `-RestoreAllPermissions` for Start-WBFileRecovery. Without it, restored files inherit permissions from the target folder. The lesson says "keep the permissions on". The project ticket requires "Restore permissions with the files", and Lesson 6's test record expects "ACLs correct". Add the switch to both commands, with a sentence explaining it.
   Confidence: about 85%, from Microsoft Learn wbadmin start recovery and Start-WBFileRecovery docs.

Optional (not blocking):
- Lesson 5 BMR path in Server 2025 recovery media is Repair your computer, then Troubleshoot, then System Image Recovery. Adding "Troubleshoot" would be more exact.
- Lesson 4: the Veeam console is a separate component from the backup server service. Minor wording.
