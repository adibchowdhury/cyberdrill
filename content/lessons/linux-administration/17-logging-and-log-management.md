# Module 17: Logging and Log Management

Logs are how you find out what a server did and why. When a service fails, a user says they were locked out, or security asks who tried to log in, the answer is in a log. When `/var` fills up, the cause is usually a log too. In this module you learn where logs live and what they contain, how to query the systemd journal with `journalctl`, how rsyslog sorts messages by facility and priority, how to rotate logs with `logrotate`, and how to forward logs to a central server.

## Lesson 1: Where logs live and what they contain

Suppose a user tells you, "I could not log in to the app server at about ten past nine this morning." You cannot ask the server what happened, but it kept a diary. Every login attempt, every service that crashed and every kernel complaint was written down somewhere, and your job is to know where to look. This lesson maps out where logs are kept on a Linux server, what each kind contains, and how to read a log line, so that the next time someone describes a problem you know which file to open first.

### Two systems that both keep logs

Linux has two logging systems, and most servers run both. The older one is **syslog**, a standard way for programs to send short text messages to a daemon, which writes them to plain text files under `/var/log`. The newer one belongs to systemd: **journald**, which collects everything that services print, plus kernel and system messages, into a structured journal stored in a binary format. You read the journal with `journalctl`, which the next lesson teaches.

On many servers the two cooperate. journald collects the messages, and a syslog daemon called rsyslog (lesson 3) receives a copy and writes the familiar text files. That is why you can often find the same event in both places. The text files are easy to read with the tools from module 8, such as `less`, `grep` and `tail`, while the journal is easier to filter by service and time. Knowing both means that you are never stuck when one is missing: some minimal installations have no rsyslog and keep logs only in the journal.

### The files in /var/log

The standard directory for text logs is `/var/log`. Most files there are readable only by root or by a group such as `adm`, because logs can reveal sensitive details, so you normally use `sudo`. The file names differ between the two main distribution families, which is a common source of confusion:

| What it records | Debian and Ubuntu | RHEL family |
| --- | --- | --- |
| General system messages | `/var/log/syslog` | `/var/log/messages` |
| Logins, `sudo` and authentication | `/var/log/auth.log` | `/var/log/secure` |
| Kernel messages | `/var/log/kern.log` | `/var/log/dmesg` and the journal |
| Package changes | `/var/log/dpkg.log`, `/var/log/apt/` | `/var/log/dnf.log` |

Services often keep logs of their own in a folder named after them. nginx, for example, writes `/var/log/nginx/access.log`, one line for every request it served, and `/var/log/nginx/error.log`, which records its problems. When you are troubleshooting one application, its own log is usually more detailed than the general system log.

Two special files record logins in a binary format: `/var/log/wtmp` holds successful logins and `/var/log/btmp` holds failed ones. Do not open them with `cat`, which prints garbage. Use `last` to list successful logins and reboots, and `sudo lastb` to list failed attempts.

### Anatomy of a log line

A line in a syslog-style file has a regular shape. Here is an example from `/var/log/auth.log` on a server called `app01`:

```
Dec 23 09:10:42 app01 sshd[2214]: Failed password for invalid user admin from 198.51.100.7 port 51132 ssh2
```

Read it left to right. The **timestamp** says when it happened. `app01` is the host that wrote it, which matters once logs from many servers are collected together. `sshd[2214]` is the program and its process ID. The rest is the message, which here says that someone tried the user name `admin` from the address 198.51.100.7 and was refused. Always read the time first: an error from last week has nothing to do with the outage you are investigating today.

Lines written by services are not always in this format. A web server's access log has its own layout, and an application may print stack traces across many lines. Look at the first few lines of an unfamiliar log to learn its layout before you search it.

### Does the journal survive a reboot?

This question catches people out. By default journald stores its data in `/var/log/journal` only if that directory exists, and otherwise keeps it in memory under `/run/log/journal`, which is erased at reboot. Ubuntu creates the directory, so its journal persists. RHEL does not create it by default, so its journal is empty after every reboot, unless someone has set `Storage=persistent` in `/etc/systemd/journald.conf`. If you are investigating a crash that ended in a reboot and the evidence is not there, this is the first thing to check. Lesson 6 shows how to make the journal persistent.

### Handle logs with care

Logs contain user names, IP addresses and sometimes much more, such as the text of an error that included a customer's email address. Treat them as controlled data: do not paste them into public places, and limit who can read them. Equally, you should not delete them carelessly, since they are evidence of what happened. A practical rule: before you clear, move or shorten a log on a production server, copy what you need to somewhere safe and note in the ticket what you did and why. Many organisations also have retention rules that say how long certain logs, such as authentication records, must be kept, so ask before you shorten them.

### In practice

- See which files in the log folder are biggest, and how much space the folder uses:

```bash
ls -lhS /var/log | head
sudo du -sh /var/log
```

- Read the end of a log, and follow it live while you reproduce a problem:

```bash
sudo tail -n 50 /var/log/auth.log
sudo tail -f /var/log/syslog
```

- See who logged in recently, and who failed to:

```bash
last -n 10
sudo lastb -n 10
```

- Search a log for one phrase and show the most recent matches:

```bash
sudo grep -i "failed password" /var/log/auth.log | tail
```

On RHEL, use `/var/log/secure` instead of `/var/log/auth.log`.

### Common mistakes

- Looking in the wrong file for the distribution, for example `auth.log` on RHEL.
- Using `cat` on a very large log, instead of `tail`, `less` or `grep`.
- Assuming the journal survives a reboot when it is only held in memory.
- Deleting a log file that a running service still has open. The space is not freed, and the service keeps writing to a file you can no longer see.

### Key ideas

- Text logs live under `/var/log`; the journal is collected by journald.
- File names differ by family: `syslog` or `messages`, `auth.log` or `secure`.
- `last` and `lastb` read the binary login records.
- A log line has a timestamp, host, program, process ID and message; read the time first.
- The journal is kept across reboots only if `/var/log/journal` exists or `Storage=persistent` is set.
- Logs are sensitive data.

### Key terms

- **/var/log**: the standard directory for log files.
- **journald**: the systemd service that collects logs into the journal.
- **syslog**: the traditional logging protocol and the text files it produces.
- **auth log**: the log of logins and privilege use.
- **Persistent journal**: a journal stored on disk that survives reboots.

## Lesson 2: Querying the journal with journalctl

On a busy server the journal holds millions of entries from dozens of services. If you run `journalctl` with no options, you get all of them, oldest first, in a pager, which is no use when the question is "why did nginx fail to start five minutes ago?". The skill of `journalctl` is filtering: asking for exactly the unit, the time window and the severity you care about. This lesson teaches the filters in the order you would use them during a real problem on `app01`, and shows how to read the result.

### Start with a unit and a time

The most useful filter is the unit. `journalctl -u nginx` shows only entries from the `nginx` service, and you can name the unit with or without the `.service` suffix. Combine it with a time window using `--since` and `--until`. These accept clock times such as `"2026-12-23 09:00"` as well as natural phrases such as `yesterday`, `"1 hour ago"` and `"24 hours ago"`. `sudo journalctl -u nginx --since "1 hour ago"` is the command you will type most often.

Unit names differ between distributions. The SSH daemon is `ssh` on Debian and Ubuntu and `sshd` on RHEL. If a unit name returns nothing, check it with `systemctl list-units --type=service`.

When you are chasing a service that failed to start, add `-x`, `-e` and `-u` together as `journalctl -xeu nginx`. The `-e` jumps to the end of the output, where the newest lines are, and `-x` adds short explanatory help text for some well-known messages. Together they take you straight to the failure.

### Choosing a boot

The journal covers more than one boot if it is persistent. `-b` limits output to the current boot, and `-b -1` selects the previous one, which is the right choice when the server crashed and was rebooted. `journalctl --list-boots` shows which boots are recorded, with the date range of each. If it lists only one, the journal is not persistent, as lesson 1 warned, and the previous boot's evidence is gone. Each boot has an index (0 is the current one, -1 the one before) and a long identifier, and you can pass the identifier to `-b` instead of the number. The date range printed beside each boot helps you pick the one that covers the time of the incident, which matters when the server has rebooted several times.

### Filtering by severity

Every journal entry has a priority from 0 (`emerg`) to 7 (`debug`); lesson 3 lists them all. `-p err` shows errors and everything more severe, namely critical, alert and emergency. It does not show only exactly `err`. To see a range, write it as `-p warning..err`. A quick way to see what went wrong since the last boot is `sudo journalctl -b -p err`, which is far shorter than the full journal and usually names the failing services. Do the same with `-p warning` when errors alone show nothing, because many programs report real trouble as a warning. Expect some noise at either level, since a healthy server logs the odd harmless error, so judge what you see by its timing: entries that appear just before the symptom began are the ones that matter.

### Following and shaping the output

`-f` follows the journal live, like `tail -f`, which is useful while you restart a service in another terminal and watch what it says. `-n 50` limits the output to the last 50 lines, and `-r` reverses the order so the newest line comes first. `-k` shows only kernel messages, the journal's version of the `dmesg` command. `-t name` filters by the identifier that a program used when logging, which is what the `logger -t` option sets in lesson 3. To search for text inside messages, `-g 'timed out'` selects lines matching a pattern.

The journal stores fields beside each message, and you can filter on those as well. `_COMM=sshd` selects entries from processes named `sshd`, and `_UID=1000` those from one user. Run `journalctl -o verbose -n 1` to see every field of a single entry.

If you need to hand the output to another tool, change its format. `-o short-iso` prints unambiguous timestamps, and `-o json` prints one JSON object per entry. When you pipe the output of `journalctl`, the pager turns off by itself. In a script you can also add `--no-pager`.

### Permissions and size

Reading the whole system journal requires root, or membership of the `systemd-journal` group (on Debian and Ubuntu, the `adm` group also works). Without it, you see only your own entries and a note that others are hidden. Finally, the journal uses disk space. `journalctl --disk-usage` reports how much, and `--vacuum-time=14d` or `--vacuum-size=500M` deletes old entries until the limit is met. Lesson 6 explains how to set permanent limits. Trimming is safe for the running system, but it permanently removes the oldest entries, so if an investigation is under way, copy the evidence first with `journalctl -u nginx --since yesterday > /tmp/nginx-journal.txt` and keep the file somewhere protected.

### In practice

- Show why a service failed to start, from the last hour and then at the newest lines with explanations:

```bash
sudo journalctl -u nginx --since "1 hour ago"
sudo journalctl -xeu nginx
```

- Show only errors from the current boot:

```bash
sudo journalctl -b -p err
```

- Follow a service live while you test (the unit is `ssh` on Debian and Ubuntu):

```bash
sudo journalctl -fu sshd
```

- Find failed SSH logins in the last 24 hours:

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
- Forgetting `--no-pager` when scripting, which can leave a script waiting at the pager.

### Key ideas

- Filter first: `-u` for a service, `--since` and `--until` for time, `-b` for a boot, `-p` for severity.
- `-xeu <unit>` jumps to the end of a service's log with explanations.
- `-p err` means errors and worse; `-p warning..err` is an explicit range.
- `-f` follows, `-n` limits lines, `-r` reverses, `-k` shows the kernel, `-g` searches text.
- `-o short-iso` and `-o json` change the output format for other tools.
- `--disk-usage` and `--vacuum-*` show and trim the journal's size.

### Key terms

- **journalctl**: the command that reads the systemd journal.
- **Unit filter (-u)**: limits output to one systemd unit.
- **Boot (-b)**: limits output to one boot of the machine.
- **Priority**: the severity of a message, from emerg to debug.
- **Vacuum**: remove old journal entries to free space.

## Lesson 3: rsyslog and facilities and priorities

When many programs write messages at once, someone has to decide which message goes into which file, which should be sent to another server, and which should be ignored. On a traditional Linux system that someone is rsyslog. It is the reason `auth.log` or `secure` contains only login activity and not every line from every program. In this lesson you learn how a syslog message is labelled, how rsyslog's rules read those labels, and how to write one of your own so that an application's messages end up in a file you choose.

### What a syslog message carries

Every message sent to syslog carries two labels in addition to its text. The **facility** says what kind of program sent it. The **priority**, also called severity, says how serious it is. The two labels together are what rules match on.

The common facilities are `auth` and `authpriv` for logins and security, `cron` for scheduled jobs, `daemon` for system services, `kern` for the kernel, `mail` for mail software, `syslog` for syslog itself and `user` for ordinary programs. Eight more, `local0` to `local7`, are reserved for your own applications, which is how a team can send its app's messages to a separate file.

There are eight priorities, from most to least severe, numbered 0 to 7:

| Number | Name | Meaning |
| --- | --- | --- |
| 0 | `emerg` | System is unusable |
| 1 | `alert` | Act immediately |
| 2 | `crit` | Critical condition |
| 3 | `err` | Error |
| 4 | `warning` | Warning |
| 5 | `notice` | Normal but significant |
| 6 | `info` | Informational |
| 7 | `debug` | Debugging detail |

### How a rule reads

rsyslog's configuration is `/etc/rsyslog.conf` plus every file in `/etc/rsyslog.d/`, read in alphabetical order, which is why those files have numeric prefixes like `30-`. The classic rule has two parts: a **selector** and an action, separated by spaces, written as `facility.priority  action`. The selector `authpriv.*` means "any priority from the authpriv facility", and the action `/var/log/secure` means "append to that file". So `authpriv.*  /var/log/secure` puts all login-security messages into one file.

A selector matches the priority you name and everything more severe. `mail.warning` matches warnings, errors, critical messages and so on, but not notices or info. This is the same direction that `journalctl -p` uses, and it surprises people who read `info` as "only info". Use `=` to match one priority exactly, as in `mail.=info`. A `*` matches every facility or priority, and `none` excludes a facility. The Ubuntu default rule `*.*;auth,authpriv.none  -/var/log/syslog` therefore means "everything except authentication goes to syslog". A leading `-` before a file name told old versions of rsyslog not to flush after each line. You will still see it in distribution files.

The action does not have to be a file. It can send the message to another server, which lesson 5 uses, or discard it.

### Where the messages come from

On a systemd server, programs usually log through the journal, and rsyslog gets a copy. On RHEL it reads the journal directly; on Debian and Ubuntu the journal forwards to the system's syslog socket that rsyslog listens on. Applications can also write to syslog on their own. The `logger` command does this from the shell, which is perfect for testing a rule: `logger -p local0.notice -t drilltest "hello"` sends one message with the facility `local0`, priority `notice` and the tag `drilltest`.

Not every machine has rsyslog. A minimal install may rely on the journal only, and then there are no text files in `/var/log` apart from the few that services write themselves. Check with `systemctl status rsyslog`.

### Changing the configuration safely

After you edit a rule, always run `sudo rsyslogd -N1`, which checks the configuration for errors and exits without changing anything. If you restart rsyslog with a typo in a rule, logging may stop, and you will not find out until you need the log. When the check passes, `sudo systemctl restart rsyslog` applies the change. Then test with `logger` and read the file, so that you prove the rule works instead of assuming it does. If the file does not appear, check three things in order: that the selector matches the facility and priority you sent, that rsyslog is running, and that the account rsyslog runs as is allowed to create files in that directory. The last one is the usual cause for a rule that looks right but writes nothing, and `journalctl -u rsyslog` shows the permission error.

Remember two things about the files rsyslog creates. They are owned by whichever account rsyslog runs as (on Ubuntu, a user named `syslog`), so a new log's ownership and permissions may need attention. And a new file also needs a rotation rule, which is the next lesson, or it will grow forever.

### In practice

- See which rules write where, with comments and empty lines removed:

```bash
grep -vE '^\s*(#|$)' /etc/rsyslog.conf
ls /etc/rsyslog.d/
```

- Send a test message and find it in the journal:

```bash
logger -p local0.notice -t drilltest "hello from the drill"
sudo journalctl -t drilltest -n 1
```

- Add a rule that writes everything from `local0` to its own file, check it, apply it and prove it works:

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

### Key ideas

- Each syslog message has a facility (the kind of sender) and a priority (0 to 7).
- A rule is `selector action`; a priority in a selector matches that level and everything more severe.
- `local0` to `local7` are for your own applications.
- Configuration is `/etc/rsyslog.conf` and `/etc/rsyslog.d/*.conf`, read in order.
- `logger` sends a test message, and `rsyslogd -N1` checks the configuration before you restart.
- New log files need correct ownership and a rotation rule.

### Key terms

- **rsyslog**: a syslog daemon that filters and routes messages.
- **Facility**: the category of program that produced a message.
- **Priority (severity)**: how serious the message is, from 0 to 7.
- **logger**: a command that writes a message to syslog.
- **Selector**: the `facility.priority` part of a rule.

## Lesson 4: Rotating logs with logrotate

A log file only ever grows. Last lesson you created `/var/log/myapp.log`, and an application that logs a few hundred lines a minute will add megabytes a day to it. Nobody notices until, one morning, `/var` is full, services cannot write, and the server misbehaves in confusing ways. **Log rotation** prevents this: on a schedule, the current log is renamed to an archive, a fresh empty log is started, old archives are compressed, and the oldest are deleted. This lesson explains how `logrotate` does it and how to write a rule that does it safely.

### What rotation does

Take `/var/log/myapp.log` and a rule that rotates weekly and keeps four copies. At the weekly run, logrotate renames `myapp.log` to `myapp.log.1`, creates a new empty `myapp.log`, and shifts older archives along: `.1` becomes `.2` (usually compressed as `.2.gz`), and so on. The archive past the keep limit is deleted. The disk use of that log is therefore bounded: roughly the size of five weeks of logging, instead of unlimited growth.

The program that does this is `logrotate`. It is not a daemon. It runs once a day, started by a systemd timer (`logrotate.timer`) or by cron on older setups, reads its configuration, and decides for each log whether it is due. You can check the schedule with `systemctl list-timers`.

### Where the rules live

The main file is `/etc/logrotate.conf`. It sets defaults for everything, such as `weekly` and `rotate 4`, and includes every file in `/etc/logrotate.d/`. Packages add their own file there when they install, so nginx, rsyslog and others arrive already covered. You add a file for your own application. A rule in a file under `/etc/logrotate.d/` replaces the defaults only for the settings it names, and anything it leaves out falls back to the defaults in `/etc/logrotate.conf`. To see which defaults apply to you, read that main file before you write a rule, so that you know whether `weekly` and `compress` are already on and you do not repeat or contradict them.

### Anatomy of a rule

A rule starts with the path of the log, followed by settings in braces. These are the ones you will use most:

| Setting | What it does |
| --- | --- |
| `daily`, `weekly`, `monthly` | How often to rotate |
| `size 100M` or `maxsize 100M` | Rotate when the log grows past a size (`maxsize` also respects the schedule) |
| `rotate 8` | Keep eight old copies, then delete the oldest |
| `compress`, `delaycompress` | Compress old logs; `delaycompress` waits one more cycle, which is safer if the program still writes to the newest archive |
| `missingok` | Do not complain if the log does not exist |
| `notifempty` | Skip rotation when the log is empty |
| `create 0640 owner group` | Make a new empty log with this mode and owner after rotating |

Settings can also be combined: `weekly` with `maxsize 500M` rotates every week, but sooner if the log grows past 500 MB before then. Pay attention to `create`. The new file must be writable by the account that writes the log. If rsyslog runs as the user `syslog`, as on Ubuntu, `create 0640 syslog adm` is right and `create 0640 root adm` would leave rsyslog unable to write after the first rotation.

### Telling the program about the new file

Renaming a file does not change which file a running program has open. A program that opened `myapp.log` keeps writing to the same file after it has become `myapp.log.1`, and the new empty log stays empty. Rotation therefore needs a step that makes the program reopen its log. The `postrotate` and `endscript` lines hold a command that runs after rotation, usually a `systemctl reload` for a service that reopens its files on reload. Without it, your carefully rotated logs stop receiving data.

Some programs cannot reopen their log at all. For these, `copytruncate` copies the log to an archive and then empties the original in place. It works with any program, but lines written between the copy and the truncation are lost, so use it only when nothing better is available.

### Permissions and tracking

If the log directory is writable by a group other than root, logrotate can refuse with an "insecure permissions" error and tell you to add a `su user group` line, which runs the rotation as that account. Distribution defaults already set this for `/var/log`. logrotate also remembers when it last rotated each file in a state file, so a log is not rotated twice in the same period. The built-in default is `/var/lib/logrotate.status`, and the `-s` option names another file. Distributions often change the default, for example to `/var/lib/logrotate/status`, so check the logrotate unit or cron job on your server to see which file it uses. If you restore a server from a backup or change the clock by a large amount, logrotate can decide that a rotation is not due when you expect one, and deleting the entry for that log from the state file, or forcing a run with `-f`, puts it right.

### Testing before you trust it

Never write a rule and walk away. `sudo logrotate -d /etc/logrotate.d/myapp` is a **debug** run: it reads the rule and prints exactly what it would do, but changes nothing. When it looks right, `sudo logrotate -f /etc/logrotate.d/myapp` forces a real rotation now, and `ls -l /var/log/myapp.log*` shows the result. In the debug output, look for the lines that say which log it is considering, whether it is due, and which commands it would run. If the output says "error: skipping" and names a permissions problem, fix that before relying on the rule. Run the real rotation once by hand like this, so that you see any failure while you are watching. The journal is not handled by logrotate, since journald has its own limits, which lesson 6 covers.

### In practice

- Find the largest files in `/var/log`:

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
    create 0640 syslog adm
    postrotate
        systemctl reload rsyslog > /dev/null 2>&1 || true
    endscript
}
EOF
```

This rule suits Ubuntu, where rsyslog writes as the user `syslog`. On RHEL, rsyslog runs as root, so use `create 0640 root root`.

- Test it without changing anything, then force one run:

```bash
sudo logrotate -d /etc/logrotate.d/myapp
sudo logrotate -f /etc/logrotate.d/myapp
ls -l /var/log/myapp.log*
```

- Check the journal's disk use separately:

```bash
journalctl --disk-usage
```

### Common mistakes

- Writing a rule and never testing it with `-d`.
- Forgetting the `postrotate` reload, so a service keeps writing to the old, renamed file.
- Using `copytruncate` for everything. Use it only when the program cannot reopen its log.
- Setting `rotate` too high on a busy log, so the rotated copies still fill the disk.
- Deleting a huge log with `rm` while a service holds it open. Empty it with `truncate -s 0 <file>` instead.

### Key ideas

- Rotation renames the log, starts a new one, compresses archives and deletes the oldest.
- logrotate runs daily from a timer or cron; rules live in `/etc/logrotate.conf` and `/etc/logrotate.d/`.
- The main settings are frequency, `rotate`, `compress`, `missingok`, `notifempty` and `create`.
- A program must reopen its log after rotation: use `postrotate`, or `copytruncate` as a last resort.
- `logrotate -d` tests a rule safely and `-f` forces a rotation.

### Key terms

- **Log rotation**: renaming, compressing and removing old logs on a schedule.
- **logrotate**: the program that rotates logs.
- **copytruncate**: copy the log and then empty the original in place.
- **postrotate**: a script that runs after rotation.
- **Retention**: how long old logs are kept.

## Lesson 5: Forwarding logs to a central server

Picture the worst night of an administrator's year: an attacker breaks into `app01`, and as one of their first actions deletes the logs that would show how they got in. Or the disk of the server fails and takes its logs with it. Logs kept only on the machine they describe are lost exactly when you need them most. Central logging solves this by copying each server's log messages to another machine as they are written. In this lesson you learn how forwarding works with rsyslog, how to choose a reliable transport, and what has to be in place on the receiving side.

### Why keep a second copy

A **central log server** receives logs from many hosts. That gives you three things. There is one place to search, instead of logging in to twenty servers. There is a copy that survives the failure of any single machine. And there is a record that an intruder on a compromised host cannot easily alter, since the copy lives on another machine with different access rules. The same stream can also drive alerts. Follow the diagram: web1 and app1 send log lines to a shipper (rsyslog), the lines are stored centrally in a searchable copy, an alert rule watches the stored logs for five or more errors in a minute, and when it triggers it pages the on-call phone.

{{visual:log-ship-alert}}

### Choosing UDP or TCP

Syslog traffic uses port 514. In rsyslog's older syntax, one `@` before the host means UDP and two, `@@`, means TCP, as in `@@loghost.example.com:514`. The difference is important. UDP sends each message without confirming that it arrived, so messages can be dropped silently when the network or the receiver is busy. TCP establishes a connection and retransmits what is lost. For anything you care about, use TCP. Newer configuration writes the same thing as an `action(type="omfwd" ...)` block, which also allows more options, and the practice section uses it.

Neither transport encrypts anything by itself, so log lines cross the network in clear text. For logs that include sensitive content, or links that cross untrusted networks, rsyslog can use TLS, normally on port 6514, which needs certificates on both sides and the `rsyslog-gnutls` package on Debian and Ubuntu.

### What to send

You can forward everything with `*.*`, or only what you need, such as `authpriv.*` to keep a central record of logins. Sending everything is simple, but it creates volume and may copy sensitive data to a place with a wider audience. Decide who can read the central server before you decide what to send there. A common compromise is to send authentication and system logs from every host, since those are what an investigator needs, and to keep high-volume application logs, such as web access logs, on a separate path or retained for a shorter time. Whatever you choose, write it down, because the people who later read the central server need to know which events it contains and which it does not.

### Setting up the receiver

The central server must be told to listen. In rsyslog that means loading the TCP input module and giving it a port, with the two lines shown in the practice section. The firewall on the central server must also allow that port, and you should allow it only from your own servers. A log port open to everyone lets anybody send fake lines, which can bury real events or trick an analyst. Remember that it needs log rotation and disk space too, since it now holds the logs of every server.

### Not losing messages while the server is down

If the central server restarts, or the network breaks, a client without a buffer simply loses the messages sent in that time. An **action queue** fixes this. By giving the forwarding action a queue, usually with parameters such as `queue.type="LinkedList"`, `queue.filename="fwd"` and `action.resumeRetryCount="-1"`, rsyslog stores messages on disk and keeps retrying until the receiver comes back. Setting the retry count to -1 means "retry forever".

systemd also has its own way to ship the journal, with `systemd-journal-upload` on the client and `systemd-journal-remote` on the receiver. Many sites prefer the rsyslog route, or an agent from a logging platform, but the idea is always the same.

### Clocks must agree

When logs from several hosts are merged, they are sorted by timestamp. If one server's clock is two minutes slow, its events appear in the wrong place in the story, and you may conclude that an effect came before its cause. Keep every host's clock synchronised with `chronyd`, and check with `timedatectl` and `chronyc tracking`. The first shows whether the system clock is synchronised and which time zone it uses, and the second shows how far the clock is from its time source. Using UTC on every server avoids a different mistake, where entries from servers in different time zones are compared as if they were in the same one.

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

The first command writes a message that should appear on the log server. The second lists established TCP connections and shows the one to port 514.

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

### Key ideas

- A central log server gives one place to search, a copy that survives failure and a record that is harder to tamper with.
- Use TCP, not UDP, to avoid silent loss; use TLS (port 6514) when logs cross untrusted networks.
- The receiver must load `imtcp`, listen on a port and have a firewall rule limited to your servers.
- An action queue on the client holds messages while the server is unreachable.
- Synchronised clocks are needed to put merged logs in order.

### Key terms

- **Central logging**: collecting logs from many hosts on one server.
- **Log forwarding**: sending log messages to another host.
- **Syslog port 514**: the standard port for syslog traffic.
- **TLS**: encryption for log traffic in transit.
- **Queue**: a buffer that holds messages while the destination is unreachable.

## Lesson 6: Persistent journal, vacuuming and filtering under pressure

A journal that vanishes at reboot, or fills the disk, fails you at the worst moment. Imagine `app01` crashes at night and reboots by itself. In the morning you run `journalctl -b -1` to read what happened before the crash, and the answer is "no entries": the journal was stored in memory and went with the reboot. Or imagine the opposite, where the journal has grown for a year and quietly filled the disk. This lesson makes the journal survive restarts, keeps its size under control, and shows how to find the one line that matters during an incident.

### Where the journal is stored

The `Storage=` setting in `/etc/systemd/journald.conf` decides where journald keeps its data. `volatile` keeps it in `/run/log/journal`, which lives in memory and is lost at reboot. `persistent` keeps it in `/var/log/journal` on disk. `auto`, the default, is persistent only if the directory `/var/log/journal` already exists, and volatile otherwise. `none` discards stored logs.

That default explains why systems differ. Ubuntu creates `/var/log/journal`, so its journal persists; RHEL does not, so it is volatile unless you change it. Do not assume: `ls -d /var/log/journal` tells you at once, and `journalctl --list-boots` shows how many boots the journal remembers. To make it persistent, create the directory, let systemd set its permissions, and restart journald, as shown below. From then on, the logs from before a reboot are available. This is a one-off change worth making on every server you build, because the cost is a little disk space and the benefit is evidence you would otherwise never have. It does not recover entries from reboots that already happened. Those are gone, so the sooner you set it up, the more history you will have on the day you need it.

### Limiting how big it grows

Left alone, a persistent journal limits itself. By default the ceiling is 10 percent of the file system, up to 4 GiB, and journald also tries to leave 15 percent of the disk free. You can set explicit limits, and on a small root file system you often should. `SystemMaxUse=` caps the disk space the persistent journal may use. `SystemKeepFree=` says how much space to leave free on the file system. `MaxRetentionSec=` removes entries older than a given age. Journald applies these limits continuously as it writes.

Do not edit `/etc/systemd/journald.conf` itself. Put your changes in a file under `/etc/systemd/journald.conf.d/`, as the practice section does, so that a package update never overwrites them. Changes take effect after `sudo systemctl restart systemd-journald`. Forgetting that restart is a common reason a limit "does not work".

### Vacuuming on demand

Sometimes you need space now, without waiting for a limit to apply. **Vacuuming** removes old journal files immediately. `--vacuum-size=200M` shrinks the archived journal to that size, `--vacuum-time=2weeks` removes anything older, and `--vacuum-files=` keeps a given number of files. It only deletes archived files, never the one being written, so the result can be a little larger than you asked for. If `--vacuum-size` frees less than you expected, it is because the active file is counted but cannot be removed. Running `journalctl --rotate` first, which closes the active file and starts a new one, lets a following vacuum remove it as well. Always use these options in place of deleting files in `/var/log/journal` by hand, which can leave the journal inconsistent. `journalctl --verify` checks journal files for corruption if you suspect damage.

### Finding the line that matters

During an incident, time is short and the journal is large, so narrow the output before you read it. Work from the widest, cheapest filter to the narrowest. Start with the boot or time window: `-b` for this boot, `-b -1` for the one before a crash, or `--since "1 hour ago"`. Then choose the unit with `-u`, or the kernel with `-k`. Then set a severity, `-p err` or a range such as `-p warning..err`. Finally, if you know a word that should be in the message, use `-g 'timed out'`.

Think of it as a funnel. Each step discards entries that cannot be the answer, until what remains is short enough to read. Scrolling through unfiltered output with `less` during an outage is slower, and you are likely to miss the line you wanted. Once you find a suspicious entry, widen the window around its timestamp with `--since` and `--until`, because the cause is often a few seconds earlier than the error.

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

### Key ideas

- `Storage=` decides where the journal lives: `volatile` in memory, `persistent` on disk, `auto` persistent only if `/var/log/journal` exists.
- Check with `ls -d /var/log/journal` and `journalctl --list-boots`; make it persistent by creating the directory and restarting journald.
- `SystemMaxUse=`, `SystemKeepFree=` and `MaxRetentionSec=` cap its size, set in a drop-in and applied by restarting journald.
- `--vacuum-size=`, `--vacuum-time=` and `--vacuum-files=` reclaim space on demand.
- Under pressure, narrow by boot or time, then unit, then priority, then text.

### Key terms

- **Persistent journal**: a journal stored in `/var/log/journal` that survives reboots.
- **Volatile journal**: a journal kept in `/run/log/journal` that is lost at reboot.
- **Vacuuming**: deleting old archived journal files by size, age or count.
- **SystemMaxUse**: the setting that caps disk space used by the persistent journal.
- **Priority range**: a `-p` filter such as `warning..err` that selects several log levels.
