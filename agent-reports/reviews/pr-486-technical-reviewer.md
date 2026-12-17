[technical-reviewer] verdict: PASS
commit: 631d05a856b0b58bd97fa2dff289df85072899b6

File: content/lessons/windows-administration/42-disaster-recovery.md
Curriculum fit: module 42 Disaster Recovery, five lessons with exact titles and order, all four sections each, no visuals, only this file changed. Cross-references (modules 23 AD, 27 DNS, 37 Hyper-V, 40 High Availability, 41 Backup & Recovery) match windows-administration.json.
Accuracy checked: RPO/RTO definitions and the backup-interval vs RPO example; Get-WBSummary / LastSuccessfulBackupTime; wbadmin start backup -allCritical -backupTarget -quiet; wbadmin get versions; wbadmin start sysrecovery (-version MM/DD/YYYY-HH:MM, -machine, -restoreAllVolumes, -recreateDisks) run from WinRE; Repair your computer > Troubleshoot > System Image Recovery; target disks at least as large; DC restore needs DSRM; Test-ComputerSecureChannel -Repair -Credential; New-VMSwitch -SwitchType Private and Connect-VMNetworkAdapter. All correct. Sources: knowledge of Microsoft docs (Learn not reachable from this session).
