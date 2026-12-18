# Module 21: PowerShell Engineering

## Lesson 1: Advanced functions and parameter validation

A basic function does a job once. An **advanced function** behaves like a built-in cmdlet: it checks its own input, accepts pipeline objects, supports `-Verbose` and `-WhatIf`, and fails in a way the caller can handle. This is the standard to aim for when other people will run your code.

### Key ideas
- Adding `[CmdletBinding()]` above `param()` turns a function into an advanced function. It adds the common parameters (`-Verbose`, `-ErrorAction`, `-ErrorVariable` and others) with no extra code.
- **Validation attributes** reject bad input before your code runs. Common ones are `[ValidateSet()]` for a fixed list, `[ValidateRange()]` for numbers, `[ValidatePattern()]` for a regular expression, `[ValidateNotNullOrEmpty()]` and `[ValidateScript()]` for your own test.
- `[Parameter(ValueFromPipeline)]` lets a parameter take objects from the pipeline. Use `begin`, `process` and `end` blocks: `begin` runs once first, `process` runs once per pipeline object, and `end` runs once last.
- **Parameter sets** let one function offer two mutually exclusive ways to be called, such as `-Name` or `-Id`. PowerShell picks the set that matches what the caller supplied.
- `SupportsShouldProcess` adds `-WhatIf` and `-Confirm`. Wrap every change in `if ($PSCmdlet.ShouldProcess($target, $action))`.
- Report problems properly. `Write-Error` records a non-terminating error and the function carries on. `throw` is terminating and stops the function. Use `try`/`catch` around calls that can fail, and `-ErrorAction Stop` so their errors can be caught.
- Output objects, not formatted text. Return objects with `[pscustomobject]` and let the caller format them. Never use `Write-Host` for data.

### In practice
- An advanced function that accepts pipeline input and supports `-WhatIf`:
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
- Preview before you change anything:
  ```powershell
  'notepad' | ForEach-Object { [pscustomobject]@{ Name = $_ } } | Stop-StaleProcess -WhatIf
  ```
- Catch a failure from a command inside the function:
  ```powershell
  try   { Get-Item C:\Missing\file.txt -ErrorAction Stop }
  catch { Write-Error "Could not read the file: $($_.Exception.Message)" }
  ```
- See which commands use which parameter sets:
  ```powershell
  Get-Command Get-Process -Syntax
  ```

### Common mistakes
- Skipping validation and letting a bad value fail halfway through a change.
- Using `Write-Host` for results, so the output cannot be piped or saved.
- Changing things without `ShouldProcess`, so there is no safe way to test.
- Forgetting `-ErrorAction Stop`, so `catch` never runs for a non-terminating error.

### Key terms
- **Advanced function**: a function with `[CmdletBinding()]` that acts like a cmdlet.
- **Validation attribute**: a rule on a parameter that rejects bad values early.
- **Parameter set**: a group of parameters that can be used together.
- **ShouldProcess**: the check that powers `-WhatIf` and `-Confirm`.

## Lesson 2: Writing and publishing modules

When a function is useful in more than one script, move it into a **module**: a package of functions that can be installed, versioned and loaded with one command.

### Key ideas
- A **script module** is a `.psm1` file holding functions. A **module manifest** is a `.psd1` file next to it that records the version, author, the PowerShell version required, dependencies and exactly what the module exports.
- Name the folder after the module and put a version folder inside it: `MyTools\1.0.0\MyTools.psm1`. PowerShell can then hold several versions side by side.
- `$env:PSModulePath` lists the folders PowerShell searches. A module placed in one of them is found by name and auto-loads when you call one of its commands. On Windows Server, `C:\Program Files\WindowsPowerShell\Modules` is the usual machine-wide place for Windows PowerShell 5.1.
- Export only what callers need. List public functions in the manifest's `FunctionsToExport` (avoid `'*'`) and keep helper functions private. Keep private code in a separate folder and dot-source the files from the `.psm1`.
- Follow semantic versioning: raise the major number for a breaking change, the minor for a new feature, the patch for a fix.
- A **repository** is where modules are published and installed from. The public one is the PowerShell Gallery. A company can run its own, and the simplest is an ordinary file share, which suits an internal team.
- Publishing needs a unique module name, a manifest with a version and description, and (for the Gallery) an API key. Treat that key as a secret.

### In practice
- Create a manifest:
  ```powershell
  New-ModuleManifest -Path .\MyTools\1.0.0\MyTools.psd1 `
      -RootModule 'MyTools.psm1' -ModuleVersion '1.0.0' `
      -Author 'Server Team' -Description 'Daily server checks' `
      -FunctionsToExport 'Get-DiskReport','Test-ServerHealth'
  ```
- Check a manifest and see where PowerShell looks for modules:
  ```powershell
  Test-ModuleManifest .\MyTools\1.0.0\MyTools.psd1
  $env:PSModulePath -split ';'
  ```
- Load a module and list what it exports:
  ```powershell
  Import-Module MyTools -Force
  Get-Command -Module MyTools
  ```
- Publish to an internal file share used as a repository:
  ```powershell
  Register-PSRepository -Name Internal -SourceLocation \\FS01\PSRepo `
      -InstallationPolicy Trusted
  Publish-Module -Path .\MyTools\1.0.0 -Repository Internal
  Install-Module MyTools -Repository Internal
  ```
  Newer systems can use `Microsoft.PowerShell.PSResourceGet` (`Publish-PSResource`, `Install-PSResource`) for the same job.

### Common mistakes
- Exporting everything with `'*'`, so private helpers become part of the public interface.
- Changing behaviour without raising the version, so other scripts break without warning.
- Copying the same function into ten scripts instead of installing one module.
- Publishing a module with a real password or API key left in a file.

### Key terms
- **Module**: a package of PowerShell commands that can be loaded by name.
- **Manifest (`.psd1`)**: the file that describes a module and its exports.
- **`PSModulePath`**: the list of folders PowerShell searches for modules.
- **Repository**: a source modules are published to and installed from.

## Lesson 3: Testing with Pester and PSScriptAnalyzer

Scripts that manage servers should be tested like any other software. Two tools cover most of it: **PSScriptAnalyzer** reads the code and flags bad practice, and **Pester** runs the code and checks what it does.

### Key ideas
- **PSScriptAnalyzer** is a static analyser. It finds problems such as unapproved verbs, `Write-Host`, unused variables, `Invoke-Expression` and plain-text password parameters, without running anything.
- **Pester** is the PowerShell testing framework. A test file ends in `.Tests.ps1`. `Describe` and `Context` group tests, and each `It` block states one expected behaviour. `Should` makes the assertion.
- Windows PowerShell 5.1 ships with an old Pester 3.4. Install the current Pester 5 from the Gallery. Pester 5 runs your setup in `BeforeAll`, so code that was at the top of a file in older versions now belongs there.
- **Mocking** replaces a real command with a fake one for the test. Mock `Get-Service` or `Restart-Computer` so a test proves the function's logic without touching the machine. `Should -Invoke` checks the mock was called.
- Test behaviour a caller depends on: the output for valid input, the error for invalid input, and that nothing changes under `-WhatIf`.
- Run both tools in a pipeline or before each commit so a failure stops a bad change before it reaches a server. Pester can return a non-zero exit code with `-CI`.

### In practice
- Install the tools for your account:
  ```powershell
  Install-Module Pester -Force -SkipPublisherCheck -Scope CurrentUser
  Install-Module PSScriptAnalyzer -Scope CurrentUser
  ```
- Analyse a folder and show warnings and errors:
  ```powershell
  Invoke-ScriptAnalyzer -Path .\MyTools -Recurse -Severity Warning, Error
  ```
- A Pester test that mocks the service call:
  ```powershell
  BeforeAll {
      . $PSScriptRoot\Restart-PrintSpooler.ps1
  }
  Describe 'Restart-PrintSpooler' {
      It 'restarts the Spooler service' {
          Mock Restart-Service {}
          Restart-PrintSpooler
          Should -Invoke Restart-Service -Times 1 -ParameterFilter { $Name -eq 'Spooler' }
      }
      It 'does nothing under -WhatIf' {
          Mock Restart-Service {}
          Restart-PrintSpooler -WhatIf
          Should -Invoke Restart-Service -Times 0
      }
  }
  ```
- Run the tests and fail the build if any fail:
  ```powershell
  Invoke-Pester -Path .\Tests -CI
  ```

### Common mistakes
- Writing tests that call the real `Restart-Service` or `Remove-Item` on the machine running them.
- Testing only the success path and never what happens with bad input.
- Silencing analyser warnings with suppression attributes instead of fixing the cause.
- Relying on Pester 3.4 syntax and wondering why tests behave differently on a new machine.

### Key terms
- **Pester**: the framework for writing and running PowerShell tests.
- **PSScriptAnalyzer**: the tool that checks code against best-practice rules.
- **Mock**: a stand-in for a command during a test.
- **Assertion**: a check, written with `Should`, that a result is what you expect.

## Lesson 4: Secrets with SecretManagement and gMSA tasks

A script that connects to a database or an API needs a credential. Putting that password in the script, a config file or a scheduled task is one of the most common ways a breach spreads. Two tools remove it.

### Key ideas
- The **SecretManagement** module (`Microsoft.PowerShell.SecretManagement`) gives one set of commands, `Set-Secret` and `Get-Secret`, for many **vaults**. A vault is a plug-in that stores the secrets, such as **SecretStore** (a local encrypted store) or Azure Key Vault.
- **SecretStore** (`Microsoft.PowerShell.SecretStore`) keeps secrets encrypted for the current user on one machine. By default it asks for a password. For unattended jobs it can be set to no authentication, which is only as safe as the account that owns the store, so use it with care and prefer a central vault for servers.
- A **group managed service account (gMSA)** is an Active Directory account whose password is generated and rotated automatically by the domain, every 30 days by default. No one knows the password, so no one can leak it.
- A gMSA needs a **KDS root key** in the domain (created once with `Add-KdsRootKey`), and you list which computers may retrieve its password. It can run scheduled tasks and services on those computers.
- Best order of preference for an unattended job: a gMSA if the job only needs Windows rights, a vault if it needs an outside secret, and a personal password never.
- Never write a secret to a log, a transcript or the console. Keep it as a `SecureString` or a `PSCredential`, and fetch it only at the moment it is needed.

### In practice
- Register a local vault and store a secret:
  ```powershell
  Install-Module Microsoft.PowerShell.SecretManagement, Microsoft.PowerShell.SecretStore -Scope CurrentUser
  Register-SecretVault -Name LocalStore -ModuleName Microsoft.PowerShell.SecretStore -DefaultVault
  Set-Secret -Name 'ReportApiKey' -Secret (Read-Host -AsSecureString 'Key')
  ```
- Use it in a script, fetching it only at the moment it is needed:
  ```powershell
  $key = Get-Secret -Name 'ReportApiKey'           # a SecureString by default
  $plain = Get-Secret -Name 'ReportApiKey' -AsPlainText   # only when an API demands text
  Invoke-RestMethod -Uri $uri -Headers @{ Authorization = "Bearer $plain" }
  ```
- Create a gMSA for the backup servers (run on a domain controller or with the AD module):
  ```powershell
  Add-KdsRootKey -EffectiveTime (Get-Date).AddHours(-10)   # lab only: skips the 10 hour wait
  New-ADServiceAccount -Name svc-report -DNSHostName svc-report.corp.example `
      -PrincipalsAllowedToRetrieveManagedPassword 'ReportServers'
  ```
- On the server, install it, test it, and run a task as it:
  ```powershell
  Install-ADServiceAccount svc-report
  Test-ADServiceAccount svc-report
  $action    = New-ScheduledTaskAction -Execute 'pwsh.exe' -Argument '-File C:\Scripts\Report.ps1'
  $principal = New-ScheduledTaskPrincipal -UserId 'CORP\svc-report$' -LogonType Password
  Register-ScheduledTask -TaskName 'Nightly report' -Action $action -Principal $principal -Trigger (New-ScheduledTaskTrigger -Daily -At 2am)
  ```
  The `$` at the end of the account name is part of a gMSA's name.

### Common mistakes
- Saving a password in a script, a `.csv` file or an "encrypted" text file anyone on the server can decrypt.
- Running every scheduled task as a named administrator whose password then expires and breaks the job.
- Forgetting to add the server to the group allowed to retrieve the gMSA password.
- Printing a secret while debugging and leaving it in a log.

### Key terms
- **SecretManagement**: the module with one set of commands for many vaults.
- **Vault**: a store that holds secrets, such as SecretStore or Azure Key Vault.
- **gMSA**: an Active Directory account with an automatically managed password.
- **KDS root key**: the domain key gMSA passwords are generated from.

## Lesson 5: Just Enough Administration endpoints

Sometimes a person needs to do one or two admin tasks and nothing else. Making them an administrator gives them far too much. **Just Enough Administration (JEA)** is a PowerShell remoting endpoint that lets a user run only the commands you allow, as a privileged identity they never see.

### Key ideas
- A JEA endpoint is a **session configuration**. A user connects to it with PowerShell remoting, and sees only the commands the endpoint exposes. Everything else is not there.
- Two files define it. A **role capability file** (`.psrc`) lists what a role may do: visible cmdlets, functions and external commands. A **session configuration file** (`.pssc`) says who gets which role and how the session runs.
- The session usually runs as a **virtual account**, a temporary local account that exists only for that session. The user needs no admin rights of their own, and every action is logged under their real name. For tasks that must reach other machines or Active Directory, use a gMSA as the run-as identity instead.
- Restrict at the parameter level. You can allow `Restart-Service` but only for `-Name Spooler`, and `Set-ADAccountPassword` but only for help desk accounts. Use `ValidateSet` and `ValidatePattern` in the role.
- Never expose a command that can run any code: `Invoke-Expression`, `Start-Process`, `cmd.exe`, `powershell.exe`, or a wildcard such as `*`. One of these turns the endpoint back into full admin.
- Turn on **transcripts and module logging**, so each session is recorded. This answers who did what, later.
- The language mode is `NoLanguage`, so users cannot run their own scripts or expressions. They can run only the visible commands.

### In practice
- Create a module folder for the role and a role capability file:
  ```powershell
  $path = 'C:\Program Files\WindowsPowerShell\Modules\HelpDeskJEA'
  New-Item -ItemType Directory -Path "$path\RoleCapabilities" -Force
  New-ModuleManifest -Path "$path\HelpDeskJEA.psd1"
  New-PSRoleCapabilityFile -Path "$path\RoleCapabilities\HelpDesk.psrc"
  ```
- Edit `HelpDesk.psrc` to allow only the tasks needed:
  ```powershell
  @{
      VisibleCmdlets = @(
          @{ Name = 'Restart-Service'; Parameters = @{ Name = 'Name'; ValidateSet = 'Spooler' } },
          @{ Name = 'Unlock-ADAccount' },
          @{ Name = 'Set-ADAccountPassword'; Parameters = @{ Name = 'Identity' }, @{ Name = 'NewPassword' }, @{ Name = 'Reset' } }
      )
  }
  ```
- Create and register the endpoint:
  ```powershell
  New-PSSessionConfigurationFile -Path .\HelpDesk.pssc -SessionType RestrictedRemoteServer `
      -RunAsVirtualAccount -TranscriptDirectory C:\JEA\Transcripts `
      -RoleDefinitions @{ 'CORP\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }
  Register-PSSessionConfiguration -Name HelpDesk -Path .\HelpDesk.pssc
  ```
- Check what a user would be able to do, then connect as them:
  ```powershell
  Get-PSSessionCapability -ConfigurationName HelpDesk -Username 'CORP\jsmith'
  Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk
  ```

### Common mistakes
- Allowing a whole cmdlet when one parameter value is enough.
- Exposing `Start-Process` or a shell "just for convenience", which defeats the endpoint.
- Using a virtual account where the task needs rights on other machines, so it fails with access denied.
- Not testing as the help desk user, so the role works for the author and nobody else.

### Key terms
- **JEA**: remoting endpoints that expose only a limited set of commands.
- **Role capability file (`.psrc`)**: what a role is allowed to run.
- **Session configuration file (`.pssc`)**: who gets which role, and how the session runs.
- **Virtual account**: a temporary privileged identity that exists for one session.
