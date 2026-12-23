# Module 12: Hardening Linux

A new Linux server often comes with more access and more services than its job needs. Hardening shrinks that surface: fewer people with root, SSH that cannot be guessed into, tight file permissions and a firewall that allows only what the site needs. This module covers the Linux security model, sudo and account controls, SSH, host firewalls with ufw and nftables, and auditing against a CIS-style checklist. Commands target Debian and Ubuntu with notes for Red Hat family systems. Practise on servers you own or a lab VM, and keep a second session open when you change SSH or the firewall.

## Lesson 1: Linux security model: users, groups and permissions

Every security control on a Linux server rests on one question that the kernel answers thousands of times a second: is this process allowed to do this to that file? If the answer is wrong, firewalls and passwords further out cannot save you. In this lesson you will learn how Linux identifies who is acting, how permissions decide what they may do, which special settings deserve a second look, and how to audit a server for risky ones. We follow one example throughout: a web server called `web01` that runs the nginx web server and stores a database password in `/srv/shop/config.env`.

### Users, groups and the root account

Linux does not think in names. Each account has a numeric **user ID** (UID) and belongs to one or more groups, each with a numeric **group ID** (GID). The name `alice` is a label for, say, UID 1001. Every running program, called a **process**, carries the UID and GIDs of whoever started it, and the kernel uses those numbers for every access decision.

One UID is special. UID 0 belongs to the account called **root**, and the kernel skips most permission checks for it. Root can read any file, change any setting and kill any process. This is why attackers want it: a process running as root that gets taken over gives the attacker the whole machine. The defender's goal is therefore to keep as little as possible running as root and to make sure that nothing is running as root without a reason.

The practical rule is to give each service its own **service account**. When you install nginx, the package creates a user such as `www-data` (Debian and Ubuntu) or `nginx` (Red Hat family). Nginx starts as root only long enough to open port 80 or 443, then hands its work to processes that run as that unprivileged user. If an attacker finds a flaw in how the site handles requests, they land as `www-data`, which can read the web files but cannot read other users' files or reconfigure the server. Service accounts should also have no way to log in interactively, which means their login shell is `/usr/sbin/nologin` or `/bin/false`.

### Reading and setting permissions

Every file and directory has an **owner**, a **group** and a set of permission bits for three audiences: the owner, members of the file's group, and everyone else (called "others"). For each audience there are three possible rights: **read** (r), **write** (w) and **execute** (x). Run `ls -l` and you see them in the first column. For our config file the output looks like this:

```text
-rw-r----- 1 root shopapp 94 Dec 23 08:12 /srv/shop/config.env
```

The first character says this is a regular file. The next nine are three groups of three: `rw-` for the owner `root`, `r--` for the group `shopapp`, and `---` for everyone else. So root may read and change the file, the application's service account (a member of `shopapp`) may read it, and no one else can open it. That is exactly the right outcome for a file holding a password.

On a file, read means see the contents, write means change them and execute means run the file as a program. On a directory the meanings shift: read lets you list the names inside, write lets you create, rename and delete entries, and execute (often called "search") lets you step into the directory and reach files inside it. A directory without execute is closed to you even if you can read the files by full path elsewhere.

You change permissions with `chmod`. Each right has a number: read is 4, write is 2 and execute is 1, and you add them up per audience. Read and write is 6, read alone is 4, nothing is 0. So `chmod 640 config.env` gives 6 to the owner, 4 to the group and 0 to others, which matches the listing above. You change owner and group with `chown`, for example `chown root:shopapp config.env`.

### Default permissions and the umask

New files need permissions from the moment they exist. A process that creates a file asks for a default, normally 666 for files and 777 for directories, and the **umask** subtracts rights from it. A umask of `022`, common as a default, removes write for group and others, so new files come out as 644 (readable by everyone) and new directories as 755. A umask of `027` also removes everything from others, giving files 640 and directories 750.

The umask matters for security because the mistake it prevents happens silently. If an administrator's session has a loose umask and they save a file containing a secret, that file is world-readable from its first second. Setting a stricter umask for sensitive services, for example in the systemd unit with `UMask=0027`, makes the safe outcome the default instead of something people must remember each time.

### Special bits and risky permissions

Three extra permission bits change how files behave. The **setuid** bit on a program makes it run with the permissions of the file's owner instead of the person who started it. This is how an ordinary user can run `passwd` to change their own password even though the password database is writable only by root: the `passwd` program is owned by root and has setuid set, and `ls -l` shows it as an `s` where the owner's `x` would be (`-rwsr-xr-x`). Setuid is legitimate and necessary for a handful of programs, but every setuid-root file is also a place where a bug could give an attacker root, so the list of them is worth knowing and reviewing. **Setgid** does the same for the group, and on a directory it makes new files inherit the directory's group, which is useful for shared project folders. The **sticky bit** on a directory such as `/tmp` stops users deleting each other's files even though everyone can write there.

The other thing to hunt for is a **world-writable** file, one that others may change. If a script that root runs from a scheduled job is writable by everyone, any local user can edit it and wait for root to execute their code. Outside of `/tmp` and a few similar directories, a world-writable file is almost always a mistake, and `chmod 777` is the classic way it gets there: someone sees "permission denied", loosens everything to make the error vanish, and never tightens it again. The right fix is to find out which user needs access and give the file to that user or to a group they belong to.

### Where accounts and passwords are stored

Accounts are listed in `/etc/passwd`, one line each, with fields separated by colons: name, a placeholder, UID, GID, description, home directory and login shell. This file has to be readable by everyone because programs constantly translate UIDs into names, so it holds no secrets. The password hashes live in `/etc/shadow`, which only root can read. If you ever see a real hash in `/etc/passwd`, or a `/etc/shadow` that others can read, treat it as an incident.

All of this serves one design idea, the **principle of least privilege**: every user, service and program should have the narrowest access that lets its job work and nothing more. When you can answer "why does this account exist, and why can it do that?" for everything on the server, you have a hardened system. When you cannot, you have a list of questions to go and ask.

### In practice

Start an audit of `web01` with the accounts and permissions that attackers look for first. These commands only read information, so they are safe to run:

```bash
awk -F: '$3 == 0 {print $1}' /etc/passwd
getent passwd | awk -F: '$7 !~ /(nologin|false)$/ {print $1, $7}'
find / -xdev -type f -perm -4000 2>/dev/null
find / -xdev -type f -perm -0002 2>/dev/null
ls -l /etc/shadow /srv/shop/config.env
```

The first command prints the name of every account whose UID field is 0. It should print only `root`: a second line means someone created another account with full power. The second command lists accounts that have a real login shell. You expect your administrators and root there, and any service account in the list needs an explanation. The third finds regular files with the setuid bit (`-perm -4000`) and the fourth finds files writable by others (`-perm -0002`). The option `-xdev` keeps `find` on one filesystem and `2>/dev/null` hides permission errors so the results are readable. Compare the setuid list with a freshly installed server of the same version. Expect `passwd`, `sudo`, `mount` and similar. Investigate anything that is not on the clean list before changing it. Finally, `ls -l` should show `/etc/shadow` as `-rw-r-----` owned by root with group shadow on Debian and Ubuntu, or mode 000 on Red Hat family systems, and the config file as 640 or tighter.

### Common mistakes

- Running a web application as root because it was quicker than creating a service account. A flaw in the application then hands the attacker the machine.
- Using `chmod 777` to fix a permissions error instead of finding the right owner or group.
- Removing a setuid bit without checking, which can break `sudo` or `passwd` and lock you out of administration tasks.
- Assuming a file is private because nobody knows its path. Permissions decide access; secrecy of the name does not.

### Key ideas

- The kernel decides access by numeric user and group IDs, and root (UID 0) bypasses most checks, so the fewer processes run as root, the better.
- Services should run under their own non-login service accounts so a compromise stays contained.
- Permissions are read, write and execute for owner, group and others, set with `chmod` and `chown`, and a safe config file is usually 640.
- The umask decides defaults for new files; `027` keeps new files away from other users.
- Setuid files and world-writable files are the first things to review on any server.
- Least privilege is the rule behind every other control in this module.

### Key terms

- **UID 0**: the user ID of root, which bypasses normal permission checks.
- **setuid**: a bit that makes a program run as its file owner instead of the user who started it.
- **umask**: the mask that removes rights from the default permissions of new files and directories.
- **Service account**: a non-login account that a service runs as.
- **World-writable**: a file or directory that every user on the system may modify.

## Lesson 2: Locking down sudo and user accounts

Imagine three administrators who all share the root password for `web01`. Last night someone deleted a log directory, and now you must find out who did it. The system cannot tell you, because everyone logged in as the same person. This lesson explains how `sudo` replaces that arrangement with named people who borrow privilege for one command at a time, how to write sudo rules safely, and how to deal with the accounts that should no longer exist. It builds on lesson 1: `sudo` is how people use root's power without running as root all day.

### Why named, temporary privilege beats a shared root login

Two problems come with sharing root. First, there is no accountability: the logs show "root did it" whoever was typing. Second, privilege is permanent for the whole session. An administrator who logs in as root to read a log file can also erase the log file, and a mistyped command runs with full power.

`sudo` changes both. A person logs in as themselves, for example `alice`, and prefixes a command with `sudo` when it needs more power. The system checks a rules file to see whether Alice may run that command as the requested user (by default root), usually asks for her own password, runs the command, and writes a line to the authentication log naming her and the exact command. Each privileged action is therefore tied to a person, and the privilege lasts only as long as that command.

On Debian and Ubuntu, membership of the group called `sudo` grants general administrative rights through a default rule. On the Red Hat family the group is called `wheel`. So adding a new administrator is `usermod -aG sudo alice` on Ubuntu or `usermod -aG wheel alice` on Rocky Linux, and removing them is `gpasswd -d alice sudo`. The `-a` in the first command matters: without it, `-G` replaces all of the user's groups instead of adding one.

### Writing sudo rules safely

The rules live in `/etc/sudoers` and in files under `/etc/sudoers.d/`. A rule has the form *who*, *on which hosts*, *as which user*, *which commands*. This one lets members of the group `webadmins` restart nginx and do nothing else:

```text
%webadmins ALL=(root) /usr/bin/systemctl restart nginx
```

Read it from left to right. The percent sign means "a group". `ALL` is the host the rule applies to, which only matters if you share one sudoers file between machines. `(root)` is the user they may become. The last part is the exact command, given as a full path so nobody can put a different program of the same name earlier in their search path. Compare that with `%webadmins ALL=(ALL) NOPASSWD: ALL`, which lets the group do everything as anyone without even typing a password. That line is easy to write and common in tutorials, and it turns a compromise of any one of those accounts into a full compromise of the server.

Prefer the narrow rule wherever the job is narrow. Be careful with commands that let the user run other commands, such as editors, shells and pagers, because a user who may run `sudo vim` can start a shell from inside vim and has root. Where an editor is needed, `sudoedit` lets the user edit a file as root while the editor itself runs as them.

The most important safety rule is to edit sudoers only with `visudo`. It opens the file in an editor, checks the syntax when you save, and refuses to install a file that does not parse. A syntax error in a plain-edited sudoers file makes `sudo` stop working for everyone, and if root login is disabled, as it should be, nobody can fix it. For local additions, create a file with `sudo visudo -f /etc/sudoers.d/webadmins` instead of changing the main file, which keeps your rules separate from the ones the distribution ships and survives package upgrades.

### Dealing with accounts that should not be there

Every account is a way in, so every account that is not needed is risk without benefit. Think about who might have one: staff who have left, contractors from a finished project, a test account created during setup, the default account some appliance images ship with. Also be wary of shared and generic accounts such as `admin` or `support` that several people use, because they bring back the accountability problem you just removed.

Linux gives you several ways to close an account, and which you choose depends on whether you might need it again. `sudo usermod -L olduser` locks the password so password login fails, but note that SSH keys can still work, because key login does not use the password. `sudo usermod -s /usr/sbin/nologin olduser` removes the login shell, so interactive sessions end immediately. `sudo chage -E 0 olduser` sets the account's expiry date to the past, which blocks logins through the normal PAM account checks. For a leaver, do all of these, and also remove their keys from any `authorized_keys` file, as lesson 3 explains. Deleting the account with `userdel` is the last step, taken once you have decided what to do with the files it owns, since files whose owner is deleted keep a dangling number that a future account could be assigned.

Do not delete or rename root. Instead, forbid logging in as root directly over the network (lesson 3 shows how) and make administrators log in as themselves.

Passwords themselves can be managed with `chage`, which sets ageing rules such as a maximum age and a warning period; `chage -l alice` prints her current settings. Modern guidance, including NIST's, leans towards long passphrases and checking against lists of breached passwords rather than forcing frequent changes, and towards a second factor or SSH keys where possible. Finally, look at who actually uses the accounts. `last` shows recent logins from `/var/log/wtmp`, and `lastlog` shows when each account last signed in. An account nobody has used for a year is a candidate for locking, and a login at 03:00 from an address you do not recognise is a candidate for an incident.

### In practice

A routine account review on `web01` might run these read-only commands first:

```bash
getent group sudo wheel
sudo -l -U alice
sudo grep -R "NOPASSWD" /etc/sudoers /etc/sudoers.d/
sudo chage -l alice
lastlog | grep -v "Never logged in"
```

The first prints the members of the admin groups, and only one of the two groups exists on any given system, so `getent` prints just that one. The second shows exactly what Alice may run through sudo. The third finds every `NOPASSWD` rule, each of which needs a documented reason. Then make changes carefully:

```bash
sudo visudo -f /etc/sudoers.d/webadmins
sudo gpasswd -d bob sudo
sudo usermod -L -s /usr/sbin/nologin olduser
```

Test before you close anything: open a second terminal, log in as the named administrator and run `sudo -v` to confirm it works. Only then end your original session.

### Common mistakes

- Editing `/etc/sudoers` with an ordinary text editor and breaking its syntax, which disables sudo for everyone.
- Granting `ALL=(ALL) NOPASSWD: ALL` to a whole group for convenience.
- Giving sudo rights to a program that can start a shell, such as an editor, and believing the rule is limited.
- Locking a password and forgetting that the person's SSH key still works.
- Leaving accounts of former staff enabled because nobody owns the leaver process.
- Closing every root session before testing that sudo works for a named administrator.

### Key ideas

- A shared root login gives no accountability; sudo ties each privileged command to a named person and logs it.
- Membership of `sudo` (Debian, Ubuntu) or `wheel` (Red Hat family) grants general administrative rights.
- Edit rules only with `visudo`, keep local rules in `/etc/sudoers.d/`, and prefer narrow rules with full command paths over `ALL`.
- Avoid `NOPASSWD` except for tightly scoped automation, and beware commands that can start shells.
- Close accounts by locking the password, removing the shell, expiring the account and removing keys, then delete once their files are handled.
- Review `last` and `lastlog` to find stale or suspicious accounts.

### Key terms

- **sudo**: runs a command with another user's privilege, normally root, and logs who ran it.
- **sudoers**: the file and drop-in directory of rules that say who may run which commands as whom.
- **visudo**: the editor that checks sudoers syntax before saving.
- **wheel / sudo group**: the group whose members get administrative rights on Red Hat family and Debian family systems.
- **Account lock**: disabling a login method without deleting the account.

## Lesson 3: Securing SSH

Secure Shell, or SSH, is how administrators log in to Linux servers remotely, and that makes it the front door of `web01`. Any server with SSH reachable from the internet is tried by automated scripts within minutes, guessing common usernames and passwords all day. This lesson explains how SSH proves who you are, which settings turn it from guessable into robust, how to check what the server actually does, and how to change it without locking yourself out. It assumes you understand users and sudo from the last two lessons.

### How key-based login works

By default SSH accepts a username and password, which means anything an attacker can guess or steal works. **Key-based authentication** replaces the password with a pair of mathematically linked keys. The **private key** stays on the administrator's laptop and is never shared. The **public key** is a copy that can safely be given to anyone, and you place it on the server in the file `~/.ssh/authorized_keys` of the account you want to log in as.

When you connect, the server checks that your public key is listed, then challenges your client to prove it holds the matching private key. The client signs data from the session with the private key and the server verifies the signature using the public key. The private key never crosses the network, so there is nothing for an attacker to capture and no password to guess. A guess at a 256-bit key is not realistic the way a guess at "Summer2026!" is.

Create a key pair with `ssh-keygen -t ed25519`, a modern algorithm with short keys, and set a **passphrase** when asked. The passphrase encrypts the private key file, so a stolen laptop does not automatically give the thief access to your servers. Then install the public key with `ssh-copy-id alice@web01.example.com`, which appends it to `authorized_keys` on the server for you.

### The settings that matter

The server's behaviour is set in `/etc/ssh/sshd_config` and, on current Debian and Ubuntu, in `.conf` files under `/etc/ssh/sshd_config.d/`. The ones that harden a server are these:

| Setting | Recommended value | What it does |
| --- | --- | --- |
| `PasswordAuthentication` | `no` | Refuses passwords, so only keys work |
| `PermitRootLogin` | `no` | Stops anyone logging in directly as root |
| `PubkeyAuthentication` | `yes` | Allows key-based login |
| `AllowUsers` or `AllowGroups` | named users or groups | Only these may log in at all |
| `MaxAuthTries` | `3` | Disconnects after three failed attempts per connection |
| `X11Forwarding` | `no` | Disables remote graphical forwarding that a server does not need |

Taken together these mean that to get in you must be a named account, you must hold the private key, and you cannot go straight to root. `PermitRootLogin` is worth a note: the OpenSSH default is `prohibit-password`, which already blocks root passwords but still allows root keys. Setting `no` means administrators log in as themselves and use sudo, which is what gives you the audit trail from lesson 2.

Be honest about what does not help. Moving SSH to a different port such as 2222 reduces the noise in your logs because simple scripts only try port 22, but it does nothing against an attacker who scans all ports. It is not a security control. The controls that work are keys, limiting who may log in, firewall rules that restrict where connections may come from (lesson 4), and for servers exposed to the internet a tool such as **fail2ban**, which reads the logs and temporarily blocks addresses that fail repeatedly.

### Checking what the server really does

SSH configuration has a trap: it is built from several places and the first value found for a setting wins. On recent Ubuntu releases the main file begins by including the `sshd_config.d` directory, so a file there such as `50-cloud-init.conf` that says `PasswordAuthentication yes` overrides a `no` you wrote later in the main file. A `Match` block can also change settings for particular users or addresses. If you read only the file you edited, you can believe the server is hardened when it is not.

So ask the server itself. `sudo sshd -T` prints the effective configuration after all includes and matches are processed, and you filter it with `grep`. And before reloading, run `sudo sshd -t`, which tests the configuration for syntax errors without starting anything; a typo found now costs you nothing, while the same typo found after a restart can cost you the connection.

### Changing SSH without locking yourself out

This is the part that catches everyone once. You edit the configuration, reload the service, and the setting you changed stops the login you were relying on. Because you are connected through SSH, you have just cut off your own access to a remote machine, and fixing it may need a visit to a console.

The safe routine has four steps. Keep your current session open and do not close it until the end. Make the change. Run `sudo sshd -t`. Reload with `sudo systemctl reload ssh`, which applies the configuration without dropping existing sessions. Then, from a second terminal window, open a new login and confirm it works. Only after the new login succeeds do you close the original. The service is named `ssh` on Debian and Ubuntu and `sshd` on the Red Hat family, so the reload command differs. When you disable password authentication, the order matters too: install and test your key first, then switch passwords off.

Finally, SSH hardening is not a one-off. People leave, and their public keys remain in `authorized_keys` files until someone removes them. Review those files whenever an administrator leaves and on a regular schedule, because a forgotten key is a permanent password nobody knows about.

### In practice

Set up key login for Alice, verify it, then harden `web01`:

```bash
ssh-keygen -t ed25519
ssh-copy-id alice@web01.example.com
ssh alice@web01.example.com
```

Once the last command logs you in without asking for the account password (it may ask for your key passphrase), edit the configuration on the server and check it:

```bash
sudo nano /etc/ssh/sshd_config.d/10-hardening.conf
sudo sshd -t
sudo sshd -T | grep -Ei 'passwordauthentication|permitrootlogin|maxauthtries'
sudo systemctl reload ssh
```

A file named `10-hardening.conf` is read before `50-cloud-init.conf`, so your values win. The `sshd -T` output should show `passwordauthentication no`, `permitrootlogin no` and `maxauthtries 3`. Watch for failures with `sudo journalctl -u ssh`, or `/var/log/auth.log` on Debian and Ubuntu. A steady stream of "Failed password for invalid user" lines is normal on an internet-facing host, and with passwords disabled none of them can succeed.

### Common mistakes

- Disabling password login before a working key is in place, which locks everyone out.
- Closing the only open session right after a reload, before testing a new login.
- Believing a non-standard port replaces proper controls.
- Reading only the main config file and missing an override in `sshd_config.d` or a `Match` block.
- Leaving old public keys in `authorized_keys` after staff leave.

### Key ideas

- Key-based login proves identity with a private key that never leaves your machine, and a passphrase protects that key.
- Harden with `PasswordAuthentication no`, `PermitRootLogin no`, `AllowUsers` or `AllowGroups`, and a low `MaxAuthTries`.
- A different port only reduces noise; keys, restricted users, firewall rules and fail2ban are the real controls.
- Use `sshd -T` to see the effective configuration and `sshd -t` to test syntax before reloading.
- Always keep one session open and test a second login before closing the first.
- Remove keys when people leave.

### Key terms

- **Public/private key pair**: the two halves of key-based login; the private half is never shared.
- **authorized_keys**: the file listing public keys allowed to log in as that user.
- **sshd_config**: the SSH server's configuration file.
- **Passphrase**: a secret that encrypts the private key file on disk.
- **fail2ban**: a tool that bans addresses after repeated failed logins.

## Lesson 4: Host firewalls with ufw and nftables basics

Suppose a developer installs a database on `web01` for testing and forgets to stop it. It starts listening on port 5432 and now anyone who can reach the server can try to connect. A **host firewall** is the safety net for exactly this: a set of rules on the server itself that decide which network connections are allowed in and out, no matter what software someone starts later. In this lesson you will learn the default-deny idea, how to find out what is listening, how to build a policy with `ufw`, and how that relates to `nftables`, the kernel feature underneath.

### Start from what the server must offer

The safest firewall policy is **default deny**: block all incoming traffic, then open specific doors for the services you have decided to offer. This is the opposite of leaving everything open and trying to block known-bad things, because the list of bad things is never complete. For `web01` the list is short. Administrators need SSH on TCP port 22, and the public needs HTTPS on TCP port 443. Everything else, including that forgotten database, is blocked by the default.

Before writing any rule, find out what the server is already doing. `sudo ss -tulpn` lists every socket that is **listening**, meaning a program is waiting for connections on a port. The flags select TCP (`t`) and UDP (`u`) sockets, only listening ones (`l`), the program that owns each (`p`) and numeric ports instead of names (`n`). Each line should have a reason to exist. A line you cannot explain is a decision to make, and the best answer is to stop and disable the service, for example with `sudo systemctl disable --now servicename`, rather than only hiding it behind a firewall. A service that is not running cannot be attacked, and the firewall then serves as a second layer instead of the only one.

### Building a policy with ufw

On Ubuntu the friendly tool is **ufw**, the Uncomplicated Firewall. It does not filter packets itself; it takes simple commands and writes the real rules for the kernel. The Red Hat family has an equivalent called **firewalld**, driven by `firewall-cmd`, and the ideas are the same.

You set the defaults first: `sudo ufw default deny incoming` and `sudo ufw default allow outgoing`. Then you add the doors: `sudo ufw allow 22/tcp` and `sudo ufw allow 443/tcp`. Finally `sudo ufw enable` turns it on, and ufw warns that enabling it may disrupt existing SSH connections. Order matters here, and this is the classic way to lock yourself out of a remote server. The default-deny policy blocks SSH just like everything else, so the SSH allow rule must exist before you enable the firewall. Also note that the rules are loaded in a state where established connections continue, but a new login will be refused if you forgot port 22.

Where you can, narrow a rule further. If administrators work from a known office network, `sudo ufw allow from 203.0.113.0/24 to any port 22 proto tcp` lets only that network reach SSH. (The address block `203.0.113.0/24` is reserved for documentation, so replace it with your real one.) This means someone on the internet cannot even start an SSH handshake, which shrinks the exposure from lesson 3 considerably. There is also `sudo ufw limit 22/tcp`, which allows SSH but refuses an address that makes too many connection attempts in a short time.

### What is underneath: nftables

All of these tools end up in the same place: the packet-filtering framework inside the Linux kernel. Modern systems use **nftables**, which replaced the older iptables. You rarely need to write nftables rules by hand if ufw or firewalld meets your needs, but you should be able to read them, because that is the truth about what the server is doing. `sudo nft list ruleset` prints everything.

A minimal hand-written policy for `web01` looks like this:

```text
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    iif "lo" accept
    tcp dport { 22, 443 } accept
  }
}
```

Here `table inet filter` covers both IPv4 and IPv6. The chain named `input` is attached to the point where packets arrive for this machine, and `policy drop` is default deny. The rules are checked in order. The first accepts packets that belong to a conversation the server already allowed, which is what lets replies to outgoing requests come back. The second accepts traffic on the loopback interface, which programs on the same machine use to talk to each other. The third opens ports 22 and 443. A packet that matches no rule falls to the policy and is dropped.

Because several tools write to the same kernel rules, choose one and stick to it. If one person uses ufw and another adds raw nftables rules, nobody can say which policy is in force, and one tool may overwrite the other's work.

### Checking from the outside

A firewall rule you have not tested is a belief, not a fact. From another machine that you own, run `nmap -p 22,80,443,5432 web01.example.com`. Ports 22 and 443 should report `open`, and 80 and 5432 should report `filtered`, which means packets are being dropped. Only scan your own systems, or ones you are authorised in writing to test. Keep the log of blocked traffic at a sensible level, because ufw can log denied packets and a sudden wave of them from one address is useful to see, but full logging of everything can flood the disk.

Outbound filtering is a further step. Default-allow outgoing is normal for a first policy, but a server that should only talk to its database and an update mirror can be restricted to exactly that, which makes it much harder for malware on the server to call home. Remember IPv6 too: ufw handles it when `IPV6=yes` is set in `/etc/default/ufw`, and a rule set that covers only IPv4 leaves the other protocol open.

### In practice

Build the policy for `web01` over SSH in the safe order:

```bash
sudo ss -tulpn
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

The status output lists `Status: active`, the default policies and each allowed port for IPv4 and IPv6. If you want to see the actual kernel rules, run `sudo nft list ruleset` and look for the ufw chains. Afterwards, test from a second machine as above, and keep your current SSH session open until the test passes.

### Common mistakes

- Enabling a default-deny policy over SSH without allowing SSH first.
- Mixing ufw, firewalld and raw nftables rules on one host, so nobody knows which applies.
- Opening a port "temporarily" and never removing it.
- Hiding a service behind the firewall instead of stopping a service that is not needed.
- Forgetting IPv6, which has its own rules.

### Key ideas

- Default deny inbound, then allow only what the server must offer.
- `ss -tulpn` shows what is listening; stop and disable what has no reason to run.
- ufw (Ubuntu) and firewalld (Red Hat family) are front ends over the kernel's nftables packet filter.
- Allow SSH before enabling the firewall remotely, and narrow SSH to the admin network where you can.
- Rules are read in order, and a packet that matches none meets the chain's default policy.
- Test from outside with `nmap` against your own servers, and check IPv6 as well.

### Key terms

- **Default deny**: block everything that is not explicitly allowed.
- **ufw / firewalld**: front ends for managing host firewall rules on Ubuntu and on the Red Hat family.
- **nftables**: the Linux kernel's current packet-filtering framework.
- **Listening port**: a port where a service is waiting for connections.
- **Loopback**: the internal interface a machine uses to talk to itself.

## Lesson 5: Auditing a server against a CIS Benchmark

You have hardened `web01`. Is it actually hardened? Your own memory of what you changed is not evidence, and a checklist in your head misses things. This lesson explains how to check a server against a published, independent standard, how the tools that do it work, and how to decide what to do with each failure. The goal is a repeatable process: scan, decide, fix, scan again and keep the result.

### What a benchmark is

The **CIS Benchmarks** are hardening guides published by the Center for Internet Security, written by volunteers from industry, government and universities. There is a separate benchmark for each operating system and release, such as Ubuntu 22.04 LTS or Red Hat Enterprise Linux 9. Each is a long list of numbered recommendations, and every recommendation has the same parts: a description of the setting, the reason it matters (the rationale), a command to audit whether you comply, and the steps to fix it if you do not.

Recommendations are marked with a profile level. **Level 1** items are meant to be practical on most servers with little impact on how they work, for example disabling an unneeded filesystem type. **Level 2** items give stronger protection for high-security environments but may reduce functionality or need more effort. Many benchmarks also separate the Server profile from the Workstation profile, because a web server and a laptop need different things. Choose the benchmark that matches your exact distribution and version, because a setting that exists on one release may not exist, or may have moved, on another.

A benchmark is a baseline, not a guarantee. It does not know what your server is for. Passing it means you have removed a lot of common weaknesses; it does not mean the application running on top is secure.

### Tools that run the checks

You could follow a benchmark by hand, but it has hundreds of items, and doing it by hand is slow and error-prone. Scanners read the system and compare it with the rules.

**Lynis** is an open-source auditing tool that runs on the host. `sudo lynis audit system` examines the system in categories such as boot, accounts, SSH, firewall and logging, then prints warnings, suggestions and an overall hardening index. It is quick to try and good at spotting gaps, but its checks are its own and are not the CIS items one-for-one.

**OpenSCAP** works from a standard. The command `oscap` evaluates a system against **SCAP** content, a machine-readable format for security checks. The SCAP Security Guide project supplies content for many distributions, including profiles based on the CIS Benchmarks. You choose a profile, run `oscap xccdf eval`, and get both a results file and an HTML report showing each rule as pass or fail. The profile and data stream names differ between distributions and versions, so list what your installed content offers with `oscap info` on the data stream file before you pick one. CIS also sells a scanner, CIS-CAT, that checks a system against its benchmarks directly.

### Deciding what to do with a result

A failed check is a question, not an order. For each one, choose from three answers. **Remediate**: apply the fix. **Accept as an exception**: the check fails because the setting would break something the business needs, so you record who approved the risk, why, and when to review it. **Not applicable**: the check refers to a feature the server does not have. What you must not do is ignore a failure silently, or tick every box blindly to raise the score.

Apply fixes in small steps and test after each one. Some recommendations are known to break software. Mounting `/tmp` with the `noexec` option, for example, stops programs being run from there, which is a good protection against malware but also breaks some installers and applications. Make one change, restart the service, check that the site still works, and move on. For a production server, try the change on a copy first.

Then make it a cycle. Scan again after the fixes, after patches, and on a schedule, because servers drift: someone installs a package, changes a permission, and a month later the server no longer matches what you checked. Keep each report with its date. An auditor, or you in six months, will want proof of what was checked and what changed.

### Putting the findings in a table

A simple record keeps the work honest. For `web01` after a first pass it might look like the table at the end of the next section: each row names a check, the result, and what you did or who owns it. Notice that every failure has an action and, where the fix needs another team, an owner. A result with no action is not a record; it is a to-do nobody has taken. The same record is what you hand to a manager or auditor who asks whether the server meets the standard, and it lets the next administrator see why an exception exists instead of undoing it by accident.

### In practice

Scan `web01` and capture the evidence:

```bash
sudo lynis audit system
sudo grep -E "warning|suggestion" /var/log/lynis-report.dat | head
oscap info /usr/share/xml/scap/ssg/content/ssg-ubuntu2204-ds.xml
```

Lynis writes its machine-readable report to `/var/log/lynis-report.dat`, and the `grep` pulls out the lines worth reading first. The `oscap info` command lists the profiles in the data stream, and the file path depends on the distribution package and release. Once you have chosen a profile, such as the Level 1 server profile for your release, evaluate with it:

```bash
sudo oscap xccdf eval --profile xccdf_org.ssgproject.content_profile_cis_level1_server \
  --results results.xml --report report.html \
  /usr/share/xml/scap/ssg/content/ssg-ubuntu2204-ds.xml
```

Open `report.html` to see each rule with its result. Then record what you decided:

```text
Check                    Result   Action
Root SSH login           Pass     None
Password SSH login       Fail     Disabled, tested key login
Open ports               Pass     22, 443 only
Unattended upgrades      Fail     Enabled, owner: web team
```

### Common mistakes

- Using a benchmark written for the wrong operating system or version.
- Chasing a score and applying every item without testing, then breaking the application.
- Treating a failed check as automatically wrong, with no option of a documented exception.
- Keeping no evidence of what was checked or changed.

### Key ideas

- A CIS Benchmark is an independent, numbered checklist with rationale, audit and remediation for each item, in Level 1 and Level 2 profiles.
- Match the benchmark to the exact distribution and version.
- Lynis audits a host and suggests improvements; OpenSCAP evaluates it against SCAP profiles and produces a report.
- Each failure is remediated, accepted as a documented exception, or marked not applicable.
- Fix in small steps, test the service after each, and scan again after every change.
- Keep the reports as evidence.

### Key terms

- **CIS Benchmark**: a published hardening checklist with audit and remediation steps.
- **Lynis / OpenSCAP**: tools that audit a host's configuration.
- **SCAP**: a standard, machine-readable format for security checks.
- **Exception**: an approved, documented deviation from a recommendation.
- **Remediation**: the change that fixes a failed check.
