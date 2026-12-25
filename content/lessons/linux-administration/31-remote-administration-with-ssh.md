# Module 31: Remote Administration with SSH

Almost every Linux server you manage will be in another room, another building or a cloud region. SSH, the Secure Shell, is how you reach it. This module follows one administrator, Priya, who looks after a web server named app01 at 192.168.10.20 and a database server named db01 that sits on a private network behind it. You learn how SSH works, how to connect and verify the server you are talking to, how to copy files, how to tunnel traffic and reach machines through a jump host, and how to find the cause when a connection fails.

## Lesson 1: How SSH works

Before SSH, administrators used programs such as telnet and rlogin to get a shell on a remote machine. They worked, but everything crossed the network as plain text, including passwords. Anyone able to watch the traffic on a shared network could read it and could even take over a session. SSH solves this by wrapping the whole conversation in encryption. By the end of this lesson you will be able to explain what happens when an SSH connection is made, name the files that belong to the server and the client, and install, start and safely reconfigure the SSH server.

### A client, a server and a port

SSH is a client and server protocol. The program you run on your own computer is the **client**, called `ssh`. The program on the machine you want to reach is the **server**, a background service called `sshd` (the d stands for daemon, the old Unix word for a background service). The server listens for connections on **TCP port 22** unless an administrator has moved it.

On a desktop distribution the client is usually already installed, but the server often is not. The package is called `openssh-server` on Ubuntu and Debian, and also on Red Hat Enterprise Linux and its relatives. The service has a different name depending on the family: it is `ssh` on Ubuntu and Debian, and `sshd` on Red Hat systems. That difference catches many people out, because `systemctl status sshd` works on one family and reports an unknown unit on the other. On recent Ubuntu releases `sshd` is accepted as an alias for `ssh`, but do not rely on it when you work across both families.

Once the service runs, the machine's firewall must allow port 22 in, or connections will hang. The firewall commands differ by family and are covered in the firewalls module, but the shape is the same: allow the `ssh` service, then reload the rules.

### What happens when you connect

When Priya types `ssh priya@192.168.10.20`, three stages happen before she sees a prompt.

First, the two programs agree on how to talk. They exchange the protocol version and lists of the encryption and signature algorithms each side supports, and pick the best ones they have in common. They then run a **key exchange**, a calculation in which both sides end up with the same secret session key without ever sending that key across the network. From this point on, everything is encrypted with it, so an observer sees only noise.

Second, the client checks who it is talking to. During the key exchange the server proves its identity by signing the exchange with its **host key**, a key pair that belongs to that machine. The client compares the server's public host key with what it has saved from earlier visits. This stage is what stops someone from pretending to be app01, and the next lesson looks at it closely.

Third, the server checks who is connecting. This is **user authentication**: Priya proves she is allowed to log in as `priya`, with a password or, much better, with a key pair of her own. Only after this succeeds does the server start her shell. Notice that the order matters. Encryption comes first, so even her password is never sent in the clear, and the server is verified before she sends any credential.

Lesson 4 returns to the diagram of the key exchange and the encrypted tunnel that results from it.

### Host keys and user keys are different things

SSH uses key pairs in two separate roles, and mixing them up is a common source of confusion. A key pair is a private key, which stays secret on one machine, and a matching public key, which can be shared freely.

**Host keys** identify a server. They are created when `openssh-server` is installed and live in `/etc/ssh/`. A typical set includes `ssh_host_ed25519_key` (private) and `ssh_host_ed25519_key.pub` (public), plus RSA and ECDSA versions. The private files are readable only by root. A server has one set, shared by everyone who connects to it.

**User keys** identify a person. Priya creates her own pair on her workstation, keeps the private half in `~/.ssh/`, and puts the public half on servers she may log in to. They are the subject of the next module. For now, remember the rule: host keys say "this is app01", user keys say "this is Priya".

### The configuration files

The server reads `/etc/ssh/sshd_config`. Each line is a keyword and a value, such as `Port 22` or `PermitRootLogin no`. The file can pull in other files with an `Include` line, and many distributions ship a default `sshd_config` that includes every `.conf` file in `/etc/ssh/sshd_config.d/`. Where yours does, you can keep your changes in a small separate file instead of editing the one the package owns. Check for the `Include` line before you rely on it. The client has its own files: `/etc/ssh/ssh_config` for the whole machine and `~/.ssh/config` for one user. Do not mix up the two names: `sshd_config` configures the server, `ssh_config` configures the client.

### Changing the server safely

A mistake in `sshd_config` can stop the service from starting, and if you are connected only through SSH, you have just locked yourself out of the machine. Two habits prevent this. First, always test the file before applying it: `sudo sshd -t` reads the configuration and prints nothing if it is valid, or names the faulty line. Second, apply the change with a reload rather than a restart (`sudo systemctl reload ssh`), and keep your current session open while you open a second one to test. Existing sessions are handled by separate processes and survive both a reload and a restart, so your open window is your way back in if the new settings turn out to be wrong.

### In practice

- Priya installs and starts the server on Ubuntu, then confirms that something is listening on port 22:

```bash
sudo apt install openssh-server
sudo systemctl enable --now ssh
ss -tlnp | grep ':22'
```

`enable --now` both starts the service immediately and makes it start at every boot. In the `ss` output, `-t` lists TCP, `-l` listening sockets, `-n` shows numbers instead of names, and `-p` shows the owning process, which should be `sshd`.

- On a Red Hat family machine the package manager and service name change:

```bash
sudo dnf install openssh-server
sudo systemctl enable --now sshd
```

- Before reloading after an edit, she validates the file:

```bash
sudo sshd -t && sudo systemctl reload ssh
```

The `&&` means the reload only runs if the test succeeded.

- Allowing the port through the firewall, on Ubuntu with ufw and on Red Hat with firewalld:

```bash
sudo ufw allow ssh
sudo firewall-cmd --permanent --add-service=ssh && sudo firewall-cmd --reload
```

### Common mistakes

- Opening the firewall for the wrong port, or forgetting it, and then blaming SSH for a connection that never arrives.
- Editing `sshd_config` and restarting without running `sshd -t` first.
- Confusing host keys, which identify the server, with user keys, which identify you.
- Using the wrong service name, `ssh` or `sshd`, for the distribution in front of you.
- Closing the working session before a second one has proved that the new settings allow login.

### Key ideas

- SSH is an encrypted client and server protocol: `ssh` is the client, `sshd` the server, and the default port is TCP 22.
- A connection runs three stages: agree algorithms and set up encryption, verify the server by its host key, then authenticate the user.
- Host keys in `/etc/ssh/` identify the server. User keys identify a person.
- Server settings are in `sshd_config` (and `sshd_config.d/`); client settings are in `ssh_config` and `~/.ssh/config`.
- Test with `sshd -t`, reload instead of restarting, and keep a working session open while you change settings.

### Key terms

- **SSH**: the Secure Shell protocol for encrypted remote access.
- **sshd**: the SSH server daemon.
- **Key exchange**: the step in which client and server derive a shared secret session key without sending it.
- **Host key**: the key pair that identifies a server.
- **sshd_config**: the server's configuration file.
- **Session**: one encrypted connection between client and server.

## Lesson 2: Connecting and trusting host keys

The first time Priya connects to a new server, SSH stops and asks a question she has to answer herself. Most people type "yes" without reading it. That habit throws away the one protection SSH gives against an impostor, so this lesson explains what the question means, how SSH remembers the answer, and what to do when the answer changes. You will also learn how to write short names for servers so that long commands become one word.

### The basic command and its options

The general form is `ssh user@host`, where the host can be a name or an IP address. If you leave out `user@`, SSH uses the name of your local account, which is rarely right on a server, so get in the habit of writing it. A few options cover most needs. `-p 2222` connects to a port other than 22. `-i ~/.ssh/work_key` picks a specific private key. `-v` prints debugging detail, and more letters (`-vv`, `-vvv`) print more. Whatever the login, SSH ends with the exit status of the remote command, which lets a script test whether it worked. Adding a command at the end, such as `ssh priya@app01 uptime`, runs that one command remotely, prints its output and returns to your own shell.

### The first-connection prompt

Suppose Priya connects to app01 for the first time. SSH has never seen this server, so it cannot know that the machine answering at 192.168.10.20 is really app01. It shows the server's **host key fingerprint**, which is a short hash that stands for the long public key, and asks whether to continue. The prompt reads roughly "The authenticity of host can't be established. ED25519 key fingerprint is SHA256:… Are you sure you want to continue connecting?"

The question is genuine. If an attacker had redirected her traffic to a machine of their own, that machine would present its own key, and the fingerprint would not match the real server's. If she says yes without checking, she has accepted the attacker's machine and may type her password to it. The safe habit is to obtain the real fingerprint from a source she trusts, such as the server's console, the cloud provider's console output, or the person who built the machine, and compare it with the prompt. On the server, the command that prints it is:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Here `-l` means show the fingerprint and `-f` names the file to read. If the two fingerprints match, answer `yes`.

### How SSH remembers: known_hosts

When she answers yes, SSH adds the server's public key to `~/.ssh/known_hosts` in her home directory, one line per server. Every later connection compares the key the server presents with the saved one. If they match, she connects with no prompt at all, which is why she only has to make the decision once. Some distributions hash the host names in this file, so the lines look like random text; that is deliberate, to stop a stolen file from listing every server she has used.

### When the key changes

Sometime later Priya reinstalls app01 and tries again. The new installation generated new host keys, so the key presented no longer matches the saved one, and SSH refuses with a large banner saying **WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED**. SSH is behaving correctly: a changed key means either the server was legitimately rebuilt, or something else is answering in its place. Only a person can tell which.

So the steps are to find out why it changed. Did anyone rebuild app01? Does the fingerprint, taken from the console, match what the new machine offers? If the rebuild is confirmed, remove only the stale entry:

```bash
ssh-keygen -R 192.168.10.20
```

Then connect again and verify the new fingerprint as if it were the first time. The tempting shortcuts are the wrong ones. Setting `StrictHostKeyChecking no` silences the warning permanently by switching off the protection, and deleting the whole `known_hosts` file throws away every server's saved key, not just the stale one.

### Shortcuts in ~/.ssh/config

Typing `ssh -p 2222 -i ~/.ssh/work_key priya@192.168.10.20` many times a day invites mistakes. The client configuration file lets you give a name to all of it. Each `Host` block holds the options for one name:

```text
Host app01
    HostName 192.168.10.20
    User priya
    Port 2222
    IdentityFile ~/.ssh/work_key
```

With that saved, `ssh app01` does the same thing. The file must not be writable by other users, so run `chmod 600 ~/.ssh/config` if SSH complains about its permissions. A `Host *` block at the end can hold defaults for every server, such as `ServerAliveInterval 60`, which sends a small keep-alive message so idle sessions are not dropped by firewalls. The same names work for `scp`, `sftp` and `rsync`, which the next lesson uses.

### In practice

- Priya connects, runs a single command and leaves, then does the same on a non-default port:

```bash
ssh priya@192.168.10.20
ssh priya@192.168.10.20 'df -h /'
ssh -p 2222 priya@192.168.10.20
```

Quote a remote command that contains spaces or characters like `|`, so that your local shell does not interpret them before SSH sends them.

- She lists what her client has saved, to see whether a server is known:

```bash
ssh-keygen -F 192.168.10.20
```

- After a verified rebuild she removes the stale entry and reconnects:

```bash
ssh-keygen -R 192.168.10.20
ssh priya@192.168.10.20
```

### Common mistakes

- Typing "yes" at the first prompt without checking the fingerprint.
- Setting `StrictHostKeyChecking no` to silence the warning. This removes protection against impersonation for good.
- Deleting all of `known_hosts` instead of the one stale line.
- Forgetting the user name, so SSH tries your local account name and fails with "Permission denied".
- Treating the changed-key warning as a nuisance instead of asking why the key changed.

### Key ideas

- `ssh user@host` connects; `-p` sets the port, `-i` the key, `-v` shows debugging detail, and a trailing command runs remotely.
- The first connection shows a host key fingerprint to verify through a trusted channel before answering yes.
- Accepted keys are saved in `~/.ssh/known_hosts` and compared on every later connection.
- A changed key means a rebuild or an impostor. Confirm which, then remove one entry with `ssh-keygen -R`.
- `~/.ssh/config` turns long commands into short names.

### Key terms

- **Fingerprint**: a short hash that identifies a key.
- **known_hosts**: the file of server keys a user has accepted.
- **Host key warning**: the alert shown when a server's key has changed.
- **~/.ssh/config**: the per-user client configuration file.
- **ssh-keygen**: the tool that creates and inspects keys.

## Lesson 3: Copying files: scp, sftp, rsync

A shell is only half of server administration. Priya also has to put a new configuration on app01, pull a log file down to read, and keep a data directory on db01 matching a copy elsewhere. SSH carries files over the same encrypted channel, so there is no need for a separate file transfer service. This lesson teaches three tools, what each is best at, and the details that make copies go wrong.

### scp: a quick copy

`scp` (secure copy) is written like the local `cp` command: source first, then destination. Either side can be remote, and a remote location is written `user@host:path`.

```bash
scp report.txt priya@192.168.10.20:/tmp/
```

This copies the local `report.txt` into `/tmp/` on app01. The colon is what makes the second argument remote; without it SSH is not involved at all, and you would create a local file whose name is literally `priya@192.168.10.20`. A remote path that does not begin with a slash is relative to the remote user's home directory, so `priya@app01:backups/` means `/home/priya/backups/`.

Reverse the arguments to download. Use `-r` to copy a directory and everything in it, and a capital `-P` to give the port. The capital matters, because lower-case `-p` means "preserve times and modes" in `scp`, the opposite convention from `ssh -p`. Copying many small files with `scp` is slow because each file is a separate exchange, and an interrupted copy has to start again from the beginning, two reasons to prefer `rsync` for anything large. Recent versions of OpenSSH now carry out `scp` copies using the SFTP protocol internally. The command line you type is the same.

### sftp: browsing and transferring

`sftp` gives an interactive session for when you do not know exactly what you want. After `sftp priya@app01` you get a prompt where `ls` lists the remote directory, `cd` changes it, `get file` downloads, `put file` uploads, and `exit` leaves. Each command that acts on the remote side has a local twin with an `l` in front: `lls`, `lcd` and `lpwd`. `mget` and `mput` accept wildcards for several files. Use `sftp` when you are looking around or transferring a handful of files.

### rsync: copying only what changed

For large directories or anything you repeat, `rsync` is the better tool. When the destination already holds an earlier copy, it compares the two and sends only the differences. The first copy takes as long as any other tool, but the second may take seconds. It must be installed on both machines, and it uses SSH as its transport.

```bash
rsync -avz /srv/data/ priya@192.168.10.20:/srv/data/
```

The options are packed together. `-a` is archive mode: it copies directories recursively and keeps permissions, ownership (when allowed), times and symbolic links, which is nearly always what you want for a backup or a deployment. `-v` lists each file copied. `-z` compresses the data in transit, which helps on slow links and wastes time on fast ones. Two more options matter in daily use: `-n` (a dry run, which only reports what would happen) and `--progress`.

### The trailing slash

The most common `rsync` surprise is the trailing slash on the source. With `/srv/data/` (slash), `rsync` copies the contents of `data` into the destination directory. Without it (`/srv/data`), it copies the directory itself, creating `data` inside the destination. Pointing `rsync -a /srv/data priya@app01:/srv/data/` therefore produces `/srv/data/data/` on app01, a mistake you only notice later. The slash on the destination makes no difference. When in doubt, run with `-n` and read the list: each line shows the path that would be created, so a doubled `data/data/` is easy to spot before anything is written.

### Mirroring and its danger

By default `rsync` only adds and updates files. Adding `--delete` makes the destination an exact mirror: files that exist only at the destination are removed. This is useful for keeping a standby identical to the primary, and dangerous if source and destination are the wrong way round or the source path is wrong. A source that is accidentally empty, for instance because a disk did not mount, followed by `--delete` wipes the destination. The rule is to run every new `--delete` command with `-n` first and read what it would remove.

### Who owns the copied files

Files created on the destination belong to the account you logged in as, unless you connect as root, because only root may assign ownership to someone else. `rsync -a` tries to preserve the original owners and quietly cannot unless it runs as root on the receiving side. If a deployment needs particular owners, either copy as root with `sudo` on the receiving side, using `--rsync-path="sudo rsync"`, or copy to a staging directory and fix the owners afterwards with `chown`. Whichever you choose, check the result with `ls -l` on the destination rather than assuming.

### In practice

- Priya sends a file to app01 and pulls a directory of logs down for analysis:

```bash
scp report.txt priya@192.168.10.20:/tmp/
scp -r priya@192.168.10.20:/var/log/app ./app-logs
```

- She opens an interactive session to fetch two files:

```bash
sftp priya@192.168.10.20
sftp> cd /var/log/app
sftp> get error.log
sftp> exit
```

- She previews a synchronisation, reads the list, then runs it for real:

```bash
rsync -avzn /srv/data/ priya@192.168.10.20:/srv/data/
rsync -avz /srv/data/ priya@192.168.10.20:/srv/data/
```

With a `Host app01` entry in `~/.ssh/config`, the same commands accept `app01:` in place of the user and address.

### Common mistakes

- Using `-p` with `scp` for the port. It preserves times; the port is `-P`.
- Getting the `rsync` trailing slash wrong and creating a nested directory.
- Running `rsync --delete` without a dry run first.
- Forgetting the colon, which creates a local file named `user@host`.
- Expecting file ownership to carry over when not copying as root.

### Key ideas

- `scp` copies like `cp` using `user@host:path`; `-r` is for directories and `-P` is the port.
- `sftp` is an interactive client with `ls`, `cd`, `get`, `put`, and `l`-prefixed local equivalents.
- `rsync -avz` sends only differences. It needs to be installed on both ends and works over SSH.
- A trailing slash on the `rsync` source means "the contents of".
- `--delete` mirrors exactly, so rehearse it with `-n`.

### Key terms

- **scp**: secure copy of files over SSH.
- **sftp**: an interactive file transfer tool over SSH.
- **rsync**: a tool that copies only the differences between two locations.
- **Dry run**: showing what would change without changing it.
- **Archive mode**: the `-a` option that preserves file attributes.

## Lesson 4: Port forwarding and jump hosts

db01, the database server, has no public address. It lives on a private network and only app01 and a hardened server called bastion.example.com can reach it. Priya still has to administer it from her laptop. SSH can solve this without opening any new firewall port, because it can carry other traffic inside its encrypted channel and relay connections through intermediate machines. This lesson teaches the three kinds of port forwarding and the jump host, and explains which direction each one works in.

{{visual:ssh-key-exchange-tunnel}}

### The idea of a tunnel

A tunnel is a connection carried inside another connection. The diagram shows how an SSH session, once established, can accept extra traffic on one end and hand it out at the other. To anyone watching the network, there is only one encrypted SSH connection between the two machines, whatever is inside it. That makes tunnels useful for two things: reaching a service that a firewall would not let you reach directly, and protecting a service that has no encryption of its own. A tunnel does not remove the need for authentication on the service inside it: it only changes where the connection appears to come from, so the internal web page still sees the bastion as the client.

### Local forwarding: bring a remote service to your laptop

Suppose db01 runs a management web page on port 80, reachable only from inside the private network. Priya can connect to the bastion and ask it to relay:

```bash
ssh -N -L 8080:10.0.1.20:80 priya@bastion.example.com
```

Read `-L 8080:10.0.1.20:80` from left to right: "listen on port 8080 on **my** machine, and send whatever arrives to 10.0.1.20 port 80, as seen from the server." Now a browser on her laptop opening `http://localhost:8080` reaches the internal page. The detail that surprises people is that the destination address is resolved by the bastion, not by her laptop. `localhost` in that position would mean the bastion itself, and a name that only her laptop knows would fail.

### Remote and dynamic forwarding

`-R` reverses the roles. `ssh -R 9000:localhost:3000 priya@bastion.example.com` makes the bastion listen on port 9000 and send traffic back through the session to port 3000 on Priya's laptop. It is used to expose a local service to a remote machine, for example a web application under development. Be careful: it opens a path into your own machine for anyone who can reach that port on the server.

The third kind, `-D 1080`, turns the SSH client into a **SOCKS proxy**. Instead of naming one destination in advance, you point a browser or tool at `localhost:1080`, and each connection it requests is sent through the SSH server, which makes it on your behalf. It is a way to browse a whole private network through a single login, with the one limitation that each application must be told to use the proxy: browsers have a setting for it, but many command-line tools do not.

### Keeping tunnels safe and tidy

By default, a listening port opened by `-L` or `-D` accepts connections only from the loopback address of the machine it is on, so only you can use it. You can bind it to other addresses, but that lets everyone on your network ride through your authentication. On the server side the `GatewayPorts` setting controls the same question for `-R`, and its default is also loopback only. Leave these at the defaults.

Two flags keep tunnels tidy. `-N` tells SSH not to run a remote command, which suits a tunnel with no shell to use, and `-f` sends SSH to the background once authentication is done and just before the command or tunnel starts, so the terminal is free. The price of `-f` is that the tunnel keeps running until you find and stop it, for example with `pkill -f 'ssh -f -N'` or by looking up its process with `ps`. A server can also disable all forwarding with `AllowTcpForwarding no` in `sshd_config`, and hardened servers often do, so a forward that fails with a message such as "administratively prohibited" may be a deliberate policy rather than a fault.

### Jump hosts

Forwarding one port at a time is clumsy if Priya needs a shell on db01. A **jump host**, also called a bastion, is a hardened server that is the single entry point to a private network. The `-J` option tells SSH to go through it:

```bash
ssh -J priya@bastion.example.com priya@10.0.1.5
```

SSH connects to the bastion, asks it to open a connection to 10.0.1.5, and runs a second, separate SSH session to db01 inside the first. Because the second session is encrypted from her laptop to db01, the bastion carries the traffic but cannot read it. That is the reason to prefer `-J` over logging in to the bastion and then running `ssh` from there: no keys need to be stored on the bastion, and nothing readable passes through it. Putting the same thing in `~/.ssh/config` makes the command `ssh db01`:

```text
Host db01
    HostName 10.0.1.5
    User priya
    ProxyJump priya@bastion.example.com
```

### In practice

- Priya opens a tunnel to the internal management page, then reaches it from her browser:

```bash
ssh -f -N -L 8080:10.0.1.20:80 priya@bastion.example.com
curl -I http://localhost:8080
```

- She logs in to db01 through the bastion, and copies a file through it too, since `scp` accepts the same option:

```bash
ssh -J priya@bastion.example.com priya@10.0.1.5
scp -J priya@bastion.example.com backup.sql priya@10.0.1.5:/tmp/
```

- She makes a SOCKS proxy for a browser session:

```bash
ssh -N -D 1080 priya@bastion.example.com
```

### Common mistakes

- Swapping the order in `-L`: local port first, then destination host and port.
- Forgetting that the destination in `-L` is resolved from the server, not from your machine.
- Binding a forward to all addresses and exposing the tunnel to the network.
- Treating a jump host as a place to store keys or do work. It should only pass traffic.
- Leaving old background tunnels running and later wondering why a port is in use.

### Key ideas

- A tunnel carries other traffic inside an SSH session.
- `-L local:host:port` brings a remote service to your machine; `-R` exposes a local one remotely; `-D` makes a SOCKS proxy.
- Forwards listen on loopback by default, which is the safe choice.
- `-J` (or `ProxyJump`) reaches a private host through a bastion, with end-to-end encryption.
- `AllowTcpForwarding` can disable forwarding on the server.

### Key terms

- **Local forward**: a local port that leads to a remote destination.
- **Remote forward**: a server port that leads back to the client side.
- **SOCKS proxy**: a general-purpose proxy created by `-D`.
- **Jump host (bastion)**: a server used to reach a private network.
- **ProxyJump**: the option that connects through a jump host.

## Lesson 5: Troubleshooting connections

On Monday morning Priya cannot reach app01. Her command prints an error and returns. SSH problems feel mysterious until you notice that the connection passes through a fixed series of stages, and each stage fails with a different message. This lesson teaches the order in which to check things and what each message tells you, so you can narrow a failure down in a minute or two instead of guessing.

### Work through the stages in order

A connection can fail at four places: the **network** (can the packets arrive?), the **service** (is `sshd` listening?), the **host key** (does the client trust the server?) and **authentication** (does the server accept the user?). The error message tells you which stage failed, so read it before changing anything, and resist the urge to restart services or edit files until you know which stage broke, because a fix applied to the wrong stage hides the real cause. When SSH itself reports an error it exits with status 255, which scripts can check.

### Timed out versus refused

`ssh: connect to host 192.168.10.20 port 22: Connection timed out` means nothing answered. The packets are being dropped or never arrive: a wrong address, a missing route, a machine that is off, or a firewall that silently discards the traffic. The firewall may be on the server, on a device between you and it, or in a cloud network rule.

`Connection refused` is a different situation and a more helpful one. The machine received the packet and answered with a reset, which means nothing is listening on that port. The host is up and the network works, so the cause is that `sshd` is stopped, has crashed on a bad configuration, or is listening on another port. Treating the two messages as the same problem sends you looking in the wrong place.

You can test the port without SSH using `nc -vz 192.168.10.20 22`, which only attempts to open the connection and reports success or failure.

### Seeing what the client does

When the cause is not obvious, run the client in verbose mode, `ssh -v priya@192.168.10.20`. It prints each stage as it happens: the connection, the algorithms agreed, the host key check, and then the list of authentication methods the server offered and which ones the client tried. A few extra `v` letters add detail. Reading these lines tells you, for example, that the client tried only a key the server did not accept, or that the server offered only `publickey` when you were trying a password.

### Permission denied

If the network and service are fine, the usual message is `Permission denied (publickey,password).` The text in brackets is the list of methods the server was willing to use. The server rejected all that you offered. The causes include a wrong user name or password, a missing or wrong key, an account that is locked or whose password has expired, or a server setting that excludes you. The relevant settings in `sshd_config` are `AllowUsers` and `AllowGroups` (only listed accounts may log in), `DenyUsers`, `PermitRootLogin` (whether root may log in at all), and `PasswordAuthentication` (whether passwords are accepted).

The client can only say "denied". The reason is written on the server, so go and read it.

### Reading the server's side

On a systemd machine, the service log shows each attempt. On Ubuntu use `sudo journalctl -u ssh -n 30`, and on Red Hat systems `sudo journalctl -u sshd -n 30`. Debian-style systems also write to `/var/log/auth.log`, and Red Hat style systems to `/var/log/secure`. Lines such as "Failed password for priya", "User priya not allowed because not listed in AllowUsers", or "Authentication refused: bad ownership or modes for directory /home/priya" state the cause plainly. That last one is common with key login and is covered in the next module.

To see what settings `sshd` is really using after all the drop-in files are combined, run `sudo sshd -T`. It prints the effective configuration, which you can search with `grep -i`.

### A second daemon for testing

When you must change a risky setting on a remote machine, start a second, temporary `sshd` on a different port in debug mode: `sudo /usr/sbin/sshd -d -p 2222`. It handles a single connection, prints everything it decides, and exits. Connect to it with `ssh -p 2222`. Your normal service and your open session are untouched, so nothing is at risk. If you need the daemon to show even more, add further `-d` flags. Write the `/usr/sbin/sshd` path in full, because `sshd` re-executes itself and refuses to start from a bare name (`sshd requires execution with an absolute path`). The test also needs the firewall to allow the temporary port as well.

### Do not lock yourself out

The same rule applies to every change: keep one working session open, apply the change, test with a new window, and only close the first once the second works. Change one setting at a time, so a failure has only one possible cause.

On recent Ubuntu releases the SSH service may be started through a systemd socket, so that changing `Port` in `sshd_config` alone does not move the listening port. Check `ss -tlnp` after any port change to see what is actually listening.

### In practice

- Priya checks the network and the port, then looks at what the client says:

```bash
ping -c 2 192.168.10.20
nc -vz 192.168.10.20 22
ssh -v priya@192.168.10.20
```

- Via the console she checks the service, the listener and the log:

```bash
systemctl status ssh
sudo ss -tlnp | grep sshd
sudo journalctl -u ssh -n 30
```

- She prints the effective settings that decide who may log in:

```bash
sudo sshd -T | grep -iE 'port|permitrootlogin|passwordauthentication|allowusers'
```

### Common mistakes

- Changing several settings at once, so you cannot tell which one broke access.
- Reading "refused" and "timed out" as the same problem.
- Closing the working session before testing a new one.
- Not reading the server log, which almost always states the reason.
- Guessing at passwords instead of reading `ssh -v` and the log.

### Key ideas

- A failure happens in one of four stages: network, service, host key or authentication.
- Timed out means no reply; refused means the host replied but nothing is listening.
- `ssh -v` shows what the client tried; the server log shows why it was refused.
- `sshd -T` prints the settings actually in effect, and `sshd -t` checks a file for errors.
- Keep a session open and test in a second window before you close the first.

### Key terms

- **Verbose mode**: the `-v` option that prints connection details.
- **Connection refused**: a response meaning no service listens on the port.
- **Timeout**: no response from the destination.
- **sshd -T**: prints the settings sshd is actually using.
- **auth log**: the log file that records login attempts.
