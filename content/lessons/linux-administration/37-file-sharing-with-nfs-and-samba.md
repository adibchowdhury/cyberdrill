# Module 37: File Sharing with NFS and Samba

Teams share files, and a Linux server is often where the shared folder lives. This module follows one example: the human resources team keeps its documents in `/srv/hr` on a server called files01 (192.168.10.5). Linux servers in the office must read and write that folder, and so must the HR staff on Windows laptops. You learn the two protocols that cover almost every case, **NFS** and **SMB**, then export the folder with NFS, mount it on a client, share it with Samba, and finally secure the result and find out why a share is not working.

## Lesson 1: Sharing models: NFS and SMB

A network file share lets a client use a folder that physically lives on another machine as if it were local. Without one, the HR team would email documents around or keep copies on every machine, and nobody would know which copy is current. With one, there is a single copy on files01, and every authorised machine sees the same files. By the end of this lesson you can explain how the two common sharing protocols differ, decide which one a situation needs, and name the ports and the identity rules that matter later when you configure them.

### One folder, two ways to reach it

Think of files01 as the owner of the data. A client never takes over the disk. Instead, the client sends requests across the network: open this file, read these bytes, write these bytes, list this folder. The server checks each request, performs it on its own file system and sends back the result. A protocol is the agreed format for those requests and answers. Linux and Unix systems use **NFS**, the Network File System. Windows uses **SMB**, Server Message Block, which is what is happening whenever someone types a path such as `\\files01\hr` into Explorer. Older documents and the Linux kernel module call SMB by the name **CIFS**, which was originally a particular version of the protocol. Current clients speak SMB versions 2 and 3, but the module name `cifs` has stuck.

The server side differs too. The Linux kernel contains an NFS server, so exporting a folder needs only a package of helper tools and a text file. Linux does not contain an SMB server, so you install **Samba**, a separate program that implements SMB for Linux. Samba is not a Windows server, but to a Windows client it behaves like one.

### How the client sees the share

With NFS, the client **mounts** the remote directory: it attaches it to a directory of its own, called the mount point, in the same way you attach a local disk. After that, `ls`, `cp`, `grep` and every other program work on it, and none of them know the files are remote. This is why NFS feels natural between Linux machines: the share becomes part of the normal directory tree.

SMB can be mounted on Linux as well, using the `cifs` kernel client from the `cifs-utils` package, and the Samba package includes `smbclient`, an FTP-like tool for browsing a share without mounting it. Windows clients simply map the share to a drive letter or open its path. macOS also speaks SMB. This leads to a practical rule: between Linux machines, use NFS; as soon as a Windows or macOS client is involved, use Samba. The same folder can be offered by both services at once, which is what you build in this module. Windows can run an NFS client as an optional feature, but it is not set up on a normal desktop, so you should not plan around it.

### Who is the user?

The two protocols answer the question "who is asking?" very differently, and most share problems trace back to this difference.

Ordinary NFS (security mode `sec=sys`) does no login at all. The client simply reports the **numeric user ID (UID)** and group IDs of the process making the request, and the server believes it. So if alice is UID 1001 on her workstation and the file's owner on files01 is UID 1001, alice owns the file, even if on files01 UID 1001 belongs to someone named bob. Names do not travel; numbers do. For that reason, machines that share files over NFS need the same UIDs and GIDs for the same people, which large sites arrange with a central directory service. NFS can use Kerberos for real authentication, but that is a separate setup this module does not cover. The consequence is that plain NFS should only be offered to networks and hosts you trust.

SMB makes the user prove who they are. The client sends a username and password, and Samba checks them against its own password database before it allows anything. Once Samba has accepted alice, it performs the file operations as the Linux user alice, so the file system's ordinary permissions apply to her. In both protocols the server remains in charge: if a folder is `chmod 770` and belongs to group hr, a user outside hr is refused whatever the share configuration says.

### Ports and the firewall

Knowing the ports lets you open exactly what is needed and test the path. NFS version 4, the version you should use, needs only **TCP port 2049**. NFS version 3 uses additional helper services (`rpcbind` on port 111 and `mountd` on a variable port), which is why older how-to guides list many ports. SMB needs **TCP port 445**. Samba can also use TCP 139 and UDP 137 and 138 for the old NetBIOS name and session services, which modern Windows clients do not require.

The firewall is therefore a decision about which networks may reach those ports. If only the office network 192.168.10.0/24 needs the share, allow only that network, rather than every address that can reach the server.

### In practice

- Check what a server already offers before you change anything. `showmount -e` asks an NFS server for its export list (it relies on the `mountd` service, so a server running only NFSv4 may not answer it). `smbclient -L` lists the SMB shares:

```bash
showmount -e files01
smbclient -L //files01 -U alice
```

- See what is already mounted from the network on a client. `findmnt` shows mounts as a tree, and `-t` filters by file system type:

```bash
findmnt -t nfs,nfs4,cifs
```

- Compare IDs for the same person on two machines. If the numbers differ, NFS ownership will look wrong:

```bash
id alice
```

### Common mistakes

- Exporting a folder with NFS and then being surprised that a user is refused or sees files owned by a number: the UID differs between client and server.
- Offering NFS to Windows desktops, or running SMB between Linux-only servers when NFS would be simpler.
- Assuming the share settings are the only protection: the permissions on the underlying folder always apply too.
- Opening the firewall to every address when only one subnet needs the share.

### Key ideas

- **NFS** is the Unix and Linux file sharing protocol. The client mounts a remote directory and ordinary tools work on it.
- **SMB** is the protocol behind `\\server\share` paths. **Samba** is the Linux server for it, and the `cifs` kernel client mounts SMB shares.
- Linux to Linux: NFS. Anything with Windows or macOS clients: Samba. One folder can be shared both ways.
- NFSv4 uses TCP 2049, SMB uses TCP 445.
- Plain NFS trusts the numeric UID and GID the client sends, so IDs must match. SMB asks for a username and password.
- The server's file permissions apply to every request.

### Key terms

- **NFS**: the Unix and Linux network file system protocol.
- **SMB**: the Windows file and printer sharing protocol.
- **Samba**: the Linux server software that provides SMB shares.
- **Export**: a directory an NFS server offers to clients.
- **Share**: a folder offered over SMB under a name.
- **UID**: the numeric user ID that identifies a user to the kernel.

## Lesson 2: Exporting with NFS

The HR team wants `/srv/hr` on files01 available to the Linux servers on the office network. In this lesson you turn that folder into an NFS export, decide who may use it and with what rights, and learn why one misplaced space in the configuration file can open it to the whole world. By the end you can install the NFS server, write an export line, apply it, and check what is really being offered.

### What an export is and where it is listed

An **export** is a directory that the NFS server offers to clients. The server has no list of shares inside a graphical tool; it reads a plain text file, `/etc/exports`, with one export per line. Each line starts with the directory, followed by one or more clients, each with its options in brackets:

```text
/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check)
```

This says: the directory `/srv/hr` is offered to every host in the network 192.168.10.0/24, read-write, with the options `sync` and `no_subtree_check`. A client can be a single host name or address, a network in CIDR form such as the one above, a wildcard like `*.example.com`, or `*` for everybody. Use `*` rarely, because it means every machine that can reach the server.

### The space that changes everything

Look at the line again and notice there is **no space** between the client and the opening bracket. The file treats a space as the separator between clients, so these two lines mean very different things:

```text
/srv/hr 192.168.10.0/24(rw)
/srv/hr 192.168.10.0/24 (rw)
```

The first gives the subnet read-write access. The second gives the subnet the default options, which is read-only, and then gives **every other host** read-write access, because `(rw)` on its own is a client entry that matches everyone. This is one of the most dangerous typing mistakes in NFS, and it is why you always check the result with `exportfs -v` after changing the file.

### Options that matter

The options after the client decide how requests are handled. `rw` and `ro` choose read-write or read-only. `sync` makes the server reply to a write only after the data has reached stable storage; the opposite, `async`, is faster but can lose data the client thought was saved if the server crashes, so keep `sync` for anything you care about. `no_subtree_check` turns off a check of whether each requested file is inside the exported subtree. That check causes trouble when files are renamed while a client has them open, and the manual page says that is why leaving it off has been the default since nfs-utils 1.1.0: subtree checking tends to cause more problems than it is worth.

Three options control the powerful root user. When the client's root user writes to an export, the server by default applies **`root_squash`**: it maps requests from UID 0 to the unprivileged user `nobody`, so that root on a client machine cannot act as the owner of everything on the server. `no_root_squash` removes that protection, and should be used only when you completely trust every client allowed in. `all_squash` goes further and maps every user, not just root, to the anonymous user, which suits a public read-only folder.

To see squashing at work, imagine root on app01 creating a file in the mounted export with `touch /mnt/hr/report.txt`. On files01 that file is owned by `nobody` (user ID 65534 on most systems), not by root, because the server rewrote the identity before creating it. Root on app01 can also no longer read files that only root on files01 may read. This is the intended behaviour: the server does not let another machine's administrator become its own. Ordinary users are not squashed, so alice with UID 1001 on app01 creates files owned by UID 1001 on files01, which is why matching IDs matter.

### Installing the server and applying the export

The package that provides the server differs by family. On Debian and Ubuntu install `nfs-kernel-server`. On RHEL, Rocky Linux and AlmaLinux install `nfs-utils`. The service is named `nfs-server` (Ubuntu also accepts `nfs-kernel-server` as an alias). After you edit `/etc/exports`, you do not restart the service. Run `exportfs -ra`, which re-reads the file and makes the kernel's export table match it: `-r` re-exports everything and `-a` means all entries.

The exported directory must exist, and its normal ownership and permissions decide what a user can do inside it. NFS adds a layer of restriction on top of those permissions; it never grants more than the file system allows. If `/srv/hr` is owned by root with mode 755, then even a read-write export lets nobody except root write there.

Finally, the firewall must allow the client network to reach TCP 2049. On a firewalld system the predefined service `nfs` does that for NFSv4.

### In practice

- Create the folder, install the server and export it to the office subnet only:

```bash
sudo mkdir -p /srv/hr
sudo apt install nfs-kernel-server          # Debian, Ubuntu
# sudo dnf install nfs-utils                # RHEL family
echo '/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check)' | sudo tee -a /etc/exports
sudo exportfs -ra
sudo systemctl enable --now nfs-server
```

The `tee -a` appends the line to the file with root rights, which a plain `>>` redirection could not do under `sudo`.

- Show what is being exported and the options really in effect, including defaults such as `root_squash`:

```bash
sudo exportfs -v
```

- Allow NFS through firewalld, then reload the firewall:

```bash
sudo firewall-cmd --permanent --add-service=nfs
sudo firewall-cmd --reload
```

### Common mistakes

- Putting a space before the bracket in `/etc/exports`.
- Using `no_root_squash` to "make it work", which lets root on any allowed client act as root on the exported files.
- Editing `/etc/exports` and forgetting `exportfs -ra`, then wondering why nothing changed.
- Exporting to `*` with `rw`, so anyone who can reach the server can write.

### Key ideas

- An export is a directory listed in `/etc/exports` with its allowed clients and options.
- There is no space between a client and its opening bracket.
- `sync` is the safe choice. `root_squash` protects the server from a client's root user.
- `exportfs -ra` applies the file, and `exportfs -v` shows the result.
- Normal file permissions still decide what each user can do.

### Key terms

- **`/etc/exports`**: the file that lists NFS exports and their options.
- **`exportfs`**: the command that applies and shows exports.
- **`root_squash`**: the option that maps a client's root user to an unprivileged user.
- **`sync`**: the option that makes the server reply only after data is on disk.
- **CIDR notation**: a network written as an address and a prefix length, like 192.168.10.0/24.

## Lesson 3: Mounting NFS clients and autofs

The export exists, but the application server app01 cannot see the HR files until it mounts them. In this lesson you mount the export by hand, make the mount permanent, and then meet autofs, which mounts shares only while they are in use. By the end you can choose between those three approaches and avoid the mistakes that make a server hang at boot.

### Mounting by hand

A **mount** attaches a remote export to a directory on the client. First install the client tools: `nfs-common` on Debian and Ubuntu, `nfs-utils` on RHEL family systems. Then create an empty directory to serve as the **mount point** and mount the export by naming the server and the exported path, separated by a colon:

```bash
sudo mkdir -p /mnt/hr
sudo mount -t nfs4 files01:/srv/hr /mnt/hr
```

`-t nfs4` asks for NFS version 4 explicitly. Afterwards `df -h /mnt/hr` shows the server's disk space, and `ls /mnt/hr` lists its files. If the mount point already contained files, they are hidden for as long as the share is mounted, because the mount covers the directory. They return after `umount /mnt/hr`, so always mount on an empty directory.

### Making the mount permanent

A manual mount disappears at reboot. To bring it back automatically, add a line to `/etc/fstab`, the table of file systems mounted at boot:

```text
files01:/srv/hr  /mnt/hr  nfs4  rw,_netdev,nofail  0  0
```

The fields are the source, the mount point, the file system type, the options, and two numbers used by backup and file system check tools, both zero for a network share. Two options deserve attention. `_netdev` tells the system the mount needs the network, so it is attempted only after the network is up. `nofail` means that if the server does not answer, the boot carries on without the mount instead of stopping. Without these options, a client whose server is down can sit for minutes at boot, or drop into emergency mode. After editing `fstab`, test it without rebooting by running `sudo mount -a`, which mounts everything listed that is not mounted yet and reports errors.

### Hard and soft mounts

Imagine files01 reboots while app01 is writing a report to the share. The client then has to choose what to do with requests that get no answer. With a **hard** mount, the default, it keeps retrying until the server returns, so the program waits and then carries on as if nothing happened. With a **soft** mount, the client gives up after a timeout and returns an error to the program. That sounds friendlier, but a program may treat the error as the end of a successful write, and data can be silently lost or corrupted. The NFS manual page warns about this. Use hard mounts for data you care about, and keep soft mounts for read-only, replaceable data where a hang would be worse than an error.

### Mounting on demand with autofs

If a client uses many shares, or reaches servers that are not always running, permanent mounts become a burden. **autofs** is a service that mounts a share the first time something opens it, and unmounts it after a period of inactivity. It needs two files. The **master map**, `/etc/auto.master`, names a directory autofs will manage and the map file that describes it. The **map file** lists the shares under that directory, one per line, with a key (the subdirectory name), options and the source:

```text
# /etc/auto.master
/mnt/auto  /etc/auto.nfs  --timeout=60

# /etc/auto.nfs
hr  -fstype=nfs4,rw  files01:/srv/hr
```

Here, opening `/mnt/auto/hr` makes autofs mount `files01:/srv/hr` there, and after 60 seconds without use, it unmounts it again. One surprise catches many people: the `hr` directory does not exist until it is accessed, so `ls /mnt/auto` shows an empty directory. Access the full path, with `ls /mnt/auto/hr` or `cd`, to trigger the mount. Enable the service with `systemctl enable --now autofs`, and restart or reload it after changing the maps.

What happens when the server is unreachable is worth knowing before it happens. A program that touches a hard-mounted share while files01 is down does not fail; it stops and waits, and `ps` shows it in uninterruptible sleep (state `D`), stuck until the server answers or you detach the mount. Commands such as `df` can hang the same way. When the server returns, everything resumes. If it will not return, a lazy unmount with `umount -l /mnt/hr` detaches the mount point so the system is usable again. An alternative to autofs on systemd systems is to add `x-systemd.automount` to the options in `/etc/fstab`, which makes systemd mount that one share on first access.

### In practice

- Mount by hand, then confirm the mount really is NFS and see its options:

```bash
sudo mount -t nfs4 files01:/srv/hr /mnt/hr
findmnt /mnt/hr
```

- Test a new `fstab` line safely before rebooting:

```bash
sudo mount -a
```

- Trigger and watch an autofs mount:

```bash
sudo systemctl enable --now autofs
ls /mnt/auto/hr
findmnt /mnt/auto/hr
```

### Common mistakes

- Adding an NFS line to `/etc/fstab` without `_netdev` or `nofail`, then having a slow or stuck boot when the server is down.
- Mounting over a directory that already holds files, which hides them.
- Using a soft mount for important data.
- Testing autofs with `ls /mnt/auto` and concluding it is broken, when the share is mounted only when its own path is opened.

### Key ideas

- A client mounts `server:/exported/path` on an empty local directory.
- Use `nfs-common` (Debian, Ubuntu) or `nfs-utils` (RHEL family) on clients.
- Permanent mounts go in `/etc/fstab`, with `_netdev` and usually `nofail`. Test with `mount -a`.
- Hard mounts retry and are the safe default; soft mounts return errors and can lose data.
- autofs mounts on first access and unmounts after the timeout, using a master map and a map file.

### Key terms

- **Mount point**: the local directory a remote share appears in.
- **`_netdev`**: an fstab option that marks a mount as needing the network.
- **Hard and soft mount**: whether the client keeps retrying or gives up when the server does not answer.
- **autofs**: the service that mounts shares on demand.
- **Map file**: the autofs file that lists the shares under a managed directory.

## Lesson 4: Samba basics

The HR laptops run Windows, so NFS will not do. They need to open `\\files01\hr` and sign in. In this lesson you configure Samba to share the same folder, with real user accounts and a group controlling who may enter. You learn how `smb.conf` is organised, why Samba has its own passwords, how to check the file before using it, and how to connect from a client.

### Preparing the folder first

Samba serves files, but the Linux file system still decides what each user can do. So prepare the folder before you write any Samba setting. Create a group for the team, give the folder to that group and add the users who need it:

```bash
sudo groupadd hr
sudo mkdir -p /srv/hr
sudo chgrp hr /srv/hr
sudo chmod 2770 /srv/hr
sudo usermod -aG hr alice
```

Mode `2770` has two parts you met earlier in the course. The `770` gives the owner and the group full access and everyone else none. The leading `2` is the **setgid** bit on a directory: new files created inside inherit the folder's group, `hr`, instead of the creator's own group, so colleagues can open each other's files. Group changes take effect at a user's next login, because a running session keeps the groups it started with.

### How smb.conf is organised

Install the `samba` package. The main configuration file is `/etc/samba/smb.conf`. It is divided into sections with names in square brackets. The `[global]` section holds settings for the whole server, such as the workgroup name. Each other section defines one **share**, and the section name is the name clients type, so `[hr]` is reached as `\\files01\hr`. A minimal share looks like this:

```ini
[hr]
   path = /srv/hr
   read only = no
   valid users = @hr
   hosts allow = 192.168.10.0/24
```

`path` is the folder to offer. Shares are read-only by default, so `read only = no` allows writing. `valid users` limits who may connect, and a name beginning with `@` means "members of this Linux group". `hosts allow` limits the client addresses. Add the section at the end of `smb.conf`, and keep the global settings that your distribution ships.

One more pair of settings keeps a shared folder usable. When a Windows user saves a new file, Samba chooses its Linux permission bits using `create mask`, whose default is 0744, and `directory mask`, default 0755. Those defaults give the group no write access, so a colleague in hr could open alice's new file but not change it, even though the folder itself is `2770`. For a team folder, add `create mask = 0660` and `directory mask = 2770` to the share, and `force group = hr` if the files must always belong to that group whatever the creator's own group is.

### Why Samba has its own passwords

Windows clients authenticate with a password hash format that Linux's `/etc/shadow` does not store, so Samba keeps its own password database. The consequence matters in practice: every SMB user must exist twice. First the user needs a Linux account, because Samba performs file operations as that user. Then you add the user to Samba's database with `smbpasswd -a alice`, which prompts for a password. That password can differ from alice's Linux login password. Users who only need file access and never log in to the server can have an account with no login shell, for example one created with `useradd -M -s /usr/sbin/nologin`.

### Checking and starting the service

Before you restart anything, run **`testparm`**. It reads `smb.conf`, reports syntax errors and unknown settings, and prints the configuration Samba will really use, including defaults. A typo found here costs nothing; the same typo found after a restart can stop the file server for everybody.

The service name depends on the family: `smb` on the RHEL family and `smbd` on Debian and Ubuntu. Restart it after each change to the configuration, and allow the service through the firewall before testing from another machine.

Samba chooses which SMB protocol versions it accepts, and current releases refuse the old SMB1 dialect by default. This is a safety feature, because SMB1 is obsolete and has known serious weaknesses; recent Windows versions also leave it off. If a very old device cannot connect, the right fix is replacing the device, not enabling SMB1 on your server. You can see the settings Samba is using with `testparm -v`, which prints every value including the defaults that you never wrote in the file.

### Connecting from a client

A Windows client opens `\\files01\hr` in Explorer and types the Samba username and password. From Linux, `smbclient //files01/hr -U alice` gives an interactive prompt for listing and copying files without mounting. To mount the share like a disk, install `cifs-utils` and use the `cifs` file system:

```bash
sudo mount -t cifs //files01/hr /mnt/hr -o credentials=/root/.hrcreds,uid=1001
```

The file named by `credentials=` holds two lines, `username=alice` and `password=...`, and should have mode `600` so only root can read it. The `uid=1001` option makes the files appear as owned by that local user when the server gives the client no ownership information; without it the owner shows as root (UID 0).

### In practice

- Check the configuration, add alice to Samba, start the service:

```bash
testparm
sudo smbpasswd -a alice
sudo systemctl enable --now smb      # smbd on Debian and Ubuntu
sudo systemctl restart smb
```

- List the Samba users that exist, to confirm alice was added:

```bash
sudo pdbedit -L
```

- Test from a Linux client before asking Windows users to try:

```bash
smbclient //files01/hr -U alice
```

### Common mistakes

- Running `smbpasswd -a` for a user who has no Linux account, which fails.
- Adding a user to the `hr` group and expecting an already open session to notice it.
- Skipping `testparm` and restarting with a typo in `smb.conf`.
- Typing the password on a `mount` command line, where it is kept in shell history. Use a credentials file with mode `600`.

### Key ideas

- Prepare the Linux folder first: group owner, mode `2770` for shared group work.
- `smb.conf` has `[global]` and one section per share. `path`, `read only`, `valid users` and `hosts allow` are the basic share settings.
- Samba has its own password database: create the Linux user, then `smbpasswd -a`.
- Always run `testparm` before restarting.
- The service is `smb` on the RHEL family and `smbd` on Debian and Ubuntu.
- Windows uses `\\files01\hr`; Linux uses `smbclient` or a `cifs` mount.

### Key terms

- **`smb.conf`**: the Samba configuration file.
- **`testparm`**: the command that checks `smb.conf`.
- **`smbpasswd`**: the command that manages Samba's own passwords.
- **cifs**: the Linux kernel client for SMB shares.
- **setgid directory**: a directory whose new files inherit its group.

## Lesson 5: Share security and troubleshooting

A share that works for you can still be too open, or be blocked by a layer you never configured. Both NFS and Samba pass through the same series of checks, and every report of "I cannot open the share" is a failure at one of them. In this lesson you learn what those layers are, how to restrict a share at each one, and how to work through them in order so you find the failing layer quickly.

### Layers of protection

Picture a request from a client reaching files01. It first has to cross the network, then get past the firewall, then reach a running service, then be accepted by that service's own rules, then satisfy the Linux file permissions, and on some systems finally pass SELinux. Each layer can say no, and each is a place to be restrictive.

At the service layer, Samba uses `valid users` to say **who** may connect and `hosts allow` to say **from where**. NFS uses the client list in `/etc/exports` to say from where, and the UIDs of users to decide who. At the file layer, ordinary permissions apply. If the folder is `2770` and belongs to group hr, someone outside hr is refused whatever the share says. Give the folder the least permissive mode that works, and use groups rather than making it world-writable.

At the firewall, allow the protocol only from the networks that need it. On firewalld, the services are named `nfs` and `samba`; the `--add-source` or zone settings limit them to a subnet. On Ubuntu with `ufw`, name the subnet in the rule, for example `sudo ufw allow from 192.168.10.0/24 to any port 445 proto tcp`, rather than opening the port to everybody.

### SELinux on the Red Hat family

SELinux labels every file and process, and allows an access only if policy permits that label pair. A Samba server may only serve files labelled for sharing. A folder created under `/srv` has a default label that Samba is not allowed to read or write, so a perfect `smb.conf` and perfect permissions can still give "access denied". The label for folders Samba may serve is `samba_share_t`. You assign it with `semanage fcontext`, which records the rule, and apply it with `restorecon`, which relabels the files to match the rule:

```bash
sudo semanage fcontext -a -t samba_share_t "/srv/hr(/.*)?"
sudo restorecon -Rv /srv/hr
```

The pattern means "the folder and everything below it". SELinux also has Samba booleans, on/off switches that widen what Samba may touch; `getsebool -a | grep samba` lists them, and `setsebool -P name 1` turns one on for good. A boolean is broader than a correct label, so turn one on only knowingly. The right response to an SELinux denial is a correct label, never `setenforce 0` and forgetting it.

### Working in order

When a user reports that the share does not work, resist changing settings at random. Move up the stack, and stop at the first layer that fails.

1. Can the client reach the server? `ping -c 2 files01` and a name lookup answer this.
2. Is the service running on the server? `systemctl status smb` or `nfs-server`.
3. Is the port reachable from the client? `nc -vz files01 445` for SMB or `nc -vz files01 2049` for NFS. A timeout means a firewall or routing problem. A "refused" means nothing is listening.
4. Is the share visible? `smbclient -L //files01 -U alice` or `showmount -e files01`.
5. Does the user pass the service's rules? Check `valid users`, `hosts allow` and the export's client list.
6. Do the file permissions allow it? Compare `ls -ld /srv/hr` with the user's groups from `id`.
7. Last, SELinux.

Error messages point at layers. `mount.nfs: access denied by server while mounting` means the export list does not include this client. `mount.nfs: Connection timed out` usually means a firewall. In Samba, `NT_STATUS_LOGON_FAILURE` is a wrong username or password, `NT_STATUS_BAD_NETWORK_NAME` is a share name that does not exist, and `NT_STATUS_ACCESS_DENIED` is a rule or permission refusal.

### Reading the logs

Samba writes logs under `/var/log/samba/`, one file per client or service, such as `log.smbd`. NFS server messages go to the systemd journal: `journalctl -u nfs-server`. For an SELinux denial, search the audit log: `sudo ausearch -m avc -ts recent`. Always test from a real client on the correct network, not from files01 itself, because testing on the server skips the network, the firewall and the host restrictions, which are exactly the layers that fail most often.

For NFS problems on the client, two more commands help. `nfsstat -m` prints every NFS mount with the options actually negotiated, such as the protocol version and whether the mount is hard or soft, which settles arguments about what the client really did. `rpcinfo -p files01` asks the server which RPC services it has registered, which matters mainly when a client is forced to use NFS version 3.

A worked example ties the layers together. Alice on a Windows laptop reports "Access denied" when she opens `\\files01\hr`. The error comes after she was asked for a password, so the network, firewall and service layers are fine and the password was accepted. That leaves the rules. You check that she is in the hr group with `id alice`, find that she was added this morning, and ask her to sign out of Windows and sign in again so the new group reaches Samba. Had she been in the group, the next check would have been `ls -ld /srv/hr` for the mode, then SELinux. Working in order meant three quick commands instead of an hour of guessing.

### In practice

- See who is connected to Samba and which exports NFS is offering:

```bash
sudo smbstatus
sudo exportfs -v
```

- Open Samba in firewalld:

```bash
sudo firewall-cmd --permanent --add-service=samba
sudo firewall-cmd --reload
```

- Look for a recent SELinux denial, then correct the label rather than disabling SELinux:

```bash
sudo ausearch -m avc -ts recent
sudo restorecon -Rv /srv/hr
```

### Common mistakes

- Disabling SELinux or the firewall to "see if that is the problem" and leaving it off.
- Changing share settings but not folder permissions, or the reverse.
- Forgetting that NFS UIDs must match, so files appear owned by a number on the client.
- Declaring "it works" after testing on the server instead of from a real client on the right network.

### Key ideas

- A request passes the network, firewall, service rules, file permissions and, on RHEL systems, SELinux. Any layer can refuse.
- Restrict by group and by network at each layer; give folders the least permissive mode that works.
- SELinux needs the `samba_share_t` label on shared folders: `semanage fcontext`, then `restorecon`.
- Troubleshoot in order, from the client, and let the error message point to the layer.
- Logs: `/var/log/samba/`, `journalctl -u nfs-server`, `ausearch -m avc`.

### Key terms

- **`valid users`**: the Samba setting that limits who may connect to a share.
- **`samba_share_t`**: the SELinux label for folders Samba may serve.
- **`restorecon`**: the command that applies the correct SELinux labels.
- **AVC**: the audit message that records an access SELinux denied.
- **Layered troubleshooting**: checking network, firewall, service, share, permissions and SELinux in order.
