# Module 54: Scripting and Automation with the CLI and PowerShell

Clicking in the portal does not scale. Once you do the same job twice, you write a script, and once the script works, you schedule it. This module covers the scripting basics every cloud administrator needs with Azure PowerShell and the Azure CLI, how to loop over resources with variables and parameters, how to handle errors, how to run a script on a schedule, and how to test it before it touches anything real.

## Lesson 1: Scripting basics for cloud admins

Every cloud administrator eventually meets the same chore: a job that has to be done on twenty virtual machines, or every evening, or in three subscriptions. Doing it by clicking through the portal is slow, and worse, nobody can later say exactly what was clicked. A script solves both problems. In this lesson you will learn what a script is, which two command-line tools Azure gives you, how a script proves who it is, and how to run a first useful one safely. Throughout the module we follow one job: stopping the development virtual machines at Contoso so that they stop costing money overnight.

### Why script instead of clicking

A **script** is a text file containing commands, run in order, exactly as if you had typed them one after another. Suppose Contoso has fifteen development VMs that nobody needs at night. In the portal you would open each VM, press Stop and wait for the page to confirm. That takes half an hour, you may miss one, and next week you must do it again. A script that lists the right VMs and stops each one takes a few seconds to run, does the same thing every time, and can be started by a schedule instead of by you.

A script also leaves a record. Because it is a file, you can store it in source control, which is covered in module 55. Source control shows who changed the script, when and why, and lets you go back to an older version. A portal click leaves only a line in the activity log. For this reason many teams treat scripts, rather than portal clicks, as the proper way to change anything that happens more than once.

### Two tools for the same job

Microsoft gives you two command-line tools for Azure, and they do the same work in different styles. **Azure PowerShell** is a set of PowerShell commands, called cmdlets, in a module named `Az`. A cmdlet is named Verb-Noun, for example `Get-AzVM` to read virtual machines or `Stop-AzVM` to stop one. The **Azure CLI** is a separate program whose command is `az`. Its commands read like sentences: `az vm list` lists VMs, `az vm deallocate` deallocates one.

The deeper difference is what they pass along. PowerShell cmdlets return **objects**, which are structured items with named properties. You can pipe the result of `Get-AzVM` into another command and ask for `.Name` or `.Location` directly. The Azure CLI prints **JSON** by default, which is text with a defined structure, and you shape it with the `--query` option, which takes an expression in a query language called JMESPath, and with `--output` to choose table, JSON or plain text. Neither tool is better. Teams that already live in PowerShell choose Azure PowerShell, teams that write Bash on Linux or macOS choose the CLI, and many people use both. AWS follows the same pattern: the `aws` command-line interface, plus AWS Tools for PowerShell.

### Choosing where the script runs

Before any command that changes something, the script must know two things: who it is, and which subscription it is working on. At your own desk you sign in as yourself, with `Connect-AzAccount` in PowerShell or `az login` in the CLI, and a browser window asks for your password and any second factor. That is fine for you, but a script that runs at 19:00 when you are at home cannot answer a prompt, and it should not use your account anyway. Unattended scripts use their own identity: a **managed identity**, which Azure creates and looks after for a resource so that no password is stored anywhere, or a **service principal**, which is an account for an application. You give that identity only the permissions the job needs, using the role assignments from the earlier access control modules. Lesson 4 shows a managed identity in use.

The subscription matters just as much. Your sign-in may give you access to several subscriptions, and the tools remember whichever one was selected last. If the last session was in production and your script does not say otherwise, a command meant for development acts on production. So a good script selects its subscription explicitly with `Set-AzContext -Subscription` or `az account set --subscription`, as its first action.

### Stopping versus deallocating

One detail belongs in the first script because it affects the bill. A VM that has merely been shut down is still **allocated**, which means Azure keeps its processor and memory reserved for it, and you keep paying for that compute. Only a **deallocated** VM has given its compute back and stopped that charge. Its disks remain and still cost money, but the larger compute charge ends. In PowerShell, `Stop-AzVM` deallocates by default, and the `-StayProvisioned` switch is what keeps the VM allocated and billed. In the CLI the opposite is true: `az vm stop` powers the VM off but leaves it allocated, and you need `az vm deallocate` to release the compute. Many administrators have stopped a fleet with `az vm stop`, felt pleased, and received an unchanged bill.

### In practice

Contoso's cloud team wants to see its development VMs and their power state. First with PowerShell. The script signs in, selects the subscription and lists the VMs with their status; `-Status` makes `Get-AzVM` fetch the power state, which it otherwise leaves out.

```powershell
Connect-AzAccount
Set-AzContext -Subscription "Contoso-Dev"
Get-AzVM -Status | Select-Object Name, ResourceGroupName, PowerState
```

The output is a table with one row per VM, for example `app-dev-01   rg-app-dev   VM running`. The same job with the Azure CLI uses `--show-details`, which adds the power state, and `--query` to keep only the columns you want:

```bash
az login
az account set --subscription "Contoso-Dev"
az vm list --show-details --query "[].{name:name, group:resourceGroup, state:powerState}" --output table
```

Save either set of commands in a file such as `Get-DevVms.ps1` or `list-dev-vms.sh`, and put a comment at the top that says what it does, what it needs and what it changes. A colleague who finds the file in a year will thank you. AWS administrators do the same thing with `aws sts get-caller-identity` to confirm who they are before running anything else.

### Common mistakes

- Running a script as your own administrator account when it should have a limited identity of its own.
- Forgetting to set the subscription, so the script runs against whatever was selected last.
- Using `az vm stop`, or shutting down from inside the VM, and expecting the bill to stop.
- Copying a script from the internet and running it without reading it.

### Key ideas

- A script repeats the same commands the same way every time and can be stored in source control.
- Azure PowerShell returns objects; the Azure CLI returns text or JSON that you shape with `--query` and `--output`.
- An unattended script needs its own identity with only the permissions it needs.
- Always select the subscription explicitly.
- Only a deallocated VM stops its compute charge: `Stop-AzVM` deallocates by default, `az vm stop` does not.

### Key terms

- **Script**: a text file of commands that run in order.
- **Azure PowerShell (`Az`)**: the PowerShell module for managing Azure resources.
- **Azure CLI (`az`)**: a cross-platform command-line tool for Azure.
- **Managed identity**: an identity Azure manages for a resource, so a script needs no stored password.
- **Deallocate**: stop a VM and release its compute so it is no longer billed for it.

## Lesson 2: Loops, variables and parameters

Listing VMs is a start, but real jobs act on many resources, and the same script should work in more than one place. Three ideas make that possible: variables to hold values, loops to repeat an action, and parameters to let the person running the script change the inputs without editing the file. By the end of this lesson you will be able to read and write a script that stops every Contoso VM carrying a particular tag, in PowerShell and in Bash with the Azure CLI.

### Variables hold values you reuse

A **variable** is a named place that stores a value. If the tag name `environment` appears in four places in your script, you do not want four copies, because one typo breaks the script and a rename means four edits. You store it once and refer to it by name. In PowerShell a variable starts with a dollar sign: `$TagName = 'environment'`, and spaces around the equals sign are fine. In Bash you write `tag_name="environment"` with no spaces around the equals sign, and read it back with `$tag_name`.

Variables can also hold the results of commands. In PowerShell, `$vms = Get-AzVM -Status` stores the list of VM objects, so the rest of the script can use that list without asking Azure again. In Bash you capture text with `$(command)`. The Azure CLI hands you text, so a Bash variable normally holds names or IDs, while a PowerShell variable holds whole objects with properties you can read.

### Tags decide what a script may touch

A loop applies an action to everything in a list, so everything depends on the list being right. In Azure the usual way to say "these are the development machines" is a **tag**, a name and value pair such as `environment=dev` attached to a resource. A script that stops VMs should select them by tag, never by guessing from names or stopping everything in the subscription.

PowerShell filters in the pipeline. `Get-AzVM -Status | Where-Object { $_.Tags['environment'] -eq 'dev' }` reads every VM and keeps those whose tag matches; inside the braces, `$_` means the item currently being examined. The CLI filters with the JMESPath query: `az vm list --query "[?tags.environment=='dev'].id" --output tsv` keeps the VMs whose tag matches and prints just their resource IDs, one per line. Both approaches fetch the full list first and filter on your machine. That is perfectly good for hundreds of VMs. For very large estates, Azure Resource Graph, which searches resources across subscriptions on the server, is the better tool.

### Loops repeat the action

A **loop** runs the same commands once for each item in a list. PowerShell offers `foreach ($vm in $vms) { ... }`, which sets `$vm` to each VM in turn. Bash offers `for id in ...; do ... done`, which sets `$id` to each line of the list. The body of the loop contains the action, for example stopping the VM, and it can use the current item's properties. The loop is the reason a script scales: fifteen VMs and fifteen hundred are the same ten lines.

Because the loop acts on whatever the list contains, a wrong filter becomes a wrong action, multiplied. The safest habit is to build the script in two steps: first write only the filter and run it so that it prints the list, then read the list with your own eyes, and only then add the stop command inside the loop.

Notice why the CLI example asks for `--output tsv`. TSV means tab-separated values: plain text with no quotes or brackets, one value per line when you ask for a single column. The default JSON output would wrap every ID in quotation marks and brackets, and the Bash loop would then try to deallocate a VM called `"/subscriptions/..."`, quotes included. Choosing the output format that suits the next command is a habit worth building early.

### Parameters make a script reusable

A **parameter** is an input the script receives from outside. Without parameters, running the script for the test environment means editing the file, and every edit risks a mistake or an untracked change. In PowerShell a `param()` block at the top declares each input with a name, a type and an optional default value. Run `./Stop-TaggedVms.ps1 -TagValue test` and the same script now handles test. In Bash, parameters arrive as `$1`, `$2` and so on, or you read environment variables.

Parameters also keep secrets and environment details out of the file. Never write a password, a key or a subscription-specific ID into a script that is stored in source control. Pass the value in as a parameter, read it from an environment variable, or fetch it from a secret store such as Key Vault, covered in module 61.

### In practice

This PowerShell script stops every VM whose `environment` tag matches the value you give, defaulting to `dev`. Read it from the top: the parameters, then the filter, then the loop.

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

`-Force` stops PowerShell asking "are you sure?" for each VM, which an unattended script needs. The Bash equivalent loops over resource IDs and deallocates each one:

```bash
tag_name="environment"
tag_value="dev"

for id in $(az vm list --query "[?tags.${tag_name}=='${tag_value}'].id" --output tsv); do
  echo "Deallocating $id"
  az vm deallocate --ids "$id"
done
```

Before you add the stop commands, run just the `az vm list` or `Get-AzVM` line and read the output. If a VM you did not expect appears, fix the filter first. The same pattern works on AWS: `aws ec2 describe-instances --filters "Name=tag:environment,Values=dev"` finds instances by tag, and `aws ec2 stop-instances` stops them.

### Common mistakes

- Filtering on a tag that people spell differently (`Dev`, `dev`, `development`). Agree on the values, and enforce them with Azure Policy (module 57).
- A loop with no filter, so it acts on every VM in the subscription.
- Putting a name, ID or password in the script instead of a parameter.
- Not quoting a Bash variable, which breaks on names containing spaces.

### Key ideas

- Variables store values once so the script can reuse them.
- Tags tell a script which resources it may act on; filter by tag before acting.
- A loop applies an action to each item in a list, so the list must be checked first.
- Parameters let one script serve many environments without editing it.
- Keep secrets out of scripts: use parameters, the environment, or a vault.

### Key terms

- **Variable**: a named value you can reuse.
- **Loop**: a construct that repeats commands for each item in a list.
- **Parameter**: an input you pass to a script when you run it.
- **Tag**: a name and value attached to a resource, used to find and group it.
- **JMESPath**: the query language the Azure CLI's `--query` option uses.

## Lesson 3: Error handling

A script you run at your desk fails in front of you, and you can read the red text and react. A script that runs at night fails alone. Error handling is how you decide in advance what happens when a command fails: whether the script stops, whether it carries on with the other VMs, whether anyone finds out, and whether a second run can repair the first. We continue with the Contoso stop script and make it behave properly when something goes wrong.

### Two kinds of error in PowerShell

PowerShell distinguishes **terminating** errors, which stop the script unless something catches them, from **non-terminating** errors, which print a message and let the script continue with the next command. Most cmdlets raise non-terminating errors by default. That surprises beginners: they wrap a command in `try/catch`, the command fails, and the `catch` block never runs, because from PowerShell's point of view nothing terminating happened.

The fix is to ask for terminating behaviour. Adding `-ErrorAction Stop` to a single cmdlet turns its errors into terminating ones, and setting `$ErrorActionPreference = 'Stop'` at the top of a script does so for the whole script. After that, a failing command jumps straight to the `catch` block.

### try, catch and finally

The structure has three parts. The **`try`** block holds the risky command. The **`catch`** block runs only if something in `try` fails, and inside it the variable `$_` holds the error, whose message is in `$_.Exception.Message`. The **`finally`** block runs whether or not there was an error, which makes it the place for cleanup, such as closing a connection or removing a temporary file.

Where you put the structure decides how the script copes with failure. Put `try/catch` around the whole loop and the first failing VM ends the job. Put it inside the loop, around one VM, and a failure on VM number three is recorded while VMs four to fifteen are still stopped. For a job that handles many independent machines, handling the error per VM is usually right, and the script reports all failures together at the end.

### Command-line tools return exit codes

Programs such as `az`, `aws` or `git` do not throw errors in the PowerShell sense. When they finish they return a number, the **exit code**. By convention `0` means success and anything else means failure. In PowerShell the exit code of the last external program is in `$LASTEXITCODE`. In Bash it is in `$?`. You must test it yourself; if you do not, the script moves on as if nothing happened. Bash can be told to stop at the first failure by putting `set -e` at the top, which suits a short script that must not continue after an error. For a loop that should carry on, test each command with `if ! command; then ... fi`.

### Be safe to run twice

Jobs fail halfway. The network drops, a token expires, the scheduler retries. The script is then run again, and it must not make things worse. A script with this property is **idempotent**: running it twice leaves things as if it had run once. For the stop script that means checking the state first. A VM that is already deallocated is skipped with a note rather than treated as an error. This makes retries safe and lets you re-run the script by hand after fixing a problem without wondering what it already did.

A common Bash trap deserves a warning here. `set -e` stops the script on a failing command, but not inside an `if` test, and not for every part of a pipeline. If you pipe one command into another, only the last command's exit code counts unless you also add `set -o pipefail`. Short scripts that must be strict often start with `set -euo pipefail`, which also stops on unset variables, so a mistyped variable name fails loudly instead of expanding to nothing.

### Make failure visible

A script that fails silently is the worst case, because everyone believes the job is working. Record what happens: one line for each VM, saying what was done or what failed. In PowerShell `Write-Output` produces the normal record, `Write-Warning` flags a problem you have handled, and `throw` ends the script with an error. Finish by reporting honestly. If any VM failed, the script should end with an error or a non-zero exit code, which the scheduler records as a failed run and which can raise an alert, covered in the monitoring modules. Ending with "Done" after three failures is a lie that costs you later.

### In practice

This loop checks the state first, handles each VM separately and reports at the end:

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

Read it step by step. `$vms` comes from `Get-AzVM -Status`, so each VM carries its `PowerState`. The skip line makes it idempotent. The catch block records the failure and keeps going, and the last line turns any recorded failure into a failed run. The CLI version tests the exit code of each command:

```bash
failures=0
for id in $(az vm list --query "[?tags.environment=='dev'].id" --output tsv); do
  if ! az vm deallocate --ids "$id"; then
    echo "FAILED: $id" >&2
    failures=$((failures + 1))
  fi
done
[ "$failures" -eq 0 ] || exit 1
```

Here `>&2` sends the message to the error stream, and `exit 1` ends the script with a failing code so the scheduler can see it.

### Common mistakes

- Wrapping a cmdlet in `try/catch` without `-ErrorAction Stop`, so the catch block never runs.
- Hiding errors with `-ErrorAction SilentlyContinue` or `2>/dev/null`, so failures vanish.
- Reporting success at the end even though some VMs failed.
- Writing a script that is not safe to run twice, so a retry makes things worse.

### Key ideas

- Terminating errors stop a script; non-terminating errors do not, and `try/catch` only sees terminating ones.
- `-ErrorAction Stop` or `$ErrorActionPreference = 'Stop'` makes errors catchable.
- Command-line tools signal failure through their exit code, which you must check.
- Handle errors per item when items are independent, and report all failures at the end.
- Make scripts idempotent by checking state before acting, and make failures visible.

### Key terms

- **Terminating error**: an error that stops the script unless it is caught.
- **Exit code**: the number a command returns when it finishes; `0` means success.
- **Idempotent**: safe to run repeatedly with the same result.
- **`try/catch/finally`**: the PowerShell structure for handling errors.

## Lesson 4: Scheduling with Automation or Functions

A script on your laptop runs only when you run it, and only while the laptop is on and signed in. Contoso wants its development VMs stopped at 19:00 every weekday whether or not anyone remembers. That requires the script to live in the cloud, start on a schedule and sign in with an identity of its own. This lesson covers the two main Azure services for that, Azure Automation and Azure Functions, and the AWS equivalents.

### Azure Automation and runbooks

**Azure Automation** is a service that runs your scripts in the cloud. A script stored there is called a **runbook**, and runbooks can be written in PowerShell or Python. The runbooks live in an **Automation account**, which also holds the schedules, variables and credentials they use. For PowerShell, Azure currently supports runtime versions 7.6, 7.4 and 5.1, and Microsoft recommends choosing a long-term supported version such as 7.4 for new runbooks. Pick the runtime first and import modules for that same runtime, because modules are installed per version.

To run on a timetable you create a **schedule**, which defines a start time, a time zone and how it recurs: once, hourly, daily, weekly or monthly, with weekday selection for weekly schedules. Then you link the schedule to the runbook. Each execution is recorded as a **job**, with its status and output, which is what you read when something goes wrong.

### How the runbook signs in

The runbook has no browser and no human, so it cannot sign in as you. Instead you switch on a **system-assigned managed identity** for the Automation account. Azure creates the identity, owns its credentials and deletes it with the account, so there is no password to store or leak. You then grant that identity a role on the resources it needs. The narrowest sensible grant for the stop job is the Virtual Machine Contributor role on the development resource group, not Contributor or Owner on the whole subscription. Inside the runbook the first line is `Connect-AzAccount -Identity`, which means "sign in as the identity of the place I am running", followed by selecting the subscription. If someone later changes the runbook to do something harmful, the damage is limited to what the identity may do.

### Azure Functions and the timer trigger

**Azure Functions** runs small pieces of code, called functions, in response to events. A **timer trigger** is an event that fires on a schedule, so a function with a timer trigger is another way to run a recurring job, and it suits teams that already write Functions in languages such as C#, Python or PowerShell. The schedule is an **NCRONTAB** expression with six fields: second, minute, hour, day, month, day of week (a five-field form without the seconds is also accepted). `0 0 19 * * 1-5` therefore means second 0 of minute 0 of hour 19, every day of every month, Monday to Friday, which is 19:00 on weekdays.

Time zones are the usual trap. Functions interprets the expression in UTC unless you set an app setting named `WEBSITE_TIME_ZONE` to a time zone name, for instance `Eastern Standard Time` on Windows or `America/New_York` on Linux. With the setting in place, Azure adjusts for daylight saving changes, so the job stays at 19:00 local time all year. Without it you would have to convert to UTC yourself, and because New York is five hours behind UTC in winter and four hours behind in summer, a fixed UTC time of 23:00 is 19:00 local time in summer but 18:00 in winter. The documentation gives two value formats: on Windows, a time zone name as listed by `tzutil.exe /L`; on Linux, a name from the tz database, and there the setting applies to the Premium and Dedicated plans. On Linux in the Consumption and Flex Consumption plans it is not supported, so check the plan before relying on it. Unlike queue triggers, a timer trigger does not retry a failed run: the function simply runs again at the next scheduled time.

### Choosing and checking what exists

Before building your own, check whether Azure already does the job. Azure DevTest Labs and the VM auto-shutdown setting turn VMs off at a set time without any code, and Microsoft has published solutions for starting and stopping VMs on a schedule, such as Start/Stop VMs v2, which is built on Azure Functions and Logic Apps and no longer receives new features. Use what suits you, and check that the version is still supported, because old solutions get retired. Write your own when you need rules the ready-made options cannot express, such as "stop VMs by tag unless they are tagged `keepalive`". On AWS the same jobs are done with **Amazon EventBridge Scheduler**, which triggers a **Lambda** function, or with Systems Manager Automation; AWS also publishes an Instance Scheduler solution.

Whichever service you use, keep the script and the schedule in source control or in a template, as module 51 describes. Then the whole setup can be rebuilt if the account is lost or copied to a second subscription.

### In practice

The top of the Contoso runbook signs in with the managed identity, then reuses the loop and error handling from lessons 2 and 3:

```powershell
Connect-AzAccount -Identity | Out-Null
Set-AzContext -Subscription "Contoso-Dev" | Out-Null

# ... the loop and error handling from lessons 2 and 3 ...
```

Create the schedule in the portal or with the Azure CLI: name it `weekdays-19-00`, set the time to 19:00, pick the Contoso time zone and recur weekly on Monday to Friday. Link it to the runbook. The next morning, open the Automation account, look at the job list, and read the job's status and its output stream. A "Completed" status with output lines such as `Stopped app-dev-01` is what you want to see. Finally, add an alert on failed jobs, as in module 48, so that a broken job is noticed the same evening and not after a month of unexpectedly high bills.

### Common mistakes

- Giving the automation identity Owner or Contributor on the whole subscription when it only needs to stop VMs.
- Scheduling in UTC and finding that the job runs an hour early or late after the clocks change.
- Storing a password in the runbook instead of using a managed identity.
- Never checking the job history, so a failure goes on for weeks.

### Key ideas

- Automation runbooks and Function timer triggers run scripts in the cloud on a schedule.
- A managed identity gives the job an identity without any stored password; grant it the narrowest role that works.
- NCRONTAB has six fields, and Functions uses UTC unless `WEBSITE_TIME_ZONE` is set.
- Check for ready-made options before writing your own.
- Check job history and alert on failures.

### Key terms

- **Runbook**: a script that runs in Azure Automation.
- **Automation account**: the container for runbooks, schedules and variables.
- **Timer trigger**: an Azure Functions trigger that runs on a schedule.
- **NCRONTAB**: the cron-style expression format Azure Functions uses.
- **Job**: one recorded execution of a runbook.

## Lesson 5: Testing before running

An automation that stops the wrong VMs at 19:00 is worse than no automation, because it does damage on time and without anyone watching. Testing is how you find out what the script will really do before it does it. In this lesson you will learn the preview switches that show an action without performing it, how to build a safe test environment, which awkward cases to try, and how to prepare an emergency off switch.

### Preview first with WhatIf

Many PowerShell commands that change something accept the **`-WhatIf`** switch. With it the command does not act; it prints what it would have done, such as "What if: Performing the operation Stop-AzVM on target app-dev-01". `Stop-AzVM` supports it, so you can try the stop job against real resources and see the exact list of targets without stopping anything.

Your own scripts can offer the same safety. Add `[CmdletBinding(SupportsShouldProcess)]` above the `param()` block, and wrap each change in `if ($PSCmdlet.ShouldProcess($target, 'action')) { ... }`. When someone runs the script with `-WhatIf`, `ShouldProcess` returns false and prints the message instead, so the change is skipped. The script now previews itself, which is much better than a preview a colleague has to imagine.

### Dry runs where there is no WhatIf

The Azure CLI has no general dry-run switch, and many individual commands have none either. Build your own. The simplest design is a `--dry-run` parameter: if it is set, the script prints the command it would run, such as `az vm deallocate --ids <id>`, and does not run it. Another design is a read-only twin of the script that only lists the targets. Either way, the rule is the same: you must be able to see what the script will touch before it touches it, and that preview must use the same filter as the real run, otherwise it proves nothing.

### A safe place to test

Run the first real tests somewhere that cannot hurt anyone: a **non-production** subscription or a separate resource group containing a few cheap throwaway VMs. Make the test group deliberate. Include VMs that match the filter and must be stopped, and VMs that must be left alone, such as one tagged `environment=prod` and one with no tags at all. After the run, check the result in Azure and not just in the script's output: the matching VMs should show as deallocated and the others still running. A script can print "Stopped" and still be wrong, for example by acting on the wrong resource group.

### Awkward cases

Scripts rarely break on the case you imagined; they break on the odd one. Try these on purpose. A VM that is already stopped, to confirm the script skips it quietly. A VM with no tags at all, where reading a missing tag must not crash the filter. A VM name containing a space or capital letters. A VM in a resource group the identity cannot touch, to see the permission error handled as lesson 3 describes. And a second run straight after the first, which should change nothing and report no errors. If it does either, the script is not yet idempotent.

Test the identity as well. A script that works when you run it as an administrator may fail when it runs as its own managed identity, because the identity has fewer permissions. Always do at least one test run as the identity the schedule will really use.

Do not forget the cost of the test itself. The throwaway VMs bill while they exist, so give the test resource group a clear name such as `rg-script-test`, tag it with an owner, and delete the whole group when testing is finished. Deleting a resource group removes everything inside it in one step, which is exactly why a test group must never contain anything you want to keep.

### Review, lint and an off switch

Ask a colleague to read the script before it goes live. A second reader spots a filter that is too wide in seconds. Tools help too: PSScriptAnalyzer checks PowerShell for common mistakes and poor practice, and ShellCheck does the same for Bash, both without running the script. Keep the script in source control so that every change is reviewed and recorded.

Finally, decide how you will stop it. If the automation misbehaves at 19:00, you need a fast, obvious way to turn it off, such as disabling the schedule in the Automation account. Write that step in the script's header comment, where whoever is on call will find it.

### In practice

This version of the stop script previews itself:

```powershell
[CmdletBinding(SupportsShouldProcess)]
param([string]$TagValue = 'dev')

foreach ($vm in Get-AzVM -Status | Where-Object { $_.Tags['environment'] -eq $TagValue }) {
    if ($PSCmdlet.ShouldProcess($vm.Name, 'Deallocate')) {
        Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force | Out-Null
    }
}
```

Run `./Stop-DevVms.ps1 -WhatIf` and read every line it prints. When the list is exactly the VMs you expect, run it for real on the test resource group, then run it a second time and confirm that nothing changes and no errors appear. Next, trigger the schedule once on purpose, by starting the runbook from the portal or waiting for the next slot, and read the job output. Keep a short note of the date, who tested and what the result was, so the team knows how far the script has been trusted.

### Common mistakes

- Testing only on a good day: no stopped VMs, no missing tags, no failures.
- Testing in production because it "is only a stop command".
- Not testing the identity, so the script works for the administrator and fails with its own limited permissions.
- Having no quick way to switch the automation off.

### Key ideas

- `-WhatIf` and dry runs show what a script would do without doing it.
- Test in a non-production subscription with throwaway VMs, including ones that must not be touched.
- Test the awkward cases, a second run, and the real identity.
- Check the actual result in Azure, not only the script's output.
- Review, lint and keep the script in source control, and know how to switch it off.

### Key terms

- **`-WhatIf`**: a PowerShell switch that shows what a command would do without doing it.
- **Dry run**: running a script in a mode that changes nothing and only reports.
- **PSScriptAnalyzer**: a static checker for PowerShell scripts.
- **ShellCheck**: a static checker for Bash scripts.
- **Edge case**: an unusual input or state that can break a script.
