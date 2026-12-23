# Module 11: Scheduled Tasks

## Lesson 1: Task Scheduler basics

Every office has a job that somebody does by hand every day: clear out the temporary files, copy a report to a share, run a clean-up script before the backup. The person forgets on a Friday, goes on holiday, or leaves, and the job stops being done until something fills up or breaks. **Task Scheduler** is the Windows component that does such jobs for you, on a schedule or in response to something happening, whether or not anyone is signed in. In this module you will automate the example from the ticket: the Harborline office runs a clean-up script by hand each evening, and you will make it run by itself at 2 AM. This first lesson explains how Task Scheduler is organised and what a task is made of, so that every later lesson has a place to fit.

### What Task Scheduler is and how it runs

Task Scheduler is a service that starts with Windows. It keeps a list of **tasks**, and for each one it knows when to start it, what to run and as which account. At the right moment, the service starts the program. Because it is a service, it works with nobody signed in, which is the whole point. Windows itself depends on it. Hundreds of built-in tasks keep the system tidy: checking for updates, scanning the disks, collecting diagnostic data and renewing certificates. Your tasks sit beside them.

You open it by running `taskschd.msc` from the Start menu or the Run box, or by choosing Task Scheduler from the Tools menu in Server Manager. The window has three areas. The left pane shows the **Task Scheduler Library**, a tree of folders. The middle pane lists the tasks in the folder you selected, with their status, triggers, next and last run times. The right pane shows the actions available for the selection, such as Create Task and Run.

### The five parts of a task

A task is more than a command and a time. It has five parts, and each one answers a question that you will meet again whenever a task misbehaves.

| Part | Question it answers | Example |
| --- | --- | --- |
| Trigger | When does it start? | Every day at 2:00 AM |
| Action | What does it do? | Run `powershell.exe` with a script |
| Conditions | Only if what is true? | Only if the network is available |
| Settings | How should it behave? | Stop after one hour; run as soon as possible if a run was missed |
| Security context | As whom does it run? | SYSTEM, with the highest privileges |

Two of these, the trigger and the action, are required. Conditions and settings have defaults that you can leave alone or tune. The next four lessons take the parts one at a time, in the order a task is built. Think of them as a sentence: when this happens, and these things are true, run that program, behaving like this, as this account. If a task misbehaves, ask which part of the sentence is wrong. A task that never starts points at the trigger or the conditions, one that starts and fails points at the action or the account, and one that runs for hours points at the settings.

### The library and where tasks live

Tasks are stored in folders, like files. The built-in ones are under `Microsoft\Windows`, grouped by feature. Do not delete or disable them without knowing what they do: turning off a task you do not recognise can stop updates or maintenance, and the effect often appears weeks later.

Keep your own tasks in a folder named for your organisation, for example `\Harborline\`. A dedicated folder makes your tasks easy to find, easy to export and impossible to confuse with Windows' own. The ticket asks for exactly this: a folder called Harborline holding a task called CleanupTemp. Give each task a name that says what it does. `Task1` tells the next administrator nothing, and the person who has to work out what runs on this server at 2 AM may well be you in a year.

To create a folder, right-click Task Scheduler Library and choose New Folder. A task created from the **Create Task** link in the Actions pane (not Create Basic Task, which hides many options) lets you set every part. When you create a task in PowerShell, the `-TaskPath` parameter names the folder, and the folder is created if it does not exist.

### What the columns tell you

Each task shows a **Status**, which is Ready, Running or Disabled. It also records **Last Run Time**, **Last Run Result** and **Next Run Time**. The Last Run Result is the exit code of the last run: it says whether the program finished successfully, and lesson 5 shows how to read it. A task whose Next Run Time is blank is not going to run again, usually because it is disabled or its trigger has expired.

Being "Ready" means only that the task is waiting, not that its last run worked. A task can be Ready and have failed every night for a month. The habit of looking at Last Run Result, not just Status, will save you more than any other single piece of advice in this module.

### Managing tasks from PowerShell

Everything in the window can be done from PowerShell, which matters for repeatable setups and for servers without a desktop. The commands use the noun ScheduledTask, and you can find the whole family with `Get-Command -Module ScheduledTasks`.

```powershell
Get-ScheduledTask -TaskPath '\Harborline\'
Start-ScheduledTask -TaskPath '\Harborline\' -TaskName 'CleanupTemp'
```

The first line lists the tasks in your folder. The second runs one immediately, which is how you test a task without waiting for tonight. Related commands include `Stop-ScheduledTask`, `Disable-ScheduledTask`, `Enable-ScheduledTask` and `Unregister-ScheduledTask`, which deletes a task. The older `schtasks.exe`, such as `schtasks /query /tn "\Harborline\CleanupTemp" /v /fo list`, works in a command prompt and appears in many guides, so you should be able to read it even though PowerShell is the better choice for new work.

### In practice

- See everything your team has scheduled on a server, and spot tasks in the wrong place:

```powershell
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' } | Select-Object TaskPath, TaskName, State
```

- Test a new task at once rather than waiting for its trigger, then check Last Run Result in the window.
- Before you change a task someone else made, export it (right-click > Export) so you can put it back.

### Common mistakes

- Creating tasks in the root folder with vague names such as "Task1".
- Disabling built-in Windows tasks without knowing their purpose.
- Trusting the Ready status as proof that a task works. Check the Last Run Result.
- Using Create Basic Task for a job that needs a specific account or working folder. The full Create Task form shows every option.

### Key ideas

- Task Scheduler is a Windows service that starts programs on a trigger, with nobody needing to be signed in.
- A task has a trigger, an action, conditions, settings and a security context.
- Tasks live in the Task Scheduler Library. Keep your own in a named folder such as `\Harborline\`.
- `Get-ScheduledTask` and `Start-ScheduledTask` list and run tasks from PowerShell.
- Last Run Result, not Status, tells you whether the last run succeeded.

### Key terms

- **Task**: a scheduled job.
- **Task Scheduler Library**: the folder tree that holds all tasks.
- **Trigger**: what starts a task.
- **Action**: what a task runs.
- **Last Run Result**: the exit code of the task's last run.

## Lesson 2: Triggers and conditions

A task that runs at the wrong time is worse than one that does not run, because it surprises people. A clean-up job that starts at 10 AM slows every user's PC. A maintenance script that waits for a laptop to be plugged in never runs on a server that someone mistakes for a laptop. Getting the timing right depends on two settings that work together. The **trigger** decides when a task becomes due. **Conditions** are extra requirements that must also be true at that moment. For the Harborline ticket you will set a daily 2:00 AM trigger and decide which conditions to keep.

### What a trigger is

A trigger is an event that starts the task. A task can have one trigger or several, and any of them starts it. Task Scheduler offers several kinds, and choosing the right one is the first design decision. Most tasks need only the first kind, a schedule, but the others solve problems a clock cannot. The question to ask is what the work depends on: a time of day, the computer starting, a person arriving or something going wrong. Pick the trigger that matches that cause, because a task tied to the wrong cause runs too often, too rarely or at the wrong moment.

| Trigger | Starts the task when | Typical use |
| --- | --- | --- |
| On a schedule | A time arrives: once, daily, weekly or monthly | Nightly clean-up, weekly report |
| At startup | The computer boots | Scripts that must run after every restart |
| At log on | A user (or a particular user) signs in | Mapping a drive for one person |
| On idle | The computer has been idle for a set time | Low-priority work on a desktop |
| On an event | A specific entry appears in an event log | Reacting to a logged error |
| On workstation lock or unlock | A user locks or unlocks the screen | Rare, for session-based tasks |

### Schedule triggers in detail

A schedule trigger has a start date and time and a recurrence. Daily repeats every N days, weekly lets you choose the days of the week, and monthly the days or the weekday of the month. For the ticket, you choose Daily, start at 2:00 AM and recur every 1 day.

Two options extend a trigger. **Repeat task every** makes it run again and again for a period, for instance every 15 minutes for 12 hours, which is how you build a job that polls for work. **Delay task for up to** (a random delay) spreads a start over a short window. This matters when you deploy the same task to fifty computers that all read from one file server. If all fifty start at exactly 2:00:00, they overload it, but with a random delay of ten minutes they spread out. A trigger can also be given an **expiry** date after which it stops firing, which is useful for a one-off project. A task that has an expired trigger and no other still shows a blank Next Run Time.

Remember that the time is the local time of the computer. If a server is set to a different time zone from the people who asked for the task, "2 AM" may not be the time they imagine, and a task scheduled around a daylight saving change can run twice or be skipped once.

### Event triggers

An **On an event** trigger starts a task when a particular event is written to a log. You name the log, the source and the event ID, and Task Scheduler watches for it. This turns a task from a clock into a reaction. For instance, you could start a script that restarts a service and emails the team when event ID 7034 (a service terminated unexpectedly) appears in the System log. It is powerful, but a wrongly chosen event can start the task far too often, so test with a harmless action first.

### Startup and log-on triggers

At startup runs when Windows boots, before anyone signs in. Many scripts that need the network fail at this point, because the network is not ready yet, and the usual fix is to give the trigger a **delay** of a minute or two. At log on can be set for any user or for one account, and runs in that person's session. A task that depends on a signed-in user cannot run on a server that nobody signs in to, so check which kind you need. Remember also that the log-on trigger runs once per sign-in, so a person who signs in five times a day starts the task five times unless you limit it in the task's settings.

### Conditions: extra requirements

When a trigger fires, Task Scheduler checks the **conditions** on the Conditions tab. If one is not met, the task waits or does not run.

- **Start only if the computer is idle** for a set time. This is for background work on desktops. A server rarely sits idle, so on a server this condition can stop a task from ever starting.
- **Start the task only if the computer is on AC power.** Windows turns this on by default for new tasks. On a laptop it saves the battery. A task created in the window also has "Stop if the computer switches to battery power" ticked, so a laptop that is unplugged mid-run stops the job. On a server, neither rule helps, and it is safest to turn both off.
- **Start only if the following network connection is available.** Useful for a task that needs the network.
- **Wake the computer to run this task.** Useful for a desktop that sleeps overnight.

The simplest approach on a server that must always run its jobs is to clear the power and idle conditions, so that only the trigger decides when the task starts. When a task does not start, the Conditions tab is the second place to look after the trigger. A condition that is not met does not produce an error: the task is simply skipped, and the history shows nothing unusual. That silence is why conditions cause so many puzzling reports, and why you should review them on every new task instead of accepting the defaults.

### Settings that decide what happens when things go wrong

The Settings tab contains rules for unusual situations, and several of them matter for reliability. **Run task as soon as possible after a scheduled start is missed** makes a task run late if the computer was off at 2 AM, which is what you want for a maintenance job. **If the task is already running, then the following rule applies** chooses between not starting a second copy (the safe default), queueing one or stopping the old run. **Stop the task if it runs longer than** protects you from a script that hangs, which would otherwise be stuck forever and block the next night's run.

### Setting the trigger in PowerShell

```powershell
$trigger = New-ScheduledTaskTrigger -Daily -At 2am
```

This creates a trigger object that you pass to `Register-ScheduledTask` in lesson 3. Other forms are `-Weekly -DaysOfWeek Monday,Thursday -At 6am` and `-AtStartup`. You can also give `-Once -At` a repetition interval to poll every few minutes. Conditions and settings are made with `New-ScheduledTaskSettingsSet`, for example `-StartWhenAvailable` (run after a missed start) and `-ExecutionTimeLimit (New-TimeSpan -Hours 1)`. Build the trigger, the settings and the action as separate variables and combine them at registration. That keeps each part easy to read and lets you reuse the same settings for several tasks.

### In practice

- Run the clean-up each night, outside working hours, with a safety stop:

```powershell
$trigger  = New-ScheduledTaskTrigger -Daily -At 2am
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -AllowStartIfOnBatteries
```

- A script needs the network after a reboot: use the At startup trigger with a delay of a couple of minutes.
- Deploying one task to many computers: add a random delay so they do not all start at once.

### Common mistakes

- Leaving "Start the task only if the computer is on AC power" on a task that must always run.
- Scheduling heavy jobs during business hours.
- Forgetting that the time is the server's local time.
- Not setting an execution time limit, so a hung run blocks every later one.
- Leaving a trigger expiry from a test, so the task silently stops running.

### Key ideas

- A trigger decides when a task is due. Any one of several triggers can start it.
- Common triggers are schedule, startup, log on, idle and event.
- Conditions such as idle, AC power and network must also be true. Clear the ones that do not suit a server.
- Settings control missed runs, overlapping runs and time limits.
- A random delay spreads many tasks over time, and a repeat interval makes one task run again and again.

### Key terms

- **Trigger**: what starts a task.
- **Condition**: an extra requirement that must be true for a task to run.
- **Event trigger**: a trigger that starts a task when a specific event is logged.
- **Random delay**: a short random wait added to a trigger.
- **Execution time limit**: the longest a run may last before Windows stops it.

## Lesson 3: Actions and arguments

The trigger decides when; the **action** decides what. In nearly every task the action starts a program, and the most common reason a task fails on its first night is that the program, its arguments or its working folder were entered slightly wrong. The error is silent, because nobody is watching a 2 AM run. This lesson shows exactly what each field of the action means, how to run a PowerShell script correctly, and why the script itself must be written for an unattended run. For the Harborline ticket, the action is to run `C:\Scripts\Cleanup.ps1` with PowerShell.

### The Start a program action

When you add an action in the window, you choose **Start a program** and fill in three boxes.

| Field | What goes there | Example |
| --- | --- | --- |
| Program/script | The program to start, with its path if it is not on the PATH | `powershell.exe` |
| Add arguments (optional) | What to pass to the program | `-NoProfile -File "C:\Scripts\Cleanup.ps1"` |
| Start in (optional) | The working folder the program starts in | `C:\Scripts` |

Task Scheduler does not interpret what you type as a command line. It starts the **program** and gives it the **arguments** you typed as one string. That is why a script path in the first box is wrong: `C:\Scripts\Cleanup.ps1` is a file, not a program, and Windows will open it with whatever is associated with `.ps1` files (often Notepad) or do nothing useful. The program is PowerShell, and the script is an argument to it.

If the program path contains spaces, type it in Program/script without quotes, as Task Scheduler handles that box itself. Quote paths in the arguments box, because that text is passed on exactly as typed. The **Start in** box never takes quotes, and it must be a plain folder path.

### Running a PowerShell script

For Windows PowerShell 5.1 the program is `powershell.exe`. For PowerShell 7 it is `pwsh.exe`, with its full path if it is not on the PATH of the account that runs the task. The arguments that matter most are:

| Argument | Meaning |
| --- | --- |
| `-NoProfile` | Do not load profile scripts, which makes startup faster and behaviour predictable |
| `-ExecutionPolicy Bypass` | For this run only, do not block the script because of the execution policy |
| `-File "C:\Scripts\Cleanup.ps1"` | Run this script, using its full path |
| `-NonInteractive` | Never wait for input |

Put together, the arguments are `-NoProfile -ExecutionPolicy Bypass -File "C:\Scripts\Cleanup.ps1"`. The **execution policy** is a safety setting that controls which scripts PowerShell will run. On Windows Server it normally allows local scripts, but a policy set by Group Policy can block them, and a task running at night is the wrong time to find out. `-ExecutionPolicy Bypass` affects only this one process, not the machine's setting. Use it for scripts you control and have stored in a folder that ordinary users cannot write to. If anyone could change the script, they could also change what runs as SYSTEM at 2 AM, so the folder's permissions are part of the security of the task.

Prefer `-File` over `-Command` for scripts. With `-File`, the script's `exit` code becomes the process's exit code, which is how a failure shows in Last Run Result. Lesson 5 depends on this.

### Why paths and the working folder matter

A task does not start in the folder you are in when you test. By default, programs started by Task Scheduler begin in `C:\Windows\System32`, so a script that refers to `.\logs` or to `Cleanup.csv` will look in the wrong place, or fail. Two habits prevent it. First, use full paths in the script for every file and folder. Second, set **Start in** to the script's folder when the script depends on it. A missing or invalid Start in value is a classic cause of a task that works by hand and fails on schedule.

### Writing a script for an unattended run

A script that you run at the prompt can ask questions, show prompts and print to the screen. When it runs from a task, nobody is there. Consequences for the script:

- It must never wait for input: no `Read-Host`, no confirmation prompts. Cmdlets that normally ask, such as `Remove-Item` on a non-empty folder, need `-Recurse` and `-Confirm:$false`.
- It should write a **log file** with a full path, noting the start, what it did and any error. When something goes wrong at 2 AM, the log is all you have.
- It should end with an appropriate exit code: `exit 0` for success and a non-zero number for failure.

Think about what a person would do if they were watching the run, and make the script do it by itself: check that a folder exists before using it, handle the case where there is nothing to delete, and say in the log what happened in either case. Here is a simple clean-up script following these rules:

```powershell
$log = 'C:\Scripts\Logs\Cleanup.log'
New-Item -ItemType Directory -Path (Split-Path $log) -Force | Out-Null
try {
    Get-ChildItem 'C:\Temp' -File | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction Stop
    Add-Content $log "$(Get-Date -Format s) Cleanup finished"
    exit 0
}
catch {
    Add-Content $log "$(Get-Date -Format s) Cleanup failed: $($_.Exception.Message)"
    exit 1
}
```

The script deletes files in `C:\Temp` that are older than seven days, records the result in the log, and exits with a code that Task Scheduler will report. Notice that it creates its log folder if needed, and reports the reason when something fails, so the next morning you can read what happened instead of guessing.

### Creating the action in PowerShell

The same three fields exist as parameters of `New-ScheduledTaskAction`:

```powershell
$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument '-NoProfile -ExecutionPolicy Bypass -File "C:\Scripts\Cleanup.ps1"' `
  -WorkingDirectory 'C:\Scripts'
```

The backtick at the end of a line continues the command on the next line. `-Execute` is Program/script, `-Argument` is Add arguments and `-WorkingDirectory` is Start in. A task can have more than one action, and they run in order, which is useful when a job has two steps such as a clean-up and a report. The same approach works for a task that must run two scripts in a set order. The ticket mentions two clean-up scripts, so you can either give one task two actions, which run in sequence, or call both scripts from one wrapper script and keep a single action. Two actions make each step visible in the history, while a wrapper gives you more control over what happens when the first step fails.

### Registering the task

The trigger, action and security context come together when you register the task:

```powershell
$trigger = New-ScheduledTaskTrigger -Daily -At 2am
Register-ScheduledTask -TaskName 'CleanupTemp' -TaskPath '\Harborline\' -Action $action -Trigger $trigger -User 'SYSTEM' -RunLevel Highest
```

`Register-ScheduledTask` creates the task in the named folder. Lesson 4 explains `-User` and `-RunLevel`. Registering a task with the same name and folder again normally stops with an error that the task already exists. Adding `-Force` replaces the existing task, so you can change a task by editing your script and registering it again. This is also why it is worth keeping the commands in a file next to the task's script: the file documents the task, and the next administrator can rebuild it on another server in seconds. After it succeeds, run the task once on demand with `Start-ScheduledTask` and read the log file to confirm the script did its job.

### In practice

- Test the exact command first, from an elevated prompt, by pasting the program and arguments together: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Scripts\Cleanup.ps1"`. If it works there, the action is probably right.
- When a task result is 0x1, open the script's log. If there is no log, the script never started or failed before it could write one, so check the path and the Start in folder.
- Keep scripts in one folder such as `C:\Scripts` that only administrators can change.

### Common mistakes

- Putting the `.ps1` path in Program/script. Windows opens it with Notepad or does nothing.
- Using relative paths inside the script, which resolve against `C:\Windows\System32`.
- Putting quotes in the Start in box.
- Writing a script that asks for confirmation, so the task waits forever.
- Leaving a script in a folder where ordinary users can edit it, which lets them run code as the task's account.

### Key ideas

- A Start a program action has Program/script, Add arguments and Start in.
- To run a PowerShell script, the program is `powershell.exe` (or `pwsh.exe`) and the script goes in the arguments with `-File` and a full path.
- `-NoProfile` and `-ExecutionPolicy Bypass` make the run predictable. Protect the script's folder.
- Unattended scripts use full paths, never prompt, write a log and set an exit code.
- `New-ScheduledTaskAction` and `Register-ScheduledTask` build the same task in PowerShell.

### Key terms

- **Action**: what a task does.
- **Arguments**: the text passed to the program that the task starts.
- **Start in**: the working folder the program begins in.
- **Execution policy**: the PowerShell setting that controls which scripts may run.
- **Exit code**: the number a program returns when it ends, where 0 means success.

## Lesson 4: Run-as accounts and permissions

The commonest story in scheduled tasks goes like this: the administrator builds a task, tests it by clicking Run while signed in, sees it work, and goes home. At 2 AM the task fails. Nothing about the trigger or the action was wrong. What changed was **who** was running it. A task executes as an account, and that account decides which files it can read, which shares it can reach and whether it can change system settings. This lesson explains the choices on the General tab, why SYSTEM suits the Harborline clean-up, and what to use when a task needs the network.

### A task runs as an account, not as you

When you click Run in the window, the task still runs as the account stored in the task, not as the administrator you are signed in as. If that account is yours, then your own permissions are used and your drive mappings and your profile are available, and then it seems to work. When the task runs at night under another account, none of that is present. Whenever a task works by hand and fails on schedule, compare the account and its access to the files, folders and shares the script uses. This is the first thing to check.

The **security context** is set on the General tab, in the box "When running the task, use the following user account". Click **Change User or Group** to pick another account.

### Logged on or not: the two run modes

Two radio buttons on the General tab choose where the task runs.

**Run only when user is logged on** starts the task inside that person's desktop session. It can show windows, and it uses the user's profile and mapped drives. The cost is that it only runs while that person is signed in, so a task like this fails silently on a server that nobody has signed in to. It is meant for tasks that interact with a user.

**Run whether user is logged on or not** starts the task in the background, with no window and no session. This is the mode for unattended jobs and the one the ticket needs, since the task must run at 2 AM when no one is signed in. For an ordinary user account, Windows asks for the account's password when you save the task and keeps it so it can sign in on the task's behalf. A task that stores a password breaks when the password changes or expires. There is a check box, **Do not store password**, which makes the task run without saving the credentials, but then the task can reach only local resources and not the network.

### Run with highest privileges

Administrators sign in with a split token: normally you work with limited rights and are asked to elevate when needed (the User Account Control prompt). A task has no one to answer a prompt, so it must be told in advance. **Run with highest privileges** gives the task the account's full, elevated rights. Without it, a task that changes services, writes to system folders or edits HKLM runs with the limited token and gets "Access denied". If a script works when you run PowerShell as administrator but not from the task, this setting is the likely cause. In PowerShell it is `-RunLevel Highest`.

### Choosing the account

| Account | Password | Network access | Use it for |
| --- | --- | --- | --- |
| SYSTEM | None to manage | As the computer account | Local maintenance such as clean-ups, local backups and log rotation |
| A named user | Stored in the task | As that user | Rarely. Tasks that need that user's own access |
| A dedicated service account | Managed by you | As that account | Tasks that reach file shares or databases with specific rights |
| A group managed service account (gMSA) | Managed by Active Directory | As that account | The same, in a domain, with no password to store |

**SYSTEM** (also written NT AUTHORITY\SYSTEM) is the local operating system account. It has full rights on the local machine and no password, so there is nothing to expire. It is why SYSTEM is the right choice for the clean-up task: the script only touches local folders. Its limit is the network. When SYSTEM reaches another computer, it does so as the computer's own account (for example `HARBORLINE\FS01$`), and that account usually has no rights on other servers' shares.

When a task must read a share or call a database, give it an account that has exactly those rights and no more. A **gMSA** is a domain account whose password Active Directory changes automatically, so nothing needs to be stored or remembered. Later modules on Active Directory cover how they are created. Until then, remember the principle: a purpose-made account with narrow rights is better than a person's administrator account.

### Why personal accounts cause trouble

It is tempting to build the task under your own administrator account because it is already working. The problems arrive later. When your password changes, the stored password is wrong, and the task fails with a logon error. When you leave the company, your account is disabled and every task you ever created stops. And the task has all your privileges, which is far more than a clean-up needs. A task should outlive the person who created it. If an existing task already runs as someone's personal account, change it before the account is disabled: open the task, choose Change User or Group, and enter the new account and its password if one is needed.

### Setting the account in PowerShell

The quick form uses `-User` and `-RunLevel` with `Register-ScheduledTask`. For more control, build a **principal**:

```powershell
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName 'CleanupTemp' -TaskPath '\Harborline\' -Action $action -Trigger $trigger -Principal $principal
```

A principal bundles the account and the run level. With SYSTEM, the logon type is ServiceAccount and there is no password to provide. To check an existing task:

```powershell
(Get-ScheduledTask -TaskName 'CleanupTemp' -TaskPath '\Harborline\').Principal
```

The output lists UserId, LogonType and RunLevel, which are the three things the ticket asks for ("runs as SYSTEM with highest privileges, whether a user is signed in or not"). SYSTEM tasks run whether anyone is signed in, so the second part of that requirement is satisfied by the account.

### Permissions on the things the task touches

The account also needs permission on the script itself and on whatever it touches. SYSTEM can read `C:\Scripts` by default, but a dedicated account needs read access to the script and write access to the log folder. If a task fails with an access error, test by running PowerShell as that account (`runas` or `psexec -s` for SYSTEM) and trying the same commands. Never grant a task account more rights than it needs "to make it work". When you do find the missing permission, grant it on that one folder or share rather than adding the account to a powerful group, and write down what you granted so the next person can see why it exists.

### In practice

- A task works when you click Run but fails overnight: check the General tab for the account and for "Run whether user is logged on or not", then make sure that account can reach every path in the script.
- Check who runs every custom task on a server:

```powershell
Get-ScheduledTask -TaskPath '\Harborline\*' | Select-Object TaskName, @{n='User';e={$_.Principal.UserId}}, @{n='RunLevel';e={$_.Principal.RunLevel}}
```

- Replace a leaver's account on their tasks before their account is disabled.

### Common mistakes

- Running tasks as a personal admin account, so they fail when that person changes their password or leaves.
- Forgetting "Run with highest privileges" for tasks that change system settings.
- Using SYSTEM for a task that needs rights on a file share. The computer account usually has none.
- Choosing "Run only when user is logged on" for a job that must run overnight.
- Giving a service account administrator rights because it was quicker than finding which permission it lacked.

### Key ideas

- A task runs as the account saved in it, not as whoever clicked Run.
- "Run whether user is logged on or not" is for unattended jobs, and "Run only when user is logged on" only works while that person is signed in.
- "Run with highest privileges" gives the account its elevated rights, which admin tasks need.
- SYSTEM needs no password and suits local maintenance. Network access needs a dedicated account or a gMSA.
- Never tie an important task to one person's account.

### Key terms

- **Security context**: the account a task runs as.
- **Highest privileges**: running with the account's full, elevated rights.
- **SYSTEM**: the local operating system account, with no password.
- **Principal**: the account and run level of a task, as PowerShell describes it.
- **gMSA**: a domain account whose password is managed automatically.

## Lesson 5: Read task history

You have built the task, set the trigger, written the action and chosen the account. Nothing tells you yet that it works, and a scheduled task can fail every night for weeks before anyone notices, since no one sees it run. Verification is part of the job, and the ticket says so: history enabled and a successful run confirmed. This lesson explains how to see what a task did, how to read the result codes, and how to build scripts that report their own failures truthfully.

### One run, step by step

Follow the diagram from left to right. The trigger fires, Task Scheduler checks the conditions and settings, and it starts the task. It launches the program as the chosen account, the program does its work and exits with a number, and Task Scheduler records that number as the result of the run. Each of these steps is written to a log, and each one can fail on its own, which is why the history is more useful than the final result alone.

{{visual:task-trigger-to-result}}

### Last Run Result: the exit code

Every program, when it ends, returns a number called the **exit code**. By convention 0 means success and anything else means some kind of failure. Task Scheduler shows it in the **Last Run Result** column in hexadecimal. These are the values you will see most:

| Result | Meaning |
| --- | --- |
| `0x0` | The operation completed successfully |
| `0x1` | The program ended with exit code 1, a general error. For a PowerShell script, usually the script's own failure |
| `0x2` | The system cannot find the file specified, so the program or script path is wrong |
| `0x41301` | The task is currently running |
| `0x41303` | The task has not yet run |

Other values appear too. A code that begins with 0x8007 is a Windows error code, such as 0x80070005 for access denied, which points at the account's permissions, and 0x8007010B for an invalid directory, which points at the Start in folder. When you meet a code you do not know, search for it together with "Task Scheduler" or look it up with `net helpmsg` using the decimal number.

A result of 0x0 means the program exited with 0. It does not prove the program did what you wanted. A script that catches an error and then exits normally reports success, so the quality of the result depends on how the script ends. That is why the previous lesson insisted on exit codes.

### Turning history on

The **History** tab of a task lists each step of every run: task started, action started, action completed and task completed, with the result code. On a fresh installation it may show "History is disabled", because the log behind it is switched off by default. To enable it, open Task Scheduler and in the Actions pane choose **Enable All Tasks History**. From an elevated prompt, the equivalent is:

```
wevtutil set-log Microsoft-Windows-TaskScheduler/Operational /enabled:true
```

The history is stored in the event log `Microsoft-Windows-TaskScheduler/Operational`, so you can also read it in Event Viewer. Turn history on when you create your first task, not after it fails, because a run that happened while history was off cannot be recovered. The log has a size limit, and old entries are overwritten on a busy server, so it is not an archive.

### Reading the history events

Each entry in the log has an event ID. A handful will explain nearly every case.

| Event ID | Meaning |
| --- | --- |
| 100 | Task started |
| 200 | Action started |
| 201 | Action completed, with the result code |
| 102 | Task completed |
| 101 or 103 | Task failed to start, or the action failed to start |

Event 201 is the one to read, since it records the exit code of the program. If you see 100 and 200 but no 201, the program started and had not finished, or never returned. If you see 101, the task could not start at all, which usually means a problem with the account or its logon rights. Event 103 is different: the task started, but the action could not be launched, and the message names the reason. Read the full message text, not only the ID, because it holds the error code you need.

### Checking from PowerShell

For a quick check, ask the task about its last run:

```powershell
Get-ScheduledTask -TaskName 'CleanupTemp' -TaskPath '\Harborline\' | Get-ScheduledTaskInfo
```

```
LastRunTime        : 23/12/2026 02:00:01
LastTaskResult     : 0
NextRunTime        : 24/12/2026 02:00:00
NumberOfMissedRuns : 0
```

`LastTaskResult` is the same exit code in decimal, and 0 is success. `NumberOfMissedRuns` shows runs that were skipped, which happens when the computer was off. To read the history events:

```powershell
Get-WinEvent -LogName 'Microsoft-Windows-TaskScheduler/Operational' -MaxEvents 20 | Format-Table TimeCreated, Id, Message -AutoSize
```

Filter by the task's name in the message to see only your task. This is a good command to put in a daily check, or in a report that runs across all your servers. On several servers you can run it remotely with `Invoke-Command` and collect the results in one place, so one person can see the state of every nightly job in a single table. Always read the dates in the output as well as the codes, because a task that last ran with success three weeks ago is not healthy.

### Scripts that report the truth

A task "succeeds" if the program ends with 0, even if the script did nothing useful. To make the result mean something, write scripts so that failures change the exit code, and keep a log of what happened. The pattern from lesson 3, a try and catch that writes to a log and exits with 1 on error, does this. Then Last Run Result becomes a reliable summary, and the log file holds the details.

For anything important, do not rely on seeing a red result by chance. Decide who checks the tasks, how often, and what happens when one fails. A good minimum is a short review each morning of the Last Run Result of your own folder, which `Get-ScheduledTaskInfo` can list in one command, and an email or ticket created by the script when it fails.

### Confirming the Harborline task

To finish the ticket, run the task by hand and read the outcome: start it with `Start-ScheduledTask`, wait for it to finish, then check that Last Run Result is `0x0`, that the History tab shows the action completing, and that the log file has a new line. Then check again the next morning, since the 2 AM run is the one that matters. A successful manual run proves the action and account work. Only the real overnight run proves the trigger and conditions do.

### In practice

- Check a task and its last result in one line:

```powershell
Get-ScheduledTask -TaskPath '\Harborline\' | Get-ScheduledTaskInfo | Select-Object TaskName, LastRunTime, LastTaskResult, NextRunTime
```

- A task shows 0x2: open its action and check the program and script paths. A task shows 0x1: open the script's log.
- Enable history before you create your first task on a new server.

### Common mistakes

- Assuming a task ran because it exists and is enabled.
- Leaving history disabled, then having nothing to check when something goes wrong.
- Treating 0x0 as proof the work was done, when the script swallows its errors.
- Testing only with a manual run and never checking the first real scheduled run.
- Reading Status (Ready) instead of Last Run Result.

### Key ideas

- Last Run Result is the program's exit code: 0x0 is success, 0x1 a general error, 0x2 a missing file, 0x41301 still running and 0x41303 not yet run.
- History must be switched on. It is stored in the Microsoft-Windows-TaskScheduler/Operational event log.
- Event 201 records the result of each action. Event 100 shows the task started.
- `Get-ScheduledTaskInfo` and `Get-WinEvent` read the results from PowerShell.
- Scripts should log what they did and exit non-zero on failure, so the result tells the truth.

### Key terms

- **Exit code**: a number a program returns when it ends, where 0 means success.
- **Task history**: the record of each step of each run.
- **Last Run Result**: the exit code of the task's last run.
- **Operational log**: the event log in which Task Scheduler writes its history.
