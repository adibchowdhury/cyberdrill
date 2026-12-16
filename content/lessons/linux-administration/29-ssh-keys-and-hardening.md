# Module 29: SSH Keys and Hardening

A server with SSH open to the internet is attacked within minutes of being switched on, almost always by automated scripts guessing passwords. This module teaches the fix: key-based authentication, then a hardened `sshd_config` that turns passwords and direct root login off, and finally tools that slow down whoever keeps knocking. You will learn the order of the steps too, because doing them in the wrong order locks you out of your own server.

## Lesson 1: Public key authentication

Instead of proving who you are with a secret you type, you prove it with a secret you never send.

### Key ideas
- A **key pair** is two linked files. The **private key** stays on your machine and is never shared. The **public key** can be copied anywhere, and a server stores it to recognise you.
- During login the server sends a challenge that only the holder of the private key can answer correctly. The private key itself never crosses the network.
- A password can be guessed, reused or phished. A strong private key cannot realistically be guessed, which is why key login is the standard for servers.
- The server keeps the public keys allowed to log in as a user in `~/.ssh/authorized_keys`, one key per line, inside that user's home directory.
- The private key should be protected with a **passphrase**. Then a stolen key file is not enough on its own.
- Common key types are **Ed25519** (short, fast and the usual choice today), **RSA** (widely supported, use at least 3072 bits) and **ECDSA**. DSA keys are obsolete and are no longer supported by current OpenSSH.
- The setting that controls public key login on the server is `PubkeyAuthentication`, which is `yes` by default.
- Keys identify a **person or a machine**, so give each admin their own key rather than sharing one. Removing one person's line from `authorized_keys` then removes only their access.

### In practice
- Look at what a client already has. Keys normally live in `~/.ssh/`:

```bash
ls -l ~/.ssh/
```

- A typical key pair is `id_ed25519` (private, mode `600`) and `id_ed25519.pub` (public). Print the public half, which is safe to show:

```bash
cat ~/.ssh/id_ed25519.pub
```

- On the server, see which keys may log in as the current user:

```bash
cat ~/.ssh/authorized_keys
```

### Common mistakes
- Copying the private key to a server. Only the `.pub` file is ever copied.
- Leaving the private key without a passphrase on a laptop that can be lost.
- Sharing one key between several admins, so nobody can tell who logged in or remove one person cleanly.
- Believing a key makes the server safe on its own. Password login must also be turned off, which comes later in this module.

### Key terms
- **Private key**: the secret half of a key pair, kept only by its owner.
- **Public key**: the shareable half, installed on servers.
- **authorized_keys**: the per-user file listing public keys allowed to log in.
- **Passphrase**: a password that encrypts the private key file.
- **Ed25519**: a modern, compact key type recommended for new keys.

## Lesson 2: Generating and deploying keys

Creating a key takes one command. Deploying it safely is where care is needed.

### Key ideas
- `ssh-keygen -t ed25519` creates an Ed25519 pair. It asks where to save it (the default `~/.ssh/id_ed25519` is fine) and for a passphrase.
- `-C "comment"` adds a label, such as `priya@laptop`, so you can recognise the key in `authorized_keys` later.
- `ssh-copy-id user@host` logs in with your password once and appends your public key to the server's `~/.ssh/authorized_keys`, creating the directory and file with correct permissions if needed.
- If `ssh-copy-id` is not available, append the key by hand, but keep the permissions right.
- OpenSSH is strict about permissions (`StrictModes yes` is the default). The home directory must not be writable by group or others, `~/.ssh` should be mode `700` and `authorized_keys` mode `600`. If they are too open, the server ignores the key and falls back to other methods.
- Test key login in a **new** terminal before changing anything on the server. `ssh -v user@host` prints which methods are tried and why a key was rejected.
- On Red Hat family systems with SELinux enforcing, files created by hand in `~/.ssh` can have the wrong security label and the key is refused. `restorecon -R ~/.ssh` fixes the labels.
- Install keys for each user in that user's own home, for example `/home/alice/.ssh/authorized_keys` owned by `alice`.

### In practice
- Create a key with a comment and a passphrase:

```bash
ssh-keygen -t ed25519 -C "priya@laptop"
```

- Install it on a server:

```bash
ssh-copy-id admin@192.168.10.20
```

- Test it from a second terminal, allowing only key authentication and showing the steps:

```bash
ssh -v -o PreferredAuthentications=publickey admin@192.168.10.20
```

- Fix permissions on the server if the key is ignored:

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

- Look at the key fingerprint, to match it to a line in `authorized_keys`:

```bash
ssh-keygen -lf ~/.ssh/id_ed25519.pub
```

### Common mistakes
- Disabling password login before confirming that key login works.
- Wrong permissions on `~/.ssh` or `authorized_keys`, so the key is skipped.
- Pasting a public key that was split across two lines. Each key must be one line.
- Creating `authorized_keys` as root in another user's home and leaving the wrong owner, so `sshd` rejects it.

### Key terms
- **ssh-keygen**: the command that creates and inspects keys.
- **ssh-copy-id**: a helper that installs a public key on a server.
- **StrictModes**: the setting that makes `sshd` reject keys when file permissions are unsafe.
- **Fingerprint**: a short hash that identifies a key.
- **Key comment**: the free-text label at the end of a public key line.

## Lesson 3: ssh-agent and config files

Typing a passphrase for every connection is tiring. The agent and the client config file make good habits easy.

### Key ideas
- **ssh-agent** is a background program that holds your decrypted private keys in memory. You enter the passphrase once, and later connections use the agent without asking.
- `ssh-add` adds a key to the agent, `ssh-add -l` lists the keys it holds (by fingerprint) and `ssh-add -D` removes them all. Many desktop sessions start an agent for you. On a plain shell, start one with `eval "$(ssh-agent -s)"`.
- `AddKeysToAgent yes` in `~/.ssh/config` loads a key into the agent the first time you use it.
- The per-user client config `~/.ssh/config` holds `Host` blocks with `HostName`, `User`, `Port` and `IdentityFile`, so `ssh web01` replaces a long command. Keep it private to you (mode `600`).
- `IdentitiesOnly yes` makes SSH offer only the key named for that host, not every key in the agent. Offering many keys can reach the server's `MaxAuthTries` limit before the right one is tried.
- **Agent forwarding** (`ssh -A` or `ForwardAgent yes`) lets you use your local keys from a server you have logged in to, for example to hop onward. Anyone with root on that server can use your agent while you are connected, so only forward to hosts you trust. For a bastion, prefer `ProxyJump`, which needs no agent forwarding.
- Use a separate key per purpose or environment where it makes sense, such as one for work servers and one for a code hosting site.
- A key used by an automated job often has no passphrase. Restrict it: its public key line in `authorized_keys` can carry options such as `from="192.168.10.0/24"` or `command="..."` to limit where it can connect from and what it may run.

### In practice
- Start an agent and load a key:

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519
ssh-add -l
```

- A client config that names the key and loads it on first use:

```text
Host web01
    HostName 192.168.10.20
    User admin
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    AddKeysToAgent yes
```

- Then connect with the short name:

```bash
ssh web01
```

- Limit a key line in `authorized_keys` to one network (the options go before the key type):

```text
from="192.168.10.0/24" ssh-ed25519 AAAAC3Nz... backup@jobhost
```

### Common mistakes
- Turning on `ForwardAgent` for every host with `Host *`.
- Leaving keys loaded in an agent on a shared machine.
- Having many keys in the agent and being refused with "Too many authentication failures".
- A `~/.ssh/config` that other users can write to, which SSH refuses to use.

### Key terms
- **ssh-agent**: the process that holds unlocked private keys in memory.
- **ssh-add**: the command that loads and lists keys in the agent.
- **IdentityFile**: the client setting that names a private key.
- **Agent forwarding**: letting a remote host use your local agent.
- **Host block**: a section of `~/.ssh/config` that applies to matching hosts.

## Lesson 4: Hardening sshd_config

Once keys work, the server can be told to refuse everything else.

### Key ideas
- The settings live in `/etc/ssh/sshd_config` and in files in `/etc/ssh/sshd_config.d/*.conf`. For most keywords the **first value read wins**. The drop-in directory is included near the top of the main file on current Debian, Ubuntu and Red Hat releases, so a drop-in can override a line you edit lower down.
- Useful hardening settings:
  - `PasswordAuthentication no` turns off password login.
  - `KbdInteractiveAuthentication no` turns off keyboard-interactive login, which can also ask for a password when `UsePAM yes` is set. Older releases call it `ChallengeResponseAuthentication`.
  - `PermitRootLogin no` blocks direct root login. The upstream default, `prohibit-password`, already allows root only with a key, but some distributions ship a different default.
  - `PubkeyAuthentication yes` keeps key login on.
  - `AllowUsers` or `AllowGroups` limits who may log in at all, for example `AllowGroups sshusers`.
  - `MaxAuthTries 3` limits attempts per connection. `LoginGraceTime 30` shortens how long an unauthenticated connection may stay open.
  - `X11Forwarding no` and `AllowTcpForwarding no` remove features a server may not need.
- Admins log in as a named user and use `sudo`, so every action is tied to a person. This is why direct root login is turned off.
- **Safe procedure:** keep one logged-in session open, edit the file, run `sudo sshd -t` to check the syntax, reload the service, then open a **second** session to prove you can still get in. Only then close the first.
- `sudo sshd -T` prints the **effective** configuration after all files are read, so you can confirm that a setting really took effect. Filter it with `grep`.
- Reload with `sudo systemctl reload ssh` on Debian and Ubuntu, or `sudo systemctl reload sshd` on Red Hat family systems. Existing sessions stay connected, which is your safety net.
- On cloud images, a file such as `/etc/ssh/sshd_config.d/50-cloud-init.conf` may set `PasswordAuthentication yes`. As the first value wins, change that file or make sure your file is read earlier, not only edit the main file.

### In practice
- A small drop-in file with the hardening settings. Drop-ins are read in name order, so a low number is read early:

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

- Check, then reload:

```bash
sudo sshd -t
sudo systemctl reload ssh
```

- Prove the effective values, then test from a second terminal:

```bash
sudo sshd -T | grep -Ei 'passwordauthentication|permitrootlogin|kbdinteractive'
ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no admin@192.168.10.20
```

The last command should now fail with `Permission denied (publickey)`.

### Common mistakes
- Disabling passwords before a key is installed and tested, then being locked out.
- Closing the original session before testing a new one.
- Editing the main file when an earlier drop-in overrides the setting.
- Using the wrong service name, `ssh` or `sshd`, in the reload command.
- Treating a changed port as the fix. It hides the noise in the logs but does not stop a targeted attacker.

### Key terms
- **sshd_config.d**: the directory of drop-in server configuration files.
- **sshd -t**: the syntax check for the server configuration.
- **sshd -T**: the command that prints the effective configuration.
- **PermitRootLogin**: the setting that controls direct login as root.
- **AllowGroups**: the setting that limits SSH login to members of listed groups.

## Lesson 5: Limiting brute force

Even with passwords off, bots will keep trying, filling logs and using resources. Limiting them is a second layer.

### Key ideas
- A **brute-force attack** tries many passwords or users in a row. With password login disabled it cannot succeed, but it still produces noise and load.
- Failed logins are recorded in the authentication log: `/var/log/auth.log` on Debian and Ubuntu, `/var/log/secure` on Red Hat family systems, or the journal with `journalctl -u ssh` (`-u sshd` on Red Hat family systems).
- **fail2ban** reads logs, counts failures per source address and, once a limit is reached, adds a temporary firewall block. It is in the Debian and Ubuntu repositories and, on Red Hat family systems, in the EPEL repository.
- Its settings go in `/etc/fail2ban/jail.local`, which survives package upgrades, not in `jail.conf`. A **jail** is one service being watched. The key values are `maxretry` (failures allowed), `findtime` (the window in which they are counted) and `bantime` (how long the block lasts).
- `ignoreip` lists addresses never to ban, such as your office network. Without it, you can ban yourself.
- `fail2ban-client status sshd` shows the banned addresses and `fail2ban-client set sshd unbanip <address>` lifts a ban.
- Other layers: restrict SSH to the admin network at the firewall, use `ufw limit ssh` on Ubuntu (it denies an address that makes six or more connections in 30 seconds), and set `MaxStartups` to cap unauthenticated connections.
- Use **multi-factor authentication** for higher-risk servers, such as a key plus a one-time code, and keep software updated.
- Watch for success too. `last` shows recent logins and, as root, `lastb` shows failed attempts.

### In practice
- Install fail2ban on Ubuntu:

```bash
sudo apt install fail2ban
```

- A minimal jail in `/etc/fail2ban/jail.local`:

```ini
[DEFAULT]
ignoreip = 127.0.0.1/8 192.168.10.0/24

[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
```

- Apply it and check it:

```bash
sudo systemctl enable --now fail2ban
sudo systemctl restart fail2ban
sudo fail2ban-client status sshd
```

- Lift a ban you set by mistake:

```bash
sudo fail2ban-client set sshd unbanip 192.168.10.55
```

- Count failed logins in the last hour (the log format varies, so read a few lines before trusting a one-line filter):

```bash
sudo journalctl -u ssh --since "1 hour ago" | grep -c "Failed"
```

### Common mistakes
- Editing `jail.conf` instead of `jail.local`, so changes are lost on upgrade.
- Forgetting `ignoreip` and banning your own address while testing.
- Relying on fail2ban alone while password login is still enabled.
- Setting a very short `findtime` so that slow guessing is never counted.

### Key terms
- **Brute force**: guessing credentials by trying many combinations.
- **fail2ban**: a tool that bans addresses after repeated failures.
- **Jail**: one monitored service and its ban rules in fail2ban.
- **bantime**: how long a banned address stays blocked.
- **MaxStartups**: the sshd limit on unauthenticated connections.
