# Module 18: Scheduling Tasks

Servers do routine work without anyone logged in: cleaning temporary files, rotating logs, taking backups, sending reports. You schedule that work instead of doing it by hand. In this module you learn why and how to schedule tasks, how cron expressions and crontabs work, how to run one-off jobs with `at`, how systemd timers compare with cron, and how to find out why a scheduled job did not run.

## Lesson 1: Why schedule tasks

Scheduling turns a repeatable job into something that happens reliably, at the right time, with a record.

### Key ideas
- Typical scheduled jobs: backups, log cleanup, report generation, certificate renewal checks, package metadata refresh and health checks.
- A scheduled job runs without a person and without your login environment. It has no terminal, a minimal `PATH` and a different working directory. Write jobs so they work in that setting.
- Before you schedule a command, run it by hand first. A job that does not work interactively will not work from a scheduler.
- Always use absolute paths to programs and files in scheduled jobs, for example `/usr/bin/find`, not `find`.
- Decide in advance where the output goes. Output that is not redirected is mailed to the job's owner, if a mail system exists, or silently lost.
- Make jobs safe to run twice and safe to run late. Deleting files older than seven days is safe to repeat; "append a line to a report" may not be.
- Choose the tool to match the need: cron for recurring jobs, `at` for a single future run, and systemd timers when you want logging, dependencies and resource control.
- Know the machine's time zone. Most servers use UTC, and a job set for "02:30" runs at 02:30 in the time zone the scheduler uses.

### In practice
- Test the command before scheduling it, and print what it would act on first:

```bash
find /tmp -type f -mtime +7 -print | head
```

- Then run the real action and log what happened:

```bash
find /tmp -type f -mtime +7 -delete
df -h / >> /var/log/disk-report.log
```

- Check the time zone the server uses:

```bash
timedatectl
date
```

### Common mistakes
- Scheduling a command that was never tested by hand.
- Relying on `PATH`, shell aliases or environment variables from your own session.
- Writing a cleanup command that is too broad, such as `find / -name "*.log" -delete`.
- Forgetting that the time zone may not be the one you work in.

### Key terms
- **Scheduler**: a service that runs jobs at set times.
- **cron**: the standard recurring job scheduler.
- **Job**: one command or script run by a scheduler.
- **Idempotent**: safe to run more than once with the same result.
- **Absolute path**: a path that starts at `/`.

## Lesson 2: cron syntax and crontab

cron is the classic scheduler. Learning to read a cron line is a core skill for any administrator.

### Key ideas
- A cron schedule has five time fields, then the command: minute (0-59), hour (0-23), day of month (1-31), month (1-12) and day of week (0-7, where 0 and 7 are Sunday).
- `*` means every value, `,` makes a list (`1,15`), `-` makes a range (`1-5`) and `/` makes a step (`*/10` is every ten).
- Example: `30 2 * * *` is 02:30 every day. `0 8 * * 1-5` is 08:00 on weekdays. `*/15 * * * *` is every 15 minutes.
- If both day of month and day of week are set (not `*`), cron runs the job when **either** matches. This catches many people out.
- Each user has a **crontab**, edited with `crontab -e`. It has no user column. Read yours with `crontab -l`. As root, `crontab -u <user> -e` edits another user's.
- System jobs go in `/etc/crontab` or in files in `/etc/cron.d/`. These have an extra sixth field: the user to run as.
- The folders `/etc/cron.daily`, `cron.hourly`, `cron.weekly` and `cron.monthly` hold scripts that run at those intervals, started by `run-parts` or by anacron.
- Special strings exist: `@reboot`, `@daily`, `@hourly`, `@weekly` and `@monthly`.
- cron runs commands with `/bin/sh` and a small default `PATH`. You can set variables such as `PATH`, `SHELL` and `MAILTO` at the top of a crontab.
- Percent signs `%` have a special meaning in a crontab command (a newline), so escape them as `\%`, for example in `date +\%F`.

### In practice
- Edit your crontab and add the nightly cleanup, with output logged:

```cron
MAILTO=""
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 2 * * * /usr/bin/find /var/tmp -type f -mtime +7 -delete >> /var/log/cleanup.log 2>&1
```

- List and check what is installed:

```bash
crontab -l
sudo ls /etc/cron.d/ /etc/cron.daily/
```

- A system job file in `/etc/cron.d/` includes the user field:

```cron
0 6 * * 1-5 root /usr/local/bin/disk-report.sh >> /var/log/disk-report.log 2>&1
```

- Test the schedule text on paper, or with a calculator such as crontab.guru, before you rely on it.

### Common mistakes
- Using `crontab -r` (remove all) next to `-e` on the keyboard, and wiping the crontab. Keep a copy with `crontab -l > crontab.bak`.
- Forgetting the user field in `/etc/cron.d/`, or adding one to a personal crontab.
- Unescaped `%` characters.
- Expecting `*/90 * * * *` to mean every 90 minutes. Steps restart at each hour.
- Giving a script no execute permission (`chmod +x`).

### Key terms
- **crontab**: the file of schedules, one per user, edited with `crontab -e`.
- **Cron expression**: the five time fields.
- **/etc/cron.d**: the directory for system cron files that name a user.
- **MAILTO**: the address that receives job output.
- **Step value**: `*/n`, meaning every n units.

## Lesson 3: One-off jobs with at

`at` runs a command once, at a time you choose. It is for a single future run, not for a repeating schedule.

### Key ideas
- `at` reads the commands from standard input or a file, and runs them once. `atd` is the service that does the work, and it must be running.
- `at` may not be installed by default. On Debian and Ubuntu install the `at` package; on RHEL install `at` and enable `atd`.
- Time can be given in several ways: `at 23:30`, `at now + 2 hours`, `at 09:00 tomorrow` and `at 14:00 2026-12-20`.
- `atq` lists the pending jobs with their number, time and owner. `atrm <number>` removes one. `at -c <number>` prints the full job.
- A job runs with the environment and directory of where it was submitted, and output is mailed to the user unless redirected.
- Access is controlled by `/etc/at.allow` and `/etc/at.deny`. If `at.allow` exists only the users in it may use `at`.
- `batch` runs a job when the system load is low, rather than at a fixed time.
- `at` is useful to run something after you are likely to lose your connection, such as a restart at a quiet time, or to schedule your own undo: "reopen this firewall port in 10 minutes if I lock myself out".

### In practice
- Schedule a one-off job and see it queued:

```bash
echo "/usr/bin/df -h > /tmp/disk-after-patch.txt" | at 23:30
atq
```

- Schedule a restart in a maintenance window:

```bash
echo "systemctl restart inventory.service" | sudo at 03:00 tomorrow
sudo atq
```

- Remove a job and read one:

```bash
at -c 4 | tail -5
atrm 4
```

- Install and enable at when it is missing:

```bash
sudo apt install at          # Debian or Ubuntu
sudo systemctl enable --now atd
```

### Common mistakes
- Forgetting that `atd` must be running. Jobs queue and nothing happens.
- Using relative paths. The job may not run in the directory you expect.
- Assuming `at` repeats. It runs once and is gone.
- Using the wrong user. `sudo at` queues the job for root, and a plain `at` for you.

### Key terms
- **at**: the command that queues a one-time job.
- **atd**: the service that runs queued `at` jobs.
- **atq / atrm**: list and remove queued jobs.
- **batch**: run a job when the load is low.
- **at.allow / at.deny**: files that control who may use `at`.

## Lesson 4: systemd timers as an alternative

systemd timers run a service on a schedule. They take more setup than cron, but you get logging, dependencies and better handling of missed runs.

### Key ideas
- A timer is two units: a `.timer` unit that holds the schedule, and a `.service` unit with the same name that holds the command. The timer starts the service.
- The schedule is set with `OnCalendar=` (calendar time) or relative settings such as `OnBootSec=` and `OnUnitActiveSec=`.
- `OnCalendar` uses its own syntax: `*-*-* 02:30:00` is 02:30 every day, `Mon..Fri 08:00` is weekdays at 08:00, and shortcuts like `daily` and `weekly` exist.
- `Persistent=true` makes a timer that was missed because the machine was off run once when it is next up. Plain cron does not do this (anacron does for the daily folders).
- `RandomizedDelaySec=` spreads the start across a window, so many machines do not all hit a server at once.
- The output of the service goes to the journal, so `journalctl -u name.service` shows every run. This is easier than cron's mail or log files.
- You enable the **timer**, not the service: `systemctl enable --now cleanup.timer`.
- `systemctl list-timers` shows each timer, when it last ran and when it runs next. `systemd-analyze calendar "<expression>"` shows the next run times for an expression.

### In practice
- Create the service that does the work:

```ini
# /etc/systemd/system/cleanup.service
[Unit]
Description=Delete old temporary files

[Service]
Type=oneshot
ExecStart=/usr/bin/find /var/tmp -type f -mtime +7 -delete
```

- Create the timer with the schedule:

```ini
# /etc/systemd/system/cleanup.timer
[Unit]
Description=Run cleanup nightly

[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true

[Install]
WantedBy=timers.target
```

- Check the schedule text, load, enable and verify:

```bash
systemd-analyze calendar "*-*-* 02:30:00"
sudo systemctl daemon-reload
sudo systemctl enable --now cleanup.timer
systemctl list-timers cleanup.timer
```

- Run the job now to test it, and read the result:

```bash
sudo systemctl start cleanup.service
journalctl -u cleanup.service -n 20
```

### Common mistakes
- Enabling the `.service` instead of the `.timer`.
- Forgetting `Type=oneshot` for a job that runs and exits.
- Forgetting `daemon-reload` after writing the files.
- Replacing a working cron job just because timers are newer. Use what the team can support.

### Key terms
- **Timer unit**: a systemd unit that activates another unit on a schedule.
- **OnCalendar**: a timer setting that gives a calendar time.
- **Persistent**: run a missed timer when the system is next up.
- **oneshot**: a service type that runs once and exits.
- **list-timers**: shows timers and their next run.

## Lesson 5: Debugging jobs that do not run

A scheduled job fails quietly. When someone says "it did not run", check in a fixed order.

### Key ideas
- First, did the scheduler start the job at all? For cron, look in the logs: `journalctl -u cron` (Debian and Ubuntu), `journalctl -u crond` (RHEL) or `/var/log/cron` on RHEL. Each run is logged with the user and command.
- If the job started and failed, the cause is almost always the environment: a missing `PATH`, a relative path, a variable not set, or a different working directory.
- Run the command in the same minimal environment as cron with `env -i /bin/sh -c '<command>'`, and see if it fails.
- Look at permissions. The job's user must be able to run the script (`chmod +x`), read and write the files, and use the log location.
- Check the syntax of the schedule: wrong field order, a missing field, an unescaped `%`, or a day-of-month and day-of-week combination that does not behave as intended.
- A crontab file edited directly instead of with `crontab -e` may not be picked up, and a file in `/etc/cron.d/` with a dot in its name (on Debian) or the wrong ownership is ignored.
- Check the service is running: `systemctl status cron` (or `crond`), `atd`, or the timer with `systemctl list-timers`.
- Redirect output with `>> file 2>&1` while debugging, so you can see errors, and keep that redirect afterwards.

### In practice
- Confirm the daemon is running and see recent runs:

```bash
systemctl status cron          # crond on RHEL
sudo journalctl -u cron --since "today" | tail
sudo grep CRON /var/log/syslog | tail      # Debian or Ubuntu
```

- Reproduce the cron environment:

```bash
env -i /bin/sh -c '/usr/local/bin/disk-report.sh'
```

- Add logging to a failing line and wait one minute:

```cron
* * * * * /usr/local/bin/disk-report.sh >> /tmp/disk-report.debug 2>&1
```

- Verify a timer fired:

```bash
systemctl list-timers cleanup.timer
journalctl -u cleanup.service --since yesterday
```

### Common mistakes
- Assuming a job did not run when it ran and failed. Read the log first.
- Testing as your own user when the job is set to run as root, or the reverse.
- Leaving a once-a-minute debug job in place.
- Changing several things at once. Change one thing and test again.

### Key terms
- **Cron log**: the record of each job cron started.
- **Minimal environment**: the small set of variables a scheduled job gets.
- **env -i**: run a command with an empty environment.
- **Exit status**: the number a job returns; non-zero means failure.
- **Redirection**: sending output and errors to a file with `>>` and `2>&1`.
