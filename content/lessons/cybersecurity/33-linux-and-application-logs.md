# Module 33: Linux and Application Logs

Linux servers and the applications on them produce most of the evidence you will use when a web server, a database or an SSH service is attacked. This module shows where Linux logs live, how syslog and the systemd journal fit together, how to read authentication and `sudo` records, how to read web server and application logs, and how to search them quickly with `grep`, `awk` and `journalctl`. It teaches defensive log reading on systems you are responsible for. Addresses in examples come from the documentation ranges (192.0.2.0/24 and 198.51.100.0/24), and the example server is called `web01`.

## Lesson 1: Where Linux logs live

Imagine a ticket arrives: the web team thinks someone has been trying to get into `web01`, a Linux server, and wants to know what happened. The evidence exists, but Linux does not keep it in one place or one format. Some of it is in text files you can open with any editor, some is in binary files that look like garbage if you try, and some is in a database that only one command can read. By the end of this lesson you will know where to look first, why the file names change between distributions, and how to protect the logs themselves.

### The /var/log directory

Linux was designed so that programs report what they are doing by writing log messages, and by long convention those messages end up in the directory `/var/log`. Think of it as the server's filing cabinet. Each file is a folder for one kind of event, and the general rule is that the system writes to them continuously and rarely tidies up by itself.

The files you meet most often are these. `syslog` (on Debian and Ubuntu) or `messages` (on Red Hat, Rocky and Fedora) collects general system messages: services starting and stopping, hardware events, scheduled jobs. `auth.log` (Debian family) or `secure` (Red Hat family) holds authentication events, meaning logins, failed logins and use of `sudo`. `kern.log` records messages from the kernel, the core of the operating system, and `dmesg` holds the kernel messages from the most recent boot. If the audit daemon `auditd` is installed, `audit/audit.log` records detailed security events such as file access and command execution, which you will meet again in the endpoint logging module.

The two names for the authentication log trip up beginners because the content is the same kind of data, but the file is called something else. The reason is simply that two distribution families made different choices years ago and never merged them. When you sit down at an unfamiliar server, check which family it belongs to before you go looking for a file that may not exist. Network services follow the same habit of using their own subfolders: nginx writes under `/var/log/nginx/`, Apache under `/var/log/apache2/` on Debian-family systems or `/var/log/httpd/` on Red Hat-family systems, and databases such as MySQL and PostgreSQL have their own folders too.

### Login history in binary files

Three files in `/var/log` record who logged in, and they are not text. `wtmp` records successful logins and logouts, `btmp` records failed login attempts, and `lastlog` records the most recent login for each account. If you open them with `cat` your terminal fills with unreadable symbols, because the records are fixed-size binary structures rather than lines of text. Each has a command that reads it for you: `last` reads `wtmp`, `lastb` reads `btmp`, and `lastlog` reads `lastlog`.

On `web01`, running `last -n 5` might show that `alice` logged in from `198.51.100.23` this morning, while `sudo lastb -n 5` might show five failed attempts for the account `admin` from `192.0.2.44`. These commands are a fast first look, but they only cover logins that went through the standard login machinery. A service that does its own authentication, such as a web application, will not appear in them, which is why you also need the other logs in this module.

### Permissions and trust

Logs hold usernames, addresses and sometimes mistakes such as a password typed into a username field. For that reason most of them can be read only by root or by a logging group, and you will need `sudo` to read many of them. The permissions matter for a second reason that is easy to miss: a log is evidence, and evidence is only useful if nobody can tamper with it. If a normal user can write to a log file, they can add false entries or, worse for an investigator, an attacker who gains root can simply delete the lines that show how they got in.

This is why defenders do not rely on logs that sit only on the machine that produced them. If `web01` is compromised, you cannot fully trust what its own disk says about the compromise. The standard answer, which you met in the logging fundamentals module, is **log forwarding**: sending a copy of each important log to a separate collector as it is written, so that the attacker would have to compromise two systems to cover their tracks. When you review a server, ask both questions: where are the logs here, and where else do copies exist?

### Finding what is there

You do not need to memorise every file name. A few commands show you what a particular server has. `ls -lt /var/log` lists files with the most recently changed first, which immediately shows which logs are active. `find /var/log -type f -mtime -1` lists files written in the last day. Together with `cat /etc/os-release`, which names the distribution, they let you build a map of an unfamiliar server in under a minute and decide which files to read first for the incident at hand.

### In practice

- List the log directory, newest files last, and check owners and permissions:

```bash
sudo ls -lt /var/log | head -n 20
```

The first column of each line shows the permissions. A line beginning `-rw-r-----` with owner `root` and group `adm` means only root and members of the `adm` group can read it, which is what you want.

- Find which distribution family you are on, so you know whether to look for `auth.log` or `secure`:

```bash
cat /etc/os-release | head -n 3
ls /var/log/auth.log /var/log/secure 2>/dev/null
```

Only the file that exists will be printed, because `2>/dev/null` discards the error message for the one that does not.

- Read login history from the binary files, which a plain `cat` cannot do:

```bash
last -n 10
sudo lastb -n 10
lastlog | head -n 10
```

- See which files were written to in the last day:

```bash
sudo find /var/log -type f -mtime -1 -size +0 | sort
```

### Common mistakes

- Opening `wtmp` or `btmp` with `cat` or `less` and seeing garbage. Use `last` and `lastb`.
- Assuming every distribution uses the same file names. `auth.log` and `secure` hold the same kind of data.
- Never checking permissions, so any local user can read or write sensitive logs.
- Looking only on the server and forgetting that the evidence may already have been forwarded to a central system.

### Key ideas

- Traditional log files live under `/var/log`, and reading many of them needs root.
- The authentication log is `auth.log` on Debian and Ubuntu and `secure` on Red Hat family systems. Service logs sit in their own subfolders.
- `wtmp`, `btmp` and `lastlog` are binary, and are read with `last`, `lastb` and `lastlog`.
- Logs on a compromised host cannot be fully trusted, so important logs should also be forwarded to a separate collector.

### Key terms

- **/var/log**: the standard directory for log files on Linux.
- **wtmp and btmp**: binary files recording successful and failed logins.
- **auth.log / secure**: the authentication log on Debian-family and Red Hat-family systems.
- **Log forwarding**: sending copies of logs to a central collector.

## Lesson 2: syslog, journald and journalctl

When you read the logs on `web01` you will find that some events appear in `/var/log/syslog` and some only when you run a command called `journalctl`. That is because a modern Linux server runs two logging systems side by side. Understanding how they relate stops you from missing evidence and explains a mistake that has cost many investigators their data: a journal that quietly vanished at reboot. This lesson explains both systems, how they cooperate, and how to query the newer one.

### syslog: the classic system

**syslog** is both a message format and a service. Programs hand a short text message to the syslog service, tagged with two labels. The **facility** says what kind of program sent it, such as `auth` for login-related software, `kern` for the kernel, `mail` or `cron`. The **severity** says how serious it is, from `debug` (detail for developers) up through `info`, `notice`, `warning`, `err`, `crit`, `alert` and `emerg` (the system is unusable). The service then follows rules that say, for example, "send everything with facility `auth` to `auth.log`", and so a single stream of messages is sorted into the files you saw in the last lesson.

On most Linux servers the syslog service is **rsyslog**, whose rules live in `/etc/rsyslog.conf` and in files under `/etc/rsyslog.d/`. Besides writing files, rsyslog can send messages over the network to a central collector, which is how many servers forward their logs. Its strength is that the output is plain text, easy to search with simple tools and to ship anywhere. Its weakness is that each line is only text: to find which program wrote a line you have to read the line.

### journald: the structured system

**systemd-journald** is the logging service that comes with systemd, the system that starts and manages services on most modern distributions. It collects everything a service prints to its output, messages from the kernel and messages sent to syslog, and stores them in a binary journal. Each entry is saved with fields attached: the unit (the service) that produced it, the process ID, the user ID, the priority and the time. Because the fields are stored separately, you can ask a precise question such as "all warnings from the SSH service since yesterday" without guessing with text patterns.

You read the journal with **`journalctl`**. On its own it prints everything, oldest first, which is rarely useful, so you narrow it with filters. `-u ssh` limits output to one service. `--since "1 hour ago"` and `--until` limit it by time. `-p err` shows messages of priority `err` and more severe. `-b` means the current boot, and `-b -1` means the previous boot, which is invaluable after an unexpected reboot. `-k` shows kernel messages. `-o json` prints each entry as structured data, which is how you find out which fields exist to filter on. Filters combine: each one narrows the result further.

### How the two work together

On a typical Ubuntu or Debian server both run. Journald collects all the output, and rsyslog reads from journald or receives the messages and writes the text files in `/var/log`. That is why `auth.log` and the journal usually show the same SSH events. It also explains a practical rule: if a file in `/var/log` is missing or empty, check the journal, and if the journal has gaps, check the files. Some newer distributions install only journald, so there is no `auth.log` at all, and `journalctl` is then the only place to look.

One detail catches people out: the name of the SSH service differs. On Debian and Ubuntu the unit is `ssh`; on Red Hat family systems it is `sshd`. If `journalctl -u ssh` returns nothing on a Rocky Linux server, the logs are not missing, you have asked for a unit that does not exist. Run `systemctl list-units --type=service | grep -i ssh` to see the real name.

### Will the journal survive a reboot?

Journald decides where to keep the journal using the `Storage=` setting in `/etc/systemd/journald.conf`. The value `auto` (the setting many distributions ship with; the compiled-in default is chosen by whoever builds systemd, so check your own server) stores the journal on disk only if the directory `/var/log/journal` exists. If the directory does not exist, the journal is kept in memory under `/run/log/journal`, and **every entry is lost when the machine reboots**. This matters during an incident because attackers, and ordinary crashes, often end in a reboot. Setting `Storage=persistent` makes journald create the directory and keep logs across reboots. The journal also has size and age limits, such as `SystemMaxUse=` and `MaxRetentionSec=`. If they are too small, old entries are discarded to make room, and the events from last week may be gone when you need them. Set them to match how long your organisation needs to keep logs.

### In practice

- Show what happened to one service in the last hour. `--no-pager` stops the output being sent to a pager so you can pipe it into other commands:

```bash
sudo journalctl -u ssh --since "1 hour ago" --no-pager
```

- On Red Hat-family systems the service is named `sshd`, so check the unit name first:

```bash
systemctl list-units --type=service | grep -i ssh
```

- Show only warnings and worse from the previous boot, for example after an unexpected reboot:

```bash
sudo journalctl -b -1 -p warning --no-pager | tail -n 30
```

If this prints "no persistent journal" or nothing at all, the journal was kept in memory and lost.

- Print one entry as JSON to see the fields you can filter on, then filter by one of them:

```bash
sudo journalctl -u ssh -n 1 -o json-pretty
sudo journalctl _SYSTEMD_UNIT=ssh.service _PID=812 --since today
```

- Check whether the journal survives a reboot, and how much space it uses:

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

### Key ideas

- syslog sorts messages by facility and severity into text files; rsyslog is the common implementation and can forward logs over the network.
- journald stores structured binary entries with fields such as unit, process ID and priority, and `journalctl` filters on them.
- Both usually run together, so check both when evidence seems to be missing.
- Without `/var/log/journal`, the journal lives in memory and is lost at reboot. `Storage=persistent` fixes that.
- Size and age limits decide how far back the journal reaches.

### Key terms

- **rsyslog**: a common syslog daemon that writes and forwards log messages.
- **Facility and severity**: the two labels on a syslog message, naming the kind of sender and how serious the message is.
- **journald**: the systemd service that collects and stores logs in the journal.
- **journalctl**: the command that reads and filters the journal.
- **Persistent journal**: a journal stored on disk that survives reboots.

## Lesson 3: Authentication and sudo logs

Every investigation of a server starts with three questions: who logged in, who tried and failed, and who became root. Authentication logs answer all three. Using the ticket for `web01`, this lesson shows how SSH and `sudo` events appear, how to tell routine background noise from a real warning, and which settings turn what you learn into protection.

### Reading SSH events

SSH, or Secure Shell, is how administrators log in to Linux servers remotely. The SSH server program, `sshd`, writes a line for every attempt. A failed attempt looks like this:

```text
Dec 16 09:15:02 web01 sshd[812]: Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2
```

Read it from left to right. The time and host name come first. Then `sshd[812]` tells you the program and its process ID. `Failed password` says what happened. `invalid user admin` means the account `admin` does not exist on this server, so the person was guessing a name; if the account existed, the line would read `Failed password for deploy` without the words "invalid user". Last come the source address and the port the connection used. A success reads `Accepted password for alice from ...` or `Accepted publickey for alice from ...`, the second meaning the person proved their identity with a cryptographic key instead of a password.

The details to extract from every line are the same: who (the account), from where (the address) and how it ended (failed or accepted). Almost every question in an SSH investigation is a count or a comparison of these three values.

### Telling noise from a warning

Any server with SSH open to the internet receives failed logins all day. Automated scanners try common names such as `admin`, `test` and `oracle` with common passwords. Two names help you describe what you see. **Brute force** means trying many passwords against one account. **Password spraying** means trying one or a few likely passwords against many accounts, which stays under the lockout limit on each account. In the log, brute force shows as many failures for one user name, and spraying as failures across many different names.

A pile of failures from one address is normal, and alarming yourself over each one will exhaust you. The event that matters is a **success after failures**: an `Accepted` line from an address that had many `Failed` lines just before. That sequence means someone guessed correctly, or reused a stolen password, and the account must be treated as compromised. Look also for a success from an address that is unusual for that user, or at an unusual hour.

### sudo and su

Once someone is logged in, the next question is what they did with their power. The `sudo` command lets a permitted user run a command as root, and it logs each use: who ran it, the directory they were in, the account it ran as and the exact command. A line such as `alice : TTY=pts/0 ; PWD=/home/alice ; USER=root ; COMMAND=/usr/bin/cat /etc/shadow` shows that `alice` read the password hash file as root. Failures are recorded as well: `NOT in sudoers` means someone without permission tried, and `authentication failure` means the password was wrong. A normal user suddenly attempting `sudo` on a server they never administer is a signal worth following.

The same area of the log shows **PAM** messages. PAM, the Pluggable Authentication Modules framework, is the layer Linux programs use to check passwords and open sessions. Lines such as `pam_unix(sshd:session): session opened for user alice` mark the start and end of a logon, so they let you compute how long someone was connected. Changes to accounts, such as `useradd` and `usermod`, are logged in the same file. For more detail on who changed `/etc/passwd`, `/etc/shadow` or `/etc/sudoers`, the audit system `auditd` can watch those files.

### From evidence to controls

The point of reading logs is to decide what to change. If you see constant password guessing, the strongest fix is to stop accepting passwords over SSH at all. Setting `PasswordAuthentication no` in `/etc/ssh/sshd_config` forces key-based login, and there is then nothing to guess. `PermitRootLogin no` stops anyone logging in directly as root, so every administrative action is traced to a named person through `sudo`. `AllowUsers` limits SSH to listed accounts, and a firewall rule can limit it to known addresses. A tool such as **fail2ban** reads the log and temporarily blocks addresses after repeated failures, which cuts the noise. Multi-factor authentication adds a second proof where the system supports it. Finally, `LogLevel` in `sshd_config` defaults to `INFO`; raising it to `VERBOSE` makes `sshd` log more detail about each login, which in common OpenSSH builds includes the fingerprint of the key used, so you can tie a login to a particular key. Test this on your own server before relying on it.

Be careful with blocking tools. A fail2ban rule that bans after three failures can lock out a colleague who mistyped a password, and an attacker who can make requests look like they come from your address could abuse it. Test the threshold, and always keep a way in that does not depend on the blocked network.

### In practice

- List successful logins and `sudo` activity today from the journal (use `sshd` instead of `ssh` on Red Hat-family systems):

```bash
sudo journalctl -u ssh --since today | grep "Accepted"
sudo journalctl _COMM=sudo --since today --no-pager
```

The second command filters on the program name `sudo`, so it shows every sudo record without relying on a text pattern.

- On a system with a text authentication log, look for failed or unauthorised `sudo` use:

```bash
sudo grep -E "NOT in sudoers|authentication failure" /var/log/auth.log | tail -n 20
```

- Check the settings that decide whether passwords and root login are allowed. `sshd -T` prints the configuration the server is actually using, after all files are combined:

```bash
sudo sshd -T | grep -E "^(passwordauthentication|permitrootlogin|loglevel)"
```

- If `Accepted` follows many `Failed` lines for the same address, extract that address's lines in order and read them as a story. Do that by hand first so you understand the pattern before you script it:

```bash
sudo grep "192.0.2.44" /var/log/auth.log | grep -E "Failed|Accepted"
```

### Common mistakes

- Treating every failed login as an attack. Look for patterns: volume, targeted accounts and above all a later success.
- Missing `sudo` and `su` records because only SSH was checked.
- Leaving password login and root login enabled on internet-facing servers.
- Banning an address after a single event and locking out a real user.
- Giving up on the logs because of their volume, instead of filtering to the events that matter.

### Key ideas

- An SSH line tells you who, from where and how it ended: the account, the source address and failed or accepted.
- Failures from the internet are routine; a success after many failures from one address is the event to investigate.
- `sudo` records each elevated command with user, directory, target account and command; PAM records session starts and ends.
- Logs lead to controls: key-only login, no direct root login, limited users and addresses, fail2ban and multi-factor authentication.

### Key terms

- **Brute force**: guessing many passwords for one account.
- **Password spraying**: trying one or a few common passwords across many accounts.
- **PAM**: the Linux framework that handles authentication and writes session records.
- **fail2ban**: a tool that reads logs and temporarily blocks addresses with repeated failures.

## Lesson 4: Web server and application logs

The operating system logs tell you who logged in. They tell you almost nothing about what happened inside the website that runs on the server, and a website is usually the most exposed part of the system, reachable by anyone on the internet. For that you read the web server and application logs. This lesson explains the two web logs, how to read one line of an access log, how to recognise attack attempts without mistaking them for successes, and what applications and proxies add.

### The access log and the error log

A web server such as nginx or Apache keeps two main logs. The **access log** has one line for every request it received, successful or not. The **error log** records problems in the server or the application behind it: a crashed script, a missing file, a configuration mistake. They answer different questions. The access log tells you what was asked for and how the server replied; the error log often explains why the reply was odd. Reading only one gives you half the picture.

On `web01` running nginx, they are `/var/log/nginx/access.log` and `/var/log/nginx/error.log`. Apache on Debian-family systems uses `access.log` and `error.log` under `/var/log/apache2/`, while on Red Hat-family systems it uses `access_log` and `error_log` under `/var/log/httpd/`.

### Reading one access log line

Most servers write the **Combined Log Format** by default. One line looks like this:

```text
192.0.2.44 - - [16/Dec/2026:09:20:11 +0000] "GET /index.php?id=1%27%20OR%201=1-- HTTP/1.1" 200 5123 "-" "curl/8.5.0"
```

From the left: the client address `192.0.2.44`; two fields for identity and user name, which are usually a dash because they are rarely used; the time in square brackets; the request in quotes, which is the method (`GET`), the path with its query string and the protocol; the **status code** `200`; the size of the response in bytes, `5123`; the referrer, the page the visitor came from, here a dash; and finally the **user agent**, which names the software that made the request. This one says `curl`, a command-line tool, rather than a browser, which is not suspicious on its own but fits an automated test.

The status code is your quickest triage tool. Codes starting with 2 mean success. Codes starting with 3 are redirects. Codes starting with 4 mean the client asked for something wrong or not allowed: a run of `404` (not found) from one address suggests someone scanning for pages, and repeated `401` or `403` suggests probing or password guessing. Codes starting with 5 are server errors, and a burst of `500` right after strange requests can mean someone is hitting bugs.

### Recognising attack attempts

Attack attempts leave recognisable shapes in the request path and query string. Requests for files your site does not have, such as `/.env`, `/phpmyadmin` or `/wp-login.php` on a site that does not use WordPress, are scanners checking for common weaknesses. The string `../` in a path is a **path traversal** attempt to climb out of the web folder and read other files. An encoded `' OR 1=1` in a query, like the one above, is a test for **SQL injection**, where input is mistakenly treated as database commands. A `<script>` tag in a parameter is a test for **cross-site scripting (XSS)**, where input is mistakenly treated as code to run in another visitor's browser. OWASP, the Open Worldwide Application Security Project, describes each of these in its Top 10.

The most important habit is to separate an attempt from a success. A request in the log proves that someone tried something, not that it worked. Check the status code and the response size. A `404` or `403` to `/.env` means the server refused, and the attempt failed. A `200` with a large response to that same request would mean the file was handed over, and is an incident. In the SQL injection line above, `200` and 5123 bytes only show that the server answered; you would compare with the size of a normal response for that page and check the database log to learn whether data leaked.

### Proxies, applications and databases

Many sites sit behind a **reverse proxy** or load balancer, a server that receives client requests and forwards them to the real web server. When it does, the web server sees the proxy's address as the client in every log line, and the real visitor is hidden. The proxy normally passes the true address in a header such as `X-Forwarded-For`. Configure the web server to log it, and trust it only from your own proxies, because any client can send a false header to hide its origin.

Applications write their own logs too, covering logins, errors and administrator actions. A useful application log records who did what and with what result, and never records passwords, session tokens or full card numbers. Because attackers can type newline characters into input fields, an application that writes raw input into log lines can be tricked into creating fake entries, so write structured fields where you can. Databases such as PostgreSQL and MySQL can log failed logins, slow queries and errors, but their defaults are often minimal, so switch on what you need. A **web application firewall (WAF)**, a filter placed in front of a site, keeps its own log of blocked requests, which shows attacks that never reached the application.

### In practice

- Show the last requests that returned server errors. In the Combined format the status code is the ninth space-separated field, which `awk` calls `$9`:

```bash
sudo awk '$9 ~ /^5/' /var/log/nginx/access.log | tail -n 10
```

- Look for probes of sensitive paths and traversal strings, then check the status codes on any hits:

```bash
sudo grep -E "\.env|wp-login|phpmyadmin|\.\./" /var/log/nginx/access.log | tail -n 20
```

- Watch the error log live while you reproduce a problem (press Ctrl+C to stop), and check which log format and files nginx is configured to use:

```bash
sudo tail -f /var/log/nginx/error.log
sudo nginx -T 2>/dev/null | grep -E "log_format|access_log"
```

### Common mistakes

- Reading only the access log and ignoring the error log, which often explains why a request behaved oddly.
- Treating a request in the log as a successful attack. Check the response code and size.
- Trusting `X-Forwarded-For` from any client, so attackers can make requests look as if they came from somewhere else.
- Logging sensitive values such as passwords or session tokens in query strings, then keeping those logs for a year.
- Turning on debug logging in production and filling the disk.

### Key ideas

- The access log records each request; the error log records problems. Use both.
- One Combined Log Format line gives address, time, request, status, size, referrer and user agent.
- Status classes triage quickly: 2xx success, 3xx redirect, 4xx client error or probing, 5xx server error.
- Odd paths, `../`, encoded quotes and `<script>` mark attempts; the status code and size show whether they worked.
- Behind a reverse proxy, log the forwarded client address and trust it only from known proxies.

### Key terms

- **Access log**: a record of each request a web server received.
- **Combined Log Format**: a standard access log layout with address, time, request, status, size, referrer and user agent.
- **SQL injection / XSS / path traversal**: common web attacks that appear as odd characters in requests.
- **Reverse proxy**: a server that forwards client requests to the real web server and can hide the client address.
- **Web application firewall (WAF)**: a filter in front of a site that blocks suspicious requests and logs them.

## Lesson 5: Searching logs with grep, awk and journalctl

The server `web01` may write thousands of log lines an hour, and reading them one by one is not an option. What you need is a way to ask a question and get only the lines that answer it. A small set of command-line tools does this well enough for a first look at one machine, and the module project asks you to use them to find who tried to log in over SSH and whether anyone got in. This lesson teaches each tool, then joins them into one pipeline.

### Finding lines with grep

`grep` prints the lines of a file that match a pattern. `grep "Failed password" /var/log/auth.log` prints every failed SSH login. A few options cover most needs: `-i` ignores upper and lower case, `-v` inverts the match to show lines that do not contain the pattern, `-c` counts matching lines instead of printing them, `-E` allows extended patterns such as `Failed|Accepted` to match either word, and `-A 2` or `-B 2` print two lines after or before each match so you can see context.

Searching is a way of asking yes-or-no questions of every line. The skill is choosing a pattern that is specific enough. `grep "Failed"` also matches unrelated lines from other programs, while `grep "sshd.*Failed password"` matches only SSH.

### Picking out columns with awk

`grep` selects whole lines; **awk** picks fields from within them. It splits each line on spaces and calls the pieces `$1`, `$2`, `$3` and so on. In the web access log, `$1` is the client address and `$9` the status code, so `awk '{print $1}' access.log` prints one address per line, and `awk '$9 == 404' access.log` prints only the lines whose status is 404.

Counting fields by position works when every line has the same shape, as web logs do, but breaks on SSH lines. Compare `Failed password for deploy from 192.0.2.44 port 52130` with `Failed password for invalid user admin from 192.0.2.44 port 52114`. The second has two extra words, so the address is at a different position. A pipeline that takes the fifth field from the end fails on half the lines. The robust method is to find the word `from` and take the field after it, which awk can do with a short loop: `{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}`. `NF` is the number of fields on the line, and `$(i+1)` is the field following the current one.

### Counting and ranking

To turn a long list of addresses into an answer, count how often each appears. Three small programs combine for this. `sort` puts identical lines next to each other. `uniq -c` collapses runs of identical adjacent lines into one line with a count in front. `sort -rn` then sorts those counts numerically from largest to smallest, and `head` keeps the top few. The order matters: `uniq` only merges lines that are next to each other, so skipping the first `sort` produces wrong counts without any warning. Connecting programs with the pipe character `|`, where the output of one becomes the input of the next, is the habit that makes this work.

Run against `web01`, the result might be `412 192.0.2.44` and `3 198.51.100.23`: one address with hundreds of failures stands out. A count tells you where to look. It does not tell you what happened, and you then read the lines for the address that stands out.

### The journal and rotated logs

On a server without `auth.log`, get the same lines from the journal. `journalctl` can already filter by service and time, which narrows the data before you search it: use `--since` and `--until` first, because searching a week of entries when you only need an hour is slow. Pipe the text output into the same tools.

Old logs are also not in the current file. A tool called **logrotate** renames the active log on a schedule (so `auth.log` becomes `auth.log.1`, then `auth.log.2.gz` compressed), starts a fresh file and deletes the oldest after a set number of rotations. The settings are in `/etc/logrotate.conf` and `/etc/logrotate.d/`. Two consequences follow. To search history, use `zgrep`, which reads compressed files as well as plain ones, with a wildcard such as `auth.log*`. And rotation sets your **retention**, how far back evidence goes: if the configuration keeps four weekly files, you have about a month. Match it to your policy, or ship the logs elsewhere before they rotate away.

### Working safely

If the log might become evidence, work on a copy and never edit the original, and write down the commands you used so someone else can repeat them. Be careful with commands run as root that you do not fully understand, because a mistyped option on a log file can overwrite or delete the very evidence you came to read. These tools suit quick work on one server. When you need to search many servers at once or over months, a SIEM, which you will meet in module 34, does the same job at scale.

### In practice

- Count failed SSH logins by source address, which is the core of the module project. Match on the word `from` so the invalid-user lines are included:

```bash
sudo grep "Failed password" /var/log/auth.log \
  | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -rn | head
```

Each output line is a count followed by an address. The backslashes only continue the command on the next line.

- Do the same from the journal on a system without `/var/log/auth.log`:

```bash
sudo journalctl -u ssh --since "24 hours ago" --no-pager \
  | grep "Failed password" \
  | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -rn | head
```

- Check whether the top address later logged in successfully. Replace the address with one from your ranking:

```bash
sudo grep "192.0.2.44" /var/log/auth.log | grep -E "Failed|Accepted"
```

If an `Accepted` line appears after the failures, recommend a password reset for that account and key-only login as the control.

- Search the rotated, compressed files as well as the current one, and count the most requested paths on the web server:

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

### Key ideas

- `grep` selects lines, `awk` selects fields, and `sort | uniq -c | sort -rn | head` ranks values.
- Anchor on words such as `from` rather than field positions when line formats vary.
- Narrow with `journalctl --since` first, then pipe into text tools.
- Rotated logs are `.1` or `.gz` files; `zgrep` reads them, and rotation settings decide retention.
- Work on copies, record your commands and use a count as a pointer, not a verdict.

### Key terms

- **grep**: a command that finds lines matching a pattern.
- **awk**: a command that works on the fields of each line.
- **Pipe**: the `|` symbol that sends one command's output into the next command.
- **logrotate**: the tool that renames, compresses and deletes old log files.
- **Retention**: how long logs are kept before they are deleted.
- **Triage**: a quick first pass to decide what needs a closer look.
