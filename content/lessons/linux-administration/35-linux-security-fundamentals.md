# Module 35: Linux Security Fundamentals

Security work on a server starts before any special tool. You decide what could go wrong, remove what the server does not need, give every account and process the least it needs, and write down what you changed. This module builds that habit and applies it to a fresh Ubuntu or RHEL server.

## Lesson 1: Threats to Linux servers

Linux is not immune to attack. Most breaches of Linux servers come from ordinary weaknesses, not clever exploits.

### Key ideas
- Security aims to protect three things, the **CIA triad**: **confidentiality** (only the right people can read data), **integrity** (data and systems change only in approved ways) and **availability** (the service works when needed).
- Common ways Linux servers are compromised: weak or reused passwords on SSH, unpatched software with a known vulnerability, services exposed to the internet that should not be, misconfigured permissions (for example world-writable files or too-broad `sudo` rules), leaked credentials or private keys, and vulnerable web applications running on the server.
- Attackers often scan the internet for open ports and try common usernames and passwords automatically. A new server on a public address usually shows failed SSH logins within minutes. That is normal, and it is a reason to use keys and limit access.
- Once inside, an attacker usually tries to **escalate privileges** (become `root`), **persist** (add a key, a cron job or a service) and **move** to other systems.
- Defence is layered: no single control is enough. Patching, access control, a firewall, logging and backups each cover a different failure.

### In practice
- See what failed logins your server is already receiving:

```bash
sudo journalctl -u ssh --since today | grep -i "failed password" | tail    # Ubuntu (unit is ssh)
sudo journalctl -u sshd --since today | grep -i "failed password" | tail   # RHEL (unit is sshd)
```

- On a new server, ask four questions: what is exposed, who can log in, what is out of date, and how would I know if something went wrong?

### Common mistakes
- Believing "Linux is secure by default", so no hardening is needed.
- Protecting only against outside attackers and ignoring mistakes or misuse by insiders.
- Treating security as a one-time setup rather than ongoing patching and review.
- Fixing one weakness (such as SSH) and leaving other exposed services untouched.

### Key terms
- **CIA triad**: confidentiality, integrity and availability, the three goals of security.
- **Vulnerability**: a weakness that could be used to harm a system.
- **Privilege escalation**: gaining more access than was granted, often to `root`.
- **Defence in depth**: using several layers of controls so one failure is not fatal.

## Lesson 2: Attack surface and least privilege

Every open port, running service, account and installed package is a place an attacker could try. Shrinking them is the cheapest security gain.

### Key ideas
- The **attack surface** is everything an attacker can reach or abuse: network listeners, installed software, user accounts, scheduled jobs and exposed files. Less surface means fewer ways in.
- **Least privilege** means each user, process and service gets only the access its job needs, and no more. A web server should not run as `root`, and an administrator should not use `root` for routine work.
- Run services as dedicated, unprivileged accounts (such as `www-data` on Debian and Ubuntu, `apache` or `nginx` on the Red Hat family). Give those accounts no login shell where possible.
- Use `sudo` for specific tasks instead of shared `root` logins, so actions are logged against a person. Limit `sudo` rules to the commands a person actually needs.
- Keep file permissions tight: files readable only by their owner or group unless wider access is needed. Look for files that are world-writable, and for SUID programs you do not expect.
- Separation helps too: put different services on different accounts, and where possible different hosts, so a break-in at one does not give access to all.

### In practice
- List what is listening on the network and which process owns each port:

```bash
sudo ss -tulpn
```

- Find accounts that can log in, and accounts with a UID of 0 (only `root` should have it):

```bash
grep -v -E '(nologin|false)$' /etc/passwd
awk -F: '$3 == 0 {print $1}' /etc/passwd
```

- Review who has `sudo` rights:

```bash
sudo grep -rE -v '^\s*(#|$)' /etc/sudoers /etc/sudoers.d/
getent group sudo      # Debian and Ubuntu
getent group wheel     # Red Hat family
```

- Find world-writable files outside `/proc`, and SUID files, to compare against what you expect:

```bash
sudo find / -xdev -type f -perm -0002 2>/dev/null
sudo find / -xdev -type f -perm -4000 2>/dev/null
```

### Common mistakes
- Running a service as `root` because it was easier than setting permissions.
- Giving a user `ALL=(ALL) NOPASSWD: ALL` "just for now" and never removing it.
- Using `chmod 777` to fix a permission error instead of finding the right owner or group.
- Listing only what you installed on purpose and forgetting what the image included.

### Key terms
- **Attack surface**: the sum of ways an attacker could reach or abuse a system.
- **Least privilege**: giving only the access needed for a task.
- **SUID**: a permission bit that makes a program run with its owner's rights, often `root`.
- **Service account**: an unprivileged account a service runs as, not meant for people to log in.

## Lesson 3: Disable unneeded services and packages

A service that is not running cannot be attacked, and a package that is not installed cannot have an unpatched flaw.

### Key ideas
- Start from the list of what listens and what is enabled at boot. For each item ask: does this server need it? If not, stop it, disable it, and where sensible remove the package.
- On systemd systems, **stop** ends a running service now, **disable** keeps it from starting at boot, and **mask** makes it impossible to start at all (by linking it to `/dev/null`). Use `disable --now` to do the first two together.
- Removing a package is stronger than disabling it: it takes the code off the system. A dependency check shows what else would be removed, so read it before confirming.
- Typical candidates on a server that does not need them: print services (`cups`), mail transfer agents that only need to send local mail, `avahi-daemon`, old remote tools (`telnet`, `rsh`), and unused file-sharing services such as NFS or Samba.
- Do not remove what you do not understand. Check what a service does with `systemctl status` and its man page, and check what depends on it, before you change it.
- A listening port is not the whole story: services bound to `127.0.0.1` are reachable only from the server itself, which is much less exposed than `0.0.0.0` or `[::]`.

### In practice
- List enabled services and the ports in use:

```bash
systemctl list-unit-files --type=service --state=enabled
sudo ss -tulpn
```

- Stop and disable a service you do not need, then confirm it:

```bash
sudo systemctl disable --now cups.service
systemctl is-enabled cups.service
```

- Remove an unneeded package, reviewing the list first:

```bash
sudo apt remove telnet       # Debian and Ubuntu
sudo dnf remove telnet       # Red Hat family
```

- Make sure a service cannot be started by accident or by another unit:

```bash
sudo systemctl mask --now cups.socket cups.service
```

### Common mistakes
- Disabling a service without checking what depends on it, and breaking another application.
- Stopping a service but leaving it enabled, so it returns at the next reboot.
- Forgetting socket units: a service can be started again by a `.socket` unit unless that is disabled too.
- Removing packages on a production server without a backup or a rollback plan.

### Key terms
- **Enabled**: set to start automatically at boot.
- **Masked**: blocked from being started by any means until unmasked.
- **Listener**: a process waiting for network connections on a port.
- **Dependency**: another package or service that something needs in order to work.

## Lesson 4: Secure defaults checklist

A checklist turns "harden the server" into steps you can repeat, check and hand to someone else.

### Key ideas
- A **baseline** is the agreed minimum security configuration every server of a type must meet. Organisations often base theirs on published guidance such as the CIS Benchmarks, DISA STIGs or distribution security guides.
- A good baseline covers: patching, accounts and passwords, SSH settings, services and packages, network firewall rules, file permissions, logging and time sync.
- SSH settings that are widely recommended: disable direct `root` login (`PermitRootLogin no`), use key authentication, turn off password logins once keys work (`PasswordAuthentication no`), and allow only named users or groups (`AllowUsers` or `AllowGroups`).
- Other common items: a host firewall that allows only needed ports, automatic security updates for servers where that is acceptable, accurate time (chrony), and logs sent somewhere an attacker on the server cannot easily change.
- Check settings before applying them and keep a second session open when you change SSH, so a mistake does not lock you out.
- Record each check as **pass**, **fail** or **not applicable**, with the command or output as evidence.

### In practice
- Test an SSH change before you reload the service. The `-T` flag prints the settings the server will actually use:

```bash
sudo sshd -t                                  # syntax check
sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication|allowusers'
```

- Put your changes in a drop-in file, keeping the main file as shipped:

```bash
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf <<'CONF'
PermitRootLogin no
PasswordAuthentication no
AllowGroups sshusers
CONF
sudo sshd -t && sudo systemctl reload ssh    # the unit is sshd on RHEL
```

Order matters: OpenSSH uses the first value it reads for each setting, and files in `sshd_config.d` are read in alphabetical order, so a low-numbered file wins over a later one. Confirm with `sshd -T`.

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

### Key terms
- **Baseline**: the minimum approved configuration for a type of server.
- **CIS Benchmark**: a published, consensus-based set of hardening recommendations for a platform.
- **Drop-in file**: a small configuration file in a `.d` directory that adds to or overrides the main one.
- **Evidence**: output that shows a setting is as claimed.

## Lesson 5: Hardening an Ubuntu or RHEL baseline

Ubuntu and RHEL use different tools for the same jobs. This lesson puts the earlier ideas into one repeatable pass.

### Key ideas
- Differences to expect: the package manager (`apt` or `dnf`), the firewall front end (`ufw` on Ubuntu, `firewalld` on RHEL), the mandatory access control system (AppArmor on Ubuntu, SELinux on RHEL), and the service name for SSH (`ssh` on Ubuntu, `sshd` on RHEL).
- Do the pass in order: update, accounts, SSH, services and packages, firewall, logging and time, then verify and record.
- Keep mandatory access control on. Do not disable SELinux or AppArmor to make something work; fix the policy or profile instead. Later modules cover each.
- Automatic updates reduce exposure time. On Ubuntu, the `unattended-upgrades` package installs security updates. On RHEL-family systems, `dnf-automatic` can do the same. Decide with the owner whether servers should reboot or update on their own.
- Finish with a **verification** step: re-run the checks from earlier lessons and compare with the start. Write the evidence into the ticket, not only "done".

### In practice
- Update the system and confirm the firewall, on Ubuntu:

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

- Confirm the mandatory access control status on each:

```bash
sudo aa-status          # Ubuntu (AppArmor)
getenforce              # RHEL (SELinux): should print Enforcing
```

- Capture before and after evidence for the ticket:

```bash
sudo ss -tulpn > ports-after.txt
systemctl list-unit-files --state=enabled > enabled-after.txt
diff ports-before.txt ports-after.txt
```

### Common mistakes
- Enabling `ufw` before allowing SSH, which cuts off your own session.
- Setting SELinux to permissive or disabled "to get it working" and never going back.
- Hardening the one server by hand and not capturing the steps, so the next server differs.
- Skipping the verification step, so a change that did not apply goes unnoticed.

### Key terms
- **`ufw`**: Uncomplicated Firewall, the default firewall front end on Ubuntu.
- **`firewalld`**: the dynamic firewall manager used on RHEL and related systems.
- **Mandatory access control (MAC)**: a policy enforced by the kernel that limits what processes can do, even as `root`; SELinux and AppArmor are examples.
- **Verification**: re-testing after a change to prove it worked.
