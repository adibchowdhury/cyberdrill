# Module 54: Scripting and Automation with the CLI and PowerShell

Clicking in the portal does not scale. Once you do the same job twice, you write a script, and once the script works, you schedule it. This module covers the scripting basics every cloud administrator needs with Azure PowerShell and the Azure CLI, how to loop over resources with variables and parameters, how to handle errors, how to run a script on a schedule, and how to test it before it touches anything real.

## Lesson 1: Scripting basics for cloud admins

A script is a saved list of commands. In the cloud it has two big advantages over the portal: it does the same thing every time, and you can keep it in source control (module 55) so you can see who changed it and why.

### Key ideas
- Azure has two command-line tools. **Azure PowerShell** (the `Az` module) uses PowerShell cmdlets such as `Get-AzVM` that return objects. The **Azure CLI** (`az`) is a single program that returns JSON, a table or plain text. AWS has its own CLI (`aws`) and the AWS Tools for PowerShell. They do the same jobs, so use what your team already uses.
- PowerShell passes **objects** through the pipeline, so you filter on properties. The Azure CLI passes **text or JSON**, so you shape the output with `--query` (a JMESPath expression) and `--output`.
- Scripts need an identity. At your desk you sign in as yourself. A script that runs unattended should use a **managed identity** or a **service principal** (module 14, and module 61 for Key Vault) with only the permissions it needs.
- Choose the right subscription before you run anything. A script that runs against the wrong subscription is a common, expensive mistake.
- Stopping a VM from inside its operating system leaves it allocated and billed for compute. A VM that is **deallocated** releases the compute and stops that charge. In PowerShell, `Stop-AzVM` deallocates by default. In the CLI, use `az vm deallocate`, because `az vm stop` does not release compute.

### In practice
- Sign in, pick the subscription and list VMs with PowerShell:

```powershell
Connect-AzAccount
Set-AzContext -Subscription "Contoso-Dev"
Get-AzVM -Status | Select-Object Name, ResourceGroupName, PowerState
```

- The same job with the Azure CLI:

```bash
az login
az account set --subscription "Contoso-Dev"
az vm list --show-details --query "[].{name:name, group:resourceGroup, state:powerState}" --output table
```

- Save the commands in a file (`Stop-DevVms.ps1`, or `stop-dev-vms.sh` for the CLI) and run the file instead of typing the commands again.
- Put a comment at the top that says what the script does, what it needs and what it changes.

### Common mistakes
- Running a script as your own admin account when it should have a limited identity of its own.
- Forgetting to set the subscription, so the script runs against whatever was selected last.
- Using `az vm stop` or a shutdown from inside the VM and expecting the bill to stop.
- Copying a script from the internet and running it without reading it.

### Key terms
- **Azure PowerShell (`Az`)**: the PowerShell module for managing Azure resources.
- **Azure CLI (`az`)**: a cross-platform command-line tool for Azure.
- **Managed identity**: an identity Azure manages for a resource, so a script needs no stored password.
- **Deallocate**: stop a VM and release its compute so it is no longer billed for it.

## Lesson 2: Loops, variables and parameters

Most cloud jobs are the same action applied to many resources. Loops let one script handle ten VMs or a thousand. Parameters let the same script work in different places without editing it.

### Key ideas
- A **variable** holds a value you use more than once, such as a tag name. In PowerShell it starts with `$`. In Bash you assign without a space (`name=value`) and read with `$name`.
- A **loop** repeats commands for each item. PowerShell uses `foreach` or `ForEach-Object`. Bash uses `for ... in ... do ... done`.
- **Parameters** are the inputs to a script. A PowerShell `param()` block gives each one a name, a type and a default value. A script with parameters can run for `dev` today and `test` tomorrow.
- **Filter by tag before you act.** `az vm list` plus a `--query` filter, or `Get-AzVM` followed by `Where-Object`, picks the resources you want. Both filter on your machine after the full list comes back, so for very large estates use Azure Resource Graph to filter on the server. Tags are the usual way to say which resources a script may touch.
- Do not hard-code names, IDs or secrets. Pass them in as parameters, read them from the environment, or fetch secrets from a vault (module 61).

### In practice
- A PowerShell script that stops every VM with the tag `environment=dev`:

```powershell
param(
    [string]$TagName  = 'environment',
    [string]$TagValue = 'dev'
)

$vms = Get-AzVM -Status | Where-Object { $_.Tags[$TagName] -eq $TagValue }

foreach ($vm in $vms) {
    Write-Output "Stopping $($vm.Name) in $($vm.ResourceGroupName)"
    Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force
}
```

- The same idea in Bash with the Azure CLI:

```bash
tag_name="environment"
tag_value="dev"

for id in $(az vm list --query "[?tags.${tag_name}=='${tag_value}'].id" --output tsv); do
  echo "Deallocating $id"
  az vm deallocate --ids "$id"
done
```

- Run `az vm list` or `Get-AzVM` with your filter first and read the list. If it holds a VM you did not expect, fix the filter before you add the stop command.
- AWS works the same way: `aws ec2 describe-instances --filters "Name=tag:environment,Values=dev"` finds the instances and `aws ec2 stop-instances` stops them.

### Common mistakes
- Filtering on a tag that some resources spell differently (`Dev`, `dev`, `development`). Agree on tag values, and use Azure Policy (module 57) to enforce them.
- A loop that has no filter, so it acts on every VM in the subscription.
- Putting a name or password inside the script instead of a parameter.
- Forgetting to quote a variable in Bash, which breaks on names with spaces.

### Key terms
- **Variable**: a named value you can reuse.
- **Loop**: a construct that repeats commands for each item in a list.
- **Parameter**: an input you pass to a script when you run it.
- **Tag**: a name and value attached to a resource, used to find and group it.

## Lesson 3: Error handling

Scripts that run by themselves fail when nobody is watching. Error handling decides whether one bad VM stops the whole job, whether you find out, and whether the script leaves things half done.

### Key ideas
- PowerShell has two kinds of errors. A **terminating** error stops the script. A **non-terminating** error prints a message and the script carries on. Many cmdlets raise non-terminating errors by default, so a `try/catch` does not see them unless you ask.
- Add `-ErrorAction Stop` to a cmdlet, or set `$ErrorActionPreference = 'Stop'` at the top of the script, to turn errors into ones that `catch` can handle.
- `try` holds the risky command. `catch` runs if it fails. `finally` runs either way, which is where you clean up.
- Command-line tools such as `az` do not throw. They return an **exit code**: `0` means success and anything else means failure. In PowerShell read `$LASTEXITCODE`. In Bash read `$?`, or add `set -e` so the script stops on the first failure.
- Decide per script whether to **stop on the first failure** or **continue and report**. For a job that stops many independent VMs, continuing and listing the failures at the end is usually right.
- Make the script **idempotent**: safe to run twice. Stopping a VM that is already deallocated should not be an error. Check the state first, then act.
- Write down what happened. A log line for each action, and a non-zero exit code or an alert when something failed, is how the team finds out.

### In practice
- Check the state, handle failure per VM and report at the end:

```powershell
$ErrorActionPreference = 'Stop'
$failed = @()

foreach ($vm in $vms) {
    try {
        if ($vm.PowerState -eq 'VM deallocated') {
            Write-Output "Skipping $($vm.Name): already deallocated"
            continue
        }
        Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force | Out-Null
        Write-Output "Stopped $($vm.Name)"
    }
    catch {
        Write-Warning "Failed to stop $($vm.Name): $($_.Exception.Message)"
        $failed += $vm.Name
    }
}

if ($failed.Count -gt 0) { throw "Failed VMs: $($failed -join ', ')" }
```

- The CLI version checks the exit code:

```bash
if ! az vm deallocate --ids "$id"; then
  echo "FAILED: $id" >&2
  failures=$((failures + 1))
fi
```

- Use `Write-Output` for the record you want to keep and `Write-Warning` for failures you handle and carry on from. Automation services store the output of each run. Save `Write-Error` and `throw` for failures that should stop the script, and note that with `$ErrorActionPreference = 'Stop'` a `Write-Error` ends the script on the spot.

### Common mistakes
- Wrapping a cmdlet in `try/catch` without `-ErrorAction Stop`, so the catch block never runs.
- Hiding errors with `-ErrorAction SilentlyContinue` or `2>/dev/null`, so failures vanish.
- Reporting success at the end even though some VMs failed.
- A script that is not safe to run twice, so a retry makes things worse.

### Key terms
- **Terminating error**: an error that stops the script unless it is caught.
- **Exit code**: the number a command returns when it finishes; `0` means success.
- **Idempotent**: safe to run repeatedly with the same result.
- **`try/catch/finally`**: the PowerShell structure for handling errors.

## Lesson 4: Scheduling with Automation or Functions

A script on your laptop only runs when your laptop is on. Production automation runs in the cloud, on a schedule, under an identity of its own.

### Key ideas
- **Azure Automation** runs **runbooks** (PowerShell or Python scripts) in the cloud. An **Automation account** holds the runbooks, schedules and variables. Link a runbook to a **schedule** (once, daily, weekly, with a time zone and weekday selection) to run it automatically.
- Give the Automation account a **system-assigned managed identity**, grant it a role such as Virtual Machine Contributor at the narrowest scope that works, and sign in inside the runbook with `Connect-AzAccount -Identity`.
- **Azure Functions** can run the same code on a **timer trigger**. The schedule is a six-field NCRONTAB expression, and `0 0 19 * * 1-5` means 19:00 Monday to Friday. Function schedules use UTC unless you set the app's time zone (`WEBSITE_TIME_ZONE`), so check the time zone and daylight saving time.
- Microsoft also offers prebuilt solutions for starting and stopping VMs on a schedule, and Azure DevTest Labs has auto-shutdown. Check what exists before you write your own, and check that the version you pick is still supported.
- On AWS the equivalent is **EventBridge Scheduler** or a rule that triggers a **Lambda** function, or **Systems Manager Automation**. AWS also publishes an Instance Scheduler solution.
- Keep the schedule and the script in source control or a template (module 51), so you can rebuild them.

### In practice
- The top of a runbook that signs in with the managed identity and then stops the dev VMs:

```powershell
Connect-AzAccount -Identity | Out-Null
Set-AzContext -Subscription "Contoso-Dev" | Out-Null

# ... the loop and error handling from lessons 2 and 3 ...
```

- Create a schedule with the Azure CLI or the portal: name it, set the time (`19:00`), pick the time zone and recur on weekdays only. Link it to the runbook.
- Check the job history after the first scheduled run. Look at the status, the output stream and any errors.
- Add an alert (module 48) on failed runs so a broken job does not go unnoticed for weeks.

### Common mistakes
- Giving the automation identity Owner or Contributor on the whole subscription when it only needs to stop VMs.
- Scheduling in UTC and finding that the job runs an hour early or late after the clocks change.
- Storing a password in the runbook instead of using a managed identity.
- Never checking the job history, so a failure goes on for weeks.

### Key terms
- **Runbook**: a script that runs in Azure Automation.
- **Automation account**: the container for runbooks, schedules and variables.
- **Timer trigger**: an Azure Functions trigger that runs on a schedule.
- **NCRONTAB**: the cron-style expression format Azure Functions uses.

## Lesson 5: Testing before running

An automation that stops the wrong VM at 19:00 is worse than no automation. Test small, test safely and only then switch it on.

### Key ideas
- **`-WhatIf`** shows what a command would do without doing it. PowerShell commands that change things usually support it, and your own scripts can too if you add `[CmdletBinding(SupportsShouldProcess)]` and call `$PSCmdlet.ShouldProcess()` before the change.
- The Azure CLI has no general dry-run switch. Make your own: a `--dry-run` parameter that prints the commands instead of running them, or a read-only version of the script that only lists the targets.
- Test in a **non-production** subscription or resource group first, with a few throw-away VMs, some that match the filter and some that must not match.
- Test the **edge cases**: a VM already stopped, a VM with no tags, a VM name with a space, a permission that is missing, and a second run straight after the first.
- Check the **result**, not just the exit code. Confirm that the right VMs are deallocated and the others still run.
- Review the script with a colleague, and keep a change history in source control. Add a way to turn it off quickly, such as disabling the schedule.
- Linting tools such as PSScriptAnalyzer for PowerShell and ShellCheck for Bash catch common mistakes before you run anything.

### In practice
- A script with a safe preview:

```powershell
[CmdletBinding(SupportsShouldProcess)]
param([string]$TagValue = 'dev')

foreach ($vm in Get-AzVM -Status | Where-Object { $_.Tags['environment'] -eq $TagValue }) {
    if ($PSCmdlet.ShouldProcess($vm.Name, 'Deallocate')) {
        Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force | Out-Null
    }
}
```

- Run `./Stop-DevVms.ps1 -WhatIf` and read the list. Only when it is exactly right, run it for real on the test group.
- Run it twice and confirm the second run changes nothing and reports no errors.
- Trigger the schedule once on purpose, then check the logs. Keep a note of the date, the tester and the result.

### Common mistakes
- Testing only on a good day: no stopped VMs, no missing tags, no failures.
- Testing in production because it "is only a stop command".
- Not testing the identity, so the script works for the administrator and fails with its own limited permissions.
- No quick way to switch the automation off.

### Key terms
- **`-WhatIf`**: a PowerShell switch that shows what a command would do without doing it.
- **Dry run**: running a script in a mode that changes nothing and only reports.
- **PSScriptAnalyzer**: a static checker for PowerShell scripts.
- **Edge case**: an unusual input or state that can break a script.
