# Module 10: Windows Services

## Lesson 1: What services are

Look at any Windows Server that has been running for a month and you will find that most of its useful work happens while nobody is signed in. Files are shared, names are resolved, updates are downloaded, printers accept jobs. All of that is done by **services**, and as an administrator you will spend a large part of your working life starting, stopping, fixing and securing them. This lesson explains what a service is, how Windows runs it and how to find one. By the end you will be able to list the services on a machine, tell a service name from a display name, and say what a given service runs.

We will follow one example through the whole module: a fictional finance application called LedgerSync, installed on a server named HQ-APP01. LedgerSync has to be running every morning when the finance team arrives, whether or not anyone has logged on to the server.

### The problem services solve

An ordinary program, such as Notepad, starts when a person double-clicks it and ends when they close it or sign out. That is fine for a desktop, but wrong for a server. Nobody wants the file-sharing feature to stop because the administrator signed out of the console, and nobody can click an icon on a server that is rebooting at 3 a.m. after an update.

A **service** is a program designed to run in the background without a signed-in user. It starts when Windows starts (or when something needs it), has no windows of its own, and keeps running until it is stopped or the machine shuts down. Print Spooler, DNS Server, Windows Update and the Server service that provides file sharing are all services, and so is LedgerSync.

### How Windows runs services

Windows needs one component in charge of all of them, and that component is the **Service Control Manager**, or SCM. It is part of the file `services.exe`, which starts early in boot. The SCM keeps a list of every installed service, starts the ones that are meant to start automatically, answers requests to start, stop or pause a service, and notes when a service stops unexpectedly. Every tool you use to manage services, from the graphical console to PowerShell, is really sending requests to the SCM.

The list of installed services is stored in the registry, one key per service, under `HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services`. You rarely edit it by hand, but it explains where the settings in this module live: the program path, the startup type, the account and the dependencies are all values in that key.

Services also run in a separate area from users. Since Windows Vista, services run in **session 0**, while signed-in users get sessions 1 and above. The reason is safety: a service often runs with far more rights than a user, so Windows stops it from drawing windows on a user's desktop, where a user could interact with it and abuse those rights. The practical result is that a service cannot pop up a message box for you. If LedgerSync has a problem it must write to a log file or to Event Viewer, because there is nobody to show a dialog to.

### One executable or many services

Each service is backed by a program file. Some services have their own executable, and LedgerSync is one of them: `C:\Program Files\LedgerSync\LedgerSync.exe`. Many of the services built into Windows are small, so Microsoft packages several of them to share one host process called `svchost.exe`. If you open Task Manager and see a dozen `svchost.exe` entries, that is why. Sharing a process saves memory, but it also means you cannot tell which service is misbehaving from the process name alone; you have to look at the services inside each host.

### Names: service name and display name

Every service has two names. The **service name** is a short identifier with no spaces, such as `Spooler`, `LanmanServer` or `LedgerSync`. The **display name** is the friendly label shown in the console, such as Print Spooler or Server. The two are often quite different, and commands normally expect the service name. If `Get-Service -Name "Print Spooler"` finds nothing, that is the reason; you have used the display name where the service name belongs. When you only know the friendly name, search for it with `-DisplayName` first, read the real service name from the result, and use that from then on, including in scripts, where the short name is also less likely to be changed by a vendor.

### Finding services

The quickest view is PowerShell:

```powershell
Get-Service
Get-Service -Name Spooler
Get-Service -DisplayName "*print*"
```

`Get-Service` with no arguments lists every service with its status (Running or Stopped), its service name and its display name. The second form returns just one service by service name, and the third searches display names with wildcards. To see the program a service runs, open `services.msc`, double-click the service and read **Path to executable** on the General tab.

For LedgerSync the first check is simple:

```powershell
Get-Service -Name LedgerSync
```

```text
Status   Name               DisplayName
------   ----               -----------
Stopped  LedgerSync         LedgerSync Data Service
```

It is stopped, and the finance team is waiting. The rest of the module is about working out why and fixing it properly.

### In practice
- A user says the shared folder is unreachable. Before looking at permissions, run `Get-Service -Name LanmanServer`. If the Server service is stopped, nothing is being shared at all, and starting it is the fix.
- You see a process using a lot of memory in Task Manager called `svchost.exe`. Right-click it and choose **Go to service(s)** to see which services share that host, then open `services.msc` to identify the one responsible.
- You are told LedgerSync is "installed but not working". Run `Get-Service -Name LedgerSync` first: it tells you in one line whether the service exists and what state it is in.

### Common mistakes
- Using the display name where a command wants the service name, then concluding the service does not exist.
- Expecting a service to show an error window. Services run in session 0 and report problems in logs and Event Viewer instead.
- Disabling services from internet "tuning" guides without finding out what depends on them. Later lessons show how to check first.

### Key ideas
- A service is a background program that runs without a signed-in user, managed by the Service Control Manager (`services.exe`).
- Services run in session 0, separate from users' desktops, so they cannot show windows.
- Each service has a short service name, used in commands, and a friendlier display name.
- Many built-in services share `svchost.exe` host processes; others, like LedgerSync, have their own executable.
- `Get-Service` and `services.msc` are the first tools for seeing what is installed and what is running.

### Key terms
- **Service**: a background program managed by Windows that runs without a signed-in user.
- **Service Control Manager (SCM)**: the Windows component, part of `services.exe`, that starts, stops and monitors services.
- **Session 0**: the isolated session in which services run, separate from user sessions.
- **Service name**: the short identifier used in commands, such as `Spooler`.
- **Display name**: the friendly label shown in tools, such as Print Spooler.
- **svchost.exe**: a host process that several built-in services share.

## Lesson 2: The Services console and sc.exe

Windows gives you three ways to manage services, and a competent administrator moves between them without thinking. The graphical **Services console** is best for looking around and for settings you rarely change. **PowerShell** is best for checking many servers and for scripts. **sc.exe**, a command-line tool that has been in Windows for decades, shows configuration details the other two make awkward. After this lesson you will know what each tool is for, be able to start, stop and inspect a service with all three, and avoid the one well-known trap with `sc` in PowerShell.

Our example continues. The finance lead has reported that LedgerSync is not working on HQ-APP01, and you have connected to the server. The first job is to look at the service without changing anything.

### The Services console

Press the Windows key and R, type `services.msc` and press Enter. The window lists every service with its name, description, status, startup type and the account it logs on as. Click a column heading to sort, which is how you quickly bring all the Stopped services together. Double-clicking a service opens its Properties, which has four tabs you will use constantly:

- **General** shows the service name, the path to the executable, the startup type, and Start, Stop, Pause and Resume buttons.
- **Log On** sets the account the service runs as.
- **Recovery** sets what Windows does if the service crashes.
- **Dependencies** lists what the service needs and what needs it.

Later lessons use each tab in turn. The console is quick and visual, but it manages one machine at a time and cannot be scripted, so you will not want to rely on it alone.

### PowerShell cmdlets

PowerShell has a small set of commands for services, called cmdlets, and the names say what they do. Each one takes the service name with `-Name`, and the same patterns work for any service on the machine:

```powershell
Get-Service -Name LedgerSync
Start-Service -Name LedgerSync
Stop-Service -Name LedgerSync
Restart-Service -Name LedgerSync
Set-Service -Name LedgerSync -StartupType Automatic
```

`Get-Service` reads the state. `Start-Service`, `Stop-Service` and `Restart-Service` change it for now. `Set-Service` changes the saved configuration, such as the startup type, which affects what happens at the next boot. The difference matters: starting a service fixes today, while changing its configuration fixes tomorrow. Restarting after changing a setting is also how you make some changes take effect. When a command needs administrator rights, such as starting or configuring a service, run PowerShell as administrator; otherwise you receive an access-denied error that looks like a service problem but is not one.

PowerShell objects carry more information than the default table shows. To see everything about a service, pipe it to `Format-List`:

```powershell
Get-Service -Name LedgerSync | Format-List *
```

On Windows PowerShell 5.1 you can also query another server directly with `Get-Service -Name Spooler -ComputerName HQ-FS01`. Newer PowerShell versions removed that parameter, and the portable way is PowerShell remoting, for example `Invoke-Command -ComputerName HQ-FS01 -ScriptBlock { Get-Service Spooler }`.

### sc.exe

The Service Control tool, `sc.exe`, talks to the SCM directly and prints raw configuration. Three subcommands cover most needs:

```text
sc.exe query LedgerSync     (current status)
sc.exe qc LedgerSync        (query configuration)
sc.exe config LedgerSync start= demand
```

`sc.exe qc` is the one worth remembering, because it shows everything about how a service is set up in one block: the start type, the binary path, the account (`SERVICE_START_NAME`) and the dependencies. For LedgerSync the output looks like this:

```text
SERVICE_NAME: LedgerSync
        TYPE               : 10  WIN32_OWN_PROCESS
        START_TYPE         : 3   DEMAND_START
        ERROR_CONTROL      : 1   NORMAL
        BINARY_PATH_NAME   : "C:\Program Files\LedgerSync\LedgerSync.exe"
        LOAD_ORDER_GROUP   :
        TAG                : 0
        DISPLAY_NAME       : LedgerSync Data Service
        DEPENDENCIES       : LedgerDb
        SERVICE_START_NAME : .\svc-old-ledger
```

Reading it: the start type is `DEMAND_START`, which means Manual, so nothing starts it at boot. The service depends on one called `LedgerDb`. It runs as a local account called `svc-old-ledger`. Three clues from one command, and each becomes a lesson of its own. In this output, `.\` means "an account on this computer".

There are two rules that catch beginners. First, in `sc.exe config`, there must be a **space after the equals sign**: `start= auto` works, `start=auto` is rejected. Second, in PowerShell you must type `sc.exe`, not `sc`. In PowerShell, `sc` is a built-in alias for the `Set-Content` cmdlet, so `sc query LedgerSync` tries to write to a file and fails with a confusing error. Typing the `.exe` bypasses the alias.

### Choosing a tool

None of the three tools is better than the others; each has a job. Use the console when you are exploring a server you do not know yet, because sorting and the Properties tabs show a lot at a glance. Use PowerShell when the same action has to happen on several servers or must be repeatable in a script. Use `sc.exe` when you want the complete configuration in one block, or need an option the other tools do not offer, such as the recovery settings you meet later. The table gives the usual choices. One more habit is worth building here: always read before you write. Run `Get-Service` or `sc.exe qc` first and note the original values, because if a change makes things worse you want to be able to put the service back exactly as you found it.

| Task | Best tool |
| --- | --- |
| Browse, sort, and change one setting once | Services console |
| Check or restart services on many servers, scripts | PowerShell |
| See the whole configuration, dependencies or account at once | `sc.exe qc` |
| Set recovery actions in a script | `sc.exe failure` |

### In practice
- The finance lead says LedgerSync is down. You run `Get-Service -Name LedgerSync`, see Stopped, and run `sc.exe qc LedgerSync` before changing anything. That tells you the start type, account and dependency in one place, which is much more useful than only starting it.
- Starting the service is the first thing to try, and it often reveals the next problem:

```powershell
Start-Service -Name LedgerSync
```

```text
Start-Service : Service 'LedgerSync Data Service (LedgerSync)' cannot be started due to the following error: Cannot start service LedgerSync on computer '.'.
```

The error message is thin on purpose. The detail is in the System log in Event Viewer, from the Service Control Manager source, which later lessons show how to read.
- You need a quick count of what is stopped on HQ-FS01 before a maintenance window: `Get-Service | Where-Object Status -eq Stopped`.

### Common mistakes
- Typing `sc config LedgerSync start=auto` with no space after `start=`. `sc.exe` refuses it.
- Typing `sc query` in PowerShell and getting a `Set-Content` error. Use `sc.exe`.
- Starting a service and treating the job as done. `Start-Service` does not change what happens at the next reboot.
- Using the display name with `-Name`. Use `-DisplayName` for display names.

### Key ideas
- The Services console is for browsing and one-off changes on one machine; PowerShell is for scripting and many machines; `sc.exe` shows the raw configuration.
- `Get-Service` reads state; `Start-Service`, `Stop-Service` and `Restart-Service` change the running state; `Set-Service` changes saved configuration.
- `sc.exe qc <name>` shows the start type, binary path, account and dependencies in one block.
- `sc.exe config` needs a space after each equals sign, and in PowerShell you type `sc.exe`, because `sc` is an alias for `Set-Content`.

### Key terms
- **services.msc**: the Services management console.
- **sc.exe**: the Service Control command-line tool for querying and configuring services.
- **Cmdlet**: a PowerShell command such as `Get-Service`.
- **Alias**: a short name for a command; `sc` is an alias for `Set-Content`.
- **Binary path**: the executable file a service runs.

## Lesson 3: Startup types

When a server boots, Windows has to decide which of its hundreds of services to start now, which to start later and which to leave alone. The setting that answers that question is the **startup type**. Get it right and every needed service is running when users arrive and unneeded services stay out of the way. Get it wrong and you have exactly the symptom in our LedgerSync ticket: a service that works when somebody starts it and is missing after every reboot. In this lesson you will learn the four startup types, what each is for, how services can start on a trigger, and how to find and fix a mismatch.

### The four startup types

Every service has one of four settings.

**Automatic** means the SCM starts the service during boot. Use it for anything that must be available as soon as the server is up: DNS, the Server service, and a business application like LedgerSync that users expect to find running. The cost of Automatic is small, since an idle service uses little memory, so when a service is truly needed there is no reason to choose anything else.

**Automatic (Delayed Start)** also starts the service on its own, but a couple of minutes after the main wave of boot-time services, once the system has settled. Starting hundreds of services at once slows the boot and can make dependent things time out, so delaying the less important ones gets the server usable faster. It also gives other things time to appear first: a service that needs the network to be fully ready is often more reliable when it waits a little. Use it for services that are needed but not essential for the machine to come up, such as an update service or a monitoring agent.

**Manual** means the service is not started at boot. It will start only if an administrator starts it, or another program or service asks the SCM to start it. A manual service is idle until needed, which is correct for rarely used features.

**Disabled** means the service cannot be started at all, by anyone or anything, until the setting is changed. Use it to remove a service you are sure the machine does not need.

### Trigger-start services

A Manual service sometimes still starts by itself. Many modern Windows services are **trigger-start** services: their configuration includes an event, such as a device being plugged in, the first request arriving on a network port, or a particular time, and the SCM starts the service when that event happens. The startup type still reads Manual, and you will see the service running some of the time and stopped at others. This is normal, and it is why a stopped Manual service is not automatically a fault.

### Reading and setting the startup type

To see the type for one service in PowerShell:

```powershell
Get-Service -Name LedgerSync | Select-Object Name, Status, StartType
```

```text
Name        Status StartType
----        ------ ---------
LedgerSync Stopped    Manual
```

There is the cause of the ticket. LedgerSync is Manual, so after each reboot it is simply never started. To change it:

```powershell
Set-Service -Name LedgerSync -StartupType Automatic
```

For the delayed variant, use `sc.exe`, which accepts the value `delayed-auto` in every version of Windows. (Newer PowerShell versions also accept `Set-Service -StartupType AutomaticDelayedStart`.)

```text
sc.exe config LedgerSync start= delayed-auto
```

The other values for `start=` are `auto`, `demand` (Manual) and `disabled`. In the console, the same choice is in the **Startup type** drop-down on the General tab.

Notice that changing the startup type does not start the service now. It only decides what happens at the next boot. So the full fix is two steps: set it to Automatic, then run `Start-Service` so today's users are not waiting for a reboot.

### Finding mismatches across a server

A quick way to find services that are meant to be running and are not:

```powershell
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' }
```

This lists Automatic services that are not running. A few of them are normal, because some services do their job at boot and then stop themselves. Others are a sign of a failure. Compare the list with a healthy server of the same role, and investigate the unusual entries in the System log. A service that is Automatic, stopped, and was running yesterday is the most interesting kind, because something stopped it or it crashed, and the System log will say which.

### Choosing the right setting

When you are unsure, ask what the service does for users and what happens if it is not there. If a user-facing application cannot work without it, make it Automatic. If the machine can come up and be useful without it, delayed start or Manual is enough. Disabled is for the cases where you are certain, and it is wise to record why. The table below sums up the decision. If you change a startup type on a production server, note the old value in the ticket as well, so that anyone who later asks why the service behaves differently can see what was done and why.

| Situation | Startup type |
| --- | --- |
| Users and other servers need it right after boot (LedgerSync, DNS) | Automatic |
| Needed, but the server does not need it to come up | Automatic (Delayed Start) |
| Used rarely, or started by another program or a trigger | Manual |
| The machine should never run it | Disabled |

### In practice
- After the monthly updates, finance says LedgerSync is missing again. Run the one-liner above on HQ-APP01 and LedgerSync appears in it. The startup type, not the service itself, is at fault.
- On a file server with no printers, `Set-Service -Name Spooler -StartupType Disabled` and `Stop-Service -Name Spooler` remove an unnecessary service. That is a common hardening step, because the Print Spooler has had serious security flaws in the past. Check with the team first, because disabling it also stops any printer-related features.
- To bring a stubborn boot back to life you may set a service from Automatic to Delayed Start so that it no longer competes with others during startup.

### Common mistakes
- Setting a service to Disabled when Manual would do, then wondering why a feature stopped working. Disabled blocks even requests from other services.
- Starting a stopped service but leaving it Manual, so it is stopped again after the next reboot.
- Treating every stopped Automatic service as an emergency, or every stopped Manual service as a fault. Look at what the service is for first.
- Writing `start=auto` with no space in `sc.exe`.

### Key ideas
- Startup type decides what happens at boot: Automatic starts it, Delayed Start starts it a little later, Manual leaves it for a request, Disabled blocks it.
- Trigger-start services are Manual services that Windows starts on an event, so seeing them stopped is normal.
- Changing the startup type does not start or stop the service now, and starting the service does not change its startup type; do both when you need both.
- `Get-Service | Select-Object Name, Status, StartType` and `sc.exe qc` show the setting.

### Key terms
- **Startup type**: the setting that decides whether and when a service starts.
- **Delayed start**: an automatic start a short time after the main boot services.
- **Trigger start**: a start caused by an event instead of by boot.
- **Disabled**: a state in which the service cannot be started.

## Lesson 4: Service accounts

Every service runs under an account, and that account decides what the service is allowed to touch: which files it can read, which registry keys it can change, and which other computers it can reach. Picking the account is therefore a security decision as well as a practical one. In this lesson you will learn the built-in accounts and what each is for, when a service needs a real user account, how to see and change the account of a service, and why a service that stops working after a password change is almost always a service account problem.

### Why the account matters

Imagine LedgerSync reads ledger files from `D:\Finance` and connects to a database. If it ran as an account with no access to `D:\Finance`, it would fail with "Access denied". If it ran as an all-powerful account, then a flaw in LedgerSync, or an attacker who takes it over, would have all-powerful access to the whole server. The goal is the middle ground: the account that has just enough permission for the work, called the **principle of least privilege**. Applying it to services is one of the cheapest security improvements available, because services run all the time and are a favourite target for attackers.

### The built-in accounts

Windows provides three accounts that exist on every machine and need no password management.

**LocalSystem** (shown as `LocalSystem` or `NT AUTHORITY\SYSTEM`) is the most powerful. It has full control of the local machine, and on a domain network it presents the computer's own account to other servers. Many Windows components run as LocalSystem. Do not choose it for ordinary applications, because a compromise of the service is a compromise of the machine.

**LocalService** (`NT AUTHORITY\LocalService`) has limited rights on the machine and, on the network, appears as an anonymous user. It suits services that need very little.

**NetworkService** (`NT AUTHORITY\NetworkService`) also has limited local rights, but on the network it uses the computer's account to authenticate. It suits a service that must reach another server, such as a share on a file server that permits the computer account.

Windows also supports a **virtual account** for a service, written `NT SERVICE\<servicename>`, for example `NT SERVICE\LedgerSync`. Windows creates it automatically, gives it its own identity so permissions can be granted to this one service and nothing else, and manages it without a password. Where a service supports it, this is a good least-privilege choice for software that stays on one machine.

### When you need a real account

Sometimes a service must reach resources that built-in accounts cannot be given in a sensible way: a database on another server, or a share that grants access to a named account. In that case you create a dedicated account for the service. This may be a local user on the server, or a domain account, named so people know its purpose, such as `svc-ledger`.

A dedicated account has three costs. It has a password to store and to change. When the password is changed in Active Directory or on the machine, the copy stored by the service is not updated automatically, so the service fails to start until it is. And it needs the right to run as a service: the account must hold the **Log on as a service** right, which Windows normally grants automatically when you set the account through the Services console. Where the domain supports it, a **group managed service account (gMSA)** removes the password problem, because Windows changes its password for you automatically. Module 51 covers gMSAs.

### Seeing and changing a service's account

To see it:

```powershell
Get-CimInstance Win32_Service -Filter "Name='LedgerSync'" | Select-Object Name, StartName, State
```

```text
Name        StartName          State
----        ---------          -----
LedgerSync  .\svc-old-ledger   Stopped
```

`StartName` is the account. This is the same value as `SERVICE_START_NAME` in `sc.exe qc`. In the console it is on the **Log On** tab.

In LedgerSync's case, `svc-old-ledger` is an account from the previous version of the application, and it has been disabled. That is why the service fails with a logon error. To change it, use the Log On tab, or `sc.exe`:

```text
sc.exe config LedgerSync obj= ".\svc-ledger" password= "ThePasswordHere"
```

Here, `obj=` is the account and `password=` its password, again with a space after each equals sign. Typing a real password on a command line leaves it in the shell history, so the Log On tab is the safer way for one-off changes. After the change, restart the service so it logs on with the new account.

Then give the account only what it needs, for instance Modify on `D:\Finance` through a group, using the NTFS permissions you meet in Module 13.

### Recognising an account failure

When a service cannot log on, Windows records a Service Control Manager event in the System log. The message is typically "The LedgerSync Data Service service failed to start due to the following error: The service did not start due to a logon failure." That wording points directly at the account: wrong or expired password, disabled or locked account, or a missing "Log on as a service" right. Work through those three in order. Check the account exists and is enabled, confirm the password stored for the service matches it by re-entering it on the Log On tab, and then check the user right in Local Security Policy under Local Policies, User Rights Assignment.

### In practice
- After a password policy forces everyone to change passwords, a service that runs as `svc-ledger` fails to start the next morning. Update the stored password on the Log On tab, then start the service. Better still, set the service account's password to never expire if policy allows, and document it, or move to a gMSA.
- A vendor says to run their application's service as Domain Admin "to make it work". Instead, find what it actually needs (for example Modify on one folder) and grant that. Using Domain Admin turns a bug in the application into a domain-wide risk.
- Audit services running as LocalSystem on a server: `Get-CimInstance Win32_Service | Where-Object StartName -eq 'LocalSystem' | Select-Object Name`. Many are legitimate Windows components, but a third-party application on the list deserves a question.

### Common mistakes
- Running third-party services as an administrator account to avoid working out permissions.
- Using a person's own account for a service, so the service breaks when that person leaves or changes their password.
- Changing a service account without restarting the service, so the old account stays in use until the next restart.
- Putting a password on the command line in a script that others can read.

### Key ideas
- A service's account decides what it can access, so choose the least privileged account that works.
- LocalSystem is all-powerful, LocalService and NetworkService have limited rights, and virtual accounts (`NT SERVICE\name`) give each service its own identity.
- A dedicated account is needed when a service must use a specific identity, and its password must be maintained or replaced with a gMSA.
- `sc.exe qc`, `Win32_Service` and the Log On tab show the account; a "logon failure" event points at it.

### Key terms
- **Service account**: the account a service runs as.
- **LocalSystem**: the built-in, all-powerful local account.
- **LocalService / NetworkService**: built-in accounts with limited rights, differing in how they appear on the network.
- **Virtual account**: an automatically managed per-service account of the form `NT SERVICE\name`.
- **Least privilege**: giving only the access needed to do the job.
- **gMSA**: a group managed service account whose password Windows manages automatically.

## Lesson 5: Dependencies

Some services cannot work without others. LedgerSync stores everything in a database, so if the database service is not running, LedgerSync has nothing to talk to. Windows lets you record that relationship so the SCM starts things in the right order and does not try to run a service whose foundation is missing. This lesson explains what a dependency is, how it affects starting and stopping, how to see the chain around a service and how to fix the common failure, "The dependency service or group failed to start". When you finish you should be able to read a service's dependencies and work out which service to fix first.

### What a dependency is

A **dependency** is a service that another service needs before it can run. Think of building a house: the foundation goes first, and the walls cannot go up until it is there. If service A depends on service B, then B is a **required service** of A, and A is a **dependent service** of B. The dependency is recorded in A's configuration, and you can see it in `sc.exe qc` under DEPENDENCIES.

For our example, LedgerSync depends on `LedgerDb`, the local database service. The chain is LedgerDb first, then LedgerSync.

{{visual:service-dependencies-recovery}}

Follow the diagram from the bottom service upward: when the bottom service starts, the one above it can start, and when the bottom one fails, everything that needs it is affected.

### What the SCM does with dependencies

When you start a service, the SCM first starts everything it depends on, in the right order, and only then starts the service. So starting LedgerSync also starts LedgerDb if that is stopped, as long as LedgerDb is allowed to start.

Stopping works in the other direction. If you stop LedgerDb, the SCM must also stop LedgerSync, because LedgerSync cannot run without it. In the console, Windows shows a confirmation listing the other services that will stop. With PowerShell, `Stop-Service` refuses unless you add `-Force`, which stops the dependents too.

The catch is what happens when a required service cannot start. If LedgerDb is **Disabled**, or it crashes at startup, LedgerSync cannot start either, and the error you get is:

```text
The dependency service or group failed to start.
```

This message is a pointer, not a diagnosis. The service that failed to start is not the one you tried to start. You have to look one level down.

A dependency can also point to a **group** of services instead of a single named service, in which case at least one member of the group must start. That is the reason the error message says "service or group". You will meet groups mostly in built-in Windows services, such as those that need a network driver group. Dependencies must also never form a circle: if A needs B and B needs A, neither can start first, and Windows refuses to accept the configuration.

### Seeing the chain

Before you change anything, find out how far the dependency reaches, because a chain can be several services long and a fault at the bottom looks like a fault at the top. You can read the chain in either direction. To view a service's requirements and dependents in PowerShell:

```powershell
Get-Service -Name LedgerSync -RequiredServices
Get-Service -Name LedgerDb -DependentServices
```

The first lists what LedgerSync needs; the second lists what needs LedgerDb. For the same information with `sc.exe`:

```text
sc.exe qc LedgerSync          (the DEPENDENCIES line shows what it needs)
sc.exe enumdepend LedgerDb    (lists services that depend on LedgerDb)
```

In the Services console, open the service and select the **Dependencies** tab, which shows both directions as a tree.

### Fixing a dependency failure

Work from the bottom of the chain, because nothing above it can succeed until it does, and check the state and the startup type of each service as you go; the most common cause is a required service that was disabled by someone tidying up, followed by a required service whose own account has a bad password. In LedgerSync's case:

1. Run `sc.exe qc LedgerSync` and note `DEPENDENCIES : LedgerDb`.
2. Check the required service: `Get-Service -Name LedgerDb | Select-Object Name, Status, StartType`. You find it Stopped and Disabled.
3. Set a sensible startup type and start it: `Set-Service -Name LedgerDb -StartupType Automatic`, then `Start-Service -Name LedgerDb`.
4. Start the service you originally wanted: `Start-Service -Name LedgerSync`.

If LedgerDb is enabled but still will not start, the problem is further down, and you repeat the same steps for its own dependencies and read its error in Event Viewer. Sometimes the chain loops back to something basic, such as the network stack or a disk that has not mounted, and the real fix is outside the services altogether.

### Setting a dependency you need

If an application starts before its database and fails, the dependency may be missing. You can add one with `sc.exe`:

```text
sc.exe config LedgerSync depend= LedgerDb
```

The `depend=` value replaces the whole list, and several services are separated with a forward slash, for example `depend= LedgerDb/Tcpip`. Check with `sc.exe qc` afterwards. Changing a built-in Windows service's dependencies is rarely wise; this is meant for your own or third-party applications. A dependency also has a cost: if you depend on a service that is slow or optional, you make your own service less reliable, so add only what is truly required.

### In practice
- A user cannot start LedgerSync and sees the dependency error. Resist the urge to keep starting LedgerSync. Check `-RequiredServices`, find LedgerDb disabled, fix it and start the chain.
- Before restarting a core service such as the Server service on a busy file server, run `Get-Service -Name LanmanServer -DependentServices`. Restarting it also restarts everything that depends on it, and the users of those services will notice.
- After boot, a service is stopped because it started before its database was ready. Adding the dependency makes the SCM wait for the database in future.

### Common mistakes
- Disabling a service without checking what depends on it. Everything above it in the chain fails.
- Fixing the wrong service. The "dependency failed" error is about another service, so look at the one below.
- Using `depend=` to add one dependency and accidentally removing existing ones, because it replaces the list.
- Restarting a core service on a busy server without warning anyone.

### Key ideas
- A dependency is a service another service needs; the required service is started first.
- Stopping a service also stops its dependents; starting one starts what it needs.
- "The dependency service or group failed to start" means the fault is in a required service, not in the one you started.
- `Get-Service -RequiredServices`, `-DependentServices`, `sc.exe qc` and `sc.exe enumdepend` show the chain.

### Key terms
- **Dependency**: a service that another service needs in order to run.
- **Required service**: a service that must be running first.
- **Dependent service**: a service that needs another service.
- **`depend=`**: the `sc.exe config` option that sets the dependency list.

## Lesson 6: Recovery options

Even a well-configured service can crash. A bug, a full disk or a lost network connection can end it at any hour. If the only way it comes back is for someone to notice and start it, then a single crash at 2 a.m. means the finance team arrives to a dead application. **Recovery options** let Windows respond for you: restart the service, run a script, or restart the machine. This lesson explains the actions, the timing settings, how to configure them in the console and from the command line, and how to find out why the service failed in the first place. Afterwards you will be able to make LedgerSync restart itself and verify it.

### What recovery does and does not do

Recovery applies when a service **fails**: the process exits unexpectedly, or reports an error that the SCM treats as a failure. It does not apply when an administrator stops the service on purpose, because stopping is not a failure. Why bother, when an administrator can simply start it again? Because failures do not wait for working hours, and the cost of an unnoticed outage is paid by the people using the application. Windows keeps count of failures, and you choose what to do on the first failure, the second failure and every one after that. Because the count is kept per service and separately from the startup type, recovery and startup work together: startup brings a service up at boot, and recovery brings it back while the machine is running.

The available actions are:

- **Take No Action**: leave the service stopped.
- **Restart the Service**: start it again after a delay you choose.
- **Run a Program**: start a program or script, for example one that sends an alert. This is the way to be told about a crash.
- **Restart the Computer**: reboot the whole machine, after a delay and an optional message.

### Setting escalating actions

A sensible plan escalates. Crashes are often one-offs that a restart cures, so the first and second failures restart the service. If it keeps failing, restarting forever only hides the problem, so the third action alerts a person. For LedgerSync the plan is:

| Failure | Action | Delay |
| --- | --- | --- |
| First | Restart the service | 1 minute |
| Second | Restart the service | 1 minute |
| Subsequent | Run a program that alerts the IT team | immediately |

Two further settings shape the count. **Reset fail count after** says how many days without a failure must pass before the count returns to zero. If it is set to one day, a service that crashes once a week always counts as a first failure. **Restart service after** is the delay before a restart, in minutes. A short delay gets the service back quickly, and a delay of a minute or so gives dependencies time to come up and avoids a tight crash loop, in which a broken service restarts, fails and restarts again many times a minute and fills the logs. For a service that opens a large database or needs a network share, choose a longer delay still, so the thing it needs has time to be ready.

### Configuring recovery

In the console, open the service, choose the **Recovery** tab, set the action for each failure, and set the reset period and restart delay. There is also a checkbox to enable actions for stops with errors, which matters for services that report an error exit code instead of crashing.

From the command line, `sc.exe failure` does the same and can be scripted:

```text
sc.exe failure LedgerSync reset= 86400 actions= restart/60000/restart/60000/restart/60000
```

Reading it: `reset= 86400` resets the count after 86,400 seconds, which is one day. `actions=` is a list of action and delay pairs separated by forward slashes. The delay is in **milliseconds**, so 60000 is one minute. Each pair belongs to the first, second and third failure in turn, and if the service fails more often than there are pairs, the last action repeats. The count itself starts again from zero after a restart of the machine as well as after the reset period. Remember the space after each equals sign. To see what is set, run `sc.exe qfailure LedgerSync`.

### Recovery is a safety net, not a fix

An automatic restart keeps users working, but the cause is still there. A service that restarts itself every night has a bug, a resource problem or a dependency problem. Find it. The System log in Event Viewer records every unexpected stop from the Service Control Manager source: event 7034 means the service terminated unexpectedly, and 7031 means it terminated unexpectedly and records the corrective action that was taken. Event 7000 and 7001 relate to a service failing to start or a dependency failing, and 7038 and 7041 relate to logon failures. Filter the System log by source "Service Control Manager" to read them in order.

### Checking your work

Configuration is not proof, and a service ticket is only closed when the original symptom has gone. To check LedgerSync after your changes in this module, confirm four things: `sc.exe qc LedgerSync` shows the Automatic start type, the correct account and the LedgerDb dependency; `sc.exe qfailure LedgerSync` shows the restart actions; the service is running; and, since the original ticket was about reboots, restart the server in a maintenance window and confirm LedgerSync comes up on its own. A fix that has not survived a reboot is not verified.

### In practice
- You set recovery on LedgerSync, then end its process in Task Manager to test it. A minute later the service is Running again, and the System log shows event 7031 explaining what happened. That is a quick, low-risk proof that the setting works.
- A service restarts three times a day. Recovery is hiding a memory leak. Use the event times to see the pattern, and report it to the vendor with evidence.
- For a critical service, add a Run a Program action on the third failure that sends an email, so the team learns about it even if nobody is watching the console.

### Common mistakes
- Setting Restart the Computer for a minor service on a production server, which reboots everything for one crash.
- Relying on automatic restarts and never asking why the service keeps stopping.
- Reading the delay as seconds in `sc.exe failure`. It is milliseconds.
- Assuming recovery will bring back a service that an administrator stopped on purpose. It will not.

### Key ideas
- Recovery options tell Windows what to do when a service fails: take no action, restart the service, run a program, or restart the computer.
- Choose actions separately for the first, second and subsequent failures, and escalate from restart to alert.
- The fail count resets after the number of days you choose; the restart delay is how long to wait before restarting.
- `sc.exe failure` sets recovery from a script, with delays in milliseconds, and `sc.exe qfailure` shows it.
- Recovery keeps the service available; Event Viewer shows why it failed, and a reboot test proves the whole fix.

### Key terms
- **Recovery option**: the action Windows takes after a service fails.
- **Fail count**: the number of failures counted within the reset period.
- **Reset fail count after**: the time without failures after which the count restarts at zero.
- **Run a Program**: the recovery action that starts a program or script.
- **Event 7034 / 7031**: Service Control Manager events for an unexpected service termination.
