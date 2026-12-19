# Module 16: systemd in Depth

Module 15 taught you to start, stop and enable services. This module goes underneath: the other kinds of unit systemd manages, how ordering differs from requirement, how to change a vendor unit safely, how to lock a service down, and how to find out why a boot is slow. These are the skills you use when a service flaps, starts too early or runs with far more power than it needs.

## Lesson 1: Unit types and socket activation

A service unit is only one of the unit types. Knowing the others lets you read what systemd is really doing on a server.

### Key ideas
- The unit type is the file extension. The ones you meet most are `.service` (a process), `.socket` (a listening socket), `.timer` (activation on a schedule or after an event), `.path` (activation when a file or directory changes), `.mount` and `.automount` (filesystems), `.target` (a named group of units) and `.slice` (a group of units that share resource limits).
- A **socket unit** makes systemd open a listening socket on behalf of a service. When the first connection arrives, systemd starts the matching service and hands the socket over. This is **socket activation**.
- By default a socket `foo.socket` activates the service `foo.service`. The service can be slow to start without clients being refused, because the kernel queues connections on the socket until the service is ready.
- Socket activation also lets systemd restart a service without losing the listening socket, and lets rarely used services stay stopped until someone needs them. Examples on real systems include `sshd.socket` on some Ubuntu releases and `cups.socket` for printing.
- A **timer unit** is the systemd alternative to cron. `foo.timer` activates `foo.service`. `OnCalendar=` runs at calendar times, and `OnBootSec=` or `OnUnitActiveSec=` run relative to boot or to the last run. `Persistent=true` runs a missed job after the machine was off.
- A **path unit** is useful when something should happen when a file appears, for example processing a file dropped into a spool directory.
- Units are not all alive at once. `systemctl list-units` shows loaded units; `systemctl list-unit-files` shows every unit that exists on disk with its enablement state.

### In practice
- List sockets and timers, including ones that are not running:

```bash
systemctl list-sockets
systemctl list-timers --all
```

- A minimal socket and service pair. The socket listens on port 8080; the service starts on the first connection:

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

After the first connection, `demo.service` shows as active. You enable and start the socket, not the service. The program must be written to accept the socket systemd passes in, so not every daemon works this way.

- A timer for a nightly job:

```ini
# /etc/systemd/system/cleanup.timer
[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true

[Install]
WantedBy=timers.target
```

### Common mistakes
- Enabling `foo.service` when the setup relies on `foo.socket`, or stopping the service and wondering why it comes back. The socket starts it again on the next connection. Stop the socket as well.
- Writing a timer without a matching service. `cleanup.timer` needs `cleanup.service` (or `Unit=` pointing at another unit).
- Forgetting `daemon-reload` after adding unit files.
- Assuming every program supports socket activation. The program has to take the already-open socket from systemd.

### Key terms
- **Unit type**: what kind of thing a unit manages, shown by its extension.
- **Socket activation**: systemd listens on the socket and starts the service on first use.
- **Timer unit**: a unit that activates another unit on a schedule or after an event.
- **Path unit**: a unit that activates another unit when a file or directory changes.
- **Slice**: a group of units sharing resource limits.

## Lesson 2: Ordering versus requirement and debugging cycles

Two separate questions decide how units start: does this unit need another one, and must it come after it? systemd keeps these questions separate, and mixing them up causes many boot problems.

{{visual:systemd-ordering}}

### Key ideas
- **Requirement** says what must also be started. `Requires=` and `Wants=` pull other units in. `Wants=` is the soft form: if the other unit fails, this one still starts. `Requires=` is the hard form: if the other unit fails to start, this one is not started, and if it is later stopped, this one is stopped too.
- **Ordering** says in which sequence units start. `After=` means this unit starts after the named unit has finished starting; `Before=` is the reverse.
- Requirement does not imply order. `Requires=db.service` alone starts both at the same time. To start the database first, you need `Requires=db.service` and `After=db.service` together.
- `After=` does not start anything. If you write `After=db.service` and nothing else pulls `db.service` in, the ordering has no effect.
- `BindsTo=` is stronger than `Requires=`: the unit stops as soon as the other unit disappears for any reason. `PartOf=` passes stop and restart actions from the other unit down to this one.
- `Conflicts=` makes two units mutually exclusive: starting one stops the other.
- The usual fix for a service that starts before the network is usable is `After=network-online.target` together with `Wants=network-online.target`. `network.target` only means the network stack has been brought up, not that an address has been assigned.
- An **ordering cycle** (A after B after A) cannot be solved. systemd breaks it by dropping one of the jobs and logs a message such as "Found ordering cycle".

### In practice
- See what a unit depends on, and what depends on it:

```bash
systemctl list-dependencies myapp.service
systemctl list-dependencies --reverse myapp.service
```

- Fix a service that needs the network and a database:

```ini
[Unit]
Description=Payroll API
Wants=network-online.target
After=network-online.target
Requires=postgresql.service
After=postgresql.service
```

- Look at how a boot ordered a unit:

```bash
systemd-analyze critical-chain myapp.service
```

- Find a cycle in the journal:

```bash
journalctl -b | grep -i "ordering cycle"
```

- Check a unit file for mistakes before you restart anything:

```bash
systemd-analyze verify /etc/systemd/system/myapp.service
```

### Common mistakes
- Using `Requires=` and assuming it orders units. Add `After=` as well.
- Using `After=network.target` for a service that needs a working address. Use `network-online.target`, and add `Wants=` for it too.
- Using `Requires=` for something optional. A failed optional dependency then takes your service down. Use `Wants=`.
- Creating a cycle by making two units each ordered after the other. Draw the dependency on paper before adding more lines.

### Key terms
- **Requires= / Wants=**: pull another unit in; hard and soft forms.
- **After= / Before=**: set the start order only.
- **BindsTo= / PartOf=**: tie a unit's lifetime to another unit.
- **network-online.target**: reached when the system considers the network usable.
- **Ordering cycle**: a loop in ordering rules that systemd has to break.

## Lesson 3: Drop-ins, systemctl cat and vendor units

Packages ship unit files. You should change their behaviour without editing them, so that updates do not undo your work and so that others can see what you changed.

### Key ideas
- A **vendor unit** is the file a package installs, normally under `/usr/lib/systemd/system/` (or `/lib/systemd/system/` on older Debian layouts). Do not edit it.
- A **drop-in** is a small `.conf` file in a directory named after the unit with `.d` added, for example `/etc/systemd/system/nginx.service.d/override.conf`. systemd reads the vendor file first, then every drop-in in alphabetical order, so later settings win.
- `sudo systemctl edit nginx` creates and opens `override.conf` for you and runs the reload when you save. `systemctl edit --full nginx` copies the whole unit into `/etc/systemd/system/` and lets you change it as a replacement.
- Many settings are lists, such as `ExecStart=`. To replace one in a drop-in, first clear it with an empty assignment (`ExecStart=`) and then set the new value. Without the empty line, systemd refuses a service with two `ExecStart=` lines (unless the type is `oneshot`).
- `systemctl cat` prints the vendor file together with every drop-in, with a comment line before each showing the path. It shows what systemd will really use.
- `systemctl revert` removes your overrides and returns to the vendor unit.
- `systemctl show -p` prints the values systemd settled on, including defaults you never wrote.
- Precedence order: files in `/etc/systemd/system/` win over `/run/systemd/system/`, which win over `/usr/lib/systemd/system/`.

### In practice
- Show the full picture of a unit, including overrides:

```bash
systemctl cat myapp.service
systemctl status myapp.service
```

- Add a restart policy and an environment variable with a drop-in:

```bash
sudo systemctl edit myapp.service
```

```ini
[Service]
Restart=on-failure
RestartSec=5
Environment=APP_ENV=production
```

- Replace the command the vendor unit runs:

```ini
[Service]
ExecStart=
ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf
```

- Check the effective value and then undo the change:

```bash
systemctl show -p ExecStart,Restart myapp.service
sudo systemctl revert myapp.service
```

- Find units that have drop-ins or modified files:

```bash
systemd-delta --type=extended,overridden
```

### Common mistakes
- Editing the file under `/usr/lib/systemd/system/` and losing the change at the next package update.
- Putting a drop-in in the wrong directory. The directory name must match the unit name exactly, plus `.d`.
- Forgetting the empty `ExecStart=` line, then seeing "more than one ExecStart= setting" errors.
- Editing a drop-in by hand and forgetting `daemon-reload`. `systemctl edit` does this for you; a text editor does not.
- Debugging from the vendor file alone. Run `systemctl cat` so you also see what overrides it.

### Key terms
- **Vendor unit**: the unit file shipped by the package.
- **Drop-in**: a `.conf` file in `<unit>.d/` that adds to or overrides a unit.
- **systemctl edit**: creates a drop-in and reloads systemd.
- **systemctl cat**: prints a unit and all its drop-ins.
- **systemctl revert**: removes local overrides.

## Lesson 4: Sandboxing a service with systemd

Most services need far less access than they have by default. systemd can restrict a service with a few lines of configuration, with no container or extra software.

### Key ideas
- A service started by systemd normally runs as the user named in `User=`, but can still see most of the filesystem and use most system calls. Sandbox options reduce that.
- `User=` and `Group=` run the service as an unprivileged account. `DynamicUser=yes` creates a temporary account for the service's lifetime.
- `NoNewPrivileges=yes` stops the service and its children from gaining more privileges, for example through setuid programs.
- `ProtectSystem=` makes parts of the filesystem read-only for the service: `full` makes `/usr`, `/boot` and `/etc` read-only, and `strict` makes almost the whole filesystem read-only. `ReadWritePaths=` then lists the places the service may write.
- `ProtectHome=yes` hides `/home`, `/root` and `/run/user`. `PrivateTmp=yes` gives the service its own `/tmp`. `PrivateDevices=yes` hides most device files.
- `CapabilityBoundingSet=` limits Linux capabilities. For example, a web server that only needs to bind a low port can keep just `CAP_NET_BIND_SERVICE`.
- `RestrictAddressFamilies=` and `SystemCallFilter=` limit which sockets and system calls the service may use.
- Resource limits belong here too: `MemoryMax=`, `CPUQuota=` and `TasksMax=` use cgroups to stop one service from taking the whole machine.
- These controls limit the damage if a service is compromised. They do not replace patching or good configuration.

### In practice
- Score a service's exposure. The tool rates each setting and prints an overall figure, a guide rather than a pass or fail:

```bash
systemd-analyze security myapp.service
```

- A hardening drop-in for a web API that only writes to its own directory:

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

- Apply and test it. A failure at once usually means the service tried to write somewhere you made read-only:

```bash
sudo systemctl daemon-reload
sudo systemctl restart myapp.service
journalctl -u myapp.service -n 20 --no-pager
```

- Try an option on a command without writing a unit:

```bash
sudo systemd-run --pty -p ProtectSystem=strict -p PrivateTmp=yes /bin/bash
```

### Common mistakes
- Turning on every option at once, then not knowing which one broke the service. Add a few at a time and test after each.
- Setting `ProtectSystem=strict` and forgetting `ReadWritePaths=` for the log, cache or data directory. Look for "read-only file system" errors.
- Treating a good `systemd-analyze security` score as proof that the service is safe.
- Running a service as root because it "needs" a low port. Use a capability or socket activation instead.
- Setting `MemoryMax=` too low and having the kernel kill the service. Look at real usage first.

### Key terms
- **Sandboxing**: restricting what a process can see and do.
- **ProtectSystem= / ProtectHome=**: make parts of the filesystem read-only or invisible.
- **PrivateTmp=**: give a service its own `/tmp`.
- **Capability**: one slice of root's power, such as binding a low port.
- **systemd-analyze security**: scores a unit's exposure.

## Lesson 5: Boot analysis with systemd-analyze

When a server takes minutes to boot, guessing wastes time. systemd records how long each unit took and what it waited for, and `systemd-analyze` reads it back.

### Key ideas
- A boot has stages: firmware, boot loader, kernel, initrd (on systems that use one), and then userspace, which is systemd starting units. `systemd-analyze` splits the total time along these lines.
- `systemd-analyze blame` lists units by how long each took to initialise. A long time does not always mean a problem: a unit may have waited for another one.
- `systemd-analyze critical-chain` shows the chain of units that decided the boot time. The `@` figure is when a unit became active, and the `+` figure is how long it took. This is usually the more useful view.
- `systemd-analyze plot > boot.svg` writes a timeline chart you can open in a browser.
- Typical slow boot causes are a mount that waits for a missing disk (a bad `/etc/fstab` entry with no `nofail`), `network-online.target` waiting for an interface that never gets an address, a service with a long start timeout, or a unit that waits on DNS.
- A unit that waits for a timeout, such as 90 seconds, often points at a dependency that never became ready.
- `systemd-analyze verify` finds mistakes in unit files, and `journalctl -b` shows everything logged in the current boot. `journalctl -b -1` shows the previous one when the journal is persistent.

### In practice
- Get the headline figure and the slowest units:

```bash
systemd-analyze
systemd-analyze blame | head -10
```

- See what held up the boot:

```bash
systemd-analyze critical-chain
systemd-analyze critical-chain multi-user.target
```

- Save a timeline to look at:

```bash
systemd-analyze plot > /tmp/boot.svg
```

- Find the cause of a slow unit by reading its log for that boot:

```bash
journalctl -b -u systemd-networkd-wait-online.service
```

- A mount that blocks boot when its disk is missing. Add `nofail` and a short timeout so the boot goes on:

```text
/dev/sdb1  /data  ext4  defaults,nofail,x-systemd.device-timeout=10s  0  2
```

### Common mistakes
- Reading `blame` as a list of faults. A unit near the top may simply have waited. Check `critical-chain`.
- Disabling a unit to speed up boot without knowing what depends on it. Run `systemctl list-dependencies --reverse` first.
- Ignoring a single long timeout. A fixed 90 second delay usually means something never became ready.
- Looking only at the userspace figure when the time is lost in firmware or the kernel.
- Editing `/etc/fstab` without testing. Run `sudo mount -a` and fix errors before rebooting.

### Key terms
- **systemd-analyze blame**: lists units by initialisation time.
- **Critical chain**: the sequence of units that set the boot time.
- **systemd-analyze plot**: writes a boot timeline as SVG.
- **nofail**: an fstab option that lets boot continue if the mount fails.
- **Timeout**: how long systemd waits before giving up on a unit.
