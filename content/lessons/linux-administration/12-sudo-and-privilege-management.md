# Module 12: sudo and Privilege Management

Every Linux system has a user with unlimited power: root. Working as root all day is how people delete the wrong directory, and sharing the root password makes it impossible to say who did what. The standard answer is `sudo`: you log in as yourself, and ask for root power one command at a time, with every request recorded. In this module you learn why root is dangerous, how to use `sudo` and `su`, how the sudoers file is structured and edited safely, how to give a group only the commands it needs, and how to read the logs afterwards. By the end you can solve the classic help desk request: let one team restart one service without handing over the keys to the server.

## Lesson 1: The root account and why not to use it

Root (user ID 0) is not blocked by file permissions, can read any file, kill any process, change any setting and wipe any disk. That is exactly why it should be used rarely.

### Key ideas
- The kernel treats **UID 0** as the superuser. The name `root` is just the default name for that account; the power belongs to the UID.
- Root ignores file permission checks. A typo such as `rm -rf /var/lib /mysql` (note the stray space) runs without any warning or protection.
- Everything a root shell does is attributed to `root`. If three admins share the root password, the logs cannot tell them apart.
- **Least privilege** means giving each person or program only the access the job needs, for only as long as it is needed.
- Distributions differ. Ubuntu locks the root password by default and gives the first user `sudo` rights through the `sudo` group. RHEL-family systems let you set a root password at install, and members of the `wheel` group can use `sudo`. Debian asks for a root password during install unless you leave it empty, in which case it adds your user to the `sudo` group.
- Direct root login over SSH is usually turned off (`PermitRootLogin no` in `/etc/ssh/sshd_config`). Module 32 covers SSH hardening.
- Services should not run as root unless they must. Web servers, for instance, start as root only to open port 80, then drop to an unprivileged user such as `www-data` or `nginx`.

### In practice
- Check who you are and which groups you belong to:

```bash
id
whoami
```

- See which accounts have UID 0. There should be exactly one:

```bash
awk -F: '$3 == 0 {print $1}' /etc/passwd
```

- Check whether the root password is locked (`L` or `LK` means locked, `P` means a password is set):

```bash
sudo passwd -S root
```

### Common mistakes
- Logging in as root for routine work "to save typing".
- Sharing the root password between admins instead of giving each their own `sudo` access.
- Leaving a second UID 0 account on a server. Treat it as a breach until proven otherwise.
- Assuming a locked root password makes the system safe. Anyone with `sudo ALL` can still become root.

### Key terms
- **root / superuser**: the account with UID 0 that bypasses permission checks.
- **Least privilege**: giving only the access a task needs.
- **wheel**: the administrative group on RHEL-family systems.
- **Privilege escalation**: gaining higher access than you started with, legitimately or not.
- **Accountability**: being able to show who did what.

## Lesson 2: Using sudo and su

`sudo` runs one command with the privileges of another user, root by default. `su` switches to another user's account entirely.

### Key ideas
- `sudo command` asks for **your own** password, not root's, then runs the command as root. After a successful check you are not asked again for a short time (set by `timestamp_timeout`: 5 minutes in upstream sudo and on RHEL-family systems, 15 minutes on Debian and Ubuntu; `sudo -V` shows the value on your machine).
- `sudo -u alice command` runs the command as the user `alice` instead of root.
- `sudo -l` lists what you are allowed to run. It is the first thing to check when a command is refused.
- `sudo -i` starts a root login shell and `sudo -s` starts a root shell with your environment. Both give a long-lived root session, so use them sparingly and exit when done.
- `su - alice` starts a login shell as `alice` using alice's password. `su -` with no name means root and needs the root password, which may be locked.
- The dash matters. `su -` gives a full login environment (home directory, `PATH`). Plain `su` keeps much of your old environment, which causes confusing behaviour.
- A shell redirect is processed by your shell, before sudo starts, so `sudo echo hi > /root/file` fails with permission denied. Use `echo hi | sudo tee /root/file`, or `sudo sh -c '...'`.
- To edit a root-owned file safely use `sudoedit /etc/file` (or `sudo -e`). It edits a temporary copy as you and writes it back as root.
- `sudo -k` forgets your cached authentication immediately.

### In practice
- See what you are allowed to do:

```bash
sudo -l
```

- Run one command as root and one as another user:

```bash
sudo systemctl status ssh
sudo -u www-data whoami
```

- Repeat the previous command with sudo after forgetting it:

```bash
sudo !!
```

- Write to a protected file using tee instead of a redirect:

```bash
echo "test" | sudo tee /etc/motd.test
```

### Common mistakes
- Typing `sudo su` or leaving `sudo -i` shells open. Later commands are no longer individually logged by sudo.
- Using `sudo` with a redirect and wondering why it fails.
- Running `su` without `-` and then finding `PATH` and variables are wrong.
- Using `sudo` to run a graphical or interactive program that edits user config files, which leaves root-owned files in the home directory.

### Key terms
- **sudo**: runs a command as another user, usually root, according to policy.
- **su**: switches to another user account.
- **Login shell**: a shell that loads the full environment for a user.
- **Credential cache**: the short period during which sudo does not ask again.
- **sudoedit**: a safe way to edit protected files through sudo.

## Lesson 3: The sudoers file and visudo

Who may run what through `sudo` is defined in `/etc/sudoers` and files included from `/etc/sudoers.d/`. A syntax error there can lock every admin out, which is why one tool is used to edit it.

### Key ideas
- A rule has the form `who where = (run-as) commands`. For example `alice ALL=(ALL:ALL) ALL` means: user alice, on any host, may run as any user and group, any command.
- **who** is a username, or a group with a leading percent sign: `%wheel` or `%sudo`. A leading `+` means a netgroup and `#` followed by digits means a numeric ID, so be careful with the `#` character.
- **where** is the host name. It matters only when one sudoers file is shared by many machines. `ALL` is normal on a single server.
- Tags change behaviour, for example `NOPASSWD:` skips the password prompt and `NOEXEC:` blocks the command from running other programs.
- **Aliases** name groups of things: `User_Alias`, `Host_Alias`, `Runas_Alias` and `Cmnd_Alias`. They keep long rules readable.
- If several rules match, **the last matching rule wins**. Order matters, and it is a common reason a rule seems to be ignored.
- **visudo** opens the file in an editor, checks the syntax when you save, and refuses to install a broken file. It also locks the file so two admins cannot edit it at once.
- Prefer small files in `/etc/sudoers.d/` over editing `/etc/sudoers`, because package updates may replace the main file. Create one with `sudo visudo -f /etc/sudoers.d/name`.
- Drop-in files must be mode `0440` and owned by root. sudo ignores a file in that directory whose name contains a dot or ends with a tilde, so name them like `support` or `webadmins`, not `support.conf`.
- `visudo -c` checks the whole configuration without changing anything.

### In practice
- See how the stock file grants admin rights (the line is `%sudo` on Debian and Ubuntu, `%wheel` on RHEL):

```bash
sudo grep -v '^#' /etc/sudoers | grep -v '^$'
```

- Check syntax of everything, including the included files:

```bash
sudo visudo -c
```

- Create a new drop-in file safely:

```bash
sudo visudo -f /etc/sudoers.d/webadmins
ls -l /etc/sudoers.d/
```

### Common mistakes
- Editing `/etc/sudoers` with `nano` or `vim` directly. One typo and `sudo` refuses to work for anyone.
- Naming a drop-in file with a dot, so it is silently ignored.
- Putting a broad `ALL` rule after a restricted one and overriding it, because the last match wins.
- Keeping the only root-capable session closed while testing a change. Leave one admin shell open until the new rule is proven.

### Key terms
- **/etc/sudoers**: the main sudo policy file.
- **/etc/sudoers.d/**: a directory of extra policy files.
- **visudo**: the safe editor that validates sudoers syntax.
- **Cmnd_Alias**: a named list of commands used in rules.
- **NOPASSWD**: a tag that lets a rule run without asking for a password.

## Lesson 4: Granting limited commands to groups

The real power of sudoers is saying "this group may run exactly these commands as root, and nothing else". Getting it right needs care, because some innocent-looking commands can open a root shell.

### Key ideas
- Build the rule around a **group**, not individual users. Adding a person to the group then grants access, and removing them takes it away.
- List commands with their **full path**. Find the path with `command -v systemctl`. Paths differ slightly between distributions, so check on the machine you are configuring.
- If you give a command with **no arguments**, the user may pass any arguments. If you give arguments, they must match exactly what the user types. An empty `""` means the command may be run only with no arguments.
- A wildcard such as `*` in an argument matches more than people expect, including spaces and extra options. Avoid it where you can.
- Any program that can launch another program or open a shell gives away root. Editors (`vim`, `nano`), pagers (`less`, which `journalctl` and `systemctl status` use), `find -exec`, `tar` and scripting languages are the classic examples. Never grant them as root.
- For log reading, grant the command with `--no-pager`, so no pager is started. Alternatively, put the people who need logs in the `adm` or `systemd-journal` group, which allows reading logs without sudo at all.
- `NOPASSWD` makes rules convenient and weakens the audit value of a password prompt. Use it for automation accounts and narrow, low-risk commands, not as a default.
- The `NOEXEC` tag stops the allowed program from starting other programs, which blocks many shell escapes.

### In practice
- A rule that lets the `support` group restart and check one service. Create it with `sudo visudo -f /etc/sudoers.d/support` and put this inside:

```text
Cmnd_Alias WEB_RESTART = /usr/bin/systemctl restart nginx, \
                         /usr/bin/systemctl status nginx --no-pager, \
                         /usr/bin/journalctl -u nginx --no-pager
%support ALL=(root) WEB_RESTART
```

- Create the group and add a user, then check what that user can do:

```bash
sudo groupadd support
sudo usermod -aG support dana
sudo -l -U dana
```

- Test as that user. The first command is allowed, the second must be refused:

```bash
sudo systemctl restart nginx
sudo systemctl restart ssh
```

### Common mistakes
- Giving `ALL` "just for now" and never narrowing it.
- Using a relative command name such as `systemctl` instead of `/usr/bin/systemctl`.
- Allowing `systemctl *`, which also permits stopping the firewall or editing units.
- Not testing as the target user. A rule that works for you as admin proves nothing about the group.
- Forgetting that a user must log out and back in before a new group membership applies.

### Key terms
- **Cmnd_Alias**: a named set of allowed commands.
- **Shell escape**: a way to start a shell from inside an allowed program.
- **Pager**: a program such as `less` that shows output one page at a time.
- **NOEXEC**: a tag that stops a command from executing other programs.
- **Delegation**: giving someone a defined slice of admin power.

## Lesson 5: Reading sudo logs

Every sudo attempt, successful or refused, is logged. That record is how you prove who did what and how you spot someone probing for access.

### Key ideas
- On Debian and Ubuntu, sudo messages go to `/var/log/auth.log`. On RHEL-family systems they go to `/var/log/secure`. On systems using the journal you can also query it with `journalctl`.
- A successful entry shows the user, terminal, working directory, target user and the full command: `dana : TTY=pts/0 ; PWD=/home/dana ; USER=root ; COMMAND=/usr/bin/systemctl restart nginx`.
- A refused command is logged too, with a message such as `command not allowed`. A wrong password is logged as `incorrect password attempt`, and several in a row as `3 incorrect password attempts`.
- A user who is not in sudoers at all is logged as `user NOT in sudoers`. On many systems this also emails root or leaves a line you can search for.
- The log shows the command line but not what a shell session did afterwards. This is another reason to avoid `sudo -i` and to prefer one command per `sudo`.
- `Defaults logfile=/var/log/sudo.log` sends sudo logging to its own file, and `Defaults log_output` can record the full input and output of sessions. These are options to learn about, not defaults.
- Logs on a compromised machine can be edited. Serious environments forward them to a central log server.

### In practice
- Show recent sudo activity on Debian or Ubuntu:

```bash
sudo grep 'sudo:' /var/log/auth.log | tail -20
```

- The same on RHEL-family systems:

```bash
sudo grep 'sudo:' /var/log/secure | tail -20
```

- Use the journal on any systemd system, filtered to sudo:

```bash
sudo journalctl _COMM=sudo --since "1 hour ago" --no-pager
```

- Find refusals and users not allowed to use sudo:

```bash
sudo journalctl _COMM=sudo --no-pager | grep -E 'not allowed|NOT in sudoers|incorrect password'
```

### Common mistakes
- Looking in the wrong file for the distribution. Check which of `auth.log` or `secure` exists.
- Reading only the successes. Refusals show what people are trying and what rules are missing.
- Treating one wrong password as an attack. Look for patterns: many attempts, odd hours, unfamiliar users.
- Assuming the logs are trustworthy after an intrusion.

### Key terms
- **auth.log / secure**: the authentication log files on Debian-family and RHEL-family systems.
- **journalctl**: the command that reads the systemd journal.
- **TTY**: the terminal a command was run from.
- **Audit trail**: a record that lets you reconstruct who did what.
- **Log forwarding**: sending logs to another server for safekeeping.

## Lesson 6: sudo at scale: sudoers.d, hardening, I/O logging and SSSD rules

One hand-edited `/etc/sudoers` works for one server. Across fifty servers and a changing team it becomes a risk: edits collide, nobody knows who approved a rule, and a single typo can lock everyone out of root. This lesson covers the habits that make sudo manageable at scale.

### Key ideas
- **Keep `/etc/sudoers` almost untouched and put your own rules in `/etc/sudoers.d/`.** The main file ends with an include line (`@includedir /etc/sudoers.d` on current sudo; older versions write `#includedir`, where the `#` is part of the directive, not a comment). One file per team or purpose, such as `/etc/sudoers.d/support`, lets a package, a configuration tool or a change ticket own a single file.
- **Files in `sudoers.d` must be named carefully.** sudo ignores any file whose name contains a dot (`.`) or ends in a tilde (`~`), so `support.conf` or `support.bak` is silently skipped. Files are read in alphabetical order, and when two rules match, the last match wins, so use number prefixes such as `10-support` to make the order obvious. Files should be owned by root with mode `0440`.
- **A syntax error can disable sudo for everyone.** Always edit with `visudo`, which checks syntax before saving. `visudo -c` checks the whole configuration, and `visudo -cf <file>` checks one file before you put it in place. Keep a second root session open while you change rules, so you can undo a mistake.
- **Harden with `Defaults` lines.** Useful ones include `Defaults use_pty` (run commands in their own pseudo-terminal, which makes some terminal-hijacking tricks harder; newer sudo versions enable it by default, so check with `sudo -V`), `Defaults logfile=/var/log/sudo.log` (a dedicated log), `Defaults timestamp_timeout=5` (minutes before sudo asks for the password again) and `Defaults passwd_tries=3`. Keep `env_reset` and `secure_path`, which stop a user's own environment and `PATH` from changing what a command does.
- **Prefer `sudoedit` to granting an editor.** A rule that lets a user run `sudoedit /etc/nginx/nginx.conf` opens a copy in the user's own editor and writes it back as root, so the editor itself never runs with root rights. This avoids the shell-escape problem from lesson 4.
- **I/O logging records what happened inside a session.** `Defaults log_output` saves the terminal output of sudo commands, and `log_input` saves what was typed. Recordings are stored under `/var/log/sudo-io` by default and can be played back with `sudoreplay`. Recordings can contain sensitive data, including secrets that appear on screen or are typed where they are not hidden, so restrict access to the directory and tell staff that sessions are recorded.
- **Central rules through SSSD.** In a larger environment sudo rules can live in a directory service (LDAP, FreeIPA or Active Directory with the sudo schema added) and reach each server through SSSD, the System Security Services Daemon. This needs `sudo` in the `services` line of `/etc/sssd/sssd.conf` and `sudoers: files sss` in `/etc/nsswitch.conf`. Local files are read first, then the central rules. Because SSSD caches rules, a change in the directory may take a while to appear on a server. Exact setup steps differ by directory and distribution, so follow your distribution's documentation.
- **Review rules regularly.** `sudo -l -U <user>` shows what a user may run. Remove rules for people who have left or changed role, and keep rule files in version control so that every change has an author and a reason.

### In practice
- Check the version and the include line:

```bash
sudo -V | head -1
sudo grep -n includedir /etc/sudoers
```

- Write a new rule safely. `visudo -f` opens the file in a safe editor and checks it when you save:

```bash
sudo visudo -f /etc/sudoers.d/10-support
sudo chmod 0440 /etc/sudoers.d/10-support
sudo visudo -c
```

- Allow a support group to edit one configuration file without a root editor:

```text
%support ALL=(root) sudoedit /etc/nginx/nginx.conf
```

- Add hardening and session recording in their own file, `/etc/sudoers.d/00-defaults`:

```text
Defaults use_pty
Defaults logfile=/var/log/sudo.log
Defaults timestamp_timeout=5
Defaults log_output
Defaults iolog_dir=/var/log/sudo-io
```

- List recorded sessions, then replay one using the ID shown in the first listing:

```bash
sudo sudoreplay -l
sudo sudoreplay <session-id>
```

- On a server using SSSD rules, check where rules come from and refresh the cache:

```bash
grep '^sudoers' /etc/nsswitch.conf
sudo sss_cache -E
sudo -l -U dana
```

### Common mistakes
- Naming a file `support.conf` or `support.bak`. sudo skips it without any warning, and the rule seems not to work.
- Editing a `sudoers.d` file with a normal editor and saving a syntax error, which can break sudo on the whole machine. Use `visudo`.
- Closing the root session before testing a change, leaving no way back if sudo stops working.
- Turning on `log_output` without restricting `/var/log/sudo-io`, so that anyone can read recorded sessions.
- Trusting a directory-based rule without testing on one server first, or forgetting that SSSD may serve a cached copy.
- Copying rules between servers without checking command paths, which differ between distributions.

### Key terms
- **sudoers.d**: a directory of small rule files included by the main sudoers file.
- **@includedir**: the directive that tells sudo to read every valid file in a directory.
- **sudoedit**: a way to edit a file as root while the editor runs as the user.
- **I/O logging**: recording the input and output of sudo sessions for later review.
- **sudoreplay**: the command that lists and plays back recorded sessions.
- **SSSD**: the System Security Services Daemon, which connects a Linux server to a central directory.
