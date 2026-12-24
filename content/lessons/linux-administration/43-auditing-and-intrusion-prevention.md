# Module 43: Auditing and Intrusion Prevention

Prevention is not enough on its own. You also need a record of what happened, a way to react to repeated attacks, and a way to notice when files change that should not. This module covers the Linux audit system (`auditd`), `fail2ban` for banning abusive addresses, AIDE for file integrity checking, and the habit of reviewing and alerting. One example runs through all six lessons: `web01`, an Ubuntu server that hosts an invoicing application for a small company, with a separate log server called `loghost.example.com`.

## Lesson 1: What to audit

Earlier modules were about stopping bad things: permissions, firewalls, SELinux and AppArmor. This module is about the other half of security, which is knowing what happened. Imagine that on Monday morning the finance manager tells you an invoice total was changed over the weekend. Permissions did their job and nobody can say who did what. Without a record you can only guess. By the end of this lesson you will know what the Linux audit framework is, how it differs from ordinary logs, and how to decide what is worth recording on a server like `web01`.

### Why ordinary logs are not enough

Most of the files in `/var/log` are written by the programs themselves. The web server writes its access log, SSH writes login attempts to the authentication log, and each program decides what to say. That has two weaknesses. A program only reports what its developers thought to report, so nothing in the SSH log tells you that someone opened `/etc/shadow` with a text editor. And a program that has been taken over can simply stop writing, or write lies.

The **Linux audit framework** closes that gap by moving the recording into the kernel. The kernel sees every system call, which is the request a program makes when it wants to open a file, start another program or change a permission. You give the kernel rules saying which of those requests matter, and it produces an event whenever one matches, whichever program asked. A small program called the **audit daemon**, `auditd`, receives the events and writes them to `/var/log/audit/audit.log`. Because the kernel does the watching, a program cannot hide from it by being quiet.

### Who did it: the audit user id

An event is only useful if it says who caused it, and on a Linux server that is harder than it sounds. Suppose priya logs in over SSH, runs `sudo -i` and edits a file as root. The system call was made by root, so a record that says "uid 0" tells you nothing about the person.

The kernel solves this with the **login user id**, shown in audit records as `auid` (audit user id). It is set once, when a person logs in, and is inherited by everything that person starts afterwards, even through `su` and `sudo`. So the record of priya's edit says `uid=0` for the user running the command and `auid=1001` for the person who logged in, and 1001 is priya. This is why an audit log is more trustworthy than a shell history file: the history belongs to the user and can be edited, while the `auid` is held by the kernel and cannot be changed by the process.

### Deciding what is worth recording

You cannot record everything. Every audited event costs a little time in the kernel and some disk space, and a log full of routine events hides the one that matters. Imagine the invoicing application opens hundreds of files per second: auditing every file open would fill the disk within hours and would make the useful events impossible to find. So the first step is not a command but a decision, taken from the server's job and the organisation's security policy.

A sensible starting list for `web01` is short. Record changes to the files that define who can do what: `/etc/passwd`, `/etc/shadow`, `/etc/group`, `/etc/sudoers` and the files in `/etc/sudoers.d/`. Record changes to the files that control how people log in: the PAM configuration in `/etc/pam.d/` and the SSH server configuration in `/etc/ssh/sshd_config`. Record the use of commands that change the system's identity or trust, such as changing the clock, loading a kernel module or changing the network configuration. Finally, record logins, failed logins and `sudo` use. Each item on the list has a reason: an attacker who wants to stay on the machine usually adds an account, adds a key or weakens a login setting, and these are the places where that leaves a trace.

For each item, write the reason next to it. A rule with no reason attached is noise, and in a year nobody will dare remove it.

### What auditing can and cannot do

Auditing is a **detective control**: it records and reports, but it blocks nothing. A user who is allowed to edit a file will still be allowed to, and the audit log will show that they did. That makes it a partner for the preventive controls you have already met, not a replacement. Permissions and MAC keep most mistakes and attacks out. Auditing tells you about the ones that got through, and shows that your own people followed the rules.

Audit logs need care of their own. They can contain commands, file names and user names, so they should be readable by root only, as they are by default under `/var/log/audit/`. They grow, so the partition holding them must be sized for the load, and `auditd` must have a rule for what to do when space runs low. Most important, a log on the machine that was attacked is only as trustworthy as that machine. An intruder with root can edit the local file, which is why Lesson 6 sends a copy elsewhere.

### In practice

Install the audit daemon and confirm it is running. The package is `auditd` on Debian and Ubuntu and `audit` on the RHEL family.

```bash
sudo apt install auditd          # Debian and Ubuntu
sudo dnf install audit           # RHEL family
sudo systemctl enable --now auditd
sudo auditctl -s
```

`auditctl -s` prints the kernel's audit status. On `web01` you would look for `enabled 1` (auditing is on) and a `backlog` value well below `backlog_limit`; a backlog that keeps hitting the limit means the system is producing events faster than they can be written.

Then look at how the log is managed:

```bash
sudo grep -E 'max_log_file|num_logs|space_left_action|disk_full_action' /etc/audit/auditd.conf
```

This prints the maximum size of one log file in megabytes, how many rotated files to keep, and what the daemon does when the disk runs low or full. If `disk_full_action` is `ignore`, the system keeps running with no audit trail and nothing tells you. Many sites set it to `halt` or `single` on servers where a missing audit trail is not acceptable, and `syslog` or `email` warnings in `space_left_action` so someone hears about it first. Pick values deliberately and write them down.

### Common mistakes

- Auditing every file read or every system call, which fills the disk and slows the server.
- Leaving the audit log on a small `/var` partition with no plan for when it is full.
- Treating audit logs as proof of prevention. They show what happened after the fact.
- Letting normal users read audit logs, which may contain commands and file names.

### Key ideas

- The Linux audit framework records events in the kernel, so it sees file access and system calls whichever program caused them. `auditd` writes them to `/var/log/audit/audit.log`.
- The `auid` stays the original login identity through `su` and `sudo`, so it answers "who really did this".
- Audit what your job and policy need: identity and sudo files, login configuration, privileged actions and logins. Not everything.
- Auditing is detective. It works alongside permissions, MAC and firewalls.
- Plan log size, rotation and access, and copy the log off the machine.

### Key terms

- **Audit framework**: the kernel feature and `auditd` daemon that record security events.
- **auid**: the audit user id, the login identity that stays the same through `su` and `sudo`.
- **Detective control**: a control that records or alerts, rather than blocks.
- **Audit log**: `/var/log/audit/audit.log`.

## Lesson 2: auditd rules and ausearch

Lesson 1 decided what `web01` should record. This lesson turns that list into rules the kernel understands, and then shows how to find one event among thousands. You will learn the two kinds of rule, where to keep them so they survive a reboot, and how `ausearch` and `aureport` answer the questions you started with.

### Watch rules: recording access to a file

The simplest rule is a **watch**, which says "tell me when anyone touches this file or directory". Its form is `-w <path> -p <permissions> -k <key>`. The permissions are letters: `r` for read, `w` for write, `x` for execute and `a` for a change of attributes such as the owner or permission bits. `-p wa` therefore means "record writes and attribute changes". The **key** after `-k` is a label you choose. The kernel copies it into every event the rule produces, so you can search for `identity` later instead of reading raw records. The `auditctl` manual page now marks the `-w` and `-p` watch form as deprecated for performance reasons and recommends the equivalent syscall form, but watches still work and remain the easiest rule to read, so this module uses them for plain file monitoring.

For `web01`, the identity files need a watch on write and attribute change. Reads are not interesting here, because programs read `/etc/passwd` constantly to turn user ids into names. Watching reads would produce thousands of records an hour and teach you nothing.

### Syscall rules: recording an action

A watch is tied to a file. Sometimes the thing to record is an action instead, such as every program a user starts. For that you write a **syscall rule**, which names the system call to watch. For example:

```text
-a always,exit -F arch=b64 -S execve -F auid>=1000 -F auid!=unset -k exec
```

Read it from left to right. `-a always,exit` adds a rule that always produces an event when the call finishes. `-F arch=b64` limits it to 64-bit programs (a 32-bit twin of the rule is needed to cover 32-bit programs). `-S execve` names the system call that starts a program. `-F auid>=1000 -F auid!=unset` limits the rule to real login users, whose ids start at 1000 on most systems, and excludes system processes that never logged in, whose `auid` is "unset". `-k exec` is the key. This rule is useful in an investigation but noisy, so add it only where you have a reason and room for the data.

### Where rules live and how they are loaded

You can add a rule on the spot with `auditctl`, but a rule added that way exists only in the running kernel and is gone at the next reboot. Permanent rules go in files ending in `.rules` under `/etc/audit/rules.d/`. The command `augenrules --load` joins them in file-name order into `/etc/audit/audit.rules` and loads the result into the kernel. File names usually start with a number, such as `50-identity.rules`, so the order is under your control. `auditctl -l` lists the rules currently loaded, which is the way to confirm that what you wrote is what the kernel is using.

One special rule is worth knowing about: `-e 2`, placed as the very last rule, makes the audit configuration **immutable**. Nobody, not even root, can change rules until the next reboot. That protects against an intruder who tries to switch auditing off, but it also means that every future correction needs a reboot. Use it once the rules are final and tested, not before.

### Finding events with ausearch and aureport

The raw log is hard to read. One logical event is spread across several lines, called records, that share a timestamp and serial number: a `SYSCALL` record describing the call, a `PATH` record naming the file, and often a `CWD` record giving the working directory. Fields such as `uid` appear as numbers.

`ausearch` finds events and groups their records. Its useful options are `-k <key>` to match a key, `-ts <time>` to start from a time (words such as `recent`, which means ten minutes ago, `today` and `yesterday` work), `-m <type>` for a record type, `-ua <user>` for a user, and `-i`, which interprets numbers into names so you read `priya` instead of `1001`. `aureport` is the summary tool. It does not show individual events but counts them: `aureport --auth` for authentication, `aureport --failed` for events that failed, and `aureport -x --summary` for the executables used most.

Two fields in a `SYSCALL` record help you judge an event quickly. `success=yes` or `success=no` says whether the kernel allowed the call, so a record with `success=no` on `/etc/shadow` is someone who tried and was refused, which is often more interesting than the ones that worked. `key=` repeats your label, and an event can carry more than one rule's key. Because watches and syscall rules cost kernel time on every matching call, keep the list as small as your reasons allow, and test a new rule on a quiet server before adding it to a busy one.

### In practice

Record writes and attribute changes to the identity and sudo files on `web01`. Save this as `/etc/audit/rules.d/50-identity.rules`:

```text
-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/group -p wa -k identity
-w /etc/sudoers -p wa -k sudoers
-w /etc/sudoers.d/ -p wa -k sudoers
```

Load the rules and check what the kernel now has:

```bash
sudo augenrules --load
sudo auditctl -l
```

Prove the rule works with a harmless change. Create a throwaway user, look for the event by key, then clean up:

```bash
sudo useradd audittest
sudo ausearch -k identity -ts recent -i
sudo userdel audittest
```

The output shows several records for each change. In the `SYSCALL` record, `auid=priya` names the person who ran `sudo`, `uid=root` the account the command ran as, and `exe=/usr/sbin/useradd` the program. The `PATH` record names the file that was modified, for example `/etc/passwd`, and `key="identity"` confirms which rule fired. If nothing appears, check `auditctl -l` first: a typo in a path means a rule that watches nothing.

On a weekly basis, summarise what happened with the report commands:

```bash
sudo aureport --auth --summary
sudo aureport --failed
```

On RHEL-family systems, `systemctl restart auditd` is refused by design, because restarting the daemon can lose events. Use `augenrules --load` to apply rule changes and `service auditd restart` if a restart is truly needed.

### Common mistakes

- Adding rules with `auditctl` alone, then losing them at reboot.
- Forgetting `-k`, so the events cannot be found without reading raw records.
- Writing a rule for the wrong path, for example a file that is replaced by a new copy on edit. Watching the directory covers this.
- Enabling `-e 2` before testing, then needing a reboot for every correction.
- Reading raw records without `-i`, where users and syscalls are shown as numbers.

### Key ideas

- A watch rule (`-w path -p wrxa -k key`) records access to a file or directory. A syscall rule (`-a always,exit -S call ...`) records an action.
- The key is a label that makes events findable. Give every rule one.
- Permanent rules live in `/etc/audit/rules.d/*.rules`. `augenrules --load` applies them and `auditctl -l` shows what is loaded.
- `-e 2` locks the rules until reboot. Use it last.
- `ausearch` finds events (`-k`, `-ts`, `-i`). `aureport` counts them.

### Key terms

- **Watch rule**: a rule that records access to a path.
- **Key**: a label added to a rule so its events can be found.
- **ausearch**: the command that searches the audit log.
- **aureport**: the command that summarises the audit log.

## Lesson 3: fail2ban basics

Anyone can reach the SSH port of `web01` from the internet, and within hours of going online it receives guesses: thousands of attempts with common user names and passwords. The attempts are almost all automated and almost all fail, but they fill the logs and give a patient attacker many chances. `fail2ban` answers them: it reads logs, notices that one address keeps failing, and blocks that address for a while. This lesson explains how it decides, how to configure it safely, and where its protection ends.

### How fail2ban decides

`fail2ban` is a program that runs in the background and follows log files, or the systemd journal. It is organised around **jails**. A jail is a bundle of settings that protects one service, and it has four parts. The **log source** says where to read. The **filter** is a pattern, written as regular expressions, that recognises a failure in that log: for SSH, a line saying "Failed password for ... from 203.0.113.50". The **thresholds** say how many failures are too many. The **action** says what to do about it, which usually means adding a firewall rule that drops traffic from the offender.

Three thresholds control the behaviour. `maxretry` is the number of failures allowed, `findtime` is the window in which they are counted, and `bantime` is how long the ban lasts. The defaults in the upstream configuration are five failures within ten minutes giving a ten-minute ban. Follow one attacker through it. The address 203.0.113.50 fails a login on `web01` five times in two minutes. The filter matches each failure, the counter reaches `maxretry`, and the action adds a firewall rule that blocks that address. Ten minutes later `fail2ban` removes the rule. Throughout, a legitimate user on another address notices nothing.

### Configuration without losing it

`fail2ban` ships with `/etc/fail2ban/jail.conf`, a large file that lists many jails and their defaults. Do not edit it: the package replaces it on every upgrade and your changes disappear. Instead put your settings in `/etc/fail2ban/jail.local` or, better, in small files under `/etc/fail2ban/jail.d/`. `fail2ban` reads `jail.conf` first and then applies your files on top, so you only write what differs.

The setting that most often matters is `ignoreip`, a list of addresses and networks that are never banned. Put your own management network in it. A single mistyped password from the office should never lock the administrators out of the server they are trying to fix.

Two more details depend on the system. On Debian and Ubuntu, the package enables the `sshd` jail for you. On the RHEL family, `fail2ban` comes from the EPEL repository and you enable the jail yourself. And the `backend` setting says how logs are read: modern systems keep SSH messages in the systemd journal, so set `backend = systemd` or the jail will watch a file that is never written to and silently see nothing.

The action must also match the firewall you actually use. `fail2ban` adds its ban through whichever firewall tool its `banaction` names, such as nftables, firewalld or iptables, and if that does not match the firewall you manage, the ban is created in a place the traffic never passes through.

### What fail2ban does not do

`fail2ban` is reactive. It acts after the failures, so the first few attempts always get through, and it knows nothing of an attacker who uses a different address for each try, which botnets do routinely. It lowers noise and slows down simple guessing. It does not make a weak password safe. The real fix for SSH is to turn off password logins and use key-based authentication, covered in the earlier SSH lessons. Treat `fail2ban` as a second line: it also keeps the logs readable, because one ban replaces thousands of identical failure lines.

Be careful with long bans. Many people in an office or a university share one public address through NAT, so a ban of a day against that address blocks all of them because of one person's typo. Short bans that still make guessing impractical are usually better than long ones.

Before you trust a filter, test it. The command `fail2ban-regex` runs a filter against a log and prints how many lines matched, so you can check a new pattern or a changed log format without waiting for a real attack. If the match count is zero on a log you know contains failures, the filter or the log path is wrong, and no amount of tuning `maxretry` will help. Run it first when a jail is quiet and you do not know why.

### In practice

Install and start it:

```bash
sudo apt install fail2ban                  # Debian and Ubuntu
sudo dnf install epel-release fail2ban     # RHEL family
sudo systemctl enable --now fail2ban
```

Create `/etc/fail2ban/jail.d/sshd.local` with a stricter SSH jail than the default:

```ini
[sshd]
enabled  = true
backend  = systemd
maxretry = 3
findtime = 10m
bantime  = 1h
ignoreip = 127.0.0.1/8 192.0.2.0/24
```

This bans an address for an hour after three failures within ten minutes, and never bans loopback or the example management network 192.0.2.0/24. Reload and look at the result:

```bash
sudo fail2ban-client reload
sudo fail2ban-client status
sudo fail2ban-client status sshd
```

`status` lists the active jails. `status sshd` shows how many failures it has seen and how many addresses are currently banned. If the failure count stays at zero on a server that is plainly being attacked, the filter is not seeing the log, and the `backend` setting is the first thing to check.

When a colleague is banned by mistake, lift it by hand:

```bash
sudo fail2ban-client set sshd unbanip 198.51.100.7
```

### Common mistakes

- Editing `jail.conf` directly, and losing the changes at the next update.
- Forgetting `ignoreip`, then banning yourself or a monitoring system.
- Using the wrong `backend` or log path, so the jail starts but never sees a failure. Check `fail2ban-client status sshd` for the failure count.
- Banning for so long that a legitimate user behind shared NAT is blocked for hours.
- Believing `fail2ban` makes password logins safe. Prefer key-based SSH with passwords disabled.

### Key ideas

- A jail ties together a log, a filter that recognises failures, thresholds and an action, usually a firewall ban.
- `maxretry`, `findtime` and `bantime` decide when and for how long. The upstream defaults are 5 failures, 10 minutes and a 10-minute ban.
- Keep your settings in `jail.local` or `jail.d/`, never in `jail.conf`.
- `ignoreip` protects administrators and monitoring from being banned.
- `fail2ban` is reactive and cannot replace key-based SSH.

### Key terms

- **Jail**: a rule set tying a log, a filter and an action together.
- **Filter**: the pattern that recognises a failure in a log.
- **bantime / findtime / maxretry**: how long a ban lasts, the counting window, and the failures allowed.
- **ignoreip**: addresses that are never banned.

## Lesson 4: File integrity with AIDE

When an attacker gets into a server, they often change a few files: replace a system command with a version that hides them, add a key to an authorized keys file, or edit a configuration. The change can be tiny and the file looks normal. You cannot spot it by eye, but a computer can, if it remembers what the file used to be. AIDE does exactly that. This lesson explains how it works, why the first database is so important, and how to run it without drowning in reports.

### How AIDE spots a change

AIDE (Advanced Intrusion Detection Environment) is a **file integrity** checker. You run it once on a healthy system and it builds a **baseline database**: for each file it is told to watch, it stores attributes such as the permissions, owner, size, modification time and a **cryptographic hash**. A hash is a short fingerprint computed from the whole content of a file, with the property that changing even one character of the file changes the fingerprint completely. Later you run AIDE again in check mode. It computes the same attributes for the files as they are now and compares them with the database. It then reports each file that was added, removed or changed, and says which attribute differs. If `/usr/bin/ssh` has a different hash from the baseline although no package update was applied, you have a reason to investigate.

### What gets checked

The configuration file tells AIDE which paths to scan and which attributes to compare. It is `/etc/aide/aide.conf` on Debian and Ubuntu, which also reads extra files from `/etc/aide/aide.conf.d/`, and `/etc/aide.conf` on the RHEL family. It is made of two kinds of line. A group definition names a set of attributes by combining letters, for example `MYRULE = p+u+g+s+m+sha256`, meaning permissions, owner, group, size, modification time and a SHA-256 hash. A path line then applies a group to a place, for example `/etc MYRULE`. A path starting with an exclamation mark is excluded: `!/var/log`.

Exclusions matter more than they seem. Some directories change all the time for legitimate reasons: `/var/log` grows with every request, `/tmp` holds temporary files, and `/proc` is not a real directory at all. If AIDE reports them, the report is thousands of lines long every day and people stop reading it. A short, meaningful report that someone reads is worth more than a complete one that is ignored.

### The baseline must be trustworthy

The whole method depends on the baseline being made while the system is in a **known good state**, meaning you trust that nothing has been tampered with. The best moment is just after the server is built and configured, before it is exposed to the network. A baseline made after a break-in records the attacker's changes as normal, and AIDE will never mention them.

Two practical points follow. First, your own changes also show up: after `apt upgrade`, many files differ from the baseline, which is correct. You read the report, check that the changes match what you did, and only then update the database so the next report shows new changes only. Updating without reading approves everything unseen. Second, an attacker with root could change both the files and the database. So keep a copy of the database, and the configuration, somewhere the server cannot write to: a read-only mount, a separate machine or a signed backup. The check is then run against that copy.

AIDE has limits you should know about. It works after the fact: it tells you a file changed, not who did it or whether it was good or bad. It cannot see a change that happens and is reverted between two checks. Think of it as one detective control next to the audit log from Lessons 1 and 2. The audit log answers who and when, and AIDE answers which files are different now.

A check report starts with a summary that counts added, removed and changed entries, followed by lists of the paths in each group, and then a detailed section showing, for each changed file, which attributes differ and their old and new values. Read the summary first. A handful of changed files in `/etc` after a planned edit is routine. A changed binary in `/usr/bin` with no matching package update, or a new file in a directory that never changes, is what you came for. Because the report is plain text it can be mailed, stored with the logs from Lesson 6 and compared from one day to the next.

### In practice

Install AIDE on `web01`, and the corresponding package on RHEL:

```bash
sudo apt install aide aide-common      # Debian and Ubuntu
sudo dnf install aide                  # RHEL family
```

Build the first database. The command and the file names differ by distribution:

```bash
# Debian and Ubuntu
sudo aideinit
sudo cp /var/lib/aide/aide.db.new /var/lib/aide/aide.db

# RHEL family
sudo aide --init
sudo cp /var/lib/aide/aide.db.new.gz /var/lib/aide/aide.db.gz
```

The first command scans the system and writes a new database. The second command copies it to the name that the check reads, which is why you need both. Now run a check:

```bash
sudo aide.wrapper --check     # Debian and Ubuntu
sudo aide --check             # RHEL family
```

On a clean system, AIDE reports that it found no differences. Prove it works with a harmless change, then look at the report:

```bash
echo '# test' | sudo tee -a /etc/motd
sudo aide --check | head -20
```

The report lists `/etc/motd` as changed and, in the detail section, shows the old and new hash. Remove the test line afterwards. AIDE exits with a non-zero status when it finds differences, which is how scripts and monitoring notice a change.

A check is only useful if it runs regularly, so schedule it daily with a systemd timer or a cron job and send the output to administrators. Debian's `aide-common` package installs a daily cron job that does this for you.

### Common mistakes

- Initialising AIDE on a system that is already compromised or not yet configured.
- Leaving the only copy of the database on the server it protects.
- Not excluding noisy paths, then ignoring the daily report.
- Updating the database without reading the report, which approves the changes unseen.
- Running the first check right after a large package update and treating the changes as an attack.

### Key ideas

- AIDE compares the system with a baseline database of file attributes and hashes and reports added, removed and changed files.
- The configuration chooses paths, attribute groups and exclusions. Exclude files that change legitimately.
- Build the baseline in a known good state, and keep a copy where the server cannot change it.
- Read each report before updating the database.
- AIDE detects changes after the fact. It does not say who made them.

### Key terms

- **AIDE**: a file integrity checker for Linux.
- **Baseline database**: the stored fingerprints of files in a known good state.
- **File integrity monitoring**: detecting unexpected changes to files.
- **Exclusion**: a path that AIDE leaves out because it changes legitimately.

## Lesson 5: Reviewing and alerting

`web01` now records identity changes, bans guessers and fingerprints its files. All of that produces data, and data protects nothing until someone looks at it. Many real intrusions are discovered months late, not because nothing was recorded but because nobody read the record. This lesson turns the tools of the module into a routine that a small team can keep up with, and separates what deserves an alarm from what only needs a look.

### Review and alert are different jobs

There are two ways to make use of records. A **review** is a scheduled look: once a day or a week, a person runs a few commands or reads a summary and asks whether anything looks unusual. An **alert** is a message that arrives by itself, at once, because something happened that needs action now. Both are needed, and mixing them up causes most of the failures. If every event raises an alert, people learn to ignore alerts. If nothing does, a serious event waits until the next review.

A good rule is to alert on events that are rare, serious and clear. On `web01` that means a change to `/etc/passwd` or the sudoers files outside an approved change, a root login from an address nobody recognises, the audit daemon stopping, or many `fail2ban` bans within a few minutes. Everything else, such as a handful of failed logins, one ban, or a list of changed files after patching, belongs in the daily review. If you cannot say in one sentence what the person receiving an alert should do about it, it is a review item.

### What a daily review covers

Keep the daily review short so it actually happens. For `web01` it covers: logins from unusual places, new users and groups, changes to sudoers, the current `fail2ban` bans, the AIDE report, and services that are in a failed state. Each of these maps to a tool from this module, which is the point: you chose what to record in Lesson 1, and the review is where those choices pay off. A longer weekly review can add trends, such as whether failed logins are rising, and checks on the system itself, such as how full the audit partition is.

The review only works if you know what normal looks like. Without a written baseline, "unusual" is a feeling. Note, for example, that the only users who normally use `sudo` are priya and tomas, that logins come from the office range 192.0.2.0/24 and from nowhere else, and that AIDE normally reports changes only after the monthly patch window. Against that, a login from another country is obvious.

### Tying alerts to changes

An alert about a sudoers change means different things in different situations. If a ticket says "tomas is being given admin rights on Thursday" and the change happens on Thursday, the alert is routine and you close it with a note. If there is no ticket, it is a possible incident. That is why mature teams link alerts to **change records**: the question is not just "did something change" but "was it supposed to". Even a small team can do this by writing down who changed what and when, and checking the alert against that list.

### Getting the records off the machine

Local logs can be edited by anyone who gets root, so reviewing them there is weak. Real setups **centralise** logs by forwarding them to a separate log server where the people who administer `web01` cannot easily alter history. `rsyslog` and the systemd journal can both forward messages, and the audit daemon can send audit records to a remote collector. The next lesson shows how. A central server also lets you search all machines at once, which is how you see that the same address tried every server in the company within one minute.

For the daily summary itself, simple tools are enough. `logwatch` condenses logs into a short report that it mails each day, and a monitoring system can raise the alerts from the same data. Pick one routine and keep it small. A simple process that is followed beats a clever one that is not.

Finally, decide how long to keep logs and rotate them so the disk never fills. The period comes from the organisation's policy or from regulations it must follow, not from the size of the disk.

### In practice

A daily review for `web01` that you can run by hand in a couple of minutes:

```bash
sudo aureport --auth --summary --start yesterday
sudo ausearch -k identity -k sudoers -ts yesterday -i
sudo fail2ban-client status sshd
sudo aide --check | head -30            # aide.wrapper on Debian and Ubuntu
systemctl --failed
```

The first line counts authentication events since yesterday, which is where a surge of failures shows up. The second lists changes to identity and sudoers files, each of which should match a ticket. The third shows current bans, the fourth the files that changed and the fifth any service that failed to start or crashed.

Before relying on a pipeline, test it from end to end. Send a message through the system logger and check that it arrives:

```bash
logger -t drilltest -p auth.notice "audit pipeline test"
sudo journalctl -t drilltest --since "5 minutes ago"
```

`logger` writes a message to the system log with the tag `drilltest`, and `journalctl -t` finds messages by that tag. If you forward logs, the same message should also appear on the log server. Test alerts the same way: cause a harmless event, such as the `audittest` user from Lesson 2, and confirm that a real person receives the alert.

Write the routine down: which commands, who runs them, how often, and what counts as an incident. A routine in one person's head stops when that person is on holiday.

### Common mistakes

- Collecting logs and never reading them.
- Alerting on everything, so the team learns to ignore alerts.
- Keeping the only copy of the logs on the server that was compromised.
- Running reviews with no written baseline of what normal looks like.
- Forgetting to test that alerts reach a person.

### Key ideas

- A review is scheduled and thorough. An alert is immediate and rare. Alert only on events that are serious, clear and actionable.
- A daily review of logins, identity changes, bans, the AIDE report and failed services uses everything this module set up.
- Know what normal looks like, and write it down.
- Match alerts to change records so routine work is not treated as an incident.
- Centralise logs, keep them as long as policy requires, and test the whole path.

### Key terms

- **Alert**: a message that needs prompt action.
- **Review**: a scheduled look at records for anything unusual.
- **Log forwarding**: sending log events to another system for safekeeping.
- **Baseline**: a record of normal behaviour to compare against.

## Lesson 6: Shipping audit logs off-host and basic Linux forensics triage

Suppose someone breaks into `web01` and gains root. The first thing a careful intruder does is clean up: delete the lines in `/var/log` that show how they got in. Everything this module has built, from audit rules to the fail2ban history, lives on the machine they now control. This lesson covers the two answers to that problem. The first is to copy events to another machine as they happen, so that the evidence survives. The second is what you do when something already looks wrong: a calm, ordered first look, called triage, that tells you whether you have an incident without destroying the evidence.

### Why logs must leave the machine

With **off-host logging**, every event is sent to a separate log server shortly after it is written. An attacker who wipes the local files on `web01` can only remove what was there already; the copy on `loghost.example.com` is out of reach unless they also break into that server, which is a second and harder task. The central copy also lets you search every server at once.

There are two common routes. The first uses **rsyslog**, the system's log forwarder. A single line such as `*.* @@loghost.example.com:514` sends every message to the log server over TCP. The `@@` means TCP. A single `@` means UDP, which has no delivery guarantee: messages are lost silently when the network or the receiver is busy, and you only find the gap when you need the missing event. Use TCP.

The second route is for audit records and uses the audit daemon's own dispatcher. The plugin **audisp-remote** reads events from `auditd` and sends them to another host that runs `auditd` with `tcp_listen_port` set. On Debian and Ubuntu the plugin comes in the `audispd-plugins` package, and on the RHEL family it is included with or alongside the `audit` package (check your release). On current audit versions, `/etc/audit/plugins.d/au-remote.conf` switches the plugin on (`active = yes`), and `/etc/audit/audisp-remote.conf` names the destination with `remote_server`, `port` and `transport`. The transport can be plain `TCP`, or `TLS` or `KRB5` where your audit version supports encryption. Check how your release packages these files, as the layout has changed between versions.

Whichever route you use, protect it. Logs can reveal user names, commands and internal addresses, so send them over a private network or an encrypted transport where you can. The log server should accept logs only from known hosts, and ordinary administrators of `web01` should not be able to delete from it. A log server that every administrator can edit protects against outsiders but not against a mistake, or a dishonest insider.

### What triage is

Now the second problem. In the daily review on `web01` you notice a login by tomas at 03:12 on a Sunday, from an address outside the office range. Is it a break-in? **Triage** is a quick first assessment that answers "is this real, and how far did it go?" It is not the full investigation, and it is not cleaning up. Its aim is to gather enough facts to decide whether to escalate, while changing the machine as little as possible.

The most important principle is the **order of volatility**: collect the evidence that disappears fastest first. The list of logged-in users, the running processes and the open network connections exist only in memory and are gone at the next reboot. Files on disk last much longer. So you look at who is on the system now before you look at what was modified yesterday. It also explains the rules of triage: do not reboot, do not delete anything, do not "tidy up", and write down every command you run, with the time. If the matter could lead to disciplinary or legal action, stop and involve the security team under your company's incident process before touching more, because careless handling can make evidence unusable.

### Looking in order

A first look follows the order of volatility. Start with sessions and processes: who is logged in and from where, the recent history of logins, failed attempts and which processes are running, including which program started which. Then look at the network: which ports are listening and which programs own them, and which connections are open right now. A process listening on an unusual port or talking to an address nobody can explain deserves attention.

Next come files and persistence. **Persistence** is how an intruder makes sure they can return after a reboot or after you change a password: a new key in `authorized_keys`, a cron job, a new systemd service, or a setuid program. So you check recently modified files, setuid files (programs that run with their owner's rights, which are rare and which an attacker might add), the usual hiding places such as `/tmp`, `/var/tmp` and `/dev/shm`, root's `authorized_keys`, cron jobs and the enabled services. Finally, compare installed software with what the package manager says it should be. On Debian and Ubuntu `debsums -c` lists files whose checksums differ from the package, and on the RHEL family `rpm -Va` verifies all installed files.

One warning applies to everything here: a program you run on a compromised system may lie. A kind of malware called a rootkit can modify `ps` or `ls` so they hide the attacker. If the results look clean but the evidence says otherwise, trust the evidence. For a serious case, the tools should be run from trusted media or the disk examined from another machine.

### In practice

Forward all logs from `web01` to the log server over TCP, then restart and send a test:

```bash
echo '*.* @@loghost.example.com:514' | sudo tee /etc/rsyslog.d/90-forward.conf
sudo systemctl restart rsyslog
logger -t drilltest "forwarding test"
```

Look for `drilltest` on the log server. If it is missing, check the firewall on both sides and that the log server listens on TCP port 514. Check the audit forwarding settings and the daemon:

```bash
sudo grep -E 'remote_server|transport|port' /etc/audit/audisp-remote.conf
sudo systemctl status auditd
```

For the Sunday login, begin triage with the quickest-to-vanish evidence:

```bash
w                                   # who is logged in, from where
last -a | head -20                  # recent logins
sudo lastb | head                   # failed logins
ps auxf                             # process tree, look for odd parents
sudo ss -tulpn                      # listening ports and their programs
sudo lsof -nP -i                    # open network connections
```

`w` shows current sessions and what each user is running. `last -a` lists previous logins with the source address at the end of each line. `ps auxf` draws processes as a tree, so a shell started by the web server stands out. `ss -tulpn` lists listening sockets with the process, and `lsof -nP -i` lists open network connections without name lookups. Then files and persistence:

```bash
sudo find / -xdev -type f -mtime -2 -not -path '/proc/*' 2>/dev/null | head -50
sudo find / -xdev -perm -4000 -type f 2>/dev/null     # setuid files
ls -la /tmp /var/tmp /dev/shm
sudo cat /root/.ssh/authorized_keys
sudo crontab -l -u www-data
systemctl list-unit-files --state=enabled | head -40
```

The first command lists files changed in the last two days, and the second lists setuid files, which you compare against a known list. The next lines check the usual hiding places, SSH keys, scheduled jobs and enabled services. If a process looks suspicious, `ls -l /proc/<pid>/exe` shows the real program it runs, and a path ending in `(deleted)` means it was started from a file that has since been removed, a common trick.

Finally, preserve what you found away from the machine. Save the audit events and copy them to the log server, then record a checksum so you can show later that the file did not change:

```bash
sudo ausearch -ts today -i > /tmp/audit-today.txt
sha256sum /tmp/audit-today.txt
```

### Common mistakes

- Keeping the only copy of the logs on the machine being investigated.
- Forwarding over UDP and never noticing the gaps.
- Rebooting first, which erases running processes and network connections.
- Running tools from the possibly compromised machine and trusting their output blindly; a rootkit can lie to `ps` and `ls`.
- Not writing down what you ran and when.

### Key ideas

- Off-host logging keeps a copy of events out of an intruder's reach. Use TCP, not UDP, and an encrypted or private path.
- rsyslog forwards system logs, and `audisp-remote` forwards audit records.
- Triage is a fast, low-impact first look, not a full investigation or a clean-up.
- Follow the order of volatility: sessions, processes and connections first, then files, persistence and package checks.
- Change as little as possible, write down every command, and escalate when a case may become legal or disciplinary.

### Key terms

- **audisp-remote**: the auditd plugin that sends audit events to another host.
- **rsyslog forwarding**: sending syslog messages to a remote log server.
- **Triage**: a quick first assessment of whether and how far something went wrong.
- **Order of volatility**: collecting the evidence that disappears fastest first.
- **Persistence**: how an intruder makes sure they can get back in, such as cron jobs, keys and services.
