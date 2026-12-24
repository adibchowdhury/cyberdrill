# Module 39: Linux Security Fundamentals

Security work on a server starts before any special tool. You decide what could go wrong, remove what the server does not need, give every account and process the least it needs, and write down what you changed. This module builds that habit around one example: web01, a new server that will host the company's internal website, installed from a standard Ubuntu or RHEL image and about to be connected to the office network. By the end you can take a fresh server through a repeatable hardening pass and prove with evidence that it was done.

## Lesson 1: Threats to Linux servers

A new server arrives. Before you touch a setting, you need to know what you are defending against, otherwise "make it secure" is just a feeling. This lesson names what security is trying to protect, shows how Linux servers are really compromised, and describes what an attacker does after getting in. By the end you can look at a server and ask the right four questions about it.

### What security protects

Security professionals describe the goals of security with three words, known together as the **CIA triad**. **Confidentiality** means only the right people can read data: the payroll file on web01 should not be readable by every account. **Integrity** means data and systems change only in approved ways: nobody should be able to alter the website's pages, or the programs that serve them, without permission. **Availability** means the service works when people need it: an attacker who cannot steal anything but can switch the server off has still done harm.

These three goals pull on each other. Locking a server in a cupboard with no network cable is good for confidentiality and terrible for availability. Most security decisions are a choice about how much of one goal to trade for another, and the right balance depends on the business. A payroll server leans towards confidentiality; a public website leans towards availability.

### How Linux servers are really compromised

It is a common belief that Linux is secure by default, so nothing needs doing. Linux has a strong permission model and a good record, but a server is only as safe as its configuration, and most breaches use ordinary weaknesses rather than clever tricks. Five come up again and again.

The first is weak or reused passwords on SSH, the remote login service. The second is software with a known flaw that was never patched: when a vulnerability is published, attackers start using it within days, while many servers stay unpatched for months. The third is a service that is exposed to the internet and should not be, such as a database listening on every address. The fourth is a permission mistake, such as a world-writable file or a `sudo` rule that allows far more than the person needs. The fifth is leaked credentials, such as a private key committed to a code repository or a password kept in a script. A vulnerable web application running on the server belongs on the list too, because a flaw in the website gives an attacker whatever rights the web server process has.

### Constant background noise

Attackers do not choose web01 by name. They run programs that scan whole ranges of internet addresses, look for open ports, and try common usernames such as `admin` and `root` with common passwords. A server with a public address usually shows failed SSH logins within minutes of being connected. This is normal and no reason for alarm, but it is a reason to turn off password logins in favour of keys, and to limit who can reach SSH at all. It also teaches a habit: an unusual number of failures from one place is background noise, while a single success from a country nobody works in is worth investigating.

### What an attacker does after getting in

Getting a foothold is rarely the goal. Once inside, an attacker typically does three things. First they try to **escalate privileges**, which means gaining more rights than they were given, usually by becoming `root`, the all-powerful account. Second they **persist**: they make sure they can return after a reboot or a password change, for instance by adding an SSH key to a user's file, a scheduled job in cron, or a new service. Third they **move** sideways to other machines, using the credentials and keys they can find on the first one.

Knowing this sequence tells you where to look when you suspect a break-in: unexpected keys, unexpected scheduled jobs, new accounts and new services. It also tells you why one compromised server is a danger to the others.

### Layers instead of one wall

No single control stops every attack, so servers are defended in layers, called **defence in depth**. Patching closes known flaws. Access control limits who can do what. A firewall limits what can be reached. Logging records what happened. Backups let you recover when everything else failed. Each layer covers a different failure, and an attacker has to defeat several.

Follow one attack on web01 through the layers. A flaw is found in the website's code. The firewall already limits the server to ports 22 and 443, so the attacker can only reach the website itself. The flaw lets them run commands, but the web server runs as an unprivileged account, so they cannot read other users' files. Logging records the strange requests, so an administrator can see what happened. A backup taken last night lets the team restore the site. No layer was perfect, but together they turned a disaster into an inconvenience.

### In practice

- See what failed logins your server is already receiving. The unit is named `ssh` on Ubuntu and `sshd` on RHEL:

```bash
sudo journalctl -u ssh --since today | grep -i "failed password" | tail     # Ubuntu
sudo journalctl -u sshd --since today | grep -i "failed password" | tail    # RHEL
```

- When you take over any server, ask four questions: what is exposed, who can log in, what is out of date, and how would I know if something went wrong? The rest of this module gives you commands for each.

### Common mistakes

- Believing "Linux is secure by default", so no hardening is needed.
- Protecting only against outside attackers and ignoring mistakes or misuse by insiders.
- Treating security as a one-time setup rather than ongoing patching and review.
- Fixing one weakness, such as SSH, and leaving other exposed services untouched.

### Key ideas

- The CIA triad: confidentiality, integrity, availability. Security decisions trade them against each other.
- Most compromises use ordinary weaknesses: weak passwords, missing patches, needless exposure, bad permissions, leaked credentials, vulnerable applications.
- Automated scanning means a public server is probed within minutes.
- After entry an attacker escalates, persists and moves sideways.
- Defence is layered, because every single control can fail.

### Key terms

- **CIA triad**: confidentiality, integrity and availability, the three goals of security.
- **Vulnerability**: a weakness that could be used to harm a system.
- **Privilege escalation**: gaining more access than was granted, often to `root`.
- **Persistence**: an attacker's way of keeping access after a reboot or password change.
- **Defence in depth**: using several layers of controls so one failure is not fatal.

## Lesson 2: Attack surface and least privilege

The cheapest security improvement on web01 costs nothing to buy: take away what is not needed. Every open port, running service, account and installed package is something an attacker could try to use, and every one you remove is a way in that no longer exists. This lesson teaches two ideas, the attack surface and least privilege, and the commands for measuring both on a real server.

### The attack surface

The **attack surface** is everything an attacker can reach or abuse. It includes the network ports where programs listen for connections, the software installed, the user accounts, the scheduled jobs, and the files that are readable or writable by people who should not touch them. Think of a house: each door and window is a way in, and a house with two doors is easier to protect than one with twelve, even if all twelve have locks.

Measuring the surface comes first. On web01 the question is "what is listening?", and the answer comes from `ss`, the socket statistics tool. A web server should listen on ports 80 or 443 and SSH on 22. If `ss` also shows a database port open to the whole network, that is an unnecessary door. Next come the accounts: who can log in, and who has `sudo`. Then files: what is world-writable and what runs with special rights.

Here is what `ss -tulpn` output looks like and how to read it. A line such as `tcp LISTEN 0 511 0.0.0.0:443 0.0.0.0:* users:(("nginx",pid=812,fd=6))` says that the program nginx listens on port 443 on every IPv4 address, which is right for a web server. A line such as `tcp LISTEN 0 128 127.0.0.1:5432 ... users:(("postgres",pid=640,fd=5))` shows PostgreSQL reachable only from web01 itself, which is also fine. The same line with `0.0.0.0:5432` would be a finding: the database would accept connections from the whole network.

### Least privilege

**Least privilege** means that every user, program and service gets only the access its job needs, and no more. The reason is damage limitation. If the web server program is taken over by an attacker through a flaw in the website, the attacker inherits the rights of the account it runs as. If that account is `root`, the whole machine is lost. If it is an unprivileged account that can read only the website's files, the attacker has a much smaller prize.

In practice this means running each service as its own **service account**: an ordinary account that exists for a program, not a person. The names differ by distribution; the web server runs as `www-data` on Debian and Ubuntu, and as `apache` or `nginx` on the Red Hat family. Such accounts should have no login shell, such as `/usr/sbin/nologin`, so nobody can sign in as them.

It also applies to people. Administrators should not use `root` for routine work. Instead, they use `sudo` for the specific tasks that need it, which has two benefits. The action is logged against a named person, so you can later see who did what, and a mistyped command does not have the full power of `root` waiting behind it. Keep `sudo` rules narrow: allow the commands a person really needs rather than everything.

### Permissions and special bits

File permissions are the third place least privilege shows up. A file should be readable only by its owner or group unless wider access is needed. Two kinds of file deserve a regular look. **World-writable** files can be changed by anybody on the system, which breaks integrity. **SUID** programs have a special permission bit that makes them run with their owner's rights instead of the user's. Many are legitimate, for example `passwd` must be able to edit the password file. But a SUID program owned by root that you do not recognise is a possible escalation path, so compare the list with what you expect.

### Separation

Finally, keep things apart. Different services should run under different accounts, so a break-in to one cannot read the files of another. Where possible, put them on different machines. This is why the database and the web server for web01 would ideally not share one account or, better, one host. If they must share a host, give each its own account and make each one's files unreadable to the other. Then a flaw in the website lets the attacker reach the website's files but not the database's data directory, and the attacker needs a second flaw to go further. Every extra barrier costs the attacker time, and time is what gives your logging a chance to notice them.

### In practice

- List what is listening and which process owns each port. `-t` and `-u` are TCP and UDP, `-l` listening sockets, `-p` the process and `-n` numeric ports:

```bash
sudo ss -tulpn
```

- Find accounts that can log in, and accounts with a UID of 0, because only `root` should have it:

```bash
grep -v -E '(nologin|false)$' /etc/passwd
awk -F: '$3 == 0 {print $1}' /etc/passwd
```

- Review who has `sudo` rights. The group is `sudo` on Debian and Ubuntu and `wheel` on the Red Hat family:

```bash
sudo grep -rE -v '^\s*(#|$)' /etc/sudoers /etc/sudoers.d/
getent group sudo
getent group wheel
```

- Find world-writable files and SUID files on the root file system, to compare against what you expect (`-xdev` keeps `find` on one file system):

```bash
sudo find / -xdev -type f -perm -0002 2>/dev/null
sudo find / -xdev -type f -perm -4000 2>/dev/null
```

### Common mistakes

- Running a service as `root` because it was easier than setting permissions.
- Giving a user `ALL=(ALL) NOPASSWD: ALL` "just for now" and never removing it.
- Using `chmod 777` to fix a permission error instead of finding the right owner or group.
- Listing only what you installed on purpose and forgetting what the image included.

### Key ideas

- The attack surface is every way an attacker can reach or abuse the system: listeners, software, accounts, jobs, files.
- Least privilege limits the damage when something is compromised.
- Run services as dedicated accounts without a login shell; use `sudo` for administrators and keep rules narrow.
- Check for unexpected world-writable files, unexpected SUID programs, extra UID 0 accounts and unexpected listeners.
- Keep services apart so one break-in does not reach the rest.

### Key terms

- **Attack surface**: the sum of ways an attacker could reach or abuse a system.
- **Least privilege**: giving only the access needed for a task.
- **SUID**: a permission bit that makes a program run with its owner's rights, often `root`.
- **Service account**: an unprivileged account a service runs as, not meant for people to log in.
- **World-writable**: a file that every user on the system may change.

## Lesson 3: Disable unneeded services and packages

When web01 was installed, the image included a number of services that nobody asked for: perhaps a print service, a local mail server and a network discovery daemon. Each one is code that might contain a flaw, listening for connections, and none of them help the website. A service that is not running cannot be attacked through the network, and a package that is not installed cannot have an unpatched flaw. This lesson shows how to find these, how to switch them off in the right order, and how to avoid breaking something you needed.

### Start from what is running and what is enabled

You cannot remove what you have not listed. There are two lists to read. The first is what is listening on the network, from `ss -tulpn`, which tells you what is exposed now. The second is what is **enabled**, meaning set to start automatically at boot, from `systemctl list-unit-files --type=service --state=enabled`. A service might be enabled but not listening on a network port at all, or listening because another service started it. Together the two lists give a complete picture. For each entry ask a simple question: does web01 need this to do its job? If the answer is no, it goes.

A listening port also needs reading carefully. A service shown as listening on `127.0.0.1` accepts connections only from the server itself, so it is much less exposed than one on `0.0.0.0` (every IPv4 address) or `[::]` (every IPv6 address). A database that listens only on the loopback address, used by a web application on the same host, is not a problem. The same database on all addresses is.

### Stop, disable, mask

systemd gives you three levels of switching a service off, and they are not the same. **Stop** ends the running process now, but the service returns at the next boot if it is enabled. **Disable** removes the boot-time start but leaves a running process alone. The usual command, `systemctl disable --now`, does both at once. **Mask** goes further: it links the unit to `/dev/null`, so that nothing can start it, whether by hand, by a dependency or by another unit. Use mask for something that must never run on this server.

Watch for **socket units**. Some services are started on demand by a matching `.socket` unit, for example CUPS, the print service, has `cups.socket`. If you disable only the service, the socket can start it again the first time a connection arrives. Disable or mask both.

A short walk-through shows the method. On web01, `ss -tulpn` shows UDP port 5353 held by `avahi-daemon`, and the enabled list contains `cups.service`. Neither belongs on a web server. You check `systemctl list-dependencies --reverse avahi-daemon.service` and see nothing important depends on it. You run `sudo systemctl disable --now avahi-daemon.service avahi-daemon.socket`, and `ss -tulpn` no longer shows the port. Then you load the website to confirm it still works. That is one finding fixed, with a check before and after, and the same cycle repeats for each item on the list.

### Remove, do not just disable

Disabling leaves the code on the disk. Removing the package takes it away, so there is nothing to start, nothing to patch and nothing an attacker can run later. Package removal is the stronger step. Before you confirm, read the list of other packages the package manager says it will remove with it, because removing one package can pull out others that depend on it. On a production server, also make sure you have a way back, for example a backup or a snapshot, because reinstalling does not always restore the configuration you had.

### Candidates and caution

Typical candidates on a server that does not need them are the print service (`cups`), a mail server that is only there to send local mail, `avahi-daemon` (which announces the machine on the local network), old remote login tools like `telnet` and `rsh` (which send passwords unencrypted), and file-sharing services such as NFS or Samba. The important discipline is the reverse of enthusiasm: do not remove what you do not understand. Find out what a service does with `systemctl status`, its man page and `systemctl list-dependencies --reverse`, which lists the units that need it. Disable one thing at a time and test the application afterwards, so that if something breaks you know which change caused it.

### In practice

- List what is enabled at boot and what is listening:

```bash
systemctl list-unit-files --type=service --state=enabled
sudo ss -tulpn
```

- Stop and disable a service you do not need, then confirm it. `is-enabled` prints `disabled` when the change worked:

```bash
sudo systemctl disable --now cups.service
systemctl is-enabled cups.service
```

- Find out what depends on a service before you remove it:

```bash
systemctl list-dependencies --reverse cups.service
```

- Remove an unneeded package, reading the list the package manager shows before confirming:

```bash
sudo apt remove telnet       # Debian and Ubuntu
sudo dnf remove telnet       # Red Hat family
```

- Make sure a service and its socket can never be started:

```bash
sudo systemctl mask --now cups.socket cups.service
```

### Common mistakes

- Disabling a service without checking what depends on it, and breaking another application.
- Stopping a service but leaving it enabled, so it returns at the next reboot.
- Forgetting socket units: a service can be started again by a `.socket` unit unless that is disabled too.
- Removing packages on a production server without a backup or a rollback plan.

### Key ideas

- Read two lists: what is listening (`ss -tulpn`) and what is enabled at boot.
- Ask of each item whether this server needs it. Services on `127.0.0.1` are far less exposed than on all addresses.
- Stop ends it now, disable stops it returning at boot, mask makes it impossible to start. `disable --now` does the first two.
- Disable the socket units as well as the services.
- Removing the package is stronger than disabling it. Read what else will go, change one thing at a time and test.

### Key terms

- **Enabled**: set to start automatically at boot.
- **Masked**: blocked from being started by any means until unmasked.
- **Listener**: a process waiting for network connections on a port.
- **Socket unit**: a systemd unit that listens for connections and starts its service on demand.
- **Dependency**: another package or service that something needs in order to work.

## Lesson 4: Secure defaults checklist

You can harden one server from memory. You cannot harden twenty servers the same way from memory, and you cannot prove to an auditor what you did. A checklist turns "harden the server" into steps you can repeat, check and hand to a colleague. This lesson explains what a baseline is, what it normally contains, how to change SSH safely, which is the part that most often goes wrong, and how to record the result as evidence.

### What a baseline is

A **baseline** is the agreed minimum security configuration that every server of a type must meet. It answers the question "what does a correctly set up web server look like in this company?". Few organisations write one from nothing. They start from published guidance: the **CIS Benchmarks**, consensus recommendations for each operating system, the DISA STIGs used by US government systems, or the security guides from Ubuntu and Red Hat. Then they remove or adjust items that would break their own applications.

A good baseline covers a standard list of areas: patching, accounts and passwords, SSH settings, services and packages, firewall rules, file permissions, logging, and time synchronisation. The earlier lessons in this module covered accounts, services and permissions; this lesson adds the rest.

### SSH: the first door

SSH is how administrators reach web01, so it is the first thing an attacker tries. Four settings in the SSH server configuration give the most benefit. `PermitRootLogin no` stops anyone logging in directly as `root`, so an attacker needs both a valid user and a further step to become root. Using key authentication means the server checks a cryptographic key rather than a guessable password. Once keys work, `PasswordAuthentication no` turns passwords off, which ends password guessing altogether. Finally `AllowUsers` or `AllowGroups` restricts SSH to named people or a named group, so a service account or a forgotten user cannot sign in.

### Changing SSH without locking yourself out

An SSH mistake can cut off your only way into the machine, so there is a safe order. First keep your existing session open and make the change in a second one. Before you reload the service, check the syntax with `sshd -t`. After reloading, open a new login from another window and confirm it works while the first one is still there. Only then close the old session. Never turn off password logins before you have tested that your key works.

Put your changes in a **drop-in file** under `/etc/ssh/sshd_config.d/` instead of editing the main file shipped with the system. The main file contains a line that includes every `.conf` file in that directory, and updates to the package will not overwrite your file. One detail catches many people: for each setting, OpenSSH uses the first value it reads, and the drop-in files are read in alphabetical order. A file named `10-hardening.conf` is read before `50-cloud-init.conf`, which some cloud images use to enable password logins, so your value wins. Do not guess: `sshd -T` prints the settings the server will really use.

One setting needs preparation. `AllowGroups sshusers` only works if the group exists and you are in it, so create it and add yourself before reloading the service: `sudo groupadd sshusers` and `sudo usermod -aG sshusers alice`. If the group is empty or missing, the rule allows nobody, and the safe order above is what saves you. The same care applies to `AllowUsers`: a typo in a username silently locks that person out. This is why the second open session and the test login are part of the procedure and not an optional extra.

### Other baseline items and recording results

Other common items are a host firewall that allows only the ports the server needs, automatic installation of security updates where the owner accepts that, accurate time kept by chrony so that log timestamps can be compared across machines, and logs sent to another system so that an attacker on web01 cannot easily erase them.

Record each check as **pass**, **fail** or **not applicable**, and keep the command or output that proves it. A line that says "SSH hardened" is a claim; a line that shows `permitrootlogin no` from `sshd -T` is evidence. A passed checklist is also only a minimum, not proof of security, and applying a benchmark blindly can break an application that needs a setting the benchmark disables, so test after changes.

### In practice

- Check the syntax and then the effective settings, before reloading. `-T` prints the configuration the server will really use:

```bash
sudo sshd -t
sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication|allowgroups'
```

- Write the hardening settings in a drop-in file, test, then reload. The unit is `ssh` on Ubuntu and `sshd` on RHEL:

```bash
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf <<'CONF'
PermitRootLogin no
PasswordAuthentication no
AllowGroups sshusers
CONF
sudo sshd -t && sudo systemctl reload ssh
```

- Keep a simple checklist file next to the change:

```text
[PASS] No direct root login over SSH (sshd -T: permitrootlogin no)
[PASS] Only ports 22 and 443 listening (ss -tulpn)
[FAIL] Automatic security updates not enabled -> ticket CHG-4821
[N/A]  Samba not installed
```

### Common mistakes

- Disabling password login before testing that your key works, then locking yourself out.
- Applying a benchmark blindly and breaking an application that needs a setting the benchmark disables.
- Changing settings without recording the before and after values.
- Treating a passed checklist as proof the server is secure, instead of as a minimum.

### Key ideas

- A baseline is the minimum approved configuration for a type of server, usually derived from CIS Benchmarks or vendor guides.
- It covers patching, accounts, SSH, services, firewall, permissions, logging and time.
- Harden SSH with no root login, keys, no passwords and an allowed group.
- Keep a session open, check with `sshd -t`, put settings in a low-numbered drop-in file and confirm with `sshd -T`.
- Record pass, fail or not applicable, each with evidence.

### Key terms

- **Baseline**: the minimum approved configuration for a type of server.
- **CIS Benchmark**: a published, consensus-based set of hardening recommendations for a platform.
- **Drop-in file**: a small configuration file in a `.d` directory that adds to or overrides the main one.
- **Evidence**: output that shows a setting is as claimed.
- **SSH key authentication**: logging in by proving possession of a private key instead of typing a password.

## Lesson 5: Hardening an Ubuntu or RHEL baseline

You now have the pieces: a threat model, a smaller attack surface, least privilege, a checklist. This lesson joins them into one repeatable pass over web01, and shows where Ubuntu and RHEL do the same job with different tools. By the end you can take a fresh server of either family through the whole hardening sequence and leave behind evidence that it worked.

### Same jobs, different tools

Most of the work is identical on both families, and the differences are mostly names. The package manager is `apt` on Ubuntu and `dnf` on RHEL. The firewall front end is `ufw` on Ubuntu and `firewalld` on RHEL. The **mandatory access control** system, a kernel-enforced policy that limits what a process can do even when it runs as `root`, is AppArmor on Ubuntu and SELinux on RHEL. The SSH service is called `ssh` on Ubuntu and `sshd` on RHEL. Knowing these four pairs lets you follow the same checklist on either.

### The pass, in order

The order is deliberate, because each step assumes the one before it. Start with **updates**: there is no point hardening software that has known flaws, so install pending patches first. Next, **accounts**: remove accounts that are not needed, check that only `root` has UID 0 and that `sudo` rights are narrow. Then **SSH**, using the safe procedure from the last lesson. Then **services and packages**, disabling and removing what web01 does not need. Then the **firewall**, which allows only SSH and the web ports. Then **logging and time**, so that evidence exists and timestamps agree. Finally, **verify and record**.

### The firewall step, and how to avoid cutting yourself off

On a firewall that blocks by default, enabling it before allowing SSH ends your session. On Ubuntu, `ufw allow OpenSSH` adds the rule for SSH first, and only then does `ufw enable` switch the firewall on. On RHEL, `firewalld` is normally already running, and you add services such as `ssh` or `https` to the active zone; the `--permanent` option makes the rule survive a reload and a reboot, and `firewall-cmd --reload` applies it. In either case, open only the ports from your list of what web01 really needs.

### Keep mandatory access control on

When an application will not work, it is tempting to switch off SELinux or AppArmor. Do not. They are the layer that still limits a compromised service after the others have failed. The correct reaction is to read why the access was denied and correct the policy or the file labels. Later modules teach how, and the denial message itself tells you which process was refused and which file it wanted, so it is a better guide than guessing. For now, check the status as part of your pass: `getenforce` should print `Enforcing` on RHEL, and `aa-status` on Ubuntu should show profiles loaded.

### Logging and time

Evidence and incident response both depend on logs, and logs depend on the clock. If web01's time is wrong by ten minutes, its log lines cannot be lined up with the firewall's, and an investigation becomes guesswork. Check the clock with `timedatectl`, which should say that the system clock is synchronised, and check the time service with `chronyc tracking`. By default (`Storage=auto` in `journald.conf`), systemd keeps the journal on disk only if the directory `/var/log/journal` exists; otherwise it is held in memory and lost at reboot. Check whether the directory exists on your server, and create it if you need the logs to survive a reboot. Finally, send copies of important logs to another machine, because an attacker who takes over web01 can edit the logs on web01 but not those already stored elsewhere.

### Automatic updates

Every day a known flaw stays unpatched is a day it can be used against you, so many servers install security updates automatically. On Ubuntu the `unattended-upgrades` package does this, and `sudo dpkg-reconfigure -plow unattended-upgrades` enables it. On the RHEL family, `dnf-automatic` provides timers that download or install updates, and its configuration file selects whether to apply all updates or only security ones. Whether a server may reboot or update unattended is a business decision, since a reboot interrupts the service, so agree it with the server's owner before enabling it.

### Verify and capture evidence

The last step is the one people skip. Run the checks again and compare with the start. If `ss -tulpn` still shows a port you meant to close, you want to know now, not during an incident. Save the before and after outputs and put them in the ticket; "done" is a claim, and a `diff` of the port list is proof. Also write down the steps you took, because the next server should be hardened by the same procedure and not from someone's memory.

### In practice

- Update and set the firewall on Ubuntu. Note that SSH is allowed before the firewall is enabled:

```bash
sudo apt update && sudo apt upgrade
sudo ufw allow OpenSSH
sudo ufw enable
sudo ufw status verbose
```

- The same on RHEL:

```bash
sudo dnf upgrade --refresh
sudo firewall-cmd --permanent --add-service=ssh
sudo firewall-cmd --reload
sudo firewall-cmd --list-all
```

- Confirm mandatory access control is active:

```bash
sudo aa-status          # Ubuntu (AppArmor)
getenforce              # RHEL (SELinux): should print Enforcing
```

- Capture before and after evidence for the ticket, taking the "before" file at the start of the pass:

```bash
sudo ss -tulpn > ports-before.txt
# ... harden the server ...
sudo ss -tulpn > ports-after.txt
diff ports-before.txt ports-after.txt
```

### Common mistakes

- Enabling `ufw` before allowing SSH, which cuts off your own session.
- Setting SELinux to permissive or disabled "to get it working" and never going back.
- Hardening the one server by hand and not capturing the steps, so the next server differs.
- Skipping the verification step, so a change that did not apply goes unnoticed.

### Key ideas

- The differences between families are `apt` or `dnf`, `ufw` or `firewalld`, AppArmor or SELinux, `ssh` or `sshd`.
- Work in order: update, accounts, SSH, services and packages, firewall, logging and time, verify and record.
- Allow SSH before enabling a firewall.
- Keep SELinux or AppArmor on and fix the policy instead.
- Automatic updates reduce exposure time; agree reboots with the owner.
- Verification and evidence belong in the ticket.

### Key terms

- **`ufw`**: Uncomplicated Firewall, the default firewall front end on Ubuntu.
- **`firewalld`**: the dynamic firewall manager used on RHEL and related systems.
- **Mandatory access control (MAC)**: a policy enforced by the kernel that limits what processes can do, even as `root`; SELinux and AppArmor are examples.
- **Verification**: re-testing after a change to prove it worked.
- **Unattended upgrades**: automatic installation of updates without an administrator running a command.
