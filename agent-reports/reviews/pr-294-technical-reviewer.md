[technical-reviewer] verdict: PASS
commit: ad36b521a8ca74df32c39e5e3bef5887661f498f

- Windows module 37 (Microsoft Hyper-V): file name, module number, five lesson titles and order match lib/path/curricula/windows-administration.json; all five sections present in each lesson; no visuals used.
- Accuracy checked against Microsoft Learn (Hyper-V module cmdlets): Install-WindowsFeature Hyper-V -IncludeManagementTools, Set-VMHost paths, New-VM Generation 2 with -NewVHDSizeBytes, Set-VMFirmware -FirstBootDevice, Set-VMMemory dynamic memory, New-VMSwitch External/Internal/Private, Set-VMNetworkAdapterVlan -Access, Checkpoint-VM -SnapshotName, Restore/Remove-VMCheckpoint, checkpoint types (Production default, Standard, ProductionOnly, Disabled), Set-VMReplicationServer, Enable-VMReplication (Kerberos port 80, certificate port 443, frequency 30 s / 5 min / 15 min), Start-VMFailover -AsTest and Stop-VMFailover. All correct.
- Teaching quality good; Replica-is-not-backup and checkpoint-hygiene points are accurate.
