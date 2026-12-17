[technical-reviewer] verdict: PASS
commit: 4d3b1e073730908d5bf86f20a354410c7d1b1af4

Re-review after the fix commit. File: content/lessons/windows-administration/44-enterprise-patch-management.md (the only file changed).
The one earlier finding is fixed: the unsupported `-IncludeRelatedComputers` switch is gone from the Get-WsusComputer example, which now reads `Get-WsusComputer -UpdateServer $wsus -ComputerUpdateStatus FailedOrNeeded`. Everything else I verified in the previous rounds is unchanged in this commit (I diffed against the last reviewed commit: a one-line change).
Source: cmdlet parameter list from my knowledge of the UpdateServices module; Microsoft Learn was not reachable from this session.
