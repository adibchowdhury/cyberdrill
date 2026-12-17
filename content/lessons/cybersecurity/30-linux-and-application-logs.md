# Module 30: Linux and Application Logs

Linux servers and the applications on them produce most of the evidence you will use when a web server, a database or an SSH service is attacked. This module shows where Linux logs live, how syslog and the systemd journal fit together, how to read authentication and `sudo` records, how to read web server and application logs, and how to search them quickly with `grep`, `awk` and `journalctl`. It teaches defensive log reading on systems you are responsible for. Addresses in examples come from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24).

## Lesson 1: Where Linux logs live

Before you can read a log, you need to know where it is. Linux scatters logs across a few directories, and the layout differs a little between distributions.

### Key ideas
- Most traditional log files live under **`/var/log`**. Reading many of them needs root, because they can hold usernames, addresses and sometimes secrets.
- Common files: `syslog` or `messages` (general system messages), `auth.log` (Debian and Ubuntu) or `secure` (RHEL, Rocky and Fedora) for authentication, `kern.log` (kernel), `dmesg` (boot messages), and `audit/audit.log` when `auditd` is running.
- Login history is kept in binary files: **`/var/log/wtmp`** (successful logins, read with `last`), **`/var/log/btmp`** (failed logins, read with `lastb`) and `/var/log/lastlog` (last login per account, read with `lastlog`).
- Services write their own logs in subfolders, for example `/var/log/nginx/`, `/var/log/apache2/` (Debian family) or `/var/log/httpd/` (RHEL family), `/var/log/mysql/` and `/var/log/postgresql/`.
- Modern distributions also run **systemd-journald**, which stores logs in a binary journal. Whether the journal survives a reboot depends on whether `/var/log/journal` exists (see lesson 2).
- File permissions matter. Logs should be owned by root or a logging group and not be world-writable. If an attacker can write to a log, they can add fake entries.
- Knowing the layout also tells you what to **forward**: the logs on a compromised host cannot be fully trusted (module 28), so important files should also be sent to a central collector.

### In practice
- List the log directory, newest files last, and check the permissions:

```bash
sudo ls -lt /var/log | head -n 20
```

- Find which distribution family you are on, so you know whether to look for `auth.log` or `secure`:

```bash
cat /etc/os-release | head -n 3
ls /var/log/auth.log /var/log/secure 2>/dev/null
```

- Read login history from the binary files, which a plain `cat` cannot do:

```bash
last -n 10
sudo lastb -n 10
lastlog | head -n 10
```

- See which services have logs of their own, and which files were written to today:

```bash
sudo find /var/log -type f -mtime -1 -size +0 | sort
```

### Common mistakes
- Opening `wtmp` or `btmp` with `cat` or `less` and seeing garbage. Use `last` and `lastb`.
- Assuming every distribution uses the same file names. `auth.log` and `secure` hold the same kind of data.
- Never checking permissions, so any local user can read or write sensitive logs.
- Looking only on the server and forgetting that the evidence may already have been forwarded to a central system.

### Key terms
- **/var/log**: the standard directory for log files on Linux.
- **wtmp and btmp**: binary files recording successful and failed logins.
- **auth.log / secure**: the authentication log on Debian-family and RHEL-family systems.
- **Log forwarding**: sending copies of logs to a central collector.

## Lesson 2: syslog, journald and journalctl

Linux has two logging systems that usually work side by side: classic **syslog** (such as rsyslog) writing text files, and **journald**, which stores structured binary records.

### Key ideas
- **syslog** daemons such as **rsyslog** receive messages from programs, sort them by **facility** and **severity** (module 28) and write them to files or forward them over the network. Rules live in `/etc/rsyslog.conf` and `/etc/rsyslog.d/`.
- **systemd-journald** collects output from services, the kernel and syslog calls. It stores fields such as the unit name, process ID, user ID and priority with each entry, so you can filter by field instead of guessing with text.
- The two are often combined: journald collects everything, and rsyslog reads from it to write the text files in `/var/log` and to forward logs.
- Journal storage is controlled by `Storage=` in `/etc/systemd/journald.conf`. With `Storage=auto` (the default), the journal is kept on disk only if `/var/log/journal` exists; otherwise it lives in memory under `/run/log/journal` and is **lost at reboot**. Setting `Storage=persistent` keeps it.
- **`journalctl`** reads the journal. Useful filters: `-u <unit>` (one service), `--since` and `--until` (time range), `-p` (priority), `-b` (current boot, `-b -1` for the previous one), `-k` (kernel messages) and `-o json` (structured output).
- Priorities follow syslog severity: `-p err` shows errors and anything more severe, and `-p warning..err` shows a range.
- The journal can be limited by size and age (`SystemMaxUse=`, `MaxRetentionSec=`). Set them deliberately, or the journal may rotate away the events you need.

### In practice
- Show what happened to one service in the last hour, without a pager so you can pipe the output:

```bash
sudo journalctl -u ssh --since "1 hour ago" --no-pager
```

- On RHEL-family systems the service is named `sshd`, so check the unit name first:

```bash
systemctl list-units --type=service | grep -i ssh
```

- Show only warnings and worse from the previous boot, which is useful after an unexpected reboot:

```bash
sudo journalctl -b -1 -p warning --no-pager | tail -n 30
```

- Output one entry as JSON to see the fields you can filter on, then filter on one of them:

```bash
sudo journalctl -u ssh -n 1 -o json-pretty
sudo journalctl _SYSTEMD_UNIT=ssh.service _PID=812 --since today
```

- Check whether the journal will survive a reboot, and how much space it uses:

```bash
ls -ld /var/log/journal
journalctl --disk-usage
grep -E '^\s*Storage' /etc/systemd/journald.conf
```

### Common mistakes
- Discovering after an incident that the journal was only in memory and the reboot erased it.
- Reading `/var/log/syslog` only, and missing entries that exist only in the journal.
- Using the wrong unit name (`ssh` versus `sshd`) and concluding there are no logs.
- Letting size limits rotate out old entries, then wondering where last week went.

### Key terms
- **rsyslog**: a common syslog daemon that writes and forwards log messages.
- **journald**: the systemd service that collects and stores logs in the journal.
- **journalctl**: the command that reads and filters the journal.
- **Persistent journal**: a journal stored on disk that survives reboots.

## Lesson 3: Authentication and sudo logs

Authentication logs answer the question every investigation starts with: who logged in, who failed to, and who became root.

### Key ideas
- SSH events are logged by `sshd` into the authentication log (or the journal). The messages that matter most are `Failed password for ...`, `Invalid user ...`, `Accepted password for ...` and `Accepted publickey for ...`. Each line includes the account, the source IP address and the port.
- A **password spraying or brute force** attempt shows up as many `Failed password` lines, often against `invalid user` names such as `admin` or `test`, from one address or from many. Internet-facing SSH servers receive these constantly, so a failed attempt is normal; **a success after many failures** is the event to investigate.
- `sudo` logs each command run with elevated rights, including the user, the working directory, the target user and the command. Failed attempts show `authentication failure` or `NOT in sudoers`. These entries help you spot privilege escalation and, in the journal, are tagged with `sudo`.
- PAM (Pluggable Authentication Modules) writes lines such as `pam_unix(sshd:session): session opened for user alice` and `pam_unix(su-l:session)` for `su`. They show logon, logoff and account changes.
- Account and group changes are recorded too: `useradd`, `usermod` and `groupadd` write to the authentication log, and `auditd` can record changes to `/etc/passwd`, `/etc/shadow` and `/etc/sudoers` in detail.
- Defensive controls follow from what the logs show: disable password logins in favour of keys (`PasswordAuthentication no` in `sshd_config`), disable direct root login (`PermitRootLogin no`), limit who can connect (`AllowUsers`, firewall rules), and add **fail2ban** or an equivalent to block repeat offenders. Use MFA where the system supports it.
- The `sshd` setting `LogLevel` controls detail. `VERBOSE` also logs the key fingerprint used for each login, which helps tie a login to a specific key.

### In practice
- A sample of what failed and successful SSH lines look like (documentation addresses):

```text
Dec 16 09:15:02 host1 sshd[812]: Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2
Dec 16 09:15:06 host1 sshd[812]: Failed password for deploy from 192.0.2.44 port 52130 ssh2
Dec 16 09:17:41 host1 sshd[890]: Accepted publickey for alice from 198.51.100.23 port 40122 ssh2
```

- List recent successful logins and `sudo` activity from the journal:

```bash
sudo journalctl -u ssh --since today | grep "Accepted"
sudo journalctl _COMM=sudo --since today --no-pager
```

- On a system with a text auth log, look for failed `sudo` use:

```bash
sudo grep -E "NOT in sudoers|authentication failure" /var/log/auth.log | tail -n 20
```

- Check the effective SSH settings that decide whether passwords and root login are allowed:

```bash
sudo sshd -T | grep -E "^(passwordauthentication|permitrootlogin|loglevel)"
```

- Find the successful logins that came from an address that also had many failures. Compare the two lists from earlier steps by hand first, then script it once you understand what you are looking for.

### Common mistakes
- Treating every failed login as an attack. Look for patterns: volume, targeted accounts and above all a later success.
- Missing `sudo` and `su` records because only SSH was checked.
- Leaving password login and root login on for internet-facing servers.
- Blocking an address after a single event and locking out a real user, or setting a fail2ban rule that can be abused to block legitimate addresses.
- Ignoring logs because of volume, instead of filtering to the events that matter.

### Key terms
- **Brute force**: guessing many passwords for an account.
- **Password spraying**: trying one or a few common passwords across many accounts.
- **PAM**: the Linux framework that handles authentication and writes session records.
- **fail2ban**: a tool that reads logs and temporarily blocks addresses with repeated failures.

## Lesson 4: Web server and application logs

Web servers and applications are the most exposed part of many systems. Their logs show probing, errors and abuse that the operating system never sees.

### Key ideas
- A web server keeps two main logs: the **access log** (one line per request) and the **error log** (server and application problems). nginx writes `access.log` and `error.log`; Apache writes `access.log` and `error.log` (Debian family) or `access_log` and `error_log` (RHEL family).
- The common default access format is the **Combined Log Format**: client address, identity, user, time, the request line, status code, response size, referrer and user agent.
- **Status codes** help triage. `2xx` is success, `3xx` is a redirect, `4xx` is a client error (many `404` from one address suggests scanning, many `401` or `403` suggests probing or password guessing) and `5xx` is a server error (a burst of `500` after strange requests can mean someone is finding bugs).
- Patterns that point to attacks: requests for paths that do not exist on your site (`/wp-login.php`, `/.env`, `/phpmyadmin`), `../` path traversal strings, `' OR 1=1` and `<script>` in query strings, and unusually long requests. These are signs of **SQL injection**, **cross-site scripting (XSS)** and **path traversal** attempts (OWASP Top 10 and OWASP's attack descriptions explain each one). A request in the log is only an attempt; check the status code and response size to see whether it worked.
- Requests may arrive through a **reverse proxy or load balancer**, so the logged address can be the proxy's. Configure the real client address (`X-Forwarded-For`, or the PROXY protocol) and log it, and only trust that header from known proxies because clients can forge it.
- Application logs (Java, Python, PHP, Node.js apps) record logins, errors and admin actions. Good ones log the user, the action and the result, and never log passwords, tokens or full card numbers. Log injection is real: unescaped user input in a log line can fake entries, so log structured fields where you can (module 28).
- Database logs matter too: PostgreSQL and MySQL can log failed logins, slow queries and errors. Enable what you need, since defaults are often minimal.
- A **web application firewall (WAF)** logs the requests it blocks. Those logs show attacks that never reached the application.

### In practice
- A sample access log line in Combined Log Format (documentation address):

```text
192.0.2.44 - - [16/Dec/2026:09:20:11 +0000] "GET /index.php?id=1%27%20OR%201=1-- HTTP/1.1" 200 5123 "-" "curl/8.5.0"
```

  The query contains an encoded `' OR 1=1--`, a classic SQL injection test. The `200` response means the server answered; whether it leaked data needs checking against the application and database logs.
- Show the last requests that returned server errors:

```bash
sudo awk '$9 ~ /^5/' /var/log/nginx/access.log | tail -n 10
```

- Look for probing of sensitive paths and traversal strings:

```bash
sudo grep -E "\.env|wp-login|phpmyadmin|\.\./" /var/log/nginx/access.log | tail -n 20
```

- Watch the error log live while you reproduce a problem, and check the log format the server uses:

```bash
sudo tail -f /var/log/nginx/error.log
sudo nginx -T 2>/dev/null | grep -E "log_format|access_log"
```

### Common mistakes
- Reading only the access log and ignoring the error log, which often explains why a request behaved oddly.
- Treating a request in the log as a successful attack. Check the response code and size.
- Trusting `X-Forwarded-For` from any client, so attackers can make their requests look like they came from somewhere else.
- Logging sensitive values such as passwords or session tokens in query strings, then keeping those logs for a year.
- Turning on debug logging in production and filling the disk.

### Key terms
- **Access log**: a record of each request a web server received.
- **Combined Log Format**: a standard access log layout with address, time, request, status, size, referrer and user agent.
- **SQL injection / XSS / path traversal**: common web attacks that appear as odd characters in requests.
- **Reverse proxy**: a server that forwards client requests to the real web server and can hide the client address.

## Lesson 5: Searching logs with grep, awk and journalctl

A busy server writes thousands of lines an hour. A few command-line tools let you cut that down to the lines that answer your question.

### Key ideas
- **`grep`** finds lines matching a pattern. Useful options: `-i` (ignore case), `-v` (exclude), `-E` (extended regular expressions), `-c` (count) and `-A` / `-B` (lines after or before a match).
- **`awk`** splits each line into fields (`$1`, `$2`, and so on) so you can pick, test or count columns. `awk '{print $1}'` prints the first field.
- **`sort`, `uniq -c` and `head`** turn a list into a ranking. The pattern `sort | uniq -c | sort -rn | head` counts how often each value appears and shows the top ones. `uniq` only collapses adjacent duplicates, so always `sort` first.
- **`journalctl`** does its own filtering by unit, time and priority; you can then pipe the text into the tools above. Use `--since` and `--until` to narrow time ranges before searching.
- **`zgrep` and `zcat`** read rotated, compressed logs such as `auth.log.2.gz`. Log rotation (**logrotate**) renames and compresses old files on a schedule, so older events are in `.1`, `.2.gz` and so on, and are deleted after a set number of rotations. Rotation settings live in `/etc/logrotate.conf` and `/etc/logrotate.d/`.
- Rotation counts toward your **retention** (module 28): if the config keeps four weekly files, you have about a month. Change it to match your policy, or ship the logs elsewhere before they rotate away.
- Work on a **copy** if the log may become evidence, and write down the commands you used. Never edit the original file.
- For large or long-running investigations, a **SIEM** (module 31) searches faster and across hosts. These commands are for quick triage on one machine.

### In practice
- Count failed SSH logins by source address, which is the core of the module project. The address is the field after the word `from`, but its position changes when the user is invalid, so match on the word instead of counting positions:

```bash
sudo grep "Failed password" /var/log/auth.log \
  | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -rn | head
```

- Do the same from the journal on a system without `/var/log/auth.log`:

```bash
sudo journalctl -u ssh --since "24 hours ago" --no-pager \
  | grep "Failed password" \
  | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -rn | head
```

- Check whether any address with failures later logged in successfully (replace the address with one from your ranking):

```bash
sudo grep "192.0.2.44" /var/log/auth.log | grep -E "Failed|Accepted"
```

- Search the rotated, compressed files as well as the current one, and count the top requested paths on a web server:

```bash
sudo zgrep "Failed password" /var/log/auth.log* | wc -l
sudo awk '{print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
```

- Review how long logs are kept:

```bash
cat /etc/logrotate.d/rsyslog
```

### Common mistakes
- Forgetting to `sort` before `uniq -c`, which gives wrong counts.
- Counting fields by position when the line format varies. Search for a word and take the next field instead.
- Searching only the current file and missing the older, rotated ones.
- Running a search on the only copy of evidence and altering it, or running commands as root that you do not understand.
- Treating a count as a conclusion. A high count shows where to look; the log lines themselves show what happened.

### Key terms
- **grep**: a command that finds lines matching a pattern.
- **awk**: a command that works on the fields of each line.
- **logrotate**: the tool that renames, compresses and deletes old log files.
- **Triage**: a quick first pass to decide what needs a closer look.
