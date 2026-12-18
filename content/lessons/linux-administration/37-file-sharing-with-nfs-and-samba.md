# Module 37: File Sharing with NFS and Samba

Teams share files, and a Linux server is often where the shared folder lives. Linux machines usually share with each other over **NFS**, and Windows machines reach Linux over **SMB**, which Linux serves with **Samba**. This module explains the two models, shows how to export a folder with NFS and mount it on a client, how to set up a basic Samba share, and how to secure and troubleshoot both.

## Lesson 1: Sharing models: NFS and SMB

A network file share lets a client use a folder that lives on another machine as if it were local. Two protocols cover almost every case.

### Key ideas
- **NFS** (Network File System) is the native file-sharing protocol of Unix and Linux. The client mounts a remote directory into its own tree, and ordinary tools such as `ls`, `cp` and `vim` work on it.
- **SMB** (Server Message Block, also called CIFS in older documents) is the protocol Windows uses for `\\server\share` paths. On Linux, **Samba** is the server that speaks SMB, and the `cifs` kernel client mounts SMB shares.
- Rule of thumb: Linux to Linux, use NFS. Anything involving Windows or macOS clients, use Samba. A folder can be shared both ways at once, as the project in this module does.
- NFSv4 uses a single TCP port, **2049**. SMB uses TCP port **445**. Samba may also use ports 139 (NetBIOS session) and UDP 137 and 138 for older name services.
- The two protocols decide **who a user is** differently. NFS (in its common `sec=sys` mode) trusts the numeric **UID and GID** that the client sends, so users must have matching IDs on both machines. SMB asks the user to **authenticate** with a username and password that Samba checks.
- The server is the owner of the data. File permissions on the server's own filesystem still apply to every request, whatever the protocol.

### In practice
- Check what a server already offers before changing anything:

```bash
showmount -e nfs01          # NFS exports (needs the NFS client tools)
smbclient -L //files01 -U alice   # SMB shares (needs smbclient)
```

- See what is mounted from the network on a client:

```bash
findmnt -t nfs,nfs4,cifs
```

- Compare IDs for the same person on two machines. If they differ, NFS permissions will look wrong:

```bash
id alice
```

### Common mistakes
- Sharing a folder with NFS and then wondering why a user is refused: their UID differs between client and server.
- Using SMB for Linux-only servers when NFS would be simpler, or NFS for Windows desktops, which cannot use it in a standard setup.
- Forgetting that a share is only as protected as the permissions on the underlying folder.
- Opening the firewall for the whole network when only one subnet needs the share.

### Key terms
- **NFS**: the Unix and Linux network file system protocol.
- **SMB**: the Windows file and printer sharing protocol.
- **Samba**: the Linux server software that provides SMB shares.
- **Export**: a directory an NFS server offers to clients.
- **Share**: a folder offered over SMB under a name.

## Lesson 2: Exporting with NFS

An NFS server lists the directories it offers, and who may use them, in `/etc/exports`.

### Key ideas
- Install the server: the package is `nfs-kernel-server` on Debian and Ubuntu, and `nfs-utils` on RHEL, Rocky and AlmaLinux. The service is `nfs-server`.
- Each line of `/etc/exports` is a directory followed by one or more clients and, in brackets, their options: `/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check)`. There is **no space** between the client and the opening bracket. A space there changes the meaning, and the options then apply to everyone.
- Clients can be a single host, a name, a subnet in CIDR form, or `*` for everyone, which you should rarely use.
- Common options: `ro` or `rw` for read-only or read-write; `sync` to reply only after data is written to disk (the safe default); `no_subtree_check` to avoid a slow and fragile check; `root_squash` (the default) maps a client's root user to the unprivileged `nobody` user; `no_root_squash` turns that protection off; `all_squash` maps every user to an anonymous one.
- After editing the file, tell the server to re-read it with `exportfs -ra`. You do not need to restart the service.
- The exported directory must exist, and its ordinary permissions decide what users can do.

### In practice
- Create the folder, install the server and export to one subnet:

```bash
sudo mkdir -p /srv/hr
sudo apt install nfs-kernel-server        # Debian, Ubuntu
# sudo dnf install nfs-utils              # RHEL family
echo '/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check)' | sudo tee -a /etc/exports
sudo exportfs -ra
sudo systemctl enable --now nfs-server
```

- Show what is exported, with the options in effect:

```bash
sudo exportfs -v
```

- Open the firewall for NFSv4 on a firewalld system:

```bash
sudo firewall-cmd --permanent --add-service=nfs
sudo firewall-cmd --reload
```

### Common mistakes
- Putting a space before the bracket in `/etc/exports`.
- Using `no_root_squash` to "make it work", which lets root on any allowed client act as root on the files.
- Editing `/etc/exports` and forgetting `exportfs -ra`.
- Exporting to `*` with `rw`, so anyone who can reach the server can write.

### Key terms
- **`/etc/exports`**: the file that lists NFS exports and their options.
- **`exportfs`**: the command that applies and shows exports.
- **`root_squash`**: the option that maps a client's root user to an unprivileged user.
- **UID mapping**: how NFS decides which user owns a request.

## Lesson 3: Mounting NFS clients and autofs

A client reaches an export by mounting it, once by hand, at boot, or on demand.

### Key ideas
- Install the client tools: `nfs-common` on Debian and Ubuntu, `nfs-utils` on the Red Hat family.
- A mount command names the server and the exported path: `server:/path`. Use `-t nfs4` to request NFSv4 explicitly.
- A permanent mount belongs in `/etc/fstab`. Add `_netdev` so the system knows the mount needs the network, and consider `nofail` so a missing server does not stop the boot.
- A **hard** mount (the default) keeps retrying if the server goes away, so programs wait. A **soft** mount gives up and returns an error, which can corrupt data written in the meantime. Prefer hard for data you care about.
- **autofs** mounts a share the first time someone opens it and unmounts it after a period of inactivity. It suits many shares or servers that are not always up. The package is `autofs`.
- autofs uses a **master map** (`/etc/auto.master`) that says which directory it manages, and a **map file** that lists the shares under it.

### In practice
- Mount by hand and check:

```bash
sudo mkdir -p /mnt/hr
sudo mount -t nfs4 nfs01:/srv/hr /mnt/hr
df -h /mnt/hr
```

- A line in `/etc/fstab`:

```text
nfs01:/srv/hr  /mnt/hr  nfs4  rw,_netdev,nofail  0  0
```

- autofs: one line in `/etc/auto.master`, and one map file:

```text
# /etc/auto.master
/mnt/auto  /etc/auto.nfs  --timeout=60

# /etc/auto.nfs
hr  -fstype=nfs4,rw  nfs01:/srv/hr
```

```bash
sudo systemctl enable --now autofs
ls /mnt/auto/hr        # the first access triggers the mount
```

### Common mistakes
- Adding an NFS line to `/etc/fstab` without `_netdev` or `nofail`, then having a boot hang when the server is down.
- Mounting over a directory that already holds files: they are hidden until the share is unmounted.
- Using a soft mount for important data.
- Testing autofs with `ls /mnt/auto`, which shows nothing until a specific share path is opened.

### Key terms
- **Mount point**: the local directory a remote share appears in.
- **`_netdev`**: an fstab option that marks a mount as needing the network.
- **Hard and soft mount**: whether the client keeps retrying or gives up when the server does not answer.
- **autofs**: the service that mounts shares on demand.

## Lesson 4: Samba basics

Samba lets Linux serve folders to Windows clients by name, with real user accounts.

### Key ideas
- Install `samba`. The service is `smb` on the Red Hat family, and `smbd` on Debian and Ubuntu. The main configuration file is `/etc/samba/smb.conf`.
- `smb.conf` has a `[global]` section for server-wide settings and one section for each share, named in square brackets, such as `[hr]`.
- Useful share settings: `path` (the folder), `read only = no` (allow writes), `valid users` (who may connect; `@hr` means members of the Linux group `hr`), `browseable`, and `hosts allow` (limit by address).
- Samba keeps its **own password database**. Every SMB user must first exist as a Linux account, then be added with `smbpasswd -a`. The Samba password can differ from the Linux login password.
- Always check the file with **`testparm`** before restarting. It reports syntax errors and shows the settings Samba will really use.
- The share's folder must also be writable on the Linux side. A common pattern is a group-owned directory with the setgid bit, so new files keep the group.
- A Windows client opens the share as `\\files01\hr`. A Linux client can use `smbclient` to browse, or mount the share with the `cifs` file system from the `cifs-utils` package.

### In practice
- Prepare the folder and the group:

```bash
sudo groupadd hr
sudo mkdir -p /srv/hr
sudo chgrp hr /srv/hr
sudo chmod 2770 /srv/hr
sudo usermod -aG hr alice
```

- A share definition appended to `/etc/samba/smb.conf`:

```ini
[hr]
   path = /srv/hr
   read only = no
   valid users = @hr
   hosts allow = 192.168.10.0/24
```

- Check, add the user, and restart:

```bash
testparm
sudo smbpasswd -a alice
sudo systemctl enable --now smb      # smbd on Debian and Ubuntu
sudo systemctl restart smb
```

- Test from a Linux client, then mount it:

```bash
smbclient //files01/hr -U alice
sudo mount -t cifs //files01/hr /mnt/hr -o username=alice,uid=1000
```

### Common mistakes
- Running `smbpasswd -a` for a user who has no Linux account.
- Adding a user to the `hr` group and expecting an already open session to see it: group changes apply at the next login.
- Skipping `testparm` and restarting with a typo in `smb.conf`.
- Typing a password on a `mount` command line, where it is saved in shell history. Use a credentials file with mode `600` instead.

### Key terms
- **`smb.conf`**: the Samba configuration file.
- **`testparm`**: the command that checks `smb.conf`.
- **`smbpasswd`**: the command that manages Samba's own passwords.
- **cifs**: the Linux kernel client for SMB shares.

## Lesson 5: Share security and troubleshooting

A share that works for you can still be too open, or blocked by something you did not configure. Work from the lowest layer up.

### Key ideas
- **Restrict by group and network.** Permissions on the folder and `valid users` in Samba decide who. `hosts allow` in Samba and the client list in `/etc/exports` decide from where. The firewall is the last layer.
- Samba and NFS both obey the **Linux file permissions**. If the folder is `2770` and owned by group `hr`, someone outside `hr` is refused whatever the share says.
- **Firewall.** firewalld has services named `nfs` and `samba`. On Ubuntu with `ufw`, allow the ports from a named subnet, not from anywhere.
- **SELinux.** On RHEL-family systems, Samba cannot serve a directory unless its label allows it. `samba_share_t` is the label for shared folders, set with `semanage fcontext` and `restorecon`. The boolean `samba_export_all_rw` is a broader, quicker option that you should use knowingly.
- **Read the logs.** Samba writes to `/var/log/samba/`. NFS server messages go to the journal, which you read with `journalctl -u nfs-server`. For a denied action on SELinux, look for AVC messages with `ausearch -m avc -ts recent`.
- **Work in order:** can the client reach the server, is the service running, is the port open, is the share or export visible, are the permissions right, then SELinux.

### In practice
- A Samba share on an SELinux system:

```bash
sudo semanage fcontext -a -t samba_share_t "/srv/hr(/.*)?"
sudo restorecon -Rv /srv/hr
```

- Open the Samba service in firewalld, limited by zone as your policy requires:

```bash
sudo firewall-cmd --permanent --add-service=samba
sudo firewall-cmd --reload
```

- See who is connected to Samba and what is exported:

```bash
sudo smbstatus
sudo exportfs -v
```

- Check the first layers from a client:

```bash
ping -c 2 files01
nc -vz files01 445        # SMB
nc -vz nfs01 2049         # NFSv4
```

### Common mistakes
- Disabling SELinux or the firewall to "see if that is the problem" and leaving it off.
- Changing share settings but not folder permissions, or the reverse.
- Forgetting that NFS UIDs must match, so files appear owned by a number on the client.
- Reporting "it works" after testing from the server itself instead of from a real client on the right network.

### Key terms
- **`valid users`**: the Samba setting that limits who may connect to a share.
- **`samba_share_t`**: the SELinux label for folders Samba may serve.
- **`restorecon`**: the command that applies the correct SELinux labels.
- **Layered troubleshooting**: checking network, service, port, share, permissions and SELinux in order.
