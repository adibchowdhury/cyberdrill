[technical-reviewer] verdict: PASS
commit: 32b60575ed8d650dee571e8630c6106b2e35da04

- powershell-pipeline: Get-Service | Where-Object Status -eq Running | Sort-Object Name | Select-Object Name, Status is valid PowerShell. Objects flow through the pipe and stopped services are filtered at Where-Object, as Microsoft Learn describes. NetworkMap, looping; registered and embedded; check files untouched.
