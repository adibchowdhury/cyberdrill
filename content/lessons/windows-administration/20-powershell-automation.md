# Module 20: PowerShell Automation

## Lesson 1: Scripts and execution policy

Every administrator eventually types the same commands for the third time. A **script** is a text file of PowerShell commands, saved with the `.ps1` extension, that runs those commands the same way every time. A script can be reviewed by a colleague, run on a schedule, logged and improved, which typing into a console never allows. This lesson shows how to create and run a script, and why Windows sometimes refuses to run it. Across this module we build one running example: a script that creates accounts for new employees from a spreadsheet.

### From typed commands to a script

Suppose each Monday you onboard new staff. You create an account, put it in a department group and make a home folder, and you do this for six people. Each step is a PowerShell command you already know. Copying them into a file called `New-Hire.ps1` lets you run all of them with a single command, and it records exactly what the process is, so a colleague can do it when you are on leave.

A script is plain text, so Notepad works, but Visual Studio Code with the PowerShell extension is better: it colours the syntax, points out mistakes as you type and has a debugger that lets you run a script one line at a time.

PowerShell will not run a script merely because it is in the current folder. You must say where it is: `.\New-Hire.ps1`, where `.\` means "this folder", or give the full path such as `C:\Scripts\New-Hire.ps1`. This is a safety feature. It stops an attacker's file named like a normal command from running by accident when you type a familiar name.

### Your first script, step by step

Create a folder such as `C:\Scripts` and keep your scripts there, with names that follow the same verb-noun habit as cmdlets, such as `New-Hire.ps1`. Open a new file in the editor, type the commands you would have typed in the console, and save it. Then open PowerShell in that folder and run `.\New-Hire.ps1`. What happens next is simple: PowerShell reads the file from the top and runs each line in turn, exactly as if you had typed them. If a line fails, you see the same red error you would see at the console, now with the line number, which makes finding the fault much easier than in a long typed session. Start with a script of three lines that works, and grow it, running it after each addition. A fifty-line script written all at once and run for the first time is where beginners lose an afternoon.

### What the execution policy does

Even with the correct path, PowerShell may refuse, with a message that running scripts is disabled. The cause is the **execution policy**, a setting that decides which scripts may run. The main values are:

| Policy | Effect |
| --- | --- |
| `Restricted` | No script files run. The default on Windows client editions |
| `RemoteSigned` | Local scripts run. Scripts from the internet need a trusted signature. The default on Windows Server |
| `AllSigned` | Every script must be signed |
| `Bypass` | Nothing is blocked and nothing warns |

Understand what this setting is. Microsoft calls it a safety feature, not a security boundary. It stops you running a script by accident, such as a file you double-clicked from an email. It does not stop a determined person, because anyone can paste the commands into a console, or start PowerShell with the policy bypassed. So never rely on execution policy to stop an attacker. Real protection comes from permissions, application control and logging, which the last lesson of this module covers.

The setting applies at **scopes**: `Process` for the current session only, `CurrentUser`, `LocalMachine`, and two scopes set by Group Policy, `MachinePolicy` and `UserPolicy`. A policy set by Group Policy overrides the others, so if your `Set-ExecutionPolicy` command seems to do nothing, a Group Policy setting may be in control. `Get-ExecutionPolicy -List` shows every scope and which one wins.

### Scripts from the internet

When a file arrives through a browser or an email, Windows attaches a hidden flag to it called the **Mark of the Web**. Under `RemoteSigned`, a script carrying that flag is blocked unless it is digitally signed by a publisher you trust. The right response is not to weaken the policy. Open the script, read every line, and only if you understand and trust it, remove the flag for that one file with `Unblock-File`. Reading first is the important part: a script runs with your rights, and one found online may delete files or send data away.

You can also make a script say what it needs. A line such as `#Requires -Version 5.1` at the top makes PowerShell refuse to start it on an older version, with a clear message, rather than failing halfway through.

### In practice
- See the policy at every scope, then allow local scripts on one server (from an elevated prompt):

```powershell
Get-ExecutionPolicy -List
Set-ExecutionPolicy RemoteSigned -Scope LocalMachine
```

- Run one script with the policy bypassed for that process only, without changing the machine:

```powershell
powershell.exe -ExecutionPolicy Bypass -File C:\Scripts\New-Hire.ps1
```

- Unblock a script you have read and trust:

```powershell
Unblock-File C:\Scripts\New-Hire.ps1
```

- A first version of the onboarding script, with a header and a requirement:

```powershell
#Requires -Version 5.1
# New-Hire.ps1 - creates accounts from a CSV file
Write-Output "Started at $(Get-Date)"
```

### Common mistakes
- Setting `Unrestricted` or `Bypass` for the whole machine to get past one error.
- Running a script found online without reading it first.
- Forgetting `.\` and wondering why PowerShell cannot find the script.
- Treating execution policy as protection against attackers.

### Key ideas
- A script is a `.ps1` text file you run with `.\` or a full path.
- Execution policy blocks accidental scripts. Windows Server defaults to `RemoteSigned`.
- It is a safety belt, not a security boundary.
- Downloaded files carry the Mark of the Web. Read, then `Unblock-File`.
- Scope and Group Policy decide which setting wins.

### Key terms
- **Script**: a `.ps1` text file of PowerShell commands.
- **Execution policy**: the setting that controls which scripts may run.
- **Mark of the Web**: the flag on files that came from the internet.
- **Scope**: where a setting applies: Process, CurrentUser or LocalMachine.

## Lesson 2: Functions and parameters

A script that creates an account for one named person in one fixed folder is useful once. The next week it needs another name, and someone edits the file, makes a typo and breaks it. **Parameters** let the caller supply the details without editing the code, and **functions** package a task under a name so it can be reused many times. This lesson turns the idea of the onboarding script into a function that anyone can call safely.

### Parameters: inputs the caller supplies

A parameter is a named input. You use them all the time: in `Get-Service -Name Spooler`, `-Name` is a parameter and `Spooler` its value. Your own scripts and functions declare theirs in a `param()` block at the top:

```powershell
param(
    [string]$UserName,
    [string]$Root = 'D:\Home'
)
```

Each parameter has a **type** in square brackets. `[string]` is text, `[int]` is a whole number and `[switch]` is a flag with no value that is `$true` when present, like `-Force`. PowerShell checks the type and rejects a value it cannot convert, so passing `abc` to an `[int]` fails with a clear message before any work happens. A default, as with `$Root`, is used when the caller says nothing.

Rules are added with **attributes** in front of the parameter. `[Parameter(Mandatory)]` makes PowerShell ask for the value if the caller left it out, so a script never runs on a blank user name. `[ValidateSet('Sales','IT','HR')]` accepts only those three departments, and a typo such as `Slaes` is rejected immediately. Validation at the door is far cheaper than discovering a wrong value after forty accounts exist.

### Functions: a named, reusable task

A **function** is a named block of code. Name it with an approved PowerShell verb and a singular noun, such as `New-HomeFolder`. Following the convention means people can guess your function's name and find it with `Get-Command`. Run `Get-Verb` to see the approved verbs. `Create-` and `Make-` are not on the list, and `New-` is the approved verb for creating.

Adding `[CmdletBinding()]` just above `param()` turns a function into an **advanced function** that behaves like a built-in cmdlet. You gain the standard parameters, such as `-Verbose`, with no extra code. Adding `SupportsShouldProcess` gives you `-WhatIf` and `-Confirm`, which are the most valuable safety tools in the language. With `-WhatIf`, the function reports what it would do and changes nothing, so you can rehearse a bulk change.

### Why this pays off

Suppose the onboarding script creates home folders in five places. Without a function, the folder-creating commands are pasted five times. Months later the share moves from `D:\Home` to `E:\Home`, and you must find and edit five copies, and if you miss one, one department's accounts break. With a function, the path lives in one default value and you change it once. A function also gives the code a name that reads like a sentence: `New-HomeFolder -UserName $h.UserName` says what happens, where a block of `New-Item` and `Join-Path` lines makes the reader work it out. Test the function on its own before the rest of the script depends on it.

What happens when a caller forgets something? If they run `New-HomeFolder` with no arguments, PowerShell notices that `UserName` is mandatory and prompts for it, instead of creating a folder with an empty name. If they pass `-Root` with a typo, the function still runs, because no rule forbids it, which is why important parameters deserve validation attributes.

### What a function returns

This catches almost every beginner. A function does not only return the value after the word `return`. It returns everything it writes to the output stream. If a command inside the function prints something, for instance `New-Item` echoing the folder it made, that text becomes part of the function's result, and the caller receives an array of mixed things. The fix is to send unwanted output to `Out-Null` or into a variable, and to return only what you mean to return. Test a new function by looking at exactly what it returns.

Parameters also make a function work in a pipeline and in someone else's script, because the caller needs only the names. When you hand a function to a colleague, they read its `param()` block and know at once what to supply, what is optional and what values are allowed, without reading a line of the body. That is why the block belongs at the top, and why parameter names should be plain words such as `UserName`, not abbreviations.

Finally, a short **comment-based help** block makes `Get-Help` work for your own function, which turns a private snippet into something a team can use without asking you.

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

- `Join-Path` builds the folder path safely. `$PSCmdlet.ShouldProcess` is the check that makes `-WhatIf` work. The last line returns only the path, because `New-Item` was sent to `Out-Null`.
- Preview without changing anything, then run it for real:

```powershell
New-HomeFolder -UserName jsmith -WhatIf
New-HomeFolder -UserName jsmith
```

- Look up approved verbs and read your function's help:

```powershell
Get-Verb | Sort-Object Verb
Get-Help New-HomeFolder
```

### Common mistakes
- Hard-coding names, paths and passwords inside the script instead of passing parameters.
- Using an unapproved verb such as `Create-`, so the function is harder to find.
- Letting a function print extra output that corrupts what it returns.
- Taking a password as a plain `[string]` parameter. Use `[securestring]` or `[pscredential]`.

### Key ideas
- Parameters let a caller supply details. Types and attributes validate them.
- `[Parameter(Mandatory)]` and `[ValidateSet()]` stop bad input early.
- Name functions with an approved verb and a singular noun.
- `[CmdletBinding(SupportsShouldProcess)]` gives `-WhatIf` and `-Confirm`.
- A function returns everything it outputs, so silence the rest.

### Key terms
- **Parameter**: a named input to a script or function.
- **`param()` block**: the place where parameters are declared.
- **Function**: a named, reusable block of code.
- **`-WhatIf`**: shows what a command would do without doing it.
- **Comment-based help**: a comment block that `Get-Help` shows for your function.

## Lesson 3: Error handling

A script that works when everything is perfect is only half-written. Real systems are not perfect: a file is locked, an account already exists, a server is switched off. A script that runs unattended at two in the morning must decide what to do, and the worst outcomes are the silent ones, where it stops at the first problem or carries on and leaves half the work done. This lesson teaches how PowerShell reports errors and how to handle them deliberately.

### Two kinds of error

PowerShell has **terminating** and **non-terminating** errors. A terminating error stops the statement that caused it. Some terminating errors, such as one raised by `throw`, also stop the whole script unless you handle them. A non-terminating error prints a red message and the script continues with the next item. Most cmdlet errors are non-terminating: if `Get-Content` cannot find a file, it reports the error and your next line runs as if nothing happened. That default suits interactive work, where you can see the red text. In an unattended script it is dangerous, because the following lines may act on missing data.

### try, catch and finally

You handle errors with a `try` block. Code that might fail goes inside `try { }`. If a terminating error occurs there, PowerShell jumps to the `catch { }` block, where you decide what to do: log it, skip this item or stop. A `finally { }` block runs whether or not an error occurred, and suits cleanup such as closing a file. Inside `catch`, the error is in the variable `$_`, and `$_.Exception.Message` gives the readable text. The most recent errors are also collected in the `$Error` list, with the newest at `$Error[0]`.

The detail that surprises people: `catch` only catches **terminating** errors. Because most cmdlet errors are non-terminating, a `try`/`catch` around them seems to do nothing. The fix is to add `-ErrorAction Stop` to the cmdlet, which promotes its error to a terminating one so that `catch` can see it. To make this the default for a whole script, set `$ErrorActionPreference = 'Stop'` near the top. For automation that is a safe choice, because the script halts at the first problem instead of continuing blindly.

### Raising and hiding errors

Your own code can raise errors too. `throw 'message'` raises a terminating error, for example when a required input is invalid. `Write-Error` raises a non-terminating one. The opposite tool is `-ErrorAction SilentlyContinue`, which hides an error entirely. Use it only when you have decided the error is truly harmless, such as testing whether an object exists, where "not found" is an expected answer. Putting it on every command to remove the red text is how a script hides a real fault for months.

### Choosing how each command reacts

`-ErrorAction` is accepted by every cmdlet and sets how that one command responds. `Continue`, the default, prints the error and carries on. `Stop` turns it into a terminating error that `catch` can handle. `SilentlyContinue` hides the message, but the error is still added to `$Error`. `Inquire` asks you what to do, which suits a person at the console and no one else. `Ignore` hides the error and does not even record it. Match the choice to the situation. If a missing user is fatal to the next step, use `Stop`. If you are only checking whether a folder exists, `SilentlyContinue` is honest.

A realistic `finally` block closes things you opened. If a script opens a log file or a remote session and then fails in the middle, `finally` still runs and closes it. Without `finally`, a failure leaves the session open and the next run may find a locked file.

### What a good error message contains

When you write your own `catch` block, say more than "failed". Include the target, such as the user name, and the system's own message, because the message is usually what tells you the cause: an account that already exists, a path that is missing, access denied. Compare `Error` with `Could not create jsmith: the specified account already exists`. The second tells the reader what to do next without opening the script. Write messages for the person who reads the log at the end of a long day.

### Leaving a trail

Handling an error is not enough if nobody can see that it happened. A script should write down what it did, to which target and with what result. Then, when somebody asks why one account is missing, the answer is a line in a file, not a guess. The next lesson combines this with loops, so one failed row is logged and the rest still run, and the last lesson in the module goes further into logging. Keep the wording of log lines consistent, for example always starting with OK, SKIP or FAIL, so you can search them quickly later.

### In practice
- Catch a failure in the onboarding script and keep going:

```powershell
try {
    New-ADUser -Name "Jo Smith" -SamAccountName jsmith -ErrorAction Stop
    Write-Output "Created jsmith"
}
catch {
    Write-Warning "Could not create jsmith: $($_.Exception.Message)"
}
```

- A small logging function that the rest of the script can call:

```powershell
function Write-Log {
    param([string]$Message, [string]$Path = 'C:\Logs\new-hire.log')
    "$(Get-Date -Format 's') $Message" | Add-Content -Path $Path
}
```

- Record a whole session while you test, and look at the last error in full:

```powershell
Start-Transcript -Path C:\Logs\session.txt
Stop-Transcript
$Error[0] | Format-List * -Force
```

### Common mistakes
- Wrapping a cmdlet in `try`/`catch` without `-ErrorAction Stop`, so the `catch` never runs.
- An empty `catch { }` that swallows every error.
- Setting `SilentlyContinue` on everything to make the red text go away.
- Logging only success, so nobody can tell which row failed.

### Key ideas
- Terminating errors stop the command. Non-terminating errors print and continue.
- `try`/`catch` only handles terminating errors, so add `-ErrorAction Stop`.
- `$ErrorActionPreference = 'Stop'` suits unattended scripts.
- In `catch`, the error is `$_`, and its message is `$_.Exception.Message`.
- Log what happened, to what and with what result.

### Key terms
- **Terminating error**: an error that stops the command and can be caught.
- **Non-terminating error**: an error reported while the command carries on.
- **`$ErrorActionPreference`**: the default response to non-terminating errors.
- **`try`/`catch`/`finally`**: the structure for handling and cleaning up after errors.

## Lesson 4: Loop over many objects

Scripting earns its keep in bulk work: create forty accounts, check two hundred services, rename a folder of files. A **loop** applies the same steps to each item in a collection. The onboarding script now needs to read a list of new hires and create an account for each. This lesson shows how to read that list, loop over it, and make the loop safe to run twice.

### Turning a spreadsheet into objects

HR sends a CSV file, a text file with one row per person and commas between the columns. The first line holds column names: `FullName,UserName,Department`. `Import-Csv` reads the file and turns every row into an object whose properties are named after the header. A row for Jo Smith becomes an object where `$row.UserName` is `jsmith` and `$row.Department` is `Sales`. That is the same object model the earlier modules used, so everything you know about properties and filtering still works.

Always look at the data before acting on it. `Import-Csv hires.csv | Format-Table` shows what PowerShell understood. Real files contain blank lines, trailing spaces, a misspelt department or a column header with a different name than expected. Checking one bad row before it creates a bad account costs seconds.

### foreach and ForEach-Object

There are two common ways to loop. The `foreach` statement, `foreach ($row in $rows) { ... }`, first loads the entire collection into a variable and then visits each item, with the current one in the variable you named. It reads clearly and is quick for small and medium lists. The pipeline cmdlet `ForEach-Object { ... }` handles one item at a time as it arrives, with the current item in `$_`, so it suits long streams, and you will often see it after `Where-Object`. A common beginner choice is `foreach` for lists you can see on screen and `ForEach-Object` when a command already produces a stream, and either is correct if the result is the same. A good habit is to filter first with `Where-Object`, so the loop only visits what matters. For the onboarding file, `$hires | Where-Object Department -eq 'Sales'` gives only the Sales rows, which lets you roll out one department at a time.

Take care with `$_`. Inside a `catch` block, `$_` is the error, and inside a `ForEach-Object` block it is the current item. With nested blocks it is easy to use the wrong one. Naming your loop variable, as `foreach ($h in $hires)` does, avoids the confusion.

### Make the script safe to repeat

Run the script twice by mistake and it must not fail on the people it already created. A script that is safe to run again, with the same end result, is **idempotent**. The method is simple: check before you change. Test whether the account exists, and skip it if so. The same rule applies to groups and folders: ask whether it is already there before you make it. Also put the `try`/`catch` inside the loop, not around it, so that one bad row is logged and skipped while the other rows still run. A catch around the whole loop would abandon everyone after the first failure.

### Validate the input

The order of work matters here. Validation happens before the first change, for the whole file if you can, so you learn about bad rows while nothing has been touched.


A CSV is typed by people, so expect surprises. Before the loop touches anything, check each row: the user name is not empty, it has no spaces, and the department is one your organisation actually has. A row that fails the check is logged and skipped. `[string]::IsNullOrWhiteSpace($h.UserName)` tests for an empty value, and `.Trim()` removes the stray spaces that make `jsmith ` different from `jsmith`. Trimming matters more than it seems, because Active Directory would happily create an account whose name has a space on the end, and you would not notice until the user could not sign in.

### Rehearse first

Never run a loop that changes things for the first time against the real list. Run it with `-WhatIf` where the cmdlet supports it, or with a test file of two rows, and read the log. Only when the rehearsal matches your expectation should you run the real file. Then count: if the file has forty rows, the log should show forty lines, and the number of OK, SKIP and FAIL lines should add up to forty. A script that cannot account for every row has dropped some.

### In practice
- The new-hire loop, built from the pieces so far:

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

- The same idea in a pipeline, listing stopped services:

```powershell
Get-Service | Where-Object Status -eq 'Stopped' | ForEach-Object { $_.Name }
```

- Check the CSV first:

```powershell
Import-Csv C:\Scripts\hires.csv | Format-Table
```

### Common mistakes
- Running a loop that changes things before testing it on one row.
- Confusing `$_` inside nested blocks.
- Writing a script that fails the second time because the object already exists.
- Trusting the CSV, then discovering a trailing space in a user name.

### Key ideas
- `Import-Csv` turns each row into an object with properties from the header.
- `foreach` loads the collection first. `ForEach-Object` streams.
- Filter with `Where-Object` before looping.
- Check before changing, so the script is idempotent.
- Put `try`/`catch` inside the loop and rehearse first.

### Key terms
- **`Import-Csv`**: the cmdlet that turns CSV rows into objects.
- **`foreach`**: the loop statement that visits each item in a collection.
- **`ForEach-Object`**: the pipeline cmdlet that processes one item at a time.
- **Idempotent**: safe to run again, with the same end result.

## Lesson 5: Remoting at scale

Module 19 showed how to run commands on one remote computer. A real environment has dozens of servers, and the same check or fix is needed on all of them. Signing in to each one in turn is slow and invites mistakes. This lesson shows how to send one command to many computers at once and collect the answers into a single list.

### Running one command on many computers

`Invoke-Command -ComputerName` sends a script block, which is code inside braces, to one or more computers, runs it there and returns the output. It contacts the computers in **parallel**, not one after another. By default, PowerShell works with up to 32 computers at a time, and `-ThrottleLimit` raises or lowers that number, for example to protect a slow network. Follow the diagram below: your computer fans the command out, each server runs it locally and the results flow back to you.

{{visual:invoke-command-fanout}}

The results are objects like any others, and each one carries a `PSComputerName` property naming the server it came from. That lets you sort, filter and report across all servers with the same tools you use locally, such as `Select-Object PSComputerName, Name, Status`. The list of servers should not be typed into the command. Keep it in a text file, or query it from Active Directory, so the script is the same on Monday and Friday.

### What runs where

The most common surprise is that the script block runs on the remote computer, and the remote computer cannot see your local variables. If you write `$name` inside the block, it refers to a variable on the server, which does not exist, and so is empty. There are two ways to pass a value in. `-ArgumentList` hands values to a `param()` block inside the script block, and the `$using:` prefix, as in `$using:name`, reads a local variable from inside the block. `$using:` is simpler for a few values.

The results travel back as **deserialized** objects: copies that keep their properties but lose their methods. A service object that came back from a server still shows `Name` and `Status`, but calling `.Stop()` on it does nothing useful. Any action that needs methods must happen on the remote side, inside the script block.

### Sessions and failures

Each `Invoke-Command -ComputerName` call opens a new temporary connection and closes it. If you will send several commands to the same server, `New-PSSession` opens a session you can reuse with `-Session`, and `Remove-PSSession` closes it. You skip the set-up time each call. And at scale something will always fail: a server is down, or WinRM is not enabled. A failure on one server gives an error for that server, and the others still return results. Collect the errors so you know who did not answer, and check the server list beforehand with `Test-WSMan` or `Test-NetConnection`. Doing this first turns a surprise halfway through a change into a short list of servers to look at before you start, and it tells you honestly how many machines the change really reached.

### What remoting needs in place

PowerShell remoting uses Windows Remote Management (WinRM). It is enabled by default on current Windows Server editions, and it listens on TCP port 5985 for HTTP and 5986 for HTTPS. On a computer where it is off, `Enable-PSRemoting` turns it on, and the firewall must allow the port. You also need administrator rights on each target. When a server fails to answer, the cause is nearly always one of these three: WinRM is not running, the firewall blocks the port, or your account is not an administrator there. Knowing the list saves you from guessing.

### Reading the results

With many servers, read the output as a table instead of scrolling. Pipe the results to `Sort-Object PSComputerName` and `Format-Table`, and look for the machines missing from the list. A count helps too: if you sent the command to forty servers and thirty-eight rows come back, two did not answer, and the error list tells you which. Save the table to a file with `Export-Csv` so you have a record of what each server returned on the day, and attach it to the ticket.

### Doing it safely

Remoting multiplies mistakes by the number of servers. A typo that harms one server on your desk harms forty when you fan it out. Use the least privileged account that can do the job. Never write a password in a script. Ask for a credential with `Get-Credential` or run as a user who already has the rights. And try any change that has a `-WhatIf`, then on one server, then on a small group, before you send it to all.

### In practice
- Check the Print Spooler on every server in a list:

```powershell
$servers = Get-Content C:\Scripts\servers.txt
Invoke-Command -ComputerName $servers -ScriptBlock {
    Get-Service -Name Spooler
} | Select-Object PSComputerName, Name, Status
```

- Pass a local value into the block and rehearse a restart:

```powershell
$name = 'W32Time'
Invoke-Command -ComputerName $servers -ScriptBlock {
    Restart-Service -Name $using:name -WhatIf
}
```

- Reuse a session for several commands, then close it:

```powershell
$s = New-PSSession -ComputerName HQ-FS01
Invoke-Command -Session $s -ScriptBlock { Get-Date }
Remove-PSSession $s
```

- Collect failures instead of stopping:

```powershell
Invoke-Command -ComputerName $servers -ScriptBlock { hostname } -ErrorVariable remoteErrors -ErrorAction SilentlyContinue
$remoteErrors | ForEach-Object { $_.TargetObject }
```

### Common mistakes
- Using a local variable inside a script block without `$using:`.
- Assuming a remote object still has methods after it comes back.
- Running a destructive command on every server before trying it on one.
- Saving a password in a script file.

### Key ideas
- `Invoke-Command` runs code on many computers in parallel, 32 at a time by default.
- Results carry `PSComputerName`, so you can report per server.
- The script block runs remotely. Pass values with `$using:` or `-ArgumentList`.
- Remote results are deserialized and have no methods.
- Reuse sessions, collect errors and test on one server first.

### Key terms
- **`Invoke-Command`**: runs a script block on local or remote computers.
- **Script block**: code in braces `{ }` passed as a value.
- **Throttle limit**: the number of computers contacted at the same time.
- **`$using:`**: the scope prefix that lets a remote script block read a local variable.
- **Deserialized object**: a copy of a remote object that keeps properties but not methods.

## Lesson 6: Desired State Configuration basics

A script describes **how** to do something, step by step. Run it on a server that is already correct and, if it is badly written, it breaks something. **Desired State Configuration (DSC)** takes the opposite approach: you describe **what** the finished server should look like, and an engine works out whether anything needs changing. For keeping many servers configured the same way, this is a far better fit. This lesson explains the parts of DSC and shows how to write and apply a small configuration. It covers DSC 1.1, the version built into Windows PowerShell 5.1 on Windows Server.

### Declaring a state instead of writing steps

A DSC **configuration** is written in PowerShell with the `Configuration` keyword. It lists the settings a server must have: a Windows feature installed, a folder present, a service running. You do not write commands to create the folder. You write that the folder must exist, and DSC decides whether it must be created.

Each setting is a **resource**. A resource is a building block that knows how to **test** one thing and how to **set** it. The `File` resource can test whether a folder exists and create it. `WindowsFeature` can test whether a feature is installed and install it. `Service` and `Registry` work the same way. Because every resource tests first, applying a configuration to a server that already matches changes nothing, which is the idempotent behaviour from lesson 4, built in.

### How a configuration reaches a server

Running a configuration does not change the server directly. It produces a **MOF** file for each target computer: a plain text description of the desired state. Think of it as the compiled form of your configuration. The **Local Configuration Manager (LCM)** is the DSC engine that runs on every computer. It receives the MOF and applies it. Depending on its mode, it can apply the configuration once, or monitor the machine and report drift, or put things right automatically on a schedule.

**Configuration drift** is what happens to servers over time: someone installs something, changes a setting by hand and does not tell anyone, and the machine slowly stops matching its standard. DSC makes drift visible. `Test-DscConfiguration` reports whether the machine matches, and an auto-correcting LCM can reverse the change. This is also why you should stop fixing DSC-managed servers by hand. Either your fix is undone at the next check or it shows as drift.

### Choosing how the LCM behaves

The LCM's behaviour is set by its **configuration mode**. `ApplyOnly` applies the configuration once and then leaves the machine alone. `ApplyAndMonitor`, the default, applies it and then checks periodically (every 15 minutes unless you change `ConfigurationModeFrequencyMins`), reporting drift without fixing it. `ApplyAndAutoCorrect` also puts the machine back when it drifts. The right choice depends on trust. On a new baseline you are still testing, `ApplyAndMonitor` shows you what changes without surprising anyone. Once the standard is proven, `ApplyAndAutoCorrect` enforces it. The LCM can either have a configuration pushed to it, as in this lesson, or pull it from a central server, which suits large estates.

### Why not simply write a script?

A script that installs a feature fails or reinstalls if you run it on a machine that already has it, unless you wrote the checks yourself. DSC resources have those checks built in, and the configuration stays short and readable: the reader sees the end state, not the logic for reaching it. A script is still the right tool for a one-time job, such as a migration you will never repeat. DSC is the right tool for a standard that must stay true, such as "every file server has this role and this folder", where the question you keep asking is whether the machine still matches.

### Treat configurations like code

Keep configuration files in version control, such as Git, so every change to a server's standard has an author, a date and a reason, and you can go back to the previous version. Test a new configuration on one server, then a small group, as with software rollouts. Protect secrets: a configuration that needs a password must encrypt it, and plain-text passwords in a MOF file are a serious leak.

A note on versions: Microsoft has since released a separate, newer DSC that works differently. The ideas here, a declared state, resources and drift, carry over, but check Microsoft Learn for the version your employer uses before you copy a script from the internet.

### In practice
- A small configuration that makes sure the File Server role and a reports folder exist:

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

- The last line runs the configuration and writes `localhost.mof` into that folder. Apply it and then check for drift:

```powershell
Start-DscConfiguration -Path C:\Dsc\FileServerBaseline -Wait -Verbose
Test-DscConfiguration
```

- `-Wait -Verbose` keeps the command in the foreground and shows what each resource did. `Test-DscConfiguration` returns `True` when the machine matches.
- See what the LCM is set to do:

```powershell
Get-DscLocalConfigurationManager
```

### Common mistakes
- Fixing a DSC-managed server by hand, so DSC reports drift or changes it back.
- Putting passwords in a configuration without protecting them.
- Applying a new configuration to every server at once without testing.
- Writing the steps in order instead of describing the state.

### Key ideas
- DSC declares the end state. Resources test and set one thing each.
- A configuration compiles to a MOF file per computer.
- The LCM applies the MOF and can monitor or correct drift.
- `Test-DscConfiguration` shows whether a machine matches.
- Keep configurations in version control and test on one server first.

### Key terms
- **DSC**: Desired State Configuration, a way to declare how a server should be set up.
- **Resource**: a building block that can test and set one part of the state.
- **MOF**: the compiled file that describes a node's configuration.
- **LCM**: the engine on each computer that applies a configuration.
- **Configuration drift**: a server moving away from its intended state.

## Lesson 7: Logging and transcription for auditable scripts

A script that changes accounts, folders or permissions has to leave a record. When something goes wrong, or an auditor asks who changed what and when, "the script ran" is not an answer. This lesson covers three different records and what each is for: the log your own script writes, a transcript of the console, and the logging Windows itself can do for every PowerShell session. Together they make a script auditable, which means someone else can reconstruct exactly what happened.

### The log your script writes

A **custom log** is a file, or a Windows event, that your own script writes. It records what the script decided and did, in terms a person can read: a timestamp, who ran it, what it acted on and whether it worked. This is the record a ticket reviewer reads. A good line says what, to whom, when and the result, so a single line makes sense without the lines around it, for example `2026-12-18 14:05:09 svc-admin ERROR Could not create jsmith: account exists`. A sortable timestamp format puts lines in order and makes searching easy.

Three habits matter. Log failures as carefully as successes: the failure is the line somebody will look for. Make sure logging itself cannot stop the work or hide the result. Create the log folder before the first write, and report a write failure but carry on. And never write secrets into a log. Passwords, tokens and recovery keys must not appear in any line.

### Transcripts: the console on record

A **transcript** is a text copy of a PowerShell session: the commands that were typed, their output and the errors. `Start-Transcript` begins recording and `Stop-Transcript` ends it. A transcript is a different thing from your custom log. The log is what your script chose to say. The transcript is everything that actually appeared, including things you did not think to log, which makes it valuable when a script behaves unexpectedly. A good habit for any script that changes things is to start a transcript at the top and stop it at the end, saving it in a folder named by date.

### Logging by Windows: script block and module logging

The first two records depend on whoever wrote the script. Windows can also log without the script's cooperation, switched on with Group Policy (under Administrative Templates, Windows Components, Windows PowerShell). **Script block logging** records the text of the code that PowerShell actually ran, including code assembled at run time, as event 4104 in the `Microsoft-Windows-PowerShell/Operational` log. **Module logging** records pipeline execution details for modules you choose. **Policy-based transcription** writes a transcript of every PowerShell session on the computer to a central folder. Security teams use these to review what administrators, and attackers who use PowerShell, did.

This has a consequence for you. Script block logging records code as written, so a password typed in plain text in a script is recorded too. Do not put passwords in scripts at all.

### Deciding what is worth logging

Log decisions and changes, not noise. For the onboarding script that means each row read, each account created or skipped with the reason, each group membership added and each failure with its message. It does not mean every internal variable. Too little logging leaves gaps nobody can fill. Too much buries the one important line, and nobody reads it. A useful test is to ask whether a stranger could use this log to answer "who got an account on Monday, and why was Jo Smith missed?"

To find an event once script block logging is on, filter the Operational log by event ID. Event 4104 holds the script text and, for long scripts, may be split across several events. Remember how long the logs are kept: the Windows event log has a maximum size and overwrites old events when it is full, so for audit purposes you should forward logs to a central server or increase the size.

### Protecting the evidence

A log that the person who ran the script can edit is not evidence, because nobody can tell whether it was changed after the fact. Keep logs where only administrators can change them, ideally copied to a central server straight away. Record rehearsals too, labelled as such, so a `-WhatIf` run is never mistaken for a real change. Decide how long logs are kept and who may read them, because they name people and systems, and write that down in the same place as the script's documentation. And turn logging on before an incident, not after: you cannot recover a record that was never written.

### In practice
- A logging function that every step of the onboarding script can call:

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

- Use it around each action:

```powershell
try {
    New-ADUser -Name $user.Name -SamAccountName $user.Sam -ErrorAction Stop
    Write-Log "Created user $($user.Sam)"
}
catch {
    Write-Log "Could not create $($user.Sam): $($_.Exception.Message)" -Level ERROR
}
```

- Record the whole run in a transcript:

```powershell
Start-Transcript -Path C:\Logs\new-hire-transcript.txt -Append -IncludeInvocationHeader
# ... the script's work ...
Stop-Transcript
```

- Read the log afterwards, and look at script block events where that logging is on:

```powershell
Get-Content C:\Logs\new-hire.log -Tail 20
Select-String -Path C:\Logs\new-hire.log -Pattern 'ERROR'
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-PowerShell/Operational'; Id = 4104 } -MaxEvents 5
```

### Common mistakes
- Logging only successes, so the failure that matters leaves no trace.
- Writing log lines with no timestamp, user or target.
- Forgetting `Stop-Transcript`, or never creating the folder.
- Putting a password or token in a script, a log line or a transcript.
- Leaving the log where ordinary users can edit or delete it.
- Turning on logging after the incident instead of before it.

### Key ideas
- A custom log records what the script decided and did. A transcript records the whole console.
- Script block logging, module logging and policy transcription are set by Group Policy.
- A good line says what, to whom, when and the result.
- Never log secrets, and never put passwords in scripts.
- Protect logs from the people they record.

### Key terms
- **Transcript**: a text record of a PowerShell session made by `Start-Transcript`.
- **Script block logging**: a policy that records the text of PowerShell code as it runs, as event 4104.
- **Module logging**: a policy that records pipeline execution details for chosen modules.
- **Audit trail**: the records that show who did what, when and with what result.
- **Log level**: a label such as INFO, WARN or ERROR that shows how serious a line is.
