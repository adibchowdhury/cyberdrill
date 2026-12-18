# Module 11: Special Permissions, umask and ACLs

The nine basic permission bits cover most situations, but real servers need more. Some programs must run with higher privileges than the person who starts them. Shared folders need to behave predictably. A single contractor may need access to one file without joining a group. In this module you learn the special bits (setuid, setgid and sticky), control the default mode of new files with `umask`, grant fine-grained access with POSIX ACLs, and audit a system for setuid files that should not be there. By the end you can explain why `passwd` works for ordinary users and find the files that could be abused.

## Lesson 1: setuid and setgid: what they do and risks

Normally a program runs with the identity of the user who starts it. The setuid and setgid bits change that for one file, which is powerful and risky.

### Key ideas
- On an executable file, the **setuid** bit makes the process run with the file owner's user ID. The **setgid** bit makes it run with the file's group ID.
- `/usr/bin/passwd` is the classic example. It is owned by root and has setuid set, so an ordinary user can run it and still update `/etc/shadow`, which only root can write.
- In `ls -l`, setuid shows as `s` in the owner execute position (`-rwsr-xr-x`) and setgid as `s` in the group execute position. A capital `S` means the bit is set but the execute bit is not, which is almost always a mistake.
- In octal, the special bits are a leading digit: `4` setuid, `2` setgid, `1` sticky. So `chmod 4755 file` sets setuid plus `rwxr-xr-x`. Symbolic form: `chmod u+s file` and `chmod g+s file`.
- Linux ignores setuid and setgid on interpreted scripts. Do not try to use them for shell scripts. Use `sudo` with a narrow rule instead (module 12).
- Every setuid-root program is attack surface. A bug in one can give an attacker root, so the number of them should stay small and known.
- The `nosuid` mount option makes a filesystem ignore setuid and setgid bits. It is commonly used on `/tmp`, removable media and upload areas.

### In practice
- Look at the setuid bit on a few common programs:

```bash
ls -l /usr/bin/passwd /usr/bin/sudo /usr/bin/mount
```

- Show the mode in octal and symbolic form:

```bash
stat -c '%A %a %U:%G %n' /usr/bin/passwd
```

- Set and remove setuid on a test copy, never on a system file:

```bash
cp /bin/true /tmp/testprog
chmod u+s /tmp/testprog && ls -l /tmp/testprog
chmod u-s /tmp/testprog
```

### Common mistakes
- Setting setuid on a script and expecting it to work. The kernel ignores it.
- Setting setuid root on a program to "make a permissions problem go away". Fix the ownership or group instead.
- Ignoring a capital `S`. It means the special bit has no effect and someone changed the mode carelessly.
- Running `chmod -R` with a numeric mode and accidentally clearing special bits you needed.

### Key terms
- **setuid**: the bit that runs an executable as its owner.
- **setgid**: the bit that runs an executable as its group, or makes a directory pass its group to new files.
- **Effective UID**: the user ID the system uses to check a running process's permissions.
- **nosuid**: a mount option that disables setuid and setgid on a filesystem.
- **Attack surface**: the set of places where a flaw could be exploited.

## Lesson 2: The sticky bit and /tmp

On a shared directory, `w` permission lets you delete anyone's files. The sticky bit fixes that, and it is why `/tmp` is safe for everyone to use.

### Key ideas
- Deleting or renaming a file is controlled by `w` and `x` on the **directory**, not by the file's own permissions.
- On a directory, the **sticky bit** restricts this: only the file's owner, the directory's owner or root can delete or rename entries.
- `/tmp` is mode `1777`: everyone may create files, and nobody may remove other people's. It displays as `drwxrwxrwt`, with `t` in the last position.
- Set it with `chmod +t dir` or `chmod 1777 dir`. A capital `T` means sticky is set without execute for other.
- The sticky bit does not stop someone changing a file they have `w` access to. It only controls removal and renaming.
- Use it on any world-writable or group-writable directory where several users add files, such as `/var/tmp`, upload spools and shared scratch folders.
- Combine it with setgid on a team folder: `chmod 3770 /srv/team` sets both and gives the group full access.

### In practice
- Check `/tmp` and `/var/tmp`:

```bash
ls -ld /tmp /var/tmp
```

- Create a shared drop box where users can add files but not delete each other's:

```bash
sudo mkdir /srv/dropbox
sudo chmod 1777 /srv/dropbox
ls -ld /srv/dropbox
```

- Find world-writable directories that are missing the sticky bit:

```bash
find / -xdev -type d -perm -0002 ! -perm -1000 2>/dev/null
```

### Common mistakes
- Making a directory `777` without sticky. Any user can then delete anyone else's files.
- Expecting sticky to protect a file's contents. It protects against deletion and renaming only.
- Setting sticky on a file. It has no useful effect on modern Linux.
- Forgetting that root ignores the sticky bit.

### Key terms
- **Sticky bit**: the directory bit that restricts deletion to owners and root.
- **World-writable**: writable by other, meaning every user.
- **Drop box**: a directory where users can add files but cannot remove others' files.
- **/tmp**: the shared temporary directory, mode `1777`.
- **Rename**: moving or renaming a file, controlled by the directory.

## Lesson 3: umask and default permissions

New files do not appear with random modes. The `umask` decides which permissions are removed from a new file or directory as it is created.

### Key ideas
- Programs ask for a starting mode: normally `666` (`rw-rw-rw-`) for files and `777` (`rwxrwxrwx`) for directories. The kernel removes the bits that are set in the umask.
- Files do not get execute permission from the umask. That is why a new text file is never executable.
- The umask is a mask applied bit by bit, not a number you subtract, though for common values it looks the same. With umask `022`, new files are `644` and directories `755`. With `027`, files are `640` and directories `750`. With `077`, files are `600` and directories `700`.
- Run `umask` to show the current value and `umask -S` for the symbolic form (`u=rwx,g=rx,o=rx`).
- The umask belongs to the shell or process and is inherited by its children. Changing it in one terminal does not affect others.
- The default differs between distributions and accounts. Many systems use `022`. Systems that give each user a private group often use `002`, because the group then contains only that user. Always check with `umask` rather than assuming.
- To make a change permanent, set it where the system sets it: a user's `~/.bashrc`, a file in `/etc/profile.d/`, `UMASK` in `/etc/login.defs`, or `UMask=` in a systemd service unit for a daemon.
- A directory with the setgid bit and a group-friendly umask is the usual recipe for a shared team folder.

### In practice
- Show the current umask in both forms:

```bash
umask
umask -S
```

- See how the umask changes new files in a throwaway shell:

```bash
( umask 077; touch private.txt; mkdir private.d; ls -ld private.txt private.d )
( umask 002; touch shared.txt; mkdir shared.d; ls -ld shared.txt shared.d )
```

- Set a stricter umask for one service in a systemd unit file:

```ini
[Service]
UMask=0027
```

### Common mistakes
- Treating the umask as the permissions to grant. It is the permissions to remove.
- Expecting a new file to be executable. Use `chmod` for that.
- Changing the umask in one session and expecting it to apply to a cron job or a service. They have their own.
- Setting `umask 000` on a shared server. New files become writable by everyone.

### Key terms
- **umask**: the mask of permission bits removed from new files and directories.
- **Default mode**: the mode a program asks for before the umask is applied.
- **User private group**: a group with the same name as a user, containing only that user.
- **/etc/login.defs**: the file that holds login defaults, including `UMASK`.
- **UMask=**: the systemd setting for a service's umask.

## Lesson 4: POSIX ACLs with getfacl and setfacl

Basic permissions give you one owner, one group and everyone else. When a single extra person or team needs access, an **access control list** (ACL) adds it without changing ownership.

### Key ideas
- A POSIX ACL adds extra entries to a file or directory: named users, named groups, a **mask**, and optional defaults.
- Common filesystems such as ext4 and XFS support ACLs on current distributions. The tools come from the `acl` package, which a minimal install may not include.
- `getfacl file` shows the ACL. `setfacl -m u:alice:rw file` adds or changes an entry for user alice. `setfacl -m g:auditors:r file` does the same for a group.
- `setfacl -x u:alice file` removes one entry and `setfacl -b file` removes all extended entries.
- A trailing `+` in `ls -l` output (`-rw-rw-r--+`) tells you the file has an ACL. Always check `getfacl` before assuming the mode tells the whole story.
- The **mask** sets the maximum permission for named users, named groups and the owning group. When an ACL exists, the group digit shown by `ls -l` is the mask, so `chmod g-w` can silently reduce what named entries can do. `getfacl` shows the result as `#effective:`.
- **Default ACLs** apply to a directory and are copied to new items inside it: `setfacl -m d:g:finance:rwx /srv/finance`. They are inherited by new files and subdirectories, and are how you keep access consistent.
- `-R` applies a change to a whole tree. Backups need ACL support: use `tar --acls`, `rsync -A` or `cp -a`, or the ACLs are lost.
- Use ACLs sparingly. Many admins prefer groups, because ACLs are easy to forget and harder to audit.

### In practice
- Give one user read and write access to one file, then confirm:

```bash
sudo setfacl -m u:alice:rw /srv/finance/budget.xlsx
getfacl /srv/finance/budget.xlsx
ls -l /srv/finance/budget.xlsx
```

- Give a group access to a directory and make new files inherit it:

```bash
sudo setfacl -R -m g:auditors:rX /srv/finance
sudo setfacl -m d:g:auditors:rX /srv/finance
getfacl /srv/finance
```

- Remove one entry, then all of them:

```bash
sudo setfacl -x u:alice /srv/finance/budget.xlsx
sudo setfacl -b /srv/finance/budget.xlsx
```

- Save ACLs before a change and restore them if needed:

```bash
cd /
sudo getfacl -R srv/finance > ~/finance-acl.txt
sudo setfacl --restore=$HOME/finance-acl.txt
```

`getfacl` strips the leading `/` from paths and saves them as `srv/finance/...`, so run both commands from `/`. The backup file lands in your home directory.

### Common mistakes
- Forgetting the default ACL, so new files do not get the access you granted to existing ones.
- Not noticing the mask limiting an entry. Check the `#effective:` comment.
- Missing the `+` in `ls -l` and thinking a file is private when an ACL grants access.
- Copying files with a tool that drops ACLs.
- Using ACLs where one group would do.

### Key terms
- **ACL**: an access control list, extra permission entries on a file or directory.
- **getfacl / setfacl**: the commands that show and change ACLs.
- **Mask**: the entry that limits the effective permissions of named entries.
- **Default ACL**: the ACL a directory hands to new items inside it.
- **Effective permissions**: the permissions that actually apply after the mask.

## Lesson 5: Auditing for unexpected setuid files

A setuid-root program that nobody remembers installing is a classic way for an attacker to keep or gain root. A routine audit finds them.

### Key ideas
- `find` can search by permission bits. `-perm -4000` matches files with setuid set (and any other bits), `-perm -2000` matches setgid, and `-perm /6000` matches either.
- Add `-type f` for regular files, `-xdev` to stay on one filesystem, and send errors to `/dev/null` to keep output readable. Run as root to read every directory.
- Expect a short list: programs such as `passwd`, `su`, `sudo`, `mount`, `umount`, `chsh` and `newgrp`. The exact set varies by distribution and by what is installed.
- Check whether a file belongs to an installed package. On Debian and Ubuntu use `dpkg -S /path`, on Red Hat family systems `rpm -qf /path`. A file owned by no package, or sitting in `/tmp`, `/home` or `/var/www`, deserves attention.
- Compare against a baseline. Save the list when the server is built, then `diff` it against a fresh run on a schedule. Anything new needs an explanation.
- Verify packaged files have not been altered: `rpm -V package` on Red Hat family systems, and `debsums` on Debian and Ubuntu where installed.
- Also look for other risky modes: world-writable files with `find / -xdev -type f -perm -0002`, and files with no owner using `-nouser -o -nogroup`.
- File **capabilities** are a narrower alternative to setuid, giving a program one specific privilege instead of full root. List them with `getcap -r / 2>/dev/null`.
- Remove the bit with `chmod u-s` only if you know what depends on it. For something unneeded, remove the package.

### In practice
- List setuid and setgid files on the root filesystem:

```bash
sudo find / -xdev -type f \( -perm -4000 -o -perm -2000 \) -ls 2>/dev/null
```

- Save a baseline and compare it later:

```bash
sudo find / -xdev -type f -perm /6000 2>/dev/null | sort > /root/suid-baseline.txt
sudo find / -xdev -type f -perm /6000 2>/dev/null | sort | diff /root/suid-baseline.txt -
```

- Ask which package owns a suspicious file:

```bash
dpkg -S /usr/bin/passwd      # Debian, Ubuntu
rpm -qf /usr/bin/passwd      # RHEL, Fedora
```

- Check for setuid files in places they should never be:

```bash
sudo find /tmp /home /var/www -type f -perm /6000 2>/dev/null
```

### Common mistakes
- Running the audit once and never again. The value is in the comparison over time.
- Removing setuid from a standard program such as `sudo` without checking, and breaking logins.
- Forgetting `-xdev` and scanning network mounts for hours.
- Treating every unknown file as malware, or every known name as safe. Check the package owner and the path.

### Key terms
- **Baseline**: a saved known-good list to compare against later.
- **find -perm**: the test that matches files by permission bits.
- **Capabilities**: fine-grained privileges that can be given to a program instead of full root.
- **Package owner**: the package that installed a file, found with `dpkg -S` or `rpm -qf`.
- **Audit**: a planned check that the system matches what you expect.

## Lesson 6: File capabilities with getcap and setcap

Root is really a bundle of separate powers: binding low ports, changing file owners, loading kernel modules, and more. Linux **capabilities** split that bundle into pieces, so a program can be given just the one it needs instead of the whole of root through setuid.

### Key ideas
- The kernel groups root's powers into named capabilities. Examples: `CAP_NET_BIND_SERVICE` (listen on a port below 1024), `CAP_NET_RAW` (raw sockets, as `ping` historically needed), `CAP_CHOWN` (change any file's owner) and `CAP_DAC_OVERRIDE` (ignore file permission checks). `man 7 capabilities` lists them all.
- A **file capability** is stored on the executable itself, in an extended attribute named `security.capability`. When anyone runs the file, the new process receives those capabilities and nothing else. No setuid bit is involved and the process does not become root.
- `setcap` sets them and `getcap` reads them. Both come from the `libcap2-bin` package on Debian and Ubuntu and from `libcap` on the Red Hat family. A minimal install may need it added.
- A capability set is written as `name=flags`. The flags that matter now: `p` (**permitted**, the capability may be used), `e` (**effective**, it is switched on when the program starts) and `i` (inheritable, rarely needed). `cap_net_bind_service=ep` is the common choice for a server that must listen on port 80 or 443.
- `getcap -r / 2>/dev/null` lists every file with a capability. This is the companion to the setuid audit in lesson 5: a file that quietly holds `cap_setuid` or `cap_dac_override` can be as dangerous as a setuid-root program.
- Capabilities attach to compiled programs. They have no effect on shell or Python scripts run through an interpreter, so do not try to use `setcap` on a script.
- The attribute is easy to lose. Writing to the file clears it, and copies, backups and archives drop it unless they preserve extended attributes (`cp -a`, `rsync -X`, `tar --xattrs`). A package upgrade replaces the file and normally sets its capabilities again from the package.
- A filesystem mounted `nosuid` ignores file capabilities as well as the setuid bit.
- Pick the narrowest capability that works. `CAP_SYS_ADMIN` is a catch-all that covers a huge range of operations and is close to giving the program root. Treat any request for it as a red flag.
- For a service started by systemd, prefer granting capabilities in the unit file, with `AmbientCapabilities=` and `CapabilityBoundingSet=`, over `setcap` on a binary. The setting then lives in a reviewed configuration file instead of hidden on one file.

### In practice
- Let a custom web service listen on port 443 without running it as root:

```bash
sudo setcap 'cap_net_bind_service=+ep' /usr/local/bin/inventory-api
getcap /usr/local/bin/inventory-api
```

The output looks like `/usr/local/bin/inventory-api cap_net_bind_service=ep`. Older versions of libcap print it as `cap_net_bind_service+ep`; both mean the same thing.

- Remove the capability when it is no longer needed:

```bash
sudo setcap -r /usr/local/bin/inventory-api
```

- Audit the whole system and save the result as a baseline, as you did for setuid files:

```bash
sudo getcap -r / 2>/dev/null | sort > /root/caps-baseline.txt
sudo getcap -r / 2>/dev/null | sort | diff /root/caps-baseline.txt -
```

- See what a running process actually holds:

```bash
getpcaps $(pidof inventory-api)
grep Cap /proc/$(pidof inventory-api)/status
```

`CapEff` in `/proc/<pid>/status` is the effective set, shown as a hexadecimal mask. `capsh --decode=<mask>` turns it into names.

- Check whether a capability survived a copy:

```bash
cp /usr/local/bin/inventory-api /tmp/inventory-api.copy
getcap /tmp/inventory-api.copy       # prints nothing: the capability was not copied
sudo cp --preserve=xattr /usr/local/bin/inventory-api /tmp/inventory-api.copy
```

### Common mistakes
- Giving a program `cap_sys_admin` or a long list of capabilities "to make it work" instead of finding the one it needs.
- Using `setcap` on a script and wondering why nothing changes.
- Forgetting the `e` flag, so the capability is permitted but never switched on and the program still fails with "permission denied".
- Losing the capability after a rebuild, restore or copy, and not having it written down anywhere.
- Auditing only setuid files and never looking at `getcap -r`.

### Key terms
- **Capability**: one named piece of root's power, such as `CAP_NET_BIND_SERVICE`.
- **File capability**: a capability stored on an executable file that its process receives when it runs.
- **Permitted / effective**: the capabilities a process may use, and the ones switched on now.
- **getcap / setcap**: the commands that read and set file capabilities.
- **security.capability**: the extended attribute that holds a file's capabilities.
