# Module 43: Auditing and Intrusion Prevention

Prevention is not enough on its own. You also need a record of what happened, a way to react to repeated attacks, and a way to notice when files change that should not. This module covers the Linux audit system (`auditd`), `fail2ban` for banning abusive addresses, AIDE for file integrity checking, and the habit of reviewing and alerting.

## Lesson 1: What to audit

Auditing means recording security-relevant events in a form you can search later. Deciding what to record comes before any tool.

### Key ideas
- Ordinary logs record what services choose to write. The **Linux audit framework** is different: the kernel itself records events such as file access and system calls, whichever program caused them, and the `auditd` daemon writes them to `/var/log/audit/audit.log`.
- Audit what matters for your job and for the written policy, not everything. Too many rules slow the system and bury the useful events.
- Common targets:
  - Changes to identity and privilege files: `/etc/passwd`, `/etc/shadow`, `/etc/group`, `/etc/sudoers` and `/etc/sudoers.d/`.
  - Changes to authentication and SSH configuration: `/etc/pam.d/` and `/etc/ssh/sshd_config`.
  - Use of privileged commands and changes to the time, the network configuration or loaded kernel modules.
  - Logins, failed logins and use of `sudo`.
- Every audit record answers who (the **audit user id**, `auid`, which stays the original login even after `sudo`), what, when and whether it succeeded. The `auid` is why audit logs are more trustworthy than a shell history.
- Auditing is detective, not preventive. It does not stop anything. It tells you afterwards, so it works together with permissions, MAC and firewalls.
- Audit logs can hold sensitive data and grow quickly. Plan their size, their rotation and who may read them. The usual place is `/var/log/audit/`, readable by root only.
- Sending logs to another machine protects them: an intruder with root can edit local logs, but cannot easily reach a remote collector.

### In practice
- Check that the audit daemon is installed and running. The package is `audit` on RHEL-family systems and `auditd` on Debian and Ubuntu:

```bash
sudo apt install auditd          # Debian and Ubuntu
sudo dnf install audit           # RHEL family
sudo systemctl enable --now auditd
sudo auditctl -s
```

- Look at the log settings (size, number of files, what happens when the disk fills):

```bash
sudo grep -E 'max_log_file|num_logs|space_left_action|disk_full_action' /etc/audit/auditd.conf
```

- Write down the list of events to record before writing rules, with the reason for each. An audit rule with no reason is noise.

### Common mistakes
- Auditing every file read or every system call, which fills the disk and slows the server.
- Leaving the audit log on a small `/var` partition with no plan for when it is full.
- Treating audit logs as proof of prevention. They show what happened after the fact.
- Letting normal users read audit logs, which may contain commands and file names.

### Key terms
- **Audit framework**: the kernel feature and `auditd` daemon that record security events.
- **auid**: the audit user id, the login identity that stays the same through `su` and `sudo`.
- **Detective control**: a control that records or alerts, rather than blocks.
- **Audit log**: `/var/log/audit/audit.log`.

## Lesson 2: auditd rules and ausearch

Rules tell the kernel what to record. `ausearch` and `aureport` turn the raw log into answers.

### Key ideas
- A **watch rule** records access to a file or directory. The form is `-w <path> -p <permissions> -k <key>`. The permissions are `r` (read), `w` (write), `x` (execute) and `a` (attribute change). `-k` adds a short **key**, a label that makes the events easy to find.
- A **syscall rule** records calls such as `execve`. It names the architecture, the call, filters on fields and a key, for example `-a always,exit -F arch=b64 -S execve -F auid>=1000 -F auid!=unset -k exec`.
- Rules are kept in files under `/etc/audit/rules.d/` with names ending in `.rules`. The command `augenrules --load` merges them into `/etc/audit/audit.rules` and loads them. `auditctl -l` lists the rules now in force. A rule added only with `auditctl` is lost at reboot.
- `-e 2` as the last rule makes the configuration immutable until the next reboot. It protects against tampering but means any rule change needs a reboot, so use it only when the rules are final.
- `ausearch` searches the log. Useful options: `-k <key>`, `-ts today` (since a time), `-m <record type>`, `-ua <user>`, and `-i` to turn numbers into names.
- `aureport` summarises: `aureport --auth` for authentication, `aureport --failed` for failures and `aureport -x --summary` for executables.
- On RHEL-family systems the service is managed with `service auditd` actions, because systemd is set not to stop or restart it directly. Use `augenrules --load` to apply rule changes.

### In practice
- Record every write or attribute change to the identity files and sudoers. Save this as `/etc/audit/rules.d/50-identity.rules`:

```text
-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/group -p wa -k identity
-w /etc/sudoers -p wa -k sudoers
-w /etc/sudoers.d/ -p wa -k sudoers
```

- Load the rules and check them:

```bash
sudo augenrules --load
sudo auditctl -l
```

- Make a harmless test change and find it. Create a throwaway user, then search by key:

```bash
sudo useradd audittest
sudo ausearch -k identity -ts recent -i
sudo userdel audittest
```

- Count failed logins and summarise authentication events:

```bash
sudo aureport --auth --summary
sudo aureport --failed
```

### Common mistakes
- Adding rules with `auditctl` alone, then losing them at reboot.
- Forgetting `-k`, so the events cannot be found without reading raw records.
- Writing a rule for the wrong path, for example a file that is replaced by a new copy on edit. Watching the directory covers this.
- Enabling `-e 2` before testing, then needing a reboot for every correction.
- Reading raw records without `-i`, where users and syscalls are shown as numbers.

### Key terms
- **Watch rule**: a rule that records access to a path.
- **Key**: a label added to a rule so its events can be found.
- **ausearch**: the command that searches the audit log.
- **aureport**: the command that summarises the audit log.

## Lesson 3: fail2ban basics

`fail2ban` reads logs, notices repeated failures from one address, and bans that address for a while by adding a firewall rule.

### Key ideas
- `fail2ban` works through **jails**. A jail combines a **filter** (a pattern that matches failures in a log), the log source, thresholds and an **action** (usually a firewall ban).
- The thresholds are `maxretry` (failures allowed), `findtime` (the window in which failures are counted) and `bantime` (how long the ban lasts). The built-in defaults are 5 failures, 10 minutes and a 10-minute ban.
- Configuration is layered. Never edit `/etc/fail2ban/jail.conf`, which is replaced on package upgrades. Put your settings in `/etc/fail2ban/jail.local` or in files under `/etc/fail2ban/jail.d/`.
- `ignoreip` lists addresses and networks that are never banned. Put your management network and your own address there, so a typo cannot lock you out.
- The `sshd` jail watches SSH logins. On Debian and Ubuntu it is enabled by default. On RHEL-family systems the `fail2ban` package comes from EPEL and you enable the jail yourself. On systems that log to the journal, set `backend = systemd` so it reads the journal.
- The ban action uses the firewall in use on the host (nftables, firewalld or iptables). Check the `banaction` that your package sets and make sure it matches the firewall you manage.
- `fail2ban` is reactive. It cannot stop the first few attempts, and an attacker who changes address avoids a ban. It reduces noise and slows guessing. It does not replace key-based SSH logins.

### In practice
- Install and enable it:

```bash
sudo apt install fail2ban                  # Debian and Ubuntu
sudo dnf install epel-release fail2ban     # RHEL family
sudo systemctl enable --now fail2ban
```

- Create `/etc/fail2ban/jail.d/sshd.local` with a stricter SSH jail:

```ini
[sshd]
enabled  = true
backend  = systemd
maxretry = 3
findtime = 10m
bantime  = 1h
ignoreip = 127.0.0.1/8 192.0.2.0/24
```

- Reload and check the result:

```bash
sudo fail2ban-client reload
sudo fail2ban-client status
sudo fail2ban-client status sshd
```

- Remove a ban, for example when a colleague typed the password wrong too many times:

```bash
sudo fail2ban-client set sshd unbanip 198.51.100.7
```

### Common mistakes
- Editing `jail.conf` directly, and losing the changes at the next update.
- Forgetting `ignoreip`, then banning yourself or a monitoring system.
- Using the wrong `backend` or log path, so the jail starts but never sees a failure. Check `fail2ban-client status sshd` for the failure count.
- Banning for so long that a legitimate user behind shared NAT is blocked for hours.
- Believing `fail2ban` makes password logins safe. Prefer key-based SSH with passwords disabled.

### Key terms
- **Jail**: a rule set tying a log, a filter and an action together.
- **Filter**: the pattern that recognises a failure in a log.
- **bantime / findtime / maxretry**: how long a ban lasts, the counting window, and the failures allowed.
- **ignoreip**: addresses that are never banned.

## Lesson 4: File integrity with AIDE

AIDE (Advanced Intrusion Detection Environment) records a fingerprint of important files and tells you later what changed.

### Key ideas
- AIDE builds a **database** of file attributes: permissions, owner, size, modification time and cryptographic hashes. A later check compares the system with the database and reports files that were added, removed or changed.
- The configuration decides which paths are checked and which attributes count. It is `/etc/aide/aide.conf` on Debian and Ubuntu and `/etc/aide.conf` on RHEL-family systems. Rules are built from attribute groups, for example a path line such as `/etc  NORMAL`.
- The database must be created while the system is in a **known good state**, such as after the build and before it is exposed. A database made after a compromise records the compromise as normal.
- Changes that you made yourself, such as package updates, also show up in a check. After reviewing them, update the database so the next report shows only new changes.
- An attacker with root could change both the files and the database. Keep a copy of the database, and the configuration, on read-only or remote storage, and compare against that copy.
- Directories that change all the time, such as `/var/log`, `/proc` and `/tmp`, are normally excluded. Without exclusions, reports become too noisy to read.
- AIDE finds changes after they happen. It is one detective control among others, and cannot tell a bad change from a good one.

### In practice
- Install it:

```bash
sudo apt install aide aide-common      # Debian and Ubuntu
sudo dnf install aide                  # RHEL family
```

- Build the first database. The commands differ by distribution:

```bash
# Debian and Ubuntu
sudo aideinit
sudo cp /var/lib/aide/aide.db.new /var/lib/aide/aide.db

# RHEL family
sudo aide --init
sudo cp /var/lib/aide/aide.db.new.gz /var/lib/aide/aide.db.gz
```

- Check for changes. On Debian and Ubuntu the wrapper is `aide.wrapper`, and on RHEL it is `aide`:

```bash
sudo aide.wrapper --check     # Debian and Ubuntu
sudo aide --check             # RHEL family
```

- Make a test change, and see it reported:

```bash
echo '# test' | sudo tee -a /etc/motd
sudo aide --check | head -20
```

- Run the check daily with a systemd timer or a cron job, and send the report to administrators. Debian's `aide-common` package installs a daily cron job that mails the report.

### Common mistakes
- Initialising AIDE on a system that is already compromised or not yet configured.
- Leaving the only copy of the database on the server it protects.
- Not excluding noisy paths, then ignoring the daily report.
- Updating the database without reading the report, which approves the changes unseen.
- Running the first check right after a large package update and treating the changes as an attack.

### Key terms
- **AIDE**: a file integrity checker for Linux.
- **Baseline database**: the stored fingerprints of files in a known good state.
- **File integrity monitoring**: detecting unexpected changes to files.
- **Exclusion**: a path that AIDE leaves out because it changes legitimately.

## Lesson 5: Reviewing and alerting

Records nobody reads protect nothing. This lesson turns audit data, bans and integrity reports into a routine.

### Key ideas
- Decide **what is reviewed, how often and by whom**. A short daily check and a longer weekly check are enough on most servers.
- A useful daily review covers: failed and successful logins from unusual places, new users and groups, changes to `sudoers`, `fail2ban` bans, the AIDE report, and services that failed.
- **Alert** on the few events that need action at once: a change to `/etc/passwd` or sudoers outside a change window, a root login from a new address, the audit daemon stopping, or many bans in a short time. Everything else is for review, not for a page at night.
- Centralise logs. `rsyslog` or `journald` can forward to a log server, and the audit daemon can send events to a remote collector with a plugin. A copy that an intruder cannot edit is worth far more than local logs.
- Tools such as `logwatch` summarise logs into a daily mail. A monitoring system can alert from the same data. Choose one routine and keep it simple.
- Tie alerts to **change records**. An alert about a sudoers change is routine if there is a matching ticket, and an incident if there is not.
- Keep logs for the period the organisation's policy or regulation requires, and rotate them so the disk never fills.

### In practice
- A short daily review you can run by hand:

```bash
sudo aureport --auth --summary --start yesterday
sudo ausearch -k identity -k sudoers -ts yesterday -i
sudo fail2ban-client status sshd
sudo aide --check | head -30            # aide.wrapper on Debian and Ubuntu
systemctl --failed
```

- Send yourself a test message through the system logger to prove your log path works end to end:

```bash
logger -t drilltest -p auth.notice "audit pipeline test"
sudo journalctl -t drilltest --since "5 minutes ago"
```

- Write the routine down: the commands, who runs them, how often, and what counts as an incident.

### Common mistakes
- Collecting logs and never reading them.
- Alerting on everything, so the team learns to ignore alerts.
- Keeping the only copy of the logs on the server that was compromised.
- Running reviews with no written baseline of what normal looks like.
- Forgetting to test that alerts reach a person.

### Key terms
- **Alert**: a message that needs prompt action.
- **Review**: a scheduled look at records for anything unusual.
- **Log forwarding**: sending log events to another system for safekeeping.
- **Baseline**: a record of normal behaviour to compare against.

## Lesson 6: Shipping audit logs off-host and basic Linux forensics triage

An attacker who gets root can edit or delete the logs on the machine they broke into. The fix is to send a copy somewhere else as the events happen. And when something does look wrong, a short, careful first look tells you whether you have an incident, without destroying the evidence.

### Key ideas
- **Off-host logging** means every event is copied to a separate log server soon after it is written. If the original is wiped, the copy survives. It also puts all servers' logs in one place to search.
- Two common routes. The system log route uses **rsyslog**: a rule such as `*.* @@loghost.example.com:514` forwards messages over TCP (`@@` is TCP, a single `@` is UDP, which can lose messages). The audit route uses the audit daemon's own dispatcher: the **`audisp-remote`** plugin sends audit records to another host running `auditd` with `tcp_listen_port` set. On Debian and Ubuntu the plugin comes from the `audispd-plugins` package; check how your release packages it. On newer audit versions its settings live in `/etc/audit/plugins.d/au-remote.conf` (set `active = yes`) and `/etc/audit/audisp-remote.conf` (set `remote_server`, `port` and `transport`).
- Protect the path: use TLS or a private network where you can, and make sure the log server only accepts logs from known hosts and that ordinary admins cannot delete from it.
- **Triage** is a fast, low-impact first look. The goal is to answer "is this real, and how far did it go?" Look at the most short-lived evidence first (who is logged in, running processes, network connections) because it vanishes on reboot, then files and logs.
- Change as little as possible. Do not reboot, do not "clean up", and write down every command you run with the time. If the case may become legal or HR, follow your company's incident process and involve the security team before touching the machine.

### In practice
- Forward all logs to a central host over TCP with rsyslog, then restart and test:

```bash
echo '*.* @@loghost.example.com:514' | sudo tee /etc/rsyslog.d/90-forward.conf
sudo systemctl restart rsyslog
logger -t drilltest "forwarding test"
```

Look for `drilltest` on the log server.
- Check that audit forwarding is configured and the daemon is healthy:

```bash
sudo grep -E 'remote_server|transport|port' /etc/audit/audisp-remote.conf
sudo systemctl status auditd
```

- A first-look triage, in order of how quickly the evidence disappears:

```bash
w                                   # who is logged in, from where
last -a | head -20                  # recent logins
sudo lastb | head                   # failed logins
ps auxf                             # process tree, look for odd parents
sudo ss -tulpn                      # listening ports and their programs
sudo lsof -nP -i                    # open network connections
```

- Then files and persistence:

```bash
sudo find / -xdev -type f -mtime -2 -not -path '/proc/*' 2>/dev/null | head -50
sudo find / -xdev -perm -4000 -type f 2>/dev/null     # setuid files
ls -la /tmp /var/tmp /dev/shm
sudo cat /root/.ssh/authorized_keys
sudo crontab -l -u www-data
systemctl list-unit-files --state=enabled | head -40
```

- Check whether installed files were modified: `sudo debsums -c` on Debian and Ubuntu (needs the `debsums` package), or `sudo rpm -Va` on RHEL.
- If a process looks suspicious, `ls -l /proc/<pid>/exe` shows the real program path; the text `(deleted)` means it was started from a file that has since been removed.
- Save what you found somewhere off the machine, for example `sudo ausearch -ts today -i > /tmp/audit-today.txt`, then copy it to the log server and record a checksum with `sha256sum`.

### Common mistakes
- Keeping the only copy of the logs on the machine being investigated.
- Forwarding over UDP and never noticing the gaps.
- Rebooting first, which erases running processes and network connections.
- Running tools from the possibly compromised machine and trusting their output blindly; a rootkit can lie to `ps` and `ls`.
- Not writing down what you ran and when.

### Key terms
- **audisp-remote**: the auditd plugin that sends audit events to another host.
- **rsyslog forwarding**: sending syslog messages to a remote log server.
- **Triage**: a quick first assessment of whether and how far something went wrong.
- **Order of volatility**: collecting the evidence that disappears fastest first.
- **Persistence**: how an intruder makes sure they can get back in, such as cron jobs, keys and services.
