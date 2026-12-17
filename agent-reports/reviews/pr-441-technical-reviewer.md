[technical-reviewer] verdict: CHANGES NEEDED
commit: 5303059157af64c17f1b247201990c43a5651d93

File: content/lessons/cloud-administration/47-scripting-and-automation-with-cli-and-powershell.md
Fit/structure: file name, 5 lessons, exact titles/order, and sections all match the curriculum JSON. No visuals used. Azure facts check out (Stop-AzVM deallocates by default, `az vm stop` does not, NCRONTAB `0 0 19 * * 1-5`, WEBSITE_TIME_ZONE, Connect-AzAccount -Identity, -WhatIf/SupportsShouldProcess).

Must fix:
1. Lesson 3 "In practice" PowerShell example is broken. It sets `$ErrorActionPreference = 'Stop'` and then calls `Write-Error` inside `catch`. With Stop, Write-Error becomes a terminating error, so the script aborts on the first failed VM. `$failed += $vm.Name` never runs and the final "Failed VMs" summary is never reached. That contradicts the lesson's own "continue and report" advice. Change to `Write-Warning` (or `Write-Output`), and add `$failed += $vm.Name` before it. The "Use Write-Error for failures" bullet needs the same fix.
2. Lesson 1 Key ideas: "managed identity or a service principal (module 5 and module 52)" cites the wrong module. In the curriculum, module 14 is "Service Principals and Managed Identities", and module 5 is networking/CLI essentials. Use module 14 (plus 52 for Key Vault).
3. Lesson 2 Key ideas: "Filter on the server where you can" is wrong for the examples that follow. `az ... --query` (JMESPath) and `Where-Object` both filter on the client after the full list is returned. Reword (for example "filter by tag before acting") or mention Azure Resource Graph if server-side filtering is meant.

Confidence: items 1 and 2 high. Item 3 high on the technical point, and it is a small wording change. Sources: PowerShell about_Preference_Variables / Write-Error docs, Microsoft Learn Stop-AzVM, Azure Functions timer trigger docs.
