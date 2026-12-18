# Module 17: Logging and Log Management

Logs are how you find out what a server did and why. When a service fails, a user says they were locked out, or security asks who tried to log in, the answer is in a log. When `/var` fills up, the cause is usually a log too. In this module you learn where logs live and what they contain, how to query the systemd journal with `journalctl`, how rsyslog sorts messages by facility and priority, how to rotate logs with `logrotate`, and how to forward logs to a central server.

## Lesson 1: Where logs live and what they contain

Logs come from the kernel, from services and from the login system. Knowing where each kind goes saves time.

### Key ideas
- Traditional logs are plain text files under `/var/log`. Anyone can read them with the tools from module 8 (`less`, `grep`, `tail`), but most need root.
- Common files: `/var/log/messages` (general system messages on RHEL), `/var/log/syslog` (the same on Debian and Ubuntu), `/var/log/auth.log` (logins and `sudo` on Debian and Ubuntu), `/var/log/secure` (the same on RHEL), `/var/log/dmesg` and `/var/log/kern.log` (kernel), and `/var/log/dpkg.log` or `/var/log/dnf.log` (package changes).
- Services often keep their own folders, such as `/var/log/nginx/` with `access.log` and `error.log`.
- `/var/log/wtmp` and `/var/log/btmp` hold successful and failed logins in binary form. Read them with `last` and `lastb`, not with `cat`.
- systemd also runs **journald**, which collects all service output and system messages into a structured journal. On many systems both exist: journald collects, and rsyslog writes the text files.
- By default the journal on many distributions is stored in `/run/log/journal` and is lost at reboot. It is kept across reboots only if `/var/log/journal` exists or `Storage=persistent` is set in `/etc/systemd/journald.conf`.
- A log line normally has a timestamp, the host name, the program and PID, and the message. Read the time first: it tells you whether the entry relates to your problem.
- Logs can contain sensitive data, such as user names and IP addresses. Treat them as controlled data.

### In practice
- See what is in the log folder, biggest last:

```bash
ls -lhS /var/log | tail
sudo du -sh /var/log
```

- Read the end of a log, and follow it live:

```bash
sudo tail -n 50 /var/log/auth.log
sudo tail -f /var/log/syslog
```

- See who logged in, and failed logins:

```bash
last -n 10
sudo lastb -n 10
```

- Search a log for one word:

```bash
sudo grep -i "failed password" /var/log/auth.log | tail
```

On RHEL, use `/var/log/secure` instead of `/var/log/auth.log`.

### Common mistakes
- Looking in the wrong file for the distribution, for example `auth.log` on RHEL.
- Using `cat` on a very large log, instead of `tail`, `less` or `grep`.
- Assuming the journal survives a reboot when it is only held in memory.
- Deleting a log file that a running service still has open. The space is not freed, and the service keeps writing to a file you can no longer see.

### Key terms
- **/var/log**: the standard directory for log files.
- **journald**: the systemd service that collects logs into the journal.
- **syslog**: the traditional logging protocol and the text files it produces.
- **auth log**: the log of logins and privilege use.
- **Persistent journal**: a journal stored on disk that survives reboots.

## Lesson 2: Querying the journal with journalctl

`journalctl` reads the journal and can filter by service, time and severity much faster than searching text.

### Key ideas
- `journalctl` on its own shows the whole journal, oldest first, in a pager. Reading it unfiltered is rarely useful, so you filter.
- `-u <unit>` shows one service. `-b` shows the current boot, and `-b -1` the previous one. `--list-boots` shows what is available.
- `--since` and `--until` take times such as `"2026-12-15 08:00"`, `yesterday`, `"1 hour ago"` and `"24 hours ago"`.
- `-p` filters by priority and shows that level and everything more severe: `-p err` gives errors, critical and worse.
- `-f` follows new entries, like `tail -f`. `-n 50` shows the last 50 lines. `-r` reverses the order.
- `-k` shows kernel messages only. `_UID=` and `_COMM=` style fields filter by user or program, for example `_COMM=sshd`.
- `-o json` or `-o short-iso` change the output format, which helps when you pipe it into other tools.
- Reading the whole system journal usually needs root, or membership of the `systemd-journal` or `adm` group.
- `journalctl --disk-usage` shows how much space the journal uses, and `--vacuum-size=` or `--vacuum-time=` trims it.

### In practice
- Show why a service failed to start:

```bash
sudo journalctl -u nginx --since "1 hour ago"
sudo journalctl -xeu nginx
```

- Show only errors from the current boot:

```bash
sudo journalctl -b -p err
```

- Follow a service live while you test:

```bash
sudo journalctl -fu sshd
```

- Find failed SSH logins in the last 24 hours (the unit is `ssh` on Debian and Ubuntu, `sshd` on RHEL):

```bash
sudo journalctl -u sshd --since "24 hours ago" | grep "Failed password"
```

- Check and trim the journal size:

```bash
journalctl --disk-usage
sudo journalctl --vacuum-time=14d
```

### Common mistakes
- Forgetting `sudo`, then seeing only your own entries or a note that some are hidden.
- Using the wrong unit name, such as `sshd` on Ubuntu where it is `ssh`.
- Using `-p err` and expecting only entries of exactly that level. It includes everything worse too.
- Forgetting `--no-pager` when piping or scripting. Use `journalctl --no-pager` or pipe the output, which also turns the pager off.

### Key terms
- **journalctl**: the command that reads the systemd journal.
- **Unit filter (-u)**: limits output to one systemd unit.
- **Boot (-b)**: limits output to one boot of the machine.
- **Priority**: the severity of a message, from emerg to debug.
- **Vacuum**: remove old journal entries to free space.

## Lesson 3: rsyslog and facilities and priorities

rsyslog is the traditional syslog daemon. It receives messages and decides which file or remote host each one goes to.

### Key ideas
- Every syslog message carries a **facility** (what kind of program sent it) and a **priority** or severity (how serious it is).
- Common facilities: `auth` and `authpriv` (logins and security), `cron`, `daemon`, `kern`, `mail`, `syslog`, `user`, and `local0` to `local7`, which are free for your own applications.
- The priorities, from most to least severe, are `emerg` (0), `alert` (1), `crit` (2), `err` (3), `warning` (4), `notice` (5), `info` (6) and `debug` (7). A rule for a priority matches that level and everything more severe.
- The configuration is `/etc/rsyslog.conf` plus files in `/etc/rsyslog.d/`. A classic rule is `facility.priority  action`, for example `authpriv.*  /var/log/secure`.
- A `-` in front of a file name (older syntax) allowed unsynced writes. A `*` means all, and `none` excludes a facility.
- rsyslog receives messages from the journal on systemd systems, and applications can send their own with `logger`.
- After changing the configuration, check it with `rsyslogd -N1` and restart the service with `systemctl restart rsyslog`.
- Not every system has rsyslog installed. Some minimal and newer installs rely on the journal only.

### In practice
- See which rules write where:

```bash
grep -vE '^\s*(#|$)' /etc/rsyslog.conf
ls /etc/rsyslog.d/
```

- Send a test message and find it:

```bash
logger -p local0.notice -t drilltest "hello from the drill"
sudo journalctl -t drilltest -n 1
```

- Add a rule that writes everything from `local0` to its own file, then check and apply it:

```bash
echo 'local0.*    /var/log/myapp.log' | sudo tee /etc/rsyslog.d/30-myapp.conf
sudo rsyslogd -N1
sudo systemctl restart rsyslog
logger -p local0.info -t myapp "app started"
sudo tail -n 2 /var/log/myapp.log
```

### Common mistakes
- Reading `authpriv.info` as "only info". It means info and everything more severe.
- Putting a typo in a config file and restarting without checking. Run `rsyslogd -N1` first.
- Expecting a new log file to be created with the right owner and permissions. The service account that writes it must be allowed to.
- Forgetting that a new log file also needs a rotation rule, or it will grow without limit.

### Key terms
- **rsyslog**: a syslog daemon that filters and routes messages.
- **Facility**: the category of program that produced a message.
- **Priority (severity)**: how serious the message is, from 0 to 7.
- **logger**: a command that writes a message to syslog.
- **Selector**: the `facility.priority` part of a rule.

## Lesson 4: Rotating logs with logrotate

Logs that are never rotated will eventually fill the disk. `logrotate` renames, compresses and removes old logs on a schedule.

### Key ideas
- `logrotate` is a program that runs once a day, started by a systemd timer (`logrotate.timer`) or by cron, depending on the distribution.
- The main file is `/etc/logrotate.conf`, which sets defaults and includes `/etc/logrotate.d/`. Each package or application usually adds its own file there.
- A rule starts with the log path and has settings in braces. Common settings: `daily`, `weekly` or `monthly`; `rotate 7` (keep seven old copies); `compress`; `delaycompress`; `missingok`; `notifempty`; and `maxsize` or `size` to rotate by size.
- `create 0640 owner group` makes a new empty log after rotating. `copytruncate` instead copies the file and empties the original, for programs that cannot reopen their log; a few lines can be lost in between.
- `postrotate` and `endscript` hold a command that runs after rotating, usually a `reload` so the service starts writing to the new file.
- The configuration is checked with a debug run: `logrotate -d <file>` shows what would happen and changes nothing. `logrotate -f <file>` forces a rotation.
- The record of the last rotation of each file is kept in `/var/lib/logrotate/status` (or `/var/lib/logrotate.status` on some systems).
- Find the files that are filling the disk with `du`,.

### In practice
- Find the largest log files:

```bash
sudo du -ah /var/log | sort -rh | head -10
```

- Write a rotation rule for an application log:

```bash
sudo tee /etc/logrotate.d/myapp > /dev/null <<'EOF'
/var/log/myapp.log {
    weekly
    rotate 8
    compress
    delaycompress
    missingok
    notifempty
    create 0640 root adm
    postrotate
        systemctl reload rsyslog > /dev/null 2>&1 || true
    endscript
}
EOF
```

- Test it without changing anything, then force one run:

```bash
sudo logrotate -d /etc/logrotate.d/myapp
sudo logrotate -f /etc/logrotate.d/myapp
ls -l /var/log/myapp.log*
```

- Check the journal's disk use separately, since it is not handled by logrotate:

```bash
journalctl --disk-usage
```

### Common mistakes
- Writing a rule and never testing it with `-d`.
- Forgetting the `postrotate` reload, so a service keeps writing to the old, renamed file.
- Using `copytruncate` for everything. Use it only when the program cannot reopen its log.
- Setting `rotate` too high on a busy log, so the rotated copies still fill the disk.
- Deleting a huge log with `rm` while a service holds it open. Empty it with `truncate -s 0 <file>` instead.

### Key terms
- **Log rotation**: renaming, compressing and removing old logs on a schedule.
- **logrotate**: the program that rotates logs.
- **copytruncate**: copy the log and then empty the original in place.
- **postrotate**: a script that runs after rotation.
- **Retention**: how long old logs are kept.

## Lesson 5: Forwarding logs to a central server

On one server, logs can be lost if the server fails or an intruder erases them. Central logging keeps a copy elsewhere.

{{visual:log-ship-and-page}}

### Key ideas
- A **central log server** receives logs from many hosts. It gives one place to search, a copy that survives a failed machine, and a record that an attacker on a compromised host cannot easily change.
- With rsyslog, the legacy syntax `@host:port` forwards over UDP and `@@host:port` over TCP. TCP is preferred, because UDP drops messages silently.
- The standard syslog port is 514, over UDP and TCP. For encrypted transport, rsyslog supports TLS, usually on port 6514.
- A forwarding rule can send everything, or only some facilities, such as `authpriv.*`.
- A server must be set to listen. In rsyslog this means loading the TCP input module (`imtcp`) and setting a port, and allowing that port through the firewall.
- Use a queue on the client so messages are not lost while the central server is down. An action queue is set with parameters such as `queue.type="LinkedList"`, `queue.filename="fwd"` and `action.resumeRetryCount="-1"` on the forwarding action.
- systemd has `systemd-journal-remote` and `systemd-journal-upload` for forwarding the journal itself. Many sites instead use the rsyslog route or an agent from a log platform.
- Keep clocks synchronised on every host (`chronyd`), or logs from different machines cannot be put in order.

### In practice
- On the client, add a forwarding rule over TCP and apply it:

```bash
echo '*.* action(type="omfwd" target="loghost.example.com" port="514" protocol="tcp")' \
  | sudo tee /etc/rsyslog.d/90-forward.conf
sudo rsyslogd -N1
sudo systemctl restart rsyslog
```

- Send a test message and confirm a connection to the log server exists:

```bash
logger -t forwardtest "test from $(hostname)"
sudo ss -tn | grep ':514'
```

- On the server, receive TCP syslog (for example in `/etc/rsyslog.d/10-receive.conf`):

```text
module(load="imtcp")
input(type="imtcp" port="514")
```

- Confirm that clocks agree:

```bash
timedatectl
chronyc tracking
```

### Common mistakes
- Forwarding over UDP and trusting that nothing is lost.
- Opening port 514 to the whole network, so anyone can send fake log lines. Limit it to known hosts.
- Forwarding logs that include passwords or personal data without thinking about who can read them at the other end.
- Skipping time synchronisation, so the central log is out of order.

### Key terms
- **Central logging**: collecting logs from many hosts on one server.
- **Log forwarding**: sending log messages to another host.
- **Syslog port 514**: the standard port for syslog traffic.
- **TLS**: encryption for log traffic in transit.
- **Queue**: a buffer that holds messages while the destination is unreachable.

## Lesson 6: Persistent journal, vacuuming and filtering under pressure

A journal that vanishes at reboot, or fills the disk, fails you at the worst moment. This lesson makes the journal survive restarts, keeps its size under control, and shows how to find the one line that matters during an incident.

### Key ideas
- The `Storage=` setting in `/etc/systemd/journald.conf` decides where the journal lives. `volatile` keeps it in `/run/log/journal`, which is lost at reboot. `persistent` keeps it in `/var/log/journal`. `auto`, the default, is persistent only if `/var/log/journal` already exists. `none` drops stored logs.
- Many distributions, including RHEL, do not create `/var/log/journal` by default, so logs from before the last reboot are gone. Check on your own system rather than assuming.
- Size is limited by `SystemMaxUse=` (a ceiling for the persistent journal), `SystemKeepFree=` (space to leave free on the file system) and `MaxRetentionSec=` (maximum age). Journald applies them as it writes. By default the ceiling is 10% of the file system, capped at 4 GiB.
- **Vacuuming** removes old archived journal files on demand: `--vacuum-size=`, `--vacuum-time=` or `--vacuum-files=`. It only deletes archived files, never the active one.
- Under pressure, narrow the output before reading it: a boot, a unit, a priority range, a time window, or a text pattern. A narrow query finds the cause faster than scrolling.
- `journalctl --verify` checks the journal files for corruption.

### In practice
- Check how much space the journal uses and whether it is persistent:

```bash
journalctl --disk-usage
ls -d /var/log/journal
journalctl --list-boots
```

- Make the journal persistent and apply it:

```bash
sudo mkdir -p /var/log/journal
sudo systemd-tmpfiles --create --prefix /var/log/journal
sudo systemctl restart systemd-journald
```

- Cap the size with a drop-in file, then restart journald:

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=500M\nMaxRetentionSec=1month\n' \
  | sudo tee /etc/systemd/journald.conf.d/size.conf
sudo systemctl restart systemd-journald
```

- Reclaim space right now:

```bash
sudo journalctl --vacuum-size=200M
sudo journalctl --vacuum-time=2weeks
```

- Filter during an incident:

```bash
journalctl -b -1 -p err --no-pager        # errors from the previous boot
journalctl -u nginx --since "1 hour ago"  # one service, last hour
journalctl -p warning..err -k             # kernel messages, warning to error
journalctl -g 'timed out' -b              # lines matching a pattern, this boot
```

### Common mistakes
- Asking for the previous boot (`-b -1`) on a system whose journal is volatile, then concluding nothing was logged.
- Deleting files in `/var/log/journal` by hand instead of using `--vacuum-*`, or setting a limit and forgetting to restart journald.
- Setting `SystemMaxUse=` so low that a burst of messages rotates away the evidence before anyone looks.
- Reading unfiltered output with `less` during an outage instead of narrowing by unit, priority and time first.

### Key terms
- **Persistent journal**: a journal stored in `/var/log/journal` that survives reboots.
- **Volatile journal**: a journal kept in `/run/log/journal` that is lost at reboot.
- **Vacuuming**: deleting old archived journal files by size, age or count.
- **SystemMaxUse**: the setting that caps disk space used by the persistent journal.
- **Priority range**: a `-p` filter such as `warning..err` that selects several log levels.
