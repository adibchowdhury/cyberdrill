# Module 47: Scripting and Automation with the CLI and PowerShell

Templates (modules 45 and 46) create resources. Scripts do the everyday work around them: stopping machines, tagging, cleaning up, reporting. A cloud administrator who can write a short, safe script saves hours every week and removes mistakes made by hand. This module covers the basics for the Az PowerShell module and the Azure CLI, loops and parameters, error handling, running a script on a schedule and testing before you let it loose.

## Lesson 1: Scripting basics for cloud admins

You have two command-line tools for Azure, and either can do most jobs. Pick the one that fits your team, and learn to read the other.

### Key ideas
- **Az PowerShell** (the `Az` module) is a set of PowerShell cmdlets such as `Get-AzVM`. It returns **objects**, so you filter and format with the pipeline, as you did in Windows Administration.
- The **Azure CLI** (`az`) is one program that returns JSON by default. You can change the output with `--output table` or `--output tsv`, and filter it with `--query`, which uses the JMESPath language.
- The **AWS CLI** (`aws`) works in the same way as `az`, and AWS Tools for PowerShell give cmdlets for AWS.
- Cloud Shell in the Azure portal gives you a browser terminal with both tools installed and already signed in. This is the quickest place to try a command.
- Sign in before you run anything: `Connect-AzAccount` for PowerShell and `az login` for the CLI. Always check which subscription is active before you run a command that changes something.
- A script is a text file you can read, review and keep in Git (module 48). A `.ps1` file is PowerShell. A `.sh` file is a Bash script.
- Azure also has built-in features that need no script. **Auto-shutdown** for a VM runs once a day at a set time. Use a script when you need a rule such as weekdays only, or a tag.

### In practice
- Sign in and check the context in PowerShell:

```powershell
Connect-AzAccount
Get-AzContext
Set-AzContext -Subscription "Contoso-Dev"
```

- Do the same in the CLI:

```bash
az login
az account show --output table
az account set --subscription "Contoso-Dev"
```

- List VMs with their power state in each tool:

```powershell
Get-AzVM -Status | Select-Object Name, ResourceGroupName, PowerState
```

```bash
az vm list --show-details --query "[].{name:name, rg:resourceGroup, state:powerState}" --output table
```

- Start every script file with a comment that says what it does and what it needs (the module, the permissions and the subscription).

### Common mistakes
- Running a command in the wrong subscription. Check `Get-AzContext` or `az account show` first.
- Copying a script from the internet and running it without reading it.
- Mixing PowerShell and Bash syntax. `$name = "x"` is PowerShell and `name="x"` is Bash.
- Giving your daily account Owner rights so scripts "just work". Use the least privilege that the script needs (module 11).

### Key terms
- **Az module**: the PowerShell module for Azure.
- **Azure CLI**: the `az` command-line tool.
- **JMESPath**: the query language behind `--query`.
- **Cloud Shell**: a browser terminal with the tools installed.

## Lesson 2: Loops, variables and parameters

Most cloud jobs are the same action on many resources. Loops, variables and parameters make a script do that and make it reusable.

### Key ideas
- A **variable** holds a value, so you set it once and use it many times.
- A **loop** repeats an action for each item in a list. In PowerShell, use `foreach` or `ForEach-Object`. In Bash, use `for` or `while read`.
- A **parameter** lets the person (or the scheduler) who runs the script pass in a value, such as a tag name, instead of editing the file.
- **Filter first, then act.** Select the resources you want with a tag or a name pattern, look at the list, and only then run the change.
- Tags are the best way to say which resources a script may touch (module 7). A tag such as `environment=dev` is a clear, visible rule.
- Make the script **idempotent**: safe to run twice. Stopping a VM that is already stopped should do nothing and cause no error, so check the state before you act.
- Use **splatting** or variables to keep long commands readable.

### In practice
- A PowerShell script with parameters that lists the dev VMs that are still running:

```powershell
param(
    [string]$TagName  = "environment",
    [string]$TagValue = "dev"
)

$vms = Get-AzVM -Status |
    Where-Object { $_.Tags[$TagName] -eq $TagValue -and $_.PowerState -eq "VM running" }

foreach ($vm in $vms) {
    Write-Output "Running: $($vm.Name) in $($vm.ResourceGroupName)"
}
```

- The same selection with the CLI, using `--query` to filter by tag:

```bash
az vm list --show-details \
  --query "[?tags.environment=='dev' && powerState=='VM running'].{name:name, rg:resourceGroup}" \
  --output tsv
```

- A Bash loop that reads that list and acts on each line:

```bash
az vm list --show-details \
  --query "[?tags.environment=='dev' && powerState=='VM running'].[name,resourceGroup]" \
  --output tsv |
while read -r name rg; do
  echo "Deallocating $name in $rg"
  az vm deallocate --name "$name" --resource-group "$rg" --no-wait
done
```

- On AWS, filter with tags and states:

```bash
aws ec2 describe-instances \
  --filters "Name=tag:environment,Values=dev" "Name=instance-state-name,Values=running" \
  --query "Reservations[].Instances[].InstanceId" --output text
```

### Common mistakes
- Hard-coding names and IDs that change between environments.
- Acting on everything because the filter matched too much. Print the list before the first run.
- Forgetting that tag names in a query can be case sensitive, and that some resources have no tag at all.
- Using `--no-wait` in a loop without checking the result later. The command returns before the work is done.

### Key terms
- **Parameter**: a value passed into a script when it runs.
- **Loop**: a way to repeat an action for each item.
- **Idempotent**: safe to run more than once with the same result.
- **Filter**: a rule that selects which resources to use.

## Lesson 3: Error handling

Scripts that run alone must expect failure. A script that fails silently is worse than one that stops and says why.

### Key ideas
- Commands can fail because of permissions, a name that does not exist, a resource that is locked or a timeout. Do not assume success.
- In PowerShell, many cmdlet errors are **non-terminating**: the script prints the error and keeps going. Add `-ErrorAction Stop` (or set `$ErrorActionPreference = "Stop"`) so the error stops the command and a `catch` block can handle it.
- A `try`, `catch` and `finally` block handles the error. Inside `catch`, `$_` is the error.
- In Bash, add `set -euo pipefail` near the top. It exits on an error, an unset variable or a failure inside a pipeline. The CLI sets an exit code you can test with `$?`, and non-zero means failure.
- One failure should not stop the whole job. Catch the error for one VM, log it and carry on with the next, then give the final exit code a non-zero value if anything failed.
- **Log** what the script did: the time, the resource, the action and the result. Output from Automation runbooks and Azure Functions appears in their logs and can go to Log Analytics (module 44).
- Never print secrets to the log.

### In practice
- Stop each VM inside a `try` block, and keep a count:

```powershell
$ErrorActionPreference = "Stop"
$failed = 0

foreach ($vm in $vms) {
    try {
        Write-Output "Stopping $($vm.Name)"
        Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force | Out-Null
        Write-Output "Stopped $($vm.Name)"
    }
    catch {
        $failed++
        Write-Error "Could not stop $($vm.Name): $($_.Exception.Message)"
    }
}

if ($failed -gt 0) { throw "$failed VM(s) failed to stop" }
```

- `Stop-AzVM` deallocates the VM by default, which stops the compute charge. Add `-StayProvisioned` only if you want to keep the allocation, which keeps billing.
- Check an exit code in Bash:

```bash
set -euo pipefail

if ! az vm deallocate --name "$name" --resource-group "$rg"; then
  echo "FAILED: $name" >&2
  failures=$((failures + 1))
fi
```

- Test a failure on purpose. Run the script with a VM name that does not exist and check that the error is clear.

### Common mistakes
- Using `try` and `catch` without `-ErrorAction Stop`, so the `catch` block never runs.
- Catching an error and doing nothing with it.
- Stopping at the first failure and leaving the other resources unprocessed.
- Writing credentials or tokens to the log.

### Key terms
- **Terminating error**: an error that stops a command and can be caught.
- **Exit code**: the number a program returns, where zero means success.
- **try / catch**: a block that runs recovery code when an error happens.
- **Log**: a record of what a script did.

## Lesson 4: Scheduling with Automation or Functions

A script on your laptop only runs when you do. To run it at 19:00 every weekday, it needs a place to run and a schedule.

### Key ideas
- **Azure Automation** runs **runbooks** (PowerShell or Python scripts) in the cloud. An Automation account has **schedules** that you link to a runbook.
- **Azure Functions** runs code when something triggers it. A **timer trigger** uses a six-field **NCRONTAB** expression: second, minute, hour, day, month, day of week. For example, `0 0 19 * * 1-5` means 19:00 on Monday to Friday.
- Time zones matter. Automation schedules let you choose a time zone. Function timer triggers use UTC unless you set the app's time zone setting, so check this when a script runs an hour out after the clocks change.
- The script needs an identity. Use a **managed identity** (module 11) and give it a role scoped to the resources it manages, such as Virtual Machine Contributor on the dev resource group. Then `Connect-AzAccount -Identity` signs in with no password to store.
- On AWS, the same pattern is **Amazon EventBridge Scheduler** starting a **Lambda** function or a Systems Manager Automation runbook.
- A scheduled job is quiet when it works, so also set an **alert** on failure (module 43).
- Store the script in Git (module 48) and treat the runbook as a deployed copy.

### In practice
- Connect inside a runbook using the managed identity, then run the stop logic:

```powershell
Connect-AzAccount -Identity | Out-Null
Set-AzContext -Subscription "Contoso-Dev" | Out-Null
# ... the stop logic from lesson 3 ...
```

- Give the Automation account's managed identity a narrow role:

```bash
az role assignment create \
  --assignee-object-id <principal-id> --assignee-principal-type ServicePrincipal \
  --role "Virtual Machine Contributor" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-dev
```

- Then, in the portal: open the Automation account, import or create the runbook, test it in the test pane, publish it, and under Schedules link a weekday schedule at 19:00 in the correct time zone.
- Check that it ran under **Jobs** and read the output.

### Common mistakes
- Using a personal account's saved password in an unattended script. It breaks when the password changes or the person leaves.
- Giving the identity Contributor on the whole subscription when one resource group is enough.
- Leaving the time zone to chance and stopping VMs at the wrong hour.
- Never checking the job history, so a failing schedule goes unnoticed for weeks.

### Key terms
- **Runbook**: a script that runs in Azure Automation.
- **Schedule**: a time rule that starts a runbook.
- **Timer trigger**: an Azure Functions trigger that runs on a schedule.
- **Managed identity**: an identity managed by Azure that a script uses to sign in without a secret.

## Lesson 5: Testing before running

A script that changes cloud resources has real effects and real costs. Test it in a safe way first.

### Key ideas
- Test in a **non-production** subscription or resource group first, with resources made for the test and tagged to match.
- Use a **dry run**. Many PowerShell cmdlets support `-WhatIf`, which says what would happen without doing it, and `-Confirm`, which asks first. Most CLI commands have no dry run, so print the list of targets (for example, with `echo`) before you add the real command.
- Build in your own dry run with a parameter such as `-DryRun`, and make that the default behaviour while you test.
- Test the edge cases: nothing matches the filter, a resource is already stopped, one resource is locked, you lack permission.
- Run it twice. The second run should do nothing and report no error.
- Read the result in the portal: check the Activity log (module 42) to see what the script changed and who it ran as.
- Keep a **rollback** in mind. Stopping a VM is easy to undo, deleting one is not. Keep scripts that delete things separate and require a human to confirm.
- Ask a colleague to review the script, as you would review any change.

### In practice
- A dry run with `-WhatIf` shows the action for each VM and changes nothing:

```powershell
Get-AzVM -Status |
    Where-Object { $_.Tags["environment"] -eq "dev" -and $_.PowerState -eq "VM running" } |
    ForEach-Object { Stop-AzVM -Name $_.Name -ResourceGroupName $_.ResourceGroupName -Force -WhatIf }
```

- Add a switch to your own script:

```powershell
param([switch]$DryRun)

foreach ($vm in $vms) {
    if ($DryRun) { Write-Output "DRY RUN: would stop $($vm.Name)"; continue }
    Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force
}
```

- Write a short test plan for the ticket:
  1. Create two dev VMs tagged `environment=dev` and one tagged `environment=prod`, all running.
  2. Run with `-DryRun` and check that only the two dev VMs are listed.
  3. Run for real and check that the two dev VMs are deallocated and the prod VM is untouched.
  4. Run again and check that nothing happens and no error appears.
  5. Attach the log to the ticket.

### Common mistakes
- Testing in production because the dev environment "looks the same".
- Testing only the case where everything works.
- Forgetting that a dry run proves the selection, not the permissions. Run a real test with the real identity as well.
- Changing the script after the test and deploying it without testing again.

### Key terms
- **Dry run**: running a script to show what it would do, without doing it.
- **-WhatIf**: a PowerShell switch that previews a change.
- **Edge case**: an unusual situation a script must still handle.
- **Rollback**: a way to undo a change.
