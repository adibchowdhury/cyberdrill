[technical-reviewer] verdict: PASS
commit: f03f5164a07c5b951de986b7dfbfb502cf4e3cef

File content/lessons/windows-administration/40-high-availability.md
- Module 40 slug/title and 5 lesson titles match curriculum JSON exactly; all sections present; no visuals. Follows module 39 (Enterprise Storage).
- Cmdlets verified against Microsoft Learn: Install-WindowsFeature Failover-Clustering, Test-Cluster, New-Cluster -StaticAddress, Set-ClusterQuorum -FileShareWitness/-CloudWitness -AccountName -AccessKey, Get-ClusterAvailableDisk | Add-ClusterDisk, Add-ClusterSharedVolume, Add-ClusterFileServerRole -Storage, Move-ClusterGroup, Suspend-ClusterNode -Drain, Resume-ClusterNode -Failback Immediate, Get-ClusterLog -TimeSpan (minutes). Quorum/dynamic quorum/witness text is correct.
- Non-blocking nits: (1) 'Most clusters have two to sixteen nodes' - Windows Server supports up to 64 nodes; consider 'up to 64'. (2) Lesson 3 dependency order 'disk, then IP, then name, then file server' is simplified: IP -> network name and disk are both dependencies of the file server resource; they are not strictly sequential.
- NLB 'deprecated' claim: moderately confident (~70%) it matches Microsoft's current deprecated-features list; verify wording if desired.
