# Module 15: Services with systemd

Almost everything that runs on a server in the background, such as a web server, a database or an SSH daemon, is a service managed by systemd. When you are asked to restart an app, make it start at boot or find out why it keeps dying, you do it through systemd. In this module you learn what systemd and a unit are, how to control services with `systemctl`, the difference between starting and enabling, how to write your own service unit, and how targets and dependencies decide what starts and in what order.

## Lesson 1: What systemd does and what a unit is

systemd is the init system on current RHEL, Ubuntu and Debian releases. It runs as PID 1 and starts and supervises everything else.

### Key ideas
- systemd is the first process the kernel starts (PID 1). It brings the system up, starts services, and keeps watching them afterwards.
- systemd manages **units**. A unit is a configuration file that describes one thing systemd looks after. The type is shown by the file extension: `.service` (a daemon), `.socket`, `.timer` (scheduled activation), `.mount`, `.target` (a group of units) and others.
- Unit files come from three places, and a later one wins over an earlier one: `/usr/lib/systemd/system/` (installed by packages; `/lib/systemd/system/` on older Debian layouts), `/run/systemd/system/` (temporary) and `/etc/systemd/system/` (the administrator's own files and overrides). Put your changes in `/etc`, never edit files under `/usr/lib`, because a package update will overwrite them.
- A unit file has sections. `[Unit]` holds the description and the ordering and dependency rules, `[Service]` says how to run the program, and `[Install]` says what happens when you enable the unit.
- systemd tracks each service in a **control group** (cgroup), so it knows every process a service started and can stop all of them cleanly.
- systemd starts units in parallel where it can, which is a large part of why modern systems boot quickly.
- The service output (stdout and stderr) is captured into the journal, which you read with `journalctl` (module 17 covers it in depth).

### In practice
- Confirm PID 1 is systemd:

```bash
ps -p 1 -o pid,comm
systemctl --version | head -1
```

- List the units currently loaded, and just the services:

```bash
systemctl list-units --type=service
systemctl list-unit-files --type=service | head -20
```

- Find where a unit's file lives and read it:

```bash
systemctl cat sshd.service
systemctl show -p FragmentPath sshd.service
```

On Debian and Ubuntu the SSH service is named `ssh.service`; on RHEL it is `sshd.service`.

### Common mistakes
- Editing a packaged unit file in `/usr/lib/systemd/system/`. The next package update silently replaces your change.
- Assuming service names match across distributions. Apache is `httpd` on RHEL and `apache2` on Debian and Ubuntu.
- Thinking systemd only starts services. It also manages mounts, sockets, timers and the boot process itself.
- Expecting to read a service's output in a log file in `/var/log` by default. Look in the journal first.

### Key terms
- **systemd**: the init system and service manager that runs as PID 1.
- **Unit**: a configuration file describing something systemd manages.
- **Service unit**: a unit of type `.service` that runs a daemon.
- **Control group (cgroup)**: the kernel feature systemd uses to track all processes of a service.
- **Drop-in**: a small file that overrides part of a unit without replacing it.

## Lesson 2: Controlling services with systemctl

`systemctl` is the command you use for nearly every service task. You need to read its status output fluently.

### Key ideas
- `systemctl start`, `stop`, `restart` and `status` act on the service right now. They change what is running, not what happens at the next boot.
- `reload` asks a service to re-read its configuration without stopping, which only works if the service supports it. `reload-or-restart` tries reload and falls back to restart.
- `systemctl status` shows the state: `active (running)`, `inactive (dead)`, `failed`, or `activating`. It also shows the main PID, the memory use and the last few log lines.
- `is-active`, `is-enabled` and `is-failed` print a single word and set an exit code, so scripts can use them.
- Changing the state of a system service needs root, so use `sudo` (module 12).
- If you edit a unit file, run `sudo systemctl daemon-reload` so systemd reads the change, then restart the service. systemctl warns you when a unit file has changed on disk.
- `systemctl --failed` lists everything that failed, and is a good first command on a server that "does not look right".

### In practice
- Check a service, then restart it and verify:

```bash
systemctl status nginx
sudo systemctl restart nginx
systemctl is-active nginx
```

- Reload a service after a config change, testing the config first:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

- Find what is broken on the system:

```bash
systemctl --failed
sudo systemctl reset-failed
```

- Use the exit code in a script:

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

### Key terms
- **systemctl**: the command that controls systemd.
- **active / inactive / failed**: the main states of a service.
- **reload**: re-read configuration without stopping the service.
- **daemon-reload**: make systemd re-read unit files from disk.
- **Exit code**: the number a command returns; 0 means success.

## Lesson 3: Enable, disable and mask

Running now and starting at boot are two separate settings. Mixing them up is one of the most common service mistakes.

### Key ideas
- `start` runs a service now. `enable` makes it start at boot. They are independent: a service can be running but not enabled, or enabled but stopped.
- `enable --now` and `disable --now` do both in one command.
- `enable` works by creating a symbolic link, from the place named in the unit's `[Install]` section (usually `multi-user.target.wants/`) to the unit file. `disable` removes that link.
- `mask` links the unit to `/dev/null`, so it cannot be started at all, manually or as a dependency of another unit. `unmask` reverses it. Use it for a service that must never run, for example a conflicting one.
- `is-enabled` reports `enabled`, `disabled`, `static` (no `[Install]` section; it is only started as a dependency) or `masked`.
- On Debian and Ubuntu, installing a package normally starts and enables its service straight away. On RHEL the service is usually installed disabled, and you enable it yourself.

### In practice
- Make a service run now and at every boot:

```bash
sudo systemctl enable --now chronyd
systemctl is-enabled chronyd
systemctl is-active chronyd
```

- Stop it and prevent it starting at boot:

```bash
sudo systemctl disable --now cups
```

- Block a service completely, and undo that:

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
- Being surprised that `enable` on a `static` unit fails. A static unit has nothing to enable.

### Key terms
- **Enable**: arrange for a unit to start at boot.
- **Disable**: remove that arrangement; the unit can still be started by hand.
- **Mask**: make a unit impossible to start.
- **Static unit**: a unit with no `[Install]` section, started only as a dependency.
- **Symbolic link**: a file that points to another file; `enable` is built from these.

## Lesson 4: Writing a simple service unit

When your own app has to run as a service, you write a unit file. A short one is enough for most internal apps.

### Key ideas
- Put your own unit in `/etc/systemd/system/<name>.service`, owned by root with mode `644`.
- The `[Service]` section needs `ExecStart=`, the full command with an absolute path. systemd does not use your shell's `PATH` or read your profile.
- `Type=simple` (the default) means the command you start is the service and stays in the foreground. Use `Type=forking` only for old daemons that fork into the background themselves.
- `User=` and `Group=` run the service as a dedicated unprivileged account. Create it with `useradd --system` and a `nologin` shell (module 9), so a compromise of the app is not a compromise of the server.
- `Restart=on-failure` restarts the service when it exits with an error or is killed by a signal. `RestartSec=` sets the delay. `Restart=always` restarts it even after a clean exit.
- `WorkingDirectory=` and `Environment=` (or `EnvironmentFile=`) set the directory and variables the app needs.
- `WantedBy=multi-user.target` in `[Install]` is what makes `enable` start the service in a normal multi-user boot.
- `systemd-analyze verify` checks a unit file for mistakes before you start it.

### In practice
- Create the service account and a unit file for an internal app:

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

- Check, load, start and enable it:

```bash
systemd-analyze verify /etc/systemd/system/inventory.service
sudo systemctl daemon-reload
sudo systemctl enable --now inventory.service
systemctl status inventory.service
```

- Prove the restart works by killing it and watching systemd bring it back:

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

### Key terms
- **ExecStart**: the command that starts the service.
- **Restart policy**: when systemd restarts a service after it stops.
- **WantedBy**: the target that pulls the unit in when it is enabled.
- **Service account**: a non-login user that exists only to run a service.
- **Drop-in**: a file in `<unit>.d/` that overrides settings of a unit.

## Lesson 5: Targets and dependencies

systemd decides what to start, and in what order, from the dependencies written in unit files.

{{visual:systemd-failure-cascade}}

### Key ideas
- A **target** is a unit that groups other units and marks a stage of the boot. Targets replaced the old SysV runlevels.
- The common ones: `multi-user.target` (a full system with networking, no graphical login), `graphical.target` (that plus a desktop), `rescue.target` (single-user maintenance), `network-online.target` (the network is really up) and `shutdown.target`.
- `systemctl get-default` shows the target the system boots into, and `systemctl set-default` changes it. Most servers use `multi-user.target`.
- `Wants=` is a weak dependency: start that unit too, but carry on if it fails. `Requires=` is strong: if it fails, this unit fails as well.
- `After=` and `Before=` control only **order**, not whether the other unit is started. For a service that needs another service running, you usually need both `Requires=` (or `Wants=`) and `After=`.
- `network.target` only means networking has been set up, not that an address is assigned. A service that needs a working connection should use `After=network-online.target` and `Wants=network-online.target`.
- `systemctl list-dependencies` shows the tree, and `systemd-analyze blame` shows what slowed down the boot.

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

- Make an app start only after the database is up:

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

- Boot once into rescue mode, from a console, for maintenance:

```bash
sudo systemctl isolate rescue.target
```

### Common mistakes
- Using `After=` alone and expecting the other service to be started. It only sets the order.
- Using `network.target` for a service that has to reach another host at start-up.
- Running `isolate rescue.target` over SSH. It stops networking and you lose the session.
- Creating circular dependencies. systemd breaks the loop and logs a warning, and one unit may be dropped.

### Key terms
- **Target**: a unit that groups others and marks a boot stage.
- **Wants / Requires**: weak and strong dependencies.
- **After / Before**: ordering between units.
- **Default target**: the target the system boots into.
- **Critical chain**: the longest sequence of units that determines boot time.

## Lesson 6: Restart policies and why a service ends up failed

A service that crashes at 3 a.m. should come back by itself, but one that crashes every second should not loop forever. systemd handles both with restart policies and start limits, and a unit lands in the `failed` state when they run out.

### Key ideas
- `Restart=` in the `[Service]` section says when systemd restarts a service after it stops. The default is `no`. Common values: `on-failure` (non-zero exit, killed by a signal, or timeout), `on-abnormal`, `on-success`, and `always` (restart however it ended, except when you stop it yourself with `systemctl stop`).
- For a long-running daemon, `Restart=on-failure` is the usual choice. `Restart=always` suits a service that should never be down, but it hides crashes you should know about.
- `RestartSec=` sets the pause before a restart (the default is 100 ms). Set it to a few seconds, for example `RestartSec=5`, so a crash loop does not hammer the machine or a database it depends on.
- **Start limits** stop endless loops. If a unit is started more than `StartLimitBurst=` times within `StartLimitIntervalSec=` (the defaults are 5 times in 10 seconds), systemd refuses further starts and the unit enters `failed`. These two settings go in the `[Unit]` section, not `[Service]`.
- A service reaches `failed` when its main process exits with a non-zero status, is killed by a signal, fails to start within its timeout (`TimeoutStartSec=`, 90 seconds by default), or hits the start limit. `systemctl status` shows which in `Active: failed (Result: ...)`: for example `exit-code`, `signal`, `timeout` or `start-limit-hit`.
- Read the exit details on the `Main PID:` line, such as `code=exited, status=203/EXEC`. Status 203 means systemd could not execute the `ExecStart=` program, usually a wrong path or a missing execute bit. Status 217 is a bad `User=`. Status 200 and above are systemd's own errors rather than the program's.
- A `failed` unit stays failed, and counts against the limit, until you clear it with `systemctl reset-failed <unit>`. Fix the cause first, or it will fail again.
- `systemctl show -p NRestarts,Result,ExecMainStatus <unit>` gives the restart count and result in a form scripts can read.
- `OnFailure=` names a unit to start when this one fails, such as a notification service.
- Use `SuccessExitStatus=` for programs that exit with a non-zero code on a normal stop, so they are not treated as failures.

### In practice
- Make an internal app restart on failure with a pause:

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

- List everything that has failed, and clear one unit once fixed:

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
- Placing `StartLimitBurst=` in `[Service]`, where it is ignored in current systemd versions.
- Restarting a unit again and again after `start-limit-hit` instead of fixing the cause and running `reset-failed`.
- Reading only `systemctl status` and skipping `journalctl -u`, where the program's own error message is.
- Forgetting `systemctl daemon-reload` after editing a unit file.

### Key terms
- **Restart=**: the setting that chooses when systemd restarts a service.
- **RestartSec=**: the delay before a restart.
- **Start limit**: the cap on how many starts are allowed in a time window.
- **failed**: the unit state after an error, timeout or exhausted start limit.
- **reset-failed**: the command that clears a unit's failed state and its start counter.
