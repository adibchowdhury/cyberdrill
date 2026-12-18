# Module 10: Windows Services

## Lesson 1: What services are

A **service** is a program that runs in the background without a user signed in: printing, Windows Update, DNS, file sharing and most server roles are services. Managing services is a core daily admin task.

### Key ideas
- Services start with Windows (or on demand) and keep running regardless of who is signed in.
- They are managed by the **Service Control Manager** (services.exe).
- Services run in **session 0**, isolated from users' desktops, so they cannot show windows to users.
- Each service has a short **service name** (for example `Spooler`) and a friendlier **display name** (Print Spooler). Commands usually use the service name.
- Many services run inside shared **svchost.exe** processes; others have their own executable.

### In practice
- List services: `Get-Service`, or open `services.msc`.
- Find a service by display name: `Get-Service -DisplayName '*print*'`.
- Find which executable a service runs: Services console > Properties > "Path to executable".

### Common mistakes
- Using the display name in commands that expect the service name.
- Disabling services from "tuning" guides without knowing what depends on them.

### Key terms
- **Service**: a background program managed by Windows.
- **Service Control Manager**: the component that runs services.
- **Service name / display name**: short identifier / friendly label.

## Lesson 2: The Services console and sc.exe

You manage services through the **Services console** (`services.msc`), PowerShell, or the older command-line tool **sc.exe**. Each has its place: the console for browsing, PowerShell for scripting, and sc.exe for details the others hide.

### Key ideas
- **services.msc**: start, stop, restart, pause, and change startup type, account, recovery and dependencies per service.
- **PowerShell**: `Get-Service`, `Start-Service`, `Stop-Service`, `Restart-Service`, `Set-Service`.
- **sc.exe**: `sc query Spooler` (status), `sc qc Spooler` (configuration), `sc config Spooler start= auto`. The space after `start=` is required.
- In PowerShell, type `sc.exe` rather than `sc`, because `sc` is an alias for Set-Content.

### In practice
- Restart a service: `Restart-Service -Name Spooler`.
- Check a service on another server: `Get-Service -Name Spooler -ComputerName HQ-FS01` (Windows PowerShell 5.1), or through PowerShell remoting.
- Full configuration, including the binary path and account: `sc.exe qc Spooler`.

### Common mistakes
- Typing `sc config Spooler start=auto` without the space. sc.exe rejects it.
- Running `sc query` in PowerShell and getting an unexpected Set-Content error.

### Key terms
- **services.msc**: the Services console.
- **sc.exe**: the Service Control command-line tool.

## Lesson 3: Startup types

A service's **startup type** decides whether and when it starts. Setting it correctly keeps needed services running after a reboot and stops unneeded ones from wasting resources or adding risk.

### Key ideas
- **Automatic**: starts at boot.
- **Automatic (Delayed Start)**: starts shortly after boot, once the system is up, to speed up startup.
- **Manual**: starts only when something requests it, or when an admin starts it. Some manual services use **triggers** (for example, start when a device is connected).
- **Disabled**: cannot start at all, even if requested.
- A service set to Automatic that is not running after a reboot usually indicates a failure worth investigating.

### In practice
- Set the startup type: `Set-Service -Name Spooler -StartupType Automatic`, or in the service's Properties.
- Find automatic services that are not running: `Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' }`. A few, such as some update services, are normally stopped, so compare against a known good baseline.
- On a file server without printers, disabling Print Spooler is a common hardening step.

### Common mistakes
- Setting a service to Disabled when Manual would do, then wondering why a feature no longer works.
- Starting a stopped service without changing its startup type, so it is stopped again after the next reboot.

### Key terms
- **Startup type**: when a service starts.
- **Delayed start**: automatic start after boot completes.
- **Trigger start**: start in response to an event.

## Lesson 4: Service accounts

Every service runs as an account, and that account decides what the service can access. Choosing the least privileged account that still works is a key security practice.

### Key ideas
- **LocalSystem**: the most powerful local account, with full control of the machine. On a domain, it accesses the network as the computer account.
- **LocalService**: limited local rights; anonymous on the network.
- **NetworkService**: limited local rights; accesses the network as the computer account.
- **Domain or local user accounts**: used when a service needs specific access, such as a database. Their passwords must be managed.
- **Managed service accounts (gMSAs)**: domain accounts whose passwords Windows rotates automatically (covered in Module 51).
- Many services also run with a **virtual service account** (NT SERVICE\name) for per-service permissions.

### In practice
- See a service's account: Services console > Properties > Log On tab, or `Get-CimInstance Win32_Service -Filter "Name='Spooler'" | Select-Object Name, StartName`.
- When a service fails to start after a password change, check whether the service account's stored password was updated.

### Common mistakes
- Running a third-party service as a Domain Admin account "to make it work".
- Using a personal user account for a service, so it breaks when that person leaves.

### Key terms
- **LocalSystem / LocalService / NetworkService**: built-in service accounts.
- **Least privilege**: the minimum access needed to work.
- **gMSA**: group managed service account.

## Lesson 5: Dependencies

Some services cannot run without others. These **dependencies** decide start order, and they explain why stopping one service can stop several, or why a service fails because another one is not running.

### Key ideas
- A service lists the services it **depends on**. Windows starts those first.
- Other services may **depend on it**; stopping it stops them too (Windows asks before doing so).
- If a dependency is disabled or fails, the dependent service fails with "The dependency service or group failed to start".
- Dependencies are visible in the service's Properties > Dependencies tab.

{{visual:service-dependencies-recovery}}

### In practice
- PowerShell: `Get-Service -Name LanmanServer -DependentServices` and `Get-Service -Name LanmanServer -RequiredServices`.
- sc.exe: `sc.exe qc <name>` shows DEPENDENCIES; `sc.exe enumdepend <name>` lists services that depend on it.
- When a service will not start, check that its required services are running and not disabled.

### Common mistakes
- Disabling a service without checking what depends on it.
- Restarting a core service on a busy server without warning that its dependents restart too.

### Key terms
- **Dependency**: a service another service needs.
- **Dependent service**: a service that needs this one.

## Lesson 6: Recovery options

Services sometimes crash. **Recovery options** tell Windows what to do when that happens, so important services come back on their own instead of waiting for someone to notice.

### Key ideas
- Each service has actions for the **first**, **second** and **subsequent** failures: Take No Action, Restart the Service, Run a Program, or Restart the Computer.
- **Reset fail count after** sets how many days before the failure count starts again.
- **Restart service after** sets the delay before restarting.
- Recovery handles crashes. A service stopped deliberately by an admin is not a failure.
- Every crash still matters: recovery keeps the service available, but the cause must be found in Event Viewer (System log, Service Control Manager events).

### In practice
- Set recovery in the service's Properties > Recovery tab.
- Command line: `sc.exe failure <name> reset= 86400 actions= restart/60000/restart/60000/none/0` restarts after 60 seconds on the first two failures.
- Look for Service Control Manager events 7031 and 7034 (unexpected termination) in the System log.

### Common mistakes
- Setting "Restart the Computer" for a minor service on a production server.
- Relying on automatic restarts and never investigating why the service keeps crashing.

### Key terms
- **Recovery action**: what Windows does after a service failure.
- **Fail count**: number of failures within the reset period.
