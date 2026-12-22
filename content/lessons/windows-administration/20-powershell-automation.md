# Module 20: PowerShell Automation

## Lesson 1: Scripts and execution policy

A **script** is a text file of PowerShell commands saved with the `.ps1` extension. Anything you type more than twice is a candidate: a script runs the same steps the same way every time, and it can be reviewed, logged and handed to a colleague.

### Key ideas
- A script is plain text. Edit it in Notepad, or in Visual Studio Code with the PowerShell extension, which adds syntax colours and a debugger.
- PowerShell does not run scripts from the current folder by name alone. Type `.\New-Hire.ps1` (the `.\` means "this folder") or give the full path.
- The **execution policy** decides which scripts may run. `Restricted` blocks all script files and is the default on Windows client editions. `RemoteSigned` is the default on Windows Server: local scripts run, but scripts downloaded from the internet need a trusted signature. `AllSigned` needs every script signed.
- Execution policy is a **safety belt, not a security boundary**. It stops you running a script by accident. A user can bypass it by pasting the commands, so never rely on it to stop an attacker.
- Files that arrive from the internet or email carry a hidden **Mark of the Web** flag. Under `RemoteSigned`, such a file is blocked until you read it and run `Unblock-File`.
- Policy can be set per scope. The scopes are `Process`, `CurrentUser` and `LocalMachine`, and a Group Policy setting overrides all of them.
- Put `#Requires -Version 5.1` or `#Requires -Modules ActiveDirectory` at the top, and PowerShell refuses to start a script whose needs are not met.

### In practice
- See the policy at every scope:
  ```powershell
  Get-ExecutionPolicy -List
  ```
- Allow local scripts on one server (run as administrator):
  ```powershell
  Set-ExecutionPolicy RemoteSigned -Scope LocalMachine
  ```
- Run a script, and allow one for this session only:
  ```powershell
  powershell.exe -ExecutionPolicy Bypass -File C:\Scripts\New-Hire.ps1
  ```
- Unblock a script you have read and trust:
  ```powershell
  Unblock-File C:\Scripts\New-Hire.ps1
  ```
- A first script with comments and a header:
  ```powershell
  #Requires -Version 5.1
  # New-Hire.ps1 - creates accounts from a CSV file
  Write-Output "Started at $(Get-Date)"
  ```

### Common mistakes
- Setting `Unrestricted` or `Bypass` for the whole machine to get past one error.
- Running a script found online without reading it first.
- Forgetting `.\` and then wondering why PowerShell cannot find the script.
- Treating execution policy as protection against attackers.

### Key terms
- **Script**: a `.ps1` text file of PowerShell commands.
- **Execution policy**: the setting that controls which scripts may run.
- **Mark of the Web**: the flag on files that came from the internet.
- **Scope**: where a setting applies: Process, CurrentUser or LocalMachine.

## Lesson 2: Functions and parameters

A script that works only for one person or one folder is a one-off. **Parameters** let the caller supply the details, and **functions** package a task so the script can reuse it.

### Key ideas
- A **parameter** is an input the caller passes in with a name, such as `-UserName`. Declare parameters in a `param()` block at the top of the script or function.
- Give each parameter a **type** (`[string]`, `[int]`, `[switch]`). PowerShell rejects a value that cannot be converted to the type.
- Attributes add rules. `[Parameter(Mandatory)]` makes PowerShell ask for the value if it is missing. `[ValidateSet('Sales','IT','HR')]` allows only those values.
- A `[switch]` parameter is a flag with no value. It is `$true` when present, such as `-Force`.
- A **function** is a named block of code. Name it with an approved verb and a singular noun, as in `New-HomeFolder`, and check verbs with `Get-Verb`.
- Add `[CmdletBinding()]` to get the standard parameters, such as `-Verbose`, for free. Add `[CmdletBinding(SupportsShouldProcess)]` to support `-WhatIf` and `-Confirm`.
- A function returns whatever it writes to the output stream, not just what follows `return`. Stray output from a command inside a function becomes part of the result, so send it to `Out-Null` or a variable.
- Write a short **comment-based help** block, and `Get-Help` will show it for your own function.

### In practice
- A function with validated parameters and `-WhatIf` support:
  ```powershell
  function New-HomeFolder {
      [CmdletBinding(SupportsShouldProcess)]
      param(
          [Parameter(Mandatory)][string]$UserName,
          [string]$Root = 'D:\Home'
      )
      $path = Join-Path $Root $UserName
      if ($PSCmdlet.ShouldProcess($path, 'Create home folder')) {
          New-Item -ItemType Directory -Path $path -Force | Out-Null
      }
      $path
  }
  ```
- Preview without changing anything:
  ```powershell
  New-HomeFolder -UserName jsmith -WhatIf
  ```
- Look up approved verbs, and read the help of your own function:
  ```powershell
  Get-Verb | Sort-Object Verb
  Get-Help New-HomeFolder
  ```

### Common mistakes
- Hard-coding names, paths and passwords in the middle of the script instead of passing parameters.
- Using an unapproved verb such as `Create-` or `Make-`, so the function is harder to find.
- Letting a function print extra output that corrupts what it returns.
- Taking a password as a plain `[string]` parameter. Use `[securestring]` or `[pscredential]`.

### Key terms
- **Parameter**: a named input to a script or function.
- **`param()` block**: the place where parameters are declared.
- **Function**: a named, reusable block of code.
- **`-WhatIf`**: shows what a command would do without doing it.

## Lesson 3: Error handling

Scripts run unattended, so they must cope with failure: a locked file, a user who already exists, a server that is off. Without handling, a script either stops at the first problem or carries on and leaves half the work done.

### Key ideas
- PowerShell has two kinds of error. A **terminating** error stops the current command or script. A **non-terminating** error prints a message and the script carries on. Most cmdlet errors, such as a file not found, are non-terminating.
- `try`/`catch` only catches **terminating** errors. To make a cmdlet's error catchable, add `-ErrorAction Stop`.
- `$ErrorActionPreference` sets the default for the whole script. `'Stop'` is a safe choice for automation, because it halts at the first problem instead of continuing blindly.
- `try { } catch { } finally { }`: the `catch` block runs on a terminating error, and `finally` runs either way, which suits cleanup such as closing a file.
- Inside `catch`, the error is in `$_`. `$_.Exception.Message` gives the readable text. All recent errors are also collected in the `$Error` list.
- `throw` raises your own terminating error, and `Write-Error` raises a non-terminating one.
- `-ErrorAction SilentlyContinue` hides an error. Use it only when you have decided the error is truly harmless, such as checking whether an object exists.
- **Log** what happened, with a time and the target. A script nobody can audit is hard to trust.

### In practice
- Catch a failure and keep going:
  ```powershell
  try {
      New-ADUser -Name "Jo Smith" -SamAccountName jsmith -ErrorAction Stop
      Write-Output "Created jsmith"
  }
  catch {
      Write-Warning "Could not create jsmith: $($_.Exception.Message)"
  }
  ```
- A small logging function used by the rest of the script:
  ```powershell
  function Write-Log {
      param([string]$Message, [string]$Path = 'C:\Logs\new-hire.log')
      "$(Get-Date -Format 's') $Message" | Add-Content -Path $Path
  }
  ```
- Record a whole interactive session, useful when you test:
  ```powershell
  Start-Transcript -Path C:\Logs\session.txt
  Stop-Transcript
  ```
- Look at the last error in full:
  ```powershell
  $Error[0] | Format-List * -Force
  ```

### Common mistakes
- Wrapping a cmdlet in `try`/`catch` without `-ErrorAction Stop`, so the `catch` never runs.
- An empty `catch { }` that swallows every error and hides real problems.
- Setting `SilentlyContinue` on everything to make the red text go away.
- Logging only success, so nobody can tell which row failed.

### Key terms
- **Terminating error**: an error that stops the command and can be caught.
- **Non-terminating error**: an error reported while the command carries on.
- **`$ErrorActionPreference`**: the default response to non-terminating errors.
- **`try`/`catch`/`finally`**: the structure for handling and cleaning up after errors.

## Lesson 4: Loop over many objects

Bulk administration is the reason to script at all: create 40 accounts, check 200 services, rename a folder of files. A loop applies the same steps to each item in a collection.

### Key ideas
- `Import-Csv` reads a CSV file and turns each row into an object. The header names become property names, so a column called `Department` is `$row.Department`.
- `foreach ($row in $rows) { ... }` is the loop statement. It loads the whole collection first, then works through it. It is easy to read and fast for small sets.
- `ForEach-Object { ... }` works in a pipeline, one item at a time, with the current item in `$_`. Use it when there are many items or you want streaming.
- `Where-Object` filters first, so you loop over only what matters.
- **Check before you change.** Test whether an object exists, so running the script twice does not break it. A script that is safe to run again is called **idempotent**.
- Put the `try`/`catch` inside the loop. One bad row is then logged and skipped, and the other rows still run.
- Validate the input before using it. A CSV can have blank lines, extra spaces or a wrong department.
- Start with `-WhatIf` or a short test file, and look at the results, before running against everything.

### In practice
- A new-hire loop, built from the parts so far:
  ```powershell
  $hires = Import-Csv C:\Scripts\hires.csv
  foreach ($h in $hires) {
      try {
          if (Get-ADUser -Filter "SamAccountName -eq '$($h.UserName)'") {
              Write-Log "SKIP $($h.UserName): already exists"
              continue
          }
          New-ADUser -Name $h.FullName -SamAccountName $h.UserName `
              -Path "OU=$($h.Department),DC=corp,DC=example,DC=com" -ErrorAction Stop
          Add-ADGroupMember -Identity $h.Department -Members $h.UserName -ErrorAction Stop
          Write-Log "OK   $($h.UserName)"
      }
      catch {
          Write-Log "FAIL $($h.UserName): $($_.Exception.Message)"
      }
  }
  ```
- The same idea over services, in the pipeline:
  ```powershell
  Get-Service | Where-Object Status -eq 'Stopped' | ForEach-Object { $_.Name }
  ```
- Check the CSV before using it:
  ```powershell
  Import-Csv C:\Scripts\hires.csv | Format-Table
  ```

### Common mistakes
- Running a loop that changes things before testing it with `-WhatIf` or on one row.
- Forgetting that `$_` changes meaning inside a nested `catch` or `ForEach-Object`.
- Building a script that fails the second time because the object already exists.
- Trusting the CSV, then discovering a trailing space in a user name.

### Key terms
- **`Import-Csv`**: the cmdlet that turns CSV rows into objects.
- **`foreach`**: the loop statement that visits each item in a collection.
- **`ForEach-Object`**: the pipeline cmdlet that processes one item at a time.
- **Idempotent**: safe to run again, with the same end result.

## Lesson 5: Remoting at scale

Module 19 showed how one remote session works. At scale, you send the same commands to many servers at once and collect the results, instead of signing in to each.

{{visual:invoke-command-fanout}}

### Key ideas
- `Invoke-Command -ComputerName` runs a script block on one or more computers **in parallel**. It opens a temporary session, runs the code and returns the output.
- By default PowerShell contacts up to 32 computers at a time. `-ThrottleLimit` changes that number.
- Output comes back as objects with a `PSComputerName` property, so you can see which server returned what, and sort or filter on it.
- Code in the script block runs on the remote computer and cannot see your local variables. Pass values with `-ArgumentList`, or use `$using:name` to read a local variable inside the block.
- Remote objects come back as **deserialized** copies: their properties are there, but their methods are gone. Do any work that needs methods on the remote side.
- `New-PSSession` creates a session you can reuse for several commands, then close with `Remove-PSSession`. This avoids the set-up cost each time.
- Unreachable servers produce errors, not a stop. Check the errors, and test the list first with `Test-WSMan` or `Test-NetConnection`.
- Keep the target list in a file such as `servers.txt`, or query it from Active Directory, instead of typing names into the command.
- Use the least privileged account that can do the job, and never put a password in the script. Pass a credential with `Get-Credential`, or run as a user who already has the rights.

### In practice
- Run one command on many servers:
  ```powershell
  $servers = Get-Content C:\Scripts\servers.txt
  Invoke-Command -ComputerName $servers -ScriptBlock {
      Get-Service -Name Spooler
  } | Select-Object PSComputerName, Name, Status
  ```
- Pass a local value in:
  ```powershell
  $name = 'W32Time'
  Invoke-Command -ComputerName $servers -ScriptBlock {
      Restart-Service -Name $using:name -WhatIf
  }
  ```
- Reuse a session, then close it:
  ```powershell
  $s = New-PSSession -ComputerName HQ-FS01
  Invoke-Command -Session $s -ScriptBlock { Get-Date }
  Remove-PSSession $s
  ```
- Collect problems instead of stopping:
  ```powershell
  Invoke-Command -ComputerName $servers -ScriptBlock { hostname } -ErrorVariable remoteErrors -ErrorAction SilentlyContinue
  $remoteErrors | ForEach-Object { $_.TargetObject }
  ```

### Common mistakes
- Using a local variable inside a script block and getting an empty value, because `$using:` was not used.
- Assuming a remote object still has methods after it comes back.
- Running a destructive command on every server before trying it on one.
- Saving a password in a script file instead of using a credential prompt or a secrets store.

### Key terms
- **`Invoke-Command`**: runs a script block on local or remote computers.
- **Script block**: code in braces `{ }` passed as a value.
- **Throttle limit**: the number of computers contacted at the same time.
- **`$using:`**: the scope prefix that lets a remote script block read a local variable.

## Lesson 6: Desired State Configuration basics

A script says **how** to do something, step by step. **Desired State Configuration (DSC)** says **what** the end result should be, and the engine works out the steps. That is a good fit for keeping many servers configured the same way.

### Key ideas
- A DSC **configuration** is written in PowerShell with the `Configuration` keyword. It lists the settings a server must have, such as a Windows feature installed, a folder present, a service running.
- Each setting is a **resource**. Built-in resources include `File`, `Service`, `Registry` and `WindowsFeature`. Each resource knows how to **test** the current state and **set** it if it differs.
- Running the configuration produces a **MOF** file, a plain text description of the desired state, for each target node.
- The **Local Configuration Manager (LCM)** is the DSC engine on every computer. It applies the MOF, and can re-check the computer on a schedule and, depending on its mode, put it right again.
- This module covers DSC 1.1, the version built into Windows PowerShell 5.1 on Windows Server. Microsoft has since released a separate, newer DSC. Learn the idea here, and check Microsoft Learn for which version your employer uses.
- DSC settings should be **idempotent**: applying them again to a correct server changes nothing.
- **Configuration drift** is when a server slowly stops matching its standard through manual changes. `Test-DscConfiguration` reports it.
- Keep configuration files in version control, so every change to a server's standard has an author, a date and a reason.

### In practice
- A small configuration that makes sure a folder and a feature exist:
  ```powershell
  Configuration FileServerBaseline {
      Node 'localhost' {
          WindowsFeature FileServer {
              Name   = 'FS-FileServer'
              Ensure = 'Present'
          }
          File ReportsFolder {
              DestinationPath = 'D:\Reports'
              Type            = 'Directory'
              Ensure          = 'Present'
          }
      }
  }
  FileServerBaseline -OutputPath C:\Dsc\FileServerBaseline
  ```
- Apply it, and then check for drift:
  ```powershell
  Start-DscConfiguration -Path C:\Dsc\FileServerBaseline -Wait -Verbose
  Test-DscConfiguration
  ```
- See what the LCM is set to do:
  ```powershell
  Get-DscLocalConfigurationManager
  ```

### Common mistakes
- Fixing a DSC-managed server by hand, so the next check changes it back or reports drift.
- Putting passwords in a configuration without protecting them.
- Applying a new configuration to every server at once without testing it on one.
- Writing the steps in order instead of describing the state, and so fighting the engine.

### Key terms
- **DSC**: Desired State Configuration, a way to declare how a server should be set up.
- **Resource**: a building block that can test and set one part of the state.
- **MOF**: the compiled file that describes a node's configuration.
- **LCM**: the engine on each computer that applies a configuration.
- **Configuration drift**: a server moving away from its intended state.

## Lesson 7: Logging and transcription for auditable scripts

A script that changes accounts, folders or permissions has to leave a record. When something goes wrong, or an auditor asks who changed what, "the script ran" is not an answer. **Logging** records what your script decided and did. **Transcription** records everything that appeared in the console. **Script block logging** records the code that PowerShell actually ran.

### Key ideas
- A **custom log** is a file or event that your own script writes: a timestamp, who ran it, what it acted on and whether it worked. It is the record a ticket reviewer reads.
- A **transcript** is a text copy of a PowerShell session: the commands typed, their output and any errors. `Start-Transcript` begins it and `Stop-Transcript` ends it.
- **Script block logging** and **module logging** are built into Windows PowerShell and are switched on with Group Policy (Administrative Templates, Windows Components, Windows PowerShell). They write events to the `Microsoft-Windows-PowerShell/Operational` log, such as event 4104 for script block text.
- Policy-based **transcription** can write a transcript of every PowerShell session on a computer to a central folder, which is how security teams review what administrators did.
- Good log lines say **what**, **to whom**, **when** and **the result**, so one line is useful on its own. Use a sortable timestamp such as `2026-12-18 14:05:09`.
- Logging must not stop the work. Wrap log writes so a full disk or a missing folder is reported but does not hide the real result, and create the log folder before the first write.
- **Never log secrets.** Passwords, tokens and recovery keys must not appear in a log, a transcript or a script block. Script block logging records the code as written, so do not put a password in plain text in a script at all.
- Protect the logs. If anyone who ran the script can edit its log, it is not evidence. Keep logs where only administrators can change them, ideally copied to a central server.
- The `-WhatIf` run of a script is worth logging too, labelled so nobody mistakes a rehearsal for a change.

### In practice
- A small logging function that every step of a script can call:
  ```powershell
  function Write-Log {
      param(
          [Parameter(Mandatory)][string]$Message,
          [ValidateSet('INFO','WARN','ERROR')][string]$Level = 'INFO',
          [string]$Path = 'C:\Logs\new-hire.log'
      )
      $folder = Split-Path $Path
      if (-not (Test-Path $folder)) { New-Item -ItemType Directory -Path $folder | Out-Null }
      $line = '{0} {1} {2} {3}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $env:USERNAME, $Level, $Message
      Add-Content -Path $Path -Value $line
  }
  ```
- Use it around each action, and log failures without stopping the run:
  ```powershell
  try {
      New-ADUser -Name $user.Name -SamAccountName $user.Sam -ErrorAction Stop
      Write-Log "Created user $($user.Sam)"
  }
  catch {
      Write-Log "Could not create $($user.Sam): $($_.Exception.Message)" -Level ERROR
  }
  ```
- Record a whole run in a transcript:
  ```powershell
  Start-Transcript -Path C:\Logs\new-hire-transcript.txt -Append -IncludeInvocationHeader
  # ... the script's work ...
  Stop-Transcript
  ```
- Read the log afterwards:
  ```powershell
  Get-Content C:\Logs\new-hire.log -Tail 20
  Select-String -Path C:\Logs\new-hire.log -Pattern 'ERROR'
  ```
- Look at script block events on a computer where script block logging is on:
  ```powershell
  Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-PowerShell/Operational'; Id = 4104 } -MaxEvents 5
  ```

### Common mistakes
- Logging only successes, so the one failure that matters leaves no trace.
- Writing log lines with no timestamp, user or target, so they cannot be matched to a ticket.
- Forgetting `Stop-Transcript`, or never creating the folder, so the transcript is missing or incomplete.
- Putting a password or token in a script, a log line or a transcript.
- Leaving the log in a folder that ordinary users can edit or delete.
- Turning on logging after the incident instead of before it.

### Key terms
- **Transcript**: a text record of a PowerShell session made by `Start-Transcript`.
- **Script block logging**: a policy that records the text of PowerShell code as it runs, as event 4104.
- **Module logging**: a policy that records pipeline execution details for chosen modules.
- **Audit trail**: the records that show who did what, when and with what result.
- **Log level**: a label such as INFO, WARN or ERROR that shows how serious a line is.
