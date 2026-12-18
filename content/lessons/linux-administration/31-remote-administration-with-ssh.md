# Module 31: Remote Administration with SSH

Almost every Linux server you manage will be in another room, another building or a cloud region. SSH, the Secure Shell, is how you reach it. This module teaches how SSH works, how to connect and verify the server you are talking to, how to copy files, how to tunnel traffic and reach machines through a jump host, and how to find the cause when a connection fails.

## Lesson 1: How SSH works

SSH gives you an encrypted channel to a remote machine, replacing the unencrypted telnet and rlogin protocols.

{{visual:ssh-key-exchange-tunnel}}

### Key ideas
- SSH is a client and server protocol. The server is `sshd`, the client is `ssh`. It listens on **TCP port 22** by default.
- The package is `openssh-server` on both Debian and Red Hat family systems. The service is named `ssh` on Debian and Ubuntu and `sshd` on Red Hat family systems.
- A connection has three stages. First the client and server agree on algorithms and set up an **encrypted session**. Then the client checks the **host key** to be sure of the server's identity. Finally the server **authenticates the user**, by password or by key.
- Each server has **host keys**, key pairs stored in `/etc/ssh/` such as `ssh_host_ed25519_key` (private) and `ssh_host_ed25519_key.pub` (public). They identify the server, not the user.
- Server settings are in `/etc/ssh/sshd_config`. Client settings are in `/etc/ssh/ssh_config` and a user's `~/.ssh/config`. Drop-in files in `sshd_config.d/` are read too.
- After editing `sshd_config`, check it with `sudo sshd -t` and then reload the service. A syntax error can stop `sshd` and lock you out.
- Existing sessions survive a reload or a restart of `sshd`, because each is handled by a separate process.
- The firewall must allow the port: `sudo ufw allow ssh` on Ubuntu or `sudo firewall-cmd --permanent --add-service=ssh` on Red Hat systems, then a reload.

### In practice
- Install and start the server on Ubuntu:

```bash
sudo apt install openssh-server
sudo systemctl enable --now ssh
```

- The same on a Red Hat family system:

```bash
sudo dnf install openssh-server
sudo systemctl enable --now sshd
```

- Confirm it is listening and the config is valid:

```bash
ss -tlnp | grep ':22'
sudo sshd -t
```

### Common mistakes
- Opening the firewall for the wrong port or not at all.
- Editing `sshd_config` and restarting without running `sshd -t` first.
- Confusing host keys (identify the server) with user keys (identify you).
- Using the wrong service name, `ssh` or `sshd`, for the distribution.

### Key terms
- **SSH**: the Secure Shell protocol for encrypted remote access.
- **sshd**: the SSH server daemon.
- **Host key**: the key pair that identifies a server.
- **sshd_config**: the server's configuration file.
- **Session**: one encrypted connection between client and server.

## Lesson 2: Connecting and trusting host keys

The first time you connect to a server, SSH asks whether you trust it. That prompt is the point of the protocol, not an obstacle.

### Key ideas
- The basic form is `ssh user@host`. Add `-p 2222` for a non-default port, `-i <file>` to choose a private key and `-v` for debug output.
- On first contact SSH shows the server's **host key fingerprint** and asks you to confirm. If you accept, the key is saved in `~/.ssh/known_hosts`.
- On later connections SSH compares the key presented with the saved one. A match connects silently.
- A mismatch produces the large warning **REMOTE HOST IDENTIFICATION HAS CHANGED**. It means either the server was legitimately rebuilt or reinstalled, or someone is impersonating it. Find out which before you continue.
- To compare the fingerprint, get it from a trusted source, such as the server console or the person who built it: `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` run on the server prints it.
- After a legitimate rebuild, remove the old entry with `ssh-keygen -R <host>` and connect again. Never disable host key checking as a fix.
- `~/.ssh/config` stores shortcuts, so `ssh app01` can replace a long command line.
- Authentication can be by password or by public key. Keys are covered in the next module.

### In practice
- Connect, with a non-default port:

```bash
ssh admin@192.168.10.20
ssh -p 2222 admin@192.168.10.20
```

- Print a fingerprint on the server, to compare with the prompt:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

- Remove a stale entry after a rebuild:

```bash
ssh-keygen -R 192.168.10.20
```

- A shortcut in `~/.ssh/config`:

```text
Host app01
    HostName 192.168.10.20
    User admin
    Port 22
```

### Common mistakes
- Typing "yes" at the first prompt without checking the fingerprint.
- Setting `StrictHostKeyChecking no` to silence the warning. This removes protection against impersonation.
- Deleting all of `known_hosts` instead of the one stale line.
- Forgetting the user name, so SSH tries your local user name.

### Key terms
- **Fingerprint**: a short hash that identifies a key.
- **known_hosts**: the file of server keys a user has accepted.
- **Host key warning**: the alert shown when a server's key has changed.
- **~/.ssh/config**: the per-user client configuration file.
- **ssh-keygen**: the tool that creates and inspects keys.

## Lesson 3: Copying files: scp, sftp, rsync

SSH carries more than a shell. The same channel moves files.

### Key ideas
- `scp` copies files over SSH with syntax like `cp`: `scp file user@host:/path/`. Use `-r` for directories and `-P` (capital) for the port. The OpenSSH project now describes the old `scp` protocol as outdated, and recent versions run `scp` over the SFTP protocol by default.
- `sftp` is an interactive file transfer client. Commands include `ls`, `cd`, `get`, `put`, `mget` and `exit`. Prefix a command with `l`, such as `lls` or `lcd`, to act on the local side.
- `rsync` transfers only the differences, so it is the best choice for large trees and repeated copies. It needs to be installed on both ends and uses SSH as the transport: `rsync -avz -e ssh`.
- Common `rsync` options: `-a` (archive, which keeps permissions, times and links), `-v` (verbose), `-z` (compress), `-n` (dry run) and `--progress`.
- A trailing slash matters in `rsync`. `src/` copies the **contents** of `src`, and `src` copies the directory itself.
- `--delete` makes the destination mirror the source, removing extra files. Always test it with `-n` first.
- File ownership on the destination is set by the account used to connect, unless you transfer as root.
- A remote path is written `host:path`. A relative path is relative to the remote user's home directory.

### In practice
- Copy a file up and a directory down:

```bash
scp report.txt admin@192.168.10.20:/tmp/
scp -r admin@192.168.10.20:/var/log/app ./app-logs
```

- An interactive session:

```bash
sftp admin@192.168.10.20
```

- A safe preview, then the real synchronisation:

```bash
rsync -avzn /srv/data/ admin@192.168.10.20:/srv/data/
rsync -avz /srv/data/ admin@192.168.10.20:/srv/data/
```

### Common mistakes
- Using `-p` with `scp` for the port. It preserves times; the port is `-P`.
- Getting the `rsync` trailing slash wrong and creating a nested directory.
- Running `rsync --delete` without a dry run first.
- Forgetting the colon, which creates a local file with the name `user@host`.

### Key terms
- **scp**: secure copy of files over SSH.
- **sftp**: an interactive file transfer tool over SSH.
- **rsync**: a tool that copies only the differences between two locations.
- **Dry run**: showing what would change without changing it.
- **Archive mode**: the `-a` option that preserves file attributes.

## Lesson 4: Port forwarding and jump hosts

SSH can carry other traffic inside its encrypted channel and can reach machines that are not directly reachable.

{{visual:ssh-key-exchange-tunnel}}

### Key ideas
- **Local forwarding** (`-L`) opens a port on your machine and sends it through the server to a destination: `-L 8080:internal.example.com:80`. Browsing to `localhost:8080` then reaches that internal web server.
- **Remote forwarding** (`-R`) does the reverse, opening a port on the server that connects back through your session. Use it with care, since it exposes your machine.
- **Dynamic forwarding** (`-D 1080`) creates a SOCKS proxy that sends whatever the client asks through the SSH server.
- By default, forwarded ports bind only to the loopback address. Binding to all addresses needs the `GatewayPorts` setting and is rarely wise.
- A **jump host** (or bastion) is a hardened server that is the only machine exposed from a private network. `ssh -J bastion.example.com admin@10.0.1.5` connects through it in one command. The `ProxyJump` option does the same in `~/.ssh/config`.
- The session to the final host is encrypted from your machine to that host, so the jump host cannot read it.
- `-N` means no remote command and `-f` sends SSH to the background, which is usual for tunnels.
- `AllowTcpForwarding` in `sshd_config` can disable forwarding. Many hardened servers do.

### In practice
- Reach an internal web server from your workstation:

```bash
ssh -N -L 8080:10.0.1.20:80 admin@bastion.example.com
```

- Connect to a private server through the bastion:

```bash
ssh -J admin@bastion.example.com admin@10.0.1.5
```

- The same set up in `~/.ssh/config`:

```text
Host private-db
    HostName 10.0.1.5
    User admin
    ProxyJump admin@bastion.example.com
```

### Common mistakes
- Swapping the order of the two sides of `-L`: local port first, then destination host and port.
- Leaving a forward bound to all addresses.
- Treating a jump host as a place to store keys or work. It should only pass traffic.
- Forgetting that the destination host in `-L` is resolved **from the server**, not from your machine.

### Key terms
- **Local forward**: a local port that leads to a remote destination.
- **Remote forward**: a server port that leads back to the client side.
- **SOCKS proxy**: a general-purpose proxy created by `-D`.
- **Jump host (bastion)**: a server used to reach a private network.
- **ProxyJump**: the option that connects through a jump host.

## Lesson 5: Troubleshooting connections

Most SSH problems fall into four groups: the network, the service, the host key and authentication. Work through them in order.

### Key ideas
- Start with `ssh -v user@host`. Adding more `v` letters, such as `-vvv`, increases the detail. The output shows each stage: connecting, key exchange, host key check and authentication methods tried.
- **Connection timed out**: no reply at all. Check the address, routing and any firewall in the path, including the server's own.
- **Connection refused**: the host answered, but nothing is listening on that port. Check that `sshd` is running and which port it uses with `ss -tlnp`.
- **Permission denied (publickey,password)**: the server was reached, but authentication failed. Check the user name, the password or key, and whether the account is allowed.
- **Host key verification failed** or the changed-key warning: see lesson 2.
- On the server, the log shows the reason. Use `journalctl -u ssh` on Ubuntu or `journalctl -u sshd` on Red Hat systems, or read `/var/log/auth.log` on Debian and `/var/log/secure` on Red Hat.
- Settings that block users include `AllowUsers`, `DenyUsers`, `PermitRootLogin` and `PasswordAuthentication`. A locked account or an expired password also blocks login.
- `sshd -T` prints the effective server configuration. For a deeper test, run a second `sshd` in debug mode on another port with `sudo /usr/sbin/sshd -d -p 2222`, and connect to it.
- Keep a working session open while you change `sshd_config`, and test in a second window before closing the first.

### In practice
- Test reachability, then the service, then the client view:

```bash
nc -vz 192.168.10.20 22
ssh -v admin@192.168.10.20
```

- On the server, find the reason in the log:

```bash
sudo journalctl -u ssh -n 30
sudo sshd -T | grep -iE 'port|permitroot|passwordauth|allowusers'
```

- Check the service and firewall:

```bash
systemctl status ssh
sudo ss -tlnp | grep sshd
```

### Common mistakes
- Changing several settings at once, so you cannot tell which one broke access.
- Reading "refused" and "timed out" as the same problem.
- Closing the working session before testing a new one.
- Not reading the server log, which almost always states the reason.

### Key terms
- **Verbose mode**: the `-v` option that prints connection details.
- **Connection refused**: a response meaning no service listens on the port.
- **Timeout**: no response from the destination.
- **sshd -T**: prints the settings sshd is actually using.
- **auth log**: the log file that records login attempts.
