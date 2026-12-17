[technical-reviewer] verdict: PASS
commit: 30feb6d6ad24fbaf644e516a9e281514a9c3e65d

Cloud module 40. Titles, order and sections match the JSON. No visuals.
Checked: DefaultPolicy (daily, 30 days), soft delete 14 days, GRS default and lock after protection, Recovery Services vs Backup vault workloads, instant restore 1-5 days, VSS vs file-system consistency, `az backup` commands and `--retain-until dd-mm-yyyy`, AWS Backup plan JSON and cron expression, Vault Lock, restore creates new resources. All correct to my knowledge (Microsoft Learn was not reachable in this run).
Non-blocking: Azure is moving monitoring toward Business Continuity Center; "Backup center" may be renamed in the portal, worth a recheck on a later edit.
