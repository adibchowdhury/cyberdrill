# Module 11: Scheduled Tasks

## Lesson 1: Task Scheduler basics

**Task Scheduler** runs programs and scripts automatically, on a schedule or in response to events. Admins use it for maintenance, reports, cleanups and backups, and Windows itself relies on hundreds of built-in tasks.

### Key ideas
- Open it with `taskschd.msc`. Tasks live in folders under **Task Scheduler Library**; Windows' own tasks are under Microsoft\Windows.
- A task has a **trigger** (when), an **action** (what), **conditions** (only if), **settings** (how to behave), and a **security context** (as whom).
- Each task records its **Last Run Time**, **Last Run Result** and **Next Run Time**.
- Keep your own tasks in your own folder (for example \Company\) so they are easy to find and are not mixed with Windows tasks.

### In practice
- List tasks: `Get-ScheduledTask`, or `Get-ScheduledTask -TaskPath '\Company\'` for your folder.
- Run a task on demand: right-click > Run, or `Start-ScheduledTask -TaskName 'NightlyCleanup' -TaskPath '\Company\'`.
- The older `schtasks.exe` also works: `schtasks /query /fo LIST /v`.

### Common mistakes
- Creating tasks in the root folder with vague names like "Task1".
- Disabling built-in Windows tasks without knowing their purpose.

### Key terms
- **Task**: a scheduled job.
- **Task Scheduler Library**: the folder tree of tasks.
- **Last Run Result**: the exit code of the last run.

## Lesson 2: Triggers and conditions

A **trigger** decides when a task runs. **Conditions** add requirements that must also be true. Together they make tasks run exactly when they should, and not when they should not.

### Key ideas
- Common triggers: **On a schedule** (one time, daily, weekly, monthly), **At startup**, **At log on**, **On idle**, **On an event** (a specific event ID in a log), and **On workstation lock/unlock**.
- Triggers can repeat (for example every 15 minutes for a day), be delayed, and expire.
- Conditions: start only if the computer is idle, only on AC power, only if a network connection is available, and wake the computer to run.
- A task can have several triggers; any of them starts it.

### In practice
- "At startup" with a short delay is useful for scripts that need the network to be ready.
- An event trigger can react to problems, for example running a script when a specific error is logged.
- PowerShell: `New-ScheduledTaskTrigger -Daily -At 2am`, `New-ScheduledTaskTrigger -AtStartup`.

### Common mistakes
- Leaving the default laptop condition "Start the task only if the computer is on AC power" on a task that must always run.
- Scheduling heavy jobs during business hours.

### Key terms
- **Trigger**: what starts a task.
- **Condition**: an extra requirement for running.
- **Event trigger**: start on a specific logged event.

## Lesson 3: Actions and arguments

The **action** is what the task actually does, usually starting a program. Most task failures come from getting the program path, arguments or working folder wrong, especially when running PowerShell scripts.

### Key ideas
- The **Start a program** action has three fields: **Program/script**, **Add arguments** and **Start in** (the working folder).
- To run a PowerShell script, the program is `powershell.exe` (or `pwsh.exe` for PowerShell 7), and the script goes in the arguments: `-NoProfile -ExecutionPolicy Bypass -File "C:\Scripts\Cleanup.ps1"`.
- Scripts should use full paths. A task does not start in the folder you expect unless Start in is set.
- Tasks run without a visible window when set to run whether the user is signed in or not, so scripts must not wait for input.

### In practice
- Create the full task in PowerShell:
  ```
  $action  = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -ExecutionPolicy Bypass -File "C:\Scripts\Cleanup.ps1"'
  $trigger = New-ScheduledTaskTrigger -Daily -At 2am
  Register-ScheduledTask -TaskName 'NightlyCleanup' -TaskPath '\Company\' -Action $action -Trigger $trigger -User 'SYSTEM' -RunLevel Highest
  ```
- Have the script write a log file so you can see what happened when nobody was watching.

### Common mistakes
- Putting the .ps1 file path directly in Program/script. Windows opens it with Notepad, or does nothing.
- Using relative paths inside the script.

### Key terms
- **Action**: what a task does.
- **Arguments**: parameters passed to the program.
- **Start in**: the working folder for the action.

## Lesson 4: Run-as accounts and permissions

A task runs as an account, which decides what it can access, just like a service. Choosing the right account and run options is the difference between a task that works when you test it and one that works at 2 AM with nobody signed in.

### Key ideas
- **Run only when user is logged on**: runs in that user's session, with a visible window. Stops working when they sign out.
- **Run whether user is logged on or not**: runs in the background. Windows stores the account's password, unless you also choose "Do not store password", which limits network access.
- **Run with highest privileges**: runs elevated, needed for admin tasks.
- **SYSTEM**: needs no password, has full local rights, and accesses the network as the computer account. Good for local maintenance.
- For tasks that need network access with specific rights, use a dedicated service account (ideally a gMSA).

### In practice
- Check who a task runs as: General tab, or `(Get-ScheduledTask -TaskName 'NightlyCleanup').Principal`.
- When a task works manually but fails on schedule, compare its account and its access to the files and shares it uses.

### Common mistakes
- Running tasks as a personal admin account, so they fail when that person's password changes or the person leaves.
- Forgetting "Run with highest privileges" for tasks that change system settings.

### Key terms
- **Security context**: the account a task runs as.
- **Highest privileges**: elevated rights.
- **SYSTEM**: the local system account.

## Lesson 5: Read task history

When a scheduled task fails silently, its history and result codes tell you what happened. Reading them is how you verify automation actually ran.

The diagram follows one run from trigger to recorded result.

{{visual:task-trigger-to-result}}

### Key ideas
- **Last Run Result** is the exit code: **0x0** means success; **0x1** often means the program returned a general error (frequently a script problem); **0x41301** means the task is currently running; **0x41303** means it has not run yet.
- The **History** tab lists each step: triggered, action started, action completed, task completed. It must be turned on first: Task Scheduler > Action pane > Enable All Tasks History.
- History is stored in the event log Microsoft-Windows-TaskScheduler/Operational.
- A task can "succeed" while the script inside it fails. Have scripts log their own results and exit with a non-zero code on failure.

### In practice
- Quick check: `Get-ScheduledTask -TaskName 'NightlyCleanup' -TaskPath '\Company\' | Get-ScheduledTaskInfo` shows LastRunTime, LastTaskResult and NextRunTime.
- Query history events: `Get-WinEvent -LogName 'Microsoft-Windows-TaskScheduler/Operational' -MaxEvents 20`.
- Make scripts end with `exit 1` on failure so the result code reflects reality.

### Common mistakes
- Assuming a task ran because it exists and is enabled.
- Leaving history disabled, then having nothing to check when something goes wrong.

### Key terms
- **Exit code**: a number a program returns when it ends.
- **Task history**: the record of each run.
- **0x0**: success.
