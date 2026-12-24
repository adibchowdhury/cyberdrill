# Module 15: Services with systemd

Almost everything that runs on a server in the background, such as a web server, a database or an SSH daemon, is a service managed by systemd. When you are asked to restart an app, make it start at boot or find out why it keeps dying, you do it through systemd. In this module you learn what systemd and a unit are, how to control services with `systemctl`, the difference between starting and enabling, how to write your own service unit, and how targets and dependencies decide what starts and in what order.

## Lesson 1: What systemd does and what a unit is

When a Linux server powers on, the kernel starts exactly one program by itself. Everything else, from the SSH daemon you log in through to the database holding your customers' records, has to be started by something, in a sensible order, and then watched so that it can be restarted or stopped cleanly. That something is systemd. You will use it every day, so this lesson explains what it is, what it manages, and where its configuration lives, using one running example: a server called `app01` that runs a PostgreSQL database, an internal inventory application and the nginx web server in front of it.

### The first process and its job

The kernel starts a single user-space program and gives it process ID 1, written **PID 1**. On current RHEL, Rocky Linux, Ubuntu and Debian releases, that program is **systemd**. It is the ancestor of every other process on the machine. Its first job is to bring the system up: mount the file systems, start the network, and launch the services the server exists to run. Its second job continues for as long as the server is on. It supervises those services, which means it notices when one dies, can restart it, collects what it prints, and shuts everything down properly when the machine stops.

Older Linux systems did the first job with a chain of shell scripts that ran one after another. systemd instead reads a description of each thing to be started, works out which can run at the same time and which must wait for another, and starts them in parallel. That is a large part of why modern servers boot quickly.

### Units: the things systemd manages

systemd does not only manage programs. It manages **units**, and a unit is a small configuration file that describes one thing systemd looks after. The file's extension tells you the type of unit. A `.service` unit runs a program, usually a **daemon**, which is a program that runs in the background waiting to do work, such as `nginx`. A `.socket` unit listens on a network port or file and starts a service when something connects. A `.timer` unit starts another unit on a schedule. A `.mount` unit describes a file system that is mounted. A `.target` unit groups other units to mark a stage of the boot, and later lessons cover targets in detail. This module concentrates on services, since that is what you will touch most.

On `app01` you would find `postgresql.service`, `inventory.service` and `nginx.service`. Each is a file, so each can be read, copied and reviewed like any other configuration.

### Where unit files live

Unit files come from three places, and systemd prefers the later one in this list when the same unit exists in more than one:

| Directory | What goes there |
| --- | --- |
| `/usr/lib/systemd/system/` | Units installed by packages (on older Debian layouts, `/lib/systemd/system/`) |
| `/run/systemd/system/` | Temporary units, gone after a reboot |
| `/etc/systemd/system/` | Your own units and your overrides |

The rule that follows is simple: put your own files and changes in `/etc/systemd/system/`, and never edit a file under `/usr/lib`. A package update replaces the files it owns, so a change you made there would vanish the next time the package is upgraded, and you would not be told. If you only want to change one setting of a packaged service, you create a small **drop-in** file that overrides part of the unit. Lesson 4 shows how.

### What is inside a unit file

A service unit file is split into sections with headings in square brackets. `[Unit]` holds the description and the rules about ordering and dependencies, such as "start this after the database". `[Service]` says how to run the program: the command, the user it runs as, and what to do if it stops. `[Install]` says what should happen when you **enable** the unit, which means arranging for it to start at boot. You will write all three in lesson 4. For now, use `systemctl cat` to read a real one and notice how short it is.

### How systemd keeps track of a service

When systemd starts a service, it puts the service and everything it starts into a **control group**, or cgroup. This is a Linux kernel feature that groups processes so they can be tracked and limited together. Because of it, systemd always knows every process that belongs to a service, including helper processes and children that the main program started. When you stop the service, systemd stops the whole group, so no stray worker is left running. Older approaches that relied on a single process ID could lose track of children, which is one reason this design replaced them.

Anything a service prints to its standard output or standard error is captured by systemd and stored in the **journal**, a log kept by the system. You read it with `journalctl`, which module 17 covers in depth. This is why a service with no log file in `/var/log` is not necessarily broken: check the journal first.

### In practice

- Confirm that PID 1 is systemd and see its version:

```bash
ps -p 1 -o pid,comm
systemctl --version | head -1
```

The first line should show the command name `systemd`.

- List the units that are currently loaded, and then every service unit file on the system with its state:

```bash
systemctl list-units --type=service
systemctl list-unit-files --type=service | head -20
```

- Find where a unit's file lives and read it:

```bash
systemctl cat nginx.service
systemctl show -p FragmentPath nginx.service
```

`systemctl cat` prints the file, with a comment at the top naming its path, and also prints any drop-ins. The service that runs the SSH daemon is `sshd.service` on RHEL and `ssh.service` on Debian and Ubuntu.

### Common mistakes

- Editing a packaged unit file in `/usr/lib/systemd/system/`. The next package update silently replaces your change.
- Assuming service names match across distributions. Apache is `httpd` on RHEL and `apache2` on Debian and Ubuntu.
- Thinking systemd only starts services. It also manages mounts, sockets, timers and the boot process itself.
- Expecting to read a service's output in a log file in `/var/log` by default. Look in the journal first.

### Key ideas

- systemd is PID 1: it brings the system up and then supervises services.
- A unit is a configuration file for one thing systemd manages; the extension gives its type.
- Packages install units under `/usr/lib/systemd/system/`; you put yours and your overrides in `/etc/systemd/system/`.
- A unit file has `[Unit]`, `[Service]` and `[Install]` sections.
- Control groups let systemd track and stop every process of a service.
- Service output goes to the journal.

### Key terms

- **systemd**: the init system and service manager that runs as PID 1.
- **Unit**: a configuration file describing something systemd manages.
- **Service unit**: a unit of type `.service` that runs a daemon.
- **Daemon**: a program that runs in the background waiting to do work.
- **Control group (cgroup)**: the kernel feature systemd uses to track all processes of a service.
- **Drop-in**: a small file that overrides part of a unit without replacing it.

## Lesson 2: Controlling services with systemctl

At 10:40 a colleague messages you: "The inventory app is not loading." On `app01` your first move is to look at the service, not to guess. `systemctl` is the command you use for nearly every service task: checking it, restarting it, and reading why it is unhappy. This lesson teaches the commands that act on a service right now, shows you how to read the status screen as a whole, and explains the difference between reloading and restarting, so that fixing an app does not disturb the people using it.

### Acting on a service right now

Four verbs do most of the work. `systemctl start inventory` starts the service. `systemctl stop inventory` stops it. `systemctl restart inventory` stops it and starts it again. `systemctl status inventory` reports on it. You can leave off the `.service` suffix, since systemctl assumes it. All of these affect what is running at this moment. None of them changes what happens the next time the server boots, which is the subject of lesson 3.

Starting, stopping and restarting a system service changes the machine, so they need root privileges, and you normally put `sudo` in front (module 12). Reading status does not need it.

### Reload and restart are different

A **restart** stops the program and starts a new one. Any user who was connected is dropped, and the program loses whatever it held in memory. A **reload** asks the running program to re-read its configuration file without stopping, so active connections continue. `systemctl reload nginx` does this. Not every program supports it, since it depends on the program handling a reload request. If you are unsure, `reload-or-restart` tries a reload and falls back to a restart if the service cannot reload.

The habit worth building is to test the configuration before applying it. `nginx -t` checks nginx's configuration for errors. If it passes, `reload` applies the change with no interruption. If you reloaded a broken configuration, the service might fail at the moment you least want it to.

### Reading the status screen

`systemctl status inventory` prints a block of information, and each part answers a question. The first line names the unit and its description. The `Loaded:` line says which file the unit came from and whether it is enabled for boot. The `Active:` line is the most important: `active (running)` means the program is up. `inactive (dead)` means it is stopped. `failed` means it stopped because of an error. `activating` means it is still starting. Below that you will find the main process ID, how much memory it uses, and the control group listing every process in the service.

The last few lines are the most recent entries from the journal for this service. Beginners often read only the first line and miss that the real error message, such as "address already in use" or "permission denied", is printed at the bottom. Read down to the end every time.

### Asking a yes or no question

Sometimes you need an answer a script can act on. `systemctl is-active inventory` prints one word, such as `active`, and exits with status 0 if the service is running and non-zero if it is not. `is-enabled` and `is-failed` work the same way. Adding `--quiet` suppresses the printed word, leaving only the exit status. That is how the script in the practice section checks that sshd is running. Remember that in a shell, exit status 0 means success. The words differ slightly by command: `is-active` can print `active`, `inactive`, `failed` or `activating`, while `is-enabled` prints the boot setting you will meet in the next lesson. Use these in monitoring scripts instead of searching the output of `status` for text, which can change between systemd versions.

### Finding what is broken

If a server "does not look right" and you do not know where to start, run `systemctl --failed`. It lists every unit currently in the failed state, which narrows a vague complaint to a few names. After you have fixed the cause of a failure, `systemctl reset-failed` clears the failed marking so the list is clean again; lesson 6 explains why that matters. A good routine is to run `systemctl --failed` after every reboot and every large update. Then run `systemctl status` on each unit it names, and read the journal lines under it, before you change anything. That order keeps you from restarting a service whose failure you do not yet understand.

### After you edit a unit file

systemd reads unit files into memory when it starts, so it does not notice a file you just changed. After editing any unit file, run `sudo systemctl daemon-reload`, which makes systemd read the files from disk again, and then restart the service for the change to take effect. If you forget, `systemctl status` prints a warning that the unit file changed on disk. Note that `daemon-reload` does not restart anything on its own: the running program keeps using the old settings until you restart it. The one exception is `systemctl edit`, which you will meet in lesson 4. It reloads the configuration for you when you save, though the service still needs a restart to pick the change up.

### In practice

- Check the service, restart it, and confirm it came back:

```bash
systemctl status inventory
sudo systemctl restart inventory
systemctl is-active inventory
```

If the last command prints `active`, the restart worked. If it prints `failed`, go back to `status` and read the log lines.

- Apply a configuration change to nginx without dropping connections, testing first:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

- Find what is broken on the system, then clear the marks once fixed:

```bash
systemctl --failed
sudo systemctl reset-failed
```

- Use the exit status in a script:

```bash
if ! systemctl is-active --quiet sshd; then
    echo "sshd is not running"
fi
```

### Common mistakes

- Restarting a production service when a reload would do. A restart drops active connections.
- Forgetting `daemon-reload` after editing a unit file, then wondering why nothing changed.
- Reading only the first line of `status`. The log lines at the bottom usually hold the actual error.
- Running `systemctl start` and assuming it will survive a reboot. That is what `enable` is for.

### Key ideas

- `start`, `stop`, `restart` and `status` act on the service now, not at the next boot.
- `reload` re-reads configuration without dropping connections, if the service supports it; test the configuration first.
- Read the whole `status` output: `Loaded:`, `Active:` and the log lines at the bottom.
- `is-active`, `is-enabled` and `is-failed` give scripts a word and an exit status.
- `systemctl --failed` is a good first command on a broken server.
- After editing a unit file, run `daemon-reload` and then restart.

### Key terms

- **systemctl**: the command that controls systemd.
- **active / inactive / failed**: the main states of a service.
- **reload**: re-read configuration without stopping the service.
- **daemon-reload**: make systemd re-read unit files from disk.
- **Exit status**: the number a command returns; 0 means success.

## Lesson 3: Enable, disable and mask

A common after-hours page goes like this: an administrator installs a service, starts it, tests it, and goes home. The server reboots for patching that night, the service does not come back, and someone is paged at three in the morning. The cause is a misunderstanding of two separate settings: whether a service is running now, and whether it starts at boot. This lesson explains both, and a third setting, masking, that stops a service from ever running.

### Running now and starting at boot are different

`start` runs a service right now. `enable` arranges for it to start automatically when the system boots. They are independent, so there are four combinations. A service can be running and enabled, which is what you want for a production daemon. It can be running but not enabled, which works until the next reboot. It can be enabled but stopped, which will work after the next reboot. And it can be neither.

To do both in one step, use `enable --now`. The reverse is `disable --now`, which stops the service and removes it from the boot sequence. Adding `--now` is the habit that prevents the three-in-the-morning page. The same goes for the reverse: when you retire a service, `disable --now` both stops it and ensures it will not return, whereas `stop` alone leaves it set to start at the next boot, and `disable` alone leaves it running until then.

### What enable actually does

`enable` is not magic. A unit's `[Install]` section names the target that should pull it in, normally `multi-user.target`, the stage of boot where the server is fully up with networking. When you run `systemctl enable nginx`, systemd creates a **symbolic link**, a file that points to another file, inside the directory `/etc/systemd/system/multi-user.target.wants/`. The link points back at the unit file. At boot, systemd starts `multi-user.target`, finds everything linked in its `.wants` directory, and starts it. `disable` simply removes the link. You can see what `enable` did by listing that directory.

Some units have no `[Install]` section. They are called **static**, and they exist only to be started as a dependency of another unit. Running `enable` on one prints a message that the unit has no installation config and does nothing useful. That is not an error in your command; there is simply nothing to enable.

### Mask: stronger than disable

Disabling a service only removes its automatic start at boot. Another unit that depends on it can still start it, and you can start it by hand. Sometimes that is not what you want. If a service conflicts with another and must never run, you **mask** it. Masking links the unit file to `/dev/null`, an empty device, so systemd finds nothing to start. After `systemctl mask cups`, the print service cannot be started manually or by any dependency, and an attempt fails with a message that the unit is masked. `unmask` removes the link and returns things to normal.

The command `systemctl is-enabled cups` reports the current setting. The answers you will meet most are `enabled`, `disabled`, `static` and `masked`; the manual page lists a few more, such as `indirect`, `linked` and `alias`, and a `-runtime` form of some for settings that last only until reboot. One limit applies to masking: systemd creates the link under `/etc/systemd/system/`, so `mask` fails if a unit file of that name already exists there. It is meant for units a package installed under `/usr/lib/systemd/system/`. A unit you wrote yourself in `/etc/systemd/system/` you stop, disable and delete instead.

### What happens when you install a package

Distributions differ in a way that surprises people moving between them. On Debian and Ubuntu, installing a package that contains a service normally starts and enables it straight away, so installing nginx leaves a web server listening. On RHEL and its relatives, the service is usually installed disabled and stopped, and you must enable it yourself. Do not assume. After installing, check with `systemctl is-enabled` and `systemctl is-active`. On Debian and Ubuntu you also want to know before installing, because a service that starts on its own on a server you are still configuring may open a port you did not intend.

### Seeing what starts at boot

To audit a server, list the unit files that are enabled with `systemctl list-unit-files --type=service --state=enabled`. Anything on that list starts at boot. A server that runs services nobody remembers installing has a larger attack surface than it needs, so disabling what you do not use is a basic hardening step. Compare that list with `systemctl list-units --type=service --state=running`, which shows what is running right now. A service that is running but not enabled was started by hand and will not survive a reboot, and one that is enabled but not running may have failed at boot. Either difference is worth a look. Add `ss -tlnp` (a command that lists listening sockets, covered with networking later in the path) to see which running services are listening on network ports.

### In practice

- Make a service run now and at every boot, then check both settings. On Ubuntu and Debian the time service is `chrony`; on RHEL it is `chronyd`:

```bash
sudo systemctl enable --now chronyd
systemctl is-enabled chronyd
systemctl is-active chronyd
```

- Stop a service and keep it from starting at boot:

```bash
sudo systemctl disable --now cups
```

- Block a service completely, check the result, and undo it:

```bash
sudo systemctl mask --now cups
systemctl is-enabled cups
sudo systemctl unmask cups
```

- See what is enabled to start at boot:

```bash
systemctl list-unit-files --type=service --state=enabled
```

### Common mistakes

- Enabling a service and not starting it, so it works only after the next reboot.
- Starting a service and not enabling it, so it vanishes after a reboot and someone is paged at night.
- Using `disable` when you meant `mask`. A disabled unit can still be started by another unit that depends on it.
- Being surprised that `enable` on a `static` unit does nothing. A static unit has nothing to enable.

### Key ideas

- `start` affects now; `enable` affects the next boot; use `enable --now` to do both.
- `enable` creates a symbolic link under the target's `.wants` directory, and `disable` removes it.
- `mask` makes a unit impossible to start, even as a dependency; `unmask` reverses it.
- `is-enabled` reports `enabled`, `disabled`, `static` or `masked`, among a few other states.
- Debian and Ubuntu usually start services at install; RHEL usually does not.

### Key terms

- **Enable**: arrange for a unit to start at boot.
- **Disable**: remove that arrangement; the unit can still be started by hand.
- **Mask**: make a unit impossible to start.
- **Static unit**: a unit with no `[Install]` section, started only as a dependency.
- **Symbolic link**: a file that points to another file; `enable` is built from these.

## Lesson 4: Writing a simple service unit

Your team has written an internal application called `inventory`. Today a developer starts it by logging in and running it in a terminal, which means it stops when they log out, does not return after a reboot, and runs with whatever privileges that developer has. The fix is to turn it into a service. That takes one short unit file, and in return systemd starts it at boot, restarts it when it crashes, runs it as a restricted account and collects its output. This lesson builds that file line by line.

### Where the file goes

Create the file as `/etc/systemd/system/inventory.service`, owned by root with mode `644`, so that everyone can read it and only root can change it. The name before `.service` is the name you will use with `systemctl`. Because the file is in `/etc/systemd/system/`, a package update will never overwrite it. Keep the file small and readable, since the next administrator will learn what the application needs from it, and put a short comment above any unusual setting. Lines starting with `#` are comments, and blank lines are ignored.

### The service section: how to run the program

The core of the file is `[Service]`. Its most important line is `ExecStart=`, the command that starts the service. Write the full path to the program, such as `/opt/inventory/bin/inventory --port 8080`. A service does not run in your login shell: it does not read your profile or inherit your `PATH`, so the safe habit is an absolute path. `ExecStart` is also not run through a shell, so pipes, redirection and variables like `$HOME` do not work in it. If you really need shell features, start `/bin/sh -c '...'` explicitly.

`Type=` tells systemd how the program behaves. The default, `Type=simple`, means that the process you start is the service and it stays in the foreground, which is how most modern programs run. `Type=forking` is only for old daemons that start by copying themselves into the background and exiting. If you give a foreground program `Type=forking`, or make a `simple` service go into the background by itself, systemd concludes that the service ended.

### Run it as its own user

By default a system service runs as root. For an application that is a serious risk: if someone finds a flaw in it, they gain control of the whole server. `User=` and `Group=` run the service as an ordinary, restricted account instead. Create a dedicated one first, with `useradd --system` and a shell of `/usr/sbin/nologin`, as module 9 described, so that nobody can log in as it. On the RHEL family `/sbin/nologin` is the usual path; the other works on both. The account then owns only what the application needs.

### Restart and environment

`Restart=on-failure` tells systemd to start the service again if it exits with an error or is killed. `RestartSec=5` waits five seconds first, so a crash does not trigger an instant retry loop. Lesson 6 covers these settings in detail. If it keeps crashing, the start limit from lesson 6 will eventually stop the retries, so you will not be left with an endless loop. `WorkingDirectory=` sets the directory the program starts in, which matters for programs that open files with relative paths. `Environment=` sets variables inline, and `EnvironmentFile=` reads them from a file, which is the better place for settings that differ between servers.

### The install section and ordering

`WantedBy=multi-user.target` in `[Install]` is what makes `systemctl enable` link the service into the normal boot, as lesson 3 explained. In `[Unit]`, `Description=` is the text shown in status output. `After=network-online.target` and `Wants=network-online.target` ask systemd to start the app only once the network is really up; lesson 5 explains the details. Without a line like this, the app may start before the server has an address and fail on its first connection attempt. If the app also needs the database that runs on the same server, you add the dependency lines lesson 5 describes. For a small, self-contained app, the unit shown below is a complete and sound starting point.

### Checking before you start

`systemd-analyze verify` reads a unit file and reports mistakes such as a missing program or an unknown setting, without starting anything. It is quick, and it catches typos before they become a failed service. After it passes, run `sudo systemctl daemon-reload` so systemd reads the new file, then `enable --now` and check the status.

You can also prove the restart policy works. Kill the process with `SIGKILL`, and after the `RestartSec` delay systemd should bring it back with a new process ID.

### Changing a packaged service with a drop-in

When you only want to change one setting of a unit that a package owns, do not copy the whole file. `sudo systemctl edit nginx.service` opens an editor for a **drop-in**, a small file in `/etc/systemd/system/nginx.service.d/` that holds only your changes. It is merged over the packaged unit, and package updates still apply to everything else. Save it, and systemd reloads the configuration for you. For example, to give nginx more open files you would add only a `[Service]` heading and one `LimitNOFILE=` line. Run `systemctl cat nginx.service` afterwards to see the packaged file and your drop-in together, which is the quickest way to confirm what systemd will really use.

### In practice

- Create the service account and the unit file for the app:

```bash
sudo useradd --system --shell /usr/sbin/nologin --home-dir /opt/inventory inventory
sudo tee /etc/systemd/system/inventory.service > /dev/null <<'UNIT'
[Unit]
Description=Internal inventory web app
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=inventory
Group=inventory
WorkingDirectory=/opt/inventory
ExecStart=/opt/inventory/bin/inventory --port 8080
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
```

- Check the file, load it, start and enable the service, and look at the result:

```bash
systemd-analyze verify /etc/systemd/system/inventory.service
sudo systemctl daemon-reload
sudo systemctl enable --now inventory.service
systemctl status inventory.service
```

- Prove the restart works by killing the process and watching systemd bring it back:

```bash
sudo kill -KILL "$(systemctl show -p MainPID --value inventory.service)"
sleep 6
systemctl status inventory.service
```

- Change one setting without copying the whole file, using a drop-in:

```bash
sudo systemctl edit inventory.service
```

### Common mistakes

- Using a relative path or a shell feature in `ExecStart=`. It is not run through a shell, so pipes and redirection do not work unless you call `/bin/sh -c`.
- Making the app daemonize itself while `Type=simple`. systemd thinks the service exited.
- Running every service as root because it was easier.
- Forgetting `daemon-reload` after writing the file.

### Key ideas

- Put your unit in `/etc/systemd/system/<name>.service`, owned by root, mode `644`.
- `ExecStart=` needs an absolute path and is not run through a shell.
- `Type=simple` suits programs that stay in the foreground.
- `User=` and `Group=` run the service as a restricted system account.
- `Restart=on-failure` with `RestartSec=` brings a crashed service back.
- `WantedBy=multi-user.target` makes `enable` start it at boot.
- Check with `systemd-analyze verify`, then `daemon-reload`.

### Key terms

- **ExecStart**: the command that starts the service.
- **Restart policy**: when systemd restarts a service after it stops.
- **WantedBy**: the target that pulls the unit in when it is enabled.
- **Service account**: a non-login user that exists only to run a service.
- **Drop-in**: a file in `<unit>.d/` that overrides settings of a unit.

## Lesson 5: Targets and dependencies

On `app01`, the inventory app needs the PostgreSQL database, and nginx needs the app. If systemd started all three at the same moment, the app would try to connect to a database that is still starting and fail. systemd avoids this by following the dependencies written in unit files. This lesson explains how those are expressed, what a target is, and why the network is a trickier dependency than it looks.

### Targets mark stages of the boot

A **target** is a unit that groups other units and stands for a stage of the system. Targets replaced the older runlevels of the SysV init system. The ones you will meet most are these:

| Target | Meaning |
| --- | --- |
| `multi-user.target` | A full system with networking and services, no graphical login |
| `graphical.target` | The above plus a desktop environment |
| `rescue.target` | Single-user maintenance mode |
| `network-online.target` | The network is really up (not just set up) |
| `shutdown.target` | The system is going down |

`systemctl get-default` prints the target the machine boots into, and `systemctl set-default multi-user.target` changes it. Most servers boot into `multi-user.target`. When you enable a service whose `[Install]` section says `WantedBy=multi-user.target`, you are saying "start me as part of that stage". You can reach a different stage on purpose: adding `systemd.unit=rescue.target` to the kernel command line at boot, from the boot loader, starts a minimal system for repairs. Use `systemctl get-default` to find out which stage your server normally reaches before you try anything else.

### Dependencies: wanting and requiring

Two directives say that one unit relies on another. `Wants=` is a weak dependency: when this unit starts, also start the named one, but carry on if it fails. `Requires=` is a strong dependency: the named unit is started too, and if you stop or restart it on purpose, this unit is stopped or restarted with it. If the named unit fails to start and you also ordered this unit after it (the next section explains `After=`), this unit does not start and reports a failed dependency.

Follow the green arrows in the diagram first. systemd starts `network-online.target` and `postgresql.service`. When the database is up, `inventory` starts, and when that is up, nginx starts. The red arrows show a requirement problem passing down the chain, which happens when the database fails to start or when an administrator stops or restarts it. The app, which lists the database with `Requires=` and `After=`, is then not started or is stopped, and nginx, which requires the app, goes with it; `systemctl status` shows "dependency failed". With `Wants=` they would have carried on without a database. A database that crashes by itself later is different: the manual page states that `Requires=` does not carry such a stop to the dependants. To make a unit follow the other one even when it stops unexpectedly, the manual page points to `BindsTo=` used together with `After=`. Neither choice is always right. Use `Requires=` when the unit is useless or dangerous without the other, as an app that writes to a database is. Use `Wants=` when it can limp along, as a web server can without an optional metrics collector. The systemd manual itself says `Wants=` is often the better choice because it makes a more robust system. When several services fail together, look for the one that failed first and work from there.

{{visual:systemd-failure-cascade}}

### Order is a separate question

This is the single most misunderstood point. `After=` and `Before=` control only the **order** in which units start. They do not cause the other unit to start. If `inventory.service` says `After=postgresql.service` and nothing else, and nobody starts PostgreSQL, systemd happily starts the app without it, because it was only told how to sequence them if both happen to start. To say "I need the database, and I need it first", you write both lines: `Requires=postgresql.service` (or `Wants=`) and `After=postgresql.service`. Likewise, `Requires=` alone does not order anything; the two units might start at the same time.

### Why network.target is not enough

A service that talks to other hosts when it starts, such as one that must reach a remote database, needs the network to be usable. `network.target` only means that the network software has been started; the interface may still have no address. `network-online.target` is reached when the network is actually configured. A service that needs it writes `After=network-online.target` and `Wants=network-online.target`. For that target to mean something, the system has to run a "wait-online" service, which NetworkManager and systemd-networkd both provide.

### Inspecting and tuning the boot

`systemctl list-dependencies nginx.service` prints the tree of units that `nginx` pulls in. When the boot is slow, `systemd-analyze` prints the total time, `systemd-analyze blame` lists units by how long each took to start, and `systemd-analyze critical-chain` shows the chain of units that determined the finish time. Speeding up a unit that is not on the critical chain will not make the boot faster, so look at the chain first. The numbers in `blame` can mislead, because a unit that waits a long time for something else counts that time against itself. A service that took 40 seconds may simply have been waiting for the network. Read `critical-chain` beside `blame` before you decide where the delay really is.

For maintenance, `systemctl isolate rescue.target` stops everything except the services needed for a minimal single-user mode. Use it only from a console, because it also stops networking.

### In practice

- See and change the default target:

```bash
systemctl get-default
sudo systemctl set-default multi-user.target
```

- See what a target pulls in, and what a service needs:

```bash
systemctl list-dependencies multi-user.target | head -20
systemctl list-dependencies nginx.service
```

- Make an app start only after the database is up. Both lines are needed, one for the need and one for the order:

```ini
[Unit]
Description=Inventory app
Requires=postgresql.service
After=postgresql.service
```

- Find out why the boot is slow:

```bash
systemd-analyze
systemd-analyze blame | head
systemd-analyze critical-chain
```

- Switch to rescue mode, from a console only, for maintenance:

```bash
sudo systemctl isolate rescue.target
```

### Common mistakes

- Using `After=` alone and expecting the other service to be started. It only sets the order.
- Using `network.target` for a service that has to reach another host at start-up.
- Running `isolate rescue.target` over SSH. It stops networking and you lose the session.
- Creating circular dependencies. systemd breaks the loop and logs a warning, and one unit may be dropped.

### Key ideas

- A target groups units and marks a stage of the boot; servers normally boot into `multi-user.target`.
- `Wants=` is weak and `Requires=` is strong: a requirement that fails to start or is stopped on purpose takes its dependants with it, but one that crashes later does not (that needs `BindsTo=`).
- `After=` and `Before=` set order only; combine them with `Wants=` or `Requires=`.
- `network-online.target`, not `network.target`, means the network is usable.
- `systemd-analyze blame` and `critical-chain` show why a boot is slow.

### Key terms

- **Target**: a unit that groups others and marks a boot stage.
- **Wants / Requires**: weak and strong dependencies; `BindsTo=` is stronger still.
- **After / Before**: ordering between units.
- **Default target**: the target the system boots into.
- **Critical chain**: the longest sequence of units that determines boot time.

## Lesson 6: Restart policies and why a service ends up failed

A service that crashes at 3 a.m. should come back by itself, but one that crashes every second should not loop forever. On `app01`, you want the inventory app to be restarted after a crash, yet you do not want a bug to hammer the database with a thousand reconnects a minute. systemd handles both with restart policies and start limits, and a unit lands in the `failed` state when they run out. This lesson explains how to set those up, how to tell why a service failed, and how to recover.

### Choosing a restart policy

The `Restart=` setting in the `[Service]` section says when systemd starts a service again after it stops. The default is `no`: the service stays stopped. The values you will use are these:

| Value | Restarts when |
| --- | --- |
| `on-failure` | The program exits with a non-zero status, is killed by a signal, or times out |
| `on-abnormal` | It is killed by a signal or times out, but not for a non-zero exit |
| `on-success` | It exits cleanly with status 0 |
| `always` | Whatever the reason, except when you stop it yourself with `systemctl stop` |

For a long-running daemon, `on-failure` is the usual choice, because a deliberate clean exit is respected while a crash is repaired. `always` suits a service that must never be down, but it can hide crashes, since a program that exits cleanly by mistake is revived without anyone noticing.

### Slowing down a crash loop

`RestartSec=` is the pause before systemd restarts a service. The default is 100 milliseconds, which is far too quick for a service that fails on startup, because it would retry ten times a second. Set it to a few seconds, for example `RestartSec=5`, so a crash loop does not exhaust the machine or overload the database it depends on, and so the journal stays readable. A pause also gives a short outage elsewhere, such as the database restarting, time to end before the next attempt. Choose a value that matches how long the thing it depends on usually takes to recover, and remember that a long pause also delays recovery for users.

### Start limits: when systemd gives up

Even with a delay, a service that can never start should not be retried forever. systemd therefore applies a **start limit**. If a unit is started more than `StartLimitBurst=` times within `StartLimitIntervalSec=`, systemd refuses further starts and the unit enters the `failed` state. The defaults are five starts in ten seconds. With `RestartSec=5` that limit would never be reached, so you might set `StartLimitIntervalSec=300` and `StartLimitBurst=5`: five failed attempts in five minutes and systemd stops trying. Put these two settings in the `[Unit]` section, where the systemd documentation places them, not in `[Service]`.

### How a service becomes failed

A unit reaches `failed` for one of several reasons: the main process exits with a non-zero status, a signal kills it, it does not finish starting within its timeout (`TimeoutStartSec=`, 90 seconds by default for many services), or it hits the start limit. `systemctl status` says which in its `Active:` line, for example `failed (Result: exit-code)`, `signal`, `timeout` or `start-limit-hit`. Learn to tell these apart, because each points to a different cause. `exit-code` means the program itself decided to stop and probably logged why. `timeout` suggests it hung or is slow. `start-limit-hit` means the real problem happened several restarts earlier, and the journal holds the first failure.

### Reading the exit status

The `Main PID:` line shows how the program ended, for example `code=exited, status=203/EXEC`. Statuses from the program itself are whatever the program returns. Statuses in the range of 200 and above are systemd's own: it could not even run the program. `203/EXEC` means it could not execute the `ExecStart=` command, which is usually a wrong path, a missing file or a missing execute bit. `217/USER` means the `User=` account does not exist. Seeing 203 right after writing a new unit file points you straight at the path, instead of at the application code.

### Recovering

Once the unit is in `failed`, it stays there and its start counter stays full. First fix the cause, using the status and the journal (`journalctl -u inventory`), where the program's own error message lives. Then run `sudo systemctl reset-failed inventory` to clear the failed marking and the counter, and start the service. If you skip the fix and just reset and start repeatedly, it will fail again. `systemctl show -p NRestarts,Result,ExecMainStatus inventory` prints the restart count, result and exit status in a form scripts can read.

Two further settings are worth knowing. `OnFailure=` names a unit to start when this one fails, such as a service that sends an alert. `SuccessExitStatus=` lists exit codes that should count as success, for programs that exit with a non-zero code on a normal stop.

### In practice

- Make an app restart on failure, with a pause and a limit:

```ini
[Unit]
Description=Inventory API
StartLimitIntervalSec=300
StartLimitBurst=5

[Service]
ExecStart=/usr/local/bin/inventory-api
Restart=on-failure
RestartSec=5
```

Save it as `/etc/systemd/system/inventory-api.service`, then run `sudo systemctl daemon-reload` and `sudo systemctl restart inventory-api`.

- Find out why a unit failed:

```bash
systemctl status inventory-api
journalctl -u inventory-api -b --no-pager | tail -30
systemctl show -p Result,ExecMainStatus,NRestarts inventory-api
```

- List everything that has failed, and clear one unit once it is fixed:

```bash
systemctl --failed
sudo systemctl reset-failed inventory-api
sudo systemctl start inventory-api
```

- Check a unit file for mistakes before starting it:

```bash
systemd-analyze verify /etc/systemd/system/inventory-api.service
```

### Common mistakes

- Using `Restart=always` with no `RestartSec=`, which turns a crash into a tight loop that fills the journal.
- Placing `StartLimitBurst=` in `[Service]`. These settings belong in `[Unit]`.
- Restarting a unit again and again after `start-limit-hit` instead of fixing the cause and running `reset-failed`.
- Reading only `systemctl status` and skipping `journalctl -u`, where the program's own error message is.
- Forgetting `systemctl daemon-reload` after editing a unit file.

### Key ideas

- `Restart=on-failure` is the usual policy; `always` restarts even after a clean exit.
- `RestartSec=` slows a crash loop; the default 100 ms is rarely what you want.
- Start limits (`StartLimitBurst=`, `StartLimitIntervalSec=`, in `[Unit]`) stop endless restarts and leave the unit failed.
- `Result:` in `status` says whether it was an exit code, a signal, a timeout or the start limit.
- Exit statuses of 200 and above, such as 203, come from systemd itself.
- Fix the cause, then `reset-failed`, then start.

### Key terms

- **Restart=**: the setting that chooses when systemd restarts a service.
- **RestartSec=**: the delay before a restart.
- **Start limit**: the cap on how many starts are allowed in a time window.
- **failed**: the unit state after an error, timeout or exhausted start limit.
- **reset-failed**: the command that clears a unit's failed state and its start counter.
