# Module 12: Hardening Linux

A new Linux server often comes with more access and more services than its job needs. Hardening shrinks that surface: fewer people with root, SSH that cannot be guessed into, tight file permissions and a firewall that allows only what the site needs. This module covers the Linux security model, sudo and account controls, SSH, host firewalls with ufw and nftables, and auditing against a CIS-style checklist. Commands target Debian and Ubuntu with notes for Red Hat family systems. Practise on servers you own or a lab VM, and keep a second session open when you change SSH or the firewall.

## Lesson 1: Linux security model: users, groups and permissions

Everything on Linux is a file with an owner, a group and permission bits. Understanding that model is the base for every other control.

### Key ideas
- Each process runs as a user. **root** (UID 0) bypasses normal permission checks, so the fewer things that run as root, the better.
- Services should run as their own **unprivileged service accounts** with no login shell, so a compromised service does not own the whole machine.
- Permissions are read (r), write (w) and execute (x) for **owner, group and others**. `chmod 640 file` gives the owner read/write, the group read, others nothing.
- **umask** sets the default permissions of new files. A umask of `027` leaves new files unreadable by others.
- Special bits need attention. **setuid** makes a program run as its owner, often root, so every setuid file is a place to review. Files that anyone can write (world-writable) are rarely right outside `/tmp`.
- `/etc/passwd` lists accounts and is world-readable; hashed passwords live in `/etc/shadow`, readable only by root.
- The **principle of least privilege**: grant the narrowest access that lets the job work.

### In practice
Review accounts and risky permissions:

```bash
awk -F: '$3 == 0 {print $1}' /etc/passwd
getent passwd | awk -F: '$7 !~ /(nologin|false)$/ {print $1, $7}'
find / -xdev -type f -perm -4000 2>/dev/null
find / -xdev -type f -perm -0002 2>/dev/null
ls -l /etc/shadow
```

The first command should print only `root`. Compare the setuid list with a known-good machine, and investigate anything unfamiliar before changing it.

### Common mistakes
- Running a web application as root.
- Using `chmod 777` to fix a permissions error instead of finding the right owner or group.
- Removing a setuid bit without checking, which can break `sudo` or `passwd`.

### Key terms
- **UID 0**: the root user.
- **setuid**: a bit that makes a program run as its file owner.
- **umask**: the mask that sets default permissions.
- **Service account**: a non-login account that a service runs as.

## Lesson 2: Locking down sudo and user accounts

Shared root access leaves no record of who did what. `sudo` gives named people temporary, logged privilege.

### Key ideas
- **sudo** runs a command as another user, normally root, and logs it. Membership in the `sudo` group (Debian, Ubuntu) or `wheel` group (Red Hat family) grants it.
- Edit rules only with `visudo`, which checks syntax; a broken sudoers file can lock admins out. Put local rules in files under `/etc/sudoers.d/` rather than editing the main file.
- Prefer granting specific commands over `ALL` where the role is narrow, and avoid `NOPASSWD` except for tightly scoped automation.
- Lock **root's** direct login over SSH and require admins to log in as themselves. Do not delete root.
- Remove or lock accounts that are not needed: `usermod -L` locks a password, `usermod -s /usr/sbin/nologin` removes the login shell, and `chage -E 0` expires an account.
- Set sensible password ageing with `chage`, and use key-based or multi-factor login where you can. Check `last` and `lastlog` for stale or odd logins.
- Every shared or default account is a finding.

### In practice
Audit and tighten:

```bash
getent group sudo wheel
sudo -l -U alice
sudo grep -R "NOPASSWD" /etc/sudoers /etc/sudoers.d/
sudo visudo -f /etc/sudoers.d/webadmins
sudo gpasswd -d bob sudo
sudo usermod -L olduser
sudo chage -l alice
```

A scoped rule in a drop-in file looks like `%webadmins ALL=(root) /usr/bin/systemctl restart nginx`, which lets one group restart one service and nothing else.

### Common mistakes
- Editing `/etc/sudoers` with a normal text editor and breaking it.
- Granting `ALL=(ALL) NOPASSWD: ALL` to a whole group for convenience.
- Leaving accounts of former staff enabled.
- Closing every root session before testing that sudo works for a named admin.

### Key terms
- **sudo**: run a command with another user's privilege, logged.
- **sudoers**: the file of rules that say who may run what.
- **wheel / sudo group**: the admin group on Red Hat and Debian families.
- **Account lock**: disabling login without deleting the account.

## Lesson 3: Securing SSH

SSH is the front door to most Linux servers, and any internet-facing one is probed constantly. Settings live in `/etc/ssh/sshd_config` and files in `/etc/ssh/sshd_config.d/`.

### Key ideas
- **Key-based authentication** replaces passwords with a key pair. The private key stays with the user; the public key goes in `~/.ssh/authorized_keys`. Protect the private key with a passphrase.
- Key settings in a hardened config:
  - `PasswordAuthentication no`
  - `PermitRootLogin no`
  - `PubkeyAuthentication yes`
  - `AllowUsers` or `AllowGroups` to limit who can log in
  - `MaxAuthTries 3` to slow guessing
  - `X11Forwarding no` unless needed
- Changing the port is **not** security; it only reduces log noise. Real controls are keys, restricted users, firewall rules and, for exposed servers, tools such as fail2ban that block repeated failures.
- Check the **effective** configuration with `sshd -T`, because include files and `Match` blocks can override what you edited.
- Test the syntax with `sshd -t` before reloading. Keep your current session open and try a new login in a second window before you close it.
- The service is called `ssh` on Debian and Ubuntu and `sshd` on the Red Hat family.

### In practice
Add your key, then lock down password logins:

```bash
ssh-keygen -t ed25519
ssh-copy-id alice@server.example.com
sudo sshd -t
sudo sshd -T | grep -Ei 'passwordauthentication|permitrootlogin|maxauthtries'
sudo systemctl reload ssh
```

Confirm key login works from a second terminal before setting `PasswordAuthentication no`, and watch authentication failures with `sudo journalctl -u ssh` (or `/var/log/auth.log` on Debian and Ubuntu).

### Common mistakes
- Disabling password login before a working key is in place, which locks everyone out.
- Closing the only open session after a reload.
- Believing a non-standard port replaces proper controls.
- Leaving old public keys in `authorized_keys` after staff leave.

### Key terms
- **Public/private key pair**: the two halves of key-based login.
- **authorized_keys**: the file listing keys allowed to log in as a user.
- **sshd_config**: the SSH server's configuration.
- **fail2ban**: a tool that bans addresses after repeated failures.

## Lesson 4: Host firewalls with ufw and nftables basics

A host firewall allows only the traffic the server needs, even if another service starts listening by mistake.

### Key ideas
- Principle: **default deny inbound, allow by exception**. Start from what the server must offer (for example SSH on 22 and HTTPS on 443), and block the rest.
- **ufw** (Uncomplicated Firewall) is a simple front end on Ubuntu. On a Red Hat family system the equivalent is **firewalld** (`firewall-cmd`). Both ultimately drive the kernel's packet filter; modern systems use **nftables**.
- First see what is listening: `ss -tulpn`. Each listening port should have a reason. Stop and disable services you do not need rather than only hiding them.
- Rules are checked in order. Allow SSH **before** enabling a default-deny policy on a remote machine, or you will cut yourself off.
- Restrict further where you can: allow SSH only from the admin network, for example.
- Log blocked traffic at a sensible level, and remember outbound filtering is a further, optional hardening step.

### In practice
A basic ufw policy for a web server:

```bash
sudo ss -tulpn
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

To read the underlying rules, `sudo nft list ruleset` prints the nftables configuration. A minimal hand-written table has an `inet filter` table with an `input` chain whose policy is `drop`, rules to accept established connections and loopback, then accept `tcp dport { 22, 443 }`. Test from another machine with `nmap -p 22,443,80 server` against your own server.

### Common mistakes
- Enabling a default-deny policy over SSH without allowing SSH first.
- Mixing ufw, firewalld and raw nftables rules on one host, so nobody knows which applies.
- Opening a port "temporarily" and never removing it.
- Forgetting IPv6, which is covered separately if it is enabled.

### Key terms
- **Default deny**: block everything not explicitly allowed.
- **ufw / firewalld**: front ends for managing host firewall rules.
- **nftables**: the Linux kernel's current packet-filtering framework.
- **Listening port**: a port where a service waits for connections.

## Lesson 5: Auditing a server against a CIS Benchmark

After you harden, prove it. A benchmark gives an independent, repeatable checklist.

### Key ideas
- **CIS Benchmarks** exist for Ubuntu, Debian, Red Hat family systems and more. Each recommendation has a rationale, an audit command and a remediation, and is marked Level 1 (broadly safe) or Level 2 (stricter). Match the benchmark to the exact distribution and version.
- Tools that run checks include **Lynis** (an auditing tool that scores a host and lists suggestions), **OpenSCAP** (`oscap`, which evaluates SCAP content such as the SCAP Security Guide) and the commercial CIS-CAT. Results show which items pass or fail.
- A failed item is not always a fix. Decide: remediate, accept as an exception with an owner and reason, or mark not applicable.
- Re-run after patching and after changes, and keep the report as evidence.
- Remediate in small steps and test the service after each, since some settings (such as mounting `/tmp` with `noexec`) can break software.

### In practice
Run a scan and record what happens:

```bash
sudo lynis audit system
sudo grep -E "warning|suggestion" /var/log/lynis-report.dat | head
sudo oscap xccdf eval --profile xccdf_org.ssgproject.content_profile_cis \
  --results results.xml --report report.html \
  /usr/share/xml/scap/ssg/content/ssg-ubuntu2204-ds.xml
```

The profile and datastream names depend on your distribution and version, so list them with `oscap info` first. Then fill in the checklist:

```text
Check                    Result   Action
Root SSH login           Pass     None
Password SSH login       Fail     Disabled, tested key login
Open ports               Pass     22, 443 only
Unattended upgrades      Fail     Enabled, owner: web team
```

### Common mistakes
- Using a benchmark for the wrong operating system version.
- Chasing a score and applying every item without testing.
- Keeping no evidence of what was checked or changed.

### Key terms
- **CIS Benchmark**: a published hardening checklist with audit and remediation steps.
- **Lynis / OpenSCAP**: tools that audit a host's configuration.
- **Exception**: an approved, documented deviation.
- **Remediation**: the change that fixes a failed check.
