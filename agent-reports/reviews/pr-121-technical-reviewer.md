[technical-reviewer] verdict: PASS
commit: 3055f58e8c91b8fad2b90aee8572c72f3ab5bdbf

- Fit: file 25-advanced-active-directory.md, 5 lessons match the JSON titles in order, all sections present, no visuals. Backlog change only ticks module 25.
- Accuracy checked: five FSMO roles and scope, infrastructure master/GC rule, Move-ADDirectoryServerOperationMasterRole transfer and -Force seize, netdom query fsmo, intra-site notification vs 180-minute (min 15) site link default, conflict resolution order, repadmin /syncall /AdeP, New-ADReplicationSite/Subnet/SiteLink parameters, nltest /dsgetsite, GC ports 3268/3269, NTDS Settings options=1, dcdiag /e /q, required services and logs.
- Minor, not blocking: Set-ADObject -Replace @{options = 1} overwrites the whole options value; fine on a default DC. Source: Microsoft Learn AD DS documentation, from knowledge, not re-fetched.
