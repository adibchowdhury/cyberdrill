# Module 18: Scheduling Tasks

Servers do routine work without anyone logged in: cleaning temporary files, rotating logs, taking backups, sending reports. You schedule that work instead of doing it by hand. In this module you learn why and how to schedule tasks, how cron expressions and crontabs work, how to run one-off jobs with `at`, how systemd timers compare with cron, and how to find out why a scheduled job did not run. One server runs through the whole module: `files01`, a file server whose temporary folder keeps filling up and whose disk usage someone wants reported every weekday morning.

## Lesson 1: Why schedule tasks

On `files01`, staff save large scratch files into `/var/tmp` and never delete them. Every few weeks the disk fills, the shared drive stops accepting files, and someone logs in to clean up by hand. The fix is not a better memory; it is to make the machine do the cleaning itself, every night, whether or not anyone remembers. That is what scheduling is. By the end of this lesson you will know what kinds of work are worth scheduling, why a scheduled job behaves differently from the same command typed at a prompt, and what to check before you schedule anything.

### What belongs on a schedule

Anything routine, predictable and boring is a candidate. Typical examples are backups, deleting old temporary files, producing a disk-usage report, checking whether certificates are about to expire, refreshing package metadata and running health checks. The common thread is that a person would have to remember it, and people forget. A scheduler remembers, runs at the right time, and, if you set it up well, leaves a record of what happened.

A **scheduler** is a service that runs jobs at set times. On Linux there are three tools you will meet. **cron** runs recurring jobs and has existed for decades, so you will find it on nearly every server. `at` runs a command once at a future time. **systemd timers** run a service on a schedule, with the logging and dependency features of systemd. The rest of the module covers each of them. The choice is simple: cron for ordinary recurring jobs, `at` for a single run, and timers when you want the journal, dependencies or finer control.

### A scheduled job is not your login session

This is the idea that causes most failures. When you type a command, it runs in your shell, which has your `PATH`, your aliases, your current directory, your environment variables and a terminal to print to. When cron runs the same command at 02:30, none of that exists. There is no terminal. The `PATH` is a short default, often just `/usr/bin:/bin`. The working directory is usually the owner's home directory. Any variable your profile sets is missing. A command that works perfectly when you try it can therefore fail silently at night.

Three habits protect you. First, use **absolute paths**, those starting at `/`, for programs and files: `/usr/bin/find`, not `find`. Second, run the command by hand first, and only schedule it once it works. Third, decide where the output goes, because nobody is there to read it. Output that is not redirected is mailed to the job's owner if the machine has a mail system, and otherwise lost, which means errors vanish. Appending output to a log file with `>> /var/log/cleanup.log 2>&1` keeps both normal output and errors where you can read them.

### Jobs must be safe to repeat

A scheduler will sometimes run a job twice, or late, or after a gap because the machine was off. Design for that. A job that is **idempotent** gives the same result however many times it runs. Deleting files that have not changed for a week is idempotent: running it twice deletes nothing new the second time. "Add a line to a report file" is not, since a double run duplicates the line. Where you cannot make a job idempotent, make it detect that it already ran, for example by checking for a file it creates on completion.

### Be careful what the job is allowed to touch

A scheduled job runs unattended, often as root, so a mistake repeats every night until someone notices. Make the command as narrow as you can. `find /var/tmp -type f -mtime +7 -delete` removes only regular files in one folder that were last modified at least eight days ago. `find / -name "*.log" -delete` removes log files from the whole system, and nobody is watching when it does. Use `-print` first to see what would be affected, and give the job its own account or a restricted path where you can, so that the worst case is a deleted folder and not a damaged system. Review jobs now and then too: a cleanup written for a folder that no longer exists, or for a path that has since been reused, is a quiet danger.

### Time zones

A job set for 02:30 runs at 02:30 in the time zone the scheduler uses, which is the server's own. Most servers are set to UTC, which is a good habit, but check instead of assuming. If your users are in another zone, "02:30" may be mid-afternoon for them. In zones that observe daylight saving, the clocks jump forward one night and back another. The cron packages on Debian, Ubuntu and Red Hat family systems handle a change of less than three hours specially: a job with a fixed time that fell in the skipped hour runs soon after the change, and on the night the clocks go back it is not run a second time. Jobs with a wildcard in the hour or minute field, such as `*/10 * * * *`, simply follow the new clock. Other schedulers, and older or upstream cron versions, may skip or repeat a job, so do not rely on this. Scheduling in UTC avoids the question entirely, and keeping jobs idempotent covers the rest.

### In practice

Test the command before scheduling it, by listing what it would act on:

```bash
find /var/tmp -type f -mtime +7 -print | head
```

`-mtime +7` matches files last modified at least eight days ago, because `find` counts whole 24-hour periods and ignores the fraction, and `-print` only lists them. When the list looks right, replace `-print` with `-delete`.

Run the real action and log what happened, as the job will:

```bash
find /var/tmp -type f -mtime +7 -delete
df -h / >> /var/log/disk-report.log
```

The second command appends a line of disk usage for the root filesystem to a log, so you can see the trend over weeks.

Check the time zone the server uses:

```bash
timedatectl
date
```

`timedatectl` prints the time zone and whether the clock is synchronised. If it says `UTC`, all cron times are in UTC.

### Common mistakes

- Scheduling a command that was never tested by hand.
- Relying on `PATH`, shell aliases or environment variables from your own session.
- Writing a cleanup command that is too broad, such as `find / -name "*.log" -delete`.
- Forgetting that the time zone may not be the one you work in.
- Letting output disappear, so a failing job is never noticed.

### Key ideas

- Schedule routine, repeatable work so it happens on time and leaves a record.
- Use cron for recurring jobs, `at` for a single run and systemd timers when you want the journal and dependencies.
- A scheduled job runs without a terminal, with a minimal `PATH` and none of your session settings.
- Test by hand first, use absolute paths and redirect output to a log.
- Make jobs safe to run twice, and narrow in what they can change.
- Know which time zone the scheduler uses.

### Key terms

- **Scheduler**: a service that runs jobs at set times.
- **cron**: the standard recurring job scheduler.
- **Job**: one command or script run by a scheduler.
- **Idempotent**: safe to run more than once with the same result.
- **Absolute path**: a path that starts at `/`.

## Lesson 2: cron syntax and crontab

The cleanup command for `files01` works by hand, and now it must run at 02:30 every night. On Linux that means writing one line in a file called a crontab. The line is short and strict, and a single wrong field can make a job run every minute instead of every day, so this is a skill worth learning properly. This lesson explains the five time fields, the symbols that build a schedule, where cron reads its schedules from, and the few traps that catch nearly everyone once.

### Reading a cron line

Each line in a crontab has five time fields followed by the command, separated by spaces:

| Field | Allowed values |
| --- | --- |
| Minute | 0 to 59 |
| Hour | 0 to 23 |
| Day of month | 1 to 31 |
| Month | 1 to 12 |
| Day of week | 0 to 7, where 0 and 7 both mean Sunday |

A `*` in a field means "every value". So `30 2 * * *` reads: at minute 30 of hour 2, on every day of the month, in every month, on every day of the week. That is 02:30 every day. Three more symbols build schedules. A comma makes a list, so `1,15` means the 1st and the 15th. A hyphen makes a range, so `1-5` in the day-of-week field means Monday to Friday. A slash makes a step, so `*/10` in the minute field means every ten minutes. Putting it together, `0 8 * * 1-5` is 08:00 on weekdays and `*/15 * * * *` is every 15 minutes.

Reading a line from left to right, the smaller units come first, which is the reverse of how we write dates. A common error is to swap the first two fields: `2 30 * * *` is not 02:30, since there is no minute-2-of-hour-30, and cron rejects it. Read it aloud field by field and say the matching words: minute, hour, day, month, weekday.

### Two traps in the fields

The first trap concerns the two day fields. If you restrict both the day of month and the day of week, cron runs the job when **either** one matches, not when both do. So `0 8 1 * 1` runs at 08:00 on the 1st of every month and also on every Monday. If you wanted only Mondays that fall on the 1st, cron cannot express it directly; the usual workaround is to run the job every Monday and have the script check the date.

The second trap concerns steps. A step counts within the range of its own field and starts again each time the field wraps. `*/90 * * * *` does not mean every 90 minutes, because minutes only go up to 59: it runs once an hour, at minute 0. For a real 90-minute gap use a timer, or run every 30 minutes and let the script decide.

### Where schedules live

Every user has a personal **crontab**, a file of schedule lines, edited with `crontab -e`. Its lines have no user field, because the job runs as the user who owns the crontab. `crontab -l` lists it. As root, `crontab -u deploy -e` edits another user's.

System-wide jobs go in `/etc/crontab` or in files you create under `/etc/cron.d/`. These lines have an extra sixth field, the user to run as, placed between the schedule and the command. Putting a file in `/etc/cron.d/` is often best for a server job, because the file can be created by a package or a configuration tool without editing anyone's crontab.

The folders `/etc/cron.hourly`, `/etc/cron.daily`, `/etc/cron.weekly` and `/etc/cron.monthly` take plain executable scripts that run at those intervals, started by `run-parts`, with anacron handling machines that are not always on (on Debian and Ubuntu, only when the anacron package is installed). You do not give them a schedule line. You simply place a script there, without a file extension. The shortcut strings `@reboot`, `@hourly`, `@daily`, `@weekly`, `@monthly` and `@yearly` can replace the five fields.

### How cron runs the command

cron runs each command with `/bin/sh` and a small default environment. At the top of a crontab you can set variables, such as `PATH=` and `SHELL=`, and `MAILTO=`, which names who receives the job's output. An empty `MAILTO=""` turns mail off. The percent sign has a special meaning in a crontab command, where it stands for a newline, so you must escape it as `\%`. A command like `date +%F` therefore has to be written `date +\%F`. If a job fails only when it contains a date format, an unescaped percent sign is the first thing to check. Because cron uses the small `sh` shell and not the full shell you type in, features specific to `bash`, such as some array syntax, may also not work; put anything complicated in a script with its own first line saying which shell to use, and call that script from the crontab.

### In practice

Edit your crontab on `files01` and add the nightly cleanup, with output logged:

```cron
MAILTO=""
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 2 * * * /usr/bin/find /var/tmp -type f -mtime +7 -delete >> /var/log/cleanup.log 2>&1
```

The two variable lines apply to every job below them. The job line runs at 02:30 daily, deletes old files, and appends any output and errors to a log. The job's owner must be allowed to delete those files and write that log, so for `/var/tmp` this is root's crontab, edited with `sudo crontab -e`.

List what is installed, for you and for the system:

```bash
crontab -l
sudo ls /etc/cron.d/ /etc/cron.daily/
```

A system job file in `/etc/cron.d/` includes the user field, here `root`:

```cron
0 6 * * 1-5 root /usr/local/bin/disk-report.sh >> /var/log/disk-report.log 2>&1
```

Before relying on a schedule, test the text on paper or with a calculator such as crontab.guru, and wait for one real run.

### Common mistakes

- Typing `crontab -r` next to `-e` and wiping the whole crontab. Keep a copy with `crontab -l > crontab.bak`.
- Forgetting the user field in `/etc/cron.d/`, or adding one to a personal crontab.
- Unescaped `%` characters in a command.
- Expecting `*/90 * * * *` to mean every 90 minutes.
- Giving a script no execute permission with `chmod +x`.

### Key ideas

- A cron line is minute, hour, day of month, month, day of week, then the command.
- `*` is every value, `,` a list, `-` a range and `/` a step.
- When both day fields are restricted, either one matching runs the job.
- Personal crontabs have no user field; `/etc/crontab` and `/etc/cron.d/` files do.
- The `cron.daily` family of folders run plain scripts at those intervals.
- cron uses `/bin/sh`, a small environment and `MAILTO`, and `%` must be escaped.

### Key terms

- **crontab**: the file of schedules, one per user, edited with `crontab -e`.
- **Cron expression**: the five time fields.
- **/etc/cron.d**: the directory for system cron files that name a user.
- **MAILTO**: the address that receives job output.
- **Step value**: `*/n`, meaning every n units.

## Lesson 3: One-off jobs with at

Not every task repeats. On `files01`, a vendor update must be applied tonight at 23:30, after everyone has gone home, and you do not want to stay late. Or you are about to change a firewall rule over SSH and want a safety net that undoes the change in ten minutes if you lock yourself out. Neither is a recurring job, and a cron line would have to be removed afterwards. The tool for a single future run is `at`. This lesson shows how to queue, inspect and remove one-off jobs, and what to watch for.

### How at works

`at` takes a time and reads the commands to run from standard input or from a file. It stores them in a queue and runs them once at the requested time. A service called `atd` watches the queue and does the work, so `atd` must be running, or jobs sit in the queue and nothing happens. `at` is not always installed by default. On Debian and Ubuntu, install the `at` package; on Red Hat family systems install `at` and enable `atd` with `systemctl enable --now atd`.

When the job runs, it runs as the user who queued it, with the environment and working directory from the moment it was submitted. Anything it prints is mailed to that user unless you redirect it. So, as with cron, it is wise to redirect output to a file and to use absolute paths.

### Saying when

The time can be written in several natural ways: `at 23:30` for the next 23:30, `at now + 2 hours` for a relative time, `at 09:00 tomorrow`, or a full date such as `at 14:00 2026-12-24`. The command prompts with `at>` for the commands and ends when you press Ctrl+D. In scripts it is easier to pipe the command in with `echo`.

A job can also come from a file with `at -f /root/restart.sh 03:00`, which is cleaner than piping when the commands are more than one line. Whichever way you queue it, `at` prints a line such as `job 4 at Wed Dec 23 23:30:00 2026`, which confirms the time it understood. Read that line every time, because a time written loosely, such as `at 11`, may not mean what you meant.

A related command, `batch`, runs a job not at a particular time but when the system load is low, which suits work that should not compete with users but has no deadline.

### Looking at the queue

`atq` lists the pending jobs: each line has a job number, the date and time, a queue letter and the user. `at -c <number>` prints the entire job as it will run, including the environment variables it captured, which is useful when you want to confirm exactly what was queued. `atrm <number>` deletes a job. By default you see and remove only your own jobs, and root sees everyone's. The job number is the handle for everything else, so write it down when `at` prints it after you queue a job. If you queue the same job twice by mistake, `atq` shows two entries with different numbers, and only the extra one needs removing.

### Who may use it

Access is controlled by two files, `/etc/at.allow` and `/etc/at.deny`. If `at.allow` exists, only the users listed in it may use `at`. If it does not exist but `at.deny` does, everyone except the users listed there may use it. This stops ordinary users from queuing jobs on a locked-down server. If neither file exists, only root may use `at`, while on many systems an empty `at.deny` is shipped so that everyone may. Check both files if a user reports that `at` refuses them with a permission message, because that message comes from these rules and not from a missing package. The files list one user name per line.

### When at is the right tool

`at` is good for work that you want to happen after you have probably gone: a service restart in a maintenance window, a report after a large import, or a reminder to yourself. Its best use is the safety net. Before a risky change over a remote connection, queue the undo first. If the change works, remove the job with `atrm`. If it cuts you off, the job runs and restores access without you. It is not a substitute for a schedule: it runs once, and then it is gone. For anything that repeats, use cron or a timer. Queued jobs are stored on disk and survive you logging out, so you can queue a job and disconnect.

### In practice

Queue a one-off disk report for after tonight's patching, and see it waiting:

```bash
echo "/usr/bin/df -h > /tmp/disk-after-patch.txt" | at 23:30
atq
```

`atq` prints something like `4  Wed Dec 23 23:30:00 2026 a deploy`, meaning job 4 will run at that time as user `deploy`.

Schedule a restart in a maintenance window as root:

```bash
echo "systemctl restart inventory.service" | sudo at 03:00 tomorrow
sudo atq
```

Look at one job, then remove it:

```bash
at -c 4 | tail -5
atrm 4
```

Install and enable `at` where it is missing:

```bash
sudo apt install at          # Debian or Ubuntu
sudo systemctl enable --now atd
```

The safety net before an SSH configuration change, queued before you make the change. It restores a saved copy of the configuration in ten minutes (the service is called `sshd` on Red Hat family systems):

```bash
echo "cp /root/sshd_config.bak /etc/ssh/sshd_config && systemctl reload ssh" | sudo at now + 10 minutes
```

### Common mistakes

- Forgetting that `atd` must be running. Jobs queue and nothing happens.
- Using relative paths. The job may not run in the directory you expect.
- Assuming `at` repeats. It runs once and is gone.
- Using the wrong user. `sudo at` queues the job for root, and a plain `at` for you.
- Leaving a safety-net job queued after the change worked, and having it run later.

### Key ideas

- `at` runs commands once at a future time; `atd` must be running.
- Time can be absolute (`23:30`), relative (`now + 2 hours`) or dated.
- `atq` lists jobs, `at -c` shows one and `atrm` removes one.
- `/etc/at.allow` and `/etc/at.deny` decide who may use it.
- `batch` runs a job when the system load is low.
- A useful pattern is to queue the undo before a risky change.

### Key terms

- **at**: the command that queues a one-time job.
- **atd**: the service that runs queued `at` jobs.
- **atq and atrm**: list and remove queued jobs.
- **batch**: run a job when the load is low.
- **at.allow and at.deny**: files that control who may use `at`.

## Lesson 4: systemd timers as an alternative

The cron job on `files01` works, but when someone asks "did last night's cleanup run, and what did it delete?" the answer is a search through mail and a log file. systemd offers a different way to schedule the same work, where each run is recorded in the journal and the job can depend on other units. It takes two small files instead of one line, and in return it fixes several of cron's gaps. This lesson shows how a timer works, how to write one, and when to choose it over cron.

### A timer is two units

A systemd timer is a pair. A `.timer` unit holds the schedule, and a `.service` unit with the same name holds the command to run. When the timer fires, it starts the service. The service is an ordinary one, but a job that runs and then exits should have `Type=oneshot`, which tells systemd the service is finished when its command exits. You met timers in module 16; this lesson is about using them as a cron replacement.

Because the work is a normal service, everything systemd offers for services applies: dependencies on other units, resource limits, sandboxing, and a record of every run. A service started by a timer also has a defined start and end, so `systemctl status cleanup.service` shows when it last started, whether it succeeded and how long it took, which cron cannot tell you.

### Setting the schedule

The main setting is `OnCalendar=`, which uses its own syntax. `*-*-* 02:30:00` means 02:30 every day. `Mon..Fri 08:00` means weekdays at 08:00. Shortcuts such as `daily`, `weekly` and `monthly` exist. Other settings work relative to events: `OnBootSec=15min` fires 15 minutes after boot, and `OnUnitActiveSec=1h` fires an hour after the service last started, giving a repeating interval. The command `systemd-analyze calendar "*-*-* 02:30:00"` explains an expression and prints when it will next fire, so you can check it before enabling anything.

### What timers do better

Three features address common cron problems. First, `Persistent=true` stores the time of the last run, so a timer that should have fired while the machine was off runs once when the machine comes back. Plain cron simply misses it. Second, `RandomizedDelaySec=` spreads the start over a window, so a hundred servers with the same schedule do not all hit the backup server at the same second. Third, the output of the service goes to the journal, and `journalctl -u cleanup.service` shows every run with its output and exit status, with no mail or log file to arrange.

The other advantage is control over testing. Because the job is a service, `sudo systemctl start cleanup.service` runs it immediately, with exactly the environment the timer will use, which makes debugging much more reliable than waiting a minute for cron. A fast way to find out whether the schedule or the command is at fault is to start the service by hand: if it works, the problem is in the timer; if it fails, the command itself is wrong, and the journal says how.

### The one thing people forget

You enable and start the **timer**, not the service. Enabling the service does not schedule anything. `systemctl enable --now cleanup.timer` is the command. If you enable only the service, the system will happily report success and the job will never run, because nothing is telling the service when to start. The `[Install]` section is therefore in the timer file and not in the service file, which is the pattern to copy. The service file has no `[Install]` section at all, since it is started by the timer and not at boot on its own. Afterwards, `systemctl list-timers` shows each timer with when it will next run, how long until then, and when it last ran.

### Cron or timer?

Both are good tools. Timers need more typing and more files, and cron is understood by every administrator you will work with. If a job is simple and the team knows cron, cron is fine. Choose a timer when you want logging in the journal, dependencies such as "after the file system is mounted", catch-up of missed runs, resource limits or sandboxing. Do not rewrite working cron jobs only because timers are newer. A mixed server, with some jobs in each, is normal; what matters is that the team knows where to look. Write down in your documentation which tool a server uses for its scheduled work, and check both when you inherit a machine, because `crontab -l` showing nothing does not mean nothing is scheduled.

### In practice

Create the service that does the work:

```ini
# /etc/systemd/system/cleanup.service
[Unit]
Description=Delete old temporary files

[Service]
Type=oneshot
ExecStart=/usr/bin/find /var/tmp -type f -mtime +7 -delete
```

Create the timer that schedules it:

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

Check the schedule text, load the files, enable the timer and confirm:

```bash
systemd-analyze calendar "*-*-* 02:30:00"
sudo systemctl daemon-reload
sudo systemctl enable --now cleanup.timer
systemctl list-timers cleanup.timer
```

The `NEXT` column should show tonight at 02:30.

Run the job now to test it, and read the result:

```bash
sudo systemctl start cleanup.service
journalctl -u cleanup.service -n 20
```

### Common mistakes

- Enabling the `.service` instead of the `.timer`.
- Forgetting `Type=oneshot` for a job that runs and exits.
- Forgetting `daemon-reload` after writing the files.
- Replacing a working cron job just because timers are newer. Use what the team can support.

### Key ideas

- A timer is a `.timer` unit with the schedule and a `.service` unit with the same name holding the command.
- `OnCalendar=` sets calendar times; `OnBootSec=` and `OnUnitActiveSec=` set intervals.
- `Persistent=true` catches up on missed runs and `RandomizedDelaySec=` spreads start times.
- Output goes to the journal, readable with `journalctl -u`.
- Enable the timer, not the service, and use `list-timers` to see the next run.
- Test the schedule text with `systemd-analyze calendar`.

### Key terms

- **Timer unit**: a systemd unit that activates another unit on a schedule.
- **OnCalendar**: a timer setting that gives a calendar time.
- **Persistent**: run a missed timer when the system is next up.
- **oneshot**: a service type that runs once and exits.
- **list-timers**: shows timers and their next run.

## Lesson 5: Debugging jobs that do not run

On Monday, someone reports that the weekday disk report from `files01` has not arrived since Thursday. The cron line is still there and looks fine. When a scheduled job fails, nothing is on screen and nobody is watching, so you have to find the evidence. The way to avoid wandering is a fixed order of questions, from "did the scheduler even start it?" to "did it start and fail?". This lesson gives you that order and the commands for each step.

### Step one: did the scheduler start the job?

Look for the scheduler's own record before suspecting the job. cron logs every job it starts, with the user and command. On Debian and Ubuntu the service is `cron`, so `sudo journalctl -u cron --since today` shows runs. On Red Hat family systems the service is `crond`, and the log is in the journal and in `/var/log/cron`. Search the output for the name of your script. If a line shows the job started at the expected time, the scheduler is fine and the problem is in the job. If there is no line, the job was never started.

For this you must also confirm the scheduler itself is running: `systemctl status cron` or `crond`, `atd` for `at` jobs, and `systemctl list-timers` for a timer, which shows when it last fired.

### Step two: if it never started

The usual causes are in the file and the syntax. Crontabs in the spool directory should be changed only with `crontab -e`, because cron reloads them based on how the `crontab` command updates them, and a file edited directly may not be noticed. A file in `/etc/cron.d/` is ignored on Debian if its name contains a dot, and any such file must be owned by root and not writable by others, or cron skips it. A wrong field order, a missing field or an unescaped `%` makes cron reject or misread the line. A day-of-month and day-of-week combination may not mean what you thought, as lesson 2 explained. Check the log for a syntax complaint, and read the schedule text field by field.

### Step three: if it started and failed

This is the more common case, and the cause is almost always the environment. The job ran with a minimal `PATH`, a different working directory and none of your variables, so a relative path or an unqualified command name failed. Reproduce the problem by running the command with an empty environment:

```bash
env -i /bin/sh -c '/usr/local/bin/disk-report.sh'
```

`env -i` starts the command with no environment variables at all. This is stricter than cron, which sets a few such as `HOME` and `PATH`, but if it passes here, it will pass under cron. If it fails, the error message points to the missing piece.

Also check permissions. The user the job runs as must be able to execute the script (`chmod +x`), read its inputs, and write to the log location. A script that works as you and fails as root, or the reverse, often hits a file permission or a different home directory. Test as the same user the job runs as.

### Make the failure visible

If you cannot see the error, make it visible. Redirect both output and errors to a file with `>> /tmp/debug.log 2>&1` on the failing line, wait one minute, and read the file. Keep the redirect afterwards, since a permanent log is how you learn about the next failure. Errors go to standard error, which is why `2>&1` is there: without it the redirect would capture the normal output and still lose the error messages you are looking for. A job's **exit status** is the number it returns when it finishes, and zero means success; for timers, `journalctl -u name.service` and `systemctl status name.service` show it directly.

### Work one change at a time

A fix that works only once you have changed three things teaches nothing. When there are several possible causes, change one thing and test again. Otherwise you will not know which change fixed it, or which one made it worse. And remove debugging aids, such as a once-a-minute job, when you finish. A useful routine is to write down each change and its result as you go, even in a scratch file. If you edited the crontab, restored a permission, and fixed a path, the notes tell the next administrator, and you, what the real cause was, and they tell you what to undo if the fix turns out to be wrong. Finish by waiting for the next real scheduled run and confirming it, instead of assuming that a manual test proves the schedule works.

### In practice

Confirm the daemon is running and see recent runs of the disk report:

```bash
systemctl status cron          # crond on RHEL
sudo journalctl -u cron --since "today" | grep disk-report
```

If the scheduler logged it, reproduce the environment:

```bash
env -i /bin/sh -c '/usr/local/bin/disk-report.sh'
```

Suppose this prints `df: command not found`. The script used `df` without a path, and the minimal environment had no `PATH` that included it. The fix is to use `/usr/bin/df` inside the script, or to set `PATH=` at the top of the crontab.

Add logging to a failing line and wait one minute:

```cron
* * * * * /usr/local/bin/disk-report.sh >> /tmp/disk-report.debug 2>&1
```

Verify a timer fired and read its output:

```bash
systemctl list-timers cleanup.timer
journalctl -u cleanup.service --since yesterday
```

### Common mistakes

- Assuming a job did not run when it ran and failed. Read the scheduler's log first.
- Testing as your own user when the job runs as root, or the reverse.
- Leaving a once-a-minute debug job in place.
- Changing several things at once instead of one at a time.

### Key ideas

- Work in order: did the scheduler start it, and if so, did it fail?
- The scheduler's log (`journalctl -u cron` or `crond`, `list-timers`) shows whether the job started.
- Jobs that start and fail usually fail on the environment: `PATH`, relative paths, variables or the working directory.
- `env -i /bin/sh -c '<command>'` reproduces a minimal environment.
- Check permissions for the user the job runs as, and redirect output to a file while debugging.
- Change one thing at a time.

### Key terms

- **Cron log**: the record of each job cron started.
- **Minimal environment**: the small set of variables a scheduled job gets.
- **env -i**: run a command with an empty environment.
- **Exit status**: the number a job returns; non-zero means failure.
- **Redirection**: sending output and errors to a file with `>>` and `2>&1`.
