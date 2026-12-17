[technical-reviewer] verdict: CHANGES NEEDED
commit: c29234c19882792b9b940ece707c13cecb140332

File: content/lessons/windows-administration/44-enterprise-patch-management.md
Curriculum fit is fine (module 44, five exact lesson titles, all sections, no visuals, only this file changed).
Changes needed:
1. Lesson 2 (Key ideas) and lesson 4 (In practice): 'Enable client-side targeting' only works if the WSUS server is set to use it. By default WSUS is set to 'Use the Update Services console', so the policy is ignored and machines never join the Test/Pilot/Broad groups. Add the server-side step: WSUS console > Options > Computers > 'Use Group Policy or registry settings on computers' (and create the groups first), and say the GPO's target group name must match the WSUS group name exactly. Without it the ring design in lesson 4 silently fails. (High confidence; Microsoft WSUS client-side targeting documentation.)
2. Lesson 5 (In practice): the Get-WsusComputer example assigns $wsus but never uses it, so the cmd queries the default/local server rather than HQ-UPD01. Pass it: 'Get-WsusComputer -UpdateServer $wsus ...'. Also confirm the -ComputerUpdateStatus value you use is accepted (Microsoft Learn was not reachable from this session, so I could not check 'Needed'; 'FailedOrNeeded' is the value I am sure of).
Verified OK: Patch Tuesday = second Tuesday; WSUS ports 8530/8531; wsusutil postinstall CONTENT_DIR; Get-WsusServer, Invoke-WsusServerCleanup switches, CreateComputerTargetGroup, Get-WsusUpdate/Approve-WsusUpdate -TargetGroupName; ConfigMgr SUP, ADR, collections, maintenance windows, CCM_SoftwareUpdate in root\ccm\clientsdk; Get-WindowsUpdateLog; WSUS deprecation statement.
Minor, non-blocking: usoclient StartScan is undocumented and unreliable on newer builds; on Windows Server 2025 the 'Specify intranet Microsoft update service location' policy sits under 'Manage updates offered from Windows Server Update Service'.
