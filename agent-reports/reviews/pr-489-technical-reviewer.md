[technical-reviewer] verdict: CHANGES NEEDED
commit: de97e83c7b1f0c9889b49d6e01dedcde8ac08d19

File: content/lessons/windows-administration/44-enterprise-patch-management.md
Re-review after the fix commit. Both earlier findings are addressed: the WSUS server-side step (Options > Computers > Use Group Policy or registry settings on computers, groups created first, exact name match) is now in lessons 2 and 4, and the Get-WsusComputer example now passes -UpdateServer $wsus and uses FailedOrNeeded.
Curriculum fit is fine (module 44, five exact lesson titles, all sections, no visuals, only this file changed).
Changes needed:
1. Lesson 5 (In practice): `Get-WsusComputer ... -IncludeRelatedComputers` uses a parameter I do not believe exists. The cmdlet's switches are -IncludeSubgroups and -IncludeDownstreamComputerTargets. A learner pasting this gets "parameter cannot be found". Remove it (or use -IncludeSubgroups if you mean subgroups of a target group). Confidence: fairly high from memory of the cmdlet's parameter list; Microsoft Learn was not reachable from this session, so please confirm against the Get-WsusComputer reference page.
Everything else previously verified still stands (Patch Tuesday, ports 8530/8531, wsusutil, Invoke-WsusServerCleanup, CreateComputerTargetGroup, Approve-WsusUpdate, ConfigMgr SUP/ADR/maintenance windows).
