# Module 32: SSH Keys and Hardening

A server with SSH open to the internet is attacked within minutes of being switched on, almost always by automated scripts guessing passwords. This module teaches the fix: key-based authentication, then a hardened `sshd_config` that turns passwords and direct root login off, and finally tools that slow down whoever keeps knocking. You will learn the order of the steps too, because doing them in the wrong order locks you out of your own server.

## Lesson 1: Public key authentication

Every Linux server you manage will be reached over SSH, and the first thing an attacker meets is the login prompt. A password at that prompt is a secret that can be guessed, reused from another site or typed into a fake page. Public key authentication replaces it with a proof that does not involve sending a secret at all. By the end of this lesson you will be able to explain how key login works, say where each half of a key lives, and choose a sensible key type.

### Why passwords are the weak point

Imagine a server called `web01` at `192.168.10.20` with an account named `admin`. If SSH accepts passwords, anyone on the internet can open a connection and try `admin` with `Password1`, then `Summer2026`, then thousands more. Bots do this around the clock. A password is a short string a human can remember, and a short string can be guessed. Even a good password is exposed every time it is typed on a machine that might be watched, and people tend to reuse it elsewhere, so a leak from an unrelated website becomes a way into your server.

What we want instead is a login where the secret is too long to guess and never leaves your computer. Public key cryptography gives us exactly that.

### The key pair

A **key pair** is two files that are mathematically linked. The **private key** is the secret half. It stays on your own computer and you never copy it anywhere. The **public key** is the other half, and it is safe to hand to anyone, because on its own it cannot be used to log in. You install the public key on every server you want to enter. Think of the public key as a lock you can fit to any door, and the private key as the only key that opens those locks.

Two things follow from that design. A copy of the public key on a server tells the server who may come in, but gives an attacker nothing to steal. And if you lose access to a laptop, you remove one line from the server and the laptop's key is dead everywhere that line was removed.

### What happens during a login

When you run `ssh admin@192.168.10.20`, your client and the server first agree on an encrypted channel, so nothing after that point can be read by someone on the network. Then your client says which public key it would like to use. The server looks in the `admin` user's `~/.ssh/authorized_keys` file for that key. If the key is listed, the server needs proof that you really hold the matching private key. Your client creates a **signature**, a value that only the private key can produce, over data tied to this particular session, and sends the signature to the server. The server checks it using the public key. If it matches, you are in.

Notice what crossed the network: a public key and a signature. The private key never left your machine, and the signature is useless to anyone who records it, because it was made over data that belongs to one session only. That is why recording or intercepting the traffic does not help an attacker.

The server's list lives in the file `~/.ssh/authorized_keys` inside the home directory of the account being logged in to. Each line holds one public key, so `/home/admin/.ssh/authorized_keys` decides who may log in as `admin`. The server setting that allows this method is `PubkeyAuthentication`, and it is `yes` unless someone has turned it off.

### The passphrase and the key types

A private key is a file, and files can be copied. If a laptop is stolen or malware reads your home directory, the thief gets the key. To limit that damage you protect the private key with a **passphrase**. The passphrase encrypts the file, so a copied key is useless without it. Choose one that is long and different from your other passwords. A lost passphrase cannot be recovered, so if you forget it you create a new key pair and install the new public key again.

When you create a key you pick a type. **Ed25519** is the usual choice today: its keys are short, fast to use and have no size to choose. **RSA** is older and works almost everywhere, including very old servers; if you must use it, ask for at least 3072 bits (`ssh-keygen -t rsa -b 3072`, and 3072 is the default size). **ECDSA** is also supported. **DSA** is obsolete and current OpenSSH no longer supports it, so if a tutorial tells you to make one, ignore it.

### One key per person

A key identifies whoever holds the private key. If three admins share one key, the server logs show only that the key was used, and removing one admin's access means replacing the key for everybody. Give each person, and each automated machine, their own key pair. Then the line in `authorized_keys` names exactly one holder, and removing that line removes exactly that access.

A key pair on its own does not make the server safe. As long as password login is still switched on, an attacker can ignore your keys and guess passwords. Lesson 4 shows how to turn passwords off once keys work.

### In practice

- Look at what a client already has. Keys normally live in `~/.ssh/`:

```bash
ls -l ~/.ssh/
```

- A typical key pair is `id_ed25519` (private, mode `600`, meaning only you can read it) and `id_ed25519.pub` (public). Print the public half, which is safe to show:

```bash
cat ~/.ssh/id_ed25519.pub
```

The output is one line: the key type (`ssh-ed25519`), a long block of characters, and a comment such as `priya@laptop`.

- On the server, see which keys may log in as the current user:

```bash
cat ~/.ssh/authorized_keys
```

One line per key means one person or machine per line. A line you cannot name is worth investigating.

### Common mistakes

- Copying the private key to a server. Only the `.pub` file is ever copied.
- Leaving the private key without a passphrase on a laptop that can be lost.
- Sharing one key between several admins, so nobody can tell who logged in or remove one person cleanly.
- Believing a key makes the server safe on its own. Password login must also be turned off, which comes later in this module.

### Key ideas

- A key pair is a private key kept secret and a public key installed on servers.
- Login proves possession of the private key with a signature, and the private key is never sent.
- The server lists allowed public keys in `~/.ssh/authorized_keys` for each account.
- A passphrase protects a private key that is copied or stolen.
- Ed25519 is the usual key type; RSA needs at least 3072 bits; DSA is obsolete.
- Each person and each machine gets its own key.

### Key terms

- **Private key**: the secret half of a key pair, kept only by its owner.
- **Public key**: the shareable half, installed on servers.
- **authorized_keys**: the per-user file listing public keys allowed to log in.
- **Passphrase**: a password that encrypts the private key file.
- **Ed25519**: a modern, compact key type recommended for new keys.

## Lesson 2: Generating and deploying keys

Creating a key takes one command. Deploying it safely is where care is needed, because a mistake at this stage either leaves your key ignored or, worse, locks you out later. In this lesson you will create a key, install it on a server, check that it works, and fix it when the server refuses it.

### Creating the key pair

The tool is `ssh-keygen`, which creates and inspects keys. To make a modern key with a label, run this on your own computer, not on the server:

```bash
ssh-keygen -t ed25519 -C "priya@laptop"
```

`-t ed25519` chooses the key type. Always give it: without `-t`, the current OpenSSH manual says `ssh-keygen` makes an ECDSA key, and older releases made an RSA key, so the default depends on the version. `-C` sets a comment, a free-text label stored at the end of the public key line. The comment has no effect on security; it exists so that, months later, you can look at a line in `authorized_keys` and recognise whose key it is. Without `-C`, ssh-keygen uses `user@host` of the machine you are on.

The command then asks where to save the key. The default, `~/.ssh/id_ed25519`, is right unless you already have a key there that you want to keep, in which case type another path. It then asks for a passphrase twice. Enter one. When it finishes you have `id_ed25519` (private) and `id_ed25519.pub` (public). To check a key later, or to match a line on the server to a file on your laptop, print its **fingerprint**, a short hash that identifies the key:

```bash
ssh-keygen -lf ~/.ssh/id_ed25519.pub
```

The output shows the key size, a `SHA256:` fingerprint, the comment and the key type. The same command run on the server against a line from `authorized_keys` produces the same fingerprint if it is the same key.

### Installing the public key on the server

The server must hold your public key before it can recognise you. The easiest method is `ssh-copy-id`:

```bash
ssh-copy-id admin@192.168.10.20
```

This connects once using the password, which is why you must do this step while password login is still on. It then adds your public key to `~/.ssh/authorized_keys` of the `admin` account on the server, creating the directory and file with correct permissions if they do not exist. If you have several keys, `-i ~/.ssh/id_ed25519.pub` tells it which one to install.

If `ssh-copy-id` is not available, you can do the same by hand: log in, make the directory, append the whole public key as a single line, and then set the permissions described next. Each key must be exactly one line. A key pasted over two lines is simply not recognised.

### Why permissions matter

`sshd` is deliberately suspicious. By default `StrictModes` is `yes`, which means that before it trusts `authorized_keys` it checks who owns the file and who may write to it. If your home directory, the `~/.ssh` directory or the file itself can be changed by other users, someone else could add their own key and become you, so `sshd` ignores the file. It then silently falls back to other methods, and from your side it looks as if the key does nothing.

The safe settings are simple: your home directory is not writable by group or others, `~/.ssh` is mode `700` (only you can enter it), and `authorized_keys` is mode `600` (only you can read and write it), all owned by you. On the server:

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

Keys belong in the home of the account they let in, for example `/home/alice/.ssh/authorized_keys` for `alice`. If you created the file as root, change its owner with `chown alice:alice` as well, otherwise `sshd` rejects it for being owned by the wrong user. On Red Hat family systems with SELinux enforcing, a file created by hand can also carry the wrong security label, and the key is refused even though the permissions look right; `restorecon -R ~/.ssh` resets the labels.

### Testing before you change anything else

Before you touch the server's configuration, prove that the key works, and do it from a **new** terminal while another session stays open. Forcing the key method shows exactly what happens:

```bash
ssh -v -o PreferredAuthentications=publickey admin@192.168.10.20
```

`-v` prints a running commentary. Look for a line saying that a public key was offered and then accepted. If you see the key offered and then the client moving on to password, the server rejected it. The server's log usually says why: a line such as `Authentication refused: bad ownership or modes for directory` points straight at permissions. Reading `/var/log/auth.log` on Debian and Ubuntu, or `/var/log/secure` on Red Hat family systems, from your still-open session saves a lot of guessing.

Only when this test succeeds is it safe to move on to turning passwords off. Doing it in the other order is the classic way to lock yourself out of a server you cannot reach physically.

### In practice

- Priya sets up access to a new web server. She creates a key on her laptop, installs it, tests it, and only then hardens the server:

```bash
ssh-keygen -t ed25519 -C "priya@laptop"
ssh-copy-id admin@192.168.10.20
ssh -v -o PreferredAuthentications=publickey admin@192.168.10.20
```

- If the last command falls back to a password prompt, she logs in with the password and fixes the permissions on the server:

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
ls -ld ~ ~/.ssh ~/.ssh/authorized_keys
```

The `ls -ld` output shows modes and owners together, so she can see at once whether the home directory is writable by others or the file belongs to the wrong user.

### Common mistakes

- Disabling password login before confirming that key login works.
- Wrong permissions on `~/.ssh` or `authorized_keys`, so the key is skipped.
- Pasting a public key that was split across two lines. Each key must be one line.
- Creating `authorized_keys` as root in another user's home and leaving the wrong owner, so `sshd` rejects it.

### Key ideas

- `ssh-keygen -t ed25519 -C "label"` creates a key pair; the comment only labels it.
- `ssh-copy-id user@host` installs the public key using your password once.
- With `StrictModes`, `sshd` ignores keys when the home directory, `~/.ssh` or `authorized_keys` is writable by others or owned by the wrong user.
- Use `700` on `~/.ssh` and `600` on `authorized_keys`.
- Test with `ssh -v` in a new terminal, with the old session still open, before any other change.

### Key terms

- **ssh-keygen**: the command that creates and inspects keys.
- **ssh-copy-id**: a helper that installs a public key on a server.
- **StrictModes**: the setting that makes `sshd` reject keys when file permissions are unsafe.
- **Fingerprint**: a short hash that identifies a key.
- **Key comment**: the free-text label at the end of a public key line.

## Lesson 3: ssh-agent and config files

Key login is safer than passwords, but a key with a passphrase asks for that passphrase on every connection, and a long `ssh -i ... -p ... user@host` command is easy to get wrong. Two tools remove that friction without weakening anything: the agent, which remembers an unlocked key for a while, and the client config file, which remembers your connection details. You will learn how to use both and the two traps that come with them: forwarding your agent too freely, and offering too many keys.

### The agent: unlock once, use many times

**ssh-agent** is a small background program that holds your decrypted private keys in memory. You type the passphrase one time to put a key into the agent, and from then on every `ssh` command on that session asks the agent to do the signing, so you are not prompted again. The private key file on disk stays encrypted; only the running agent holds the unlocked copy, and it never hands the key itself to anyone, only signatures.

Many desktop sessions start an agent for you. In a plain shell, start one and load a key like this:

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519
ssh-add -l
```

The first line starts the agent and sets two environment variables that tell `ssh` where to find it; wrapping it in `eval` is what applies them to your current shell. `ssh-add` asks for the passphrase and loads the key. `ssh-add -l` lists the keys the agent holds, by fingerprint, so you can confirm it worked, and `ssh-add -D` removes them all, which is what you do before leaving a shared machine.

### The client config file

Your per-user client settings live in `~/.ssh/config`. It is made of `Host` blocks. When you run `ssh web01`, the client finds the block named `web01` and fills in the rest:

```text
Host web01
    HostName 192.168.10.20
    User admin
    Port 22
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    AddKeysToAgent yes
```

`HostName` is the real address, `User` is the account, `Port` the server's port, and `IdentityFile` names the private key for this host. After that, `ssh web01` replaces the long command, and so do `scp` and `rsync`, which read the same file. Keep the file private (`chmod 600 ~/.ssh/config`); SSH refuses a config that other users can write to.

Two of the lines deserve explanation. `AddKeysToAgent yes` loads the key into the agent the first time you use it, so you type the passphrase once without running `ssh-add` yourself. `IdentitiesOnly yes` tells the client to offer only the key named by `IdentityFile`, not every key the agent happens to hold.

That matters because of a server limit called `MaxAuthTries`, which is 6 by default. Each key the client offers counts as an attempt. If your agent holds eight keys and the right one is ninth in line, the server cuts you off with `Too many authentication failures` before the correct key is tried. With `IdentitiesOnly yes` and a per-host `IdentityFile`, the right key goes first.

### Agent forwarding and why to be careful

Sometimes you log in to a server and from there need to reach a second server using your key. **Agent forwarding** (`ssh -A host`, or `ForwardAgent yes` in a Host block) lets the remote machine use your local agent for that. Your private key is still not copied, but while you are connected, anyone with administrator rights on that remote machine can ask your agent to sign things, and so can act as you on every server your key opens.

So forward only to hosts you fully trust, never with `Host *`, and prefer a safer method for reaching a server through a bastion (a hardened jump host). `ProxyJump` does that: `ssh -J admin@bastion.example.com admin@10.0.0.5` connects through the bastion without giving it your agent, and a config line `ProxyJump bastion` does the same every time.

### Keys for automation

Scripts and scheduled jobs, such as a nightly backup that copies files to a server, cannot type a passphrase. Such a key often has none, which makes it more dangerous if stolen, so restrict what it can do. Options can be put at the start of the key's line in `authorized_keys`, before the key type:

```text
from="192.168.10.0/24",restrict ssh-ed25519 AAAAC3Nz... backup@jobhost
```

`from="..."` makes the server accept this key only from the listed addresses, `command="..."` forces one fixed command whatever the client asks for, and `restrict` switches off port forwarding, agent forwarding and terminal allocation in one word. A stolen backup key then works only from the backup host and can do only the backup. Using separate keys for separate purposes, one for work servers and one for a code hosting site, keeps one leak from opening everything.

### In practice

- Start an agent, load a key, and connect with the short name from the config above:

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519
ssh web01
```

- A client is refused with `Too many authentication failures`. List what the agent offers, then add `IdentitiesOnly yes` and `IdentityFile` for that host:

```bash
ssh-add -l
```

- Check which key and settings a connection will really use, without connecting:

```bash
ssh -G web01 | grep -Ei 'identityfile|user|hostname'
```

### Common mistakes

- Turning on `ForwardAgent` for every host with `Host *`.
- Leaving keys loaded in an agent on a shared machine.
- Having many keys in the agent and being refused with "Too many authentication failures".
- A `~/.ssh/config` that other users can write to, which SSH refuses to use.

### Key ideas

- The agent holds unlocked keys in memory so you type the passphrase once.
- `ssh-add` loads keys, `-l` lists them, `-D` clears them.
- `~/.ssh/config` Host blocks shorten commands and set the key per host.
- `IdentitiesOnly yes` stops the client offering every key and hitting `MaxAuthTries`.
- Agent forwarding lets root on the remote host use your keys; prefer `ProxyJump`.
- Automation keys should be restricted with `from=`, `command=` or `restrict`.

### Key terms

- **ssh-agent**: the process that holds unlocked private keys in memory.
- **ssh-add**: the command that loads and lists keys in the agent.
- **IdentityFile**: the client setting that names a private key.
- **Agent forwarding**: letting a remote host use your local agent.
- **Host block**: a section of `~/.ssh/config` that applies to matching hosts.

## Lesson 4: Hardening sshd_config

With keys working, the server can be told to refuse everything else. This is the step that actually closes the door, and it is also the step where mistakes lock administrators out. In this lesson you will learn where the server's settings live, which ones to change, how to read what is really in effect, and the order of steps that keeps you safe.

### Where the settings live and which one wins

The SSH server, `sshd`, reads `/etc/ssh/sshd_config`. Current Debian, Ubuntu and Red Hat releases also pull in extra files from `/etc/ssh/sshd_config.d/` using an `Include` line near the top of the main file. Files there ending in `.conf` are read in alphabetical order.

The rule that catches people out is that, for most settings, the **first value read wins**, not the last. A line in the main file below the `Include` is ignored if a drop-in already set the same keyword. Cloud images often ship a file such as `/etc/ssh/sshd_config.d/50-cloud-init.conf` containing `PasswordAuthentication yes`. If you edit only the main file and that drop-in is read first, your change silently has no effect. The reliable approach is to put your own settings in a drop-in with a low number, such as `10-hardening.conf`, so it is read before the others, and then to check the result rather than assume it.

### The settings that matter

`PasswordAuthentication no` stops password login. `KbdInteractiveAuthentication no` stops keyboard-interactive login, which is a separate method that can also end up asking for a password when `UsePAM yes` is set; older releases call it `ChallengeResponseAuthentication`. You need both off to close password guessing completely.

`PermitRootLogin no` blocks direct login as `root`. Upstream OpenSSH defaults to `prohibit-password`, which allows root only with a key, but distributions differ, so state your choice explicitly. Administrators log in as themselves and use `sudo`, so every privileged action in the logs is tied to a named person, and attackers cannot aim at a username they already know exists on every Linux machine.

`PubkeyAuthentication yes` keeps key login on. `AllowGroups sshusers` (or `AllowUsers`) goes further: only members of that group may log in at all, so a service account that happens to have a password is not reachable over SSH. `MaxAuthTries 3` limits attempts per connection, from a default of 6, and `LoginGraceTime 30` shortens how long an unauthenticated connection may stay open from a default of 120 seconds. `X11Forwarding no` and `AllowTcpForwarding no` remove features a plain server rarely needs, each of which is one fewer thing to abuse.

### The safe procedure

Because a wrong setting can end your access, follow the same order every time. The reason is that `sshd` only reads its configuration when it starts or is reloaded, and a login that is already open is never cut off by a reload. That open session is your way back in if the new settings turn out to be wrong, so it is the one thing you must not close early.

1. Prove key login works from a separate session (lesson 2) and keep that session open.
2. Write the settings into a drop-in file.
3. Run `sudo sshd -t`. It checks syntax and prints nothing when the file is valid. A typo that would stop `sshd` starting is caught here.
4. Reload the service. Reloading re-reads the configuration without dropping existing connections, which is your safety net.
5. Open a second new session and confirm you can still log in. Only then close the first.

If the second login fails, use the session you kept open to read the log, undo the change and reload again. The service is called `ssh` on Debian and Ubuntu and `sshd` on Red Hat family systems, so the command is `sudo systemctl reload ssh` or `sudo systemctl reload sshd`. Using the wrong name gives a "unit not found" error, which is harmless.

### Checking what is really in effect

After the reload, ask `sshd` itself what it will use. `sudo sshd -T` prints the effective configuration after every file has been read and the first-wins rule applied, in lower case:

```bash
sudo sshd -T | grep -Ei 'passwordauthentication|kbdinteractive|permitrootlogin'
```

Reading the output takes a moment, because every keyword is printed with its final value. If this still shows `passwordauthentication yes`, some earlier file set it, and your edit lost. Search the directory with `grep -ri passwordauthentication /etc/ssh/` to find which one.

Finally, test the negative from a second terminal, by forcing a password attempt:

```bash
ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no admin@192.168.10.20
```

The correct result is `Permission denied (publickey)`, meaning the server no longer even offers passwords.

### Why changing the port is not hardening

Moving SSH to another port, such as 2222, makes the logs quieter, because most bots only try port 22. It does not stop a scanner that checks all ports, and it adds a setting you must remember in every client and firewall rule. Treat it as optional tidiness, never as the security control. If you do change it, update the firewall rule first and keep your session open while you test, or you will cut yourself off from the new port. Keys, no passwords and a restricted user list are what protect the server.

### In practice

- A drop-in with the hardening settings. Drop-ins are read in name order, so a low number is read early:

```bash
sudo nano /etc/ssh/sshd_config.d/10-hardening.conf
```

```text
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
```

- Check, then reload (use `sshd` instead of `ssh` on Red Hat family systems):

```bash
sudo sshd -t
sudo systemctl reload ssh
```

- Confirm the effective values and test from a second terminal as shown above.

### Common mistakes

- Disabling passwords before a key is installed and tested, then being locked out.
- Closing the original session before testing a new one.
- Editing the main file when an earlier drop-in overrides the setting.
- Using the wrong service name, `ssh` or `sshd`, in the reload command.
- Treating a changed port as the fix. It hides the noise in the logs but does not stop a targeted attacker.

### Key ideas

- Settings come from `sshd_config` and `sshd_config.d/*.conf`; the first value read wins.
- Turn off `PasswordAuthentication` and `KbdInteractiveAuthentication`, set `PermitRootLogin no`, and limit users with `AllowGroups`.
- Order: test keys, edit, `sshd -t`, reload, test a second session, then close the first.
- `sshd -T` shows what is really in effect.
- A changed port reduces noise but does not secure the server.

### Key terms

- **sshd_config.d**: the directory of drop-in server configuration files.
- **sshd -t**: the syntax check for the server configuration.
- **sshd -T**: the command that prints the effective configuration.
- **PermitRootLogin**: the setting that controls direct login as root.
- **AllowGroups**: the setting that limits SSH login to members of listed groups.

## Lesson 5: Limiting brute force

Even with passwords switched off, bots keep trying. Every attempt is a connection your server must accept, log and then refuse, so a busy internet-facing host fills its logs and spends CPU on strangers. This lesson explains how to see the attempts, how fail2ban turns repeated failures into temporary blocks, and which other layers cut the noise further.

### Seeing what is happening

A **brute-force attack** tries many passwords or usernames in a row. Once password login is disabled it cannot succeed, but it is still worth watching, because it shows you what the internet thinks of your server and because a sudden change can mean something else is wrong. Failed logins are written to the authentication log: `/var/log/auth.log` on Debian and Ubuntu, `/var/log/secure` on Red Hat family systems, or the journal, read with `journalctl -u ssh` (`-u sshd` on Red Hat family systems). Typical lines say `Failed password for invalid user test from 203.0.113.7` or `Connection closed by authenticating user`. Wording varies between versions, so read a few real lines before building any counting command on them.

Reading the log for ten minutes after you first expose a server is instructive: expect dozens of attempts from unrelated addresses, using usernames such as `admin`, `ubuntu` and `oracle`. None of that means you were singled out; the internet is scanned continuously. Two other commands help: `last` lists recent successful logins, and `lastb`, run as root, lists failed ones. Watching successful logins matters more than failures, because an unexpected success is the event that matters.

### How fail2ban works

**fail2ban** is a service that automates the reaction. It reads log files, matches lines that mean a failure, counts the failures per source address, and when an address goes over a limit it asks the firewall to block that address for a while. It is in the Debian and Ubuntu repositories, and on Red Hat family systems it comes from the EPEL repository.

fail2ban works with **jails**, each one a watched service with its own rules. Three values define a jail's behaviour. `maxretry` is how many failures are allowed. `findtime` is the window in which those failures are counted. `bantime` is how long the block lasts. With `maxretry = 5`, `findtime = 10m` and `bantime = 1h`, an address that fails five times within ten minutes is blocked for an hour and then released. Slow guessing, one attempt every few minutes, never reaches the limit, which is why an over-short `findtime` makes the tool weaker.

Configuration goes in `/etc/fail2ban/jail.local`, never in `jail.conf`. The package ships `jail.conf` and may overwrite it on upgrade; `jail.local` is yours and overrides it. Also set `ignoreip` to addresses that must never be banned, such as the office network. A typo during testing can otherwise ban your own address from your own server.

### Looking after fail2ban

After editing, restart the service and ask it what it is doing:

```bash
sudo systemctl enable --now fail2ban
sudo fail2ban-client status sshd
```

The status shows how many failures it has seen and the list of currently banned addresses. Check this output after a few hours on a public server and you will usually see several addresses already banned, which shows the jail is working. To release one you banned by mistake:

```bash
sudo fail2ban-client set sshd unbanip 192.168.10.55
```

Bans are firewall rules, so if fail2ban is stopped or the server reboots, bans may disappear and the attackers return. Whether bans survive depends on the fail2ban configuration and the firewall in use, so do not count on them lasting. That is acceptable, because the real protection is the SSH configuration from lesson 4; fail2ban is a second layer that reduces the noise.

### Other layers

You can also restrict who reaches port 22 at all. The strongest option is a firewall rule that allows SSH only from the admin network or a VPN. If that is not possible, on Ubuntu `ufw limit ssh` allows SSH but temporarily blocks an address that makes six or more connections within 30 seconds. In `sshd_config`, `MaxStartups` caps how many unauthenticated connections are held open at once, so a flood cannot exhaust the server; its default is `10:30:100`.

For servers that matter most, add **multi-factor authentication**, for example a key plus a one-time code from an authenticator app, so a stolen key alone is not enough. Keep the operating system and OpenSSH updated with the normal package updates, because a vulnerability in the SSH server itself is not helped by any of the above.

### In practice

- Install, configure and start fail2ban on Ubuntu:

```bash
sudo apt install fail2ban
```

```ini
[DEFAULT]
ignoreip = 127.0.0.1/8 192.168.10.0/24

[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
```

Save that as `/etc/fail2ban/jail.local`, then:

```bash
sudo systemctl enable --now fail2ban
sudo systemctl restart fail2ban
sudo fail2ban-client status sshd
```

- Count failed logins in the last hour, after you have looked at the log lines and know what they say on your system:

```bash
sudo journalctl -u ssh --since "1 hour ago" | grep -c "Failed"
```

### Common mistakes

- Editing `jail.conf` instead of `jail.local`, so changes are lost on upgrade.
- Forgetting `ignoreip` and banning your own address while testing.
- Relying on fail2ban alone while password login is still enabled.
- Setting a very short `findtime` so that slow guessing is never counted.

### Key ideas

- With passwords off, brute force cannot succeed but still costs noise and load.
- Failures appear in `auth.log`, `secure` or the journal.
- fail2ban counts failures per address (`maxretry` in `findtime`) and bans for `bantime`.
- Configure it in `jail.local` and protect your own address with `ignoreip`.
- Restricting source addresses, `ufw limit`, `MaxStartups`, multi-factor authentication and updates add further layers.

### Key terms

- **Brute force**: guessing credentials by trying many combinations.
- **fail2ban**: a tool that bans addresses after repeated failures.
- **Jail**: one monitored service and its ban rules in fail2ban.
- **bantime**: how long a banned address stays blocked.
- **MaxStartups**: the sshd limit on unauthenticated connections.
