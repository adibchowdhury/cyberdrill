[technical-reviewer] verdict: PASS
commit: a5412e8bdd592023e1308794942dd148fc6d4334

Re-review of Windows module 41. The must-fix is resolved: both restore examples now include -restoreAllPermissions / -RestoreAllPermissions, with a sentence explaining that without it restored files take the target folder's permissions (per Microsoft Learn wbadmin start recovery and Start-WBFileRecovery). The optional 'Troubleshoot' step in the BMR path was also added. I compared the file with the version I reviewed before: those are the only changes.
