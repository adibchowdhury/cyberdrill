# Module 16: systemd in Depth

Module 15 taught you to start, stop and enable services. This module goes underneath: the other kinds of unit systemd manages, how ordering differs from requirement, how to change a vendor unit safely, how to lock a service down, and how to find out why a boot is slow. These are the skills you use when a service flaps, starts too early or runs with far more power than it needs. One example runs through every lesson: a server called `app01` that runs a small internal program, `payroll-api`, for the finance team.

## Lesson 1: Unit types and socket activation

So far you have treated systemd as a tool that starts programs. In fact a service is only one of several kinds of thing it manages, and some of the others solve real problems on `app01`: starting a program only when someone needs it, running a job every night, or reacting when a file appears. By the end of this lesson you will be able to name the unit types, explain how socket activation works and why it exists, and write a simple timer as a replacement for a cron job.

### Every unit has a type

systemd calls everything it manages a **unit**, and the type is the file extension. You already know `.service`, a program that systemd starts and watches. The others you will meet most are these:

| Type | What it manages |
| --- | --- |
| `.socket` | A listening network or local socket |
| `.timer` | Activation of another unit on a schedule |
| `.path` | Activation when a file or directory changes |
| `.mount` and `.automount` | A filesystem mount point |
| `.target` | A named group of units, such as `multi-user.target` |
| `.slice` | A group of units that share resource limits |

Most of the units on a server are not running at any moment. `systemctl list-units` shows by default only units that are active, have a job waiting or have failed (add `--all` to include the rest), while `systemctl list-unit-files` shows every unit file on disk with its enablement state. Remember the difference when something you expect is missing from the first list.

### Socket activation: starting a service on first use

A network program normally starts, opens a port and waits for clients. That wastes memory if nobody connects for days, and it means clients are refused while the program is still starting. A **socket unit** changes the arrangement. systemd itself opens the listening socket, for example port 8080, and waits. When the first connection arrives, systemd starts the matching service and hands the already-open socket to it. This is called **socket activation**.

By default, `demo.socket` activates `demo.service`, the unit with the same name. While the service is still starting, the kernel holds incoming connections in a queue on the socket, so clients wait a moment instead of being turned away. Two more benefits follow. systemd can restart the service without closing the socket, so connections are not lost during a restart. And a rarely used service can stay stopped until someone needs it. Real systems use this: the print system uses `cups.socket`, and some Ubuntu releases start the SSH server through a socket unit. On a busy server the main benefit is usually startup speed: at boot, systemd opens every socket at once and lets the services start in any order, since clients that arrive early simply wait in the queue until their service is ready.

One limit matters. The program must be written to accept the socket that systemd passes in, instead of opening its own. Many do, but not all, so you cannot turn any daemon into a socket-activated one by adding a socket file.

### Timers: the systemd alternative to cron

A **timer unit** activates another unit on a schedule. `cleanup.timer` starts `cleanup.service`. The directive `OnCalendar=` takes a calendar time, such as `*-*-* 02:30:00` for 02:30 every day. `OnBootSec=` and `OnUnitActiveSec=` instead work relative to boot or to the last run. Adding `Persistent=true` means that if the machine was switched off at 02:30, the job runs once when it next starts. Cron does not do this on its own. Because the work is a normal service, its output goes to the journal, and you can see when it last ran with `systemctl list-timers`. The next module on scheduling covers cron and timers side by side. The practical difference you will notice first is that a timer is two files, a `.timer` and a `.service`, where cron is one line, but in return you get the journal, `systemctl start cleanup.service` to run the job by hand with exactly the environment the schedule uses, and dependencies such as waiting for a mount.

### Path units

A **path unit** watches a file or directory and starts a service when something happens, such as a file appearing in a spool folder. If finance drops a payroll export into `/var/spool/payroll`, a path unit can start the importer immediately, with no polling loop. The directives are `PathExists=` (the path exists), `PathChanged=` (it was written and closed) and `DirectoryNotEmpty=` (a folder holds at least one file). As with sockets and timers, `payroll-import.path` starts the service of the same name, and you enable the path unit, not the service.

The reason to use a path unit over a loop that checks the folder every few seconds is cost and clarity. The loop burns a little CPU forever and needs its own supervision, while the path unit costs nothing until something happens and appears in `systemctl list-units` like anything else.

### In practice

List sockets and timers on `app01`, including inactive ones:

```bash
systemctl list-sockets
systemctl list-timers --all
```

The second command shows each timer, when it next fires, when it last fired and which unit it activates.

A socket and service pair. The socket listens on port 8080 and the service starts on the first connection:

```ini
# /etc/systemd/system/demo.socket
[Socket]
ListenStream=8080

[Install]
WantedBy=sockets.target
```

```ini
# /etc/systemd/system/demo.service
[Service]
ExecStart=/usr/local/bin/demo-server
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now demo.socket
systemctl status demo.socket demo.service
```

You enable and start the socket, not the service. Straight after, the socket is active and the service is inactive. After the first connection, the service shows as active.

A timer for a nightly cleanup:

```ini
# /etc/systemd/system/cleanup.timer
[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true

[Install]
WantedBy=timers.target
```

### Common mistakes

- Enabling `foo.service` when the setup relies on `foo.socket`, or stopping the service and wondering why it returns. The socket starts it again on the next connection. Stop the socket as well.
- Writing a timer without a matching service. `cleanup.timer` needs `cleanup.service`, or a `Unit=` line pointing at another unit.
- Forgetting `daemon-reload` after adding unit files.
- Assuming every program supports socket activation. It has to take the already-open socket from systemd.

### Key ideas

- The unit type is the file extension: service, socket, timer, path, mount, target and slice are the common ones.
- A socket unit lets systemd listen first and start the service on the first connection, while the kernel queues clients.
- A timer activates a service on a calendar time or an interval, and `Persistent=true` catches up on missed runs.
- A path unit starts a service when a file or directory changes.
- `list-units` shows loaded units and `list-unit-files` shows everything on disk.

### Key terms

- **Unit type**: what kind of thing a unit manages, shown by its extension.
- **Socket activation**: systemd listens on the socket and starts the service on first use.
- **Timer unit**: a unit that activates another unit on a schedule or after an event.
- **Path unit**: a unit that activates another unit when a file or directory changes.
- **Slice**: a group of units sharing resource limits.

## Lesson 2: Ordering versus requirement and debugging cycles

After a reboot, `payroll-api` on `app01` fails to start because its database is not up yet, and a restart a minute later works. The cause is a misunderstanding of how systemd decides what starts and in what order. It asks two separate questions: does this unit need another one, and must it come after it? Mixing them up is behind most boot-time failures that fix themselves on a retry. This lesson explains the two, shows the directives that control each, and teaches you to find and fix a loop.

{{visual:systemd-ordering}}

### Requirement: what has to be started

**Requirement** decides what else gets pulled in when a unit starts. `Wants=` is the soft form: when you start `payroll-api`, systemd also starts the units it wants, but if one of them fails, `payroll-api` still starts. `Requires=` is the hard form: if the required unit is stopped or restarted later, `payroll-api` is stopped or restarted with it, and if the required unit fails to start while `payroll-api` is also ordered after it with `After=` (the next section), `payroll-api` is not started at all. Use `Requires=` for a database the program cannot work without. Use `Wants=` for something helpful but optional, such as a metrics agent, so that its failure does not take your service down. Dependencies are also followed when you stop things: `systemctl stop postgresql.service` stops every unit that requires it, which is why checking the reverse dependencies first is a habit worth having.

Two stronger forms exist. `BindsTo=` also stops your unit when the other one disappears for any reason, including crashing. `PartOf=` passes stop and restart actions from another unit down to this one. `Conflicts=` makes two units mutually exclusive: starting one stops the other.

### Ordering: in what sequence

**Ordering** is a separate question. `After=db.service` means that when both units are being started, `payroll-api` waits until the database has finished starting. `Before=` is the reverse. Two facts catch people out.

First, requirement does not imply order. If you write only `Requires=db.service`, systemd starts both at the same time, and `payroll-api` may try to connect before the database listens. That is exactly the failure on `app01`. To start the database first, you need both lines: `Requires=db.service` and `After=db.service`.

Second, `After=` does not start anything. If you write `After=db.service` but nothing pulls the database in, the ordering has no effect. It only matters when both units are part of the same start.

### Waiting for the network properly

Many services need a working network address, and the usual mistake is to order them after `network.target`. That target only says that the network software has been started, not that an address has been assigned. The unit to use is `network-online.target`, which is reached when the system considers the network usable. Add both `Wants=network-online.target` and `After=network-online.target`, because a target is only active if something pulls it in. Be aware that `network-online.target` is only meaningful when the wait-online service of your network manager is enabled, which it is by default on typical installations.

### Ordering cycles

Ordering rules must form a chain with no loops. If unit A must come after B and B after A, nothing can start first. This is an **ordering cycle**. systemd cannot satisfy it, so it breaks the loop by dropping one of the start jobs and logs a message containing "Found ordering cycle". The symptom is a unit that mysteriously did not start. Draw the dependencies on paper, and remove the line that is not really needed. Cycles usually come from a well-meant `Before=` line added to a unit you do not own, so look at the units named in the log message and run `systemctl cat` on each to see every ordering line that applies.

When you are unsure whether two units really need each other, ask which direction the failure should travel. If the database dies, should the API stop? Then `Requires=` or `BindsTo=` fits. If the API dies, should the database stop? Almost never, so that direction gets no dependency at all.

### Why the failure fixed itself on retry

Back to `app01`. At boot, systemd starts as many units as it can in parallel, because that is what makes boots fast. With only `Requires=` in place, the API and the database both begin at the same moment. The database takes about ten seconds to open its port, and the API gives up after two attempts to connect, so it fails. A minute later you restart it by hand, the database is long since ready, and it works. Nothing was broken; the units simply raced, and the API lost. Adding `After=postgresql.service` removes the race, because systemd now holds the API back until the database unit reports that it has started.

Note what "started" means here. For a simple service, systemd considers a unit started as soon as the process has been launched, which may be before the database is ready for clients. Units whose type is `notify`, which tell systemd when they are truly ready, solve this properly. Whether a given database's unit does this depends on how the package defines it. If your own program must wait for something that systemd cannot see, build a short retry into the program itself instead of relying on ordering alone.

### In practice

See what a unit depends on, and what depends on it:

```bash
systemctl list-dependencies payroll-api.service
systemctl list-dependencies --reverse payroll-api.service
```

The second command is the one to run before you stop or disable something, because it shows what would be affected.

The corrected unit section for `payroll-api`, which needs the network and the database:

```ini
[Unit]
Description=Payroll API
Wants=network-online.target
After=network-online.target
Requires=postgresql.service
After=postgresql.service
```

Check how a boot ordered a unit, and look for loops in the journal:

```bash
systemd-analyze critical-chain payroll-api.service
journalctl -b | grep -i "ordering cycle"
```

Check a unit file for mistakes before you restart anything:

```bash
systemd-analyze verify /etc/systemd/system/payroll-api.service
```

### Common mistakes

- Using `Requires=` and assuming it orders units. Add `After=` as well.
- Using `After=network.target` for a service that needs a working address. Use `network-online.target`, with `Wants=` too.
- Using `Requires=` for something optional. A failed optional dependency then takes your service down. Use `Wants=`.
- Creating a cycle by ordering two units after each other.

### Key ideas

- Requirement (`Wants=`, `Requires=`) says what gets started together; ordering (`After=`, `Before=`) says in what sequence.
- `Wants=` is soft and `Requires=` is hard. `BindsTo=`, `PartOf=` and `Conflicts=` tie units together more tightly or apart.
- `Requires=` alone starts both units at once; add `After=` for sequence. `After=` alone starts nothing.
- For a working network, use `Wants=` and `After=` with `network-online.target`.
- An ordering cycle cannot be satisfied, and systemd drops a job to break it.

### Key terms

- **Requires= and Wants=**: pull another unit in; hard and soft forms.
- **After= and Before=**: set the start order only.
- **BindsTo= and PartOf=**: tie a unit's lifetime to another unit.
- **network-online.target**: reached when the system considers the network usable.
- **Ordering cycle**: a loop in ordering rules that systemd has to break.

## Lesson 3: Drop-ins, systemctl cat and vendor units

The vendor's unit file for `nginx` on `app01` restarts nothing when it crashes, and you want it to restart after five seconds. The quick fix is to open the file under `/usr/lib/systemd/system/` and add a line. The next package update replaces that file and your change silently disappears, usually discovered at 3 a.m. This lesson shows the right way: leave the vendor file alone and layer your changes on top with drop-ins, and see exactly what systemd will use.

### Vendor units and local changes

A **vendor unit** is a file a package installs, normally under `/usr/lib/systemd/system/`, or `/lib/systemd/system/` on layouts where that is the real directory. It belongs to the package. Updates overwrite it, and anyone comparing the server with a fresh install will not see your edit. Local configuration belongs under `/etc/systemd/system/`, which is yours.

The same problem exists in a smaller form on a team. If three administrators each tweak a unit in a different way, and no file shows what was changed and why, the next person cannot tell a deliberate setting from an accident. Keeping every local change in a clearly named drop-in solves both problems: the vendor file stays pristine, and the changes sit in a small file you can read, copy to another server or put in version control.

When two copies of a unit exist, systemd reads them in a fixed order of precedence: `/etc/systemd/system/` wins over `/run/systemd/system/`, which wins over `/usr/lib/systemd/system/`. So a full copy of a unit placed in `/etc` replaces the vendor one completely. That works but has a cost, because you now own the whole file and miss any improvements in later updates.

### Drop-ins: change only what you need

A **drop-in** is a smaller and better answer. It is a `.conf` file in a directory named after the unit with `.d` added, for example `/etc/systemd/system/nginx.service.d/override.conf`. systemd reads the vendor file first and then each drop-in in alphabetical order, so later settings win. The drop-in contains only the lines you change. Everything else still comes from the vendor, updates keep working, and a reader sees at once what is special about this server.

You rarely create the file by hand. `sudo systemctl edit nginx` creates the directory and `override.conf` and opens your editor. When you save, it reloads systemd for you. If you edit a drop-in with a text editor instead, you must run `sudo systemctl daemon-reload` yourself. `systemctl edit --full nginx` instead copies the whole unit into `/etc/systemd/system/` so you can change it as a replacement.

### Replacing a setting that is a list

Some settings can appear several times, and `ExecStart=` is the one you meet most. A drop-in adds to the list instead of replacing it. A service may only have one `ExecStart=` (unless its type is `oneshot`), so to change the command you first clear the old one with an empty assignment, then set the new value:

```ini
[Service]
ExecStart=
ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf
```

Forgetting the empty line produces an error saying the unit has more than one `ExecStart=` setting. Other list-type settings, such as `Environment=` and `After=`, behave differently: they simply accumulate, so a drop-in that adds `Environment=APP_ENV=production` keeps the vendor's own variables. Only when you want to remove what the vendor set do you need the empty assignment first. The unit manual page says, for each setting, whether repeating it adds or replaces.

### Seeing what systemd really uses

With a vendor file and several drop-ins, no single file tells the whole story. `systemctl cat payroll-api.service` prints the vendor file followed by every drop-in, with a comment line before each showing its path. This is the first command to run when a service does not behave as its unit file suggests. `systemctl show -p Restart,ExecStart payroll-api.service` goes a step further and prints the final values systemd settled on, including defaults you never wrote. To undo local changes, `sudo systemctl revert payroll-api.service` deletes the overrides and returns to the vendor unit. To find which units on the machine have been modified, `systemd-delta` lists overridden and extended files.

A last point is when changes take effect. Saving a drop-in does not alter a running process; systemd must reload its configuration, and the service must be restarted to pick up the new values. After `systemctl edit` the reload is done, but the restart is not, so `systemctl status` may still show the old behaviour until you run `sudo systemctl restart payroll-api.service`. When a change seems to have no effect, check both steps before suspecting the setting.

### In practice

Show the complete picture of a unit including overrides:

```bash
systemctl cat payroll-api.service
systemctl status payroll-api.service
```

The `status` output has a `Drop-In:` line listing the override files systemd loaded.

Add a restart policy and an environment variable with a drop-in:

```bash
sudo systemctl edit payroll-api.service
```

```ini
[Service]
Restart=on-failure
RestartSec=5
Environment=APP_ENV=production
```

`Restart=on-failure` restarts the program when it exits with an error or is killed by a signal, and `RestartSec=5` waits five seconds first.

Check the effective values, then undo the change:

```bash
systemctl show -p ExecStart,Restart payroll-api.service
sudo systemctl revert payroll-api.service
```

Find units on the server that have overrides:

```bash
systemd-delta --type=extended,overridden
```

### Common mistakes

- Editing the file under `/usr/lib/systemd/system/` and losing the change at the next package update.
- Putting a drop-in in the wrong directory. The directory name must match the unit name exactly, plus `.d`.
- Forgetting the empty `ExecStart=` line and seeing "more than one ExecStart= setting" errors.
- Editing a drop-in with a text editor and forgetting `daemon-reload`. `systemctl edit` does this for you.
- Debugging from the vendor file alone. Run `systemctl cat` so you also see what overrides it.

### Key ideas

- Package-owned vendor units live under `/usr/lib/systemd/system/`; your changes belong under `/etc/systemd/system/`.
- A drop-in in `<unit>.d/` changes only the lines it contains, and later files win.
- `systemctl edit` creates and reloads for you; hand edits need `daemon-reload`.
- List-type settings such as `ExecStart=` must be cleared with an empty line before being replaced.
- `systemctl cat` shows the files; `systemctl show` shows the final values; `systemctl revert` removes your changes.

### Key terms

- **Vendor unit**: the unit file shipped by the package.
- **Drop-in**: a `.conf` file in `<unit>.d/` that adds to or overrides a unit.
- **systemctl edit**: creates a drop-in and reloads systemd.
- **systemctl cat**: prints a unit and all its drop-ins.
- **systemctl revert**: removes local overrides.

## Lesson 4: Sandboxing a service with systemd

`payroll-api` handles salary data and listens on the network. If someone finds a bug in it and takes control of the process, what can they do? By default, quite a lot: the process can read most of the filesystem, write to many places its owner can reach, and use almost any system call. Most services need only a small part of that. systemd lets you remove the rest with a few lines in the unit file, without containers or extra software. This lesson covers the options that give the most protection for the least risk, and how to introduce them without breaking the service.

### The idea: give a service only what it needs

A service started by systemd runs as the user named in `User=`, but unless you say otherwise it can see the whole filesystem and talk to the kernel freely. Sandbox settings reduce that. They do not make a flawed program correct. They limit the damage if it is compromised, in the same way that a locked door limits what a visitor can reach, so they supplement patching and good configuration and never replace them. The sensible way to think about each option is to ask what an attacker who controls the process would want to do, and then remove it: read other people's files, change system programs, install a persistent backdoor, or reach other services.

For `payroll-api`, whose job is to answer HTTP requests and read and write its own data directory, nearly everything else is unnecessary.

### Run as nobody important

Start with identity. `User=payroll` and `Group=payroll` run the service as an unprivileged account, never root unless it truly needs it. `DynamicUser=yes` goes further: systemd creates a temporary account for the lifetime of the service and removes it afterwards, so there is no long-lived user whose files and permissions you have to manage. It suits services that keep their data in a systemd-managed state directory. Running as an unprivileged user matters because file permissions then do the first part of the sandboxing for you: the service cannot read files that its account has no right to, however it was compromised. `NoNewPrivileges=yes` stops the service and its children from gaining more privilege afterwards, for example by running a setuid program.

### Limit what it can see and change

The filesystem options do most of the work. `ProtectSystem=full` makes `/usr`, `/boot` and `/etc` read-only for the service, and `ProtectSystem=strict` makes almost the whole filesystem read-only. With `strict`, you list the places it may write with `ReadWritePaths=`, such as `/var/lib/payroll`. A service can also be given its own state directory with `StateDirectory=payroll`, which systemd creates under `/var/lib` and makes writable.

`ProtectHome=yes` makes `/home`, `/root` and `/run/user` inaccessible, so a compromised program cannot read people's files. `PrivateTmp=yes` gives the service a private `/tmp`, hiding other programs' temporary files from it. `PrivateDevices=yes` hides most device files.

### Limit its powers and its appetite

Linux splits the power of root into **capabilities**, such as binding to a port below 1024. `CapabilityBoundingSet=` lists the ones the service may ever have, and an empty value drops them all. A web server that only needs a low port keeps `CAP_NET_BIND_SERVICE` and nothing else. `RestrictAddressFamilies=` limits which kinds of socket it may open, and `SystemCallFilter=` limits which system calls it may make. A system call is a request a program makes to the kernel, such as opening a file or starting another program. Filtering them is the most powerful option and the easiest to get wrong, since a program may need a call you did not expect. Start from the groups systemd provides, such as `@system-service`, and do not write a list from scratch.

Resource limits belong here as well. `MemoryMax=`, `CPUQuota=` and `TasksMax=` use control groups to stop a runaway service from taking the whole machine, which connects to the process work in module 14.

### Introducing it safely

Do not switch everything on at once. Add a few options, restart, read the log, and repeat. A service that fails straight after a change has usually tried to write somewhere you made read-only, and the journal shows a "read-only file system" or "permission denied" message. `systemd-analyze security payroll-api.service` rates every relevant setting and prints an overall exposure figure. Treat it as a guide to what you have not yet restricted, not as a pass or fail, because a good score proves nothing about the program's own bugs. The report also tells you the likely effect of each missing option, which makes it a useful to-do list: pick the lines with the highest exposure that you know the service does not need, add them, restart and test.

### In practice

Check the starting point:

```bash
systemd-analyze security payroll-api.service
```

A hardening drop-in for `payroll-api`, which only writes to its own directory:

```ini
[Service]
User=payroll
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ReadWritePaths=/var/lib/payroll
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
MemoryMax=512M
```

Apply it, then read the recent log lines to catch a failure immediately:

```bash
sudo systemctl daemon-reload
sudo systemctl restart payroll-api.service
journalctl -u payroll-api.service -n 20 --no-pager
```

Try an option on a command without writing a unit file:

```bash
sudo systemd-run --pty -p ProtectSystem=strict -p PrivateTmp=yes /bin/bash
```

Inside that shell, try to create a file under `/etc` and it will fail, which is what the option does.

### Common mistakes

- Turning on every option at once, then not knowing which one broke the service. Add a few and test after each.
- Setting `ProtectSystem=strict` and forgetting `ReadWritePaths=` for the log, cache or data directory.
- Treating a good `systemd-analyze security` score as proof that the service is safe.
- Running a service as root because it needs a low port. Use a capability or socket activation instead.
- Setting `MemoryMax=` too low and having the kernel kill the service. Look at real usage first.

### Key ideas

- Sandbox options limit the damage if a service is compromised; they do not replace patching.
- Run as an unprivileged user, and add `NoNewPrivileges=yes`.
- `ProtectSystem=`, `ProtectHome=`, `PrivateTmp=` and `PrivateDevices=` limit what the service can see or change; `ReadWritePaths=` opens only what it needs.
- `CapabilityBoundingSet=`, `RestrictAddressFamilies=` and `SystemCallFilter=` limit its powers.
- `MemoryMax=`, `CPUQuota=` and `TasksMax=` cap its resources.
- Add options gradually and read the journal after each change.

### Key terms

- **Sandboxing**: restricting what a process can see and do.
- **ProtectSystem= and ProtectHome=**: make parts of the filesystem read-only or invisible.
- **PrivateTmp=**: give a service its own `/tmp`.
- **Capability**: one slice of root's power, such as binding a low port.
- **systemd-analyze security**: scores a unit's exposure.

## Lesson 5: Boot analysis with systemd-analyze

`app01` used to be back after a reboot in under a minute, and now it takes four. Guessing, such as disabling services at random, wastes time and can break things. systemd records how long each unit took to start and what it was waiting for, and `systemd-analyze` reads that record back. This lesson explains the stages of a boot, the difference between the two main reports, and the usual causes of a slow start so that you can find the cause in a few minutes.

### The stages of a boot

A boot passes through stages in turn: the firmware starts the machine, the boot loader loads the kernel, the kernel starts, an initial RAM disk (initrd) runs on systems that use one, and finally userspace begins, which is systemd starting units. Running `systemd-analyze` with no arguments prints the time spent in each stage and the total. Look at this first, because it decides where to dig. Firmware and boot loader time are outside systemd's control, kernel time is rarely tuned, and the large, fixable delays are almost always in userspace. If four minutes are spent in the firmware stage, no change to your units will help.

### Blame: who took the longest

`systemd-analyze blame` lists units sorted by how long each took to initialise, slowest first. It is easy to read and easy to misread. A unit near the top might have been slow itself, or it might simply have been waiting for something else. Units also start in parallel, so the times do not add up to the total. It also leaves out services of `Type=simple`, which systemd counts as started the moment the process launches, so a slow one never appears. Use `blame` to get suspects, not a verdict. A unit such as a wait-online service often tops the list simply because it spends its whole life waiting for the network, so ask what the unit is waiting for, not just how long it took. The output has one line per unit, with the time on the left, for example `1min 30.1s systemd-networkd-wait-online.service`.

### Critical chain: what actually set the boot time

`systemd-analyze critical-chain` shows the chain of units that decided when the boot finished. Each line has two figures: the time after `@` is when the unit became active, and the time after `+` is how long it took to start. Read it from the bottom up: each unit waited for the one beneath it. This is usually the more useful view, because it removes the units that were slow but off the main path. You can also give it a target or unit, as in `systemd-analyze critical-chain multi-user.target`, to look at one part of the boot. For a picture, `systemd-analyze plot > boot.svg` writes a timeline chart you can open in a browser.

### The usual causes

A few causes account for most slow boots. A mount in `/etc/fstab` waits for a disk that is missing or unreachable, and systemd waits for it until the timeout, typically 90 seconds. `network-online.target` waits for an interface that never gets an address. A service has a long start timeout and keeps waiting for something that never becomes ready. Or a unit waits for DNS before the network can answer. A delay of exactly 90 seconds, or another round number, is the clue: something hit a timeout and did not become ready. Find what that unit was waiting for, and fix the cause instead of shortening the timeout.

### Finding the detail

When `critical-chain` points at a unit, read its log for that boot with `journalctl -b -u <unit>`. `journalctl -b` shows everything logged since this boot, and `journalctl -b -1` shows the previous boot, if the journal is persistent. `systemd-analyze verify` finds errors in unit files without starting anything. Before you disable a slow unit, run `systemctl list-dependencies --reverse` on it, to see what depends on it. Disabling a unit that something else requires does not remove the delay; it can break the units that need it. Measure again after each change, with `systemd-analyze` and `critical-chain`, so you know whether the fix worked, and keep a note of what you changed so that it can be undone.

### Working through a real slow boot

On `app01`, the first command prints a userspace time of 2 minutes 31 seconds, so the delay is inside systemd. `blame` lists a wait-online service at 1 minute 30 seconds, an exact multiple of 30 that looks like a timeout. `critical-chain` confirms it: the payroll unit, which waits for `network-online.target`, becomes active at `@2min 28s` only after the wait-online service finishes. The journal for that unit then shows that it waited for an interface called `ens19` to get an address. That interface belongs to a spare network card with no cable plugged in.

The fix is not to shorten the timeout but to tell the network manager that this interface is optional, or to remove its configuration, so that the wait covers only the interface the server really needs. Afterwards you reboot and run `systemd-analyze` again to see the number fall. This pattern, from total to stage to suspect to chain to log to cause, is the one to follow on any slow boot.

### In practice

Get the headline figure and the suspects on `app01`:

```bash
systemd-analyze
systemd-analyze blame | head -10
```

The first prints something like `Startup finished in 6.1s (firmware) + 4.2s (loader) + 3.0s (kernel) + 2min 31s (userspace)`, which tells you the delay is in userspace.

Find what held the boot up:

```bash
systemd-analyze critical-chain
```

Save a timeline to look at:

```bash
systemd-analyze plot > /tmp/boot.svg
```

If the chain points at a wait-online service, read its log for this boot:

```bash
journalctl -b -u systemd-networkd-wait-online.service
```

If the culprit is a data disk that is sometimes missing, make the mount optional and give it a short timeout. The `nofail` option lets the boot continue if the mount fails:

```text
/dev/sdb1  /data  ext4  defaults,nofail,x-systemd.device-timeout=10s  0  2
```

Test any `/etc/fstab` change with `sudo mount -a` before rebooting.

### Common mistakes

- Reading `blame` as a list of faults. A unit near the top may simply have waited. Check `critical-chain`.
- Disabling a unit to speed up boot without knowing what depends on it.
- Ignoring a single long timeout. A fixed delay such as 90 seconds usually means something never became ready.
- Looking only at the userspace figure when the time is lost in firmware or the kernel.
- Editing `/etc/fstab` without testing, then rebooting into emergency mode.

### Key ideas

- A boot has stages: firmware, boot loader, kernel, initrd and userspace. `systemd-analyze` splits the time along them.
- `blame` lists units by their own time and gives suspects; `critical-chain` shows what actually set the boot time.
- `plot` draws a timeline as SVG.
- Typical causes are a missing disk in `fstab`, a network wait that never finishes, and services waiting on a dependency that never became ready.
- A round-number delay points at a timeout, and `journalctl -b -u <unit>` shows why.

### Key terms

- **systemd-analyze blame**: lists units by initialisation time.
- **Critical chain**: the sequence of units that set the boot time.
- **systemd-analyze plot**: writes a boot timeline as SVG.
- **nofail**: an fstab option that lets boot continue if the mount fails.
- **Timeout**: how long systemd waits before giving up on a unit.
