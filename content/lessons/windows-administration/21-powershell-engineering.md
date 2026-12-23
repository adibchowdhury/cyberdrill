# Module 21: PowerShell Engineering

## Lesson 1: Advanced functions and parameter validation

In earlier modules you wrote scripts that did a job once, on your own, and you were there to watch. Engineering means writing PowerShell that other people run, on servers you are not looking at, with input you did not choose. That code has to check what it is given, behave like the built-in cmdlets, and fail in a way the caller can understand. The tool for this is the **advanced function**. The example for this lesson is a function that stops processes that have been running too long, written the way a careful colleague would write it.

### From a basic function to an advanced one

A basic function is a block of code with a name and, perhaps, a `param()` list. It works, but it behaves differently from `Get-Service` or `Stop-Process`. It has no `-Verbose` switch, no `-ErrorAction`, and it cannot be previewed. Adding one line, `[CmdletBinding()]`, above `param()` turns it into an **advanced function**. PowerShell then gives it the **common parameters** automatically, including `-Verbose`, `-Debug`, `-ErrorAction` and `-ErrorVariable`, with no extra code from you. Anyone who knows how cmdlets work already knows how to use your function.

The `param()` block lists the inputs. Each input is a variable with a type, such as `[string]$Name` or `[int]$MinutesOld`. Giving a type matters, because PowerShell converts and checks the value before your code starts. If someone passes the word "abc" to an `[int]` parameter, PowerShell refuses with a clear message and your code never runs.

### Rejecting bad input early

A change that fails halfway is worse than one that never starts. If a function stops five of ten processes before noticing a bad value, you have a half-finished job to clean up. **Validation attributes** are rules you place on a parameter so that PowerShell refuses wrong values at the door:

- `[ValidateSet('Spooler','W32Time')]` allows only the listed values, and also gives tab completion.
- `[ValidateRange(1, 1440)]` allows only numbers in a range.
- `[ValidatePattern('^[A-Z]{3}-\d{2}$')]` requires a match to a regular expression.
- `[ValidateNotNullOrEmpty()]` rejects blank values.
- `[ValidateScript({ Test-Path $_ })]` runs your own test, where `$_` is the supplied value.

Marking a parameter `[Parameter(Mandatory)]` makes PowerShell ask for it if the caller leaves it out. These attributes document the function as well: someone reading the `param()` block can see what a valid call looks like.

### Taking input from the pipeline

Cmdlets can be chained with `|`, so the objects one command produces become the input of the next. For your function to take part, a parameter needs `[Parameter(ValueFromPipeline)]`, which accepts whole objects, or `ValueFromPipelineByPropertyName`, which matches an incoming object's property to the parameter's name. The body of the function is then split into three blocks. `begin` runs once before anything arrives, `process` runs once for each object, and `end` runs once after the last. If you put your logic outside a `process` block, it runs only for the final object, which is a common surprise.

Sometimes a function should be callable in two exclusive ways, for example by `-Name` or by `-Id`. **Parameter sets** do this: you give each parameter a `ParameterSetName`, and PowerShell picks the set that matches what the caller supplied and rejects mixes. `Get-Command Get-Process -Syntax` shows how the built-in commands use them.

### Safe changes with -WhatIf

Any function that changes something should support `-WhatIf`, which tells you what would happen without doing it, and `-Confirm`, which asks before each change. Write `[CmdletBinding(SupportsShouldProcess)]` and wrap every change in `if ($PSCmdlet.ShouldProcess($target, $action))`. The call returns true when the change should go ahead. With `-WhatIf`, it prints `What if: Performing the operation "Stop process" on target "notepad".` and returns false. A function that makes changes without this check gives the person running it no safe way to test. The two switches suit different moments. Use `-WhatIf` when you are about to run something in bulk and want to read the list of targets first. Use `-Confirm` when you are working by hand and want a prompt before each item, which is slow but safe when the target list is hard to predict.

### Errors and output

PowerShell has two kinds of error. A **non-terminating** error, from `Write-Error`, is recorded and the function carries on to the next item. A **terminating** error, from `throw`, stops the function. To handle an error, put the risky call in a `try` block and the recovery in `catch`. But `catch` runs only for terminating errors, and many cmdlets raise non-terminating ones. Adding `-ErrorAction Stop` to the call turns its error into a terminating one so `catch` can see it.

Finally, return **objects**, not text. Build a result with `[pscustomobject]@{ ... }` and output it; the caller decides whether to format it, save it or pipe it on. `Write-Host` writes to the screen only, and its text cannot be piped or saved, so it is for messages to a person, never for data.

### In practice

- An advanced function that takes pipeline input, validates it and supports `-WhatIf`:

```powershell
function Stop-StaleProcess {
    [CmdletBinding(SupportsShouldProcess)]
    param(
        [Parameter(Mandatory, ValueFromPipelineByPropertyName)]
        [ValidateNotNullOrEmpty()]
        [string]$Name,

        [ValidateRange(1, 1440)]
        [int]$MinutesOld = 60
    )
    process {
        $cutoff = (Get-Date).AddMinutes(-$MinutesOld)
        Get-Process -Name $Name -ErrorAction SilentlyContinue |
            Where-Object StartTime -lt $cutoff |
            ForEach-Object {
                if ($PSCmdlet.ShouldProcess($_.Name, 'Stop process')) {
                    Stop-Process -Id $_.Id
                }
            }
    }
}
```

  The function stops processes of a given name that started more than `MinutesOld` minutes ago. The range check rejects `-MinutesOld 0` or `5000`, and the `process` block means it handles each piped name in turn.

- Preview before you change anything:

```powershell
'notepad' | ForEach-Object { [pscustomobject]@{ Name = $_ } } | Stop-StaleProcess -WhatIf
```

- Catch a failure from a command inside a function:

```powershell
try   { Get-Item C:\Missing\file.txt -ErrorAction Stop }
catch { Write-Error "Could not read the file: $($_.Exception.Message)" }
```

- See how a built-in command is used, including its parameter sets:

```powershell
Get-Command Get-Process -Syntax
```

### Common mistakes

- Skipping validation and letting a bad value fail halfway through a change.
- Using `Write-Host` for results, so the output cannot be piped or saved.
- Changing things without `ShouldProcess`, so there is no safe way to test.
- Forgetting `-ErrorAction Stop`, so `catch` never runs for a non-terminating error.

### Key ideas

- `[CmdletBinding()]` makes a function behave like a cmdlet and adds the common parameters.
- Validation attributes reject bad input before any change is made.
- `begin`, `process` and `end` handle pipeline input one object at a time.
- `SupportsShouldProcess` and `ShouldProcess` give `-WhatIf` and `-Confirm`.
- Return objects, and use `-ErrorAction Stop` so `catch` can handle errors.

### Key terms

- **Advanced function**: a function with `[CmdletBinding()]` that acts like a cmdlet.
- **Validation attribute**: a rule on a parameter that rejects bad values early.
- **Parameter set**: a group of parameters that can be used together.
- **ShouldProcess**: the check that powers `-WhatIf` and `-Confirm`.

## Lesson 2: Writing and publishing modules

A useful function rarely stays in one script. The server team copies `Get-DiskReport` into a second script, then a third, and a month later nobody knows which copy has the fix. A **module** solves this. It packages related functions so they can be installed once, versioned, loaded by name and updated in one place. This lesson follows a team that builds a module called MyTools with two functions, `Get-DiskReport` and `Test-ServerHealth`, and then shares it.

### What a module is made of

The simplest module is a **script module**: a `.psm1` file that contains functions. Next to it you place a **module manifest**, a `.psd1` file, which is a data file describing the module. It records the version, the author, a description, the PowerShell version it needs, other modules it depends on, and exactly which commands it exports. The manifest is how PowerShell and tools such as the Gallery know what the module is without running it.

The folder layout matters. A module lives in a folder with the module's name, and inside it a folder named for the version: `MyTools\1.0.0\MyTools.psm1`. Because each version has its own folder, PowerShell can keep several side by side, and a script can ask for a particular one.

### How PowerShell finds a module

When you run a command such as `Get-DiskReport`, PowerShell looks through the folders listed in the environment variable `$env:PSModulePath`. A module in one of those folders is found by name, and PowerShell **auto-loads** it the first time you use one of its commands. You do not have to run `Import-Module` yourself. On a server, `C:\Program Files\WindowsPowerShell\Modules` is the usual machine-wide location for Windows PowerShell 5.1, while a module in your own profile folder is available only to you. Use `$env:PSModulePath -split ';'` to see the list on your machine.

### Public and private functions

A module can hold dozens of functions, but callers should see only those meant for them. The manifest's `FunctionsToExport` lists the public ones. Everything else stays private and can be used by your own functions without being visible. Avoid `'*'` here: exporting everything means a helper you wrote for yourself becomes part of the interface that others depend on, and you cannot change it later without breaking them. A common layout keeps public functions in one folder and private ones in another, and the `.psm1` file loads them with dot-sourcing, which means running each file as part of the module with `. $file`.

### Versioning and trust

Give every release a version number and follow **semantic versioning**, which has three parts: major, minor and patch. Raise the major number when you make a change that can break existing scripts, the minor number for a new feature that does not break anything, and the patch number for a fix. A script that says "I need MyTools 1.x" can then trust that anything labelled 1.2.3 will not suddenly behave differently. Put the same discipline into the manifest: `RequiredModules` names other modules yours depends on, and `PowerShellVersion` states the oldest PowerShell it supports, so a missing dependency produces a clear error at install time instead of a confusing one in the middle of a job.

### Why bother with a module at all

Imagine the disk report has a bug that wrongly reports free space on volumes with mount points. With ten copies in ten scripts, you must find and patch each one, and you will miss one. With a module, you fix the function once, raise the patch version to 1.0.1, publish it, and every server that updates the module gets the fix. A module turns "the script some people have" into software with a version, an owner and a way to roll back, because the old version folder is still there.

### Repositories: sharing a module

A **repository** is a place modules are published to and installed from. The public one is the **PowerShell Gallery**. A company that does not want to publish its code can use an internal repository, and the simplest is an ordinary folder on a file share, which suits a small team. You register it once with `Register-PSRepository`, publish with `Publish-Module` (given a module name, it looks for the module in `$env:PSModulePath`), and everyone installs with `Install-Module`. A module name must be unique in a repository, and the manifest must contain a version, a description and an author. Publishing to the Gallery also needs an **API key**, which is a secret and must never be saved in a script or file. Newer PowerShell can use the `Microsoft.PowerShell.PSResourceGet` module and the commands `Publish-PSResource` and `Install-PSResource` for the same work.

### In practice

- Create a manifest for MyTools:

```powershell
New-ModuleManifest -Path .\MyTools\1.0.0\MyTools.psd1 `
    -RootModule 'MyTools.psm1' -ModuleVersion '1.0.0' `
    -Author 'Server Team' -Description 'Daily server checks' `
    -FunctionsToExport 'Get-DiskReport','Test-ServerHealth'
```

  Each backtick at the end of a line continues the command on the next line.

- Check the manifest and see where PowerShell looks for modules:

```powershell
Test-ModuleManifest .\MyTools\1.0.0\MyTools.psd1
$env:PSModulePath -split ';'
```

- Load the module and list what it exports, to confirm that only the public functions appear:

```powershell
Import-Module MyTools -Force
Get-Command -Module MyTools
```

- Publish to an internal file share used as a repository, then install from it:

```powershell
Register-PSRepository -Name Internal -SourceLocation \\FS01\PSRepo `
    -InstallationPolicy Trusted
Publish-Module -Name MyTools -Repository Internal
Install-Module MyTools -Repository Internal
```

### Common mistakes

- Exporting everything with `'*'`, so private helpers become part of the public interface.
- Changing behaviour without raising the version, so other scripts break without warning.
- Copying the same function into ten scripts instead of installing one module.
- Publishing a module with a real password or API key left in a file.

### Key ideas

- A module is a `.psm1` file plus a `.psd1` manifest in a folder named for the module and version.
- PowerShell finds modules in the folders of `$env:PSModulePath` and loads them automatically.
- Export only the public functions, and keep helpers private.
- Use semantic versioning so users know what a new version might break.
- Share modules through a repository, public or internal, and keep keys secret.

### Key terms

- **Module**: a package of PowerShell commands that can be loaded by name.
- **Manifest (`.psd1`)**: the file that describes a module and its exports.
- **`PSModulePath`**: the list of folders PowerShell searches for modules.
- **Repository**: a source modules are published to and installed from.

## Lesson 3: Testing with Pester and PSScriptAnalyzer

A script that restarts services or changes accounts on production servers has the same duty as any other software: it must do what it claims, every time. The usual way to find out is to run it on a real server and hope. A better way is to test it before it gets there. This lesson introduces two tools that together catch most problems. **PSScriptAnalyzer** reads the code and warns about bad practice without running it. **Pester** runs the code against checks you wrote and reports what passed. We test a small function, `Restart-PrintSpooler`, that restarts the Windows print spooler service.

### Static analysis with PSScriptAnalyzer

A **static analyser** looks at code without executing it, the way a proofreader reads a document without publishing it. PSScriptAnalyzer applies a set of rules built from PowerShell best practice. It flags things like cmdlets named with unapproved verbs, `Write-Host` used for data, variables assigned but never used, `Invoke-Expression` (which runs text as code and invites injection) and parameters that take a password as plain text. You get a list of findings, each with a rule name, a line number and a severity of Information, Warning or Error.

Treat the result as advice with weight. Fix findings at the cause. PowerShell lets you suppress a rule with an attribute, but suppressing a warning because it is inconvenient hides the very thing the rule exists to catch, so reserve it for cases where you can explain in a comment why the rule does not apply.

### Behaviour tests with Pester

**Pester** is the testing framework for PowerShell. A test file is named with the ending `.Tests.ps1`, and Pester finds files by that pattern. Inside, `Describe` names the thing under test, `Context` can group related cases, and each `It` block states one behaviour you expect, such as "restarts the Spooler service". Inside an `It`, you use `Should` to assert: `$result | Should -Be 5` fails the test if the result is anything else. Reading the `It` names top to bottom should read like a specification of the function.

Pester has changed between versions in important ways. Windows PowerShell 5.1 includes an old Pester 3.4, which behaves differently from current releases. Install a current version from the PowerShell Gallery. In current Pester, setup code that loads your function must be inside a `BeforeAll` block, not loose at the top of the file; code placed outside runs during a discovery phase and is not available to the tests when they run. If tests behave strangely on a new machine, the first thing to check is which Pester version is loaded.

### Mocking: testing logic without touching the machine

Suppose you test `Restart-PrintSpooler` by calling it. It would restart the real spooler on the machine running the test, and every print job in progress would fail. A **mock** replaces a command with a fake for the length of a test. `Mock Restart-Service {}` tells Pester that any call to `Restart-Service` in the code under test goes to an empty stand-in, not the real thing. After the function runs, `Should -Invoke Restart-Service -Times 1 -Exactly` checks that it was called exactly once (without `-Exactly`, the check passes when the call happened at least that many times), and `-ParameterFilter` lets you check it was called with the right service name. You are now testing your own logic, the decisions the function makes, and nothing on the machine changes.

### What to test

Test what a caller depends on. That means the output for valid input, the error for invalid input, and that nothing is changed under `-WhatIf`. Include a failure case: a test that proves the function reports a missing service politely is worth more than a third success test. Keep tests small and independent so that one failure points at one cause. A good habit is to write the test for a bug before you fix it: the test fails now, you fix the function, and it passes, which proves the fix and guards against the bug returning when someone edits the code in a year's time.

### Making tests part of the routine

Tests only help if they run. Run PSScriptAnalyzer and Pester before each commit or in your build pipeline, so a failure stops a bad change before it reaches a server. Pester's `-CI` switch makes the run produce a result file and return a non-zero exit code when any test fails, which is what a pipeline needs to mark the build as failed. Many teams also run the analyser in the same step and fail the build on any Error finding, so style and safety problems are caught at the same moment as broken behaviour, while the person who wrote the code still remembers it.

### In practice

- Install the tools for your own account:

```powershell
Install-Module Pester -Force -SkipPublisherCheck -Scope CurrentUser
Install-Module PSScriptAnalyzer -Scope CurrentUser
```

  `-SkipPublisherCheck` is needed on Windows PowerShell 5.1 because the Pester that ships with Windows is signed by a different publisher than the Gallery version.

- Analyse a whole folder and show warnings and errors:

```powershell
Invoke-ScriptAnalyzer -Path .\MyTools -Recurse -Severity Warning, Error
```

- A Pester test file that mocks the service call, saved as `Restart-PrintSpooler.Tests.ps1`:

```powershell
BeforeAll {
    . $PSScriptRoot\Restart-PrintSpooler.ps1
}
Describe 'Restart-PrintSpooler' {
    It 'restarts the Spooler service' {
        Mock Restart-Service {}
        Restart-PrintSpooler
        Should -Invoke Restart-Service -Times 1 -Exactly -ParameterFilter { $Name -eq 'Spooler' }
    }
    It 'does nothing under -WhatIf' {
        Mock Restart-Service {}
        Restart-PrintSpooler -WhatIf
        Should -Invoke Restart-Service -Times 0 -Exactly
    }
}
```

- Run the tests, and make the exit code reflect the result:

```powershell
Invoke-Pester -Path .\Tests -CI
```

### Common mistakes

- Writing tests that call the real `Restart-Service` or `Remove-Item` on the machine running them.
- Testing only the success path and never what happens with bad input.
- Silencing analyser warnings with suppression attributes instead of fixing the cause.
- Relying on Pester 3.4 syntax and wondering why tests behave differently on a new machine.

### Key ideas

- PSScriptAnalyzer checks code against best-practice rules without running it.
- Pester runs tests written with `Describe`, `It` and `Should`.
- Put setup in `BeforeAll`, and install a current Pester, not the old one in Windows PowerShell 5.1.
- Mocks stop tests touching the real machine, and `Should -Invoke` proves the code called them.
- Run both tools automatically so failures stop bad changes.

### Key terms

- **Pester**: the framework for writing and running PowerShell tests.
- **PSScriptAnalyzer**: the tool that checks code against best-practice rules.
- **Mock**: a stand-in for a command during a test.
- **Assertion**: a check, written with `Should`, that a result is what you expect.

## Lesson 4: Secrets with SecretManagement and gMSA tasks

A nightly script has to sign in to something: a reporting API, a database, another server. The easy way is to type the password into the script. That password is then in the file, in every backup of the file, in the version history, and in front of anyone who can read the folder. Credentials stored in scripts and scheduled tasks are one of the most common ways one compromised machine becomes a compromise of many. This lesson shows two ways to remove the password from the script: a vault for secrets that must exist, and an account that has no password anyone knows. The example is a nightly report script that needs an API key and also runs as a scheduled task.

### Why plain-text passwords are the problem

Think about who can read the script. On a shared server that may be every administrator, every backup operator and anything that can read the backup. An "encrypted" file whose key sits on the same server does not help, because anyone who can read one can read the other. The aim is to stop having a secret in the script at all, so that the script holds only a name such as `ReportApiKey` and fetches the value when it runs.

### SecretManagement and vaults

The **SecretManagement** module (`Microsoft.PowerShell.SecretManagement`) provides one set of commands, `Set-Secret` and `Get-Secret`, that work the same whatever stores the secrets. The store itself is a **vault**, added as an extension module. **SecretStore** (`Microsoft.PowerShell.SecretStore`) is a vault that keeps secrets in an encrypted file for the current user on one machine. Azure Key Vault is a vault in the cloud, shared by many machines. Because scripts call `Get-Secret` and not the vault's own commands, you can change from one vault to another without rewriting scripts.

Know the limits of SecretStore. By default it asks for a password, which is safe but means an unattended job cannot open it. You can configure it to require no password, but then its protection is only that of the Windows account that owns it, so anyone who can run code as that account can read every secret. For servers, a central vault is the better choice. Microsoft also states that these two modules are feature complete and will receive only security and critical fixes, so check the current guidance before building a large system on them.

### Group managed service accounts

Often a script needs no outside secret. It only needs a Windows identity to run as, with rights on a server or share. For that, Active Directory offers the **group managed service account**, or **gMSA**. It is a domain account whose password is created and changed automatically by the domain, every 30 days by default. Nobody knows the password, so nobody can write it down or leak it. The computers you name are allowed to ask a domain controller for the current password, and Windows does this for you when a task or service starts.

To use gMSAs, the domain needs a **KDS root key**, the key from which passwords are generated; you create it once with `Add-KdsRootKey`. By default the key takes effect after about ten hours, so that it can replicate to every domain controller. You then create the account with `New-ADServiceAccount`, naming the group of computers allowed to retrieve its password, install it on each server with `Install-ADServiceAccount`, and check it with `Test-ADServiceAccount`, which returns `True` when the server can use it. A gMSA can run Windows services, IIS application pools and scheduled tasks.

### What goes wrong without these tools

Consider the usual alternative. A technician saves the API key in a text file next to the script, and the file is copied to a second server for a rebuild. Months later the key is rotated, but the old copies are still readable by anyone who finds them. Or a scheduled task runs as an administrator called `svc-admin` with a password that never expires, and someone reviewing the server finds it in the task definition. Both are avoidable. A vault gives one place to rotate the secret, and a gMSA removes the password so there is nothing to find.

### Choosing between them

Use a gMSA when a job needs only Windows permissions: it removes the password entirely. Use a vault when the job needs a secret from outside, such as an API key. Never use a person's own password for an unattended job, because that account will eventually be changed or locked and the job will fail, and the job then has all that person's rights. In every case, keep secrets out of logs, transcripts and the console, hold them as a `SecureString` or `PSCredential` where you can, and fetch them only at the moment they are needed.

### In practice

- Register a local vault and store a secret:

```powershell
Install-Module Microsoft.PowerShell.SecretManagement, Microsoft.PowerShell.SecretStore -Scope CurrentUser
Register-SecretVault -Name LocalStore -ModuleName Microsoft.PowerShell.SecretStore -DefaultVault
Set-Secret -Name 'ReportApiKey' -Secret (Read-Host -AsSecureString 'Key')
```

  `Read-Host -AsSecureString` takes the key without showing it on screen.

- Use the secret in a script, fetching it only when needed:

```powershell
$key   = Get-Secret -Name 'ReportApiKey'                  # a SecureString by default
$plain = Get-Secret -Name 'ReportApiKey' -AsPlainText     # only when an API demands text
Invoke-RestMethod -Uri $uri -Headers @{ Authorization = "Bearer $plain" }
```

- Create a gMSA for the report servers (run with the Active Directory module, as a domain administrator):

```powershell
Add-KdsRootKey -EffectiveTime (Get-Date).AddHours(-10)   # lab only: skips the wait
New-ADServiceAccount -Name svc-report -DNSHostName svc-report.corp.example `
    -PrincipalsAllowedToRetrieveManagedPassword 'ReportServers'
```

  Never use the back-dated key in production; there, create the key and wait for it to replicate.

- On the server, install and test the gMSA, then run a task as it:

```powershell
Install-ADServiceAccount svc-report
Test-ADServiceAccount svc-report
$action    = New-ScheduledTaskAction -Execute 'pwsh.exe' -Argument '-File C:\Scripts\Report.ps1'
$principal = New-ScheduledTaskPrincipal -UserId 'CORP\svc-report$' -LogonType Password
Register-ScheduledTask -TaskName 'Nightly report' -Action $action -Principal $principal -Trigger (New-ScheduledTaskTrigger -Daily -At 2am)
```

  The `$` at the end of the account name is part of a gMSA's name, and the logon type `Password` tells Windows to fetch the managed password.

### Common mistakes

- Saving a password in a script, a `.csv` file or an "encrypted" text file anyone on the server can decrypt.
- Running every scheduled task as a named administrator whose password then expires and breaks the job.
- Forgetting to add the server to the group allowed to retrieve the gMSA password.
- Printing a secret while debugging and leaving it in a log.

### Key ideas

- A secret in a script is readable by everyone who can read the script or its backups.
- SecretManagement gives one set of commands over many vaults, and SecretStore is a local vault.
- A gMSA has an automatically rotated password nobody knows and suits jobs needing only Windows rights.
- A gMSA needs a KDS root key and a group of computers allowed to retrieve it.
- Fetch secrets at the last moment and never write them to logs.

### Key terms

- **SecretManagement**: the module with one set of commands for many vaults.
- **Vault**: a store that holds secrets, such as SecretStore or Azure Key Vault.
- **gMSA**: an Active Directory account with an automatically managed password.
- **KDS root key**: the domain key gMSA passwords are generated from.

## Lesson 5: Just Enough Administration endpoints

A help desk technician has to unlock accounts and restart the print spooler. The quick way to allow that is to make them an administrator. But an administrator can do everything: read any file, create accounts, turn off protections, and an attacker who steals that technician's password gets all of it. **Just Enough Administration**, or **JEA**, gives people only the commands they need, run with the privilege those commands require, while they themselves have no administrator rights. This lesson explains how a JEA endpoint works and walks through building one for the help desk.

### How JEA works

JEA builds on **PowerShell remoting**, the feature that lets you run commands on another computer. Normally you connect to a default endpoint and, if you are an administrator, you can run anything. A JEA **endpoint** is a different, restricted entry point, defined as a **session configuration**. When the technician connects to it, they see only the commands the endpoint exposes, and nothing else exists as far as their session is concerned. They cannot run their own scripts either, because the session uses `NoLanguage` mode, which blocks scripts and expressions and allows only the visible commands.

The commands run under a different identity from the person's. Usually this is a **virtual account**: a temporary local account that exists only for the length of that session and has the rights the role needs. The technician logs in with ordinary credentials but the allowed commands run with privilege. When a task needs to reach other machines or Active Directory, a virtual account is not enough, because it is local to the machine, and the session can run as a gMSA from the previous lesson instead.

Session transcripts and PowerShell logs still record the name of the person who connected. This is one of the big gains: instead of five people sharing an administrator account, you can say who ran which command. Logs kept by other applications show only the virtual account, so keep the transcripts to match them up.

### Two files define it

A **role capability file** (`.psrc`) describes what a role may do. It lists visible cmdlets, functions, external commands and providers. A **session configuration file** (`.pssc`) describes the endpoint: which session type to use, whether to run as a virtual account, where to write transcripts, and which groups get which roles. The role capability file is kept inside a PowerShell module folder, in a subfolder named `RoleCapabilities`, so that PowerShell can find it by role name. This is why the example below creates a small module first. You can keep several role files for different jobs, for example a `HelpDesk` role and a `DnsOperator` role, and the session configuration decides which group receives which one.

### Limiting the commands precisely

The rule is least privilege: give the smallest power that does the job. Allowing `Restart-Service` for any service would let a technician stop any service on the server, including the ones that protect it. Instead, restrict a parameter to a list with `ValidateSet`, so the technician may restart only `Spooler`. In the same way, `ValidatePattern` limits a value to a pattern, such as the names of accounts in one organisational unit.

Be very careful which commands you expose. Some commands can run anything: `Invoke-Expression`, `Start-Process`, `cmd.exe`, `powershell.exe`, or a wildcard such as `*`. A user who can run any of them can escape the limits and act as the virtual account, which has administrator-level rights. Look at each command you add and ask whether it can be used to start something else.

### Logging and checking

Turn on **transcripts**, which record everything typed and shown in a session, and module logging. When something goes wrong, you can answer who did what. Before relying on an endpoint, check it: `Get-PSSessionCapability` shows exactly what a named user can do in it, and you should connect as a real help desk user, not as yourself, to be sure the role works for them. Review the transcripts now and then, and update the role when the work changes. An endpoint that nobody reviews slowly collects extra commands, and a role that started as three commands can end up as thirty.

There is also a design question worth asking before you build: could the task become a single function that does exactly one thing, exposed instead of the raw cmdlets? A role can offer your own advanced function, such as `Reset-HelpDeskPassword`, which checks its input and performs the whole job safely, so the technician never receives the powerful underlying cmdlets at all.

### In practice

- Create a module folder for the role and a role capability file:

```powershell
$path = 'C:\Program Files\WindowsPowerShell\Modules\HelpDeskJEA'
New-Item -ItemType Directory -Path "$path\RoleCapabilities" -Force
New-ModuleManifest -Path "$path\HelpDeskJEA.psd1"
New-PSRoleCapabilityFile -Path "$path\RoleCapabilities\HelpDesk.psrc"
```

- Edit `HelpDesk.psrc` so that it allows only the tasks needed:

```powershell
@{
    VisibleCmdlets = @(
        @{ Name = 'Restart-Service'; Parameters = @{ Name = 'Name'; ValidateSet = 'Spooler' } },
        @{ Name = 'Unlock-ADAccount' },
        @{ Name = 'Set-ADAccountPassword'; Parameters = @{ Name = 'Identity' }, @{ Name = 'NewPassword' }, @{ Name = 'Reset' } }
    )
}
```

  The technician can restart only the Spooler, unlock accounts and reset a password. Nothing else is visible. The two Active Directory commands only work if the commands run with rights in the domain: on a member server a virtual account reaches the network as the computer account, so host this endpoint on a domain controller (where virtual accounts are domain identities) or run it as a gMSA.

- Create the session configuration file and register the endpoint:

```powershell
New-PSSessionConfigurationFile -Path .\HelpDesk.pssc -SessionType RestrictedRemoteServer `
    -RunAsVirtualAccount -TranscriptDirectory C:\JEA\Transcripts `
    -RoleDefinitions @{ 'CORP\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }
Register-PSSessionConfiguration -Name HelpDesk -Path .\HelpDesk.pssc
```

  The `RoleDefinitions` line says that members of the `CORP\HelpDesk` group get the `HelpDesk` role.

- Check what a user can do, then connect as that user:

```powershell
Get-PSSessionCapability -ConfigurationName HelpDesk -Username 'CORP\jsmith'
Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk
```

### Common mistakes

- Allowing a whole cmdlet when one parameter value is enough.
- Exposing `Start-Process` or a shell "just for convenience", which defeats the endpoint.
- Using a virtual account where the task needs rights on other machines, so it fails with access denied.
- Not testing as the help desk user, so the role works for the author and nobody else.

### Key ideas

- JEA is a restricted PowerShell remoting endpoint that exposes only chosen commands.
- Users connect with ordinary rights, and the commands run as a virtual account or gMSA.
- A `.psrc` file defines what a role may run and a `.pssc` file defines who gets it.
- Restrict parameters and never expose commands that can run arbitrary code.
- Transcripts record who did what, and `Get-PSSessionCapability` checks the result.

### Key terms

- **JEA**: remoting endpoints that expose only a limited set of commands.
- **Role capability file (`.psrc`)**: what a role is allowed to run.
- **Session configuration file (`.pssc`)**: who gets which role, and how the session runs.
- **Virtual account**: a temporary privileged identity that exists for one session.
