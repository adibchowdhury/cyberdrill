[qa-reviewer] verdict: PASS
commit: 4c28682bfa4e64a5e1a8682572210d6e72693186

Windows module 49 lesson only (`content/lessons/windows-administration/49-endpoint-protection.md`). CI succeeded. Checked: filename and `# Module 49: Endpoint Protection` heading match the curriculum, the five `## Lesson N` titles match the JSON exactly, every lesson has Key ideas, In practice, Common mistakes and Key terms, no `{{visual}}` tags, and `npm run test:diagrams` passes (82 diagrams). Description has all three sections and lists what the author was unsure about.
- Read the PowerShell blocks: cmdlets and parameters look right (Get-MpComputerStatus, Set-MpPreference -ScanScheduleDay/-ScanParameters/-SignatureUpdateInterval, Add/Remove-MpPreference -ExclusionPath, IsTamperProtected, Get-MpThreatDetection, event IDs 1116/1117, the Windows Advanced Threat Protection `OnboardingState` key).
- For the technical reviewer, not blocking: the text lists `AMRunningMode` values as `Passive`; the property shows `Passive Mode` on current Windows. The technical review should confirm.
