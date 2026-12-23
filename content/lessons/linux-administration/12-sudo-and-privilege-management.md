# Module 12: sudo and Privilege Management

Every Linux system has a user with unlimited power: root. Working as root all day is how people delete the wrong directory, and sharing the root password makes it impossible to say who did what. The standard answer is `sudo`: you log in as yourself, and ask for root power one command at a time, with every request recorded. In this module you learn why root is dangerous, how to use `sudo` and `su`, how the sudoers file is structured and edited safely, how to give a group only the commands it needs, and how to read the logs afterwards. By the end you can solve the classic help desk request: let one team restart one service without handing over the keys to the server.

## Lesson 1: The root account and why not to use it

Sooner or later every administrator needs to do something an ordinary account is not allowed to do: install software, restart a service, edit a file under `/etc`. Linux solves this with a single all-powerful account, **root**. The question this lesson answers is not how to become root, but why you should do it as rarely and as briefly as you can. By the end you will understand what makes root different, what goes wrong when it is used carelessly or shared, and how common distributions set it up so that you rarely need to log in as root at all.

### What makes root different

Linux identifies users by number, not by name. The account with user ID 0 is the **superuser**, and the name `root` is just the usual label for it. The power belongs to the number: anything running with UID 0 is trusted by the kernel to do almost anything. It ignores the read, write and execute permissions you learned about in the previous module, it can read any file, stop any process, change any setting, create and delete any user and wipe any disk.

That is exactly why it is dangerous. Ordinary permissions act as a safety net: if you mistype a command as a normal user, the system usually refuses to touch anything important. As root there is no net. Consider a cleanup command such as `rm -rf /var/lib /mysql`, where a stray space has split one path into two. A normal user would get "Permission denied" for most of it. Root just deletes `/var/lib`, and the system carries out the instruction exactly as typed.

### Accountability and sharing

The second problem is about people, not typing. Everything a root session does is recorded as done by `root`. If three administrators share the root password and a configuration breaks overnight, the logs cannot say which of them changed it. Nobody can be asked what they were trying to do, and nobody can be shown the exact command to learn from. The ability to say who did what is called **accountability**, and it is a basic requirement of any security standard that auditors check.

Sharing a password also makes it hard to remove one person's access. When an administrator leaves the company, you must change the root password and tell everyone else the new one. If instead each administrator signs in as themselves and requests extra power through `sudo`, you remove that one person from a group and everything else carries on unchanged. That idea, giving each person or program only the access the job needs and only for as long as it is needed, is called **least privilege**.

### How distributions set it up

You will see different setups on different systems. Ubuntu locks the root account's password by default, so nobody can sign in as root directly, and the first user created at install is placed in the `sudo` group, which allows them to use `sudo`. Red Hat family systems such as RHEL, Rocky Linux and AlmaLinux let you set a root password at install time, and administrators there are added to the group named `wheel` for `sudo` access. Debian asks for a root password during install, and if you leave it empty, Debian locks root and adds your user to the `sudo` group instead. Whichever way a system starts, the sensible goal is the same: named people with their own accounts who use `sudo`.

A locked root password is not a sign that the system is safe on its own. Anyone with unrestricted `sudo` access can still become root, so the real protection comes from controlling who has that access and recording what they do.

### Keeping root out of other places

Two related habits close other doors. Direct root login over SSH, the remote login protocol, is usually switched off with the line `PermitRootLogin no` in `/etc/ssh/sshd_config`, so attackers who guess passwords cannot aim at the one account name every system has. Module 32 covers SSH hardening in detail.

Programs follow the same rule. A service should not run as root unless it must. A web server such as nginx starts as root for one reason, to open port 80 which only root may use, and then switches to an unprivileged account such as `www-data` or `nginx` to serve requests. If an attacker finds a flaw in the web server, they gain only that account's limited power, not the whole machine.

### In practice

- You just logged in to an unfamiliar server and want to know where you stand. Check who you are and which groups you belong to. Membership of `sudo` or `wheel` means you may use `sudo`:

```bash
id
whoami
```

- During a security review, confirm that only one account has UID 0. The `awk` command here reads `/etc/passwd`, splits each line at colons and prints the name when the third field, the UID, is zero:

```bash
awk -F: '$3 == 0 {print $1}' /etc/passwd
```

The output should be a single word, `root`. A second name is a serious finding and should be treated as a break-in until proven otherwise.
- Check whether the root password is locked. In the second field of the output, `L` means a locked password, `NP` means no password and `P` means a usable password:

```bash
sudo passwd -S root
```

### Common mistakes

- Logging in as root for routine work "to save typing".
- Sharing the root password between admins instead of giving each their own `sudo` access.
- Leaving a second UID 0 account on a server. Treat it as a breach until proven otherwise.
- Assuming a locked root password makes the system safe. Anyone with `sudo ALL` can still become root.

### Key ideas

- Root is the account with UID 0. The kernel gives that number the power, and the name is only a label.
- Root bypasses permission checks, so a typo as root has no safety net.
- Shared root access destroys accountability and makes removing one person's access painful.
- Least privilege means giving each person or program only the access the job needs.
- Ubuntu locks root and uses the `sudo` group. Red Hat family systems use the `wheel` group.
- Disable direct root SSH login, and run services as unprivileged users.

### Key terms

- **root / superuser**: the account with UID 0 that bypasses permission checks.
- **Least privilege**: giving only the access a task needs.
- **wheel**: the administrative group on RHEL-family systems.
- **Privilege escalation**: gaining higher access than you started with, legitimately or not.
- **Accountability**: being able to show who did what.

## Lesson 2: Using sudo and su

Now that you know why working as root is risky, the practical question is how an administrator gets their work done. Linux gives you two tools: `sudo`, which runs a single command with more power and then returns you to your own account, and `su`, which switches you into another account entirely. In this lesson you learn how each works, which one to prefer and why, and a few traps that catch almost every beginner. By the end you can run privileged commands correctly and explain the difference between the two tools.

### sudo: one command, borrowed power

`sudo` stands for "superuser do". You type `sudo` in front of a command, and if the policy allows it, that one command runs as root. When you run `sudo systemctl restart nginx`, the system asks for **your own** password, not root's. This is the key design idea: you prove who you are, and a policy file decides what you may do. Root's password is never shared, and root may not even have one.

After a successful check, `sudo` remembers it for a few minutes and does not ask again, which saves typing during a run of commands. The length of that window is the `timestamp_timeout` setting. The sudoers manual gives the default as 5 minutes, and a distribution can build sudo with a different value, so check the policy on your own machine (look for `timestamp_timeout` in the sudoers files, and treat a missing line as the default). `sudo -k` makes sudo forget your authentication at once, which is a good habit before you walk away from an unlocked terminal.

By default `sudo` runs the command as root, but `-u` names someone else. `sudo -u www-data whoami` runs the command as the `www-data` account and prints `www-data`, which is useful for testing whether a service account can read a file. When a command is refused, the first thing to check is what you are allowed to run:

```bash
sudo -l
```

The output lists the commands your account may run and as whom. If the command you want is not there, the policy, not the command, is the problem. Lesson 3 explains that policy.

### Shells run through sudo

Sometimes one command at a time is tedious, for example when you are making a dozen changes. `sudo -i` starts a root login shell, with root's environment and home directory. `sudo -s` starts a root shell that keeps more of your own environment. Both give you a long-lived root session, and everything you type inside it is no longer logged command by command by sudo, only the starting of the shell is. So use them sparingly, and type `exit` the moment you are done.

### su: becoming someone else

`su` means "switch user". `su - alice` starts a login shell as the user `alice`, and asks for **alice's** password. Plain `su -` with no name means root and needs the root password, which on Ubuntu is locked, so it fails unless you are using `sudo su -`. The dash is not decoration: `su -` gives a full login environment, including the target user's home directory and `PATH` (the list of directories searched for commands). Plain `su` keeps much of your old environment, which causes confusing behaviour, such as commands that exist for root not being found.

For daily administration `sudo` is preferred because it needs no shared password, limits what each person may do and keeps a log line for each command. `su` has its place when you need to work as a service account that has a password, or on systems that still use a root password.

### The redirect trap and safe editing

One mistake appears in nearly every beginner's first week. You try to write to a protected file like this:

```bash
sudo echo hi > /root/file
```

and get "Permission denied", even though you used `sudo`. The reason is that your own shell handles the `>` redirect before `sudo` ever starts, and your shell is running as you. Only the `echo` runs as root, and it has nothing to do with opening the file. There are two fixes. Use `tee`, which opens the file itself and so runs entirely under `sudo`: `echo hi | sudo tee /root/file`. Or run a whole shell command as root with `sudo sh -c 'echo hi > /root/file'`.

To edit a root-owned file safely, use `sudoedit /etc/somefile`, also available as `sudo -e`. It copies the file to a temporary location, opens that copy in your own editor as you, and writes it back as root when you save. The editor itself never runs as root. That matters more than it seems: editors can start shells, and a root editor is a root shell.

### In practice

- You are not sure why an installation was refused. See what the policy lets you do:

```bash
sudo -l
```

- Run one command as root and one as another user. The first needs the policy to allow `systemctl`, and the second shows the account the web server runs as:

```bash
sudo systemctl status ssh
sudo -u www-data whoami
```

- You typed a command and got "Permission denied". Repeat the previous command with sudo in front of it. `!!` is a Bash shortcut that stands for the last command line:

```bash
sudo !!
```

- Write to a protected file without hitting the redirect problem:

```bash
echo "test" | sudo tee /etc/motd.test
```

### Common mistakes

- Typing `sudo su` or leaving `sudo -i` shells open. Later commands are no longer individually logged by sudo.
- Using `sudo` with a redirect and wondering why it fails.
- Running `su` without `-` and then finding `PATH` and variables are wrong.
- Using `sudo` to run a graphical or interactive program that edits user config files, which leaves root-owned files in the home directory.

### Key ideas

- `sudo command` asks for your own password and runs one command as root, or as another user with `-u`.
- `sudo -l` lists what you may run and is the first check when a command is refused.
- `sudo -i` and `sudo -s` start long-lived root shells, so exit as soon as you are done.
- `su - user` switches to another account using that account's password, and the dash gives a proper login environment.
- A redirect is handled by your own shell, so use `tee` or `sh -c` to write to protected files.
- `sudoedit` edits protected files with your editor and writes them back as root.

### Key terms

- **sudo**: runs a command as another user, usually root, according to policy.
- **su**: switches to another user account.
- **Login shell**: a shell that loads the full environment for a user.
- **Credential cache**: the short period during which sudo does not ask again.
- **sudoedit**: a safe way to edit protected files through sudo.

## Lesson 3: The sudoers file and visudo

When you run `sudo -l` or get "user is not in the sudoers file", you are seeing the result of a policy: a set of rules that says who may run what, as whom and on which machines. That policy lives in a file, and editing it is one of the few ways an administrator can lock every other administrator out of the machine with one typo. This lesson explains how a rule is built, how rules combine, and why a special tool, `visudo`, is the only sensible way to change them. By the end you can read any sudoers rule and write a safe new one.

### Anatomy of a rule

The policy lives in `/etc/sudoers` and in files included from the directory `/etc/sudoers.d/`. A rule has four parts: who, where, as whom and which commands. The general form is `who where = (run-as) commands`. For example:

```
alice ALL=(ALL:ALL) ALL
```

reads: the user `alice`, on any host, may run as any user and any group, any command. The first `ALL` is the host. The `(ALL:ALL)` gives the users and groups she may run as. The last `ALL` is the list of commands.

The **who** is a user name, or a group when it starts with a percent sign: `%wheel` on Red Hat family systems and `%sudo` on Debian and Ubuntu. Be careful with `#` followed by digits, which means a numeric user ID and not a comment. The **where** is a host name, which only matters if one sudoers file is shared by many machines. On a single server it is `ALL`. The **run-as** part is in brackets: `(root)` restricts the rule to running as root only.

### Tags, aliases and the last-match rule

A tag in front of the commands changes how the rule behaves. `NOPASSWD:` means no password is asked. `NOEXEC:` stops an allowed dynamically linked program from starting other programs, on systems where sudo supports it, so do not treat it as a complete defence. A rule using a tag looks like `bob ALL=(root) NOPASSWD: /usr/bin/systemctl restart nginx`.

Long rules become unreadable, so sudoers has **aliases**, names for lists. `User_Alias`, `Host_Alias`, `Runas_Alias` and `Cmnd_Alias` name lists of users, hosts, target users and commands. A rule written with a `Cmnd_Alias` is far easier to review than one with six commands on a line.

When more than one rule matches a request, the last matching rule wins. This is a frequent source of confusion: an administrator adds a careful restriction near the top, and a broad rule lower down quietly overrides it. If a rule seems to be ignored, look at what comes after it.

### A worked example of rule order

Suppose a drop-in file contains these two lines in this order:

```
%support ALL=(root) /usr/bin/systemctl restart nginx
%support ALL=(ALL) ALL
```

A member of `support` asks for `sudo systemctl restart nginx`. Both rules match, the second matches last, and so the second decides: the person can run anything, and the careful first rule did nothing. Swapping the lines does not help either, because the broad rule would still exist. The fix is to delete the broad rule, not to reorder. When you see someone with more access than you expected, run `sudo -l -U <user>` and look for a rule that grants `ALL`.

When a person who has no rule at all runs `sudo`, they are asked for a password, and then sudo prints a message that the user is not in the sudoers file and that the incident will be reported. That message is written to the log, which Lesson 5 shows how to read.

### Why visudo exists

If `/etc/sudoers` contains a syntax error, `sudo` stops working for everyone, and if root has no password, nobody may be able to repair it without rebooting into recovery mode. The tool `visudo` prevents this. It opens the file in an editor, locks it so two administrators cannot edit at once, checks the syntax when you save and refuses to install a broken file. The editor it uses comes from the `SUDO_EDITOR`, `VISUAL` or `EDITOR` variable, checked in that order.

You will see the main file begin with comments and `Defaults` lines, then a rule for the administrative group, such as `%sudo ALL=(ALL:ALL) ALL`, and an include line near the end that pulls in the `sudoers.d` directory.

### Drop-in files

Package updates and configuration tools may replace `/etc/sudoers`, so the safer habit is to leave it alone and put your own rules in small files in `/etc/sudoers.d/`. Create one with `sudo visudo -f /etc/sudoers.d/webadmins`. Three details trip people up. The file must be owned by root with mode `0440`. Files are read in alphabetical order. And sudo silently skips any file in that directory whose name contains a dot or ends with a tilde, so call it `webadmins`, not `webadmins.conf`. `visudo -c` checks the whole configuration without changing anything and is worth running after every change.

### In practice

- You are learning how a server grants admin rights. Show the active lines of the main file, with comments and blank lines removed. Expect `%sudo` on Debian and Ubuntu and `%wheel` on RHEL:

```bash
sudo grep -v '^#' /etc/sudoers | grep -v '^$'
```

- Check the syntax of everything, including the included files, after any change:

```bash
sudo visudo -c
```

- A manager asks you to let the web team run web commands. Create a new drop-in file safely and check what is installed:

```bash
sudo visudo -f /etc/sudoers.d/webadmins
ls -l /etc/sudoers.d/
```

Keep a second administrator session open while you test the new rule.

### Common mistakes

- Editing `/etc/sudoers` with `nano` or `vim` directly. One typo and `sudo` refuses to work for anyone.
- Naming a drop-in file with a dot, so it is silently ignored.
- Putting a broad `ALL` rule after a restricted one and overriding it, because the last match wins.
- Keeping the only root-capable session closed while testing a change. Leave one admin shell open until the new rule is proven.

### Key ideas

- A rule reads `who where = (run-as) commands`, and `%name` means a group.
- Tags such as `NOPASSWD:` and `NOEXEC:` change how a rule behaves, and aliases name lists to keep rules readable.
- When several rules match, the last one wins.
- `visudo` checks syntax before saving, which prevents locking everyone out.
- Put your own rules in `/etc/sudoers.d/`, owned by root with mode `0440`, and avoid dots in the file name.
- `visudo -c` checks the entire configuration.

### Key terms

- **/etc/sudoers**: the main sudo policy file.
- **/etc/sudoers.d/**: a directory of extra policy files.
- **visudo**: the safe editor that validates sudoers syntax.
- **Cmnd_Alias**: a named list of commands used in rules.
- **NOPASSWD**: a tag that lets a rule run without asking for a password.

## Lesson 4: Granting limited commands to groups

The most common real request in this area is: "The support team needs to restart the web server, but they must not have full admin access." Granting all of root's power to solve a small problem breaks least privilege, and refusing leaves you doing their restarts. Sudoers lets you grant exactly the commands needed. This lesson shows how to write such a rule and the traps that make an innocent-looking command into a back door to root. By the end you can delegate a narrow task to a group and test that it works and nothing more is allowed.

### Build the rule around a group

Start with who gets the access. Rules written for individuals are hard to manage: when someone joins, you edit the file, and when they leave you must remember to do it again. Write the rule for a group, such as `support`, and manage membership separately. Adding a person to the group grants the access, and removing them takes it away, with no change to sudoers at all.

The next question is which commands. Always give the full path, such as `/usr/bin/systemctl`, because a rule that names only `systemctl` can be matched by a different program of that name found through the user's `PATH`. You can find the path with `command -v systemctl`. Paths differ slightly between distributions, so check on the machine you are configuring.

### How arguments are matched

The way a rule treats arguments is precise, and it matters. If you list a command with no arguments, the user may run it with any arguments at all. If you list arguments, the user's command line must match them exactly. An empty `""` means the command may be run only with no arguments. So `/usr/bin/systemctl restart nginx` lets the user restart nginx and nothing else, while `/usr/bin/systemctl` alone would let them stop the firewall.

Wildcards deserve suspicion. A `*` in an argument matches far more than people expect, including spaces and extra options, so `systemctl * nginx` could be stretched to match unrelated commands. Spell out the exact commands where you can.

### Commands that give away root

Some programs can start other programs, and if you let someone run one of them as root, they can start a root shell from inside it. This is called a **shell escape**. Text editors such as `vim` and `nano` are the classic example: type `:!sh` in vim and you have a root shell. **Pagers** are another. A pager such as `less` shows output a page at a time, and it can launch a shell with `!`. Commands like `journalctl` and `systemctl status` start a pager when the output is longer than the screen. Others include `find` with `-exec`, `tar` and any scripting language such as Python.

You can avoid pagers by adding `--no-pager` to the command in the rule, so none is started. Even better, log reading often needs no sudo at all: members of the `adm` group, or `systemd-journal`, may read logs directly. For editing files, use `sudoedit` from the previous lesson, because the editor then runs as the user. The `NOEXEC` tag also helps, as it stops an allowed program from running others.

`NOPASSWD` makes a rule convenient and weakens the record that a password prompt gives, because anyone at an unlocked terminal can use it. Reserve it for automation accounts and narrow, low-risk commands, not as a default.

### Why the run-as part matters

The part in brackets, `(root)` in the example rule, limits whom the group may become. A rule written `(ALL)` would let the support group run the permitted commands as any account on the system, including accounts with more access than root's own service users. Writing `(root)` states exactly the intent, and for commands that should run as a service account, name that account instead, for example `(www-data)`. Being specific here costs a few characters and removes a whole class of surprise.

### Putting it together and testing it

A complete rule for the support group looks like the example below. It names the exact commands, gives them a readable alias and limits them to running as root. After writing it, test as the target user. A rule that works when you try it as an administrator proves nothing about the group, because your own permissions get in the way. Use `sudo -l -U <user>` to list another user's permissions, and log in as the user to confirm the permitted command works and a forbidden one is refused. Remember that a new group membership applies only after the user logs out and back in.

### In practice

- The help desk asks for a way to restart and check nginx. Create the file with `sudo visudo -f /etc/sudoers.d/support` and put this inside:

```text
Cmnd_Alias WEB_RESTART = /usr/bin/systemctl restart nginx, \
                         /usr/bin/systemctl status nginx --no-pager, \
                         /usr/bin/journalctl -u nginx --no-pager
%support ALL=(root) WEB_RESTART
```

The backslashes continue one command list across lines, and `--no-pager` prevents a pager from starting.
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

### Key ideas

- Write rules for groups, and add or remove people from the group instead of editing sudoers.
- Use full command paths, found with `command -v`.
- A command with no arguments allows any arguments, while listed arguments must match exactly, and wildcards match more than expected.
- Editors, pagers, `find -exec`, `tar` and scripting languages can escape to a root shell, so do not grant them.
- Use `--no-pager`, log-reading groups and `sudoedit` as safer alternatives.
- Test as the real user, and refusals matter as much as successes.

### Key terms

- **Cmnd_Alias**: a named set of allowed commands.
- **Shell escape**: a way to start a shell from inside an allowed program.
- **Pager**: a program such as `less` that shows output one page at a time.
- **NOEXEC**: a tag that stops a command from executing other programs.
- **Delegation**: giving someone a defined slice of admin power.

## Lesson 5: Reading sudo logs

Granting power is only half of privilege management. The other half is being able to look back and answer questions: who restarted the database at 3 a.m., who keeps trying commands they are not allowed to run, and did the new support rule actually get used? Every sudo attempt, successful or refused, is logged. In this lesson you learn where the records live, how to read a log line, which lines to search for and what the log cannot tell you. By the end you can reconstruct who ran what and spot someone probing for access.

### Where the logs live

Where sudo writes its messages depends on the distribution. On Debian and Ubuntu they go to `/var/log/auth.log`, the general authentication log. On Red Hat family systems they go to `/var/log/secure`. On systems that use the systemd journal you can also query sudo's entries with `journalctl`. The first thing to do on an unfamiliar server is check which of those files exists, because looking in the wrong one makes it seem as if nothing was ever logged. Log files are also rotated: older entries are moved to names such as `auth.log.1` or compressed into `.gz` files, so a question about last week may need those too, and `zgrep` searches compressed files.

### Reading an entry

A successful command produces a line like this:

```
dana : TTY=pts/0 ; PWD=/home/dana ; USER=root ; COMMAND=/usr/bin/systemctl restart nginx
```

Read it field by field. `dana` is who asked. `TTY=pts/0` is the terminal she was using. `PWD` is the directory she was in. `USER=root` is the account the command ran as. `COMMAND` is the complete command line. Logs also carry a timestamp and the host name in front, so you can place the event in time. Because the full command is recorded, "who restarted nginx" becomes a search instead of a guess.

Failures are logged too, and they are often the more interesting entries. A command the user was not permitted to run appears with a message such as `command not allowed`. A wrong password appears as `incorrect password attempt`, and several in a row as `3 incorrect password attempts`. A user who has no sudo rights at all is logged as `user NOT in sudoers`. Those lines show what people are trying and also which legitimate rules are missing: a string of `command not allowed` lines from the support team may simply mean a rule needs widening.

### What the log cannot tell you

The log records the command line sudo was given, not what happened inside it. If someone runs `sudo -i` and then types a dozen commands, the log shows one entry, the shell starting, and nothing about what came after. That is one more reason to avoid `sudo -i` and to prefer one command per `sudo`.

You can ask sudo to record more. The setting `Defaults logfile=/var/log/sudo.log` sends sudo's own log to a dedicated file, and `Defaults log_output` records the full input and output of sessions. Those are options you must turn on, not defaults. Lesson 6 covers them.

Finally, treat logs on a compromised machine with suspicion. Anyone with root can edit or delete the log files, so serious environments send copies to a central log server as events happen.

### A short investigation

Here is how the pieces fit in a typical case. A ticket says nginx was restarted at 03:10 and nobody admits it. You search the log for the service name, using the file for your distribution:

```bash
sudo grep 'COMMAND=/usr/bin/systemctl restart nginx' /var/log/auth.log
```

The matching line names the user, the terminal and the time. If the user is `dana` of the support team, your sudoers rule worked as designed and the restart was authorised, so the conversation is about communication, not security. If the line shows `USER=root` and a user who should not have had the right, you have found a rule that is too broad, and Lesson 3 told you where to look. If no line matches, the restart was not done through sudo at all: perhaps by root directly, or by a scheduled job, and you widen the search to the system journal. Each outcome tells you something, and none of them required guessing.

### Looking for patterns

A single wrong password is a typing mistake. What matters is pattern: many attempts in a short time, attempts at odd hours, commands that make no sense for the person's job, or accounts you do not recognise. A list of refusals grouped by user is a quick way to see them, and you already have the tools from Module 8: `grep` to select the lines, `awk` or `cut` to pick fields, and `sort | uniq -c` to count. A reasonable routine is to read the refusals first, then the successes involving risky commands, then compare both against the people who should be using sudo.

### In practice

- A colleague says someone restarted a service without telling anyone. On Debian or Ubuntu, show the last twenty sudo entries:

```bash
sudo grep 'sudo:' /var/log/auth.log | tail -20
```

- On Red Hat family systems, use the other file:

```bash
sudo grep 'sudo:' /var/log/secure | tail -20
```

- On any systemd system, query the journal for sudo only, limited to the last hour, with no pager:

```bash
sudo journalctl _COMM=sudo --since "1 hour ago" --no-pager
```

- Find the refusals and users who are not allowed to use sudo at all:

```bash
sudo journalctl _COMM=sudo --no-pager | grep -E 'not allowed|NOT in sudoers|incorrect password'
```

### Common mistakes

- Looking in the wrong file for the distribution. Check which of `auth.log` or `secure` exists.
- Reading only the successes. Refusals show what people are trying and what rules are missing.
- Treating one wrong password as an attack. Look for patterns: many attempts, odd hours, unfamiliar users.
- Assuming the logs are trustworthy after an intrusion.

### Key ideas

- Sudo logs every attempt, to `auth.log` on Debian and Ubuntu, to `secure` on Red Hat family systems, and to the journal.
- An entry shows the user, terminal, directory, target user and full command.
- Refusals, `NOT in sudoers` and wrong passwords are logged, and they often matter most.
- The log shows the command given to sudo, not what happens inside a root shell.
- Turn on a dedicated log file and session recording when you need more detail.
- Forward logs off the machine, since a compromised machine's logs cannot be trusted.

### Key terms

- **auth.log / secure**: the authentication log files on Debian-family and RHEL-family systems.
- **journalctl**: the command that reads the systemd journal.
- **TTY**: the terminal a command was run from.
- **Audit trail**: a record that lets you reconstruct who did what.
- **Log forwarding**: sending logs to another server for safekeeping.

## Lesson 6: sudo at scale: sudoers.d, hardening, I/O logging and SSSD rules

One hand-edited `/etc/sudoers` works for one server. Across fifty servers and a changing team it becomes a risk: edits collide, nobody knows who approved a rule, and a single typo can lock everyone out of root. This lesson covers the habits that make sudo manageable at scale: organising rules in small files, tightening the defaults, recording sessions, and keeping the rules in a central directory. By the end you can set up sudo so that changes are small, reviewed and recoverable.

### Keep the main file untouched

The first habit is to leave `/etc/sudoers` almost alone and put your own rules in `/etc/sudoers.d/`. The main file ends with an include line, `@includedir /etc/sudoers.d` on current sudo versions. Older versions write `#includedir`, where the `#` is part of the directive and not a comment. One file per team or purpose, such as `/etc/sudoers.d/10-support`, means a package, a configuration tool or a change ticket can own a single file without touching the others, and a mistake in one rule does not hide among the rest.

The naming rules from Lesson 3 matter more at scale. sudo ignores any file whose name contains a dot or ends with a tilde, so `support.conf` or `support.bak` is silently skipped. Files are read in alphabetical order and the last matching rule wins, so number prefixes such as `10-support` make the order obvious. Each file should be owned by root with mode `0440`. Always edit with `visudo`, and before you put a prepared file in place, check it with `visudo -cf <file>`. Keep a second root session open while you change rules, so you can undo a mistake.

### Hardening with Defaults

`Defaults` lines change how sudo behaves for everyone. A few are worth knowing. `Defaults use_pty` runs commands in their own pseudo-terminal, which makes some terminal-hijacking tricks harder. It is on by default from sudo 1.9.14, so check your version with `sudo -V`. `Defaults logfile=/var/log/sudo.log` keeps a dedicated log. `Defaults timestamp_timeout=5` sets how many minutes sudo remembers a password, and `Defaults passwd_tries=3` limits tries. Keep `env_reset` and `secure_path`, two defaults that stop a user's own environment variables and `PATH` from changing what a command does. Put your hardening lines in their own early file, for example `/etc/sudoers.d/00-defaults`.

Prefer `sudoedit` to granting an editor. A rule such as `%support ALL=(root) sudoedit /etc/nginx/nginx.conf` lets a user edit exactly that file in their own editor, with the result written back as root. The editor never runs with root rights, which avoids the shell-escape problem from Lesson 4.

### Recording sessions

The sudo log shows the command line but not what happened inside a shell. **I/O logging** fills that gap. `Defaults log_output` saves the terminal output of sudo commands, and `log_input` saves what was typed. Recordings are kept under `/var/log/sudo-io` by default, and `sudoreplay` lists and plays them back, with the original timing so you see the session as it unfolded. You can limit the cost by recording only some commands or users instead of everyone: tags such as `LOG_OUTPUT:` on a single rule record just that rule's commands. They are valuable for reviewing risky work, but they can contain sensitive data, including secrets that are shown on screen or typed where they are not hidden, so restrict access to the directory and tell staff that sessions are recorded.

### Central rules through SSSD

In a larger environment, copying rule files to every server becomes error-prone, so sudo rules can live in a directory service such as LDAP, FreeIPA or Active Directory with the sudo schema added, and reach each server through **SSSD**, the System Security Services Daemon. The server needs `sudo` in the `services` line of `/etc/sssd/sssd.conf` and the line `sudoers: files sss` in `/etc/nsswitch.conf`. Local files are read first, then the central rules. SSSD caches rules, so a change in the directory may take a while to appear on a server. The exact setup differs by directory and distribution, so follow your distribution's documentation.

### Reviewing rules regularly

Rules decay. People change jobs, projects end, and nobody removes the access. `sudo -l -U <user>` shows what any user may run, so a periodic review can compare it with what they should have. Keep the rule files in version control, so every change has an author and a reason, and remove rules for people who have left. A good review asks three questions of every rule: does the person still work here and still do this job, is the access still the smallest that does the task, and could a command in the rule be turned into a root shell. Record the date of each review in the ticket or the repository, so the next administrator can see that someone looked, and what they decided.

### In practice

- Check the sudo version and confirm the include line is present:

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

### Key ideas

- Leave `/etc/sudoers` alone and put one small file per team or purpose in `/etc/sudoers.d/`, named without dots and with mode `0440`.
- Always edit with `visudo`, check files with `visudo -c` or `-cf`, and keep a second root session open.
- `Defaults` lines such as `use_pty`, `logfile` and `timestamp_timeout` harden sudo, while `env_reset` and `secure_path` should stay.
- `sudoedit` is safer than granting an editor.
- I/O logging records sessions for `sudoreplay`, and the recordings are sensitive.
- Central rules reach servers through SSSD, and review and version control keep rules honest.

### Key terms

- **sudoers.d**: a directory of small rule files included by the main sudoers file.
- **@includedir**: the directive that tells sudo to read every valid file in a directory.
- **sudoedit**: a way to edit a file as root while the editor runs as the user.
- **I/O logging**: recording the input and output of sudo sessions for later review.
- **sudoreplay**: the command that lists and plays back recorded sessions.
- **SSSD**: the System Security Services Daemon, which connects a Linux server to a central directory.
